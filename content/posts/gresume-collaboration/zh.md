---
title: 表单与富文本协作
date: '2026-11-29T20:56:00+08:00'
duration: 7 分钟
---

简历里有个项目叫「排班系统」。两个人同时打开这份简历，一个在项目名前补上「门店」，一个在末尾注明「试点版」。等修改送到对方，两边的输入框都会显示「门店排班系统试点版」。同样是改这条经历，把介绍里的「换班审批」加粗却有个有意思的时间差：对方已经看见了粗体，旁边的简历预览可能还没变。

这个时间差和预览从哪里读数据有关。项目名就存在 Automerge 的简历文档里，改完可以直接拿去预览。带格式的项目介绍则先在 Tiptap 里编辑，经 Yjs 同步到另一个编辑器。预览和 PDF 都读简历文档，要等 Tiptap 把介绍转成 HTML 写回表单，才能读到这次加粗。两路修改借用的都是 Supabase Realtime，沿着这个项目名走一遍，就能看到它们在哪里分开。

<figure data-blog-figure="collaboration-architecture"></figure>

## 项目名的字符级合并

两个浏览器可以各改一头，有个前提：它们得认得同一段原文。所有者首次发起协作时会先保存简历，加入会话的浏览器随后导入经授权的 Automerge 快照。这样，两端的「排班系统」连每个字的编辑历史都一样。[共享文档的导入](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

### 从表单值到字段操作

在开头打出「门店」时，React Hook Form 拿到的是整个新名字 `门店排班系统`。如果顺手把整条经历都存一遍，随名字一起写回去的还有本地浏览器上次读到的项目介绍，对方刚改的介绍就可能被盖掉。`useResumeFormSync` 因此先拿表单和 store 里的项目栏目逐字段比较。这次只差一个 `items.0.projectName`。写入计划给它补上栏目键，再把代表下标的 `0` 转成数字，得到下面这条操作（示意）。

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: '门店排班系统',
}
```

写入计划里虽然是完整的名字，`updateText` 拿它和原值 `排班系统` 一比，只需在最前面插入两个字。另一端也只需在末尾插入「试点版」。此时还没交换修改，两端看到的分别是 `门店排班系统` 和 `排班系统试点版`。

<figure data-blog-figure="concurrent-names"></figure>

两处插入怎样落回同一个名字？用 `decodeChange` 展开修改记录，「门」指向文本起点 `_head`，「试」则指向原文最后一个字「统」的元素 ID。加上「门店」后，「统」从第四个字变成第六个字，ID 却没有变，所以「试点版」还是接在它后面。只取项目名这一个字段，就能在本地跑出同样的结果。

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

按字符合并对项目名很合适，换成同一条经历的起止日期就危险了：两个人选了不同的日期，拼出的结果可能哪一边都没选过。因此只有项目名、公司名等明确登记的自由文本会走 `updateText`。日期、枚举和未登记的字段都按整个值写入。即便是项目名，也得先有一个字符串，后续编辑才有旧文本可供比较。[字段分类与写入计划](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

### 私有收件箱与接收端的光标

上面几行代码把两个副本交给了同一个 `merge`。在两个浏览器之间，传递这些修改的是 Automerge Repo。网络适配器给本次连接开一个 Supabase 私有收件箱，把二进制同步消息编码成 Base64 后排队发送，可以单发，也能把最多 32 条合成一批。接收端核对 `automerge-sync` 的会话和目标，把解码后的消息交给本地 Repo。此刻文档里已经有「门店」了，输入框里还停在本地刚改完的「排班系统试点版」。[网络适配器与发送队列](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

<figure data-blog-figure="inbox-handoff"></figure>

要把文档里多出来的「门店」带回输入框，编辑器只对变动的字段调用 `setValue`。这也会触发表单订阅，于是编辑器在回填期间把 `isResettingRef` 设为 `true`。订阅认出这次是远端回填，就能避开一次多余的回写。[远端字段怎样写回表单](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/use-form-remote-sync.ts)

字段值对了，还得把光标还给正在打字的人。假设原来的位置是 `排班|系统试点版`。回填前，编辑器记下偏移 2，再比较新旧字符串共有的前后缀。这里整个旧值都落在新值的末尾，多出的「门店」正好占两个位置。下一帧，如果输入框仍有焦点，编辑器就把光标放到偏移 4，回到同一个「班」字后面：`门店排班|系统试点版`。[光标偏移的换算](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## 项目介绍的富文本同步

回到项目介绍。表单原来存着 `<p>换班审批</p>`，这次选中的四个字一个也没改，只是多了粗体。如果仍用 `updateText` 来合并 HTML，标签也会被当成普通文字拆开，整个替换 HTML 又容易盖掉另一端对同一段的编辑。Tiptap 的 Yjs 扩展可以把这次编辑直接记成文字上的格式标记，等预览需要时再还原成 HTML。

### 从格式标记到远端编辑器

项目介绍和其他富文本框共用会话里的 `Y.Doc`，Tiptap 靠字段路径把它们区分开。第一条项目经历的介绍绑定到名为 `project_experience.items.0.projectInfo` 的 `Y.XmlFragment`。在这个片段上加粗「换班审批」，Yjs 就会发出一次 `update`。provider 把其中的二进制更新编码成 Base64，通过当前简历和会话的专用频道广播 `yjs-update`。

另一端把更新交给自己的 `Y.Doc`，绑定同名片段的 Tiptap 就能显示 **换班审批**。接收代码里值得留意的是最后一个参数。

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

`applyUpdate` 也会触发本地的 `update` 监听。把当前 provider 作为第三个参数传进去，监听器就能用 `origin === this` 认出刚收到的消息，省得把这四个字的加粗原路再广播一遍。 [Yjs 的收发与来源标记](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

### 从 Yjs 片段到预览的 HTML

到这里，发起人的编辑器已经能从 Yjs 读到粗体。旁边的预览读的却是表单里的 `projectInfo`。下图沿着协作者发出的一次加粗，看到发起人这边何时换上新的 HTML。协作者本地的写回定时器也在运行，它和网络送达谁先完成，要看延迟和中途有没有继续输入。

<figure data-blog-figure="rich-text-mirror"></figure>

Tiptap 每次更新都会安排一次 HTML 写回，连续输入则重新计时。停顿 300 ms 后，表单用 `editor.getHTML()` 取出最新内容，把 `<p><strong>换班审批</strong></p>` 整体写入 Automerge 的 `projectInfo` 字段。预览、PDF 和历史快照从这里拿到相同的格式。编辑器卸载时如果还有一次待写回的更新，会立即执行。[HTML 镜像的写回](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

协作期间，Tiptap 忽略表单传回的 HTML，以免旧镜像盖掉刚收到的加粗。镜像更新后，在线预览已经能读到新值。要让下次打开简历时也能读到它，还需由所有者把 Automerge 文档保存到云端。访客的改动通过同步传给所有者。[所有者的文档保存逻辑](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

## 重连时的内容来源

如果在这个间隙刷新页面，新建的 `Y.Doc` 是空的。重新订阅成功后，provider 会发出 `yjs-sync-request`，仍在线的成员用 `encodeStateAsUpdate` 把当前文档打包，再通过 `yjs-update` 发回来。即使两个人都回复了这条请求，同一份编辑也只会应用一次。下图假设最近一次保存时「换班审批」还是常规字重，在线副本里已经加粗。

<figure data-blog-figure="rejoin-session"></figure>

如果在线成员都走了，这条请求就收不到回复。发起人恢复会话时会短暂等待，再检查频道里还有没有其他成员。有人就等对方同步。只剩发起人时，才取出简历里已有的 HTML，用编辑器扩展解析成 ProseMirror 节点，填入仍然为空的片段。在图里的条件下，这条路能找回「换班审批」四个字，找不回保存之后才加的粗体。首次创建会话也由发起人初始化，访客不用跟着再导入一次。[富文本的初始化与恢复](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### 关闭会话后保留的内容

在线时，「换班审批」后面可能还有协作者带名字的光标。它通过 Yjs 的 `Awareness` 单独传送，成员一离开频道，接收端就按客户端 ID 清掉光标，简历里不会留下这个位置。

最后关掉两个浏览器，再打开所有者保存的简历，项目名会读作「门店排班系统试点版」。至于介绍里的四个字，打开保存的 `projectInfo` 就能判断：`<p><strong>换班审批</strong></p>` 能恢复粗体，`<p>换班审批</p>` 恢复的是普通字重。在线时已经看见的编辑，只有写回并保存后，才能跟着简历带到下次打开。
