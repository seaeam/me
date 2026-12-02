<script setup lang="ts">
import { computed, useId } from 'vue'
import ArchitectureMap from './architecture-map.vue'
import { collaborationMap } from './collaboration-map'
import { templateMap } from './template-map'
import { templateSystemMap } from './template-system-map'
import type { ArchitectureMap as MapContent } from './map-types'
import RuntimeStates from './runtime-states.vue'
import PrintSequence from './print-sequence.vue'
import PageSlices from './page-slices.vue'
import { diagramCopy } from './copy'
import '../figure-surface.css'

const props = defineProps<{
  kind:
    | 'architecture'
    | 'template-system'
    | 'collaboration-architecture'
    | 'runtime'
    | 'page-slices'
    | 'print-sequence'
  locale: 'zh' | 'en'
}>()

const id = useId()

const maps: Partial<Record<typeof props.kind, MapContent>> = {
  architecture: templateMap,
  'collaboration-architecture': collaborationMap,
  'template-system': templateSystemMap,
}

const selectedMap = computed(() => maps[props.kind])
</script>
<template>
  <figure class="post-figure engine-diagram" :aria-labelledby="id">
    <figcaption :id="id">{{ diagramCopy[locale][kind] }}</figcaption>
    <ArchitectureMap
      v-if="selectedMap"
      :key="kind"
      :map="selectedMap"
      :locale="locale" />
    <RuntimeStates v-else-if="kind === 'runtime'" :locale="locale" />
    <PrintSequence v-else-if="kind === 'print-sequence'" :locale="locale" />
    <PageSlices v-else :locale="locale" />
  </figure>
</template>
