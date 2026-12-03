<script setup lang="ts">
import { computed, ref } from 'vue'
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
    custom: '自行改稿',
    edit: '改写项目介绍',
    ruler: '字素位置',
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
    custom: 'Custom draft',
    edit: 'Edit project description',
    ruler: 'Grapheme offsets',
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
    const size = candidate < 0 ? 1 : quoteLength.value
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
</script>

<template>
  <div class="quote-lab" :class="{ detached: start === null }">
    <div class="quote-toolbar">
      <DraftPicker
        :options="copy.options"
        :selected="draft"
        :custom="copy.custom"
        :label="copy.drafts"
        @select="edit(copy.lines[$event])" />
      <samp>project_experience/p1/content</samp>
    </div>
    <div class="review-sheet">
      <div class="excerpt">
        <label class="edit-field">
          <span
            ><i class="i-ph-pencil-simple-line" aria-hidden="true" />{{
              copy.edit
            }}</span
          >
          <input
            type="text"
            :aria-label="copy.edit"
            :value="line"
            spellcheck="false"
            @input="edit(($event.target as HTMLInputElement).value)" />
        </label>
        <button
          class="compare-original"
          type="button"
          :aria-label="locale === 'zh' ? '对照原文' : 'Compare original'"
          :aria-expanded="comparing"
          @click="comparing = !comparing">
          <i class="i-ph-quotes" aria-hidden="true" />{{
            locale === 'zh' ? '对照原文' : 'Compare original'
          }}
        </button>
        <blockquote v-if="comparing">{{ copy.lines[0] }}</blockquote>
        <p class="second-line">{{ copy.secondLine }}</p>
        <div class="ruler-title">{{ copy.ruler }}</div>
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
                  :class="{ space: unit === ' ' }"
                  :title="unit === ' ' ? copy.space : undefined"
                  :data-offset="run.offset + j"
                  >{{ unit }}</span
                >
              </component>
            </component>
          </span>
          <span v-if="!units.length" key="empty" class="empty-line">∅</span>
        </TransitionGroup>
      </div>
      <aside class="review-note">
        <div class="note-heading">
          <i class="i-ph-chat-centered-text" aria-hidden="true" />{{
            copy.review
          }}
        </div>
        <p>{{ copy.question }}</p>
        <span :key="start === null ? 'detached' : 'linked'" class="link-state"
          ><i
            :class="
              start === null ? 'i-ph-link-break' : 'i-ph-link-simple-horizontal'
            "
            aria-hidden="true" />{{
            start === null ? copy.detached : copy.linked
          }}</span
        >
      </aside>
    </div>
    <div class="quote-result" aria-live="polite" aria-atomic="true">
      <output :key="'range-' + (start ?? note)">{{
        start !== null
          ? '[' + start + ', ' + (start + quoteLength) + ')'
          : 'detached · ' + (candidates.length ? 'ambiguous' : 'quote_missing')
      }}</output>
      <p :key="note">{{ note }}</p>
    </div>
  </div>
</template>

<style scoped>
.quote-lab {
  --anchor: var(--post-berry);
  margin: 1rem 1.5rem 1.2rem;
}
.detached {
  --anchor: var(--fig-muted);
}
.quote-toolbar,
.note-heading,
.link-state,
.edit-field > span {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.quote-toolbar {
  justify-content: space-between;
  gap: 0.5rem 1rem;
  flex-wrap: wrap;
  margin-bottom: 0.65rem;
}
.quote-toolbar samp,
.ruler-title,
.edit-field > span,
.note-heading {
  font-size: 0.77rem;
  color: var(--fig-muted);
}
.quote-toolbar samp,
.glyph,
output {
  font-family: 'DM Mono', monospace;
}
.review-sheet {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr);
  border-block: 1px solid var(--rule);
  background: var(--paper);
}
.excerpt,
.review-note {
  padding: 1rem 1.1rem;
  min-width: 0;
}
.edit-field {
  display: block;
}
.edit-field > span {
  margin-bottom: 0.4rem;
}
.edit-field input {
  width: 100%;
  box-sizing: border-box;
  min-height: 2.6rem;
  padding: 0.45rem 0.65rem;
  border: 0;
  border-bottom: 1px solid var(--rule);
  border-radius: 0;
  background: transparent;
  transition:
    border-color 0.15s ease-out,
    background-color 0.15s ease-out;
  color: var(--fig-ink);
  font: inherit;
  font-size: 1rem;
}
.edit-field input:focus {
  outline: none;
  border-bottom-color: var(--pen);
  background-color: color-mix(in srgb, var(--pen) 3%, transparent);
  caret-color: var(--pen);
}
@media (forced-colors: active) {
  .edit-field input:focus-visible {
    border-bottom: 2px solid Highlight;
  }
}
.second-line {
  margin: 0.3rem 0.65rem 1rem;
  color: var(--fig-muted);
  font-size: 0.84rem;
}
.ruler-title {
  margin-bottom: 0.45rem;
}
.glyphs {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-content: start;
  gap: 0.35rem 0;
  min-height: 2.45rem;
}
.run,
.word,
.letters {
  display: inline-flex;
}
.word,
.letters {
  border: 0;
  padding: 0;
  border-radius: 0.18rem;
  background: transparent;
  color: inherit;
  font: inherit;
}
.glyph {
  display: inline-grid;
  grid-template-rows: 1lh auto;
  justify-items: center;
  align-content: start;
  position: relative;
  min-width: 1.48rem;
  padding-top: 0.1rem;
  white-space: pre;
  font-size: 1rem;
  line-height: 1.6;
}
.glyph.space {
  background: radial-gradient(circle, var(--fig-muted) 1px, transparent 1.5px)
    center 0.1rem / 100% 1lh no-repeat;
}
.glyph::after {
  content: attr(data-offset);
  grid-area: 2 / 1;
  display: block;
  width: 100%;
  text-align: center;
  border-top: 1px solid var(--rule);
  font-size: 0.64rem;
  line-height: 1.45;
  color: var(--fig-muted);
}
.match .glyph {
  background: color-mix(in srgb, var(--anchor) 8%, transparent);
  transition:
    background 0.18s,
    color 0.18s;
}
.match .glyph::after {
  border-top-color: var(--anchor);
}
.match button {
  box-shadow: inset 0 0 0 1px var(--anchor);
}
.match button:hover .glyph {
  background: color-mix(in srgb, var(--anchor) 20%, transparent);
}
.ruler-enter-active,
.ruler-leave-active {
  transition:
    opacity 0.15s ease-out,
    transform 0.2s ease-out;
}
.ruler-leave-active {
  position: absolute;
  pointer-events: none;
}
.ruler-enter-from {
  opacity: 0;
  transform: translateY(0.18rem);
}
.ruler-leave-to {
  opacity: 0;
  transform: translateY(-0.18rem);
}
.ruler-move {
  transition: transform 240ms cubic-bezier(0.22, 0.61, 0.36, 1);
}
.match:not(.pinned) button {
  --anchor: var(--fig-muted);
  box-shadow: none;
  outline: 1px dashed var(--anchor);
  outline-offset: -1px;
}
.match:not(.pinned) button:focus-visible,
.match button:focus-visible {
  outline: 1px dashed var(--pen);
  outline-offset: 3px;
}
.empty-line {
  color: var(--fig-muted);
}
.review-note {
  align-self: stretch;
  border-inline-start: 1px dashed var(--rule);
  background: var(--surface);
}
.note-heading i,
.link-state {
  color: var(--anchor);
}
.review-note p {
  margin: 0.65rem 0;
  font-size: 0.98rem;
  line-height: 1.65;
}
.link-state {
  font-size: 0.75rem;
}
.pinned .glyph::after {
  color: inherit;
  border-color: currentColor;
}
.quote-result {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.3rem 0.85rem;
  padding-top: 0.75rem;
}
output {
  font-size: 0.83rem;
  color: var(--anchor);
}
.link-state,
.quote-result > * {
  animation: anchor-update 160ms ease-out;
}
@keyframes anchor-update {
  from {
    opacity: 0.55;
    transform: translateY(2px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
.quote-result p {
  margin: 0;
  flex: 1 1 15rem;
  font-size: 0.83rem;
  color: var(--fig-muted);
}
@media (max-width: 620px) {
  .quote-lab {
    margin-inline: 1rem;
  }
  .review-sheet {
    grid-template-columns: minmax(0, 1fr);
  }
  .excerpt,
  .review-note {
    padding: 0.85rem;
  }
  .review-note {
    border-inline: 0;
    border-top: 1px dashed var(--rule);
  }
  .review-note p {
    margin: 0.3rem 0;
  }
  .glyph {
    min-height: 44px;
  }
}

.quote-lab {
  margin: 0;
}
.quote-toolbar {
  border-block: 1px solid var(--rule);
  padding: 0.5rem 0.8rem;
  margin: 0;
  background: var(--surface);
}
.excerpt {
  position: relative;
  border-left: 3px solid var(--rule);
}
.compare-original {
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
  font-size: 0.76rem;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.excerpt blockquote {
  padding: 0.35rem 0.75rem;
  margin: 0.35rem 0;
  border-left: 2px solid currentColor;
  color: var(--fig-muted);
  font-family: serif;
}
.review-note {
  background: #272727;
  color: white;
  --fig-muted: #ccc;
  --anchor: white;
  border: 0;
  align-self: stretch;
  display: flex;
  flex-direction: column;
  align-items: start;
  justify-content: center;
}
.review-note p {
  font-family: Georgia, 'Songti SC', serif;
  font-size: 1.06rem;
  line-height: 1.45;
  color: white;
}
.pinned .glyph {
  background: var(--fig-ink);
  color: var(--paper);
}
.pinned .glyph::after {
  color: inherit;
  border-color: currentColor;
}
.quote-result {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border-block: 1px solid var(--rule);
  margin: 0;
}
.quote-result output {
  font: 550 clamp(1rem, 2.6vw, 1.45rem) var(--mono);
  flex: none;
  max-width: 48%;
  overflow-wrap: anywhere;
}
@media (max-width: 620px) {
  .quote-lab {
    margin: 0;
  }
  .review-note {
    padding: 0.65rem 0.85rem;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.35rem;
  }
  .review-note p {
    grid-column: 1/-1;
    grid-row: 2;
    margin: 0;
  }
  .quote-result {
    gap: 0.6rem;
  }
}
</style>
