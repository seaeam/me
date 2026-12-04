<script setup lang="ts">
import FigureRange from '../figure-range.vue'
import { computed, ref, shallowRef } from 'vue'
import { useFigureTransition } from './use-figure-transition'

const props = defineProps<{ locale: 'zh' | 'en' }>()

const samples = [
  {
    label: { zh: '桌面', en: 'Desktop' },
    icon: 'i-ph-monitor',
    size: '1365 × 900',
    count: 9,
    original: 1765686,
    thumbnail: 347360,
  },
  {
    label: { zh: '窄屏', en: 'Narrow screen' },
    icon: 'i-ph-device-mobile',
    size: '390 × 844',
    count: 2,
    original: 392382,
    thumbnail: 91068,
  },
]

const formats = [
  { key: 'original', label: { zh: '原预览图', en: 'Original previews' } },
  { key: 'thumbnail', label: { zh: '卡片小图', en: 'Card thumbnails' } },
] as const

const selected = ref(samples[0])
const budget = ref(samples[0].thumbnail)

const shown = shallowRef({
  original: selected.value.original,
  thumbnail: selected.value.thumbnail,
  budget: budget.value,
})

const transition = useFigureTransition()
const bytes = computed(() => new Intl.NumberFormat(props.locale))

const percent = computed(
  () => (shown.value.budget / shown.value.original) * 100,
)

const remaining = computed(() =>
  bytes.value.format(selected.value.thumbnail - budget.value),
)

const budgetResult = computed(() => {
  if (budget.value < selected.value.thumbnail)
    return props.locale === 'zh'
      ? `载入全部小图还差 ${remaining.value} B。`
      : `${remaining.value} B short of loading all thumbnails.`

  if (budget.value < selected.value.original)
    return props.locale === 'zh' ? '足够载入全部小图。' : 'All thumbnails fit.'

  return props.locale === 'zh'
    ? '原图和小图都能完整载入。'
    : 'Either set fits in full.'
})

type Sample = (typeof samples)[number]

function switchBudget(sample: Sample, value: number) {
  if (selected.value.size === sample.size && budget.value === value) return

  const from = shown.value

  selected.value = sample
  budget.value = value
  transition.play((progress) => {
    const bytesAt = (start: number, end: number) =>
      Math.round(start + (end - start) * progress)

    shown.value = {
      original: bytesAt(from.original, sample.original),
      thumbnail: bytesAt(from.thumbnail, sample.thumbnail),
      budget: bytesAt(from.budget, value),
    }
  })
}

function scrubBudget(value: number) {
  transition.stop()

  const { original, thumbnail } = selected.value

  budget.value = Math.round((value / shown.value.original) * original)
  shown.value = { original, thumbnail, budget: budget.value }
}

function selectSample(sample: Sample) {
  if (selected.value.size === sample.size) return

  const useOriginal = budget.value === selected.value.original

  switchBudget(sample, useOriginal ? sample.original : sample.thumbnail)
}
</script>
<template>
  <div class="meter-toolbar">
    <div
      class="switches"
      role="group"
      :aria-label="locale === 'zh' ? '选择测量视口' : 'Choose a viewport'">
      <button
        v-for="sample in samples"
        :key="sample.size"
        type="button"
        :aria-label="sample.label[locale]"
        :aria-pressed="sample.size === selected.size"
        @click="selectSample(sample)">
        <i :class="sample.icon" />{{ sample.label[locale] }}
      </button>
    </div>
    <span class="fine"
      >{{ selected.size }} · {{ selected.count }}
      {{ locale === 'zh' ? '张图' : 'images' }}</span
    >
  </div>
  <div class="meter-spread">
    <div class="meter">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle class="dial-track" cx="100" cy="100" r="84" />
        <circle
          class="dial-value"
          cx="100"
          cy="100"
          r="84"
          pathLength="100"
          stroke-dasharray="100"
          :stroke-dashoffset="100 - percent"
          transform="rotate(-90 100 100)" />
        <circle
          class="dial-teeth"
          cx="100"
          cy="100"
          r="71"
          pathLength="100"
          stroke-dasharray=".18 .82" />
        <g
          class="thumbnail-mark"
          :style="{
            transform:
              'rotate(' + (360 * shown.thumbnail) / shown.original + 'deg)',
          }">
          <path d="M100 12 L97.5 7 L102.5 7 Z" />
        </g>
      </svg>
      <output aria-live="off"
        ><b>{{ Number(percent.toFixed(1)) }}%</b
        ><small>{{
          locale === 'zh' ? '占原图字节数' : 'of original bytes'
        }}</small></output
      >
    </div>
    <div class="byte-options">
      <button
        v-for="item in formats"
        :key="item.key"
        type="button"
        :aria-pressed="budget === selected[item.key]"
        :aria-label="item.label[locale]"
        @click="switchBudget(selected, selected[item.key])">
        <span>{{ item.label[locale] }}</span><strong
          >{{ bytes.format(shown[item.key]) }} B</strong
        >
      </button>
      <p class="fine">
        {{ locale === 'zh' ? '节省' : 'Saved' }}
        <b>{{ bytes.format(shown.original - shown.thumbnail) }} B</b> ·
        {{ ((1 - shown.thumbnail / shown.original) * 100).toFixed(1) }}%
      </p>
    </div>
  </div>
  <div class="budget-control">
    <label
      ><span
        >{{ locale === 'zh' ? '试调下载预算' : 'Try a byte budget' }}
        <b class="mono">{{ bytes.format(shown.budget) }} B</b></span
      >
      <FigureRange
        :model-value="shown.budget"
        :max="shown.original"
        @update:model-value="scrubBudget"
        :label="locale === 'zh' ? '下载预算' : 'Byte budget'"
        :value-text="bytes.format(shown.budget) + ' B'" />
    </label>
    <p class="budget-result" role="status">{{ budgetResult }}</p>
  </div>
</template>
<style scoped>
.meter-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  flex-wrap: wrap;
  padding: 1rem 1.35rem;
  border-bottom: 1px solid var(--rule);
}
.meter-spread {
  display: grid;
  align-items: center;
  grid-template-columns: 1fr 1fr;
  background: var(--surface);
  padding: 1.25rem clamp(1rem, 4vw, 2.5rem);
  gap: 1.4rem;
}
.meter {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  width: min(100%, 16.5rem);
  justify-self: center;
}
svg,
output {
  grid-area: 1/1;
}
svg {
  width: 100%;
  height: 100%;
}
circle {
  fill: none;
}
.dial-track,
.dial-value {
  stroke-width: 10;
}
.thumbnail-mark {
  transform-origin: 100px 100px;
  fill: var(--fig-ink);
}
.dial-track {
  stroke: var(--rule);
}
.dial-value {
  stroke: var(--fig-ink);
}
.dial-teeth {
  stroke: var(--fig-muted);
  stroke-width: 4;
}
output {
  display: grid;
  justify-items: center;
  gap: 0.2rem;
}
output b {
  font-size: clamp(2.1rem, 4vw, 3.5rem);
  font-weight: 500;
  letter-spacing: -0.085em;
  font-variant-numeric: tabular-nums;
}
output small {
  font-size: 0.68rem;
  color: var(--fig-muted);
}
.byte-options {
  display: grid;
  gap: 0.5rem;
}
.byte-options button {
  text-align: left;
  border: 1px solid var(--rule);
  border-radius: 0.45rem;
  color: var(--fig-ink);
  background: var(--paper);
  padding: 0.8rem 1rem 0.8rem 2.4rem;
  display: grid;
  gap: 0.25rem;
  position: relative;
  transition:
    background 0.3s,
    color 0.3s;
}
.byte-options button::before {
  content: '';
  width: 0.65rem;
  height: 0.65rem;
  border: 1px solid currentColor;
  border-radius: 50%;
  position: absolute;
  left: 1rem;
  top: 1rem;
}
.byte-options [aria-pressed='true'] {
  color: var(--paper);
  background: var(--fig-ink);
}
.byte-options [aria-pressed='true']::before {
  background: currentColor;
}
.byte-options button span {
  font-size: 0.8rem;
}
.byte-options strong {
  font: 500 clamp(1.02rem, 2.65vw, 1.5rem) var(--mono);
  letter-spacing: -0.06em;
}
.byte-options p {
  margin: 0.4rem 0 0;
}
@media (max-width: 500px) {
  .meter-spread {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .meter {
    width: 12.5rem;
  }
  .byte-options {
    grid-template-columns: 1fr 1fr;
  }
  .byte-options p {
    grid-column: 1/-1;
  }
  .byte-options button {
    padding: 0.75rem;
  }
  .byte-options button::before {
    display: none;
  }
}
.budget-control {
  padding: 0.9rem 1.35rem;
  border-top: 1px solid var(--rule);
}
.budget-control label {
  display: grid;
  gap: 0.2rem;
}
.budget-control label > span:first-child {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
  font-size: 0.82rem;
}
.budget-result {
  margin: 0;
  font-size: 0.78rem;
  color: var(--fig-muted);
}
</style>
