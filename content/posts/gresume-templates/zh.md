---
title: 声明式模板引擎
date: '2026-11-29'
duration: 9 分钟
---

一份数据分析简历里，SQL 和 Python 原本排在“仓库盘点”项目下面。把模板从**蓝色横条**换成**深蓝侧栏**，两项技能一起移到左栏，项目介绍留在右栏。假设盘点过程写满了第一页，翻页后，右栏从“列出盘点差异”接着排，左栏只剩深蓝底色。

换版前后，“仓库盘点”都在同一条项目经历里。变的是模板给它留了多宽的地方，以及这一栏填满后从哪里接着排。GResume 把这两件事分开处理：模板的 JSON 决定章节放在哪一栏、每一项怎么画，简历正文提供项目名、介绍和技能。两份数据交给同一个解释器，先排出完整的左右两栏。预览和 PDF 需要分页时，再沿着每栏实际排出的文字找断点。

<figure data-blog-figure="architecture"></figure>

## 模板版本与简历正文

打开模板库，先看到的是一张张卡片，还用不到自己的简历。库里有 100 套版式，69 套单栏、31 套双栏，目录每次展示 12 张，卡片快进入视口才加载缩略图。点开深蓝侧栏的详情，页面也先放一张静态首页，等引擎排完范文才换上能翻页的预览。

先放一张静态首页，能少等多久？下面三组桌面测试交替运行新旧生产构建，均使用默认模板，回放同一份资源，模拟相同的网络延迟。带宽限制为 1.5 MiB/s，CPU 两倍减速。

| 预览耗时（中位数） |  旧构建 |  新构建 |
| ------------------ | ------: | ------: |
| 看到静态首页       |  311 ms |   43 ms |
| 首次排完整份范文   | 1028 ms | 1093 ms |

省下的是等第一眼预览的时间，完整分页反而略慢。[模板预览实现](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/template/components/preview-workspace)

挑好版式，点选“深蓝侧栏”，预览的对象才从范文换成正在编辑的简历。面板先记下候选版本 `navy-sidebar@1`，加载器凭这个版本查内存和 IndexedDB。两处都没命中才向 Supabase 取定义，同时等这个版本的请求可以共用一次下载。拿到文本先计算 SHA-256，与 `content_hash` 核对，再解析 JSON，检查模板 ID、版本和布局协议。取不到指定版本就留在面板里重试，此时关掉面板，简历仍用原来的蓝色横条。[模板资源加载器](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/source)

模板定义里找不到“仓库盘点”这四个字。范文只在创建简历时复制一次，换模板时，项目名和介绍都从当前简历取。下面是这份简历里要排的两个章节，`projectInfo` 的三段分别讲核对库存、找出差异和安排复盘，各留了开头几个字。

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

### 字段与条目 ID

这两段数据还不能直接排进模板。技能存在 `skills`，项目存在 `items`，条目的形状也不同。内容适配器按原顺序取出可见章节，把技能整理成 `kind: "skills"` 的块。第一项 `s1` 要显示的“SQL · 熟练”放在 `field.text`，它的字段键 `skill_specialty/s1/skill` 放在 `field.nodeKey`。轮到项目，块类型换成 `experience`：`p1` 的 `projectName` 成了标题，`projectInfo` 的 HTML 则连同对应字段一起放进描述。

保留字段键的用处，在改版后看一条评论就明白了。有人给“仓库盘点”的项目名留了意见，意见指向的是 `project_experience/p1/projectName`。标题挪到日期另一侧，甚至再加一条同名项目，这个键都还指着 `p1`。测量页和预览页如果使用相同的简历快照与参考日期，也可以共用刚才的字段映射。[内容映射](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/content/adapt-sections.ts)

## 两栏的章节与节点

字段已经齐了，还得决定给哪一栏。“蓝色横条”只有一个主栏，所有章节都交给它。“深蓝侧栏”则在 `page.regions` 里点名把 `skill_specialty` 分给 `sidebar`，主栏只写了一个 `remaining`。这个“剩余”的范围由 `assigned` 决定，引擎先收集所有显式分配的章节键，再运行下面的筛选。

```ts
return sections.filter((section) =>
  region.sections === 'remaining'
    ? !assigned.has(section.key)
    : region.sections.includes(section.key),
)
```

代入这份简历，`skill_specialty` 在集合里，`project_experience` 不在。因此左栏得到技能，右栏得到“仓库盘点”所在的项目章节。`filter` 保留原有顺序。模板校验要求恰好有一栏接收剩余章节，同时禁止两栏指定同一个键。[分栏规则](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/declarative/page.ts)

<figure data-blog-figure="templates"></figure>

### 从 repeat 到 SQL

解释器从每栏的 `document` 节点树开始，区域没有单独定义时沿用整份模板的树。`sections` 遍历刚分到这一栏的章节，按 `section` 的配置绘制各节。`blocks` 节点再按块类型选排法。对左栏的技能，模板的 `contentByKind.skills` 可以这样写。这个最小示意只保留文字。

```json
{
  "id": "skill-list",
  "type": "repeat",
  "source": "block.items",
  "layout": "stack",
  "children": [{ "id": "skill-name", "type": "field", "binding": "item.field" }]
}
```

`repeat` 遍历两项技能。第一轮的 `item.field` 读出“SQL · 熟练”，第二轮读出“Python · 良好”。如果模板要画技能条，同一条目上的 `item.percentage` 会把“熟练”换算为 80、“良好”换算为 65。右栏则展开 `contentByKind.experience`。轮到条目 `p1` 时，字段节点从 `item.title` 读出 **仓库盘点**，富文本节点从 `item.description` 取到项目介绍。[节点解释器](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/runtime/declarative-renderer)

[![GResume 编辑器中的简历预览和栏目排序面板](/media/posts/gresume-templates/editor.webp)](/media/posts/gresume-templates/editor.webp)

`item.field` 只有在遍历技能条目时才有值。把示意里的字段节点直接放到文档根部，`declarative-page@1` 的校验器就会拒绝这份定义。校验和渲染都查同一张绑定表。定义最多 512 个节点，最多嵌套 16 层。运行时另有 30,000 个节点的上限，因为定义里的一个 `repeat` 在简历里可能展开很多次。

## 分区分页

最早的应届生范文和前端开发范文共用一个布局。“经典蓝金”后来加了五个视觉部件，页头、折角色带和经历标题都可以单独画。对照全民简历的十个版式，三列标题可以用网格拼，各种技能条也能共用组件。深蓝侧栏遇到的却是整张纸的问题：左栏的技能早就排完了，右栏还有半段盘点介绍。第二页该从哪一行接起，取决于右栏已经排了多少。

要知道右栏已经排了多少，得先让浏览器把它从头排一遍。光看项目介绍有几个字推不出行数：同样一句盘点说明，字号一大就可能从一行变两行。模板里的 `contentSize` 还要先换成用户字号的 0.875 倍，分页器最后量的是这个字号在实际列宽下排出的行。

### 各栏的测量与断点

引擎先从 A4 的可用宽度里减去栏间距，按模板的宽度权重分配余量，再扣掉各栏的左右内边距。隐藏的测量页按这个宽度把每栏从头排到尾。`Range.getClientRects()` 给出每段文字实际占据的行框。分页器收集行的上下沿，再排除会切进其他文字行、图片或不可拆元素的断点。一页之内取最后一个合法断点。连一个都放不下时，分页器会报告错误。[断点与区间计算](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/utils/boundaries.ts)

<figure data-blog-figure="page-slices"></figure>

图中每页可用高度取 100，两栏各自从 0 开始计数。主栏总高 241，第 100 处穿过一行项目介绍，往前最近的合法断点是 92。第一页于是显示 0–92。第二页从 92 开始，理论上能排到 192，最后一个合法断点落在 186。因此裁剪窗口高 `186 - 92 = 94`，窗口里的主栏内容上移 92。剩余的 186–241 排在第三页。这些整数是示意坐标，实际断点以浏览器测出的像素为准。

同一把尺放到左栏，量到 54 就已经没有内容了，整份简历却要按较长的主栏排三页。于是第二页侧栏的裁剪窗口高度是 0，底色仍画满。看起来可以把空位借给右栏，可一旦把右栏加宽，“列出盘点差异”后面的说明就会重新换行，先前量出的 92 和 186 也跟着失效。这就是第二页仍沿用原来列宽的原因。

### 字体、图片与重测

例子里第二页从 92 开始，有个前提：测量和显示用的是同一套字体。如果测量时还是后备字体，等正式字体载入，92 可能正好落在一行字中间。这时预览里已经看得见“仓库盘点”，但“应用”按钮还得再等一会儿。资源状态 `ready` 只说明模板定义和必需素材已经备齐，分页器还要等渲染树就绪、字体载入、图片解码，才能开始测量。

<figure data-blog-figure="runtime"></figure>

那怎样知道布局已经定下来？分页器会比较相邻两帧的区域尺寸、文字位置和断点签名。连续两帧都相同才发布结果，最多等八帧。八帧后仍在变化会报错。如果问题出在必需的模板图片，重试时只需重新加载素材，已经校验过的定义可以继续用。

此时若有协作者给“仓库盘点”加了一句介绍，正在测量的快照就已过期。预览可以暂时保留上一次排好的页面，以免滚动位置跳动。新正文、区域尺寸变化或图片来源变化会触发重测。应用模板和打印都要等当前简历排好。[分页状态](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-pagination-plan.ts)

## 应用、分享与打印

还有一种改动，光看断点发现不了。假设把“仓库盘点”改成等宽的“门店盘点”，每行都还在原来的位置，眼前预览的却是旧名字。为此，面板会用候选模板、参考日期和去掉旧模板绑定的简历快照算出 `contentKey`，点击“应用”时拿当前文档再算一次。两次相符才把候选版本写进 `templateBinding`。以后撤销换版也只还原这一个字段，期间补写的盘点说明仍在。[切换时的内容校验](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/template-switch/utils.ts)

这个绑定决定了下次打开简历时该读哪个模板版本。历史页从所选快照里一起取出正文和绑定。分享页还要多保存一份当时的模板定义和按内容哈希引用的素材清单。这样即使模板目录后来换了推荐版本，打开旧分享链接，看到的还是发布时的那一版。

### 打印副本的 1 px 边框

导出 PDF 时，`react-to-print` 把简历复制进 iframe。引擎等副本的字体和图片就绪，重新测量布局，再核对每页每栏的起止键、裁剪高度和正文偏移。对图里的第二页，右栏窗口应该高 94，内容顶部应在窗口上方 92 处。全部对上才调用浏览器打印。[打印副本校验](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/validate-print.ts)

“经典蓝金”曾有一份简历恰好卡在一页。内容高约 1097.55 px，测量区可用高度为 1098.52 px。打印副本继承了预览页的 1 px 边框，上下各占 1 px，实际只剩 1096.52 px。校验发生在浏览器进入打印模式之前，所以 `@media print` 里去掉边框也来不及。纸张改用不占空间的内描边之后，副本和测量区的尺寸才一致。[打印前的测量与调用顺序](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-resume-print.ts)

<figure data-blog-figure="print-sequence"></figure>

双栏示例导出后，可以单独抽出第二页的文本。主栏开头应能找到“列出盘点差异”，两项技能 SQL 和 Python 只该在第一页的侧栏出现。

```terminal
pdftotext -f 2 -l 2 -layout resume.pdf -
```

<figure data-blog-figure="pipeline"></figure>

## 模板协议的边界

开头那份简历，第一页左边能读到“SQL · 熟练”，第二页右边从“列出盘点差异”接着排。这也给模板能做的事划了条边界：要把技能放回主栏，从侧栏分配表移除 `skill_specialty` 就够了，`remaining` 会接住它。要让一段盘点说明从左栏底部流到同页右栏，改模板就不够了。当前协议只支持一到两个各自向下续页的区域，92 这个位置也只在原来量过的主栏里有意义。跨栏接排得由分页器来实现。
