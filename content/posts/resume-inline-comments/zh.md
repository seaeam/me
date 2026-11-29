---
title: 简历全文评论的定位与同步
date: '2026-11-29T22:20:00+08:00'
duration: 7 分钟
---

以一条项目经历为例。简历里写的是「结算页改版」。审阅人选中介绍里的「首屏耗时」，问「计时到首屏内容出现，还是到页面可交互？」作者把「监测首屏耗时」改成「监测结算页首屏耗时」，保存后，高亮跟着往后移了三个字。再把这一行换成「首页首屏耗时；结算页首屏耗时」，讨论还在，高亮却消失了。

这两种结果取决于评论保存了什么。每条讨论都属于一个简历版本。讨论里有第一条意见、后续回复，还有一个锚点，记着选了哪个字段里的哪段文字。正文改动时，定位程序用锚点去找原文。有人回复时，审阅端按事件序号取回更新。换模板可能改变高亮在纸上的位置，断网可能推迟收到回复，这两件事各走一条路径。

<figure data-blog-figure="comment-architecture"></figure>

## 版本与评论区

编辑器审阅的是活动版本。分享页则从链接的发布记录找到对应的 `versionId`，再进入该版本的评论区。假设两条链接发布的是同一版本，一位访客从第一条链接评论了「首屏耗时」，另一位从第二条链接也能读到这条意见。两条链接仍可分别设置是否允许写评论。协作会话里的只读成员可以看讨论，有编辑权限的成员可以发起讨论。

在项目介绍里补上「结算页」并保存，还是在改当前版本，原有评论需要重新定位。**手动新建版本**时，数据库冻结旧版本，把正文和锚点文档复制给新版本，为它建一个空评论区。已经发布的链接仍指向旧版本。此时打开新版本看不到那条意见，返回旧版本仍能看到。[版本与评论区的创建](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/migrations/20260814000001_add_version_centric_resume_comments.sql)

## 从浏览器选区到字段锚点

这条项目经历的条目 ID 为 `p1`。表单里的 `projectInfo` 保存两段 HTML。第一段把指标名加粗，第二段注明测量条件。

```html
<p>📱 监测<strong>首屏耗时</strong></p>
<p>仅计冷启动</p>
```

浏览器的 `Range` 把选区起点记在粗体文本节点的偏移 0，终点记在这个节点的偏移 4。换一个模板，粗体外面可能多包一层元素。分页后，同一个字段还可能在不同纸页的 DOM 里各有一份。离开当前预览，这两个 DOM 端点就不够用了。

### 字段键与字素区间

构建锚点文档时，项目栏目把 `projectInfo` 投影为名叫 `content` 的可评论字段。栏目键、条目 ID 和字段键合在一起，得到 `project_experience/p1/content`。即使把这条经历移到列表末尾，已有的条目 ID 仍是 `p1`。字段内的非空文本块按顺序用换行连接，示例的投影是 `📱 监测首屏耗时\n仅计冷启动`。[字段投影与节点键](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core)

预览端也要算出同样的文本位置。它从选区两端向上找到带字段键和块序号的元素，收紧没有实际选中文字的边界，并排除隐藏页和测量用的副本。选区可以跨过同一字段内的段落。从项目名一直拖到介绍，两个端点属于不同字段，就无法生成一个锚点。[选区解析](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/selection.ts)

在拼接后的字符串里，📱 占两个 UTF-16 代码单元，空格和「监测」又占三个，「首」的字符串下标是 5。定位使用字素簇计数，📱 只算一个，「首」的偏移便是 4。引文长四个字素，保存的区间左闭右开，为 `[4, 8)`。换行占下一个位置，第二段的「仅」从 9 开始。下面节选这次选择生成的锚点。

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

前后文各取最多 32 个字素。锚点还存着字段文本的 SHA-256 摘要和创建时的文档摘要。反过来画高亮时，预览用字段键找到当前页上的元素，把字素边界换回 DOM 端点。浏览器给出选中文字的行框，绘制层只留下与本页可视区域相交的部分，再换算为页内坐标。「首屏耗时」即使换行，也能按新排版画出高亮。[DOM 与字素偏移](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/dom-projection.ts) · [高亮与页内裁剪](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/geometry.ts)

## 第一条意见与回复

选中「首屏耗时」并提交意见后，面板会先显示一条发送中的本地讨论。客户端给这次创建分配 `requestId`。在所有者的工作副本里，如果简历还有未保存的修改，写入前先保存并同步锚点文档。正文没能保存时，面板会提示失败。保存成功、评论同步失败时，已经保存的简历仍然有效。[写入前的正文同步](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/hooks/use-comment-review-mode/prepare-write.ts)

服务端按当前访问权限和版本处理请求。创建线程时，客户端一并提交引文锚点、正文摘要和意见。成功响应带回正式线程，面板据此替换本地那一条。如果数据库已经写入，响应却在途中丢了，重试同一个请求号可以取回先前的结果。侧栏里仍然只有原来的那条提问。[本地发送与确认](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-actions/use-comment-creation.ts) · [评论写入与重试](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/mutations.ts)

项目作者回答「到首屏内容出现」时，回复指向同一个 `threadId`，用 `parentCommentId` 指明回答哪一条。修改已有线程还会带上 `expectedRevision`，让服务端检查客户端看到的线程版本。把讨论标为已解决，记录的是问题是否处理完。引文能否在正文里找到，则由 `anchorStatus` 单独记录。一条尚待答复的评论也可能已经失去原文位置。

## 改稿后的引文查找

所有者保存改过的正文后，客户端重新投影。摘要变化时才同步新的锚点文档。服务端取出这个评论区里尚未解决、仍有锚点且未删除的线程，逐条用 `nodeKey` 查新字段。删掉项目 `p1` 后，即使另一条项目也写着「首屏耗时」，这条意见仍会失去关联。字段还在时，才有下面几种结果。[正文同步与重定位](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/document-sync.ts)

<figure data-blog-figure="comment-relocation"></figure>

定位程序先读旧区间。如果 `[4, 8)` 仍然是「首屏耗时」，就沿用这个位置并刷新上下文。补上「结算页」以后，旧区间读出的是「结算页首」。程序转而在同一字段里找完整引文，只有 `[7, 11)` 一处。虽然前文已经变了，位置仍然能确定。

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

另一位审阅人可能错过「到首屏内容出现」这句回复。评论写入成功后，Supabase Realtime 广播 `invalidate`，载荷包含变更类型和 `eventSeq`。接收端得知评论区有更新，具体改了哪条讨论，还要向事件接口读取。

<figure data-blog-figure="comment-recovery"></figure>

以图里的序号为例。浏览器已经处理到 42，重连时收到 47 的通知。如果直接把本地游标设为 47，中间的回复就会被跳过。客户端实际调用 `listEvents(42)`。服务端按升序扫描这个评论区里大于 42 的事件，取出受影响线程的当前内容。客户端一起应用事件和线程，再推进游标。之后又收到相同的 47，或者晚到的 45，都可以忽略。

补读开始时，服务端固定本轮扫描的上界。事件多时，每页取最多 500 条，多查一条判断是否还有下一页。这样即使有人继续回复，当前这轮也能读完。遇到无法识别的通知协议，客户端重新加载评论区快照。[事件日志的分页](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/events.ts) · [接收端的恢复逻辑](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-realtime/use-comment-realtime.ts)

再打开这份简历，先由版本决定能读到哪组讨论。正文只补了「结算页」，原问题会落在 `[7, 11)` 的「首屏耗时」上。正文有两个无法区分的候选，高亮就等人重新关联。期间漏收的回复可以补读回来，仍接在原来的问题下面。
