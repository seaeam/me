---
title: 表单与富文本协作
date: '2026-11-29T20:56:00+08:00'
duration: 7 分钟
---

简历里有个项目叫“排班系统”。两个人同时改它的名字，一个在开头补上“门店”，另一个在末尾注明“试点版”。等各自的修改送到对面，两个输入框里读到的是同一个名字：门店排班系统试点版。接着，协作者把项目介绍里的“换班审批”加粗。发起人可能会看到一个奇怪的现象：编辑器里的四个字已经变粗，旁边那张简历纸上却还是原来的字重。

把编辑器和预览摆在一起，这点延迟就有了解释。预览一直从 Automerge 简历文档里读数据，项目名恰好就存在那里。加粗则发生在 Tiptap 里，另一端的编辑器从 Yjs 收到格式变化时就能画出粗体。要让预览和 PDF 也读到这次变化，还得等 Tiptap 把带格式的文字转成 HTML，写回简历文档。两路修改都经 Supabase Realtime 传送。

<figure data-blog-figure="collaboration-architecture"></figure>

## 项目名的字符级合并

两个浏览器可以各改一头，有个前提：它们得认得同一段原文。所有者首次发起协作时会先保存简历，加入会话的浏览器随后导入经授权的 Automerge 快照。这样，两端的“排班系统”连每个字的编辑历史都一样。[共享文档的导入](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

### 从表单值到字段操作

在开头打出“门店”时，React Hook Form 拿到的是整个新名字 `门店排班系统`。如果顺手把整条经历都存一遍，随名字一起写回去的还有本地浏览器上次读到的项目介绍，对方刚改的介绍就可能被盖掉。`useResumeFormSync` 因此先拿表单和 store 里的项目栏目逐字段比较。这次只差一个 `items.0.projectName`。写入计划给它补上栏目键，再把代表下标的 `0` 转成数字，得到下面这条操作（示意）。

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: '门店排班系统',
}
```

写入计划里虽然是完整的名字，`updateText` 拿它和原值 `排班系统` 一比，只需在最前面插入两个字。另一端也只需在末尾插入“试点版”。此时还没交换修改，两端看到的分别是 `门店排班系统` 和 `排班系统试点版`。

<figure data-blog-figure="concurrent-names"></figure>

两处插入怎样落回同一个名字？用 `decodeChange` 展开修改记录，“门”指向文本起点 `_head`，“试”则指向原文最后一个字“统”的元素 ID。加上“门店”后，“统”从第四个字变成第六个字，ID 却没有变，所以“试点版”还是接在它后面。只取项目名这一个字段，就能在本地跑出同样的结果。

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

能把一个项目名的两头接起来，是因为名字里每个字都可以独立插入。把同样的规则套在日期上就有问题了：两个人分别选了不同日期，逐字拼出的结果可能谁也没选过。为此，GResume 只给项目名、公司名等明确登记的自由文本启用 `updateText`，而且字段里得先有字符串可供比较。日期、枚举和未登记的字段都按整个值写入。[字段分类与写入计划](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

### 私有收件箱与接收端的光标

上面几行代码把两个副本交给了同一个 `merge`。在两个浏览器之间，传递这些修改的是 Automerge Repo。网络适配器给本次连接开一个 Supabase 私有收件箱，把二进制同步消息编码成 Base64 后排队发送，可以单发，也能把最多 32 条合成一批。接收端核对 `automerge-sync` 的会话和目标，把解码后的消息交给本地 Repo。此刻文档里已经有“门店”了，输入框里还停在本地刚改完的“排班系统试点版”。[网络适配器与发送队列](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

<figure data-blog-figure="inbox-handoff"></figure>

要把文档里多出来的“门店”带回输入框，编辑器只对变动的字段调用 `setValue`。这也会触发表单订阅，于是编辑器在回填期间把 `isResettingRef` 设为 `true`。订阅认出这次是远端回填，就能避开一次多余的回写。[远端字段怎样写回表单](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/use-form-remote-sync.ts)

字段值对了，还得把光标还给正在打字的人。假设原来的位置是 `排班|系统试点版`。回填前，编辑器记下偏移 2，再比较新旧字符串共有的前后缀。这里整个旧值都落在新值的末尾，多出的“门店”正好占两个位置。下一帧，如果输入框仍有焦点，编辑器就把光标放到偏移 4，回到同一个“班”字后面：`门店排班|系统试点版`。[光标偏移的换算](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## 项目介绍的富文本同步

把光标挪到下一格的项目介绍，刚才那套字符级合并就遇到了限制。表单里存的是 `<p>换班审批</p>`。选中四个字按下加粗，文字一个没换，变的是它们身上的格式。直接合并 HTML 字符，标签本身也可能被拆开。整段替换，又可能盖掉另一端同时补的文字。于是 Tiptap 把这次加粗记在 Yjs 片段里，表单留着一份 HTML 给预览使用。

### 从格式标记到远端编辑器

项目介绍和其他富文本框共用会话里的 `Y.Doc`，Tiptap 靠字段路径把它们区分开。第一条项目经历的介绍绑定到名为 `project_experience.items.0.projectInfo` 的 `Y.XmlFragment`。在这个片段上加粗“换班审批”，Yjs 就会发出一次 `update`。provider 把其中的二进制更新编码成 Base64，通过当前简历和会话的专用频道广播 `yjs-update`。

收到这条广播后，另一端把更新应用到自己的 `Y.Doc`，绑定同名片段的 Tiptap 随即显示 **换班审批**。这里还有个小问题：应用外来的更新，本地文档一样会触发 `update`。接收代码用最后一个参数记下来路。

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

这个 `this` 就是接收消息的 provider。本地监听器检查到 `origin === this` 就直接返回，刚收到的加粗便不会再广播回发送端。[Yjs 的收发与来源标记](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

### 从 Yjs 片段到预览的 HTML

发起人的编辑器现在已经加粗了“换班审批”。旁边的预览读的是 `projectInfo`，里面可能还是 `<p>换班审批</p>`。下图从协作者按下加粗开始，一直追到发起人的预览读出新 HTML。协作者本地也在计时写回 HTML，计时器先到还是网络消息先到，会随延迟和后续输入改变。

<figure data-blog-figure="rich-text-mirror"></figure>

之所以留出这段时间，是因为每次 Tiptap 更新都会重新安排写回。只要还在输入，计时就往后推。停顿 300 ms，才用 `editor.getHTML()` 取出 `<p><strong>换班审批</strong></p>`，把它作为完整字段值写进 Automerge。现在预览读 `projectInfo` 也能画出粗体，PDF 和历史快照从同一个字段取格式。如果计时还没结束编辑器就卸载了，待处理的写回会立即执行。[HTML 镜像的写回](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

写回之后，表单会把新的字段值传回编辑器。协作中的 Tiptap 仍以 Yjs 片段为准，忽略传回来的 HTML，否则一份晚到的旧镜像就可能冲掉刚同步的加粗。此刻预览已经跟上了编辑器，要在关闭页面后保住这次改动，还得由所有者保存 Automerge 文档到云端。访客做的修改也要先同步到所有者那边。[所有者的文档保存逻辑](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

## 重连时的内容来源

假设上次保存时“换班审批”还是常规字重，协作者后来才加了粗。现在发起人刷新页面，新的 `Y.Doc` 里什么都没有。provider 重新订阅后会广播 `yjs-sync-request`，请求一份在线副本。频道里是否还有其他成员，决定了那四个字从哪里恢复。

- **协作者仍在线。** 协作者用 `encodeStateAsUpdate` 打包当前文档，经 `yjs-update` 发回来。发起人的编辑器因此能恢复粗体。即使两个人都回复，同一份编辑也只会应用一次。
- **只剩发起人。** 发起人短暂等待，确认没有其他成员后，才取出简历里已有的 HTML，用编辑器扩展解析成 ProseMirror 节点，填入仍然为空的片段。这次恢复的是上次保存的普通字重。

<figure data-blog-figure="rejoin-session"></figure>

首次创建会话也由发起人从已有 HTML 初始化，访客不用再导入同一段介绍。[富文本的初始化与恢复](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### 关闭会话后保留的内容

在线时，“换班审批”后面可能还有协作者带名字的光标。它通过 Yjs 的 `Awareness` 单独传送，成员一离开频道，接收端就按客户端 ID 清掉光标，简历里不会留下这个位置。

最后关掉两个浏览器，再打开所有者保存的简历，项目名会读作“门店排班系统试点版”。至于介绍里的四个字，打开保存的 `projectInfo` 就能判断：`<p><strong>换班审批</strong></p>` 能恢复粗体，`<p>换班审批</p>` 恢复的是普通字重。在线时已经看见的编辑，只有写回并保存后，才能跟着简历带到下次打开。
