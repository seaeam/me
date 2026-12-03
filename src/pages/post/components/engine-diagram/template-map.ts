// @unocss-include
import type { RouteAtlas } from './map-types'

export const templateMap: RouteAtlas = {
  plate: 'register',
  title: {
    zh: '声明式模板如何生成简历',
    en: 'How a template renders a résumé',
  },
  overview: {
    zh: '深蓝侧栏提供布局，当前简历提供 SQL 和“仓库盘点”。编辑预览、打印和快照查看各用自己的输入调用同一个解释器。',
    en: 'Navy Sidebar supplies the layout. The résumé supplies SQL and “Warehouse Stocktake”. The editor, print view and snapshot viewer call the same renderer with their own inputs.',
  },
  rows: [
    {
      nodes: [
        {
          title: { zh: '已发布资源', en: 'Published resources' },
          point: [150, 73],
          tag: 'catalog',
          proof: 'catalog',
          icon: 'i-ph-database',
          tone: 'teal',
          fields: [
            { zh: '目录', en: 'Catalog' },
            { zh: '模板定义', en: 'Definition' },
            { zh: '示例', en: 'Example' },
            { zh: '素材', en: 'Assets' },
          ],
          detail: {
            zh: '目录列出可选模板。打开详情时才按引用读定义、示例和素材。新建简历可以复制示例，给已有简历换版时继续使用自己的正文。',
            en: 'The catalog lists available templates. Opening one loads its definition, example and assets by reference. A new résumé can start from the example. Switching an existing résumé keeps its content.',
          },
        },
        {
          title: { zh: '简历正文', en: 'Résumé content' },
          point: [424, 85],
          tag: 'SQL',
          proof: 'document',
          icon: 'i-ph-identification-card',
          tone: 'blue',
          fields: [
            's1 · SQL',
            { zh: 'p1 · 仓库盘点', en: 'p1 · Warehouse Stocktake' },
          ],
          detail: {
            zh: '当前简历保存技能、项目、章节顺序和显隐。试用 navy-sidebar@1 时，编辑器把候选版本和当前正文交给预览。',
            en: 'The résumé holds the skills, projects, section order and visibility. To preview navy-sidebar@1, the editor pairs the candidate version with the current content.',
          },
        },
      ],
      links: [
        { from: 0, to: 0 },
        { from: 1, to: 1 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: '读取与校验', en: 'Load and validate' },
          point: [98, 179],
          tag: 'schema',
          proof: 'schema',
          icon: 'i-ph-shield-check',
          tone: 'teal',
          fields: ['navy-sidebar@1'],
          detail: {
            zh: '按 ID 和版本读取定义，命中缓存也要校验。定义经过哈希、结构和绑定检查，渲染时按素材 ID 取已解析的图片地址。',
            en: 'The loader requests the exact template ID and version and validates cached entries too. It checks the definition’s hash, schema and bindings. The renderer looks up resolved image URLs by asset ID.',
          },
        },
        {
          title: { zh: '字段映射', en: 'Field projection' },
          point: [464, 190],
          tag: 'item.title',
          proof: 'projection',
          icon: 'i-ph-tree-structure',
          tone: 'blue',
          fields: ['p1 · projectName'],
          detail: {
            zh: '项目 p1 的 projectName 对应 item.title。它保留 entryId 和评论键 project_experience/p1/projectName，换版后仍能找到“仓库盘点”上的评论。',
            en: 'Project p1 exposes projectName as item.title. Its entryId and comment key, project_experience/p1/projectName, still identify “Warehouse Stocktake” after the layout changes.',
          },
        },
      ],
      links: [
        { from: 0, to: 0, inlet: -0.15 },
        { from: 1, to: 0, inlet: 0.15 },
      ],
    },
    {
      nodes: [
        {
          title: 'DeclarativeRenderer',
          point: [294, 264],
          tag: 'renderer',
          proof: 'renderer',
          icon: 'i-ph-brackets-curly',
          tone: 'purple',
          fields: [
            'page',
            'document',
            'section',
            'contentByKind',
            'repeat',
            'field',
          ],
          detail: {
            zh: 'page 按章节键分栏。document 里的 sections 遍历章节，section 定义标题与容器，blocks 按块类型选择 contentByKind 中的排法。repeat 遍历条目，field 从 item.field 读出 SQL，从 item.title 读出“仓库盘点”。',
            en: 'The page routes section keys to columns. Inside document, sections visits each section. Its section recipe supplies the heading and container. The blocks node looks up each kind in contentByKind. Inside repeat, field reads SQL from item.field and “Warehouse Stocktake” from item.title.',
          },
        },
      ],
      links: [
        { from: 0, to: 0, outlet: -0.15 },
        { from: 0, to: 1 },
        { from: 0, to: 2, outlet: 0.15 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: '编辑预览', en: 'Editor preview' },
          point: [108, 392],
          tag: 'preview',
          proof: 'preview',
          icon: 'i-ph-layout',
          tone: 'green',
          fields: [{ zh: '当前正文', en: 'Live content' }],
          detail: {
            zh: '切换面板把当前正文配上候选模板，SQL 出现在左栏，“仓库盘点”留在右栏。点“应用”才写回 templateBinding。',
            en: 'The switcher previews the current résumé with the candidate template. SQL moves to the sidebar and “Warehouse Stocktake” stays on the right. Applying the template writes templateBinding.',
          },
        },
        {
          title: { zh: '分页与打印', en: 'Pagination and print' },
          point: [295, 426],
          tag: 'print',
          proof: 'print',
          icon: 'i-ph-printer',
          tone: 'green',
          fields: [{ zh: '每栏断点', en: 'Column breaks' }],
          detail: {
            zh: '分页器按各栏的实际宽度测量内容，为每页记录各栏的起止位置。打印前再测打印副本，核对区间与预览一致。',
            en: 'The paginator measures each column at its final width and records the slice for each page. Before printing, it measures the print copy and checks its slices against the preview.',
          },
        },
        {
          title: { zh: '历史与分享', en: 'History and sharing' },
          point: [488, 394],
          tag: 'snapshot',
          proof: 'snapshot',
          icon: 'i-ph-clock-counter-clockwise',
          tone: 'green',
          fields: [{ zh: '各自的快照', en: 'Saved snapshots' }],
          detail: {
            zh: '历史预览读取所选版本的正文和模板绑定。发布分享时，还会冻结当时的定义和素材清单，分享页据此复现发布时的版式。',
            en: 'History renders the selected revision’s content and template binding. A published share also freezes the definition and asset manifest so its viewer can reproduce the published layout.',
          },
        },
      ],
    },
  ],
}
