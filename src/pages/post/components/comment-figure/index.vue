<script setup lang="ts">
import { useId } from 'vue'
import Recovery from './event-recovery.vue'
import Relocation from './quote-relocation.vue'
import ArchitectureMap from '../engine-diagram/architecture-map.vue'
import { commentMap } from './architecture'
import '../figure-surface.css'

defineProps<{
  kind: 'comment-architecture' | 'comment-relocation' | 'comment-recovery'
  locale: 'zh' | 'en'
}>()

const id = useId()

const titles = {
  zh: {
    'comment-recovery': '补齐漏掉的回复',
    'comment-relocation': '同一条引文的五种改稿',
    'comment-architecture': '全文评论的版本、锚点与事件',
  },
  en: {
    'comment-recovery': 'Catching up on missed replies',
    'comment-relocation': 'Finding the same quote across five drafts',
    'comment-architecture': 'Versions, anchors and comment events',
  },
}
</script>
<template>
  <figure
    :data-diagram="kind"
    class="post-figure"
    :class="{ 'editing-figure': kind === 'comment-relocation' }"
    :aria-labelledby="id">
    <figcaption :id="id">{{ titles[locale][kind] }}</figcaption>
    <ArchitectureMap
      v-if="kind === 'comment-architecture'"
      :map="commentMap"
      :locale="locale" />
    <Relocation
      v-else-if="kind === 'comment-relocation'"
      :key="locale"
      :locale="locale" />
    <Recovery v-else :locale="locale" />
  </figure>
</template>
