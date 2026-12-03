<script setup lang="ts">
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
    field: '表单字段',
    clock: '发起人停笔后',
    play: '播放计时',
    pause: '暂停计时',
    reset: '重新演示',
    initial: '在协作者的编辑器里，给“换班审批”加粗。',
    pending:
      '本地格式已经改变。送达 Yjs 更新，就能在发起人的编辑器里看到这次修改。',
    received: '更新已送达。拖动时间轴，可以查看写回前后的预览。',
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
    field: 'Form field',
    clock: 'Since the host stopped typing',
    play: 'Play timer',
    pause: 'Pause timer',
    reset: 'Replay',
    initial: 'Apply bold to “shift-swap approval” in the guest editor.',
    pending:
      'The formatting changed locally. Deliver the Yjs update to see it in the host editor.',
    received:
      'The update has arrived. Scrub the clock to compare the preview before and after the write.',
    written:
      'After 300 ms of idle time, getHTML() writes to the form and the preview picks up the formatting.',
  },
}

const name = computed(() => projectNames[props.locale])

const copy = computed(() => labels[props.locale])

const note = computed(() => {
  if (pending.value) return copy.value.pending
  if (written.value) return copy.value.written

  return received.value ? copy.value.received : copy.value.initial
})

function stopClock() {
  if (playing.value) cancelAnimationFrame(frame)

  playing.value = false
}

function deliver() {
  stopClock()
  previousHtmlBold.value = previewBold.value
  hostBold.value = guestBold.value
  elapsed.value = 0
  received.value = true
}

function scrub(value: number) {
  stopClock()
  elapsed.value = value
}

function play() {
  if (playing.value) {
    stopClock()

    return
  }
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
    <div class="workspace">
      <div class="editors">
        <div class="editor" :aria-current="pending ? 'step' : undefined">
          <div class="actor">
            <i class="i-ph-pencil-line" aria-hidden="true" />{{ copy.guest }}
          </div>
          <div class="editor-body">
            <output
              ><strong v-if="guestBold">{{ approval[locale] }}</strong
              ><span v-else>{{ approval[locale] }}</span></output
            >
            <button
              type="button"
              class="bold-tool"
              :aria-label="copy.bold"
              :aria-pressed="guestBold"
              @click="guestBold = !guestBold">
              <i class="i-ph-text-bolder" aria-hidden="true" />{{ copy.bold }}
            </button>
          </div>
        </div>
        <div class="channel" :class="{ pending }">
          <span
            v-if="received"
            :key="String(hostBold)"
            class="packet"
            aria-hidden="true" />
          <i class="i-ph-arrow-down" aria-hidden="true" /><samp
            >yjs-update</samp
          >
          <button
            type="button"
            :aria-label="copy.deliver"
            :disabled="!pending"
            @click="deliver">
            {{
              pending ? copy.deliver : received ? copy.delivered : copy.waiting
            }}
            <i
              :class="
                pending
                  ? 'i-ph-paper-plane-tilt'
                  : received
                    ? 'i-ph-check'
                    : 'i-ph-clock'
              "
              aria-hidden="true" />
          </button>
        </div>
        <div
          class="editor"
          :aria-current="received && !pending && !written ? 'step' : undefined">
          <div class="actor">
            <i class="i-ph-pencil-line" aria-hidden="true" />{{ copy.host }}
          </div>
          <div class="editor-body">
            <output
              ><strong v-if="hostBold">{{ approval[locale] }}</strong
              ><span v-else>{{ approval[locale] }}</span></output
            >
          </div>
        </div>
      </div>
      <div
        class="preview"
        :aria-current="written && !pending ? 'step' : undefined">
        <div class="actor">
          <i class="i-ph-file-text" aria-hidden="true" />{{ copy.preview }}
        </div>
        <div class="paper">
          <span>{{ copy.section }}</span>
          <b>{{ name.prefix + name.base + name.suffix }}</b>
          <output
            ><strong v-if="previewBold">{{ approval[locale] }}</strong
            ><span v-else>{{ approval[locale] }}</span></output
          >
        </div>
        <div class="source">
          <div class="field" :aria-label="copy.field">
            <samp>getHTML()</samp
            ><i class="i-ph-arrow-right" aria-hidden="true" /><samp
              >projectInfo</samp
            >
          </div>
          <code
            >&lt;p&gt;<span v-if="previewBold">&lt;strong&gt;</span
            >{{ approval[locale]
            }}<span v-if="previewBold">&lt;/strong&gt;</span>&lt;/p&gt;</code
          >
        </div>
      </div>
    </div>
    <div class="clock" :class="{ ready: received }">
      <div class="clock-heading">
        <span><i class="i-ph-timer" aria-hidden="true" />{{ copy.clock }}</span>
        <samp>{{ elapsed }} ms</samp>
      </div>
      <div class="transport">
        <button
          type="button"
          class="play"
          :aria-label="playing ? copy.pause : copy.play"
          :title="playing ? copy.pause : copy.play"
          :disabled="!received"
          @click="play">
          <i :class="playing ? 'i-ph-pause' : 'i-ph-play'" aria-hidden="true" />
        </button>
        <div class="scrubber">
          <FigureRange
            :model-value="elapsed"
            :max="delay"
            :disabled="!received"
            :label="copy.clock"
            :value-text="elapsed + ' ms'"
            @update:model-value="scrub" />
          <div class="ticks" aria-hidden="true">
            <span>0</span><span>150</span><span>300 ms</span>
          </div>
        </div>
      </div>
      <div class="clock-stops">
        <button
          v-for="stop in [299, 300]"
          :key="stop"
          type="button"
          :disabled="!received"
          :aria-label="stop + ' ms'"
          :aria-pressed="elapsed === stop"
          @click="scrub(stop)">
          {{ stop }} ms
        </button>
      </div>
    </div>
  </div>
  <div class="collab-footer mirror-footer">
    <p aria-live="polite">{{ note }}</p>
    <button
      type="button"
      class="collab-reset"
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
  padding: 1rem 1.5rem;
}
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: stretch;
}
.editors {
  --pen: var(--post-berry);
  display: grid;
  grid-template-rows: 1fr auto 1fr;
  align-content: start;
}
.editor {
  border-inline-start: 2px solid var(--rule);
  padding: 0.45rem 0.75rem;
  transition: border-color 0.22s;
}
.editor[aria-current],
.preview[aria-current] {
  border-color: var(--pen);
}
.actor,
.clock-heading,
.clock-heading > span,
.field,
.editor-body,
.channel,
.channel button,
.bold-tool,
.transport {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}
.actor,
.field,
.clock-heading {
  font-size: 0.78rem;
  color: var(--fig-muted);
}
.actor i,
.clock-heading i {
  color: var(--pen);
}
.editor-body,
.clock-heading {
  justify-content: space-between;
}
.editor-body {
  margin-top: 0.42rem;
  min-height: 2rem;
}
.mirror-lab output {
  font-family: inherit;
  font-size: 1.1rem;
  line-height: 1.5;
  font-weight: 400;
  color: var(--fig-ink);
}
.mirror-lab output strong {
  font-weight: 700;
  color: var(--pen);
  animation: fig-reveal 0.18s ease-out;
}
.bold-tool,
.channel button,
.play {
  border: 1px solid var(--rule);
  border-radius: 0.4rem;
  background: var(--paper);
  color: var(--fig-ink);
  font-size: 0.79rem;
  transition:
    background 0.16s,
    color 0.16s,
    border-color 0.16s;
}
.bold-tool {
  padding: 0.34rem 0.55rem;
}
.bold-tool i {
  font-size: 1rem;
}
.bold-tool:hover,
.bold-tool[aria-pressed='true'],
.channel.pending button,
.play:not(:disabled):hover {
  border-color: color-mix(in srgb, var(--pen) 45%, var(--rule));
  color: var(--pen);
  background: color-mix(in srgb, var(--pen) 7%, var(--paper));
}
.channel {
  position: relative;
  margin: 0.22rem 0.7rem 0.22rem 0.05rem;
  min-height: 2.35rem;
  color: var(--fig-muted);
}
.channel > i {
  flex: none;
  color: var(--pen);
  transition: transform 0.22s;
}
.packet {
  position: absolute;
  top: 0;
  left: -1px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--pen);
  opacity: 0;
  animation: mirror-delivery 260ms ease-out;
}
@keyframes mirror-delivery {
  0% {
    top: 0;
    opacity: 0;
  }
  20% {
    opacity: 1;
  }
  100% {
    top: 100%;
    opacity: 0;
  }
}
.editor:first-child output {
  padding-inline: 0.18rem;
  border-block-end: 1px solid color-mix(in srgb, var(--pen) 65%, transparent);
  background: color-mix(in srgb, var(--pen) 10%, transparent);
}
.channel.pending > i {
  transform: translateY(2px);
}
.channel samp,
.field samp,
.clock samp,
.ticks,
.source code {
  font:
    0.75rem/1.4 'DM Mono',
    monospace;
}
.channel button {
  margin-inline-start: auto;
  padding: 0.25rem 0.5rem;
}
.preview {
  --pen: var(--post-lilac);
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding: 0.8rem 1rem;
  border: 1px solid var(--rule);
  border-radius: 0.55rem;
  background: linear-gradient(to bottom, var(--surface), var(--paper) 65%);
}
.paper {
  border-inline-start: 2px solid var(--pen);
  padding-left: 0.7rem;
  margin-block: 0.1rem 0.4rem;
}
.paper > span {
  font-size: 0.75rem;
  color: var(--fig-muted);
}
.paper b {
  display: block;
  margin-top: 0.22rem;
  color: var(--fig-ink);
  font-size: 0.93rem;
  font-weight: 550;
}
.paper output {
  display: block;
  margin-top: 0.22rem;
}
.source {
  margin-top: auto;
  border-top: 1px dashed var(--rule);
  padding-top: 0.55rem;
}
.field {
  flex-wrap: wrap;
  gap: 0.4rem;
}
.field samp {
  color: var(--fig-ink);
}
.source code {
  display: block;
  padding: 0.25rem 0 0;
  overflow-wrap: anywhere;
  background: none;
  color: var(--fig-muted);
}
.source code span {
  color: var(--pen);
}
.clock {
  margin-top: 1rem;
  padding: 0.75rem 0.9rem 0.6rem;
  border-radius: 0.5rem;
  background: color-mix(in srgb, var(--fig-muted) 5%, var(--paper));
}
.clock.ready .clock-heading samp {
  color: var(--pen);
}
.clock-heading samp {
  font-variant-numeric: tabular-nums;
}
.transport {
  align-items: start;
  gap: 0.75rem;
  margin-top: 0.5rem;
}
.play {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  flex: none;
}
.scrubber {
  flex: 1;
  min-width: 0;
}
.ticks {
  position: relative;
  display: flex;
  justify-content: space-between;
  color: var(--fig-muted);
  font-size: 0.65rem;
}
.ticks span:nth-child(2) {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
}
.mirror-footer {
  align-items: start;
}
.mirror-footer p {
  min-height: 2lh;
}
@media (max-width: 600px) {
  .mirror-lab {
    padding-inline: 1rem;
  }
  .workspace {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.7rem;
  }
  .preview {
    gap: 0.35rem;
  }
  .paper {
    margin-bottom: 0.15rem;
  }
  .bold-tool,
  .channel button,
  .play,
  .mirror-footer button {
    min-height: 44px;
  }
  .scrubber input {
    height: 44px;
  }
  .play {
    min-width: 44px;
  }
}

.clock {
  --paper: #222;
  --rule: #777;
  --fig-ink: white;
  --fig-muted: #ccc;
  --pen: white;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.35rem 1rem;
  align-items: center;
  border-radius: 0;
  background: #222;
  color: white;
}
.clock-heading {
  grid-column: 1/-1;
  border-bottom: 1px solid #555;
  padding-bottom: 0.4rem;
}
.clock-heading samp {
  font: 500 clamp(1.35rem, 3.3vw, 2rem)/1.15 var(--mono);
}
.transport {
  margin: 0;
  align-items: center;
}
.clock-stops {
  display: flex;
  gap: 0.3rem;
}
.clock-stops button {
  padding: 0.45rem;
  color: white;
  border: 1px solid #777;
  font: 0.76rem var(--mono);
}
.clock-stops button[aria-pressed='true'] {
  background: white;
  color: #111;
}
.preview {
  border-radius: 0;
  background: var(--paper);
  box-shadow:
    3px 3px var(--surface),
    4px 4px var(--rule);
}
.editors {
  background: var(--surface);
  padding: 0.65rem;
}
@media (max-width: 500px) {
  .clock {
    grid-template-columns: 1fr;
  }
  .clock-stops {
    justify-self: end;
  }
  .mirror-lab {
    padding: 0.6rem;
  }
  .transport {
    gap: 0.55rem;
  }
}
</style>
