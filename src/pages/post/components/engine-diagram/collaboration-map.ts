// @unocss-include
import type { RouteAtlas } from './map-types'
import { approval } from '../collaboration-figure/example'

export const collaborationMap: RouteAtlas = {
  plate: 'duplex',
  title: { zh: '两次编辑的去向', en: 'Where the edits go' },
  overview: {
    zh: '项目名的文字修改经 Automerge 合并。“换班审批”的加粗先写入 Y.Doc，经 Yjs 频道发给对方。编辑器另外把 HTML 写回表单，预览和保存都能读到这份格式。',
    en: 'Automerge merges edits to the project name. Bolding “shift-swap approval” changes the Y.Doc and reaches the other editor over the Yjs channel. Tiptap also writes HTML back to the form for preview and saving.',
  },
  rows: [
    {
      nodes: [
        {
          title: { zh: '项目名', en: 'Project name' },
          point: [73, 160],
          tag: 'projectName',
          icon: 'i-ph-textbox',
          tone: 'blue',
          fields: [
            { zh: '排班系统 → 门店排班系统', en: 'Roster → Store Roster' },
          ],
          detail: {
            zh: '给“排班系统”加上前缀“门店”，输入框给出完整的新值。表单与最新的正文比较，只为 projectName 生成写操作。',
            en: 'Prepend “Store” and a space to “Roster”. The input supplies the whole new string. Comparing it with the latest document yields a write for projectName alone.',
          },
        },
        {
          title: { zh: '项目介绍', en: 'Project description' },
          point: [73, 385],
          tag: 'Tiptap',
          icon: 'i-ph-text-b',
          tone: 'red',
          fields: ['Tiptap', approval],
          emphasis: approval,
          detail: {
            zh: '在 Tiptap 中加粗“换班审批”，格式直接写入共享片段。编辑停顿 300 ms 后，getHTML() 才生成写回表单的镜像，连续编辑会重新计时。',
            en: 'Bolding “shift-swap approval” in Tiptap changes the shared fragment immediately. After a 300 ms pause, getHTML() supplies the form’s HTML mirror. Another edit restarts the timer.',
          },
        },
      ],
      links: [
        { from: 0, to: 0 },
        {
          from: 1,
          to: 0,
          outlet: -0.17,
          inlet: 0.17,
          delayMs: 300,
          label: 'HTML · 300 ms',
        },
        { from: 1, to: 1 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: '表单文档', en: 'Form document' },
          point: [220, 160],
          tag: 'Automerge',
          icon: 'i-ph-git-merge',
          tone: 'blue',
          fields: ['Automerge'],
          detail: {
            zh: 'Automerge 用 updateText 写项目名。项目介绍的 HTML 镜像是 projectInfo 的整字段值。表单正文随文档同步，也可供本地预览和保存读取。',
            en: 'Automerge uses updateText for the project name. The HTML mirror replaces the value of projectInfo. These fields sync with the form document and supply the local preview and save operation.',
          },
        },
        {
          title: 'Y.Doc',
          point: [220, 385],
          tag: 'Y.Doc',
          icon: 'i-ph-brackets-angle',
          tone: 'red',
          fields: ['Y.XmlFragment'],
          detail: {
            zh: '项目介绍绑定 project_experience.items.0.projectInfo 这个命名片段。这次编辑保留“换班审批”的原有字符，只添了加粗标记。provider 收到这次格式变化的二进制更新。',
            en: 'The project description binds to the fragment named project_experience.items.0.projectInfo. This edit adds a bold mark to the existing characters in “shift-swap approval”. The provider receives a binary update for that formatting change.',
          },
        },
      ],
      links: [
        { from: 0, to: 0, outlet: -0.12 },
        { from: 0, to: 1, outlet: 0.12 },
        { from: 1, to: 2 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: '正文快照', en: 'Résumé snapshot' },
          point: [379, 65],
          tag: 'HTML',
          icon: 'i-ph-file-text',
          tone: 'purple',
          fields: ['HTML'],
          detail: {
            zh: '最新的正文包含 projectName 和已经写回的 projectInfo。预览可以从这份正文画出加粗。保存后，下次打开也能读到这个格式。',
            en: 'The current content includes projectName and the latest mirrored projectInfo. The preview can now render the bold mark. A save is still needed to reopen this version later.',
          },
        },
        {
          title: { zh: '私有收件箱', en: 'Private inbox' },
          point: [379, 235],
          tag: 'inbox',
          icon: 'i-ph-tray-arrow-down',
          tone: 'blue',
          fields: ['automerge-sync'],
          detail: {
            zh: '网络适配器通过 Supabase 把 Repo 的同步消息发给指定对端。对端收件箱解码 automerge-sync，把二进制消息交回自己的 Repo。',
            en: 'The network adapter sends Repo sync messages to the intended peer through Supabase. The peer’s private inbox decodes automerge-sync and passes the binary message to its local Repo.',
          },
        },
        {
          title: { zh: '会话频道', en: 'Session channel' },
          point: [379, 385],
          tag: 'yjs-update',
          icon: 'i-ph-broadcast',
          tone: 'red',
          fields: ['yjs-update'],
          detail: {
            zh: 'Yjs provider 在当前简历与会话的 Supabase 频道广播 yjs-update。接收端以 provider 为来源应用更新，跳过再次广播。在线光标另走 yjs-awareness。',
            en: 'The Yjs provider broadcasts yjs-update on the résumé’s session channel in Supabase. The receiving provider marks itself as the update’s origin to avoid rebroadcasting it. Carets travel in yjs-awareness.',
          },
        },
      ],
      links: [
        { from: 0, to: 0 },
        { from: 1, to: 1 },
        { from: 2, to: 2 },
      ],
    },
    {
      nodes: [
        {
          title: { zh: '预览与保存', en: 'Preview and save' },
          point: [538, 65],
          tag: 'snapshot',
          icon: 'i-ph-file-arrow-down',
          tone: 'purple',
          fields: [approval],
          emphasis: approval,
          detail: {
            zh: '预览和 PDF 按 projectInfo 的 HTML 呈现“换班审批”。云端共享会话由有持久化权限的所有者保存。用 HTML 恢复时，可以读回已保存的格式。',
            en: 'Preview and PDF render “shift-swap approval” from the HTML in projectInfo. In a cloud session the owner with persistence rights saves the document. Recovery from HTML can restore the formatting present in that save.',
          },
        },
        {
          title: { zh: '对端表单', en: 'Peer form' },
          point: [538, 235],
          tag: 'form',
          icon: 'i-ph-clipboard-text',
          tone: 'blue',
          fields: [{ zh: '门店排班系统试点版', en: 'Store Roster Pilot' }],
          detail: {
            zh: '另一端追加了“试点版”。两边从同一个“排班系统”开始，合并后都得到“门店排班系统试点版”。输入框只回填变化字段，回填期间跳过写回。',
            en: 'The peer appended “ Pilot”. Both edits started from the same “Roster”, so both replicas read “Store Roster Pilot” after merging. The form fills only changed fields and suppresses writes during the refill.',
          },
        },
        {
          title: { zh: '对端编辑器', en: 'Peer editor' },
          point: [538, 385],
          tag: 'editor',
          icon: 'i-ph-note-pencil',
          tone: 'red',
          fields: [approval],
          emphasis: approval,
          detail: {
            zh: '对端 Tiptap 从同名片段读到加粗。重新加入时先请求在线成员的 Y.Doc 状态。发起人恢复会话且独自在线时，才用已有 HTML 填充空片段。',
            en: 'The peer’s Tiptap reads the bold mark from the matching fragment. Rejoining requests Y.Doc state from online peers. A returning host alone in the session can seed empty fragments from existing HTML.',
          },
        },
      ],
    },
  ],
}
