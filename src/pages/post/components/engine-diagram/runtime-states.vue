<script setup lang="ts">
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
    subtitle: '同一次换版，两份独立的就绪状态。',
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
    subtitle: 'One template switch, two independent readiness checks.',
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
  <div class="state-stage">
    <template v-for="(lane, i) in lanes" :key="i">
      <div v-if="i === 1" class="event tone-teal">
        <div :key="step" class="event-glyph">
          <i :class="current.icon" aria-hidden="true" /><strong>{{
            copy[step][0]
          }}</strong>
        </div>
      </div>
      <section
        class="lane"
        :class="
          statuses[i] === 'error' ? 'tone-red' : i ? 'tone-purple' : 'tone-blue'
        ">
        <span class="lane-label"
          ><i :class="i ? 'i-ph-ruler' : 'i-ph-stack'" aria-hidden="true" />{{
            lane.name
          }}</span
        >
        <output :key="statuses[i]">{{ statuses[i] }}</output>
        <svg
          viewBox="0 0 180 60"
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
          <g
            v-for="(target, j) in ['ready', 'error']"
            :key="target"
            :class="{ trace: statuses[i] === target }">
            <path
              :d="
                j
                  ? 'M16 30 H42 Q50 30 58 38 L65 45 Q69 49 77 49 H102'
                  : 'M16 30 H42 Q50 30 58 22 L65 15 Q69 11 77 11 H102'
              " />
            <circle cx="104" :cy="j ? 49 : 11" r="3.5" />
            <text x="115" :y="j ? 53 : 15">{{ target }}</text>
          </g>
          <circle class="origin" cx="16" cy="30" r="4" />
        </svg>
      </section>
    </template>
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
.state-stage {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(8rem, 0.7fr) minmax(0, 1fr);
  gap: 1.6rem;
  align-items: center;
  padding: 1.45rem 1.5rem;
}
.lane {
  min-width: 0;
  border: 1px solid var(--stroke);
  border-radius: 0.6rem;
  padding: 1rem;
  background: var(--wash);
  color: var(--tone);
  transition:
    background 0.22s,
    color 0.22s,
    border-color 0.22s;
}
.lane-label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.88rem;
}
.lane output {
  display: block;
  font:
    500 1.28rem/1.5 'DM Mono',
    monospace;
  animation: fig-reveal 0.24s ease;
  margin: 0.6rem 0;
}
.lane svg {
  display: block;
  width: min(100%, 12rem);
  overflow: visible;
}
.lane svg g {
  color: var(--fig-muted);
  opacity: 0.55;
  transition: opacity 0.24s;
}
.lane svg .trace {
  color: var(--tone);
  opacity: 1;
}
.lane path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
}
.lane .trace path {
  stroke-dasharray: 110;
  animation: trace-line 0.42s ease-out;
}
@keyframes trace-line {
  from {
    stroke-dashoffset: 110;
  }
  to {
    stroke-dashoffset: 0;
  }
}
.lane circle,
.lane text {
  fill: currentColor;
}
.lane text {
  font:
    13px 'DM Mono',
    monospace;
}
.event {
  position: relative;
  display: grid;
  place-items: center;
  justify-self: center;
  width: min(100%, 8.25rem);
  aspect-ratio: 1;
  border: 1px dashed var(--stroke);
  border-radius: 50%;
  background: var(--wash);
  color: var(--tone);
}
.event::before,
.event::after {
  content: '→';
  position: absolute;
  color: var(--fig-muted);
  font-size: 1.15rem;
}
.event::before {
  right: calc(100% + 0.3rem);
}
.event::after {
  left: calc(100% + 0.3rem);
}
.event-glyph {
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 0.55rem;
  padding: 0.3rem;
  animation: fig-reveal 0.25s ease;
}
.event-glyph i {
  font-size: 1.55rem;
}
.event-glyph strong {
  font-size: 0.82rem;
  font-weight: 550;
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
@media (max-width: 620px) {
  .state-stage {
    grid-template-columns: 1fr 1fr;
    gap: 0.7rem;
    padding: 1rem;
  }
  .event {
    grid-column: 1/-1;
    grid-row: 1;
    width: auto;
    aspect-ratio: auto;
    border-radius: 2rem;
  }
  .event::before,
  .event::after {
    display: none;
  }
  .event-glyph {
    display: flex;
    gap: 0.4rem;
    align-items: center;
    padding: 0.28rem 0.7rem;
  }
  .event-glyph i {
    font-size: 1rem;
  }
  .lane {
    padding: 0.65rem;
  }
  .runtime-footer {
    flex-wrap: wrap;
    gap: 0.55rem;
  }
}
</style>
