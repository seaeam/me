<script setup lang="ts">
import { useId } from 'vue'
import TemplateRelease from './template-release.vue'
import GalleryBytes from './gallery-bytes.vue'
import BindingChange from './binding-change.vue'
import ShareSources from './share-sources.vue'
import '../figure-surface.css'
import './style.css'

const figures = {
  'template-release': {
    title: {
      zh: '什么时候能在目录里看到新模板？',
      en: 'When do the new templates appear in the catalog?',
    },
    icon: 'i-ph-package',
    component: TemplateRelease,
  },
  'gallery-bytes': {
    title: {
      zh: '同一批卡片图片的下载量',
      en: 'Download size for the same set of gallery images',
    },
    icon: 'i-ph-chart-bar-horizontal',
    component: GalleryBytes,
  },
  'binding-change': {
    title: {
      zh: '换版前后，简历里写了什么？',
      en: 'What gets written when you switch templates?',
    },
    icon: 'i-ph-swap',
    component: BindingChange,
  },
  'share-sources': {
    title: {
      zh: '保存一次，两条分享链接各读到什么？',
      en: 'What does each share link show after a save?',
    },
    icon: 'i-ph-link',
    component: ShareSources,
  },
}

defineProps<{ kind: keyof typeof figures; locale: 'zh' | 'en' }>()

const captionId = useId()
</script>
<template>
  <figure class="post-figure system-figure" :aria-labelledby="captionId">
    <figcaption :id="captionId">
      <i :class="figures[kind].icon" aria-hidden="true" />
      {{ figures[kind].title[locale] }}
    </figcaption>
    <component :is="figures[kind].component" :locale="locale" />
  </figure>
</template>
