import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'
import { expect, it } from 'vitest'
import { createBlogI18n } from '@/features/posts/i18n'
import BlogLanguageLink from '../blog-language-link/index.vue'

it.each([
  ['zh', '/en/posts', 'en', 'English'],
  ['en', '/posts', 'zh-CN', 'Chinese'],
] as const)(
  '静态 %s 入口直接链接至译文并标明所用语言',
  async (locale, path, lang, label) => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path, component: {} }],
    })

    const app = createSSRApp(() =>
      h(BlogLanguageLink, { locale, translationPath: path }),
    )
      .use(router)
      .use(createBlogI18n())

    const html = await renderToString(app)

    expect(html).toContain('href="' + path + '"')
    expect(html).toContain('hreflang="' + lang + '"')
    expect(html).toContain('>' + label + '<')
  },
)
