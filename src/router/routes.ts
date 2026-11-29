import type { RouteRecordRaw } from 'vue-router'
import { posts } from '@/features/posts'
import { blogMessages } from '@/features/posts/i18n'
import ArchivePage from '@/pages/archive/index.vue'
import HomePage from '@/pages/home/index.vue'
import PostPage from '@/pages/post/index.vue'
import ProjectsPage from '@/pages/projects/index.vue'
import { archivePath, postPath, sections } from './sections'

const postPaths = new Set(posts.map((post) => postPath(post.slug, post.locale)))

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomePage, meta: { art: 'plum' } },
  ...(['zh', 'en'] as const).map((locale) => ({
    path: archivePath(locale),
    component: ArchivePage,
    props: { locale },
    meta: { title: blogMessages[locale].title, art: 'plum', locale },
  })),
  {
    path: sections.projects.path,
    component: ProjectsPage,
    meta: { title: sections.projects.label, art: 'dots' },
  },
  ...posts.map((post) => {
    const locale = post.locale ?? 'zh'
    const alternate = postPath(post.slug, locale === 'zh' ? 'en' : 'zh')

    return {
      path: postPath(post.slug, locale),
      component: PostPage,
      props: {
        post,
        translationPath: postPaths.has(alternate) ? alternate : undefined,
      },
      meta: { title: post.title, locale },
    }
  }),
]
