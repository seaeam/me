<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DraftPicker from './draft-picker.vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()

const manual = ref<number | null>(null)
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

const labels = {
  zh: {
    quote: '首屏耗时',
    prefix: '📱 监测',
    secondLine: '仅计冷启动',
    question: '计时到首屏内容出现，还是到页面可交互？',
    lines: [
      '📱 监测首屏耗时',
      '📱 监测结算页首屏耗时',
      '首页首屏耗时；📱 监测首屏耗时',
      '首页首屏耗时；结算页首屏耗时',
      '📱 监测接口耗时',
    ],
    options: [
      '原文',
      '补上结算页',
      '两处引文，上下文匹配',
      '两处引文，上下文不同',
      '删去引文',
    ],
    drafts: '改稿样例',
    previous: '上一稿',
    next: '下一稿',
    custom: '自行改稿',
    edit: '改写项目介绍',
    ruler: '字素位置',
    field: '项目介绍',
    compare: '对照原文',
    oldRange: '旧区间',
    nowReads: '本稿读到',
    space: '空格',
    review: '审阅意见',
    linked: '已关联',
    detached: '待关联',
    link: ['关联第一处', '关联第二处'],
    other: '关联第 {n} 处',
    original: '旧区间里的四个字仍是“首屏耗时”。',
    unique: '原坐标已改变，在这个字段里只找到一处“首屏耗时”。',
    context: '有多处相同引文，只有这一处保留了原来的前后文。',
    ambiguous:
      '有几处“首屏耗时”都可能是原句。点选尺上的一处，把这条意见挂回去。',
    missing: '项目介绍里找不到“首屏耗时”了，审阅意见仍然保留。',
    relinked: '这条意见已挂到所选的“首屏耗时”。',
  },
  en: {
    quote: 'load time',
    prefix: '📱 Log ',
    secondLine: 'Cold starts only',
    question:
      'Does the timer stop when the first-screen content appears, or when the page becomes interactive?',
    lines: [
      '📱 Log load time',
      '📱 Log checkout load time',
      'Home load time; 📱 Log load time',
      'Home load time; checkout load time',
      '📱 Log API latency',
    ],
    options: [
      'Original',
      'Specify checkout',
      'Two quotes, context matches',
      'Two quotes, no match',
      'Remove quote',
    ],
    drafts: 'Sample draft',
    previous: 'Previous draft',
    next: 'Next draft',
    custom: 'Custom draft',
    edit: 'Edit project description',
    ruler: 'Grapheme offsets',
    field: 'Project description',
    compare: 'Compare original',
    oldRange: 'Original range',
    nowReads: 'Now reads',
    space: 'Space',
    review: 'Review comment',
    linked: 'Linked',
    detached: 'Unlinked',
    link: ['Link to first', 'Link to second'],
    other: 'Link to occurrence {n}',
    original: 'The original range still reads “load time”.',
    unique:
      'The offsets changed. Only one occurrence of “load time” remains in this field.',
    context:
      'The quote occurs more than once. Only this occurrence keeps the original context.',
    ambiguous:
      'More than one passage could match. Select an occurrence on the ruler to relink the comment.',
    missing:
      'The description no longer contains “load time”. The comment stays in the discussion.',
    relinked:
      'The comment now points to the selected occurrence of “load time”.',
  },
}

const copy = computed(() => labels[props.locale])
const comparing = ref(false)
const line = ref(copy.value.lines[0])
const draft = computed(() => copy.value.lines.indexOf(line.value))

const originalStart = computed(
  () => Array.from(segmenter.segment(copy.value.prefix)).length,
)

const quoteLength = computed(
  () => Array.from(segmenter.segment(copy.value.quote)).length,
)

const units = computed(() =>
  Array.from(segmenter.segment(line.value), (part) => part.segment),
)

const originalEnd = computed(() => originalStart.value + quoteLength.value)

const oldReading = computed(() =>
  units.value.slice(originalStart.value, originalEnd.value).join(''),
)

const candidates = computed(() =>
  units.value.flatMap((_, i) =>
    units.value.slice(i, i + quoteLength.value).join('') === copy.value.quote
      ? [i]
      : [],
  ),
)

const automatic = computed(() => {
  if (candidates.value.includes(originalStart.value)) return originalStart.value

  const contextual = candidates.value.filter(
    (i) =>
      units.value.slice(0, i).join('').endsWith(copy.value.prefix) &&
      i + quoteLength.value === units.value.length,
  )

  if (contextual.length === 1) return contextual[0]

  return candidates.value.length === 1 ? candidates.value[0] : null
})

const start = computed(() => manual.value ?? automatic.value)

const ambiguous = computed(
  () => candidates.value.length > 1 && automatic.value === null,
)

const note = computed(() => {
  if (manual.value !== null) return copy.value.relinked
  if (automatic.value === null)
    return ambiguous.value ? copy.value.ambiguous : copy.value.missing
  if (automatic.value === originalStart.value) return copy.value.original

  return candidates.value.length === 1 ? copy.value.unique : copy.value.context
})

// Give repeated graphemes distinct identities and keep the original quote together.
const runs = computed(() => {
  const offsets = new Map(
    candidates.value.map((offset, index) => [offset, index]),
  )

  const anchor = automatic.value ?? candidates.value.at(-1)
  const counts = new Map<string, number>()
  const result = []
  let offset = 0

  while (offset < units.value.length) {
    const candidate = offsets.get(offset) ?? -1
    let size = candidate < 0 ? 1 : quoteLength.value

    // Keep Latin words together without absorbing a quote that starts inside one.
    if (candidate < 0 && /^[a-z]$/i.test(units.value[offset])) {
      while (
        offset + size < units.value.length &&
        /^[a-z]$/i.test(units.value[offset + size]) &&
        !offsets.has(offset + size)
      )
        size++
    }

    const chars = units.value.slice(offset, offset + size)
    const token = offset === anchor ? 'anchor' : chars.join('')
    const count = counts.get(token) ?? 0

    result.push({ key: token + ':' + count, offset, candidate, chars })
    counts.set(token, count + 1)
    offset += size
  }

  return result
})

function leaveRuler(element: Element) {
  const token = element as HTMLElement

  token.style.left = token.offsetLeft + 'px'
  token.style.top = token.offsetTop + 'px'
  token.inert = true
  token.setAttribute('aria-hidden', 'true')
}

function linkControl(candidate: number, offset: number) {
  if (candidate < 0 || !ambiguous.value) return {}

  return {
    type: 'button',
    'aria-label':
      copy.value.link[candidate] ??
      copy.value.other.replace('{n}', String(candidate + 1)),
    'aria-pressed': offset === start.value,
    onClick: () => {
      manual.value = offset
    },
  }
}

function edit(value: string) {
  line.value = value
  manual.value = null
}

const sheet = ref<HTMLElement>()
const tether = ref<Record<string, string>>()
let observer: ResizeObserver | undefined

function placeTether() {
  const page = sheet.value
  const ruler = page?.querySelector<HTMLElement>('.glyphs')
  const run = ruler?.querySelector<HTMLElement>('.pinned:not([inert])')
  const note = page?.querySelector<HTMLElement>('.review-note')

  if (!page || !ruler || !run || !note) return

  const box = page.getBoundingClientRect()
  const line = ruler.getBoundingClientRect()
  const margin = note.getBoundingClientRect()
  const stacked = margin.top >= line.bottom
  // Layout offsets give the destination while TransitionGroup moves the same word.
  const quoteLeft = line.left - box.left + run.offsetLeft
  const y = line.top - box.top + run.offsetTop - 4
  const x = stacked ? quoteLeft - 2 : quoteLeft + run.offsetWidth + 4
  const targetX = margin.left - box.left
  const turnX = stacked ? Math.min(7, x) : targetX
  const targetY = stacked ? margin.top - box.top + 11 : y

  tether.value = {
    '--line-left': Math.min(x, turnX) + 'px',
    '--line-width': Math.abs(turnX - x) + 'px',
    '--line-top': y + 'px',
    '--turn-x': turnX + 'px',
    '--stem-height': Math.max(0, targetY - y) + 'px',
    '--tail-top': targetY + 'px',
    '--tail-width': Math.max(0, targetX - turnX) + 'px',
  }
}

onMounted(() => {
  placeTether()
  if (!sheet.value || typeof ResizeObserver === 'undefined') return

  observer = new ResizeObserver(placeTether)
  for (const item of [
    sheet.value,
    ...sheet.value.querySelectorAll('.glyphs, .review-note'),
  ])
    observer.observe(item)

  void document.fonts?.ready.then(placeTether)
})

watch([start, line, comparing], placeTether, { flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div class="quote-lab" :class="{ detached: start === null }">
    <div class="quote-toolbar">
      <span class="folio">
        <span class="sr-only">{{ draft < 0 ? copy.custom : draft + 1 }}</span>
        <span class="folio-window" aria-hidden="true">
          <span
            class="folio-numbers"
            :style="{ '--index': draft < 0 ? copy.lines.length : draft }">
            <span v-for="(_, i) in copy.lines" :key="i">{{
              String(i + 1).padStart(2, '0')
            }}</span><span>—</span>
          </span> </span
        ><small> / 05</small>
      </span>
      <DraftPicker
        :options="copy.options"
        :selected="draft"
        :custom="copy.custom"
        :label="copy.drafts"
        @select="edit(copy.lines[$event])" />
      <div class="turn-page">
        <button
          type="button"
          :disabled="draft <= 0"
          :aria-label="copy.previous"
          :title="copy.previous"
          @click="edit(copy.lines[draft - 1])">
          <i class="i-ph-arrow-left" aria-hidden="true" />
        </button>
        <button
          type="button"
          :disabled="draft >= copy.lines.length - 1"
          :aria-label="copy.next"
          :title="copy.next"
          @click="edit(copy.lines[draft + 1])">
          <i class="i-ph-arrow-right" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div ref="sheet" class="review-sheet">
      <div class="excerpt">
        <div class="sheet-heading">
          <span>{{ copy.field }}</span><samp
            >project_experience/p1/content</samp
          >
        </div>
        <div class="manuscript" :aria-label="copy.ruler">
          <TransitionGroup
            tag="div"
            name="ruler"
            class="glyphs"
            @before-leave="leaveRuler">
            <span
              v-for="run in runs"
              :key="run.key"
              class="run"
              :class="{
                match: run.candidate >= 0,
                pinned: run.offset === start,
              }">
              <component
                :is="run.candidate >= 0 && ambiguous ? 'button' : 'span'"
                class="word"
                v-bind="linkControl(run.candidate, run.offset)">
                <component
                  :is="run.offset === start ? 'mark' : 'span'"
                  class="letters">
                  <span
                    v-for="(unit, j) in run.chars"
                    :key="j"
                    class="glyph"
                    :class="{
                      'old-offset':
                        comparing &&
                        run.offset + j >= originalStart &&
                        run.offset + j < originalEnd,
                      space: unit === ' ',
                      pictograph: /\p{Extended_Pictographic}/u.test(unit),
                    }"
                    :title="unit === ' ' ? copy.space : undefined"
                    :data-offset="run.offset + j"
                    >{{ unit }}</span
                  >
                </component>
              </component>
            </span>
            <span v-if="!units.length" key="empty" class="empty-line">∅</span>
          </TransitionGroup>
          <p class="second-line">{{ copy.secondLine }}</p>
        </div>
        <div class="draft-tools">
          <details class="edit-field">
            <summary>
              <i class="i-ph-pencil-simple-line" aria-hidden="true" />{{
                copy.edit
              }}
            </summary>
            <input
              type="text"
              :aria-label="copy.edit"
              :value="line"
              spellcheck="false"
              @input="edit(($event.target as HTMLInputElement).value)" />
          </details>
          <button
            class="compare-original"
            type="button"
            :aria-label="copy.compare"
            :aria-expanded="comparing"
            @click="comparing = !comparing">
            <i class="i-ph-quotes" aria-hidden="true" />{{ copy.compare }}
          </button>
          <Transition name="collate">
            <div v-if="comparing" class="collation">
              <div>
                <span class="offset-label">{{ copy.options[0] }}</span>
                <blockquote>
                  {{ copy.prefix }}<mark>{{ copy.quote }}</mark>
                </blockquote>
                <span class="offset-label"
                  >{{ copy.oldRange }} [{{ originalStart }},
                  {{ originalEnd }})</span
                >
                <span class="old-reading"
                  >{{ copy.nowReads }} <b>{{ oldReading || '∅' }}</b></span
                >
              </div>
            </div>
          </Transition>
        </div>
      </div>
      <aside class="review-note">
        <div class="note-heading">
          <span class="reference-mark" aria-hidden="true">＊</span
          >{{ copy.review }}
        </div>
        <p>{{ copy.question }}</p>
        <span class="link-state"
          ><i
            :class="
              start === null ? 'i-ph-link-break' : 'i-ph-link-simple-horizontal'
            "
            aria-hidden="true" />{{
            start === null ? copy.detached : copy.linked
          }}</span
        >
      </aside>
      <div
        v-if="tether"
        class="tether"
        :class="{ attached: start !== null }"
        :style="tether"
        aria-hidden="true">
        <i class="ink-leader" /><i class="leader-stem" /><i
          class="leader-end" />
      </div>
    </div>
    <div class="quote-result" aria-live="polite" aria-atomic="true">
      <div>
        <span class="offset-label">{{ copy.ruler }}</span>
        <output
          :class="{ unlinked: start === null }"
          :key="'range-' + (start ?? note)"
          >{{
            start !== null
              ? '[' + start + ', ' + (start + quoteLength) + ')'
              : 'detached · ' +
                (candidates.length ? 'ambiguous' : 'quote_missing')
          }}</output
        >
      </div>
      <p :key="note">{{ note }}</p>
    </div>
  </div>
</template>

<style scoped>
.quote-lab {
  container-type: inline-size;
  color: var(--proof-text);
  background: var(--proof-stock);
}
.quote-toolbar,
.sheet-heading,
.turn-page,
.note-heading,
.link-state,
.draft-tools summary,
.compare-original {
  display: flex;
  align-items: center;
}
.quote-toolbar {
  gap: 0.85rem;
  padding: 0.3rem clamp(0.85rem, 4cqw, 2rem);
  border-block: 1px solid var(--proof-rule);
}
.folio {
  display: flex;
  gap: 0.3rem;
  align-items: baseline;
  white-space: nowrap;
  font: italic 1.65rem/1 var(--proof-serif);
  font-variant-numeric: lining-nums tabular-nums;
}
.folio-window {
  display: inline-block;
  height: 1.1em;
  overflow: hidden;
}
.folio-numbers {
  display: grid;
  grid-auto-rows: 1.1em;
  transform: translateY(calc(var(--index) * -1.1em));
  transition: transform 290ms cubic-bezier(0.2, 0.75, 0.25, 1);
}
.folio small {
  color: var(--proof-muted);
  font: 0.69rem var(--mono);
}
.turn-page {
  margin-inline-start: auto;
}
.turn-page button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 1.18rem;
}
.turn-page button:hover:enabled,
.draft-tools :is(summary, button):hover {
  color: var(--proof-ink);
  background: var(--proof-tint);
}
.turn-page button:disabled {
  opacity: 0.33;
  cursor: default;
}
.review-sheet {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(11rem, 28%);
  padding: clamp(1rem, 4.5cqw, 2.3rem) clamp(1rem, 5cqw, 2.5rem);
  gap: clamp(1rem, 4cqw, 2rem);
}
.excerpt {
  min-width: 0;
}
.sheet-heading {
  flex-wrap: wrap;
  gap: 0.24rem 0.6rem;
  align-items: baseline;
  color: var(--proof-muted);
  font-size: 0.75rem;
}
.sheet-heading samp,
.offset-label,
.note-heading,
.link-state {
  font: 0.72rem/1.5 var(--mono);
}
.sheet-heading samp {
  overflow-wrap: anywhere;
}
.manuscript {
  min-height: 8.5rem;
  margin-block: 1.55rem 0.65rem;
}
.glyphs {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: start;
  row-gap: 0.45rem;
  font: 500 clamp(1.35rem, 4.8cqw, 2.55rem)/1.32 var(--proof-serif);
}
.run,
.word,
.letters {
  display: inline-flex;
  max-width: 100%;
  color: inherit;
  font: inherit;
}
.word,
.letters {
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
}
.word {
  position: relative;
}
.letters {
  flex-wrap: wrap;
}
.word:has(mark)::after {
  content: '＊';
  position: absolute;
  inset: -0.8em -0.12em auto auto;
  color: var(--proof-ink);
  font: 0.46em/1 var(--proof-serif);
}
.glyph {
  position: relative;
  display: inline-grid;
  grid-template-rows: 1.32em auto;
  justify-items: center;
  min-width: 0.62em;
  white-space: pre;
}
.glyph::after {
  content: attr(data-offset);
  grid-area: 2 / 1;
  width: 100%;
  border-top: 1px solid var(--proof-rule);
  padding-top: 0.27em;
  text-align: center;
  color: var(--proof-muted);
  font: 0.62rem/1.3 var(--mono);
}
.glyph.pictograph {
  filter: grayscale(1);
}
.glyph.space {
  min-width: 0.52em;
}
.glyph.space::before {
  content: '';
  position: absolute;
  top: 0.82em;
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: var(--proof-muted);
}
.match .letters {
  background: linear-gradient(
    transparent 47%,
    var(--proof-tint) 47% 72%,
    transparent 72%
  );
}
.match .glyph::after {
  border-top: 1px dashed var(--proof-ink);
}
.pinned .letters {
  color: var(--proof-ink);
}
.pinned .glyph::after {
  color: var(--proof-ink);
  border-top: 2px solid;
}
.match button:hover {
  background: var(--proof-tint);
}
.second-line {
  margin: 0.7rem 0 0;
  font: 1rem/1.6 var(--proof-serif);
  color: var(--proof-muted);
}
.empty-line {
  font-style: italic;
  color: var(--proof-muted);
}
.draft-tools {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: start;
  justify-items: start;
  gap: 0 0.8rem;
}
.draft-tools :is(summary, button) {
  width: fit-content;
  min-height: 44px;
  gap: 0.3rem;
  background: transparent;
  color: var(--proof-text);
  line-height: 1.4;
  font-size: 0.78rem;
  cursor: pointer;
  text-align: start;
}
.draft-tools summary {
  list-style: none;
}
.draft-tools summary::-webkit-details-marker {
  display: none;
}
.draft-tools :is(button, input) {
  border: 0;
  padding: 0;
}
.edit-field[open] {
  grid-column: 1/-1;
  width: 100%;
}
.edit-field input {
  display: block;
  width: 100%;
  min-height: 44px;
  padding: 0.4rem 0.65rem;
  border-bottom: 1px solid var(--proof-ink);
  background: var(--proof-white);
  font: inherit;
  color: var(--proof-text);
}
.collation {
  grid-column: 1/-1;
  display: grid;
  grid-template-rows: 1fr;
  width: 100%;
}
.collation > div {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: 0 0.65rem;
  overflow: hidden;
}
.collation blockquote,
.old-reading {
  margin: 0;
  padding: 0.25rem 0;
  border: 0;
  font: 0.95rem/1.6 var(--proof-serif);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.collation blockquote {
  filter: grayscale(1);
}
.collation mark,
.old-reading b {
  color: inherit;
  background: none;
  font-weight: inherit;
  border-top: 1px dashed currentColor;
}
.glyph.old-offset {
  background: repeating-linear-gradient(
      to right,
      currentColor 0 3px,
      transparent 3px 5px
    )
    left top / 100% 1px no-repeat;
}
.collate-enter-active,
.collate-leave-active {
  transition:
    grid-template-rows 260ms ease,
    opacity 180ms ease;
}
.collate-enter-from,
.collate-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}
.review-note {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding-inline-start: 1.25rem;
  border-inline-start: 1px solid var(--proof-ink);
  color: var(--proof-ink);
}
.note-heading {
  gap: 0.35rem;
}
.reference-mark {
  font: 1.15rem/1 var(--proof-serif);
}
.review-note p {
  margin: 0.5rem 0 0.65rem;
  font: italic 1.1rem/1.45 var(--proof-serif);
}
.link-state {
  gap: 0.35rem;
}
.tether {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  color: var(--proof-muted);
  transition: opacity 160ms;
}
.tether.attached {
  opacity: 1;
}
.tether i {
  position: absolute;
  transition:
    top 330ms cubic-bezier(0.2, 0.75, 0.25, 1),
    left 330ms cubic-bezier(0.2, 0.75, 0.25, 1),
    width 330ms cubic-bezier(0.2, 0.75, 0.25, 1),
    height 330ms cubic-bezier(0.2, 0.75, 0.25, 1);
}
.ink-leader {
  top: var(--line-top);
  left: var(--line-left);
  width: var(--line-width);
  border-top: 1px dotted;
}
.leader-stem {
  top: var(--line-top);
  left: var(--turn-x);
  height: var(--stem-height);
  border-left: 1px dotted;
}
.leader-end {
  top: var(--tail-top);
  left: var(--turn-x);
  width: var(--tail-width);
  border-top: 1px dotted;
}
.detached .review-note {
  border-inline-start-style: dashed;
}
.detached .link-state {
  color: var(--proof-muted);
}
.quote-result {
  display: grid;
  grid-template-columns: minmax(8rem, auto) 1fr;
  gap: 0.5rem 1.55rem;
  align-items: center;
  padding: 0.85rem clamp(1rem, 5cqw, 2.5rem);
  background: var(--proof-white);
  border-block: 1px solid var(--proof-rule);
}
.offset-label {
  display: block;
  color: var(--proof-muted);
}
.quote-result output {
  display: block;
  color: var(--proof-ink);
  font: italic clamp(1.35rem, 3.8cqw, 1.9rem)/1.25 var(--proof-serif);
}
.quote-result output.unlinked {
  font: 0.8rem/1.5 var(--mono);
}
.quote-result :is(output, p) {
  animation: new-finding 200ms ease-out;
}
@keyframes new-finding {
  from {
    opacity: 0.4;
    transform: translateY(2px);
  }
}
.quote-result p {
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.6;
}
.ruler-move {
  transition: transform 330ms cubic-bezier(0.2, 0.75, 0.25, 1);
}
.ruler-enter-active,
.ruler-leave-active {
  transition:
    opacity 190ms ease-out,
    transform 220ms ease-out;
}
.ruler-leave-active {
  position: absolute;
  pointer-events: none;
}
.ruler-enter-from {
  opacity: 0;
  transform: translateY(0.25em);
}
.ruler-leave-to {
  opacity: 0;
  transform: translateY(-0.25em);
}
@container (max-width: 35rem) {
  .word:has(mark)::after {
    left: -0.12em;
    right: auto;
  }
  .quote-toolbar {
    gap: 0.4rem;
  }
  .review-sheet {
    grid-template-columns: 1fr;
    gap: 0.85rem;
  }
  .manuscript {
    min-height: 0;
    margin: 1.5rem 0 0.35rem;
  }
  .collation > div {
    grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr);
  }
  .review-note {
    margin-inline-start: 0.2rem;
    padding-inline-start: 0.85rem;
  }
  .review-note p {
    margin: 0.25rem 0 0.35rem;
  }
  .quote-result {
    grid-template-columns: 1fr;
  }
  .glyphs {
    font-size: clamp(1.35rem, 6.5cqw, 2rem);
  }
}
</style>
