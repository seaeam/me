import { ref } from 'vue'
import type { BlogLocale } from './read-posts'

const storageKey = 'mc-blog-locale'

export const preferredBlogLocale = ref<BlogLocale>()

export function restoreBlogLocale() {
  try {
    const stored = localStorage.getItem(storageKey)

    preferredBlogLocale.value =
      stored === 'en' || stored === 'zh' ? stored : undefined
  } catch {
    // 浏览器禁用存储时，保留本次访问中选择的语言。
  }
}

export function rememberBlogLocale(locale: BlogLocale) {
  preferredBlogLocale.value = locale
  try {
    localStorage.setItem(storageKey, locale)
  } catch {
    // 当前会话仍可使用内存中的偏好。
  }
}
