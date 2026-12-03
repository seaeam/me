<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { annotationCopy } from './architecture'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const copy = computed(() => annotationCopy[props.locale])
const stage = ref(0)
const anchored = computed(() => stage.value < 2)
const step = computed(() => copy.value.steps[stage.value])
const sheet = ref<HTMLElement>()
const passage = ref<HTMLElement>()
const insertion = ref<HTMLElement>()
const pin = ref<HTMLElement>()
const leader = ref('')
let observer: ResizeObserver | undefined

function advance() {
  stage.value = (stage.value + 1) % copy.value.steps.length
}

function alignLeader() {
  if (!sheet.value || !passage.value || !pin.value) return

  const box = sheet.value.getBoundingClientRect()
  const word = passage.value.getBoundingClientRect()
  const dot = pin.value.getBoundingClientRect()
  const x = word.left + word.width / 2 - box.left
  const y = word.bottom - box.top + 2
  const targetX = dot.left + dot.width / 2 - box.left
  const targetY = dot.top - box.top
  const bend = (y + targetY) / 2

  leader.value = `M${x} ${y} C${x} ${bend} ${targetX} ${bend} ${targetX} ${targetY}`
}

onMounted(() => {
  alignLeader()
  if (typeof ResizeObserver === 'undefined') return

  observer = new ResizeObserver(alignLeader)
  for (const el of [sheet.value, passage.value, insertion.value, pin.value]) {
    if (el) observer.observe(el)
  }

  void document.fonts?.ready.then(alignLeader)
})

onBeforeUnmount(() => observer?.disconnect())
</script>
<template>
  <div class="annotation-spread" :lang="locale" :data-anchored="anchored">
    <div class="action-bar">
      <span class="field-name"
        ><i class="i-ph-file-text" aria-hidden="true" />{{ copy.field }}</span
      >
      <button type="button" class="story-action" @click="advance">
        {{ step.action }}
        <i
          :class="
            stage === 3 ? 'i-ph-arrow-counter-clockwise' : 'i-ph-arrow-right'
          "
          aria-hidden="true" />
      </button>
    </div>
    <div ref="sheet" class="proof">
      <svg class="leader" aria-hidden="true">
        <path :d="leader" pathLength="1" />
      </svg>
      <p class="original">
        <span aria-label="📱" role="img" class="phone i-ph-device-mobile" />{{
          copy.prefix
        }}<ins
          ref="insertion"
          :class="{ inserted: stage > 0 }"
          :aria-hidden="stage === 0"
          ><span>{{ copy.insert }}</span></ins
        ><span ref="passage" class="passage"
          ><Transition name="replace"
            ><mark v-if="anchored">{{ copy.quote }}</mark
            ><span v-else>{{ copy.replacement }}</span></Transition
          ></span
        >
      </p>
      <aside class="thread" :aria-label="copy.discussion">
        <div class="thread-title">
          <i ref="pin" class="thread-pin" aria-hidden="true" />
          <span>{{ copy.discussion }}</span>
          <cite
            ><i
              :class="anchored ? 'i-ph-link-simple' : 'i-ph-link-simple-break'"
              aria-hidden="true" />“{{ copy.quote }}”</cite
          >
        </div>
        <blockquote>{{ copy.question }}</blockquote>
        <div
          class="answer-space"
          :class="{ open: stage === 3 }"
          :aria-hidden="stage !== 3">
          <div>
            <Transition name="answer">
              <p v-if="stage === 3" class="reply">
                <b>{{ copy.author }}</b> <span>{{ copy.reply }}</span>
              </p>
            </Transition>
          </div>
        </div>
      </aside>
    </div>
    <div
      class="story-result"
      role="status"
      aria-live="polite"
      aria-atomic="true">
      <span :key="stage">{{ step.result }}</span>
    </div>
  </div>
</template>
<style scoped>
.annotation-spread {
  --serif: Georgia, 'Songti SC', 'STSong', 'Noto Serif CJK SC', serif;
  --inset: clamp(1rem, 4%, 2rem);
  --ease: cubic-bezier(0.22, 0.75, 0.18, 1);
  color: var(--fig-ink);
  background: var(--paper);
  border-top: 2px solid currentColor;
  container-type: inline-size;
}
.action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.7rem var(--inset) 0;
}
.field-name,
.thread-title,
.story-action {
  display: inline-flex;
  align-items: center;
}
.field-name {
  gap: 0.38rem;
  font-size: 0.81rem;
  color: var(--fig-muted);
}
.field-name i,
.story-action i {
  flex: none;
  font-size: 1.1em;
}
.story-action {
  min-height: 44px;
  inline-size: 12em;
  flex: none;
  white-space: nowrap;
  gap: 0.65rem;
  justify-content: center;
  border: 0;
  border-radius: 4px;
  padding: 0.4rem 0.85rem;
  background: var(--fig-ink);
  color: var(--paper);
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.3;
  touch-action: manipulation;
  transition:
    background-color 0.16s,
    translate 0.14s;
}
.story-action:active {
  translate: 0 1px;
}
@media (hover: hover) {
  .story-action:hover {
    background: color-mix(in srgb, var(--fig-ink) 84%, var(--paper));
  }
}
.proof {
  position: relative;
  padding: 0.95rem var(--inset) 1.45rem;
}
.original {
  position: relative;
  margin: 0;
  font: 500 clamp(1.45rem, 5.8cqi, 2.8rem)/1.35 var(--serif);
  letter-spacing: -0.045em;
  white-space: pre-wrap;
}
.phone {
  display: inline-block;
  margin-inline-end: 0.36em;
  font-size: 0.54em;
}
.original ins,
.passage {
  display: inline-grid;
  vertical-align: baseline;
}
.original ins {
  grid-template-columns: 0fr;
  text-decoration: none;
  transition: grid-template-columns 420ms var(--ease);
}
.original ins.inserted {
  grid-template-columns: 1fr;
}
.original ins > span {
  min-width: 0;
  overflow: clip;
  white-space: pre;
}
.passage {
  position: relative;
  white-space: nowrap;
}
.passage > * {
  grid-area: 1 / 1;
  justify-self: start;
}
.passage mark {
  color: inherit;
  background: linear-gradient(
    to top,
    var(--fig-ink) 2px,
    var(--surface) 2px,
    var(--surface) 80%,
    transparent 80%
  );
}
.leader {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  fill: none;
  stroke: var(--fig-muted);
  stroke-width: 1.2;
}
.leader path {
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  transition:
    stroke-dashoffset 300ms var(--ease),
    opacity 250ms;
}
[data-anchored='false'] .leader path {
  stroke-dashoffset: -1;
  opacity: 0;
}
.thread {
  position: relative;
  margin: 2rem 0 0 clamp(0.45rem, 8%, 4rem);
  padding: 0.85rem clamp(0.8rem, 3%, 1.4rem) 0.95rem;
  border-inline-start: 2px solid var(--fig-ink);
  background: var(--surface);
}
.thread-title {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.65rem;
  font-size: 0.78rem;
  font-weight: 650;
  line-height: 1.45;
}
.thread-pin {
  position: absolute;
  top: -3px;
  left: -4px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--fig-ink);
  transition: opacity 180ms;
}
[data-anchored='false'] .thread-pin {
  opacity: 0;
}
.thread cite {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  color: var(--fig-muted);
  font-style: normal;
  font-weight: 400;
}
.thread blockquote {
  margin: 0.4rem 0 0;
  padding: 0;
  border: 0;
  color: var(--fig-ink);
  font: 500 clamp(1.02rem, 2.65cqi, 1.32rem)/1.52 var(--serif);
}
.answer-space {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 300ms var(--ease);
}
.answer-space.open {
  grid-template-rows: 1fr;
}
.answer-space > div {
  min-height: 0;
  overflow: hidden;
}
.reply {
  border-inline-start: 1px solid var(--fig-muted);
  margin: 0.75rem 0 0;
  padding: 0.12rem 0 0.12rem 0.75rem;
  font-size: 0.94rem;
}
.reply b {
  margin-inline-end: 0.55rem;
  font-size: 0.76rem;
}
.story-result {
  padding: 0.75rem var(--inset);
  border-block: 1px solid var(--rule);
  color: var(--fig-muted);
  font-size: 0.85rem;
  line-height: 1.5;
}
.story-result span {
  display: block;
  animation: read-result 0.22s ease-out;
}
.replace-enter-active,
.replace-leave-active,
.answer-enter-active,
.answer-leave-active {
  transition:
    translate 240ms var(--ease),
    opacity 200ms;
}
.replace-leave-to {
  opacity: 0;
  translate: 0 -0.12em;
}
.replace-enter-from,
.answer-enter-from,
.answer-leave-to {
  opacity: 0;
  translate: 0 0.18em;
}
@keyframes read-result {
  from {
    opacity: 0.35;
    translate: 0 2px;
  }
}
@container (max-width: 370px) {
  .action-bar {
    padding-inline: 0.75rem;
  }
  .story-action {
    padding-inline: 0.62rem;
  }
  .thread {
    margin-inline-start: 0.5rem;
  }
}
</style>
