<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{
  label: string
  action: string
  payload: string
  cargo?: string
  pending: boolean
  delivered: boolean
  reverse?: boolean
}>()

const emit = defineEmits<{ send: [] }>()
const path = ref<HTMLElement>()
const progress = ref(0)
const dragging = ref(false)

const position = computed(() => {
  const value = props.delivered ? 1 : progress.value

  return (props.reverse ? 1 - value : value) * 100 + '%'
})

let gesture: { id: number; x: number; y: number; distance: number } | undefined
let ignoreClick = false

function start(event: PointerEvent) {
  if (!props.pending || event.button !== 0 || gesture) return

  const rail = event.currentTarget as HTMLElement

  gesture = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    distance: Math.max(
      1,
      path.value?.getBoundingClientRect().width ||
        rail.getBoundingClientRect().width - 38,
    ),
  }
  ignoreClick = false
  rail.setPointerCapture?.(event.pointerId)
}

function move(event: PointerEvent) {
  if (!gesture || gesture.id !== event.pointerId) return

  const dx = event.clientX - gesture.x
  const dy = event.clientY - gesture.y

  if (!dragging.value) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return

    ignoreClick = true
    if (Math.abs(dy) >= Math.abs(dx)) {
      cancel()

      return
    }

    dragging.value = true
  }

  progress.value = Math.max(
    0,
    Math.min(1, ((props.reverse ? -1 : 1) * dx) / gesture.distance),
  )
}

function cancel() {
  gesture = undefined
  dragging.value = false
  progress.value = 0
}

function release(event: PointerEvent) {
  if (gesture?.id !== event.pointerId) return

  move(event)
  if (dragging.value && progress.value >= 0.65) emit('send')

  cancel()
}

function click(event: MouseEvent) {
  if (props.pending && (!ignoreClick || event.detail === 0)) emit('send')

  ignoreClick = false
}
</script>

<template>
  <button
    type="button"
    class="message-rail"
    :class="{
      reverse,
      dragging,
      delivered,
      pending,
      loaded: cargo && (pending || delivered),
    }"
    :aria-label="action"
    :disabled="!pending"
    :style="{
      '--packet-position': position,
      '--wire-fill': delivered ? 1 : progress,
    }"
    @pointerdown="start"
    @pointermove="move"
    @pointerup="release"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
    @click="click">
    <span class="rail-meta"
      ><span>{{ label }}</span
      ><small>{{ payload }}</small></span
    >
    <span ref="path" class="wire-path" aria-hidden="true">
      <span class="wire-end"></span>
      <span class="wire-end"></span>
      <span class="message-packet">
        <span v-if="cargo" class="packet-word">{{ cargo }}</span>
        <i
          :class="
            delivered
              ? 'i-ph-check'
              : reverse
                ? 'i-ph-arrow-left'
                : 'i-ph-arrow-right'
          " />
      </span>
    </span>
  </button>
</template>

<style scoped>
.message-rail {
  display: block;
  --packet-width: 31px;
  width: 100%;
  border: 0;
  padding: 0.35rem 0 0.45rem;
  min-height: 52px;
  background: transparent;
  text-align: start;
  color: var(--wire-muted);
  touch-action: pan-y pinch-zoom;
}
.message-rail.pending {
  color: var(--signal);
  cursor: grab;
}
.message-rail.dragging {
  cursor: grabbing;
}
.rail-meta {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.15rem 0.6rem;
  font-size: 0.78rem;
}
.rail-meta small {
  font: 0.68rem/1.5 var(--mono);
}
.wire-path {
  position: relative;
  height: 25px;
  margin-inline: calc(var(--packet-width) / 2);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.wire-path::before {
  content: '';
  height: 1px;
  position: absolute;
  inset: 50% 0 auto;
  background: repeating-linear-gradient(
    to right,
    currentColor 0 4px,
    transparent 4px 8px
  );
  opacity: 0.7;
}
.wire-path::after {
  content: '';
  position: absolute;
  inset: 50% 0 auto;
  height: 1px;
  background: var(--signal);
  transform: scaleX(var(--wire-fill));
  transform-origin: left;
  transition: transform 0.38s cubic-bezier(0.24, 0.8, 0.23, 1);
}
.reverse .wire-path::after {
  transform-origin: right;
}
.dragging .wire-path::after {
  transition: none;
}
.wire-end,
.message-packet {
  z-index: 1;
}
.message-rail:not(.pending, .delivered) .message-packet {
  color: var(--wire-muted);
  border: 1px dashed currentColor;
  background: var(--console);
}
.wire-end {
  width: 7px;
  height: 7px;
  background: var(--console);
  border: 1px solid currentColor;
  border-radius: 50%;
}
.message-packet {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  position: absolute;
  left: var(--packet-position);
  top: 50%;
  transform: translate(-50%, -50%);
  width: var(--packet-width);
  height: 20px;
  border-radius: 3px;
  background: var(--wire-muted);
  color: var(--console);
  transition:
    left 0.38s cubic-bezier(0.24, 0.8, 0.23, 1),
    background 0.2s;
}
.message-rail:has(.packet-word) {
  --packet-width: 5.2rem;
}
.message-rail:has(.packet-word):not(.loaded) .message-packet {
  opacity: 0;
}
.packet-word {
  font: 650 0.73rem/1 var(--mono);
  white-space: pre;
}
.message-rail:has(.packet-word) .message-packet {
  transition-property: left, background, opacity;
  transition-duration: 0.45s, 0.2s, 0.2s;
}
.message-rail.dragging .message-packet {
  transition-duration: 0s;
}
.message-packet i {
  font-size: 0.88rem;
}
.pending .message-packet,
.delivered .message-packet {
  background: var(--signal);
}
.dragging .message-packet {
  transition: none;
}
</style>
