<script setup lang="ts">
import { useId } from 'vue'
import ArchitectureMap from './architecture-map.vue'
import { collaborationMap } from './collaboration-map'
import { templateMap } from './template-map'
import RuntimeStates from './runtime-states.vue'
import PrintSequence from './print-sequence.vue'
import PageSlices from './page-slices.vue'
import { diagramCopy } from './copy'
import '../figure-surface.css'

defineProps<{
  kind:
    | 'architecture'
    | 'collaboration-architecture'
    | 'runtime'
    | 'page-slices'
    | 'print-sequence'
  locale: 'zh' | 'en'
}>()

const id = useId()
</script>
<template>
  <figure class="post-figure engine-diagram" :aria-labelledby="id">
    <figcaption :id="id">{{ diagramCopy[locale][kind] }}</figcaption>
    <ArchitectureMap
      v-if="kind === 'architecture' || kind === 'collaboration-architecture'"
      :key="kind"
      :map="kind === 'architecture' ? templateMap : collaborationMap"
      :locale="locale" />
    <RuntimeStates v-else-if="kind === 'runtime'" :locale="locale" />
    <PrintSequence v-else-if="kind === 'print-sequence'" :locale="locale" />
    <PageSlices v-else :locale="locale" />
  </figure>
</template>
