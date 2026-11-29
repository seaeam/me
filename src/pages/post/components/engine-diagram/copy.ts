export const diagramCopy = {
  zh: {
    architecture: '两路输入，一份分页结果',
    runtime: '资源与分页的状态流转',
    lanes: [
      {
        name: '模板资源',
        entry: 'idle · 请求版本',
        pass: '定义与素材就绪',
        reset: '切换到未缓存版本',
        fail: '加载或校验失败',
        retry: '重试资源',
      },
      {
        name: '分页器',
        entry: '等待可测量的 DOM',
        pass: '连续两帧签名相同',
        reset: '正文或尺寸变化',
        fail: '测量失败或超限',
        retry: '修正后重测',
      },
    ],
    'page-slices': '三页简历的分栏断点',
    sidebar: '侧栏',
    main: '主栏',
    page: ['第一页', '第二页', '第三页'],
    scale: '示意坐标。每页可用高度为 100，各栏从自己的起点计数。',
  },
  en: {
    architecture: 'Two inputs, one pagination plan',
    runtime: 'Resource and pagination states',
    lanes: [
      {
        name: 'Template resources',
        entry: 'idle · request version',
        pass: 'Definition and assets ready',
        reset: 'Select an uncached version',
        fail: 'Load or validation fails',
        retry: 'Retry resource',
      },
      {
        name: 'Paginator',
        entry: 'Wait for measurable DOM',
        pass: 'Two matching frames',
        reset: 'Text or dimensions change',
        fail: 'Measure fails or times out',
        retry: 'Fix and remeasure',
      },
    ],
    'page-slices': 'Column breaks in a three-page résumé',
    sidebar: 'Sidebar',
    main: 'Main',
    page: ['Page one', 'Page two', 'Page three'],
    scale:
      'Illustrative offsets. Each page has 100 units of usable height. Each column counts from its own origin.',
  },
} as const
