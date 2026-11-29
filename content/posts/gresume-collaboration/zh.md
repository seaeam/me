---
title: 表单与富文本协作
date: '2026-11-29T20:56:00+08:00'
duration: 7 分钟
---

两个浏览器打开同一份 GResume 简历。第一条项目经历叫 `UI Kit`。一端在开头加上 `Web `，另一端同时在末尾补上 ` v2`。两边交换修改后，输入框里都是 `Web UI Kit v2`。接着，其中一端把项目介绍里的 Button 加粗，对面的编辑器也会显示 **Button**。这时简历预览里的 Button 还可能是常规字重。

项目名和项目介绍在同一张表单上，编辑器处理它们的方式不同。项目名直接写入 Automerge 简历文档。介绍交给 Tiptap 编辑，Yjs 负责把文字和格式同步给在线成员。两路消息都经过 Supabase Realtime。预览和 PDF 从简历文档读数据，所以富文本编辑器还要把带格式的介绍转成 HTML，写回原来的表单字段。

<figure data-blog-figure="collaboration-architecture"></figure>

## 项目名的字符级合并

首次发起协作时，所有者先保存简历。加入会话的浏览器导入授权快照，得到一份有相同编辑历史的 Automerge 文档。两端看到的 `UI Kit` 因而有同一个来源，之后各自插入的字符都能在这段原文上定位。[共享文档的导入](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

### 从表单值到字段操作

在项目名前输入 `Web `，React Hook Form 读到的值是完整的 `Web UI Kit`。此时如果连同整条经历一起写入，旧的项目介绍也会随之写回，可能覆盖另一端刚改的介绍。`useResumeFormSync` 取出 store 里修改前的项目栏目，与当前表单逐字段比较。这次只有第一条经历的 `projectName` 变了。表单里的字段路径是 `items.0.projectName`。写入计划在前面补上栏目键，把下标 `0` 转成数字，得到下面这条操作（示意）。

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: 'Web UI Kit',
}
```

执行器找到路径上的旧字符串 `UI Kit`，把新值交给 Automerge 的 `updateText`。从旧值变到新值只需在开头插入四个字符。另一端对自己的副本做同样的计算，得到末尾的三个新字符 ` v2`。在交换修改前，两个输入框分别显示 `Web UI Kit` 和 `UI Kit v2`。

<figure data-blog-figure="concurrent-names"></figure>

用 Automerge 的 `decodeChange` 展开这两次修改，前缀里的 `W` 引用文本起点 `_head`，后缀里的第一个空格引用原文中 `t` 的元素 ID。加上前缀后，`t` 从第六个字符移到了第十个，它的 ID 仍然相同，空格也就能接在同一个 `t` 后面。下面的例子只保留项目名，在本地就能跑出合并结果。

```ts
import { next as A } from '@automerge/automerge'

// Both edits branch from the same document.
const base = A.from({ projectName: 'UI Kit' })
const host = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], 'Web UI Kit'),
)
const guest = A.change(A.clone(base), (doc) =>
  A.updateText(doc, ['projectName'], 'UI Kit v2'),
)
A.merge(host, guest).projectName // 'Web UI Kit v2'
```

同一条项目经历还有日期。如果两端选了不同日期，按字符合并就可能拼出一个谁也没选过的值。GResume 为项目名、公司名等自由文本显式启用 `updateText`。日期、枚举和未登记的字段都按值写入。即使是项目名，旧字段还没有字符串值时，执行器也先写入整个新值。[字段分类与写入计划](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

### 私有收件箱与接收端的光标

要让另一端得到例子里的前缀，Automerge Repo 会生成文档同步消息。GResume 的网络适配器向 Supabase 申请本次连接的私有收件箱，将二进制消息编码为 Base64 后排队发送。队列可以单发，也可以将最多 32 条消息合成一批。接收端收到 `automerge-sync`，核对会话和目标，解码后交给本地 Repo 合并。至此，接收端的文档里已有 `Web UI Kit v2`，输入框里还是刚打完的 `UI Kit v2`。[网络适配器与发送队列](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

<figure data-blog-figure="inbox-handoff"></figure>

读回表单时，编辑器只对变了的字段调用 `setValue`。写入期间，编辑器把 `isResettingRef` 设为 `true`，表单订阅读到这个标记就跳过回写。否则刚收到的前缀又会被当成本地输入。[远端字段怎样写回表单](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/use-form-remote-sync.ts)

如果光标原先停在 `UI| Kit v2` 的竖线处，直接替换输入值可能让光标跳到末尾。编辑器先记下选区，再比较新旧字符串的公共前缀和后缀。在这个例子里，旧值整个落在新值的后缀里，多出来的 `Web ` 占四个字符，光标偏移从 2 变成 6。下一帧，如果项目名输入框仍有焦点，编辑器就把光标放回 `Web UI| Kit v2`。[光标偏移的换算](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## 项目介绍的富文本同步

项目介绍原来在表单里存为 `<p>Button</p>`。如果把 HTML 也交给 `updateText`，标签里的字符就和正文里的字符一样参与合并。若直接用新的 HTML 覆盖旧值，又可能抹去另一端在同一段里做的编辑。GResume 沿用 Tiptap 的 Yjs 协作扩展，让编辑器在 Button 这段文字上添加加粗标记，保留表单原有的 HTML 格式供预览使用。

### 从格式标记到远端编辑器

会话中的每个浏览器各有一份 `Y.Doc`。一个会话里可以打开多个富文本框，Tiptap 按字段路径绑定其中一个命名的 `Y.XmlFragment`。这里的名字是 `project_experience.items.0.projectInfo`，其中的 `0` 指第一条项目经历。编辑端为 Button 加粗时，改动写进这个片段。Yjs provider 监听文档的 `update`，将二进制更新编码为 Base64，在当前简历、当前会话的专用频道广播 `yjs-update`。

接收端用下面一行代码把更新应用到自己的 `Y.Doc`，绑定同名片段的 Tiptap 随即显示 **Button**。

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

应用远端更新也会触发本地的 `update` 监听。第三个参数 `this` 将当前 provider 记作来源。监听器遇到 `origin === this` 就返回，否则接收端还会把刚收到的加粗广播回去。[Yjs 的收发与来源标记](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

### 从 Yjs 片段到预览的 HTML

下图中，接收端先看到加粗，预览稍后才更新。实际编辑时，网络传输和 HTML 写回各自进行，网络延迟和连续输入都会影响先后顺序。

<figure data-blog-figure="rich-text-mirror"></figure>

Tiptap 每次更新都会安排一次 HTML 写回，连续输入则重新计时。停顿 300 ms 后，表单用 `editor.getHTML()` 取出最新内容，把 `<p><strong>Button</strong></p>` 整体写入 Automerge 的 `projectInfo` 字段。预览、PDF 和历史快照从这里拿到相同的格式。编辑器卸载时如果还有一次待写回的更新，会立即执行。[HTML 镜像的写回](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

协作期间，Tiptap 忽略表单传回的 HTML，以免旧镜像盖掉刚收到的加粗。镜像更新后，在线预览已经能读到新值。要让下次打开简历时也能读到它，还需由所有者把 Automerge 文档保存到云端。访客的改动通过同步传给所有者。[所有者的文档保存逻辑](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/document/persistence.ts)

## 重连时的内容来源

刷新页面会创建一份空的 `Y.Doc`。新订阅建立后，provider 广播 `yjs-sync-request`。还在线的成员用 `encodeStateAsUpdate` 将当前文档编成一条完整状态更新，沿 `yjs-update` 发回来。即使有多个成员回复，Yjs 也能识别同一份编辑，恢复后的介绍里只有一个 Button。

<figure data-blog-figure="rejoin-session"></figure>

如果最后一个成员也关闭了页面，下一次就没有在线副本可供读取。发起人恢复会话时会短暂等待，检查频道里还有没有其他成员。有成员就等对方同步。只剩发起人时，客户端才取出简历里已有的 HTML，用编辑器的扩展解析成 ProseMirror 节点，填入仍然为空的片段。首次创建会话也由发起人初始化，访客无需再导入同一段介绍。[富文本的初始化与恢复](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### 关闭会话后保留的内容

协作时，Button 后面还可能停着一个带名字的光标。Yjs 通过 `Awareness` 单独发送成员名字和光标位置。该成员离开频道时，接收端根据客户端 ID 清除光标。保存的简历里没有这项会话状态。

等所有者保存文档，两端都关闭页面，再由所有者打开这份简历，项目名应为 `Web UI Kit v2`。如果保存的 `projectInfo` 已经含有 `<strong>`，从这份 HTML 恢复的介绍里能看到 **Button**。如果只保存了 `<p>Button</p>`，恢复的就是普通字重的 Button。
