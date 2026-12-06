<script setup lang="ts">
import { onMounted, onScopeDispose } from 'vue'
import { useCampusPage } from '../hooks/use-campus-page'

const {
  locale: { words, control },
  scene: { figure, state },
} = useCampusPage()

let timePressed: number | undefined

function pressTime(event: PointerEvent) {
  timePressed = event.timeStamp
}

function cancelTimePress() {
  timePressed = undefined
}

function changeTime(event: MouseEvent) {
  const held = timePressed != null && event.timeStamp - timePressed >= 550

  timePressed = undefined
  if (held || event.shiftKey) figure.value?.cycleDay()
  else figure.value?.skip()
}

onMounted(() => window.addEventListener('blur', cancelTimePress))
onScopeDispose(() => window.removeEventListener('blur', cancelTimePress))
</script>

<template>
  <nav id="tools" class="tools" :aria-label="words('地图视野', 'Map view')">
    <button
      id="zoomIn"
      type="button"
      :disabled="!figure"
      :aria-label="words('放大', 'Zoom in')"
      :title="control('Zoom in (+)')">
      <svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>
    </button>
    <button
      id="zoomOut"
      type="button"
      :disabled="!figure"
      :aria-label="words('缩小', 'Zoom out')"
      :title="control('Zoom out (−)')">
      <svg viewBox="0 0 16 16"><path d="M3 8h10" /></svg>
    </button>
    <button
      id="home"
      type="button"
      :disabled="!figure"
      :aria-label="words('总览', 'Reset')"
      :title="control('Reset view (0)')">
      <svg viewBox="0 0 16 16">
        <path d="M2.5 7.5 8 3l5.5 4.5M4 6.5V13h8V6.5" />
      </svg>
    </button>
    <span class="gap"></span>
    <button
      id="pause"
      type="button"
      :disabled="!figure"
      :aria-pressed="state.paused"
      :aria-label="
        state.paused ? words('继续', 'Resume') : words('暂停', 'Pause')
      "
      :title="control(state.paused ? 'Resume (Space)' : 'Pause (Space)')">
      <svg viewBox="0 0 16 16">
        <path :d="state.paused ? 'M5 3.5v9l7-4.5z' : 'M5.5 3.5v9M10.5 3.5v9'" />
      </svg>
    </button>
    <button
      id="theme"
      type="button"
      :aria-label="words('切换明暗主题', 'Switch theme')"
      :title="control('Light or dark (T)')">
      <svg viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="5" />
        <path d="M8 3a5 5 0 0 0 0 10z" fill="currentColor" />
      </svg>
    </button>
    <button
      id="time"
      type="button"
      :disabled="!figure"
      :aria-label="words('快进六小时', 'Skip six hours')"
      :title="
        words(
          '快进六小时（N） · 长按或 Shift+N 切换日期',
          'Skip six hours (N) · Hold or press Shift+N to switch days',
        )
      "
      @pointerdown="pressTime"
      @pointercancel="cancelTimePress"
      @pointerleave="$event.buttons && cancelTimePress()"
      @contextmenu.prevent
      @click.stop="changeTime">
      <svg viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="5.5" />
        <path d="M8 4.8V8l2.2 1.6" />
      </svg>
    </button>
  </nav>
</template>
