<script setup lang="ts">
import FigureRange from '../figure-range.vue'
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const step = ref(0)
const scrubbing = ref(false)

const eventIds = [42, 43, 44, 45, 46, 47]
const missed = eventIds.slice(1)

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
    reply: '到首屏内容出现',
    author: '作者的回复',
    unseen: '审阅端尚未收到回复',
    playback: '事件回放',
    offline: '离线',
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
    reply: 'When the first-screen content appears.',
    author: 'Author’s reply',
    unseen: 'No reply received yet',
    playback: 'Event playback',
    offline: 'Offline',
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
  <div class="recovery" :data-step="step" :class="{ scrubbing }">
    <div class="log-plot">
      <div class="plot-title">
        <span>{{ copy.log }}</span><samp>eventSeq</samp>
      </div>
      <div class="axis" :class="{ applied: cursor === 47 }">
        <div class="cursor-track">
          <div class="cursor">
            <code>lastEventSeq</code
            ><output class="sr-only">{{ cursor }}</output>
            <span class="cursor-window" aria-hidden="true">
              <span class="cursor-numbers"><b>42</b><b>47</b></span>
            </span>
          </div>
        </div>
        <Transition name="notice">
          <span
            v-if="step === 1 || step === 2 || step === 4"
            :key="step === 4 ? 'repeat' : 'first'"
            class="notice"
            :class="{ duplicate: step === 4 }">
            <i class="i-ph-broadcast" aria-hidden="true" />{{ copy.notice }} 47
          </span>
        </Transition>
        <ol class="events" role="list" :aria-label="copy.log">
          <li
            v-for="(id, i) in eventIds"
            :key="id"
            :aria-current="id === cursor ? 'location' : undefined"
            :style="{ '--stop': i / (eventIds.length - 1) }">
            <span class="point" aria-hidden="true" />
            <span class="event-id">{{ id }}</span>
          </li>
        </ol>
        <div class="range" :class="{ fetching: step === 2 }">
          <span>{{
            cursor === 47
              ? copy.applied
              : step === 2
                ? copy.fetching
                : copy.pending
          }}</span>
        </div>
      </div>
      <div class="receipt">
        <span class="receipt-label">{{ copy.client }}</span>
        <ol
          class="delivered-events"
          role="list"
          :aria-label="
            step >= 3 ? copy.applied : step === 2 ? copy.fetching : undefined
          "
          :aria-hidden="step < 2">
          <li
            v-for="(id, index) in missed"
            :key="id"
            :style="{ '--order': index }">
            <span>{{ id }}</span>
          </li>
        </ol>
      </div>
      <div class="reply-line">
        <span
          ><i class="i-ph-arrow-bend-down-right" aria-hidden="true" />{{
            copy.author
          }}</span
        >
        <q v-if="step >= 3">{{ copy.reply }}</q>
        <em v-else>{{ copy.unseen }}</em>
      </div>
    </div>
    <div
      class="transport"
      :style="{ '--position': step / (copy.details.length - 1) }">
      <div
        class="scrub-track"
        @pointermove="scrubbing = $event.buttons === 1"
        @pointerup="scrubbing = false"
        @pointercancel="scrubbing = false"
        @lostpointercapture="scrubbing = false">
        <span class="scrub-mark" aria-hidden="true" />
        <FigureRange
          full
          v-model="step"
          :max="4"
          :label="copy.playback"
          :value-text="step ? copy.steps[step - 1] : copy.before" />
      </div>
      <div class="stage-choices">
        <button
          type="button"
          class="offline-stage"
          :aria-current="step === 0 ? 'step' : undefined"
          @click="step = 0">
          <span>{{ copy.offline }}</span><code>42</code>
        </button>
        <ol class="trace" role="list">
          <li v-for="(item, i) in messages" :key="i">
            <button
              type="button"
              :aria-current="step === i + 1 ? 'step' : undefined"
              @click="step = i + 1">
              <span>{{ copy.steps[i] }}</span><code>{{ item.signal }}</code>
            </button>
          </li>
        </ol>
      </div>
    </div>
    <div class="reading">
      <div aria-live="polite" aria-atomic="true">
        <strong class="route">
          <template v-if="message"
            >{{ copy[message.from] }}<span aria-hidden="true">→</span
            ><span class="sr-only">→</span>{{ copy[message.to]
            }}<code>{{ message.signal }}</code></template
          >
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
        class="advance"
        type="button"
        :aria-label="copy.actions[step]"
        @click="step = (step + 1) % copy.actions.length">
        {{ copy.actions[step]
        }}<i
          :class="
            step === 4 ? 'i-ph-arrow-counter-clockwise' : 'i-ph-arrow-right'
          "
          aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
@property --comment-recovery-progress {
  syntax: '<number>';
  inherits: true;
  initial-value: 0;
}
.recovery {
  container-type: inline-size;
  color: var(--proof-text);
  background: var(--proof-stock);
  border-block: 1px solid var(--proof-rule);
}
.log-plot {
  padding: clamp(1rem, 4cqw, 2rem) clamp(0.9rem, 4.5cqw, 2.2rem) 0;
}
.plot-title,
.reply-line,
.reply-line > span,
.route,
.notice,
.advance {
  display: flex;
  align-items: center;
}
.plot-title {
  gap: 0.6rem;
  align-items: baseline;
  font: 1.2rem var(--proof-serif);
}
.plot-title samp,
.cursor code,
.notice,
.range,
.reply-line > span,
.trace code,
.offline-stage code,
.route code {
  font: 0.73rem/1.4 var(--mono);
}
.plot-title samp,
.reply-line > span {
  color: var(--proof-muted);
}
.axis {
  --comment-recovery-progress: 0;
  position: relative;
  overflow-x: clip;
  padding-top: 3.25rem;
  margin-top: 0.5rem;
  transition: --comment-recovery-progress 460ms
    cubic-bezier(0.18, 0.75, 0.25, 1);
}
.axis.applied {
  --comment-recovery-progress: 1;
}
.cursor-track {
  position: absolute;
  z-index: 1;
  top: 3.5rem;
  left: calc((1 + 10 * var(--comment-recovery-progress)) * 100% / 12);
  width: max-content;
  display: flex;
  align-items: flex-end;
  height: 0;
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
  height: 0.68rem;
  border-left: 2px solid var(--proof-ink);
  transform: translateX(-50%);
}
.cursor-track::after {
  top: 0;
  width: 0.64rem;
  height: 0.64rem;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  box-shadow:
    0 0 0 3px var(--proof-stock),
    0 0 0 4px var(--proof-ink);
  background: var(--proof-ink);
}
.cursor {
  position: relative;
  bottom: 0.65rem;
  left: calc((2px - 100%) * var(--comment-recovery-progress) - 1px);
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
  padding: 0.25rem 0.5rem;
  border-inline: 2px solid transparent;
  border-left-color: var(--proof-ink);
  background: var(--proof-tint);
  color: var(--proof-ink);
}
.applied .cursor {
  border-color: transparent var(--proof-ink) transparent transparent;
}
.cursor-window {
  height: 1em;
  overflow: hidden;
  font: 600 0.88rem/1 var(--mono);
}
.cursor-numbers {
  display: grid;
  transform: translateY(calc(var(--comment-recovery-progress) * -50%));
}
.cursor-numbers b {
  font: 600 0.88rem/1 var(--mono);
}
.notice {
  position: absolute;
  inset: 1.25rem calc(100% / 12) auto auto;
  gap: 0.3rem;
  color: var(--proof-ink);
}
.notice::after {
  content: '';
  position: absolute;
  right: 0;
  top: 100%;
  height: 0.9rem;
  border-right: 1px dashed currentColor;
}
.notice.duplicate {
  top: -0.35rem;
  color: var(--proof-muted);
  text-decoration: line-through;
}
.duplicate::after {
  display: none;
}
.notice-enter-active,
.notice-leave-active {
  transition:
    opacity 180ms ease-out,
    transform 180ms ease-out;
}
.notice-enter-from,
.notice-leave-to {
  opacity: 0;
  transform: translate(1.1rem, -0.45rem);
}
.events,
.trace {
  margin: 0;
  padding: 0;
  list-style: none;
}
.events {
  position: relative;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  isolation: isolate;
}
.events::before,
.events::after {
  content: '';
  position: absolute;
  inset: 0.25rem calc(100% / 12) auto;
  z-index: -1;
  border-top: 1px dashed var(--proof-muted);
}
.events::after {
  border-top: 2px solid var(--proof-ink);
  transform: scaleX(var(--comment-recovery-progress));
  transform-origin: left;
}
.events li {
  --covered: clamp(
    0%,
    calc(100% + (var(--comment-recovery-progress) - var(--stop)) * 2000%),
    100%
  );
  display: grid;
  justify-items: center;
  row-gap: 0.4rem;
  color: color-mix(
    in srgb,
    var(--proof-text) var(--covered),
    var(--proof-muted)
  );
}
.point {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  border: 1px solid var(--proof-muted);
  background: color-mix(
    in srgb,
    var(--proof-ink) var(--covered),
    var(--proof-stock)
  );
}
.event-id {
  font: clamp(1.85rem, 8.2cqw, 4.3rem)/1.15 var(--proof-serif);
  font-variant-numeric: lining-nums tabular-nums;
  letter-spacing: -0.065em;
}
.event-id {
  --distance: abs(var(--comment-recovery-progress) - var(--stop));
  -webkit-text-stroke: clamp(0px, (1 - var(--distance) * 5) * 1px, 1px)
    currentColor;
}
.range {
  margin: 0.45rem calc(100% / 12) 0.85rem 25%;
  text-align: center;
  color: var(--proof-muted);
}
.range::before {
  content: '';
  display: block;
  height: 0.44rem;
  margin-bottom: 0.35rem;
  border: 1px dashed currentColor;
  border-top: 0;
}
.applied .range,
.fetching.range {
  color: var(--proof-ink);
}
.applied .range::before {
  border-style: solid;
}
.receipt {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 5fr);
  align-items: end;
  min-height: 2.1rem;
  border-bottom: 1px solid var(--proof-rule);
}
.receipt-label {
  align-self: center;
  color: var(--proof-muted);
  font: 0.7rem/1.25 var(--mono);
}
.delivered-events {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
}
.delivered-events li {
  position: relative;
  display: grid;
  place-items: end center;
}
.delivered-events li::after {
  content: '';
  position: absolute;
  inset: auto auto 0;
  width: 2.1em;
  height: 0.28rem;
  border: solid var(--proof-muted);
  border-width: 0 1px 1px;
}
.delivered-events span {
  display: inline-block;
  padding: 0.04rem 0.15rem;
  opacity: 0;
  transform: translateY(-2.1rem);
  color: var(--proof-ink);
  background: var(--proof-stock);
  border-bottom: 1px solid var(--proof-ink);
  font: 0.84rem/1.15 var(--mono);
  transition:
    transform 340ms cubic-bezier(0.2, 0.7, 0.25, 1),
    opacity 160ms ease;
}
.recovery[data-step='2'] .delivered-events span {
  transform: translateY(-1.05rem);
  opacity: 1;
}
.recovery:is([data-step='3'], [data-step='4']) .delivered-events span {
  transform: translateY(-0.18rem);
  opacity: 1;
  transition-delay: calc(var(--order) * 28ms);
}
.recovery.scrubbing :is(.axis, .delivered-events span, .scrub-mark),
.recovery.scrubbing .scrub-track::after {
  transition: none;
}
.reply-line {
  gap: 0.35rem 1.15rem;
  flex-wrap: wrap;
  padding: 0.8rem 0 1rem;
  min-height: 3.4rem;
}
.reply-line > span {
  gap: 0.35rem;
}
.reply-line em {
  color: var(--proof-muted);
  font-size: 0.85rem;
}
.reply-line q {
  color: var(--proof-ink);
  font: italic 1.12rem/1.4 var(--proof-serif);
  animation: reply-arrives 220ms ease-out;
}
@keyframes reply-arrives {
  from {
    opacity: 0.2;
    transform: translateY(0.25rem);
  }
}
.transport {
  padding: 0.1rem 0.4rem 0.65rem;
  background: var(--proof-white);
  border-block: 1px solid var(--proof-rule);
}
.scrub-track {
  position: relative;
  height: 44px;
  margin: 0 10%;
  background: repeating-linear-gradient(
      to right,
      var(--proof-rule) 0 1px,
      transparent 1px 25%
    )
    left center / 100% 8px no-repeat;
}
.scrub-track:has(:focus-visible) .scrub-mark {
  width: 15px;
  height: 15px;
}
.scrub-track::before,
.scrub-track::after {
  content: '';
  position: absolute;
  inset: 50% 0 auto;
  border-top: 1px solid var(--proof-rule);
}
.scrub-track::after {
  border-color: var(--proof-ink);
  transform-origin: left;
  transform: scaleX(var(--position));
  transition: transform 220ms ease-out;
}
.scrub-mark {
  position: absolute;
  z-index: 1;
  pointer-events: none;
  left: calc(var(--position) * 100%);
  top: 50%;
  width: 11px;
  height: 11px;
  border: 2px solid var(--proof-white);
  box-shadow: 0 0 0 1px var(--proof-ink);
  background: var(--proof-ink);
  transform: translate(-50%, -50%) rotate(45deg);
  transition: left 220ms ease-out;
}
.scrub-track :deep(.figure-range) {
  z-index: 1;
}
.stage-choices {
  display: grid;
  grid-template-columns: 1fr 4fr;
}
.trace {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.stage-choices button {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  width: 100%;
  min-height: 44px;
  padding: 0.15rem 0.15rem 0.3rem;
  border: none;
  background: transparent;
  color: var(--proof-muted);
  font-size: 0.82rem;
  line-height: 1.4;
}
.stage-choices button:hover {
  background: var(--proof-tint);
}
.stage-choices button[aria-current] {
  color: var(--proof-ink);
  font-weight: 650;
}
.stage-choices code {
  opacity: 0.9;
}
.reading {
  display: flex;
  gap: 0.75rem 1.2rem;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  padding: 1rem clamp(1rem, 4cqw, 2rem);
  background: var(--proof-white);
}
.reading > div {
  flex: 1 1 18rem;
}
.route {
  flex-wrap: wrap;
  gap: 0.35rem;
  font-size: 0.88rem;
  font-weight: 600;
}
.route code {
  color: var(--proof-ink);
}
.explanations {
  display: grid;
}
.explanations p {
  grid-area: 1/1;
  margin: 0.25rem 0 0;
  font-size: 0.84rem;
  line-height: 1.6;
  transition: opacity 150ms ease-out;
}
.explanations p[aria-hidden='true'] {
  visibility: hidden;
  opacity: 0;
}
.advance {
  min-height: 44px;
  gap: 0.58rem;
  padding: 0.5rem 0.8rem;
  border: 1px solid var(--proof-text);
  background: var(--proof-text);
  color: var(--proof-white);
  font-size: 0.83rem;
}
.advance:hover {
  background: var(--proof-ink);
  border-color: var(--proof-ink);
}
@container (max-width: 35rem) {
  .trace code,
  .offline-stage code {
    display: none;
  }
  .stage-choices button {
    font-size: 0.75rem;
    overflow-wrap: anywhere;
  }
  .transport {
    padding-bottom: 0.25rem;
  }
  .reply-line {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    min-height: 4.5rem;
    padding-bottom: 0.8rem;
  }
}
</style>
