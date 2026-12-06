<script setup lang="ts">
import ModelSources from './sources/model-sources.vue'
import BuildingSources from './sources/building-sources.vue'
import ServiceSources from './sources/service-sources.vue'
import SportsSources from './sources/sports-sources.vue'
import TeachingSources from './sources/teaching-sources.vue'
import ResidenceSources from './sources/residence-sources.vue'
import MapAttribution from './sources/map-attribution.vue'
import { useCampusPage } from '../hooks/use-campus-page'

const {
  locale: { words },
  showSources,
} = useCampusPage()
</script>

<template>
  <div v-if="showSources" class="credits">
    <details open>
      <summary
        :aria-label="words('地图署名和模型资料', 'Map credits and sources')">
        © OpenStreetMap · Overture
      </summary>
      <div class="sources">
        <h2>{{ words('模型资料', 'Model sources') }}</h2>
        <ModelSources />
        <BuildingSources />
        <ServiceSources />
        <SportsSources />
        <TeachingSources />
        <ResidenceSources />
        <MapAttribution />
      </div>
    </details>
  </div>
</template>
