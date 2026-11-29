import type { IssuePage } from './github-issues'

export interface GitHubProjectProps {
  repo: string
  name?: string
  icon?: string
  prefix?: string
  showIssues?: boolean
}

export const blogFigures = [
  'templates',
  'pipeline',
  'comment-architecture',
  'comment-relocation',
  'comment-recovery',
  'architecture',
  'runtime',
  'page-slices',
  'print-sequence',
  'collaboration-architecture',
  'concurrent-names',
  'inbox-handoff',
  'rich-text-mirror',
  'rejoin-session',
] as const

export type BlogFigure = (typeof blogFigures)[number]

export type MarkdownSection =
  | { figure: BlogFigure }
  | { html: string }
  | { project: GitHubProjectProps; snapshot?: IssuePage }

export interface BlogHeading {
  id: string
  text: string
  level: number
}

export interface MarkdownContent {
  headings?: BlogHeading[]
  sections: MarkdownSection[]
  source: string
}
