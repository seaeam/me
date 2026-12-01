// @unocss-include
import type { ArchitectureMap } from '../engine-diagram/map-types'

export const commentMap: ArchitectureMap = {
  title: { zh: '一条批注的两条线索', en: 'Following one review thread' },
  overview: {
    zh: '版本决定在哪个评论区讨论，选区决定讨论哪段文字。正文和讨论各自更新，重新定位和事件日志分别负责把两者接回预览。',
    en: 'The version identifies the discussion. The selection identifies the passage. When either changes, the preview needs a new text range or the latest thread from the event log.',
  },
  rows: [
    {
      nodes: [
        {
          title: { zh: '正文版本', en: 'Résumé version' },
          tone: 'teal',
          icon: 'i-ph-files',
          fields: ['versionId', 'scopeId'],
          detail: {
            zh: '编辑器打开活动版本，分享页按发布记录找到版本。指向同一版本的链接读同一个评论区，各自的评论权限仍然有效。',
            en: 'The editor opens the active version. A share link resolves to its published version. Links to the same version share a discussion, each with its own commenting permissions.',
          },
        },
        {
          title: { zh: '预览选区', en: 'Text selection' },
          tone: 'red',
          icon: 'i-ph-text-aa',
          fields: [
            { zh: '首屏耗时', en: 'load time' },
            { zh: '[4, 8)', en: '[6, 15)' },
          ],
          detail: {
            zh: '预览从同一个字段内的 DOM 选区读出“首屏耗时”，记下字素区间、字段键和前后文。网页上的像素位置随排版变化。',
            en: 'The preview reads “load time” from a DOM selection within one field. It records the grapheme range, field key and surrounding text. Pixel coordinates depend on the layout.',
          },
        },
      ],
      links: [
        { from: 0, to: 0, inlet: -0.18 },
        { from: 1, to: 0, inlet: 0.18 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: '版本内的线程', en: 'Thread in this version' },
          tone: 'teal',
          icon: 'i-ph-chat-centered-text',
          fields: ['scopeId', 'anchor', 'threadId'],
          detail: {
            zh: '线程的 scopeId 指向版本评论区，anchor 保存原文位置。第一条意见和后续回复都属于这个 threadId。',
            en: 'The scopeId identifies the version’s discussion. The anchor records the passage. The opening comment and its replies belong to the same threadId.',
          },
        },
      ],
      links: [
        { from: 0, to: 0, outlet: -0.18 },
        { from: 0, to: 1, outlet: 0.18 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: '原文定位', en: 'Locate the quote' },
          tone: 'purple',
          icon: 'i-ph-quotes',
          fields: ['nodeKey', 'exactQuote'],
          detail: {
            zh: '正文保存后，按 nodeKey 找到项目 p1 的介绍。旧区间仍是“首屏耗时”就沿用，否则在这个字段里查找引文。',
            en: 'After a save, nodeKey identifies the description of project p1. If the old range still reads “load time”, it stays. Otherwise the lookup searches that field for the quote.',
          },
        },
        {
          title: { zh: '事件日志', en: 'Event log' },
          tone: 'blue',
          icon: 'i-ph-list-numbers',
          fields: ['eventSeq', 'invalidate'],
          detail: {
            zh: '服务端提交评论后发送带序号的通知。收到通知的浏览器从自己处理到的序号往后拉取事件和线程。',
            en: 'After committing a comment, the server sends a numbered notification. The receiving browser fetches events and threads starting after its own cursor.',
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
          title: { zh: '高亮与重连', en: 'Highlight or relink' },
          tone: 'green',
          icon: 'i-ph-highlighter-circle',
          fields: ['anchored', 'detached'],
          detail: {
            zh: '定位成功时，预览把区间还原成高亮。找不到引文或无法区分候选时，讨论保留，等待重新选定原文。',
            en: 'A located range becomes a highlight. If the quote is missing or the matches are ambiguous, the discussion stays available for manual relinking.',
          },
        },
        {
          title: { zh: '审阅面板', en: 'Review panel' },
          tone: 'green',
          icon: 'i-ph-chats',
          fields: ['lastEventSeq'],
          detail: {
            zh: '接收端用返回的线程刷新讨论，再更新本地游标。送晚了的旧通知可以直接忽略。',
            en: 'The receiving panel applies the returned threads and advances its cursor. A late notification at or behind that cursor can be ignored.',
          },
        },
      ],
    },
  ],
}
