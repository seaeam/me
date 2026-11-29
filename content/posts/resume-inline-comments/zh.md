---
title: 简历全文评论的定位与同步
date: '2026-11-29T22:20:00+08:00'
duration: 7 分钟
---

「计时到首屏内容出现，还是到页面可交互？」审阅人在一份简历的「结算页改版」项目里选中「首屏耗时」，留了这条意见。作者给「监测首屏耗时」补上「结算页」三个字再保存，高亮跟着往后移，问题还贴着原来的四个字。可如果把这行改成「首页首屏耗时；结算页首屏耗时」，侧栏里的问题仍在，纸上的高亮却消失了。

问题还能读到，是因为整条讨论都保存在这个简历版本的评论区里。至于把它画在哪里，要看另一份记录，也就是讨论的锚点。锚点记下了当时选中哪个字段里的哪几个字，以及旁边写了什么。下面沿着这条提问，从审阅人松开鼠标讲起：先看这些信息是怎么留下的，再改一次稿，看看哪些信息能帮它找回原文。最后再回到侧栏，看看一条在断线时错过的回复怎样补回来。

<figure data-blog-figure="comment-architecture"></figure>

## 版本与评论区

先确定这条提问会出现在哪里。审阅人如果从编辑器进来，打开的是活动版本的评论区。从分享链接进来，就取发布记录里的 `versionId`。所以两个链接只要发布的是同一版本，从其中一个留下的「首屏耗时」意见，在另一个也能读到。能读到同一组讨论，不代表写权限也一样：分享链接可以分别开放评论，协作会话里的只读成员能看讨论，有编辑权限的成员才能发起讨论。

这个区别在改稿时尤其明显。给原稿补上「结算页」再保存，仍是同一版本，原评论理应跟着文字走。如果选择**手动新建版本**，数据库会冻结旧版，把正文和锚点文档复制给新版，却给新版开一个空评论区。先前发出的链接仍指向旧版，审阅人从那里回来，还能接着回答原来的问题。[版本与评论区的创建](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/migrations/20260814000001_add_version_centric_resume_comments.sql)

## 从浏览器选区到字段锚点

回到审阅人选中「首屏耗时」的那一刻。屏幕上只有短短一行字，表单里却是第一条项目经历 `p1` 的 `projectInfo`，其中指标名带粗体，测量条件另起一段。

```html
<p>📱 监测<strong>首屏耗时</strong></p>
<p>仅计冷启动</p>
```

在这份 HTML 上，浏览器很容易说清选中了哪里：`Range` 从粗体文本节点的偏移 0 开始，在同一节点的偏移 4 结束。麻烦在于这两个位置只认眼前这棵 DOM 树。换模板可能给粗体多包一层元素，分页还可能在另一张纸的 DOM 里画出同一字段的副本。要把意见带到下次打开，首先得找一个换版后仍然认得的名字。

### 字段键与字素区间

这里能认出项目的，是条目 ID `p1`。即使把项目移到列表末尾，这个 ID 也不变。构建锚点文档时，项目栏目把 `projectInfo` 映射到可评论字段 `content`，再把栏目键、条目 ID 和字段键拼成 `project_experience/p1/content`。有了字段的名字，还得有一份大家都能数的原文。投影程序依次取出非空文本块，用换行连接，这两段就成了 `📱 监测首屏耗时\n仅计冷启动`。[字段投影与节点键](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core)

浏览器也要把刚才的选区对到这份原文上。它从选区两端向上找带字段键和块序号的元素，剔除隐藏页、测量副本，并收紧边缘没有选中文字的部分。从第一段拖到第二段仍在同一字段内，可以共用一个锚点。从项目名拖进项目介绍，两个端点已经分属两个字段，就存不成一条引文。[选区解析](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/selection.ts)

即使字段相同，数位置也有两种答案。用 JavaScript 字符串下标来数，📱 占两个 UTF-16 代码单元，再加上空格和「监测」，「首」落在 5。评论按字素簇计数，📱 只占一位，「首」便落在 4。选中的四个字因此占 `[4, 8)`，8 正好留给换行，下一段的「仅」从 9 开始。存下来的锚点节选如下。

```json
{
  "nodeKey": "project_experience/p1/content",
  "blockOrdinal": 0,
  "startGraphemeOffset": 4,
  "endGraphemeOffset": 8,
  "exactQuote": "首屏耗时",
  "prefix": "📱 监测",
  "suffix": "\n仅计冷启动"
}
```

除了引文，锚点还收下前后各最多 32 个字素、字段文本的 SHA-256 摘要，以及创建时的文档摘要。下次打开，预览就能反着走一遍：按字段键找到当前页上的元素，把字素区间换回 DOM 选区，让浏览器算出每一行实际占据的矩形。绘制层把矩形裁到本页的可见范围，换算成页内坐标才上色。原来的一行换成两行，高亮也就自然分成两段。 [DOM 与字素偏移](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/dom-projection.ts) · [高亮与页内裁剪](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/geometry.ts)

## 第一条意见与回复

选区有了持久的地址，审阅人才好把问题贴上去。一按发送，侧栏先出现一条待确认的本地讨论，客户端也给这次创建分配一个 `requestId`。如果所有者的工作副本还有未保存的改动，得先保存正文、同步锚点文档，否则服务端还找不到审阅人眼前这份原文。正文保存失败会中止写入并提示错误。若正文已存好，只是评论同步失败，已经保存的改稿仍然有效。[写入前的正文同步](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/hooks/use-comment-review-mode/prepare-write.ts)

服务端收到的是引文锚点、正文摘要和意见。它按当前权限和版本写入，返回正式线程，侧栏才把待确认的那一条换掉。这里 `requestId` 派得上用场：即便数据库已经写入、响应却在路上丢了，重试时沿用这个请求号，就能取回刚才的线程，侧栏里仍然只有一条提问。[本地发送与确认](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-actions/use-comment-creation.ts) · [评论写入与重试](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/mutations.ts)

作者答「到首屏内容出现」，回复就用 `threadId` 接回这条讨论，`parentCommentId` 指明答的是哪条意见。修改已有线程时，服务端还会拿 `expectedRevision` 核对客户端看到的版本。作者可以在解释清楚后把问题标为已解决，却也可能先去改那句含混的项目介绍。后一种情况下，问题仍待答复，原文的位置却可能已经变了。这两件事分开记录，其中 `anchorStatus` 专门说明引文还能不能找到。

## 改稿后的引文查找

作者改了项目介绍并保存，客户端会重新投影正文，摘要变了才同步新的锚点文档。服务端从这个评论区找出尚未解决、仍带锚点且未删除的线程，首先按 `nodeKey` 找字段。若项目 `p1` 被整条删掉，别的项目里就算也有「首屏耗时」，也不能把这条意见挪过去。只有 `p1` 的介绍还在，才轮到在字段内找那四个字。[正文同步与重定位](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/document-sync.ts)

<figure data-blog-figure="comment-relocation"></figure>

改动如果发生在引文后面，读一遍旧区间就够了：`[4, 8)` 还是「首屏耗时」，定位程序只需刷新上下文。开头的改动恰好发生在前面，旧区间现在读成了「结算页首」。这时在整个字段里找「首屏耗时」，仍然只有 `[7, 11)` 一处命中。前文虽然换了，指向哪四个字倒没有疑问。

从原稿出发，把首段改成 `首页首屏耗时；📱 监测首屏耗时`，有两处引文。第一处后面是分号，第二处前面紧挨「📱 监测」，后面紧跟换行和「仅计冷启动」，所以选第二处 `[11, 15)`。源码里的 `matchingOffsets` 是前后文都匹配的候选，`offsets` 是所有引文匹配的位置。

```ts
const selectedOffset =
  matchingOffsets.length === 1
    ? matchingOffsets[0]
    : offsets.length === 1
      ? offsets[0]
      : null
```

这也解释了开头消失的高亮。改成 `首页首屏耗时；结算页首屏耗时` 后，两处引文都缺少原来的完整上下文，返回 `ambiguous`。直接删去「首屏耗时」，返回 `quote_missing`。两种情况下，面板都保留意见和回复。所有者可以在原讨论上重新选择「结算页」后面的指标名，将同一个线程关联到 `[10, 14)`。[引文查找的优先级](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core/relocation.ts)

## 断线后的事件游标

高亮回到了作者眼前，另一位审阅人的侧栏却可能还停在提问那一刻。假设那条「到首屏内容出现」是在对方断线时发出的。写入成功后，Supabase Realtime 广播的 `invalidate` 只带变更类型和 `eventSeq`。它能提醒浏览器有新消息，具体是哪条回复，还得从事件接口读回来。

<figure data-blog-figure="comment-recovery"></figure>

图里的浏览器断线前读到了 42，重连时收到的通知却是 47。若直接把游标挪到 47，恰好会跳过中间那条回复。于是客户端从自己确实处理过的位置发起 `listEvents(42)`。服务端按升序扫描该评论区里 42 之后的事件，带回受影响线程的当前内容。等事件和线程都写进本地，游标才向前挪。此后即便 47 重复送达，或 45 姗姗来迟，也不用再取一遍。

补读开始时，服务端固定本轮扫描的上界。事件多时，每页取最多 500 条，多查一条判断是否还有下一页。这样即使有人继续回复，当前这轮也能读完。遇到无法识别的通知协议，客户端重新加载评论区快照。[事件日志的分页](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/events.ts) · [接收端的恢复逻辑](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-realtime/use-comment-realtime.ts)

现在再看开头两次改稿，区别只在原来的提问还能不能指向唯一一处「首屏耗时」。补上「结算页」，四个字在 `[7, 11)` 处找得到，高亮就跟过去。首页和结算页都用了同一句话又分不清时，讨论留在原处，等作者重新指认。审阅人即使中途掉线，回来仍能在这个版本的同一条提问下读到答复。
