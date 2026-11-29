<script setup lang="ts">
import { useId } from 'vue'
import type { BlogFigure } from '@/lib/markdown-content'
import ArchitectureStack from './architecture-stack.vue'
import RuntimeStates from './runtime-states.vue'
import PageSlices from './page-slices.vue'
import { diagramCopy } from './copy'
import '../figure-surface.css'

defineProps<{
  kind: Exclude<BlogFigure, 'templates' | 'pipeline'>
  locale: 'zh' | 'en'
}>()

const id = useId()
</script>
<template>
  <figure class="post-figure engine-diagram" :aria-labelledby="id">
    <figcaption :id="id">{{ diagramCopy[locale][kind] }}</figcaption>
    <ArchitectureStack v-if="kind === 'architecture'" :locale="locale" />
    <RuntimeStates v-else-if="kind === 'runtime'" :locale="locale" />
    <PageSlices v-else :locale="locale" />
  </figure>
</template>
