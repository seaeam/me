import { createI18n, useI18n } from 'vue-i18n'
import type { BlogLocale } from './read-posts'

export const blogMessages = {
  zh: {
    title: '博客',
    empty: '还没有发布文章。',
    contents: '文章目录',
    backToPosts: '返回文章列表',
    otherLanguage: 'English',
  },
  en: {
    title: 'Blog',
    empty: 'No posts yet.',
    contents: 'Table of contents',
    backToPosts: 'Back to posts',
    otherLanguage: 'Chinese',
  },
}

const dateFormats = {
  short: { month: 'short', day: 'numeric', timeZone: 'UTC' },
  full: { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' },
} as const

export function createBlogI18n() {
  return createI18n({
    legacy: false,
    globalInjection: false,
    locale: 'zh',
    fallbackLocale: 'zh',
    messages: blogMessages,
    datetimeFormats: { zh: dateFormats, en: dateFormats },
  })
}

export function useBlogI18n(locale: () => BlogLocale | undefined) {
  const composer = useI18n({ useScope: 'global' })

  function t(key: keyof typeof blogMessages.zh) {
    return composer.t(key, {}, { locale: locale() ?? 'zh' })
  }

  function formatDate(value: string, view: 'archive' | 'article' = 'archive') {
    const date = new Date(value)

    const includeYear =
      view === 'article' &&
      date.getUTCFullYear() !== new Date().getUTCFullYear()

    return composer.d(date, includeYear ? 'full' : 'short', locale() ?? 'zh')
  }

  return { t, formatDate }
}
