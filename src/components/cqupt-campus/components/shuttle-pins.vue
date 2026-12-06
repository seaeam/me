<script setup lang="ts">
import { useCampusPage } from '../hooks/use-campus-page'

const {
  locale: { words },
  routes: { routeNumber, stationId, visibleStops, showStop, leaderStyle },
} = useCampusPage()
</script>

<template>
  <div v-if="routeNumber" class="shuttle-pins">
    <template v-for="s in visibleStops" :key="s.id">
      <i
        v-if="s.left !== s.x || s.top !== s.y"
        aria-hidden="true"
        :style="leaderStyle(s)"></i>
    </template>
    <button
      v-for="s in visibleStops"
      :key="s.id"
      type="button"
      :aria-label="s.number + ' · ' + words(s.station.name, s.station.english)"
      :aria-pressed="stationId === s.id"
      :style="{ left: s.left + 'px', top: s.top + 'px' }"
      @click="showStop(s.id)">
      {{ s.number }}<span>{{ words(s.station.name, s.station.english) }}</span>
    </button>
  </div>
</template>
