<script setup lang="ts">
import FigureRange from '../figure-range.vue'
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const step = ref(0)

const eventIds = [42, 43, 44, 45, 46, 47]

const messages = [
  { from: 'channel', to: 'client', signal: 'invalidate(47)' },
  { from: 'client', to: 'log', signal: 'listEvents(42)' },
  { from: 'log', to: 'client', signal: '43 … 47' },
  { from: 'channel', to: 'client', signal: 'invalidate(47)' },
] as const

const labels = {
  zh: {
    channel: '实时频道',
    client: '审阅端',
    log: '事件日志',
    before: '离线期间',
    steps: ['接收通知', '请求补读', '应用回复', '忽略重复通知'],
    actions: [
      '送达通知 47',
      '读取遗漏事件',
      '应用返回的线程',
      '再次送达 47',
      '重新演示',
    ],
    pending: '5 条事件待补读',
    fetching: '正在补读 5 条事件',
    applied: '5 条事件已应用',
    notice: '通知',
    details: [
      '审阅端上次读到 42。离线期间，日志又记下了 43 到 47。',
      '频道发来了第 47 号变更的通知。回复还在日志里，游标停在 42。',
      '审阅端从 42 往后请求事件，连同受影响的讨论一起取回。',
      '回复出现在侧栏。审阅端已应用这批事件，游标移到 47。',
      '通知里的 47 已经处理过，审阅端忽略这次通知，侧栏里的回复仍只有一条。',
    ],
  },
  en: {
    channel: 'Realtime',
    client: 'Review client',
    log: 'Event log',
    before: 'While offline',
    steps: [
      'Receive notice',
      'Fetch events',
      'Apply replies',
      'Ignore duplicate',
    ],
    actions: [
      'Deliver notice 47',
      'Fetch missed events',
      'Apply returned threads',
      'Deliver 47 again',
      'Replay',
    ],
    pending: '5 events pending',
    fetching: 'Fetching 5 events',
    applied: '5 events applied',
    notice: 'Notice',
    details: [
      'The client last read event 42. While it was offline, the log recorded events 43 through 47.',
      'The channel delivered a notice for 47. The reply is still in the log, so the cursor stays at 42.',
      'The client requests events after 42, along with the discussions they changed.',
      'The reply appears in the sidebar. With the events applied, the client moves its cursor to 47.',
      'The client has already processed 47. The duplicate is ignored and the reply still appears only once.',
    ],
  },
}

const copy = computed(() => labels[props.locale])
const message = computed(() => messages[step.value - 1])
const cursor = computed(() => (step.value >= 3 ? 47 : 42))
</script>

<template>
  <div class="recovery">
    <div class="log-plot">
      <div class="plot-title">
        <i class="i-ph-list-dashes" aria-hidden="true" />
        {{ copy.log }}
      </div>
      <div class="axis" :class="{ applied: cursor === 47 }">
        <div class="cursor-track">
          <div class="cursor">
            <code>lastEventSeq</code><output>{{ cursor }}</output>
          </div>
        </div>
        <Transition name="notice">
          <span v-if="step === 1 || step === 2" class="notice">
            <i class="i-ph-broadcast" aria-hidden="true" />{{ copy.notice }}
          </span>
        </Transition>
        <ol class="events" role="list" :aria-label="copy.log">
          <li
            v-for="(id, i) in eventIds"
            :key="id"
            :aria-current="id === cursor ? 'location' : undefined"
            :style="{ '--stop': i / (eventIds.length - 1) }"
            :class="{ read: id <= cursor, here: id === cursor }">
            <span class="point" aria-hidden="true" />
            <span>{{ id }}</span>
          </li>
        </ol>
        <div class="range">
          <span>{{
            cursor === 47
              ? copy.applied
              : step === 2
                ? copy.fetching
                : copy.pending
          }}</span>
        </div>
      </div>
    </div>

    <ol class="trace" role="list">
      <li v-for="(item, i) in messages" :key="i">
        <button
          type="button"
          :aria-current="step === i + 1 ? 'step' : undefined"
          :class="{ complete: step > i + 1 }"
          @click="step = i + 1">
          <span class="trace-dot" aria-hidden="true" />
          <span
            >{{ copy.steps[i] }}<code>{{ item.signal }}</code></span
          >
        </button>
      </li>
    </ol>
  </div>

  <div class="lab-scrub">
    <span
      >{{ copy.client }} <b>{{ step }} / 4</b></span
    ><FigureRange
      v-model="step"
      :max="4"
      :label="locale === 'zh' ? '事件回放' : 'Event playback'"
      :value-text="step ? copy.steps[step - 1] : copy.before" />
  </div>
  <div class="fig-detail reading">
    <div aria-live="polite" aria-atomic="true">
      <strong class="route">
        <template v-if="message">
          {{ copy[message.from]
          }}<i class="i-ph-arrow-right" aria-hidden="true" />
          <span class="sr-only">→</span>{{ copy[message.to] }}
        </template>
        <template v-else>{{ copy.client }} · {{ copy.before }}</template>
      </strong>
      <div class="explanations">
        <p
          v-for="(detail, i) in copy.details"
          :key="i"
          :aria-hidden="i !== step">
          {{ detail }}
        </p>
      </div>
    </div>
    <button
      class="fig-action"
      type="button"
      :aria-label="copy.actions[step]"
      @click="step = (step + 1) % copy.actions.length">
      <span
        v-for="(label, i) in copy.actions"
        :key="i"
        :aria-hidden="i !== step">
        {{ label }}
        <i
          :class="i === 4 ? 'i-ph-arrow-counter-clockwise' : 'i-ph-arrow-right'"
          aria-hidden="true" />
      </span>
    </button>
  </div>
</template>

<style scoped>
@property --comment-recovery-progress {
  syntax: '<number>';
  inherits: true;
  initial-value: 0;
}
.recovery {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(10rem, 28%);
  align-items: center;
  gap: 1.5rem;
  margin: 1rem 1.5rem;
}
.log-plot {
  --paper: light-dark(#fff, #1a1b1d);
  min-width: 0;
  border: 1px solid var(--rule);
  border-radius: 0.65rem;
  background:
    radial-gradient(
        color-mix(in srgb, var(--rule) 62%, transparent) 0.7px,
        transparent 0.9px
      )
      0 0 / 12px 12px,
    var(--paper);
}
.plot-title {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.8rem 1rem 0;
  color: var(--fig-muted);
  font-size: 0.8rem;
}
.axis {
  --comment-recovery-progress: 0;
  position: relative;
  margin: 0 0.35rem;
  padding: 3.8rem 0 1.05rem;
  font:
    0.84rem/1.3 'DM Mono',
    monospace;
}
.axis.applied {
  --comment-recovery-progress: 1;
}
/* Six equal columns put the first and last dot at 1/12 and 11/12. */
.cursor-track {
  --cursor-stroke: 2px;
  position: absolute;
  top: 4.15rem;
  left: calc((1 + 10 * var(--comment-recovery-progress)) * 100% / 12);
  display: flex;
  align-items: flex-end;
  width: max-content;
  height: 0;
  z-index: 1;
  pointer-events: none;
}
.cursor-track::before,
.cursor-track::after {
  content: '';
  position: absolute;
  left: 0;
}
.cursor-track::before {
  bottom: 0;
  height: 0.9rem;
  border-left: var(--cursor-stroke) solid var(--teal);
  transform: translateX(-50%);
}
.cursor-track::after {
  top: 0;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 50%;
  background: var(--teal);
  box-shadow:
    0 0 0 3px var(--paper),
    0 0 0 4px var(--teal);
  transform: translate(-50%, -50%);
}
.cursor,
.notice {
  display: inline-flex;
  align-items: baseline;
  gap: 0.35rem;
  width: max-content;
  color: var(--teal);
}
.cursor {
  position: relative;
  bottom: 0.9rem;
  /* Align the center of the colored border with the stem at both ends. */
  left: calc(
    (var(--cursor-stroke) - 100%) * var(--comment-recovery-progress) -
      var(--cursor-stroke) / 2
  );
  padding: 0.23rem 0.48rem;
  border-inline: var(--cursor-stroke) solid transparent;
  border-left-color: var(--teal);
  border-radius: 0 0.25rem 0.25rem 0;
  background: color-mix(in srgb, var(--teal) 9%, var(--paper));
  transition: border-color 180ms;
}
.applied .cursor {
  border-color: transparent var(--teal) transparent transparent;
  border-radius: 0.25rem 0 0 0.25rem;
}
.cursor code,
.trace code {
  padding: 0;
  background: none;
  color: inherit;
  font:
    0.77rem/1.4 'DM Mono',
    monospace;
}
.cursor output {
  font-size: 0.95rem;
  font-weight: 600;
}
.notice {
  position: absolute;
  bottom: calc(100% - 3.25rem);
  right: calc(100% / 12);
  color: var(--fig-muted);
  align-items: center;
  font-size: 0.76rem;
  line-height: 1.4;
}
.notice-enter-active,
.notice-leave-active {
  transition:
    opacity 140ms ease-out,
    transform 140ms ease-out;
}
.notice-enter-from,
.notice-leave-to {
  opacity: 0;
  transform: translateY(3px);
}
.notice::after {
  content: '';
  position: absolute;
  top: 100%;
  right: 0;
  height: 0.55rem;
  border-right: 1px dashed currentColor;
}
.events,
.trace {
  margin: 0;
  padding: 0;
  list-style: none;
}
.events {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
}
.events::before,
.events::after {
  content: '';
  position: absolute;
  inset: 0.35rem calc(100% / 12) auto;
  z-index: -1;
  border-top: 1px dashed var(--fig-muted);
}
.events::after {
  transform: scaleX(var(--comment-recovery-progress));
  transform-origin: left;
  border-top: 2px solid var(--teal);
}
.events li {
  /* Blend each dot over the last 4% of track before the marker reaches it. */
  --covered: clamp(
    0%,
    calc(100% + (var(--comment-recovery-progress) - var(--stop)) / 0.04 * 100%),
    100%
  );
  display: grid;
  justify-items: center;
  gap: 0.48rem;
  color: color-mix(in srgb, var(--teal) var(--covered), var(--fig-muted));
}
.point,
.trace-dot {
  box-sizing: border-box;
  width: 0.75rem;
  height: 0.75rem;
  border: 1.5px solid currentColor;
  border-radius: 50%;
  background: var(--paper);
}
.point {
  background: color-mix(in srgb, var(--teal) var(--covered), var(--paper));
}
.events .here {
  font-weight: 600;
}
.range {
  margin: 0.35rem calc(100% / 12) 0 25%;
  text-align: center;
  color: var(--fig-muted);
  font-family: system-ui, sans-serif;
  font-size: 0.75rem;
  line-height: 1.5;
}
.range::before {
  content: '';
  display: block;
  height: 0.3rem;
  margin-bottom: 0.25rem;
  border: 1px solid var(--rule);
  border-top: 0;
}
.applied .range {
  color: var(--teal);
}
.trace {
  position: relative;
}
.trace::before {
  content: '';
  position: absolute;
  inset: 1rem auto 2rem 0.78rem;
  border-left: 1px solid var(--rule);
}
.trace button {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.35rem 0.5rem;
  text-align: start;
  border: 0;
  border-radius: 0.4rem;
  background: transparent;
  color: var(--fig-ink);
  font-size: 0.875rem;
  line-height: 1.4;
  transition:
    color 160ms,
    background-color 160ms;
}
.trace-dot {
  z-index: 1;
  flex: none;
  width: 0.6rem;
  height: 0.6rem;
  margin-top: 0.28rem;
  background: var(--surface);
  color: var(--fig-muted);
  transition:
    color 160ms,
    background-color 160ms,
    box-shadow 160ms;
}
.trace code {
  display: block;
  color: var(--fig-muted);
}
.trace button:hover,
.trace button[aria-current] {
  background: color-mix(in srgb, var(--teal) 7%, transparent);
}
.trace button[aria-current],
.trace button[aria-current] code {
  color: var(--teal);
}
.trace button[aria-current] .trace-dot {
  color: var(--teal);
  background: var(--teal);
  box-shadow:
    0 0 0 2px var(--surface),
    0 0 0 3px var(--teal);
}
.complete .trace-dot {
  color: var(--teal);
  background: var(--teal);
}
.reading,
.route {
  display: flex;
  align-items: center;
}
.reading {
  justify-content: space-between;
  gap: 0.6rem 1rem;
  flex-wrap: wrap;
}
.reading > div {
  flex: 1 1 17rem;
}
.explanations,
.reading .fig-action {
  display: grid;
}
.explanations p,
.reading .fig-action > span {
  grid-area: 1 / 1;
  transition: opacity 150ms ease-out;
}
.reading .fig-action > span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
}
.explanations p[aria-hidden='true'],
.reading .fig-action > span[aria-hidden='true'] {
  visibility: hidden;
  opacity: 0;
}
.route {
  gap: 0.45rem;
}
.route i {
  color: var(--teal);
}
@media (max-width: 620px) {
  .recovery {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.55rem;
    margin-inline: 1rem;
  }
  .trace {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .trace::before {
    display: none;
  }
  .trace button,
  .reading .fig-action {
    min-height: 44px;
  }
}

.recovery {
  margin: 0;
  grid-template-columns: minmax(0, 1.5fr) minmax(11rem, 1fr);
  gap: 0.8rem;
  align-items: stretch;
}
.log-plot {
  display: grid;
  align-content: center;
  --paper: #242424;
  --rule: #666;
  --fig-ink: white;
  --fig-muted: #ccc;
  --teal: #eee;
  --blue: #eee;
  --purple: #ddd;
  color: white;
  border: 0;
  border-radius: 0;
}
.plot-title {
  font-family: var(--mono);
}
.trace {
  align-self: center;
  margin: 0;
  padding: 0.5rem 0.65rem;
}
.trace button[aria-current] {
  background: var(--fig-ink);
  color: var(--paper);
}
.trace button[aria-current] code {
  color: inherit;
}
@media (max-width: 620px) {
  .recovery {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .trace {
    padding: 0.5rem;
  }
  .reading {
    padding-inline: 0.65rem;
  }
}
</style>
