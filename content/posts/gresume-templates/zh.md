---
title: 声明式模板引擎
date: '2026-11-29'
duration: 9 分钟
---

同一份简历，用<span class="mono">蓝色横条</span>模板，TypeScript 和 CSS 排在项目经历下面。换成<span class="mono">深蓝侧栏</span>，两项技能一起移到左栏。假设右边的 UI Kit 项目介绍长到需要翻页，第二页还能看到深蓝底色，技能只在第一页出现，右栏接着排上一页没排完的文字。

GResume 把版式和简历分开保存。模板用 JSON 指定章节放哪一栏、每条经历怎么排。正文提供技能、项目介绍和各字段的身份。两份数据在同一个解释器里汇合，先生成左右两栏完整的内容，再按各自的宽度测出分页位置。编辑器预览和 PDF 共用这组断点。

<figure data-blog-figure="architecture"></figure>

## 模板版本与简历正文

最早的应届生和前端开发两份范文共用一个布局。第二套「经典蓝金」为页头、折角色带和经历标题等设计增加了五个视觉部件。再把全民简历的十个版式放在一起看，三列的经历标题可以用网格表达，各种技能条也可以复用。深蓝侧栏却牵涉整页。UI Kit 的介绍跨到下一页时，技能已经排完，左右两栏需要各自记住排到了哪里。其他双栏版式也用得上这套分页规则。

模板库有 100 套版式，69 套单栏、31 套双栏。目录每次显示 12 张卡片，靠近视口才加载缩略图。打开详情时，静态首页先出现，范文随后按实际内容分页。桌面上打开默认模板，新旧生产构建交替跑三组，静态首页耗时的中位数由 311 ms 降到 43 ms，首次完成分页则从 1028 ms 到 1093 ms。两组使用相同的资源录制和网络延迟，带宽限制为 1.5 MiB/s，CPU 都设为两倍减速。[模板预览实现](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/template/components/preview-workspace)

选择「深蓝侧栏」时，模板面板记下候选版本 `navy-sidebar@1`。加载器按这个版本查内存和 IndexedDB。需要从 Supabase 下载时，同一版本的并发请求共用一次读取。收到定义后，先对原始文本计算 SHA-256，与 `content_hash` 核对，再解析 JSON，检查模板 ID、版本和布局协议。取不到指定版本，面板就提示重试。此时关掉面板，简历仍使用原来的蓝色横条。[模板资源加载器](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/source)

版式有了，预览还需要正在编辑的那份简历。下面节选示例里的两个章节，省略了较长的项目介绍。范文只在创建简历时复制一次，换版时读的是当前项目的 `projectInfo`。

```json
{
  "skill_specialty": {
    "skills": [
      { "entryId": "s1", "label": "TypeScript", "proficiencyLevel": "熟练" },
      { "entryId": "s2", "label": "CSS", "proficiencyLevel": "良好" }
    ]
  },
  "project_experience": {
    "items": [{ "entryId": "p1", "projectName": "UI Kit" }]
  }
}
```

### 字段与条目 ID

内容适配器按简历中的顺序取出可见章节。技能和项目的表单结构不同，适配后的技能块以 `kind: "skills"` 标明类型。其中 `s1` 的 `field.text` 是「TypeScript · 熟练」，`field.nodeKey` 是 `skill_specialty/s1/skill`。项目块的类型为 `experience`。适配器把 `p1` 的 `projectName` 映射为标题，把 `projectInfo` 的 HTML 和对应的字段放进描述。

项目名也有自己的评论定位键。UI Kit 对应的是 `project_experience/p1/projectName`。即使模板把标题从日期左边挪到右边，或者简历里又多出一个叫 UI Kit 的项目，这个键仍只对应第一条项目的名称。测量页和预览页使用同一份简历快照、同一个参考日期时，还可以共用这次字段映射。[内容映射](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/content/adapt-sections.ts)

## 两栏的章节与节点

「蓝色横条」的主栏收下所有章节。「深蓝侧栏」在 `page.regions` 里明确把 `skill_specialty` 分给 `sidebar`，主栏的规则则是 `remaining`。引擎把所有明确分配的章节键放进集合 `assigned`，再为各栏取出自己的章节。

```ts
return sections.filter((section) =>
  region.sections === 'remaining'
    ? !assigned.has(section.key)
    : region.sections.includes(section.key),
)
```

代入这份简历，`skill_specialty` 在集合里，`project_experience` 不在。因此左栏得到技能，右栏得到 UI Kit 所在的项目章节。`filter` 保留原有顺序。模板校验要求恰好有一栏接收剩余章节，同时禁止两栏指定同一个键。[分栏规则](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/lib/resume-template/declarative/page.ts)

<figure data-blog-figure="templates"></figure>

### 从 repeat 到 TypeScript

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

`repeat` 遍历两项技能。第一轮的 `item.field` 读出「TypeScript · 熟练」，第二轮读出「CSS · 良好」。如果模板要画技能条，同一条目上的 `item.percentage` 会把「熟练」换算为 80、「良好」换算为 65。右栏则展开 `contentByKind.experience`。轮到条目 `p1` 时，字段节点从 `item.title` 读出 **UI Kit**，富文本节点从 `item.description` 取到项目介绍。[节点解释器](https://github.com/506-FETL/resume/tree/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/runtime/declarative-renderer)

[![GResume 编辑器中的简历预览和栏目排序面板](/media/posts/gresume-templates/editor.webp)](/media/posts/gresume-templates/editor.webp)

`item.field` 只有在遍历技能条目时才有值。把示意里的字段节点直接放到文档根部，`declarative-page@1` 的校验器就会拒绝这份定义。校验和渲染都查同一张绑定表。定义最多 512 个节点，最多嵌套 16 层。运行时另有 30,000 个节点的上限，因为定义里的一个 `repeat` 在简历里可能展开很多次。

## 分区分页

到这一步，UI Kit 的整段介绍已经排进右栏，但还没有页码。字体和列宽共同决定换行。解释器会把模板里的样式变量换成用户的实际设置。比如 `contentSize` 就取用户字号的 0.875 倍，字号一调大，原本放得下一行的介绍就可能要占两行。

### 各栏的测量与断点

引擎先从 A4 的可用宽度里减去栏间距，按模板的宽度权重分配余量，再扣掉各栏的左右内边距。隐藏的测量页按这个宽度把每栏从头排到尾。`Range.getClientRects()` 给出每段文字实际占据的行框。分页器收集行的上下沿，再排除会切进其他文字行、图片或不可拆元素的断点。一页之内取最后一个合法断点。连一个都放不下时，分页器会报告错误。[断点与区间计算](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/utils/boundaries.ts)

<figure data-blog-figure="page-slices"></figure>

图中每页可用高度取 100，两栏各自从 0 开始计数。主栏总高 241，第 100 处穿过一行项目介绍，往前最近的合法断点是 92。第一页于是显示 0–92。第二页从 92 开始，理论上能排到 192，最后一个合法断点落在 186。因此裁剪窗口高 `186 - 92 = 94`，窗口里的主栏内容上移 92。剩余的 186–241 排在第三页。这些整数是示意坐标，实际断点以浏览器测出的像素为准。

侧栏在 54 就排完了，只产生一个区间。整份简历取两栏区间数的最大值，共三页。第二页左栏的文字窗口高度为 0，底色照常绘制。假如把这块空位让给右栏，UI Kit 的介绍就会重新换行，92 和 186 也就不再是原来两行的边界。这是各页沿用同一列宽的原因。

### 字体、图片与重测

模板资源到齐后，预览里可能已经看得见 UI Kit，「应用」却还不能点。资源状态 `ready` 说明解释器已有定义和必需的素材。分页器要等渲染树就绪、字体加载完成、图片解码成功，才能开始测量。用后备字体测得的 92，换上正式字体后可能正好落在一行字中间。

<figure data-blog-figure="runtime"></figure>

分页器逐帧取样。连续两帧的尺寸、文字几何和断点签名相同，才发布这份简历的分页结果。最多采样八帧，仍在变化就报错。如果必需的模板图片加载失败，可以重试素材，继续沿用已经校验过的定义。

此时若有协作者给 UI Kit 加了一句介绍，正在测量的快照就已过期。预览可以暂时保留上一次排好的页面，以免滚动位置跳动。新正文、区域尺寸变化或图片来源变化会触发重测。应用模板和打印都要等当前简历排好。[分页状态](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-pagination-plan.ts)

## 应用、分享与打印

即使两次测量得出同一组断点，正文也可能已经变了。比如把 UI Kit 改成一个恰好等宽的项目名，预览上的名字就过期了。面板用候选模板、参考日期和去掉旧模板绑定的简历快照生成 `contentKey`，点击「应用」时用当前文档再算一次。两次相符才把候选版本写回 `templateBinding`。撤销换版也只还原这个字段，之后补写的项目介绍仍在。[切换时的内容校验](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/pages/resume/editor/template-switch/utils.ts)

重新打开简历时，用保存的模板 ID 和版本读取定义。查看历史版本时，则从所选快照读取正文和模板绑定。发布分享时，还会把当时的正文、模板定义和按内容哈希引用的素材清单存进快照。即使目录后来推荐了新版，分享页打开的仍是发布时那一份。

### 打印副本的 1 px 边框

导出 PDF 时，`react-to-print` 把简历复制进 iframe。引擎等副本的字体和图片就绪，重新测量布局，再核对每页每栏的起止键、裁剪高度和正文偏移。对图里的第二页，右栏窗口应该高 94，内容顶部应在窗口上方 92 处。全部对上才调用浏览器打印。[打印副本校验](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/validate-print.ts)

「经典蓝金」曾有一份简历恰好卡在一页。内容高约 1097.55 px，测量区可用高度为 1098.52 px。打印副本继承了预览页的 1 px 边框，上下各占 1 px，实际只剩 1096.52 px。校验发生在浏览器进入打印模式之前，所以 `@media print` 里去掉边框也来不及。纸张改用不占空间的内描边之后，副本和测量区的尺寸才一致。[打印前的测量与调用顺序](https://github.com/506-FETL/resume/blob/45db98d2705d1ebda993932a45304ac32e4ed5a9/src/components/resume/pagination/use-resume-print.ts)

<figure data-blog-figure="print-sequence"></figure>

双栏示例导出后，可以单独抽出第二页的文本。开头应当接上 UI Kit 在上一页排完的那一行，两项技能 TypeScript 和 CSS 只该在第一页的侧栏出现。

```terminal
pdftotext -f 2 -l 2 -layout resume.pdf -
```

<figure data-blog-figure="pipeline"></figure>

## 模板协议的边界

这份简历排出了三页，TypeScript 在第一页左栏，UI Kit 的介绍在第二页主栏继续。把 TypeScript 移回主栏也只需从侧栏的分配表里移除 `skill_specialty`，`remaining` 就会接住它。这样的改动可以单独发布为新的模板版本。如果希望同一段 UI Kit 介绍从左栏底部接到同页右栏，上面的分配规则就不够了。当前协议的一到两个区域各自向下一页延续，第二页的 92 也只在原来的主栏里有意义。要让文字跨栏接排，得先给共用的分页器增加这种能力。
