---
title: 划词评论的锚点与重定位
date: '2026-11-29'
duration: 7 分钟
---

一份简历在介绍结算页改版时，提到了“<mark data-ink="edit">首屏耗时</mark>”。审阅人选中这四个字，提了一个问题：

> 计时到首屏内容出现，还是到页面可交互？

作者随后在原句里补上了“结算页”，高亮跟着往后挪了三个字。换一种改法，作者在同一行分别写上首页和结算页的指标，两处都叫“首屏耗时”。保存之后，刚才的问题还在侧栏里，简历上却没有一个字被高亮。

评论区是按版本取回整条讨论的，所以问题本身不会丢。但简历上的高亮要精确到字：如果整篇简历里有好几处“首屏耗时”，系统只靠猜，这条回复就可能挂到另一个指标上。

要弄清高亮为什么能选中正确的那一句话，得回到审阅人刚松开鼠标的那一刻。

<figure data-blog-figure="comment-architecture"></figure>

## 选中文字的那一刻

### 从两段 HTML 开始

被评论的这句话，最初写在第一条项目经历 `p1` 的 `projectInfo` 里。编辑器保存了两段 HTML：第一段里有一个加粗的指标名，第二段是测量条件。

```html
<p>📱 监测<strong>首屏耗时</strong></p>
<p>仅计冷启动</p>
```

### 为什么不能直接存浏览器给的 Range

选中文字后，浏览器给出的 `Range` 非常精确：从 `<strong>` 里那个文本节点算起，偏移量是 0 到 4。

但这两个端点只在眼前这棵 DOM 树上有效。下次换个模板，粗体外面就可能多出一层元素；同一个字段还可能在不同页、不同副本里各有一份 DOM。所以锚点不能依赖 DOM，得换一套<strong data-ink="anchor">与排版无关的坐标</strong>。

### 给字段一个固定的键

项目条目有 ID，换模板之后仍能认出来。哪怕把它移到列表末尾，`p1` 还是同一条经历。

评论用 `content` 表示可审阅的项目介绍，于是这个字段有了一个固定的键：`project_experience/p1/content`。把它下面所有非空的文本块按顺序用换行连起来，上面那两段 HTML 就投影成：

```text
📱 监测首屏耗时
仅计冷启动
```

源码：[字段投影与节点键](https://github.com/506-fetl/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core)

### 选区怎么落回文字

有了这串投影文字，就可以把选区放回去了。预览从选区的两端往上找字段键和块序号，同时跳过隐藏页和测量副本，两端没有选中文字的部分也会被裁掉。

如果是从第一段拖到第二段，两个端点仍然属于同一个字段，没有问题。但如果从项目名一直拖进介绍，选区就跨过了字段边界，按[规则](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/selection.ts)，这样的选区不能存成一条引文。

### “首”在第几位：两套坐标

把项目介绍的第一行放到浏览器控制台里数一遍，会得到两个答案：

```js
const line = '📱 监测首屏耗时'
const chars = new Intl.Segmenter('zh', { granularity: 'grapheme' })

line.indexOf('首') // 5
Array.from(chars.segment(line), (part) => part.segment).indexOf('首') // 4
```

1. 按字符串下标，“首”是 5。📱 占两个 UTF-16 代码单元，空格和“监测”又占三个。
2. <span data-ink="measure">按字素簇计数</span>，“首”是 4。📱 只算一位。

评论用的是第二套。这样“首屏耗时”四个字占 `[4, 8)`，位置 8 是换行，第二段的“仅”从 9 开始。

### 锚点里存了什么

存下来的锚点就用字素簇坐标：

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

### 折行之后，高亮怎么画

只换模板的话，字段里的文字没变，凭这套坐标仍然知道该高亮哪四个字。问题在于排版：模板一窄，“首屏”还留在上一行，“耗时”已经折到了下一行，同一个区间该怎么画？

预览先用字段键在当前页找到 `p1` 的项目介绍，再把 `[4, 8)` 还原成浏览器里的 `Range`。有了这两个端点，浏览器就能算出这四个字在每一行各占哪一块矩形：“首屏”一块，“耗时”一块。预览再把这些矩形裁到当前页的可见范围内，<span data-ink="edit">一条评论就画出了两块高亮</span>。

源码：[DOM 与字素偏移](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/dom-projection.ts) · [高亮与页内裁剪](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/anchors/geometry.ts)

### 为什么还要存原文和前后文

换模板只动排版，照原来的位置取四个字，取出来的仍是“首屏耗时”。可如果作者连原句也改了，单凭位置就说不准当初选的是什么。

所以锚点除了记下字段文本的 SHA-256 和创建时的文档摘要，还留了一份审阅人选中的原文 <code data-ink="edit">exactQuote</code>，以及前后各最多 32 个字素簇的上下文。在这个例子里，连换行和下一段的“仅计冷启动”都收进了 `suffix`。

## 改完之后，怎么重新找到“首屏耗时”

### 先按位置读

像开头那样，在“监测”后面补上“结算页”，原先排在第 4 位的“首”就往后挪了三个字。这时如果还按 `[4, 8)` 去读，读出来的是“结算页首”。

好在改动只发生在介绍里的几个字，`p1` 仍是同一条项目经历。顺着锚点里的 <code data-ink="anchor">nodeKey</code> 找回它的介绍，就知道该去哪里找“首屏耗时”了。

### 服务端先拿到新正文

不过，服务端得先拿到改过的介绍。作者保存简历时，客户端会按前面的规则把正文重新投影一遍；算出来的文档摘要和上次不同，才把新的锚点文档发过去。

服务端拿它去核对当前评论区里所有仍挂着引文的讨论，已经删除或已解决的就跳过。轮到刚才那条提问时，如果按 <code data-ink="anchor">nodeKey</code> 连 `p1` 的介绍都找不到，比如作者把整条经历删了，锚点就解除关联，原因记为 <code data-ink="limit">node_missing</code>。别的项目就算也提到了“首屏耗时”，那也是另一条经历，不会拿来凑数。

源码：[正文同步与重定位](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/document-sync.ts)

### 旧区间还对得上吗

<figure data-blog-figure="comment-relocation"></figure>

图里这几种改法，动的都是 `p1` 的介绍；第二段“仅计冷启动”始终留着，起点也都是同一句“📱 监测首屏耗时”。

服务端找到这个字段后，先拿旧区间里的文字和 <code data-ink="edit">exactQuote</code> 对一遍：对得上，位置就不动；对不上，才按引文重新找。所以同样是添上“结算页”，添在指标名前面还是后面，高亮的位置会不一样。

| 改过的第一段                | `[4, 8)` 读到什么 | 高亮位置                           |
| --------------------------- | ----------------- | ---------------------------------- |
| `📱 监测首屏耗时（结算页）` | `首屏耗时`        | 留在 `[4, 8)`，更新前后文          |
| `📱 监测结算页首屏耗时`     | `结算页首`        | 字段里只找到这一处，移到 `[7, 11)` |

### 两处都叫“首屏耗时”

如果作者还想在同一行写上首页的指标，把原句改成 `首页首屏耗时；📱 监测首屏耗时`，再按引文去找，`offsets` 里就会冒出两个位置。

引文只能说明选的是这四个字，分不出是哪一个“首屏耗时”。能分辨的，是<strong data-ink="anchor">当初一起存下的前后文</strong>。这时那个换行就派上用场了：

- 第一处的“时”后面紧跟着分号；只有第二处写完“时”就换了行，接上“仅计冷启动”。
- 再看前面，第二处的前文“📱 监测”也和当初划词时一样。

这样筛一遍，前后文都吻合的 `matchingOffsets` 里就只剩第二处，高亮落在 `[11, 15)`。

```ts
const selectedOffset =
  matchingOffsets.length === 1
    ? matchingOffsets[0]
    : offsets.length === 1
      ? offsets[0]
      : null
```

再回头看开头那份没有高亮的简历，它写的是 `首页首屏耗时；结算页首屏耗时`。第二处后面倒是也换了行，前面却从“📱 监测”变成了“结算页”，同样对不全。

两处都叫“首屏耗时”，又都凑不齐当初的前后文，<span data-ink="limit">服务端没有把握，就不猜</span>。于是 `selectedOffset` 取 `null`，锚点的 `anchorStatus` 记为 `detached`，原因是 <code data-ink="limit">ambiguous</code>。

### 找不到，或者分不清

如果作者把介绍里的“首屏耗时”整个换成了“接口耗时”，预览上同样没有高亮。这一回，整个字段里连一处引文都找不到，原因记为 <code data-ink="limit">quote_missing</code>。

至于两个指标分不清的那种情况，简历所有者可以在原来的讨论上重新选一次。选中“结算页”后面那四个字，原来那条提问就重新挂回了 `[10, 14)`。

源码：[引文查找的优先级](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/shared/resume-comment-core/relocation.ts)

## 评论属于哪个版本

### 分享链接先指向一个版本

要重新关联，得先在侧栏里找到原来那条提问。审阅人从分享链接打开简历时，侧栏按发布记录里的 <code data-ink="persist">versionId</code> 去读这个版本的评论区。原句后来还能不能找到，都不影响它取回这条讨论。

所以两个人哪怕拿到的链接不同，只要指向同一个版本，看到的就是同一条提问。至于能不能接着回复，还要看各自那条链接给了什么权限。

### 保存不会新建版本

像开头那样添上几个字再保存，版本没有变，<span data-ink="persist">作者和审阅人用的还是同一个评论区</span>。

等作者手动新建版本，数据库才会冻结旧版，把正文和锚点文档复制给新版，再另开一个空的评论区。于是两个版本里的项目介绍起初一字不差，刚才的提问却只在旧版里看得到。审阅人手里原来的分享链接仍指向旧版，打开就能找到那条提问。

源码：[版本与评论区的创建](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/migrations/20260814000001_add_version_centric_resume_comments.sql)

## 发表评论和回复

### 谁能在哪个版本里说话

从编辑器里打开简历，侧栏跟着当前活动版本走。只读的协作成员能看到这个版本里的讨论；有编辑权限的成员还可以选中一段话，发起自己的提问。

点下发送时，客户端会给这次提问分配一个 `requestId`，侧栏里随即多出一条待确认的讨论。

### 先保存正文，再提交评论

侧栏可以先把提问显示出来，但要把它连同引文一起存好，还得看选中的字有没有随正文保存。

比如简历所有者刚在编辑器里补上“结算页”，还没保存就选中这几个字发表了评论。评论的<strong data-ink="anchor">引文必须指向一段已经存在的正文</strong>，所以编辑器要先保存正文，再同步锚点文档，最后才提交评论。

这个顺序带来两种结果：正文没存下来，评论也发不出去；正文已经存好、只是后面的评论同步出了错，那三个新添的字也已经进了简历。

源码：[写入前的正文同步](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/hooks/use-comment-review-mode/prepare-write.ts)

### 重试也只出现一次

服务端核对过权限和版本，把引文锚点和提问都存好之后，侧栏就用返回的这条讨论，换掉待确认的那一条。

但数据库写完了，响应也可能丢在回来的路上。这时再点重试，刚才的 `requestId` 就派上了用场：服务端凭它认出这是同一次发送，把已经存好的记录再返回一次，审阅人的问题也就只会出现一遍。

源码：[本地发送与确认](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-actions/use-comment-creation.ts) · [评论写入与重试](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/mutations.ts)

### 回复挂在提问下面

有了这条正式的讨论，作者就可以在审阅人的提问下面回一句“到首屏内容出现”。

回复沿用讨论的 `threadId`，具体回到哪一条评论，由 `parentCommentId` 指向那条提问。因为改的是已有讨论，请求还会带上 `expectedRevision`，服务端据此核对作者看到的是哪一次修订。

回复之后，作者可以把问题标为已解决，也可以留着，让审阅人再看一眼。前面提到的 `anchorStatus` 只管简历上还能不能找到那四个字，和讨论是否解决没有关系。

## 错过了回复怎么办

### 通知只说“有变化”

“到首屏内容出现”这句回复，作者已经发出去了，审阅人那边却未必看得到。

假设审阅人的浏览器读到第 42 号事件时掉了线，作者是在这之后回复的。等审阅人重新连上，Supabase Realtime 发来的 `invalidate` 通知已经到了 `eventSeq = 47`。通知里只有变更类型和序号，作者到底回了什么，还得去评论区里取。

<figure data-blog-figure="comment-recovery"></figure>

### 游标不能直接跳到 47

那该从哪个序号往后取？47 是刚收到的通知上写的，审阅人的浏览器上次却只读到 42。

游标记的是<span data-ink="measure">浏览器已经处理完的位置</span>。如果现在就把它记成 47 再往后读，恰好会把断线期间的回复跳过去。所以这里发出的是 `listEvents(42)`：服务端从 42 往后按顺序读出 43 到 47 这五条事件，把它们涉及的讨论按当前内容一并取回来。

等浏览器处理完这批事件，作者的回复出现在侧栏里，游标才移到 47。往后即使又收到一次 47，或者第 45 号通知来得晚了些，浏览器看一眼游标就知道可以跳过。

### 补读也有尽头

这五条事件一页就读得完。但如果审阅人离开得很久，积下来的事件得翻好几页，翻页的同时还可能有人接着回复。补读总得有个尽头，否则一边读一边有新回复，这一轮就永远读不完。

所以服务端在开始补读时，先记下当时的最后一个序号，只查到那里为止。每页最多返回 500 条，多查的第 501 条用来判断还有没有下一页；超过这一轮上界的新事件，留到下一轮再读。

万一连通知用的协议版本都认不出来，浏览器还可以重新载入当前评论区的快照。

源码：[事件日志的分页](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/supabase/functions/resume-comments/events.ts) · [接收端的恢复逻辑](https://github.com/506-fetl/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/features/resume-comments/hooks/use-comment-realtime/use-comment-realtime.ts)

## 高亮会断，讨论还在

回到开头那条没有高亮的评论。简历上的高亮靠锚点去找：先认字段，再核对区间里的文字，对不上就按引文和前后文重新定位。找得到就画出来，分不清就不猜，找不到就解除关联。

而<strong data-ink="persist">讨论本身挂在版本的评论区里</strong>，不依赖高亮。

假如作者后来把“首屏耗时”从项目介绍里删了，审阅人重新打开原来的分享链接，简历上已经找不到这四个字；但点开侧栏里自己的提问，下面仍然留着作者回的那句“到首屏内容出现”。
