---
title: 声明式模板系统
date: '2026-12-02'
duration: 10 分钟
---

GResume 给模板库上架“错层履历”的那天，一共发布了 37 套新模板和 74 张预览图。目录从 63 套变成 100 套，原有 63 份模板定义逐一核对过，哈希都没有变，前端也没有重新部署。（[这次发布的验收记录][release]）

浏览器昨天还没见过“错层履历”，今天怎么就知道，该把第二条项目经历向右缩进 28 px？

答案是，浏览器其实什么都不用学。模板作者写的是：“逐条取出项目经历，<mark data-ink="measure">偶数项左边留 28 px</mark>。”取经历、判断奇偶、设置边距，这三个动作浏览器里的渲染器早就会做，新上架的那份 JSON 只是把它们组合成了一套版式。

反过来，如果作者想让正文从左栏底部接着流进右栏，现在的渲染器就做不到。哪些设计发布一份资源就能上线，<span data-ink="limit">哪些必须改前端</span>，这条界线决定了整套系统的架构。下面就沿着这条界线，看一份模板从上架到打印，一路上都是谁在做什么。

## 版式、正文与分页

### 数据存在哪里

GResume 用 Supabase 的数据库保存模板目录、范文和各版模板的 JSON，用对象存储提供配套图片。真正执行模板的，是浏览器里的 React 应用。

### 简历怎样绑定模板

打开一份已有简历时，浏览器要凑齐两边的数据：

- 模板版本表记录<span data-ink="anchor">怎样排</span>：栏目放在哪一栏、标题取哪个字段、日期画在什么位置。
- 编辑器保存<span data-ink="edit">排什么</span>：作者填写的经历、栏目顺序、隐藏状态和外观设置。

两边靠简历里的 <code data-ink="anchor">templateBinding</code> 接起来。它记录的是准确的模板 ID 和版本号，例如 `staggered-record@1`。目录下个月即使改推荐第 2 版，这份简历取的仍是第 1 版。

### 先渲染，再分页

浏览器接下来分两步工作。第一步，渲染器把定义和正文合成<span data-ink="measure">连续的 HTML</span>。第二步，分页器等字体和图片就绪，再去量浏览器实际排出来的每一行。

模板作者可以要求“标题和下一段的首行留在同一页”，但某条项目经历最终落在第几页，要等作者填完内容、浏览器知道每行能放多少字，才有答案。

在下面的图里点选各个模块，可以看到它从哪里取数据，又把结果交给谁。

<figure data-blog-figure="template-system"></figure>

### 为什么用解释器

项目在增加侧栏和照片时，比较过三种做法。

第一种，给每套设计写 React 组件和 CSS。头一套很好写，遇到不规则的设计也能直接实现。但到了几十套，同一处经历标题的排法会散落在几十个组件里，而且每上一套都要发布前端。

第二种走向另一个极端，只让作者换颜色、字号和间距。改动很便宜，可旧引擎只有一条纵向的正文流，就算把左侧背景涂成蓝色，也得不到一条能独立续页的侧栏。

第三种就是现在的做法：把这次缺的区域和分页能力加进公共引擎。哪些栏目进侧栏、侧栏多宽，由模板声明；栏目怎样送进对应区域、两个区域怎样<span data-ink="measure">各自续页，由公共引擎实现一次</span>。

这样，模板作者得到的自由比主题配色多，又比直接写 CSS 小。换版之后，评论照旧按字段找文字，打印照旧按区域量尺寸，这两个模块都不需要认识“错层履历”这个名字。

源码：[当时的方案比较与协议改造][decision]

## 模板资源的发布与加载

### 四份数据的分工

目录里看起来只有一张“错层履历”卡片，背后其实是几份更新时机不同的数据。分开存储，改范文、更新推荐版、修改自己的经历这三件事才不会互相牵连。

| 数据                                                                             | 谁写入                                                   | 在哪里用到                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------ |
| <i class="i-ph-squares-four" aria-hidden="true" data-ink="persist"></i> 目录条目 | 维护者上架时指定推荐的模板、示例和预览图                 | 浏览列表、筛选、为新简历选版本       |
| <i class="i-ph-stack" aria-hidden="true" data-ink="anchor"></i> 模板定义         | 维护者按模板 ID 和版本发布不可变 JSON                    | 编辑器按绑定取回布局、样式和素材引用 |
| <i class="i-ph-images" aria-hidden="true" data-ink="measure"></i> 范文与首页图   | 范文单独发版，首页图按指定模板、范文、外观和参考日期生成 | 卡片展示图片，详情用真实范文运行模板 |
| <i class="i-ph-file-text" aria-hidden="true" data-ink="edit"></i> 用户简历       | 创建时写入初始正文、外观和模板绑定，之后由编辑器更新     | 继续编辑、换版、保存和分享           |

### 先传图，再发版

维护者先把图片上传到对象存储，再经 CDN 读回来核对。图片齐备后，才在<mark data-ink="anchor">同一个数据库事务</mark>里发布模板版本和目录条目。

37 套模板首次发布时，有几个并发的数据库请求认证失败。结果素材表和存储桶里各多了 12 条记录，而用户看到的目录仍是<span data-ink="persist">原来的 63 套</span>。这个顺序挡住了读者点进一张只准备了一半的卡片。代价是对象存储和数据库没有统一的回滚按钮，重试时，维护工具得认出哪些素材已经上传过。

<figure data-blog-figure="template-release"></figure>

源码：[发布中断时的实际状态][release]

### 目录摘要与缩略图

打开模板库，不需要马上排一百份简历。列表一次请求 <span data-ink="measure">13 条摘要</span>，显示 12 张卡片，多出的一条只用来判断还有没有下一批。缩略图也只在可见区域附近才去取。点开某张卡片的完整预览，浏览器才需要精确的模板定义、选中的范文和素材。

换用卡片小图后，在 1365 × 900 的桌面视口里，首屏附近 9 张图从 1,765,686 字节降到了 <mark data-ink="measure">347,360 字节</mark>。省下的是浏览列表时的下载量；第一次打开完整预览，加载和排版的时间还是要付的。

<figure data-blog-figure="gallery-bytes"></figure>

源码：[目录请求与图片实测][gallery]

### 模板的三道校验

真正读取资源时，数据源按 ID 和版本依次查内存、IndexedDB 和远端。拿到原始字符串后，要过三道关：

1. 先对 <span data-ink="measure">UTF-8 字节</span>算 SHA-256；
2. 再解析 JSON，核对内容里自报的 <span data-ink="anchor">ID 和版本</span>；
3. 最后由协议校验器检查节点类型、绑定的作用域和引擎支持的能力。

三道关各管一件事。哈希能发现数据损坏，但哈希正确的资源仍可能对应别的版本；身份正确的模板，也可能用到了<span data-ink="limit">当前引擎还不认识的节点</span>。

同一版本的并发请求会共用，校验过的版本会缓存。资源状态按模板版本和范文版本分别记录，所以范文请求失败时，目录仍能照常显示。

首次离线打开一份没有缓存的模板，预览会报加载错误，并提供重试。系统不会临时套用另一款版式，因为那会让作者误以为自己的简历已经换了样子。

源码：[资源读取与缓存][loader] · [完整性校验][envelope] · [协议入口][schema] · [按版本记录加载状态][status]

## 换版时写了什么

### 从范文新建

创建模块会复制选中的范文，为经历分配属于新简历的条目 ID，再把模板的<span data-ink="persist">默认外观和精确绑定一起写进快照</span>。

比如选“前端开发”范文 `frontend@2` 来创建，作者就可以把示例项目逐一替换成自己的经历。下次打开，直接读这份快照，后来发布的范文不会再来覆盖作者写过的字。

源码：[创建快照的实现][create]

### 给已有简历换版

给已有简历换版，要做的事更少。点“错层履历”，候选预览会拿作者自己的正文、字号和主题，配上候选模板的定义。此时编辑器仍保留原来的绑定。

只有点“应用”，并且当前会话、候选版本以及据以预览的内容都还一致，才会调用 <code data-ink="edit">setTemplateBinding</code>。比如预览期间刚隐藏过一条项目，旧预览的 <code data-ink="anchor">contentKey</code> 就和现状对不上，需要按现状重新预览。撤销同样<mark data-ink="edit">只还原上一次的绑定</mark>，期间改过的项目名会保留下来。

换版之所以能做成这么小的一次写入，前提是正文里根本没有存“我的第二条经历应该离左边多远”。

<figure data-blog-figure="binding-change"></figure>

源码：[预览依据的构成][switch-key] · [应用与撤销][switch]

## 渲染“借展登记”

### 表单字段的映射

在表单里改一个项目名，右边的预览是怎样画出新标题的？在 `ResumeTemplateRuntime` 里，模板定义和正文通过下面几行代码汇合（省去了 React 的缓存包装）：

```tsx
const { content } = getTemplateProjection(data, projectionReferenceDate)
const environment = createTemplateStyleEnvironment(definition, appearance)

return (
  <DeclarativeRenderer
    definition={definition}
    content={content}
    environment={environment}
    assetUrls={assetUrls}
  />
)
```

这里的 `content` 和表单里的数据已经不是一个模样了。编辑器用 `projectName` 保存项目名，在工作经历里则用 `companyName` 保存公司名。内容适配器认识这两种表单，会在各自的经历块里把它们映射成同一个 <code data-ink="anchor">item.title</code>，同时过滤掉隐藏条目、保留字段的身份。

样式走的是另一条路：<code data-ink="measure">environment</code> 把作者设定的字号、主题色和模板里的样式关联起来。渲染器遇到字段就读内容，遇到样式就向这套环境取值，遇到图片就查已解析的素材。

好处是，以后表单字段改名，只要适配之后的含义和字段身份不变，模板作者就不用逐套修改。

源码：[渲染入口][runtime] · [正文适配器][adapter]

### 逐条渲染项目经历

拿一份虚构的博物馆项目简历来试：把“藏品编目”“借展登记”“展柜巡检”依次放进同一个项目栏目。官方模板“错层履历”只设一个 `main` 区域，渲染路径是这样的：

1. `document` 里的 `sections` 遍历分给 `main` 的栏目；
2. `section` 里的 `blocks` 读到经历块后，转去执行 `contentByKind.experience` 里的规则；
3. 规则用一个 `repeat` 节点遍历 `block.items`，逐条取出可见经历，每次把这条经历和它的序号交给子节点；
4. `field` 节点绑定 `item.title` 时，这一次取出的文字就是“借展登记”。

源码：[按区域展开文档][root] · [集合节点的实现][collections]

### 隐藏后为何切换分支

下面是发布定义里负责偶数项的容器，摘出了决定布局的四个字段。`when` 成立才会展开它的子节点，`entryEven` 指向同一份定义里的命名样式。

```json
{
  "id": "n-59",
  "type": "box",
  "style": "entryEven",
  "when": { "binding": "item.parity", "operator": "equals", "value": "even" }
}
```

<figure data-blog-figure="staggered-record"></figure>

勾上图中的“隐藏”，可以看到“借展登记”的左边线向左移了 28 px。

背后发生的事是这样的：表单只改了第一项的 `hidden`，适配器给出的列表由三项变成两项，“借展登记”<mark data-ink="measure">从可见列表的第 2 项变成了第 1 项</mark>。解释器因此从偶数项分支走进奇数项分支，28 px 的留白从左边换到了右边。

两条分支里，画标题的节点编号分别是 `n-55` 和 `n-48`，读的却都是 <code data-ink="anchor">project_experience/loans/projectName</code> 这个字段。评论存的就是这个字段键，所以“借展登记”换了一棵子树，原来那条评论仍然找得到它。

源码：[奇偶绑定的取值][bindings] · [字段怎样带上评论标识][fields]

### 两个分支都要测

这个小例子也说明了协议的代价。假如模板作者手滑，把两个分支都写成“奇数项”，两份条件单看都是合法的。真正拿第一条经历去渲染时，两棵子树会同时尝试把同一个字段注册成可评论的正文，运行时就会报“<span data-ink="limit">同一字段存在多个主评论投影</span>”。

所以维护者既要验证 JSON，也得准备能走到每个分支的正文。“错层履历”配的两份官方范文都只有一条项目经历，两张首页图即使都正确，也还缺一次对偶数项的检查。

源码：[运行时对重复字段的检查][renderer] · [前端开发范文的实际首页][preview-image]

## 导出与分享

### 分页和 PDF

到这里，浏览器已经有了连续的正文。分页器等字体加载和图片解码，再测量每个区域可用的高度、内容高度和断点。<mark data-ink="measure">连续两帧的布局签名一致</mark>，才把当前这份文档标为就绪。

PDF 导出会把页面复制进打印用的 iframe，在副本里重测一次、核对裁切区域，最后调用浏览器打印。

“错层履历”只有一栏要测。双栏模板的两栏则各自续页，总页数取较长的一栏。这个规则保住了作者指定的列宽，也意味着一栏写完后，另一栏的文字不会自动流过去填空。

源码：[分页何时就绪][paginate] · [打印副本的核验][print]

### Word

Word 走另一条出口。它同样要等当前文档就绪，但从连续正文里取 HTML，剔除装饰图形，<span data-ink="persist">保留文字和基本样式</span>，生成 Word 能打开的 `.doc`。

所以，PDF 可以按预览核对“借展登记”在哪一页；而拿 Word 文件继续改字，换行和页码会由 Word 重新安排。

源码：[Word 导出入口][export] · [文档转换规则][word]

### 当前链接与历史链接

分享页复用同一个渲染器，区别在于谁来提供这次的输入。

- <span data-ink="persist">当前版本</span>链接：读者打开时，服务端取最近一次保存的云端简历，再根据其中的精确绑定取模板。作者保存了隐藏“藏品编目”的改动，读者下次打开就会看到两条项目。
- <span data-ink="anchor">历史版本</span>链接：读者取到的是发布时保存的正文快照、模板定义和素材清单。如果那时三项都可见，这里仍然是三项。

<figure data-blog-figure="share-sources"></figure>

源码：[分享入口怎样选择数据源][share-read] · [当前版本的读取][live] · [历史发布记录的读取][history]

## 改版要动哪一层

### 调整缩进，发布新版

如果把 <span data-ink="measure">28 px 缩进调到 40 px</span>，维护者可以发一份新版本的定义，重做相应的预览图，再让目录推荐新版。现有语法已经能表示这个改动，已有简历也可以继续读旧版。要付出的维护成本，是保留旧定义和它引用的素材。

`staggered-record@1` 是这套设计的第一版，用的却是 <code data-ink="anchor">schemaVersion: 3</code> 和 `declarative-page@1`。当前应用只实现这一套协议，即使数据库里还留着更老协议的定义，也没法靠那个版本号把旧解释器找回来。

源码：[维护说明里的兼容边界][maintenance]

### 新增绑定规则

如果要求改成“每三条经历为一组，第三条采用另一种排法”，事情就不同了。现有的 `item.parity` 只给出奇偶，协议允许的条件里<span data-ink="limit">没有对序号取余的表达式</span>。

维护者得先决定，这种规则值不值得让所有模板都能表达，再给绑定表、校验器和解释器补齐相应的语义。模板作者能写进 JSON 的，只有约定好的节点、条件和样式，新能力最终要随前端发布。

源码：[受支持的节点与样式][maintenance] · [绑定注册表][bindings]

### 跨栏续排与打印校验

如果要求再进一步，让溢出的正文接到另一栏，<span data-ink="limit">连区域的分页和打印校验都得改</span>。这正是开头说的那条界线：设计用到的动作，公共引擎里有就只发资源，没有就得改前端。

### 37 套模板逐套验收

那批 37 套模板之所以能一起上架，是因为需要的能力已经在浏览器里了。但发布记录里仍有一项工作，是 JSON 校验代替不了的：校验器能确认定义合法，却不知道一行中文会在哪里折行，这只有浏览器知道。

所以这次打印验收覆盖了 <span data-ink="measure">169 个场景</span>，其中包括正文刚好填满一页，以及双栏模板的一侧先写完。维护者还从真实编辑器导出 PDF，核对页数和最后一段。共用一个引擎省下了 37 份组件代码，但每一份新设计排到第二页时是什么样子，仍然得单独看。

源码：[百套模板的实际验收范围][release]

## 回到开头

浏览器昨天没见过“错层履历”，却知道该缩进 28 px，是因为取经历、判断奇偶、设置边距这三个动作，它早就会了。新上架的 JSON 只是把它们组合成了一套版式。一套新设计能不能只靠发布资源就上线，取决于它用到的动作，公共引擎里有没有。

[release]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/docs/superpowers/specs/2026-11-11-template-hundred-acceptance.md
[decision]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/docs/superpowers/specs/2026-10-23-qm-hot-ten-templates-design.md
[gallery]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/docs/superpowers/specs/2026-11-26-template-gallery-performance-acceptance.md
[loader]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/source/resource-loader.ts
[envelope]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/source/resource-envelope.ts
[schema]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/definition-schema.ts
[create]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/create/prepare.ts
[switch-key]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/pages/resume/editor/template-switch/utils.ts
[switch]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/pages/resume/editor/template-switch/store.ts
[runtime]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/runtime/ResumeTemplateRuntime.tsx
[adapter]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/content/adapt-sections.ts
[root]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/runtime/declarative-renderer/root/index.tsx
[collections]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/runtime/declarative-renderer/collections.tsx
[bindings]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/lib/resume-template/declarative/binding-registry.ts
[fields]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/fields/commentable-text/index.tsx
[renderer]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/runtime/declarative-renderer/renderer.tsx
[paginate]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/pagination/use-pagination-plan.ts
[print]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/components/resume/pagination/use-resume-print.ts
[export]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/store/resume/export.ts
[word]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/store/resume/helpers/doc-html.ts
[share-read]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/supabase/functions/resume-share/public-read.ts
[live]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/supabase/functions/resume-share/live-source.ts
[history]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/supabase/functions/resume-share/repository.ts
[maintenance]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/docs/resume-template-maintenance.md
[status]: https://github.com/506-FETL/resume/blob/ca8e9f26596dc8cd53fdd0309254aba01a47dda0/src/store/resume-template/index.ts
[preview-image]: https://bitxrpdtlohlnywgusfw.supabase.co/storage/v1/object/public/resume-template-previews/183f60254715880f766ed4eea9c792b6060f20234cb52892ff26ba6b4fb34097
