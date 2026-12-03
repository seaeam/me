<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import PlumBranches from './plum-branches.vue'

const DotField = defineAsyncComponent(() => import('./dot-field.vue'))
const route = useRoute()
</script>

<template>
  <div class="page-art" aria-hidden="true">
    <DotField v-if="route.meta.art === 'dots'" />
    <PlumBranches v-else-if="route.meta.art === 'plum'" />
  </div>
</template>

<style>
.page-art {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  clip-path: inset(0);
  mask-image: linear-gradient(to bottom, black calc(100% - 3rem), transparent);
}

.dot-field,
.plum-canvas {
  display: block;
  position: fixed;
  z-index: 0;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.plum-canvas {
  bottom: auto;
  height: 100vh;
  height: 100lvh;
  mask-image: radial-gradient(circle, transparent, black);
}
.dot-field {
  filter: var(--dot-filter);
}
</style>
