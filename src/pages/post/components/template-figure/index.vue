<script setup lang="ts">
import { useId } from 'vue'
import type { BlogFigure } from '@/lib/markdown-content'
import LayoutProof from './layout-proof.vue'
import PipelineProof from './pipeline-proof.vue'
import { figureCopy, pipelineCopy } from './copy'
import '../figure-surface.css'
import './prepress.css'

defineProps<{
  kind: Extract<BlogFigure, 'templates' | 'pipeline'>
  locale: 'zh' | 'en'
}>()

const titleId = useId()
</script>

<template>
  <figure
    :data-diagram="kind"
    class="post-figure article-chart template-figure"
    :aria-labelledby="titleId">
    <figcaption>
      <strong :id="titleId">{{
        kind === 'templates'
          ? figureCopy[locale].templates
          : pipelineCopy[locale].title
      }}</strong>
    </figcaption>
    <LayoutProof v-if="kind === 'templates'" :locale="locale" />
    <PipelineProof v-else :locale="locale" />
  </figure>
</template>
