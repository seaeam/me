<script setup lang="ts">
import { useId } from 'vue'
import Recovery from './event-recovery.vue'
import Relocation from './quote-relocation.vue'
import AnnotationSpread from './annotation-spread.vue'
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
    'comment-architecture': '改了原文，批注还在吗？',
  },
  en: {
    'comment-recovery': 'Catching up on missed replies',
    'comment-relocation': 'Finding the same quote across five drafts',
    'comment-architecture': 'What happens to a comment when the text changes?',
  },
}
</script>
<template>
  <figure
    :data-diagram="kind"
    class="post-figure article-chart"
    :class="{ 'editing-figure': kind === 'comment-relocation' }"
    :aria-labelledby="id">
    <figcaption :id="id">{{ titles[locale][kind] }}</figcaption>
    <AnnotationSpread
      v-if="kind === 'comment-architecture'"
      :key="locale"
      :locale="locale" />
    <Relocation
      v-else-if="kind === 'comment-relocation'"
      :key="locale"
      :locale="locale" />
    <Recovery v-else :locale="locale" />
  </figure>
</template>

<style scoped>
.post-figure:has(.quote-lab),
.post-figure:has(.recovery) {
  --proof-stock: light-dark(#f4f4f4, #222);
  --proof-white: light-dark(#fff, #1b1b1b);
  --proof-text: light-dark(#202020, #eee);
  --proof-muted: light-dark(#595959, #bbb);
  --proof-rule: light-dark(#c4c4c4, #555);
  --proof-ink: light-dark(#111, #fff);
  --proof-tint: light-dark(#dedede, #404040);
  --proof-serif: Georgia, 'Songti SC', 'STSong', 'Noto Serif CJK SC', serif;
}
</style>
