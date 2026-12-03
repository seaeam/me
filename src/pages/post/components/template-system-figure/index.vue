<script setup lang="ts">
import { useId } from 'vue'
import RuntimeRoute from './runtime-route.vue'
import TemplateRelease from './template-release.vue'
import GalleryBytes from './gallery-bytes.vue'
import BindingChange from './binding-change.vue'
import ShareSources from './share-sources.vue'
import '../figure-surface.css'
import './style.css'

const figures = {
  'template-system': {
    title: {
      zh: '一份简历从模板资源到纸面',
      en: 'How a template becomes a printed résumé',
    },
    component: RuntimeRoute,
  },
  'template-release': {
    title: {
      zh: '37 套新模板，何时出现在目录？',
      en: 'When do the 37 new templates go live?',
    },
    component: TemplateRelease,
  },
  'gallery-bytes': {
    title: {
      zh: '一屏模板，多少字节？',
      en: 'How many bytes for one screen of templates?',
    },
    component: GalleryBytes,
  },
  'binding-change': {
    title: {
      zh: '换版前后，简历里写了什么？',
      en: 'What gets written when you switch templates?',
    },
    component: BindingChange,
  },
  'share-sources': {
    title: {
      zh: '保存一次，两条分享链接各读到什么？',
      en: 'What does each share link show after a save?',
    },
    component: ShareSources,
  },
}

defineProps<{ kind: keyof typeof figures; locale: 'zh' | 'en' }>()

const captionId = useId()
</script>
<template>
  <figure
    class="post-figure system-figure"
    :data-figure="kind"
    :aria-labelledby="captionId">
    <figcaption :id="captionId">
      {{ figures[kind].title[locale] }}
    </figcaption>
    <component :is="figures[kind].component" :locale="locale" />
  </figure>
</template>
