---
title: 一份简历里的两套协作引擎
date: '2026-11-29T20:56:00+08:00'
duration: 7 分钟
---

我发起协作，邀你一起改简历。第一段项目经历叫 `UI Kit`。我在开头加上 `Web `，你几乎同时在末尾补了 ` v2`。等两端交换完修改，我们看到的项目名都是 **Web UI Kit v2**。接着你在项目介绍里选中 Button，把它加粗，我也能看到。两次编辑发生在同一张表单上，走的却是两条不同的同步路径。

<figure data-blog-figure="concurrent-names"></figure>

图里把「交换修改」单独做成了一个按钮，好看清消息到达之前，两边各自读到了什么。GResume 里这一步会自动发生。我们先跟着项目名里的四个新字符 `Web `，从输入框走到你的简历。

## 项目名里的四个字符

React Hook Form 把这个输入框叫作 `items.0.projectName`。我输入时，本地拿到的值其实是完整的 `Web UI Kit`。如果直接把整段项目经历交给另一端替换，它里面还带着我上次看到的项目介绍，你刚改过的内容也会被卷进这次写入。

`useResumeFormSync` 每次从 store 取出修改前的栏目值，与当前表单比较。这次差异只有一个叶子字段。写入计划补上栏目键，并把数组下标转成数字。下面是我这端生成的操作示意。

```ts
const edit = {
  kind: 'updateText',
  path: ['project_experience', 'items', 0, 'projectName'],
  value: 'Web UI Kit',
}
```

这里的 `value` 还是完整的新项目名。执行器在 Automerge 的文档事务里调用 `updateText`，由它把原字符串变成新字符串所需的编辑记录下来。你的副本源于同一段 `UI Kit`，在尾部追加 ` v2`。这次示例的两处插入落在原字符串的两端，所以交换变更后两个结果都保留。我们可以在不连服务器的情况下验证这一点。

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

这段示例用 `A` 指代项目使用的 Automerge `next` API，只保留了项目名。如果换成项目日期，逐字符合并反而可能拼出谁都没选过的值。GResume 把项目名、公司名等自由文本列入白名单。日期、枚举和未登记的字段按值写入。即使是白名单字段，原值还不是字符串时，也先把新值写到该字段。[字段分类与写入计划](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab)

### 从我的输入框到你的光标

我们能交换变更，有一个前提。首次发起协作时，发起人先保存当前简历。协作者加入后，从经过授权的快照导入同一份共享文档。两边因此有一段共同的编辑历史。只在两端分别新建一份文字相同的简历，得不到这段共同历史。

Automerge Repo 接手的是文档同步消息。GResume 的网络适配器向 Supabase 申请当前连接的私有收件箱，将消息里的二进制数据编码后交给发送队列。单条消息直接发送，同一批最多容纳 32 条。接收端收到 `automerge-sync`，核对会话和目标，解码后把消息交给本地 Repo。到这一步，收件箱的工作就结束了。你的 Automerge 文档应用收到的变更，把我的前缀加在你已经编辑过的名字上。[网络适配器与发送队列](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/automerge/collaboration/supabase-network-adapter)

现在你的本地文档已经有了 `Web UI Kit v2`，输入框里却还显示着你刚打完的 `UI Kit v2`。读回表单时，编辑器只对发生变化的字段调用 `setValue`。写值时，它把 `isResettingRef` 设为 `true`。表单订阅看到这个标记就跳过回写。否则，你的编辑器会把刚刚从我这里收到的值又当成本地输入处理一次。

还有一个光靠数据一致解决不了的问题。假设你的光标停在 `UI| Kit v2` 的竖线处，偏移是 2。加上前缀后，同一个位置应是 `Web UI| Kit v2`，偏移变成 6。对于当前聚焦的自由文本框，编辑器在写值前记下选区，用新旧字符串的公共前缀和后缀换算两个端点，下一帧再还原。此时如果你已经点到别处，它就放弃还原。你的下一次输入会落在你选的位置。[光标位置的换算](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/hooks/collab/text-caret-diff.ts)

## 项目介绍里的一次加粗

现在你选中同一项目介绍里的 Button，按下加粗。这个字段是 `project_experience.items.0.projectInfo`。表单对外保存 HTML，可是在编辑器里，Button 是一段带格式的文字。如果把两个人分别生成的 HTML 当作普通字符串来合并，字符操作也会落到标签上。把整串当成一个值覆盖，又会丢掉另一端同时做的编辑。

GResume 沿用表单的 Automerge 文档，在富文本编辑器里接入 Yjs。每端为协作会话创建一个 `Y.Doc`，其中每个富文本字段对应一个命名的 `Y.XmlFragment`。项目介绍的片段名直接取自上面的字段路径。Tiptap 的协作扩展绑定到这个片段，所以你按下加粗时，写进去的是原文上新增的格式。这里的 `0` 表示列表位置，两端按这个位置找到第一条项目经历。

<figure data-blog-figure="rich-text-mirror"></figure>

图里演示了远端更新先于 HTML 镜像到达的一次时序。Yjs provider 监听本地文档的 `update`，把二进制更新编码为 Base64，通过当前简历、当前会话的频道发送 `yjs-update`。我的浏览器解码并应用更新，Tiptap 从同一个命名片段读到格式，Button 随之变粗。接收端用下面这行代码标出更新的来源。

```ts
applyUpdate(this.doc, decodeBase64ToBytes(b64), this)
```

`applyUpdate` 也会触发本地文档的更新监听。这里把 provider 自身作为来源传进去，监听器见到 `origin === this` 就直接返回。所以下一次我亲手编辑时仍会发消息，刚从你那里收到的加粗则到这里为止。[Yjs 的收发与来源标记](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/supabase-yjs-provider.ts)

### 预览读取的 HTML

简历预览、PDF 和历史快照原本就能读取 `projectInfo` 的 HTML。为了让它们也看到这次加粗，编辑器在更新后安排一次写回。连续输入会重新计时，停顿 300 ms 后才取最新的 `editor.getHTML()` 写回表单。这个例子里，`<p>Button</p>` 变成了 `<p><strong>Button</strong></p>`。卸载编辑器时若还有待写的值，就立即执行最后一次写回。

这解释了为什么你可以先看到对方的加粗，预览稍后才跟上。300 ms 是 HTML 写回的等待时间，Yjs 的实时更新走自己的频道。协作期间，富文本编辑器也忽略表单传回的 HTML。否则较早的镜像一回来，就可能把刚刚收到的格式盖掉。镜像能供预览读取，也不等于已经存到云端。云端共享会话由有持久化权限的所有者保存文档，访客对文档的编辑通过同步传给对方。[编辑器的镜像写回](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/tiptap-templates/simple/simple-editor.tsx)

## 重新加入同一份简历

假设我刷新了页面，而你还开着刚才那段项目介绍。我的新 `Y.Doc` 起初是空的。订阅成功时，provider 广播 `yjs-sync-request`。仍在线的成员用 `encodeStateAsUpdate` 编出当前文档的完整状态，通过同一个更新入口发回。即使有两个人回应，Yjs 也能识别它已经应用过的编辑，Button 不会因为收到两份响应就多出一份。

<figure data-blog-figure="rejoin-session"></figure>

如果连你也退出了，就没人能把内存里的富文本发给我。发起人恢复会话时会短暂等待，再查看频道里是否还有其他成员。如果有人在场，它会等对方同步。如果只剩自己，它才尝试用简历里已有的 HTML 填充仍为空的片段。首次开启分享也由发起人负责初始化，访客不自行导入一遍。初始化采用与编辑器相同的扩展，把 HTML 解析成 ProseMirror 节点再写入片段，所以镜像中已有的加粗能随正文一起恢复。能恢复到哪次修改，取决于可用的 HTML 里实际保存了什么。[富文本会话的初始化与恢复](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/collaboration/richtext/store.ts)

### 留在会话里的光标

重新加入后，我把光标停在 Button 后面，你会看到我的名字和位置。它们通过 Yjs 的 `Awareness` 传播，和正文更新分开发送。我退出频道时，你的浏览器根据离开者的客户端 ID 清掉对应光标。下次打开已保存的简历，项目名仍是 Web UI Kit v2，已经写回并保存的加粗也还在。我的光标只在我编辑时对你有用，简历快照里用不着记下它。
