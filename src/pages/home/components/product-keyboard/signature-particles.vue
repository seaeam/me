<script setup lang="ts">
import { useId } from 'vue'

const strokeId = useId()

// 每层沿同一笔画等距取点，各层错开一颗粒子的距离。
const layers = [
  { x: -0.3, y: 0.45, fade: 0.04 },
  { x: 0.5, y: -0.6, fade: 0.12 },
  { x: -0.7, y: 0.45, fade: 0.09 },
  { x: 1.8, y: 3.4, fade: 0.3 },
  { x: 0.2, y: -0.6, fade: 0.06 },
  { x: -1.1, y: -1.6, fade: 0.22 },
  { x: 0.7, y: 1, fade: 0.1 },
  { x: 2.1, y: -3.8, fade: 0.4 },
]

const spacing = 4
const dash = 0.05
const dashPattern = `${dash} ${spacing * layers.length - dash}`
</script>

<template>
  <svg
    class="signature-particles"
    viewBox="-4 18 180 64"
    fill="none"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-width="2.8"
    aria-hidden="true">
    <defs>
      <!-- 沿站点手写签名的笔顺，四个字母共用一条粒子轨迹。 -->
      <path
        :id="strokeId"
        d="M7 50.5 Q10 45.3 10.4 36 Q10.5 31.8 10 36.7
           C9.6 40 13 46.4 15.3 51.1 C21.7 63.7 8.1 65.4 5.7 60.9
           Q9.2 68 19.4 65 Q28.6 62 34.4 49.3
           Q31.6 62 40.6 55.3 C48.6 50.2 47.7 41.4 41.5 41.3
           C34 41.3 31.8 54.6 36.9 60.8 Q44.3 68.8 53.4 61.1
           Q58.1 56.4 61.3 49.3 Q70 36 79.3 44
           C72.6 36.9 59.2 46.4 60.5 57.1 Q61 66.2 69.2 62.8
           Q75 60.3 77.1 51.1 Q77.8 66.7 85.6 63.7 Q92.1 62.1 97.9 49.4
           C103.5 35.1 108.1 38.2 106.9 46.7 L106.1 62.7
           Q106.6 66.2 109.7 60.8 C114.4 51.7 119.1 42.5 123.4 42.6
           Q127.1 42.5 126.7 48.6 L126 62.7 Q126.5 67.2 130.2 60
           C135.7 48.7 139.8 41.5 144.3 42.9 Q148.1 43.4 147 51
           C144.2 66.8 154.8 69.9 166.1 49.4" />
    </defs>
    <use
      v-for="(layer, index) in layers"
      :key="index"
      :href="'#' + strokeId"
      :stroke-dasharray="dashPattern"
      :stroke-dashoffset="-index * spacing"
      :style="{
        '--dx': layer.x + 'px',
        '--dy': layer.y + 'px',
        '--fade': layer.fade,
        '--phase': index * -0.73 + 's',
      }" />
  </svg>
</template>
