<script setup lang="ts">
import { computed } from 'vue'
import BlogLanguageLink from '@/components/blog-language-link/index.vue'
import { posts } from '@/features/posts'
import { useBlogI18n } from '@/features/posts/i18n'
import type { BlogLocale } from '@/features/posts/read-posts'
import { archivePath, postPath } from '@/router/sections'

const { locale = 'zh' } = defineProps<{ locale?: BlogLocale }>()
const { t, formatDate } = useBlogI18n(() => locale)
const otherLocale = computed(() => (locale === 'zh' ? 'en' : 'zh'))

const visiblePosts = computed(() => {
  const translatedSlugs = new Set(
    posts
      .filter((post) => (post.locale ?? 'zh') === locale)
      .map((post) => post.slug),
  )

  return posts.filter(
    (post) =>
      (post.locale ?? 'zh') === locale || !translatedSlugs.has(post.slug),
  )
})
</script>

<template>
  <section
    class="reading-column archive"
    :lang="locale === 'en' ? 'en' : 'zh-CN'">
    <header class="archive-heading">
      <BlogLanguageLink
        class="archive-language"
        :locale="locale"
        :translation-path="archivePath(otherLocale)" />
      <h1>{{ t('title') }}</h1>
    </header>
    <p v-if="!visiblePosts.length" class="empty">{{ t('empty') }}</p>
    <ul v-else class="post-list">
      <li v-for="(post, index) in visiblePosts" :key="post.slug">
        <div
          v-if="
            post.date.slice(0, 4) !== visiblePosts[index - 1]?.date.slice(0, 4)
          "
          class="year-label slide-enter"
          :style="{ '--stage': index - 2, '--step': '60ms' }">
          <span>{{ post.date.slice(0, 4) }}</span>
        </div>
        <div
          class="slide-enter"
          :style="{ '--stage': index, '--step': '60ms' }">
          <RouterLink class="post-link" :to="postPath(post.slug, post.locale)">
            <span class="post-title" :lang="post.locale ?? 'zh'">{{
              post.title
            }}</span>
            <span class="post-meta">
              <time :datetime="post.date">{{ formatDate(post.date) }}</time>
              <span v-if="post.duration" class="duration"
                >· {{ post.duration }}</span
              >
              <span
                v-if="(post.locale ?? 'zh') !== locale"
                class="post-language"
                :lang="otherLocale"
                >{{ t('otherLanguage') }}</span
              >
            </span>
          </RouterLink>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.archive {
  padding-top: 2px;
}
.archive-heading {
  margin-bottom: 2rem;
}
.archive-heading .archive-language {
  display: flex;
  width: fit-content;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
}
.archive-heading h1 {
  margin: 0;
  color: var(--heading);
  font-size: 1.875rem;
  font-weight: 400;
  line-height: 2.25rem;
}
.empty {
  margin: 0;
  padding: 0.5rem 0;
  opacity: 0.5;
}
.post-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.year-label {
  position: relative;
  height: 5rem;
  pointer-events: none;
  user-select: none;
}
.year-label span {
  position: absolute;
  left: -3rem;
  top: -2rem;
  font-size: 8em;
  line-height: 1.75;
  font-weight: 700;
  color: transparent;
  opacity: 0.1;
  -webkit-text-stroke: 2px #aaa;
}
.post-link {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.5rem 0 1.5rem;
  color: var(--heading);
  opacity: 0.6;
  text-decoration: none;
  transition: opacity 0.2s ease-out;
}
.post-link:is(:hover, :focus-visible) {
  opacity: 1;
}
.post-title {
  font-size: 1.125rem;
  line-height: 1.2;
}
.post-meta {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
}
.post-meta > * {
  white-space: nowrap;
}
.duration {
  opacity: 0.4;
}
.post-language {
  position: absolute;
  right: calc(100% + 0.5rem);
  border-radius: 0.25rem;
  padding: 0.125rem 0.25rem;
  background: #8882;
  color: var(--prose);
  font-size: 0.75rem;
  line-height: 1rem;
}
@media (max-width: 767.98px) {
  .archive {
    padding-top: 1.25rem;
  }
  .post-link {
    align-items: flex-start;
    flex-direction: column;
  }
  .post-language {
    position: static;
  }
}
</style>
