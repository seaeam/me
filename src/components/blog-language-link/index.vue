<script setup lang="ts">
import { computed } from 'vue'
import type { BlogLocale } from '@/features/posts/read-posts'
import { useBlogI18n } from '@/features/posts/i18n'

const props = defineProps<{ locale: BlogLocale; translationPath: string }>()
const { t } = useBlogI18n(() => props.locale)
const targetLanguage = computed(() => (props.locale === 'en' ? 'zh-CN' : 'en'))
</script>

<template>
  <RouterLink
    class="language-link"
    :to="translationPath"
    :lang="targetLanguage"
    :hreflang="targetLanguage">
    <i class="i-ri-translate-2" aria-hidden="true" />
    <span>{{ t('otherLanguage') }}</span>
  </RouterLink>
</template>

<style scoped>
.language-link {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--prose);
  opacity: 0.3;
  text-decoration: none;
}
.language-link:focus-visible {
  opacity: 1;
}
</style>
