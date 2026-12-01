---
title: 双栏简历的第二页，为什么左栏是空的
date: '2026-11-29'
duration: 9 分钟
---

把一份数据分析简历从“蓝色横条”换成“深蓝侧栏”：SQL 和 Python 移到了左边，“仓库盘点”的项目介绍留在右边。第一页一切正常，翻到第二页却是一幅奇怪的画面：左边一整条深蓝，里面什么都没有；右边没有停，接着上一页<span data-ink="persist">继续写“列出盘点差异”</span>。

是分页器漏排了吗？还是说，两栏本来就不该一起往下流？

要回答这个问题，不能只盯着模板的颜色和边框，得从第二页实际接上的那段文字开始往回追。下面先看第二页的数字是怎么来的，再倒回去看换模板时内容怎样分到两栏，然后看浏览器怎样量出断点，最后看打印前怎样确认页面没有悄悄变样。

## 第二页从 92 开始

### 先找到这一页的起止位置

先在下面的图里选中第二页。“列出盘点差异”上方标着主栏区间 <mark data-ink="measure">92–186</mark>。示例里每页最多放 100 个单位，这一页却只用了 94。

<figure data-blog-figure="page-slices"></figure>

主栏的总高是 241。第一刀本来可以落在 100，但那里正好切进一行字，只好往回退到 92。第二页从 92 算起，最多到 192，这个范围内最后一个合法断点是 186。

于是分页器只给第二页开一个 `186 - 92 = 94` 高的窗口，再把整栏内容上移 92，露出来的第一行正好是“列出盘点差异”。第三页接走 186–241。

为了方便推演，这里用的是整数；实际量出来的是浏览器里的像素。

### 左栏为什么不能把空位借出去

左栏用同一套算法，排到 54 就结束了。第二页仍然保留着深蓝底色，但左栏内容的窗口高度是 0，看起来就是一条空栏。

那能不能把左边的空白借给右边？不能。一旦右栏变宽，项目介绍就可能重新换行，刚才算出的 92 和 186 也就不成立了。目前的协议支持一到两个区域，每个区域都<strong data-ink="measure">在自己的列宽里独立向下续页</strong>。右栏接着往下排，并不意味着两栏共用一个可以流动的文本框。

## 换模板时，正文去了哪里

### 先加载模板，再验证

点选“深蓝侧栏”时，编辑器手里有两份东西：一份是正在写的简历，另一份是候选模板的 `navy-sidebar@1` 版本。

加载器先查内存和 IndexedDB。缓存里没有这个版本，才从 Supabase 下载；同一版本的并发请求会共用一次下载。

拿到文件后，也不会马上拿去渲染。加载器先核对原文的 SHA-256 与 `content_hash`，再检查 ID、版本和布局协议。如果加载失败，可以留在面板里重试，也可以关掉面板，继续使用原来的“蓝色横条”。

源码：[模板资源加载器](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/source)

<figure data-blog-figure="architecture"></figure>

### 模板里没有正文

在模板定义里搜“仓库盘点”，一个字也找不到。范文是新建简历时复制进去的；换模板时，用来排版的是<span data-ink="persist">作者当前的正文</span>。

把两项技能和一条项目经历取出来，输入大致如下。为了方便看分页，`projectInfo` 的三段话各只保留了开头几个字。

```json
{
  "skill_specialty": {
    "skills": [
      { "entryId": "s1", "label": "SQL", "proficiencyLevel": "熟练" },
      { "entryId": "s2", "label": "Python", "proficiencyLevel": "良好" }
    ]
  },
  "project_experience": {
    "items": [
      {
        "entryId": "p1",
        "projectName": "仓库盘点",
        "projectInfo": "<p>核对账面库存</p><p>列出盘点差异</p><p>生成复盘清单</p>"
      }
    ]
  }
}
```

### 内容先整理成块

技能放在 `skills` 里，项目经历放在 `items` 里。内容适配器按简历原来的顺序取出可见章节，再把它们整理成一个个块。

技能整理成 `kind: "skills"` 的块。第一项技能的 `field.text` 是“SQL · 熟练”，`field.nodeKey` 是 `skill_specialty/s1/skill`。

项目经历整理成 `experience` 块：`p1` 的标题来自 `projectName`，描述保留 `projectInfo` 的 HTML，同样带着对应的字段信息。

### 字段键跟着内容走

为什么每个块里还要带上字段键？因为评论要靠它找回原来的位置。

假设审阅人给“仓库盘点”这个标题留过意见。换模板后，标题可能从日期左侧挪到右侧，页面上也可能出现另一个同名的项目。只要这个标题的字段键仍是 `project_experience/p1/projectName`，<span data-ink="anchor">评论就能回到原来的标题</span>，不会落到别的“仓库盘点”上。

测量页和预览页如果使用同一份快照、同一个参考日期，也可以共用这份内容映射。

源码：[内容映射](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/content/adapt-sections.ts)

## 内容怎样分到两栏

### SQL 是怎么跑到左栏的

“蓝色横条”只有一个主栏。“深蓝侧栏”的 `page.regions` 则把 `skill_specialty` 写进了 <code data-ink="persist">sidebar</code> 的分配表，主栏只写了 <code data-ink="measure">remaining</code>。

先把所有显式分配过的章节收进 `assigned`，剩下的就只是一轮筛选：

```ts
return sections.filter((section) =>
  region.sections === 'remaining'
    ? !assigned.has(section.key)
    : region.sections.includes(section.key),
)
```

SQL 所在的章节已经分给侧栏；“仓库盘点”所在的 `project_experience` 没有被点名，就落进了主栏。`filter` 会保留章节原来的顺序。

协议还有两条约束：必须恰好有一个区域接收 <code data-ink="measure">remaining</code>，并且不允许两个区域点名同一个章节。

源码：[分栏规则](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/declarative/page.ts)

<figure data-blog-figure="templates"></figure>

### 每一栏按自己的规则画

每一栏都从自己的 `document` 节点树开始；没有单独定义时，才沿用模板的树。`sections` 遍历分到这一栏的章节，`section` 决定每一节怎么排。轮到 `blocks` 时，解释器才按块的类型去找对应的节点。

以左栏为例，如果只画两项技能的文字，`contentByKind.skills` 可以写得很短：

```json
{
  "id": "skill-list",
  "type": "repeat",
  "source": "block.items",
  "layout": "stack",
  "children": [{ "id": "skill-name", "type": "field", "binding": "item.field" }]
}
```

`repeat` 第一次取 `item.field`，得到“SQL · 熟练”；第二次取到“Python · 良好”。如果要画技能条，同一条目里的 `item.percentage` 会分别给出 80 和 65。

右栏的 `contentByKind.experience` 则从 `item.title` 取出“仓库盘点”，再把 `item.description` 交给富文本节点。

源码：[节点解释器](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/runtime/declarative-renderer)

[![GResume 编辑器中的简历预览和栏目排序面板](/media/posts/gresume-templates/editor.webp)](/media/posts/gresume-templates/editor.webp)

### 为什么不能随便挪一个节点

试着把上面的 `field` 节点直接移到文档根部。那里没有正在遍历的技能，自然也没有 `item.field`，所以 `declarative-page@1` 的校验器会拒绝这份定义。

校验器和渲染器共用同一张绑定表。定义最多可以有 512 个节点、16 层深；一个 `repeat` 虽然能展开许多条目，展开后的节点总数也另有 30,000 的上限。

## 92 这个断点是怎么量出来的

### 可复用的部件替分页做不了决定

页头、折角色带、经历标题，都可以做成可复用的部件。“经典蓝金”就是在早期应届生与前端开发范文共用的布局上，加了五个视觉部件。对照全民简历的十个版式，三列标题可以用网格拼，技能条也能共用。

可到了双栏，左边的技能早已画完，右边还剩半段介绍。再加一个视觉部件，也算不出介绍该在哪一行断开。要找到 92 这样的边界，只能先按最终版式把内容真正排一遍。

### 先算出两栏各自的行宽

先从 A4 页的可用宽度里扣掉栏间距，再按区域权重分配剩余宽度，最后从每栏扣掉左右内边距。隐藏的测量页就按这个宽度，把两栏各排一遍。

字号也必须和成品一致。比如 `contentSize` 会解析成用户字号的 0.875 倍，同一句盘点说明，字号大一号就可能多换一行。

### 再从文字的实际边缘找断点

`Range.getClientRects()` 会给出一段文字在各行实际占据的矩形。每一行的上沿和下沿都可以成为候选断点；如果这条横线会切进另一段文字、图片或不可拆分的元素，这个断点就要剔除。

分页器在<strong data-ink="measure">本页高度内取最后一个合法断点</strong>。一个都放不下，才会报错。

源码：[断点与区间计算](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/utils/boundaries.ts)

### 先出首页，再排完整份

在模板库里，有时第一页已经出现了，分页器却还没拿齐测量所需的东西。

验收时，目录里有 100 套模板：69 套单栏，31 套双栏。每批展示 12 张卡片，接近视口时才加载缩略图。打开详情页，先出现的是范文的静态首页，稍后才换成可以翻页的正文。

| 预览耗时（中位数） |  旧构建 |  新构建 |
| ------------------ | ------: | ------: |
| 看到静态首页       |  311 ms |   43 ms |
| 首次排完整份范文   | 1028 ms | 1093 ms |

这组数据取自默认模板：在桌面上交替运行三组新旧生产构建，回放同一批资源；网络基础延迟 65 ms，下载限速 1.5 MiB/s，CPU 两倍减速；模板请求另加 220 ms，图片另加 80 ms。

静态首页<span data-ink="measure">从 311 ms 提前到 43 ms</span>，但首次完成整份分页反而<span data-ink="limit">多用了 65 ms</span>。

源码：[模板预览实现](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/template/components/preview-workspace)、[模板库测量记录](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/docs/superpowers/specs/2026-11-26-template-gallery-performance-acceptance.md)

### 等字体、图片和布局都稳定

回到正在换模板的编辑器。即使模板资源已经标成 `ready`，也不能马上拿眼前这一页去打印。后备字体如果比最终字体稍窄，刚才算出的 92 就可能落在文字中间。

所以分页器要先等渲染树就绪、字体载入、图片解码，再比较相邻两帧的区域尺寸、文字位置和断点。<strong data-ink="anchor">两次测量一致</strong>，才发布分页结果；最多等八帧，八帧之后还在变化就报错。如果失败的是必需的图片，重试时可以复用已经校验过的模板定义。

<figure data-blog-figure="runtime"></figure>

### 编辑时保留旧页，排好再替换

作者还在改简历的时候，上一次排好的页面可以先留在屏幕上，避免滚动位置突然跳动。正文、区域尺寸或图片来源一变，就会触发重新测量。应用模板和打印，都要等当前这份简历排好。

源码：[分页状态](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-pagination-plan.ts)

## 打印之前，还得再量一次

### 应用模板前，先确认正文没变

光有断点还不够，还要防另一种变化：把“仓库盘点”改成长度相近的“门店盘点”，每一行可能仍在原位，预览里的名字却已经是旧的了。

面板会用候选模板、参考日期，以及去掉旧模板绑定的简历快照，生成一个 <code data-ink="anchor">contentKey</code>。点击“应用”时，再用当前正文算一次；两边相符，才写入 <code data-ink="anchor">templateBinding</code>。以后撤销换版，也只还原这个字段，期间补写的介绍仍然留在正文里。

源码：[切换时的内容校验](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/template-switch/utils.ts)

### 历史版本带着当时的模板走

下次打开简历时，绑定会告诉系统该取哪个模板版本。历史页从所选快照里读出正文和绑定。分享时还会保存当时的模板定义，以及按内容哈希引用的素材清单，所以目录日后换了推荐模板，旧的分享链接仍能排出发布时的版式。

### 打印副本不是预览页

导出 PDF 时，`react-to-print` 会把简历复制进一个 iframe。这份副本有自己的布局，要等那里的字体和图片就绪，再重新测一次，然后逐页核对每栏的起止键、裁剪高度和内容偏移。

以前面那一页为例，第二页的右栏应该高 94，正文顶部应该位于窗口上方 92 处。全部对上，才会调用浏览器打印。

源码：[打印副本校验](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/validate-print.ts)

### 一条边框也会改变可用高度

<span data-ink="limit">一条 1 px 的边框</span>，就足以让打印前的校验失败。

“经典蓝金”的一份简历，正文高约 1097.55 px，测量区有 1098.52 px，刚好够放一页。可打印副本从预览里继承了边框，上下各占 1 px，留给正文的只剩 1096.52 px，这一页就放不下了。

`@media print` 确实会去掉边框，但执行校验时，浏览器还没有进入打印模式。后来把纸边改成不占空间的内描边，两次测量才终于一致。

源码：[打印前的测量与调用顺序](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-resume-print.ts)

<figure data-blog-figure="print-sequence"></figure>

### 导出后，再抽查第二页

双栏版导出后，可以用 `pdftotext` 单独抽出第二页，核对换页处的文字：

```terminal
pdftotext -f 2 -l 2 -layout resume.pdf -
```

开头的例子里，第二页应该能读到“列出盘点差异”，读不到第一页左栏里的 SQL 和 Python。

如果想让技能也排到右边，只要从侧栏的分配表里移除 `skill_specialty`，<code data-ink="measure">remaining</code> 就会接住它。但如果想让同一段文字从左栏底部接到同一页的右栏，就不是改分配表能解决的了，分页器还得新增一条跨栏接排的规则。

<figure data-blog-figure="pipeline"></figure>

## 回到第二页

现在可以回答开头的问题了。第二页的左栏是空的，不是分页器漏排了 SQL 和 Python，而是技能区在第一页就已经排完了；双栏协议又让右栏的项目介绍在自己的宽度里继续往下排。

右栏从 92 开始，是因为更早的切口会切进一行字；停在 186，是因为那是这一页里最后一个完整、合法的断点。

这两个数字也不是模板里写死的。正文、列宽、字号、字体、图片，任何一项变了，换行的位置都可能跟着变。所以屏幕上排完还不够，<strong data-ink="measure">打印用的 iframe 里还要再量一遍</strong>。从内容映射、布局测量、分页状态到打印校验，每一步都是为了让同一段文字，在换模板、翻页、打印之后，仍然落在该在的位置。
