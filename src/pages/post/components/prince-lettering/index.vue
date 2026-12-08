<script setup lang="ts">
import { words } from './pen'
</script>

<template>
  <span class="prince-hand">
    <span class="prince-hand-text">Le Petit Prince</span>
    <svg
      viewBox="-2 -1 401 73"
      fill="none"
      aria-hidden="true"
      focusable="false">
      <g v-for="{ word, strokes } in words" :key="word" :data-word="word">
        <g
          v-for="stroke in strokes"
          :key="stroke.delay"
          :transform="`translate(${stroke.x})`"
          :style="{
            '--start': stroke.delay + 'ms',
            '--write': stroke.duration + 'ms',
          }">
          <!-- Three close hairlines give the nib a chisel edge. -->
          <path
            v-for="offset in [-1, 0, 1]"
            :key="offset"
            :transform="`translate(${offset * 0.73} ${offset * -0.57})`"
            :d="stroke.path"
            pathLength="1" />
        </g>
      </g>
    </svg>
  </span>
</template>

<style>
.prince-hand {
  position: relative;
  display: block;
  width: min(74vw, 24rem);
  margin: auto;
  color: light-dark(#473932, #f4e5c9);
}
.prince-hand-text {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.prince-hand svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}
.prince-hand path {
  stroke: currentColor;
  stroke-width: 1.65;
  stroke-linecap: round;
  stroke-linejoin: round;
}
@media (prefers-reduced-motion: no-preference) {
  .prince-hand path {
    stroke-dasharray: 1;
    animation: prince-write var(--write) linear var(--start) backwards;
  }
}
@keyframes prince-write {
  from {
    opacity: 0;
    stroke-dashoffset: 1;
  }
  3% {
    opacity: 1;
  }
  to {
    opacity: 1;
    stroke-dashoffset: 0;
  }
}
</style>
