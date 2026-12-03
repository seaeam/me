<script setup lang="ts">
import '../template-figure/prepress.css'
import FigureRange from '../figure-range.vue'
import { computed, ref, useId } from 'vue'
import { diagramCopy } from './copy'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const id = useId()
const scenario = ref(0)
const frame = ref(0)

const scenarios = [
  { icon: 'i-ph-download-simple', frames: ['loading', 'measuring', 'ready'] },
  {
    icon: 'i-ph-image-broken',
    frames: ['assetError', 'loading', 'measuring', 'ready'],
  },
  { icon: 'i-ph-pencil-simple', frames: ['edited', 'ready'] },
  { icon: 'i-ph-warning-circle', frames: ['unstable', 'measuring', 'ready'] },
] as const

const frames = {
  loading: {
    resource: 'loading',
    paginator: 'measuring',
    icon: 'i-ph-cloud-arrow-down',
  },
  measuring: { resource: 'ready', paginator: 'measuring', icon: 'i-ph-ruler' },
  ready: { resource: 'ready', paginator: 'ready', icon: 'i-ph-check-circle' },
  assetError: {
    resource: 'error',
    paginator: 'error',
    icon: 'i-ph-image-broken',
  },
  edited: {
    resource: 'ready',
    paginator: 'measuring',
    icon: 'i-ph-pencil-simple',
  },
  unstable: { resource: 'ready', paginator: 'error', icon: 'i-ph-warning' },
} as const

const labels = {
  zh: {
    subtitle:
      '纸上的 A、B 分别标出相邻两帧测到的断点。两线重合后，分页快照才就绪。',
    scenarios: ['首次加载', '素材失败', '修改正文', '分页超限'],
    loading: [
      '读取素材',
      '定义已通过校验，图片仍在加载。分页器等待渲染树。',
      '素材就绪',
    ],
    measuring: [
      '布局采样',
      '资源已经就绪。分页器等待字体、图片和连续两帧一致的断点。',
      '确认连续两帧',
    ],
    ready: [
      '快照就绪',
      '当前内容版本有了可用的分页快照，可以应用模板或校验打印副本。',
      '重新演示',
    ],
    assetError: [
      '素材错误',
      '图片未能载入，渲染树报告错误。重试时复用已校验的定义。',
      '重试素材',
    ],
    edited: [
      '正文变更',
      '编辑器暂时显示上一版简历预览，同时用当前模板重新测量改过的项目介绍。',
      '确认连续两帧',
    ],
    unstable: [
      '布局未稳定',
      '连续八次采样仍未取得相同签名。修正布局后可以重新测量。',
      '重新测量',
    ],
  },
  en: {
    subtitle:
      'A and B mark the page break measured in two consecutive frames. When they align, the pagination snapshot is ready.',
    scenarios: ['First load', 'Asset failure', 'Edit text', 'Unstable layout'],
    loading: [
      'Fetch assets',
      'The definition passed validation. An image is still loading, so the paginator waits for the render tree.',
      'Assets ready',
    ],
    measuring: [
      'Sample layout',
      'The assets are ready. Measurement waits for fonts, images and two consecutive frames with matching breaks.',
      'Confirm two frames',
    ],
    ready: [
      'Snapshot ready',
      'This résumé now has a pagination snapshot. The editor can apply the template, and the print check can compare its copy with the snapshot.',
      'Replay',
    ],
    assetError: [
      'Asset error',
      'An image failed and the render tree reported the error. The retry reuses the validated definition.',
      'Retry assets',
    ],
    edited: [
      'Content changed',
      'The previous résumé preview stays on screen while the paginator measures the edited project description with the same template.',
      'Confirm two frames',
    ],
    unstable: [
      'Layout unsettled',
      'No two consecutive samples matched in eight frames. Once the layout is fixed, the paginator can measure it again.',
      'Remeasure',
    ],
  },
}

const copy = computed(() => labels[props.locale])
const lanes = computed(() => diagramCopy[props.locale].lanes)
const step = computed(() => scenarios[scenario.value].frames[frame.value])
const current = computed(() => frames[step.value])

const statuses = computed(() => [
  current.value.resource,
  current.value.paginator,
])

const samples = computed(() => scenarios[scenario.value].frames)
const frameLabel = computed(() => (props.locale === 'zh' ? '事件' : 'Event'))

function x(index: number, count = samples.value.length) {
  return 8 + (index * 284) / (count - 1)
}

function y(index: number, lane: number, sequence = samples.value) {
  const event = frames[sequence[index]]
  const state = lane ? event.paginator : event.resource

  if (state === 'ready') return 12
  if (state === 'error') return 59

  return 37
}

function point(index: number, lane: number) {
  return { left: x(index) / 3 + '%', top: (y(index, lane) / 70) * 100 + '%' }
}

function path(lane: number, sequence: typeof samples.value) {
  let data = 'M8 ' + y(0, lane, sequence)

  for (let i = 1; i < sequence.length; i += 1) {
    data += ' H' + x(i, sequence.length) + ' V' + y(i, lane, sequence)
  }

  return data
}

function choose(index: number) {
  scenario.value = index
  frame.value = 0
}

function advance() {
  frame.value = (frame.value + 1) % scenarios[scenario.value].frames.length
}
</script>

<template>
  <p class="fig-subtitle">{{ copy.subtitle }}</p>
  <div class="figure-controls">
    <button
      v-for="(item, i) in scenarios"
      :key="item.icon"
      type="button"
      :aria-pressed="scenario === i"
      @click="choose(i)">
      <i :class="item.icon" aria-hidden="true" />{{ copy.scenarios[i] }}
    </button>
  </div>
  <div class="press-table runtime-bench">
    <div class="monitor-header">
      <div>
        <span class="press-caps">{{ copy.scenarios[scenario] }}</span>
        <b :key="step">{{ copy[step][0] }}</b>
      </div>
      <svg
        class="runtime-proof"
        :data-step="step"
        viewBox="0 0 146 92"
        aria-hidden="true">
        <rect class="sample-sheet" x="21" y="3" width="103" height="85" />
        <path
          class="sample-type"
          d="M56 18h54m-54 7h36M32 43h77m-77 6h68m-68 6h74" />
        <path
          class="edited-lines"
          :class="{ written: scenario === 2 }"
          pathLength="1"
          d="M32 60h57" />
        <rect class="asset-slot" x="32" y="12" width="18" height="19" />
        <g
          class="runtime-asset"
          :class="{ visible: current.resource === 'ready' }">
          <circle cx="44" cy="17" r="2" />
          <path d="m33 29 6-8 4 4 3-4 3 8Z" />
        </g>
        <path
          class="asset-symbol"
          :class="{ visible: current.resource === 'loading' }"
          d="M41 15v12m-4-4 4 4 4-4" />
        <path
          class="asset-symbol"
          :class="{ visible: current.resource === 'error' }"
          d="m36 16 10 11m0-11L36 27" />
        <g
          class="proof-breaks"
          :class="{ visible: current.resource === 'ready' }">
          <g class="break-a">
            <path d="M15 0h74" />
            <text x="4" y="3">A</text>
          </g>
          <g class="break-b">
            <path d="M69 0h62" />
            <text x="134" y="3">B</text>
          </g>
        </g>
        <path
          class="snapshot-seal"
          :class="{ visible: current.paginator === 'ready' }"
          d="m104 76 4 4 8-10" />
      </svg>
      <span class="frame-count"
        >{{ String(frame + 1).padStart(2, '0')
        }}<small> / {{ String(samples.length).padStart(2, '0') }}</small></span
      >
    </div>
    <div class="trace-sheet press-mat">
      <div v-for="(lane, i) in lanes" :key="lane.name" class="trace-row">
        <div class="trace-label">
          <span>{{ lane.name }}</span>
          <output
            :key="statuses[i]"
            :class="{ error: statuses[i] === 'error' }"
            >{{ statuses[i] }}</output
          >
        </div>
        <div class="trace-chart">
          <svg
            viewBox="0 0 300 70"
            preserveAspectRatio="none"
            role="img"
            :aria-labelledby="id + '-title-' + i"
            :aria-describedby="id + '-desc-' + i">
            <title :id="id + '-title-' + i">{{ lane.name }}</title>
            <desc :id="id + '-desc-' + i">
              {{ lane.entry }} → {{ i ? 'measuring' : 'loading' }}.
              {{ lane.pass }} → ready. {{ lane.reset }} →
              {{ i ? 'measuring' : 'loading' }}. {{ lane.fail }} → error.
              {{ lane.retry }} → {{ i ? 'measuring' : 'loading' }}.
            </desc>
            <path
              v-for="height in [12, 37, 59]"
              :key="height"
              class="trace-guide"
              :d="'M0 ' + height + ' H300'" />
            <g
              v-for="(scene, j) in scenarios"
              :key="j"
              class="trace-scenario"
              :class="{ visible: scenario === j }">
              <path class="trace-future" :d="path(i, scene.frames)" />
              <path
                class="trace-past"
                :d="path(i, scene.frames)"
                :style="{
                  clipPath:
                    'inset(-2px ' + (100 - x(frame) / 3 - 0.4) + '% -2px -2px)',
                }" />
            </g>
            <line
              class="crosshair"
              x1="0"
              x2="0"
              :style="{ transform: `translateX(${x(frame)}px)` }"
              y1="0"
              y2="70" />
          </svg>
          <i
            v-for="(_, k) in samples"
            :key="k"
            aria-hidden="true"
            class="trace-point"
            :class="{ logged: k <= frame }"
            :style="point(k, i)" />
          <i class="read-head" aria-hidden="true" :style="point(frame, i)" />
        </div>
      </div>
      <div class="event-register">
        <span class="press-caps">{{ frameLabel }}</span>
        <div class="event-ticks">
          <button
            v-for="(item, i) in samples"
            :key="item"
            type="button"
            :aria-label="copy[item][0]"
            :aria-current="i === frame ? 'step' : undefined"
            :title="copy[item][0]"
            @click="frame = i">
            {{ String(i + 1).padStart(2, '0') }}
          </button>
        </div>
      </div>
    </div>
    <div class="playhead">
      <span class="press-caps">{{
        locale === 'zh' ? '场景进度' : 'Scenario progress'
      }}</span>
      <FigureRange
        v-model="frame"
        :max="samples.length - 1"
        :label="locale === 'zh' ? '场景进度' : 'Scenario progress'"
        :value-text="copy[step][0]" />
    </div>
  </div>
  <div class="runtime-footer fig-detail">
    <p :key="step" aria-live="polite">{{ copy[step][1] }}</p>
    <button class="fig-action" type="button" @click="advance">
      {{ copy[step][2]
      }}<i
        :class="
          step === 'ready' ? 'i-ph-arrow-counter-clockwise' : 'i-ph-arrow-right'
        "
        aria-hidden="true" />
    </button>
  </div>
</template>
<style scoped>
.runtime-bench {
  background: var(--sheet);
}
.monitor-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.05rem clamp(1rem, 4vw, 2rem);
  border-bottom: 3px double var(--type);
}
.runtime-proof {
  width: clamp(7.5rem, 17vw, 11.5rem);
  height: auto;
  margin-left: auto;
  overflow: visible;
  flex-shrink: 0;
}
.sample-sheet,
.asset-slot {
  fill: #fff;
  stroke: #777;
  stroke-width: 0.8;
}
.asset-slot {
  fill: #eee;
}
.edited-lines {
  fill: none;
  stroke: #333;
  stroke-width: 1.5;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset 0.42s ease;
}
.edited-lines.written {
  stroke-dashoffset: 0;
}
.sample-type {
  fill: none;
  stroke: #777;
  stroke-width: 1.4;
}
.runtime-asset,
.asset-symbol,
.proof-breaks,
.snapshot-seal,
.trace-scenario {
  opacity: 0;
  transition: opacity 0.38s ease;
}
.runtime-proof .visible,
.trace-scenario.visible {
  opacity: 1;
}
.runtime-asset {
  fill: #333;
}
.asset-symbol,
.snapshot-seal {
  stroke: #252525;
  stroke-width: 2;
  fill: none;
}
.proof-breaks path {
  fill: none;
  stroke: #262626;
  stroke-width: 1.6;
}
.proof-breaks text {
  fill: #333;
  font: 12px var(--press-mono);
}
.break-a,
.break-b {
  transition: transform 0.48s ease;
}
.break-a {
  transform: translateY(63px);
}
.break-b {
  transform: translateY(74px);
}
.break-b path {
  stroke-dasharray: 3 2;
}
[data-step='unstable'] .break-a {
  transform: translateY(47px);
}
[data-step='edited'] .break-a {
  transform: translateY(56px);
}
[data-step='ready'] :is(.break-a, .break-b) {
  transform: translateY(66px);
}
.monitor-header div {
  display: grid;
  gap: 0.22rem;
}
.monitor-header b {
  display: block;
  font: 600 clamp(1.4rem, 3.5vw, 2.2rem)/1.2 var(--press-serif);
  animation: fig-reveal 0.22s ease;
}
.monitor-header .press-caps {
  color: var(--key-ink);
}
.frame-count {
  font: normal clamp(1.8rem, 4.2vw, 3rem)/1 var(--press-serif);
}
.frame-count small {
  font: 0.75rem var(--press-mono);
  color: #5e5e5e;
}
.trace-sheet {
  --label: minmax(7.5rem, 30%);
  padding: 0.65rem clamp(1rem, 4vw, 2rem) 0.45rem;
}
.trace-row,
.event-register {
  display: grid;
  grid-template-columns: var(--label) minmax(0, 1fr);
  align-items: center;
  column-gap: 0.8rem;
}
.trace-row {
  border-bottom: 1px solid #cbcbcb3a;
  padding: 0.9rem 0;
}
.trace-row svg {
  width: 100%;
  height: 4.4rem;
  overflow: visible;
}
.trace-row path,
.trace-row line {
  fill: none;
  vector-effect: non-scaling-stroke;
}
.trace-guide {
  stroke: #e7e7e736;
  stroke-dasharray: 2 4;
}
.trace-future {
  stroke: #adadad;
  stroke-width: 1.4;
  stroke-dasharray: 4 3;
}
.trace-past {
  transition: clip-path 0.28s cubic-bezier(0.22, 0.7, 0.25, 1);
  stroke: #f4f4f4;
  stroke-width: 2.25;
}
.crosshair {
  stroke: var(--hairline);
  stroke-dasharray: 3 3;
  transition: transform 0.38s ease;
}
.trace-chart {
  position: relative;
  height: 4.4rem;
}
.trace-point,
.read-head {
  position: absolute;
  translate: -50% -50%;
  width: 7px;
  height: 7px;
  background: var(--plate);
  border: 1.5px solid #d1d1d1;
  border-radius: 50%;
  pointer-events: none;
}
.trace-point {
  transition:
    left 0.38s,
    top 0.38s,
    background 0.24s;
}
.trace-point.logged {
  background: #f4f4f4;
  border-color: var(--plate);
}
.read-head {
  background: transparent;
  border: 2px solid var(--hairline);
  width: 13px;
  height: 13px;
  transition:
    left 0.38s,
    top 0.38s;
}
.trace-label span {
  font-size: 0.74rem;
  color: var(--plate-soft);
}
.trace-label output {
  display: block;
  font: normal clamp(0.98rem, 2.65vw, 1.65rem) var(--press-mono);
  color: #f1f1f1;
  animation: fig-reveal 0.2s ease;
}
.trace-label output.error {
  text-decoration: underline dashed;
  text-underline-offset: 0.18em;
  color: var(--hairline);
}
.event-ticks {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-inline: -0.45rem;
}
.event-ticks button {
  position: relative;
  min-height: 44px;
  min-width: 30px;
  padding: 0;
  font: 0.72rem var(--press-mono);
  color: var(--plate-soft);
  background: transparent;
  border: 0;
}
.event-ticks button[aria-current] {
  color: var(--hairline);
}
.event-ticks button[aria-current]::after {
  content: '';
  position: absolute;
  left: 25%;
  right: 25%;
  bottom: 5px;
  height: 2px;
  background: currentColor;
}
.event-register > span {
  color: var(--plate-soft);
}
.playhead {
  display: grid;
  grid-template-columns: minmax(7.5rem, 30%) minmax(0, 1fr);
  align-items: center;
  gap: 0.8rem;
  padding: 0.1rem clamp(1rem, 4vw, 2rem);
  --rule: #999999;
  --fig-ink: var(--type);
  --paper: var(--sheet);
}
.runtime-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.runtime-footer p {
  margin: 0;
  animation: fig-reveal 0.22s ease;
}
.fig-action {
  flex-shrink: 0;
}
@media (max-width: 500px) {
  .monitor-header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(8.4rem, 46%);
    gap: 0.45rem 0.65rem;
  }
  .runtime-proof {
    grid-area: 1/2/3/3;
    width: 100%;
  }
  .frame-count {
    grid-area: 2/1;
  }
  .monitor-header b {
    font-size: 1.25rem;
  }
  .trace-sheet {
    --label: minmax(6.2rem, 31%);
  }
  .trace-row {
    column-gap: 0.45rem;
    padding: 0.6rem 0;
  }
  .trace-label span {
    font-size: 0.67rem;
  }
  .event-register,
  .playhead {
    column-gap: 0.45rem;
  }
  .playhead {
    grid-template-columns: minmax(6.2rem, 31%) minmax(0, 1fr);
  }
  .runtime-footer {
    align-items: start;
    flex-wrap: wrap;
    gap: 0.55rem;
  }
}
</style>
