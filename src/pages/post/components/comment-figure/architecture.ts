export const annotationCopy = {
  zh: {
    field: '项目介绍',
    prefix: '监测',
    insert: '结算页',
    quote: '首屏耗时',
    replacement: '接口耗时',
    discussion: '本版本的讨论',
    author: '作者',
    question: '计时到首屏内容出现，还是到页面可交互？',
    reply: '到首屏内容出现。',
    steps: [
      {
        action: '加上“结算页”',
        result: '审阅人选中“首屏耗时”，留下了这条提问。',
      },
      {
        action: '替换“首屏耗时”',
        result: '添了三个字，高亮跟着“首屏耗时”向后移动。',
      },
      {
        action: '查看作者回复',
        result: '原文里已经找不到“首屏耗时”，提问仍留在这个版本。',
      },
      { action: '重新演示', result: '新回复接在原来的提问下面。' },
    ],
  },
  en: {
    field: 'Project description',
    prefix: 'Log ',
    insert: 'checkout ',
    quote: 'load time',
    replacement: 'API latency',
    discussion: 'Discussion on this version',
    author: 'Author',
    question:
      'Does the timer stop when the first-screen content appears, or when the page becomes interactive?',
    reply: 'When the first-screen content appears.',
    steps: [
      {
        action: 'Insert “checkout”',
        result: 'The reviewer selected “load time” and asked a question.',
      },
      {
        action: 'Replace “load time”',
        result:
          'The highlight follows “load time” nine characters to the right.',
      },
      {
        action: 'Read the reply',
        result:
          '“Load time” is gone from the text. The question stays with this version.',
      },
      {
        action: 'Start again',
        result: 'The new reply appears under the original question.',
      },
    ],
  },
}
