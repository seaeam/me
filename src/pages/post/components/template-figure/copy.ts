export const figureCopy = {
  zh: {
    templates: '技能模块的归属',
    layouts: ['蓝色横条', '深蓝侧栏'],
    data: '模块键',
    sheet: '版式示意',
    name: '示例用户',
    education: '教育经历',
    projects: '项目经历',
    skills: '技能特长',
    main: '所属区域 · main',
    sidebar: '所属区域 · sidebar',
  },
  en: {
    templates: 'Routing the Skills Section',
    layouts: ['Blue section bars', 'Navy sidebar'],
    data: 'Section key',
    sheet: 'Layout sketch',
    name: 'Sample résumé',
    education: 'Education',
    projects: 'Projects',
    skills: 'Skills',
    main: 'Region · main',
    sidebar: 'Region · sidebar',
  },
} as const

export const pipelineCopy = {
  zh: {
    title: '从字段绑定到 PDF',
    input: '输入',
    output: '输出',
    steps: [
      {
        name: '映射字段',
        from: 'project_experience',
        to: 'experience',
        detail: '字段保留 entryId 和 fieldKey，供评论定位到具体条目。',
      },
      {
        name: '解释节点',
        from: 'declarative-page@1',
        to: 'sidebar / main',
        detail: '模板按模块键分栏。每一栏沿用编辑器里的模块顺序。',
      },
      {
        name: '分区分页',
        from: 'sidebar × 1 · main × 3',
        to: '3 页',
        detail: '第 2、3 页保留侧栏底色，UI Kit 的项目介绍在主栏接着排。',
      },
      {
        name: '校验打印',
        from: '布局签名',
        to: 'PDF',
        detail: '字体和图片就绪后，打印副本的分页位置必须与测量结果一致。',
      },
    ],
  },
  en: {
    title: 'From field binding to PDF',
    input: 'Input',
    output: 'Output',
    steps: [
      {
        name: 'Map fields',
        from: 'project_experience',
        to: 'experience',
        detail:
          'Comments use the original entryId and fieldKey to locate the field.',
      },
      {
        name: 'Render nodes',
        from: 'declarative-page@1',
        to: 'sidebar / main',
        detail:
          'The template assigns sections by key. Each column keeps the order set in the editor.',
      },
      {
        name: 'Paginate',
        from: 'sidebar × 1 · main × 3',
        to: '3 pages',
        detail:
          'The UI Kit description continues in the main column on pages 2 and 3. Only the sidebar background repeats.',
      },
      {
        name: 'Check print layout',
        from: 'Layout signature',
        to: 'PDF',
        detail:
          'Once fonts and images load, page breaks in the print copy must match the measured breaks.',
      },
    ],
  },
} as const
