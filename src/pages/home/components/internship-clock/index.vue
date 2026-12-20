<script setup lang="ts">
import { computed, ref } from 'vue'
import { clockDots, waveSize } from './matrix'

const props = defineProps<{ seconds: number }>()
const detailed = ref(false)
const day = computed(() => Math.floor(props.seconds / 86_400) + 1)
const hours = computed(() => Math.floor(props.seconds / 3600))

const minutes = computed(() =>
  String(Math.floor(props.seconds / 60) % 60).padStart(2, '0'),
)

const seconds = computed(() => String(props.seconds % 60).padStart(2, '0'))

// 入职时间为北京时间零点，取余即可得到今天已过的时间。
const dayMinutes = 24 * 60

const minutesToday = computed(() => Math.floor(props.seconds / 60) % dayMinutes)

const litDots = computed(() => (minutesToday.value * waveSize) / dayMinutes)

const progress = computed(() => {
  const h = Math.floor(minutesToday.value / 60)
  const m = minutesToday.value % 60
  const time = h ? `${h} 小时 ${m} 分钟` : `${m} 分钟`

  return `今天已过 ${time}（北京时间）`
})

const label = computed(() =>
  detailed.value
    ? `已实习 ${hours.value} 小时 ${minutes.value} 分 ${seconds.value} 秒，查看天数`
    : `实习第 ${day.value} 天，${progress.value}，查看累计时长`,
)

const face = computed(() =>
  detailed.value
    ? `${hours.value}h ${minutes.value}m ${seconds.value}s`
    : `DAY ${day.value}`,
)

const matrix = computed(() => clockDots(face.value))
</script>

<template>
  <button
    type="button"
    class="internship-clock"
    :aria-label="label"
    :title="detailed ? undefined : progress"
    @click="detailed = !detailed">
    <svg
      aria-hidden="true"
      :viewBox="`0 0 ${matrix.width} 30`"
      preserveAspectRatio="xMinYMid meet">
      <title>{{ face }}</title>
      <circle
        v-for="dot in matrix.dots"
        :key="dot.key"
        :class="{
          muted: dot.muted,
          wave: dot.position,
          lit: dot.position && dot.position <= litDots,
        }"
        :cx="dot.x"
        :cy="dot.y"
        :style="{
          animationDelay: dot.phase,
          '--progress':
            dot.position === Math.floor(litDots) + 1 ? litDots % 1 : undefined,
        }"
        r=".88" />
    </svg>
  </button>
</template>

<style scoped>
.internship-clock {
  position: relative;
  display: flex;
  align-items: center;
  height: 1.9rem;
  width: 9.625rem;
  min-width: 0;
  padding-left: 0.65rem;
  color: var(--pen);
  touch-action: manipulation;
  user-select: none;
}
.internship-clock::before {
  position: absolute;
  inset: -0.35rem 0;
  content: '';
}
svg {
  width: 100%;
  height: 100%;
  fill: currentColor;
  pointer-events: none;
}
.muted {
  opacity: 0.64;
}
.wave {
  opacity: calc(0.19 + 0.57 * var(--progress, 0));
}
.lit {
  opacity: 0.76;
}
.internship-clock:is(:focus-visible, :active) .muted {
  opacity: 1;
}
@media (hover: hover) {
  .internship-clock:hover .muted {
    opacity: 1;
  }
  .internship-clock:hover .wave:not(.lit) {
    opacity: calc(0.36 + 0.4 * var(--progress, 0));
  }
}
@media (max-width: 359px) {
  .internship-clock {
    padding-left: 0.25rem;
  }
}
@media (prefers-reduced-motion: no-preference) {
  svg {
    transition: transform 150ms ease-out;
  }
  .internship-clock:active svg {
    transform: translateY(1.5px);
  }
  circle {
    transition:
      cx 280ms cubic-bezier(0.22, 0.68, 0.23, 1),
      cy 200ms ease-out,
      opacity 340ms;
  }
  .wave {
    animation: flow 3.6s ease-in-out infinite;
  }
  @keyframes flow {
    0%,
    100% {
      transform: translateY(-5.5px);
    }
    50% {
      transform: translateY(5.5px);
    }
  }
}
</style>
