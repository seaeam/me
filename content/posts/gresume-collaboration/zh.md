---
title: 一份简历，两套 CRDT：GResume 的协同编辑
date: '2026-11-29'
duration: 7 分钟
---

两个人在 GResume 里同时编辑一份简历。协作者把项目介绍里的“换班审批”加粗，发起人的编辑框里立刻出现了<b data-ink="edit">换班审批</b>，右边的简历预览却可能还是普通字重。

加粗的数据明明已经到了这台浏览器，预览在等什么？

要回答这个问题，得先看协作时一份简历是怎么被拆开管理的。（下文把发起协作的一方，也就是简历所有者，叫发起人；加入协作的一方叫协作者。）

## 先看全貌：富文本和普通文本分开处理

GResume 的协作同时用了两套 CRDT，各管一摊：

- 富文本字段（比如项目介绍）：Tiptap 配合 <code data-ink="edit">Yjs</code>。加粗这类格式信息由 Yjs 同步。
- 其他字段（比如项目名、公司名）：<code data-ink="measure">Automerge</code>。简历本身就存在 Automerge 文档里，普通输入框的修改直接在这里合并。
- 两者之间靠一份 <span data-ink="anchor">HTML 镜像</span>衔接：Yjs 里的富文本定时转成 HTML，写回 Automerge 对应的字段。预览、PDF 和历史快照读的都是这个字段。

<figure data-blog-figure="collaboration-architecture"></figure>

下面沿着三件具体的事把这条链路走一遍：一次加粗、一次并发改名、一次刷新页面。

## 一次加粗的旅程

### 为什么富文本要交给 Yjs

表单里保存的是一段 HTML：`<p>换班审批</p>`。

如果一个人加粗，另一个人同时补字，整段覆盖会丢掉其中一次修改；按字符合并，又可能把 HTML 标签拆坏。而在 Tiptap 的文档模型里，“插入文字”和“给选区加上格式标记”本来就是两种不同的操作，可以分别记录、分别合并。所以富文本交给 Yjs 同步，而不是直接同步 HTML 字符串。

### 一条 update 的往返

每个浏览器里都有一个 <code data-ink="edit">Y.Doc</code>。第一条项目介绍在其中对应一个 `Y.XmlFragment`，名字是 `project_experience.items.0.projectInfo`。

协作者按下加粗，Yjs 为这次编辑生成一条 `update`。provider 把这份二进制更新转成 Base64，通过 Supabase Realtime，在这份简历的会话频道上广播 <code data-ink="edit">yjs-update</code>。发起人收到后把更新应用到本地文档，绑定这个片段的 Tiptap 就画出了粗体。

### 别让更新原路返回

收到别人的更新，同样会触发本地的 `update` 监听器。如果照常广播，这次加粗就会原路返回，白跑一趟。

所以接收更新时，代码用最后一个参数标记了消息的来路：

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

这里的 `this` 就是接收消息的 provider。监听器读到 `origin === this`，直接返回，不再转发。走到这一步，两边的编辑器已经显示出同样的格式。

源码：[Yjs 的收发与来源标记](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

## 预览为什么慢半拍

### 预览读的是 Automerge 里的 HTML

预览从 Automerge 简历文档里读 `projectInfo`。此刻去读，拿到的很可能还是 `<p>换班审批</p>`，因为粗体目前只存在于 Yjs 里，还没有同步进这个字段。

下面的演示可以复现这个状态：送达更新，再让计时器停在写回之前。两个编辑框里的字都变粗了，简历上同一行却还是原样。

<figure data-blog-figure="rich-text-mirror"></figure>

### 300 ms 防抖写回

Tiptap 每收到一次编辑，就把写回推迟到<span data-ink="measure">这次更新的 300 ms 之后</span>。这期间如果又有输入，计时重新开始。

等输入停下来，表单用 <code data-ink="anchor">editor.getHTML()</code> 取出 `<p><strong>换班审批</strong></p>`，<mark data-ink="anchor">把整段 HTML 写回 Automerge</mark>。预览读到 `<strong>`，才会画出粗体。PDF 和历史快照也是从这个字段取格式的。编辑器如果提前卸载，会立刻执行尚未完成的写回。

图里演示的是发起人这一端，协作者那边也有自己的计时器。至于网络消息和两端的写回谁先完成，取决于网络延迟和后续输入。

源码：[HTML 镜像的写回](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

### 协作期间不回填 HTML

这份 HTML 还会随表单数据传回 Tiptap。协作期间，编辑器会忽略这份回填的 HTML，只认 Yjs 片段里的内容。

否则可能出现这样的问题：下一次加粗已经送达，稍早写出的旧 HTML 却又回填进来，把粗体改了回去。

## 并发改名：Automerge 怎么合并

富文本之外，简历里还有大量普通输入框。比如项目名叫“排班系统”，这次一端在开头加“门店”，另一端在末尾加“试点版”。

这类字段没有格式需要保留，直接交给 Automerge 就能合并两次输入。

### 前提：两端从同一份文档出发

合并要成立，<strong data-ink="anchor">两端必须基于同一份文档</strong>。所有者首次发起协作时，会先保存简历；加入方导入的是获准读取的快照，原来“排班系统”四个字的编辑历史也一并带了过来。

源码：[共享文档的导入](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

### 只写变动的字段

React Hook Form 在一次输入后给出的是整个新名字：`门店排班系统`。

如果把整条项目经历都写回 Automerge，浏览器还会带上它上一次读到的项目介绍，刚才的加粗就可能被旧值覆盖。所以 `useResumeFormSync` 会逐字段对照表单和 store，这次只有 `items.0.projectName` 不同。

写入计划补上栏目名，并把路径里的下标转成数字，得到这样一条操作（示意）：

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: '门店排班系统',
}
```

<code data-ink="measure">updateText</code> 会比较新旧名字，实际只需要插入“门店”两个字。另一端同理，只在末尾插入“试点版”。两边各自改完，还没有交换修改。

<figure data-blog-figure="concurrent-names"></figure>

### 为什么“门店”和“试点版”不会打架

关键在于，Automerge 里的插入不是按位置，而是按元素 ID 定位的。

用 `decodeChange` 展开这两次插入就能看到：“试点版”引用的是原文最后一个字“统”的元素 ID，“门店”引用的则是文本起点 `_head`。即使先收到“门店”，“统”从第四个字挪到了第六个字，<span data-ink="anchor">它的 ID 也还是原来那个</span>，“试点版”照样接在它后面。

把这个例子缩到一个字段，可以自己试一下：

```ts
import { next as A } from '@automerge/automerge'

// Both edits branch from the same document.
const base = A.from({ projectName: '排班系统' })
const host = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], '门店排班系统'),
)
const guest = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], '排班系统试点版'),
)
A.merge(host, guest).projectName // '门店排班系统试点版'
```

### 不是所有字符串都适合逐字合并

日期也可能存成字符串，但如果两个人各选了一个日期，逐字合并可能拼出<span data-ink="limit">谁都没选过的第三个日期</span>。

所以 GResume 只给登记过的自由文本字段启用 <code data-ink="measure">updateText</code>，比如项目名、公司名，并且要求原值是字符串。日期、枚举和没有登记的字段，一律按整个值写入。

源码：[字段分类与写入计划](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

## 远端的修改怎么回到界面

### 同步消息怎么送过去

上面的例子直接调用了 `merge`。实际编辑时，要靠 Automerge Repo 在浏览器之间传递同步消息。

网络适配器会为每个连接开设一个 Supabase 私有收件箱。二进制消息先编码成 Base64 再排队，发送时可以单条发，也可以最多 32 条合并成一次发。接收端核对 `automerge-sync` 消息里的会话和目标，确认无误，再把解码后的消息交给本地 Repo。

<figure data-blog-figure="inbox-handoff"></figure>

源码：[网络适配器与发送队列](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

### 回填输入框

假设协作者正把光标停在 `排班|系统试点版` 这个位置。收到“门店”之后，文档里已经有了完整的名字，但输入框并不会自己更新，得通过 `setValue` 才能显示出来。

回填时只写变动的字段，并在回填期间设置 `isResettingRef`，让表单订阅跳过这次写入，避免把远端修改又当成本地输入发回去。

源码：[远端字段怎样写回表单](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/use-form-remote-sync.ts)

### 保住光标位置

直接替换输入框的值，光标很容易跳到末尾。所以回填前要先记下旧的光标偏移，这里是 2，再比较新旧两个字符串的公共前缀和公共后缀。

这个例子里，整个旧名字恰好是新名字的后缀，前面多出了两个字，<span data-ink="measure">原来的 2 就应该移到 4</span>。下一帧如果输入框仍然有焦点，协作者就可以接着在 `门店排班|系统试点版` 的“班”字后面打字，完全感觉不到中间有人改过。

源码：[光标偏移的换算](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## 刷新之后，粗体还在吗

回到“换班审批”。假设最后一次保存时，这四个字还是普通字重，加粗发生在保存之后。

发起人此时刷新页面，新建的 <code data-ink="edit">Y.Doc</code> 是空的。provider 订阅频道后会广播 `yjs-sync-request`，接下来分两种情况。

### 协作者仍在线

对方用 `encodeStateAsUpdate` 把当前文档打包，通过 <code data-ink="edit">yjs-update</code> 发回来。恢复出来的片段带着刚加的粗体。如果有多位成员同时回复，Yjs 对同一份编辑也只会应用一次。

### 只剩发起人自己

发起人短暂等待后，发现没有其他成员，就用编辑器扩展把简历里现有的 HTML 解析成 ProseMirror 节点，<span data-ink="limit">只填入仍然为空的片段</span>。按本例的保存时间点，恢复出来的就是普通字重。

<figure data-blog-figure="rejoin-session"></figure>

### 首次创建会话和协作者光标

首次创建会话时，同样由发起人从已有 HTML 填充空片段。访客直接接收同步，不会把项目介绍再插入一遍。

屏幕上带名字的协作者光标走的是另一条路：`Awareness`。成员离开频道后，按客户端 ID 把对应的光标移除。

源码：[富文本的初始化与恢复](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### 所有人都离线之后

如果两个人都关掉浏览器，再打开简历，就没有在线副本可以询问了。这时只能读所有者保存的 `projectInfo`。

里面如果是 `<strong>换班审批</strong>`，预览才能重新画出粗体。如果存下来的仍是 `<p>换班审批</p>`，哪怕两个人关窗口前都看到过粗体，下次打开也会回到普通字重。

源码：[所有者的文档保存逻辑](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

## 小结

回头看，开头那个问题的答案是：<strong data-ink="anchor">预览读的是 Automerge 里的 HTML</strong>，而粗体先出现在 Yjs 里，要等 300 ms 的防抖写回之后，才会同步过去。

这也带出了整个设计的几条原则：

- 带格式的富文本用 Yjs 同步，普通文本字段用 Automerge 逐字合并。
- 只有登记过的自由文本才逐字合并，日期、枚举等按整个值写入。
- HTML 镜像是两套系统之间的桥，预览、PDF、历史快照和离线恢复都依赖它。
- 每一次“远端写回本地”，都要防止回声，并照顾好光标。
