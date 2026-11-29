<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()

const lines = [
  '📱 监测首屏耗时',
  '📱 监测结算页首屏耗时',
  '首页首屏耗时；📱 监测首屏耗时',
  '首页首屏耗时；结算页首屏耗时',
  '📱 监测接口耗时',
]

const quote = '首屏耗时'
const originalStart = 4
const selected = ref(0)
const manual = ref<number | null>(null)

const labels = {
  zh: {
    options: [
      '原文',
      '补上结算页',
      '两处引文，上下文匹配',
      '两处引文，上下文不同',
      '删去引文',
    ],
    link: ['关联第一处', '关联第二处'],
    review: '审阅意见',
    notes: [
      '旧区间读出的仍是「首屏耗时」。',
      '旧区间现在读作「结算页首」。字段里只有一处「首屏耗时」，起点从 4 移到 7。',
      '只有第二处前面紧挨「📱 监测」，后面紧跟换行和「仅计冷启动」。',
      '两处都没有原来的完整上下文。选择一处可以把这条讨论重新挂上去。',
      '该字段里已找不到「首屏耗时」。意见和回复仍留在评论区。',
    ],
    relinked: '这条讨论已关联到选定的「首屏耗时」。',
  },
  en: {
    options: [
      'Original',
      'Specify checkout',
      'Two quotes, context matches',
      'Two quotes, no match',
      'Remove quote',
    ],
    link: ['Link to first', 'Link to second'],
    review: 'Review comment',
    notes: [
      'The old range still reads 首屏耗时.',
      'The old range now reads 结算页首. The quote occurs only once in the field, so its start moves from 4 to 7.',
      'Only the second occurrence follows 📱 监测 and precedes a newline and 仅计冷启动.',
      'Neither occurrence has the full original context. Choosing one relinks the existing discussion.',
      'This field no longer contains 首屏耗时. The comment and its replies remain in the panel.',
    ],
    relinked:
      'The discussion now points to the selected occurrence of 首屏耗时.',
  },
}

const copy = computed(() => labels[props.locale])
const text = computed(() => lines[selected.value] + '\n仅计冷启动')
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

const units = computed(() =>
  Array.from(segmenter.segment(text.value), (part) => part.segment),
)

const candidates = computed(() =>
  units.value.flatMap((_, i) =>
    units.value.slice(i, i + quote.length).join('') === quote ? [i] : [],
  ),
)

const start = computed(() => {
  if (manual.value !== null) return manual.value
  if (candidates.value.includes(originalStart)) return originalStart

  const contextual = candidates.value.filter(
    (i) =>
      units.value.slice(0, i).join('').endsWith('📱 监测') &&
      units.value
        .slice(i + quote.length)
        .join('')
        .startsWith('\n仅计冷启动'),
  )

  if (contextual.length === 1) return contextual[0]

  return candidates.value.length === 1 ? candidates.value[0] : null
})

function choose(index: number) {
  selected.value = index
  manual.value = null
}
</script>

<template>
  <div class="figure-controls">
    <button
      v-for="(label, i) in copy.options"
      :key="i"
      type="button"
      :aria-pressed="selected === i"
      @click="choose(i)">
      {{ label }}
    </button>
  </div>
  <div class="passage-and-note">
    <div class="passage" lang="zh-CN">
      <small>project_experience/p1/content</small>
      <pre
        v-if="
          start !== null
        ">{{ units.slice(0,start).join('') }}<mark>{{ quote }}</mark>{{ units.slice(start+quote.length).join('') }}</pre>
      <pre v-else>{{ text }}</pre>
    </div>
    <div class="note">
      <small
        ><i class="i-ph-chat-circle-text" aria-hidden="true" />
        {{ copy.review }}</small
      >
      <p lang="zh-CN">计时到首屏内容出现，还是到页面可交互？</p>
      <small v-if="locale === 'en'" lang="en"
        >Does timing stop when content appears or when the page becomes
        interactive?</small
      >
    </div>
  </div>
  <div class="fig-detail" aria-live="polite">
    <output>{{
      start !== null
        ? '[' + start + ', ' + (start + quote.length) + ')'
        : 'detached · ' + (candidates.length ? 'ambiguous' : 'quote_missing')
    }}</output>
    <p>{{ manual === null ? copy.notes[selected] : copy.relinked }}</p>
  </div>
  <div v-if="selected === 3" class="figure-controls relink">
    <button
      v-for="(label, i) in copy.link"
      :key="i"
      type="button"
      :aria-pressed="manual === candidates[i]"
      @click="manual = candidates[i]">
      {{ label }}
    </button>
  </div>
</template>

<style scoped>
.passage-and-note {
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 1.2rem;
  align-items: start;
  padding: 1.35rem 1.5rem;
}
.passage {
  min-width: 0;
}
small {
  display: block;
  color: var(--fig-muted);
  font-size: 0.77rem;
  overflow-wrap: anywhere;
}
.passage small,
output {
  font-family: 'DM Mono', monospace;
}
.passage pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  margin: 0.55rem 0 0;
  font:
    1rem/1.9 'DM Mono',
    monospace;
}
mark {
  background: color-mix(in srgb, var(--teal) 13%, transparent);
  border-bottom: 2px solid var(--teal);
  color: inherit;
}
.note {
  border-inline-start: 2px solid var(--rule);
  padding-inline-start: 0.85rem;
}
.note p {
  margin: 0.45rem 0;
  font-size: 0.9rem;
}
output {
  color: var(--teal);
  font-size: 0.9rem;
}
.relink {
  border-bottom: 0;
  padding-top: 0;
}
@media (max-width: 520px) {
  .passage-and-note {
    grid-template-columns: 1fr;
    padding: 1rem;
    gap: 0.8rem;
  }
}
</style>
