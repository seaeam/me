<script setup lang="ts">
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    label: string
    max: number
    step?: number
    valueText?: string
    disabled?: boolean
    full?: boolean
  }>(),
  { step: 1 },
)

const slider = ref<HTMLInputElement>()
const value = defineModel<number>({ required: true })
const fill = computed(() => (100 * value.value) / props.max + '%')

let gesture:
  { id: number; x: number; y: number; horizontal: boolean } | undefined

function start(event: PointerEvent) {
  if (props.disabled || gesture || event.button !== 0) return

  gesture = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    horizontal: false,
  }

  const surface = event.currentTarget as HTMLElement

  surface.setPointerCapture?.(event.pointerId)
}

function read(event: PointerEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const inset = props.full ? 0 : 8

  const ratio = Math.max(
    0,
    Math.min(1, (event.clientX - box.left - inset) / (box.width - 2 * inset)),
  )

  value.value = Math.min(
    props.max,
    Number(
      (Math.round((ratio * props.max) / props.step) * props.step).toFixed(8),
    ),
  )
}

function move(event: PointerEvent) {
  if (!gesture || gesture.id !== event.pointerId) return
  if (!gesture.horizontal) {
    const dx = Math.abs(event.clientX - gesture.x)
    const dy = Math.abs(event.clientY - gesture.y)

    if (Math.max(dx, dy) < 4) return
    if (dy >= dx) {
      gesture = undefined

      return
    }

    gesture.horizontal = true
  }

  read(event)
}

function end(event: PointerEvent) {
  if (gesture?.id !== event.pointerId) return

  read(event)
  slider.value?.focus({ preventScroll: true })
  gesture = undefined
}

function cancel(event: PointerEvent) {
  if (gesture?.id === event.pointerId) gesture = undefined
}
</script>
<template>
  <span class="figure-range" :class="{ full }" :style="{ '--fill': fill }">
    <input
      ref="slider"
      type="range"
      min="0"
      :max="max"
      :step="step"
      :value="value"
      :aria-label="label"
      :aria-valuetext="valueText"
      :disabled="disabled"
      @input="value = ($event.target as HTMLInputElement).valueAsNumber" />
    <span
      class="range-touch"
      aria-hidden="true"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="end"
      @lostpointercapture="cancel"
      @pointercancel="cancel"
      @click.prevent />
  </span>
</template>
<style scoped>
.figure-range {
  position: relative;
  display: block;
  width: 100%;
  min-width: 0;
  color: var(--fig-ink);
}
.figure-range input {
  display: block;
  width: 100%;
  height: 44px;
  appearance: none;
  background: transparent;
  margin: 0;
  cursor: ew-resize;
  color: inherit;
  accent-color: currentColor;
  touch-action: pan-y pinch-zoom;
}
input::-webkit-slider-runnable-track {
  height: 3px;
  background: linear-gradient(
    to right,
    currentColor var(--fill),
    var(--rule) var(--fill)
  );
}
input::-moz-range-track {
  height: 3px;
  background: var(--rule);
}
input::-moz-range-progress {
  height: 3px;
  background: currentColor;
}
input::-webkit-slider-thumb {
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  margin-top: -6.5px;
  border: 2px solid var(--paper);
  background: currentColor;
  box-shadow: 0 0 0 1px currentColor;
}
input::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border: 1px solid currentColor;
  background: currentColor;
  border-radius: 100%;
}
input:focus-visible {
  outline: 2px dashed currentColor;
  outline-offset: 0;
}
input:disabled {
  opacity: 0.42;
}
.range-touch {
  display: none;
}
.full {
  position: absolute;
  inset: 0;
}
.full input {
  height: 100%;
  opacity: 0;
}
.full input::-webkit-slider-thumb {
  width: 1px;
}
@media (any-pointer: coarse) {
  .range-touch {
    display: block;
    position: absolute;
    inset: 0;
    touch-action: pan-y pinch-zoom;
    user-select: none;
  }
  input:disabled + .range-touch {
    display: none;
  }
}
</style>
