import type { BlogLocale } from '@/features/posts/read-posts'
import { site } from '@/lib/site'

export const sections = {
  posts: { path: '/posts', label: site.blogLabel },
  projects: { path: '/projects', label: site.projectsLabel },
}

export function archivePath(locale: BlogLocale = 'zh') {
  return locale === 'en' ? '/en' + sections.posts.path : sections.posts.path
}

export function postPath(slug: string, locale?: BlogLocale) {
  return archivePath(locale) + '/' + encodeURIComponent(slug)
}
