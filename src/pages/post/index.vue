<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { Article } from '@/features/posts'
import { preferredBlogLocale } from '@/features/posts/language-preference'
import { useBlogI18n } from '@/features/posts/i18n'
import { archivePath } from '@/router/sections'
import BlogLanguageLink from '@/components/blog-language-link/index.vue'
import TerrainLandscape from '@/components/terrain-landscape/index.vue'
import { articleScene } from '@/components/terrain-landscape/scene'
import MarkdownBody from '@/components/markdown-body/index.vue'
import PrinceBook from './components/prince-book/index.vue'
import PrinceLettering from './components/prince-lettering/index.vue'
import ArticleContents from './components/article-contents/index.vue'
import CommentFigure from './components/comment-figure/index.vue'
import CollaborationFigure from './components/collaboration-figure/index.vue'
import FactoryYard from './components/factory-yard/index.vue'
import EngineDiagram from './components/engine-diagram/index.vue'
import StaggeredRecord from './components/staggered-record/index.vue'
import TemplateSystemFigure from './components/template-system-figure/index.vue'
import TemplateFigure from './components/template-figure/index.vue'
import { vArticleImages } from '@/directives/article-images'
import './article-images.css'

const props = defineProps<{ post: Article; translationPath?: string }>()
const { t, formatDate } = useBlogI18n(() => props.post.locale)
const isPrince = computed(() => props.post.slug === 'le-petit-prince')
const headerScene = computed(() => articleScene(props.post.slug))
const yard = ref<InstanceType<typeof FactoryYard>>()
const contents = ref<InstanceType<typeof ArticleContents>>()

// 本地开发时由客户端插入正文，浏览器首次解析 URL 时还找不到标题。
if (import.meta.env.DEV) {
  const router = useRouter()

  onMounted(async () => {
    await router.isReady()

    const id = router.currentRoute.value.hash.slice(1)

    if (!id || !props.post.headings?.some((item) => item.id === id)) return

    await document.fonts?.ready
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
    })
  })
}

function followArticleLink(event: MouseEvent) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    !(event.target instanceof Element)
  )
    return

  const campus = event.target.closest('.post-body p a[href^="/cqupt-campus/"]')

  if (campus && yard.value) {
    event.preventDefault()
    yard.value.showCampus(true)

    return
  }

  const link = event.target.closest<HTMLAnchorElement>(
    '.article-contents a, .header-anchor',
  )

  const fragment = link?.getAttribute('href')

  if (!fragment?.startsWith('#')) return

  const heading = document.getElementById(fragment.slice(1))

  if (!heading) return

  event.preventDefault()
  history.replaceState(history.state, '', fragment)

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

  heading.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth' })
}
</script>

<template>
  <article
    class="reading-column blog-post"
    :lang="post.locale === 'en' ? 'en' : 'zh-CN'"
    @click="followArticleLink">
    <component
      :is="isPrince ? PrinceBook : 'header'"
      :key="post.source"
      v-bind="
        isPrince ? { locale: post.locale ?? 'zh' } : { class: 'post-header' }
      ">
      <TerrainLandscape v-if="headerScene" :scene="headerScene" />
      <h1>
        <PrinceLettering v-if="isPrince && post.title === 'Le Petit Prince'" />
        <template v-else>{{ post.title }}</template>
      </h1>
      <div class="post-meta">
        <time :datetime="post.date">{{
          formatDate(post.date, 'article')
        }}</time>
        <span v-if="post.duration"> · {{ post.duration }}</span>
        <template v-if="translationPath">
          ·
          <BlogLanguageLink
            :locale="post.locale ?? 'zh'"
            :translation-path="translationPath" />
        </template>
      </div>
      <template v-if="isPrince" #text>
        <MarkdownBody :content="post" />
      </template>
    </component>
    <ArticleContents
      v-if="!isPrince && post.headings?.length"
      ref="contents"
      :key="post.source"
      :headings="post.headings"
      :label="t('contents')" />
    <div
      v-if="!isPrince"
      v-article-images
      class="post-body"
      @pointerenter="contents?.preview($event)"
      @pointerleave="contents?.endPreview()">
      <MarkdownBody :content="post">
        <template #figure="{ figure }">
          <FactoryYard
            ref="yard"
            v-if="figure === 'factory-yard'"
            :locale="post.locale ?? 'zh'" />
          <StaggeredRecord
            v-else-if="figure === 'staggered-record'"
            :locale="post.locale ?? 'zh'" />
          <TemplateSystemFigure
            v-else-if="
              figure === 'template-system' ||
              figure === 'template-release' ||
              figure === 'gallery-bytes' ||
              figure === 'binding-change' ||
              figure === 'share-sources'
            "
            :kind="figure"
            :locale="post.locale ?? 'zh'" />
          <TemplateFigure
            v-else-if="figure === 'templates' || figure === 'pipeline'"
            :kind="figure"
            :locale="post.locale ?? 'zh'" />
          <EngineDiagram
            v-else-if="
              figure === 'architecture' ||
              figure === 'collaboration-architecture' ||
              figure === 'runtime' ||
              figure === 'print-sequence' ||
              figure === 'page-slices'
            "
            :kind="figure"
            :locale="post.locale ?? 'zh'" />
          <CommentFigure
            v-else-if="
              figure === 'comment-architecture' ||
              figure === 'comment-relocation' ||
              figure === 'comment-recovery'
            "
            :kind="figure"
            :locale="post.locale ?? 'zh'" />
          <CollaborationFigure
            v-else
            :key="post.source + figure"
            :kind="figure"
            :locale="post.locale ?? 'zh'" />
        </template>
      </MarkdownBody>
    </div>
    <footer class="post-back">
      <span aria-hidden="true">&gt; </span>
      <RouterLink
        :to="archivePath(preferredBlogLocale ?? post.locale)"
        :aria-label="t('backToPosts')"
        :title="t('backToPosts')"
        >cd ..</RouterLink
      >
    </footer>
  </article>
</template>

<style src="./article.css"></style>
