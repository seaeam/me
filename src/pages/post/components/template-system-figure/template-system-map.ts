// @unocss-include
import type { ArchitectureMap } from '../engine-diagram/map-types'

export const templateSystemMap: ArchitectureMap = {
  title: { zh: '打开一份已有简历', en: 'Opening an existing résumé' },
  overview: {
    zh: '版本表提供排版规则，简历快照提供正文、外观以及要读取的版本号。点选模块，可以沿箭头查看这些数据怎样进入浏览器的渲染器。',
    en: 'The version table supplies layout rules. The résumé snapshot supplies content, appearance settings and a version reference. Select a module to follow those inputs into the browser renderer.',
  },
  rows: [
    {
      nodes: [
        {
          title: { zh: '官方模板资源', en: 'Published resources' },
          icon: 'i-ph-stack',
          tone: 'teal',
          fields: [{ zh: '版本记录 · 素材', en: 'Versions · assets' }],
          detail: {
            zh: '目录给新用户推荐版本，版本表按模板 ID 和版本号提供定义。维护者把素材上传并回读成功后，才把新版本挂入目录。',
            en: 'The catalog recommends versions to new users. The version table supplies the requested definition. Assets are uploaded and read back before a new version is listed.',
          },
        },
        {
          title: { zh: '简历快照', en: 'Résumé snapshot' },
          icon: 'i-ph-file-text',
          tone: 'blue',
          fields: [
            {
              zh: '正文 · 外观 · 模板绑定',
              en: 'Content · settings · binding',
            },
          ],
          detail: {
            zh: '编辑器取作者当前的快照。模板绑定给出要读的精确版本，条目和栏目决定显示什么，字号、主题色等外观设置参与样式求值。',
            en: 'The editor supplies its current snapshot. Its binding selects a version, entries and sections supply the content, and appearance settings affect style evaluation.',
          },
        },
      ],
      links: [
        { from: 0, to: 0 },
        {
          from: 1,
          to: 0,
          outlet: -0.18,
          inlet: 0.18,
          label: { zh: '绑定', en: 'Binding' },
        },
        { from: 1, to: 1 },
        { from: 1, to: 2, outlet: 0.16 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: '资源读取与协议校验', en: 'Loading and validation' },
          icon: 'i-ph-check-circle',
          tone: 'teal',
          fields: ['staggered-record@1'],
          detail: {
            zh: '资源层按绑定查缓存或远端版本表，核对内容哈希与版本身份。协议校验器检查节点、作用域和能力声明；所需版本缺失会在入口报错。',
            en: 'The loader resolves the exact version from cache or storage and verifies its hash and identity. The validator checks nodes, scopes and capabilities. A missing version surfaces as an error.',
          },
        },
        {
          title: { zh: '内容适配', en: 'Content adapter' },
          icon: 'i-ph-tree-structure',
          tone: 'blue',
          fields: ['projectName → item.title'],
          detail: {
            zh: '适配器按栏目顺序和可见性整理经历。标题带着文字和字段键进入模板，重排条目后，审阅仍能定位到同一个项目名。',
            en: 'The adapter orders sections, filters hidden entries and passes each title with its field key. A review can still locate that project name after entries move.',
          },
        },
        {
          title: { zh: '外观设置', en: 'Appearance' },
          icon: 'i-ph-sliders',
          tone: 'blue',
          fields: [
            { zh: '字号 · 主题 · 间距', en: 'Font size · theme · spacing' },
          ],
          detail: {
            zh: '新建时从模板复制默认外观，之后简历保存作者自己的设置。运行时把这些值和模板的颜色、样式合起来，算出字段在当前版式里的字号和间距。',
            en: 'Creation copies the template defaults. The résumé then owns its settings. The runtime combines these values with template styles to resolve the effective type size and spacing.',
          },
        },
      ],
      links: [
        { from: 0, to: 0, inlet: -0.12 },
        { from: 1, to: 0 },
        { from: 2, to: 0, inlet: 0.12 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: '声明式运行时', en: 'Declarative runtime' },
          icon: 'i-ph-brackets-angle',
          tone: 'purple',
          fields: [
            {
              zh: '节点树 + 正文 + 样式环境',
              en: 'Node tree + content + style environment',
            },
          ],
          detail: {
            zh: '解释器按区域展开节点树，遍历可见条目，根据条件和样式画出字段与装饰。产物是一份连续的 DOM，此时还没有页码和断页位置。',
            en: 'The interpreter walks each region, repeats visible entries and applies conditions and styles. It produces continuous DOM before page breaks have been measured.',
          },
        },
      ],
      links: [
        { from: 0, to: 0, outlet: -0.12 },
        { from: 0, to: 1, outlet: 0.12 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: 'A4 分页与打印', en: 'A4 pagination and print' },
          icon: 'i-ph-printer',
          tone: 'green',
          fields: [
            { zh: '区域断点 · 打印副本', en: 'Region breaks · print copy' },
          ],
          detail: {
            zh: '分页器等待字体和图片，测量各区域。连续两次测量的布局签名一致后生成可用的分页结果。打印流程再核对打印副本，才交给浏览器输出 PDF。',
            en: 'The paginator waits for fonts and images and measures each region. Two consecutive matching layout signatures mark the plan ready. The print path checks its copy before opening browser print.',
          },
        },
        {
          title: { zh: 'Word 转换', en: 'Word conversion' },
          icon: 'i-ph-file-text',
          tone: 'green',
          fields: [{ zh: '连续正文 → .doc', en: 'Continuous content → .doc' }],
          detail: {
            zh: '导出入口也等当前文档就绪，然后从连续正文取 HTML，保留文字和基本样式，生成 Word 可打开的 .doc。Word 会按自己的排版规则换行和分页。',
            en: 'Once the current document is ready, the exporter takes HTML from the continuous source and packages text and basic styles as a .doc. Word handles line and page breaks.',
          },
        },
      ],
    },
  ],
}
