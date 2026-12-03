<script setup lang="ts">
import FormattedPhrase from './formatted-phrase.vue'
import MessageRail from './message-rail.vue'
import FigureRange from '../figure-range.vue'
import { computed, onBeforeUnmount, ref } from 'vue'
import { approval, projectNames } from './example'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const delay = 300
const guestBold = ref(false)
const hostBold = ref(false)
const previousHtmlBold = ref(false)
const received = ref(false)
const elapsed = ref(0)
const playing = ref(false)
const jumping = ref(false)
let frame: number

const pending = computed(() => guestBold.value !== hostBold.value)
const written = computed(() => received.value && elapsed.value === delay)

const previewBold = computed(() =>
  written.value ? hostBold.value : previousHtmlBold.value,
)

const labels = {
  zh: {
    guest: '协作者的编辑器',
    host: '发起人的编辑器',
    preview: '发起人的预览',
    bold: '加粗',
    deliver: '送达更新',
    delivered: '已送达',
    waiting: '等待编辑',
    section: '项目经历',
    idle: '尚未计时',
    clock: '发起人停笔后',
    play: '播放计时',
    waitingWrite: '等待写回',
    complete: '已写回',
    pause: '暂停计时',
    reset: '重新演示',
    regular: '常规',
    heavy: '粗体',
    sendHint: '点按或拖动送达',
    initial: '点“换班审批”加粗，再将这次修改送给发起人。',
    pending:
      '本地格式已经改变。送达 Yjs 更新，就能在发起人的编辑器里看到这次修改。',
    received: '更新已送达。拖动时间尺，比较写回前后的预览。',
    boundary: '还差 1 ms。编辑器已应用修改，预览仍在读取上一次写回的 HTML。',
    written: '停笔已满 300 ms。getHTML() 写回表单，预览读到了最新格式。',
  },
  en: {
    guest: 'Guest editor',
    host: 'Host editor',
    preview: 'Host preview',
    bold: 'Bold',
    deliver: 'Deliver update',
    delivered: 'Delivered',
    waiting: 'Awaiting edit',
    section: 'Project experience',
    idle: 'Timer idle',
    clock: 'Since the host stopped typing',
    play: 'Play timer',
    waitingWrite: 'Awaiting write',
    complete: 'Written',
    pause: 'Pause timer',
    reset: 'Replay',
    regular: 'Regular',
    heavy: 'Bold',
    sendHint: 'Tap or drag to deliver',
    initial:
      'Select “shift-swap approval” to make it bold, then send the edit to the host.',
    pending:
      'The formatting changed locally. Deliver the Yjs update to see it in the host editor.',
    received:
      'The update has arrived. Scrub the clock to compare the preview before and after the write.',
    boundary:
      'One millisecond to go. The editor has the edit. The preview still reads the previous HTML.',
    written:
      'After 300 ms of idle time, getHTML() writes to the form and the preview picks up the formatting.',
  },
}

const name = computed(() => projectNames[props.locale])

const copy = computed(() => labels[props.locale])

const proofs = computed(() => [
  {
    title: copy.value.host,
    sheet: 'editor-sheet',
    icon: 'i-ph-textbox',
    source: 'Y.Doc',
    bold: hostBold.value,
  },
  {
    title: copy.value.preview,
    sheet: 'preview-sheet',
    icon: 'i-ph-file-text',
    source: 'projectInfo',
    bold: previewBold.value,
  },
])

const clockStatus = computed(() => {
  if (!received.value) return copy.value.idle

  return written.value ? copy.value.complete : copy.value.waitingWrite
})

const note = computed(() => {
  if (pending.value) return copy.value.pending
  if (written.value) return copy.value.written
  if (received.value && elapsed.value === delay - 1) return copy.value.boundary

  return received.value ? copy.value.received : copy.value.initial
})

function stopClock() {
  if (playing.value) cancelAnimationFrame(frame)

  playing.value = false
}

function deliver() {
  stopClock()
  jumping.value = true
  previousHtmlBold.value = previewBold.value
  hostBold.value = guestBold.value
  elapsed.value = 0
  received.value = true
}

function scrub(value: number, jump = false) {
  stopClock()
  jumping.value = jump
  elapsed.value = value
}

function play() {
  if (playing.value) {
    stopClock()

    return
  }

  jumping.value = false
  if (elapsed.value === delay) elapsed.value = 0

  const start = performance.now() - elapsed.value

  playing.value = true

  function tick(now: number) {
    elapsed.value = Math.min(delay, Math.max(0, Math.floor(now - start)))
    if (elapsed.value === delay) playing.value = false
    else frame = requestAnimationFrame(tick)
  }

  frame = requestAnimationFrame(tick)
}

function reset() {
  stopClock()
  jumping.value = true
  guestBold.value = false
  hostBold.value = false
  previousHtmlBold.value = false
  received.value = false
  elapsed.value = 0
}

onBeforeUnmount(stopClock)
</script>

<template>
  <div class="mirror-lab">
    <div class="source-desk">
      <div class="source-copy">
        <div class="source-label">
          <i class="i-ph-pencil-line" aria-hidden="true" />
          {{ copy.guest }}<span>Tiptap</span>
        </div>
        <button
          type="button"
          class="type-switch"
          :aria-label="copy.bold"
          :aria-pressed="guestBold"
          @click="guestBold = !guestBold">
          <output
            ><FormattedPhrase :text="approval[locale]" :bold="guestBold"
          /></output>
          <span class="type-tool" aria-hidden="true">
            <i :class="guestBold ? 'i-ph-check' : 'i-ph-text-bolder'" />{{
              copy.bold
            }}
          </span>
        </button>
      </div>
      <MessageRail
        class="delivery"
        :action="copy.deliver"
        :label="
          pending ? copy.sendHint : received ? copy.delivered : copy.waiting
        "
        payload="yjs-update"
        :pending="pending"
        :delivered="received && !pending"
        @send="deliver" />
    </div>
    <div class="proof-heading">
      <span>{{ copy.section }}</span>
      <span>{{ name.prefix + name.base + name.suffix }}</span>
    </div>
    <div class="proof-pair" :class="{ written }">
      <div
        v-for="proof in proofs"
        :key="proof.source"
        class="proof-panel"
        :class="proof.sheet"
        role="group"
        :aria-label="proof.title">
        <div class="proof-label">
          <i :class="proof.icon" aria-hidden="true" />{{ proof.title }}
        </div>
        <span
          v-if="proof.sheet === 'preview-sheet'"
          class="write-arrow"
          aria-hidden="true">
          <i class="i-ph-arrow-right" />
        </span>
        <output
          ><FormattedPhrase :text="approval[locale]" :bold="proof.bold"
        /></output>
        <div class="proof-key">
          <span>{{ proof.source }}</span>
          <small :data-bold="proof.bold">{{
            proof.bold ? copy.heavy : copy.regular
          }}</small>
        </div>
      </div>
    </div>
    <div class="source-readout" :class="{ committed: written }">
      <span>getHTML()</span>
      <div
        class="html-sample"
        :data-longest="'<p><strong>' + approval[locale] + '</strong></p>'">
        <code
          >&lt;p&gt;<b v-if="previewBold">&lt;strong&gt;</b>{{ approval[locale]
          }}<b v-if="previewBold">&lt;/strong&gt;</b>&lt;/p&gt;</code
        >
      </div>
    </div>
    <div class="mirror-clock" :data-ready="received">
      <div class="clock-toolbar">
        <span class="clock-name">
          <i class="i-ph-timer" aria-hidden="true" />{{ copy.clock }}
        </span>
        <div v-if="received" class="clock-actions">
          <button
            class="play-clock"
            type="button"
            :aria-label="playing ? copy.pause : copy.play"
            @click="play">
            <i
              :class="playing ? 'i-ph-pause' : 'i-ph-play-fill'"
              aria-hidden="true" />
            {{ playing ? copy.pause : copy.play }}
          </button>
          <span class="boundary-stops">
            <button
              v-for="stop in [299, 300]"
              :key="stop"
              type="button"
              :aria-label="stop + ' ms'"
              :aria-pressed="elapsed === stop"
              @click="scrub(stop, true)">
              {{ stop }} ms
            </button>
          </span>
        </div>
        <span v-else class="clock-idle">{{ copy.idle }}</span>
      </div>
      <div
        class="plot-track"
        :class="{ jumping }"
        :style="{
          '--trace': (elapsed / delay) * 100 + '%',
          '--elapsed': elapsed / delay,
        }">
        <div class="measure-track" aria-hidden="true"><span /></div>
        <span class="read-head" aria-hidden="true" />
        <span class="time-slip" aria-hidden="true"
          >{{ elapsed }}<small> ms</small></span
        >
        <FigureRange
          full
          :model-value="elapsed"
          :max="delay"
          :disabled="!received"
          :label="copy.clock"
          :value-text="elapsed + ' ms · ' + clockStatus"
          @update:model-value="scrub" />
      </div>
      <div class="measure-axis" aria-hidden="true">
        <span>0</span><span>150</span><span>300 ms</span>
      </div>
    </div>
  </div>
  <div class="collab-footer">
    <p aria-live="polite">{{ note }}</p>
    <button
      type="button"
      class="collab-button plain"
      :aria-label="copy.reset"
      :disabled="!received && !guestBold"
      @click="reset">
      <i class="i-ph-arrow-counter-clockwise" aria-hidden="true" />{{
        copy.reset
      }}
    </button>
  </div>
</template>
<style scoped>
.mirror-lab {
  --serif: Georgia, 'Songti SC', STSong, 'Noto Serif CJK SC', serif;
  --gutter: clamp(1rem, 3.5cqi, 1.85rem);
  border-top: 2px solid var(--accent);
}
.source-desk {
  display: grid;
  grid-template-columns: minmax(0, 1.58fr) minmax(0, 1fr);
  column-gap: var(--gutter);
  align-items: center;
  padding: clamp(1.1rem, 3.8cqi, 1.9rem) var(--gutter);
}
.source-copy {
  min-width: 0;
}
.source-label,
.proof-label,
.clock-name {
  display: flex;
  align-items: center;
  gap: 0.42rem;
  font-size: 0.8rem;
  font-weight: 560;
  line-height: 1.4;
}
.source-label span {
  color: var(--muted);
  font: 0.72rem var(--mono);
  margin-inline-start: 0.3rem;
}
.type-switch {
  display: inline-grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.65rem;
  padding: 0;
  min-height: 44px;
  margin-top: 0.42rem;
  background: transparent;
  border: 0;
  color: var(--accent);
  text-align: start;
  max-width: 100%;
}
.type-switch output,
.proof-panel output {
  font-family: var(--serif);
  font-weight: 400;
  font-size: clamp(1.85rem, 5.7cqi, 2.95rem);
  line-height: 1.28;
  letter-spacing: -0.045em;
}
.type-switch :deep(.phrase-ink)::before,
.type-switch :deep(.phrase-ink)::after {
  text-decoration: underline;
  text-underline-offset: 0.14em;
  text-decoration-thickness: 1px;
}
.type-tool {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  font-size: 0.74rem;
  line-height: 1.2;
  letter-spacing: 0;
  font-weight: 600;
  white-space: nowrap;
  padding: 0.38rem 0.5rem;
  color: var(--paper);
  background: var(--accent);
  border-radius: 0.24rem;
}
.type-tool i {
  font-size: 0.94rem;
}
.type-switch:is([aria-pressed='true'], :focus-visible)
  :deep(.phrase-ink)::before,
.type-switch:is([aria-pressed='true'], :focus-visible)
  :deep(.phrase-ink)::after {
  text-decoration-thickness: 2px;
}
.type-switch[aria-pressed='true'] .type-tool {
  background: var(--sheet);
  color: var(--accent);
}
.delivery {
  --console: var(--paper);
  --signal: var(--accent);
  --wire-muted: var(--muted);
  align-self: end;
}
.delivery :deep(.rail-meta) {
  font-size: 0.76rem;
}
.delivery :deep(.message-packet) {
  border-radius: 100%;
  width: 24px;
  height: 24px;
}
.delivery:focus-visible :deep(.message-packet i) {
  transform: scale(1.2);
}
.write-arrow {
  z-index: 1;
  position: absolute;
  inset: 50% auto auto 0;
  display: grid;
  place-items: center;
  width: 1.55rem;
  height: 1.55rem;
  border-radius: 50%;
  box-shadow: 0 0 0 2px var(--stock);
  background: #242424;
  color: white;
  opacity: 0;
  transform: translate(-95%, -50%);
  transition:
    transform 0.32s ease-out,
    opacity 0.24s ease;
}
.written .write-arrow {
  opacity: 1;
  transform: translate(-50%, -50%);
}
.proof-heading {
  display: flex;
  align-items: baseline;
  gap: 0.55rem;
  border-top: 1px solid var(--seam);
  padding: 0.65rem var(--gutter);
  color: var(--muted);
  font-size: 0.75rem;
}
.proof-heading span + span {
  color: var(--accent);
  font-weight: 580;
}
.proof-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.proof-panel {
  position: relative;
  display: grid;
  grid-template-rows: auto 1fr auto;
  align-items: start;
  padding: 1rem var(--gutter) 0.8rem;
  color: var(--ink);
  background: var(--stock);
}
.editor-sheet {
  --stock: #242424;
  --ink: #fafafa;
  --fine: #575757;
  --caption: #c5c5c5;
}
.preview-sheet {
  --stock: light-dark(#eeeeee, #dedede);
  --ink: #202020;
  --fine: #bcbcbc;
  --caption: #515151;
}
.proof-label {
  color: var(--caption);
}
.proof-panel output {
  display: block;
  align-self: center;
  padding-block: 0.9rem 1.15rem;
  font-size: clamp(1.3rem, 4.7cqi, 2.25rem);
}
.proof-key {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.4rem;
  border-top: 1px solid var(--fine);
  padding-top: 0.55rem;
  color: var(--caption);
  font: 0.7rem/1.4 var(--mono);
}
.proof-key small {
  display: flex;
  align-items: center;
  gap: 0.28rem;
  font: inherit;
}
.proof-key small::before {
  content: '';
  display: block;
  width: 0.8rem;
  height: 1px;
  background: currentColor;
  transition: transform 0.17s;
}
.proof-key [data-bold='true'] {
  color: var(--ink);
}
.proof-key [data-bold='true']::before {
  transform: scaleY(3);
}
.source-readout {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  padding: 0.68rem var(--gutter);
  border-bottom: 1px solid var(--seam);
  background: var(--sheet);
  color: var(--muted);
  font: 0.74rem/1.55 var(--mono);
}
.source-readout > span {
  flex: none;
}
.html-sample {
  min-width: 0;
  display: grid;
}
.html-sample::before,
.html-sample code {
  grid-area: 1 / 1;
  overflow-wrap: anywhere;
}
/* Reserve the wrapped markup so writing cannot move a slider under a finger. */
.html-sample::before {
  content: attr(data-longest);
  visibility: hidden;
  font-weight: 700;
}
.source-readout code {
  font: inherit;
  color: var(--accent);
  overflow-wrap: anywhere;
}
.source-readout code b {
  font-weight: 700;
}
.source-readout.committed code b {
  animation: write-in 0.22s ease-out;
}
@keyframes write-in {
  from {
    opacity: 0.35;
  }
}
.mirror-clock {
  padding: 0.45rem var(--gutter) 0.8rem;
}
.clock-toolbar,
.clock-actions,
.boundary-stops {
  display: flex;
  align-items: center;
}
.clock-toolbar {
  min-height: 44px;
  gap: 0.3rem 0.8rem;
  justify-content: space-between;
}
.clock-name {
  font-size: 0.77rem;
  min-height: 44px;
}
.clock-idle {
  color: var(--muted);
  font-size: 0.72rem;
}
.clock-actions {
  gap: 0.75rem;
  flex-wrap: wrap;
}
.clock-actions button {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 44px;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--accent);
  font-size: 0.74rem;
}
.clock-actions button[aria-pressed='true'] {
  text-decoration: underline;
  text-underline-offset: 0.3em;
}
.boundary-stops {
  gap: 0.7rem;
}
.boundary-stops button {
  font-family: var(--mono);
}
.plot-track {
  position: relative;
  height: 44px;
  isolation: isolate;
}
.measure-track {
  position: absolute;
  inset: auto 0 3px;
  height: 0.6rem;
  border-bottom: 1px solid var(--seam);
  background: repeating-linear-gradient(
      to right,
      var(--seam) 0 1px,
      transparent 1px 3.3333%
    )
    left bottom/100% 5px no-repeat;
  border-inline: 1px solid var(--muted);
}
.measure-track span {
  display: block;
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 100%;
  height: 2px;
  background: var(--accent);
  transform-origin: left;
  transform: scaleX(var(--elapsed));
}
.jumping .measure-track span {
  transition: transform 0.3s cubic-bezier(0.22, 0.72, 0.2, 1);
}
.jumping .time-slip,
.jumping .read-head {
  transition:
    left 0.3s cubic-bezier(0.22, 0.72, 0.2, 1),
    transform 0.3s cubic-bezier(0.22, 0.72, 0.2, 1);
}
.read-head {
  position: absolute;
  left: var(--trace);
  bottom: 3px;
  width: 1px;
  height: 0.9rem;
  background: var(--accent);
  pointer-events: none;
}
.time-slip {
  position: absolute;
  left: var(--trace);
  bottom: 1.04rem;
  transform: translateX(calc(-1 * var(--trace)));
  font: 600 0.78rem/1.2 var(--mono);
  font-variant-numeric: tabular-nums;
  padding: 0.17rem 0.34rem;
  white-space: nowrap;
  background: var(--accent);
  color: var(--paper);
}
.time-slip small {
  font-size: 0.65rem;
}
.plot-track:has(:focus-visible) .time-slip {
  text-decoration: underline;
  text-underline-offset: 0.15rem;
}
.plot-track :deep(.figure-range) {
  z-index: 1;
}
.mirror-clock[data-ready='false'] .time-slip {
  color: var(--muted);
  background: var(--sheet);
}
.measure-axis {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  font: 0.65rem/1.5 var(--mono);
  color: var(--muted);
}
.measure-axis span:last-child {
  text-align: end;
}
@container collaboration (max-width:520px) {
  .source-desk {
    grid-template-columns: 1fr;
    padding-block: 0.9rem 0.6rem;
    row-gap: 0.6rem;
  }
  .type-switch {
    margin-top: 0.1rem;
  }
  .source-desk .delivery {
    padding-block: 0;
    min-height: 44px;
  }
  .proof-panel {
    padding: 0.85rem 0.85rem 0.65rem;
  }
  .proof-label {
    font-size: 0.74rem;
    gap: 0.24rem;
  }
  .proof-panel output {
    font-size: clamp(1.1rem, 5.8cqi, 1.7rem);
    padding-block: 0.8rem;
  }
  .proof-key {
    font-size: 0.65rem;
    gap: 0.2rem;
  }
  .proof-key small::before {
    width: 0.5rem;
  }
  .clock-toolbar {
    flex-wrap: wrap;
    column-gap: 0.5rem;
  }
  .clock-actions {
    gap: 0.65rem;
  }
  .clock-actions button {
    font-size: 0.71rem;
  }
}
@container collaboration (max-width: 340px) {
  .proof-key {
    display: grid;
    gap: 0.15rem;
  }
  .proof-key > * {
    white-space: nowrap;
  }
  .type-switch {
    column-gap: 0.4rem;
  }
}
</style>
