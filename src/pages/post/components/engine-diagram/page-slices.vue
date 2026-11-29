<script setup lang="ts">
import { computed } from 'vue'
import { useFigureSelection } from '../use-figure-selection'
import { diagramCopy } from './copy'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const copy = computed(() => diagramCopy[props.locale])

const pages = [
  {
    start: 0,
    end: 92,
    sidebar: 54,
    excerpt: '核对账面库存',
    gloss: 'check the stock ledger',
  },
  {
    start: 92,
    end: 186,
    sidebar: 0,
    excerpt: '列出盘点差异',
    gloss: 'list inventory discrepancies',
  },
  {
    start: 186,
    end: 241,
    sidebar: 0,
    excerpt: '生成复盘清单',
    gloss: 'prepare a recount list',
  },
]

const total = pages[pages.length - 1].end
const { active, selected, controls } = useFigureSelection(0)
const current = computed(() => pages[active.value ?? 0])

const detail = computed(() => {
  const { start, end, sidebar } = current.value
  const height = end - start

  if (props.locale === 'en') {
    return (
      'Main column ' +
      start +
      '–' +
      end +
      ' · clip height ' +
      height +
      '. ' +
      (sidebar
        ? 'Skills end at 54 in the sidebar.'
        : 'Only the sidebar background continues.')
    )
  }

  return (
    '主栏 ' +
    start +
    '–' +
    end +
    '，裁剪窗口高 ' +
    height +
    '。' +
    (sidebar ? '侧栏的技能在 54 处结束。' : '侧栏内容已经排完，本页保留底色。')
  )
})
</script>
<template>
  <p class="fig-subtitle">{{ copy.scale }}</p>
  <div class="source-scale">
    <div class="ruler" aria-hidden="true">
      <span
        v-for="tick in [0, 92, 186, total]"
        :key="tick"
        :style="{ left: (tick / total) * 100 + '%' }"
        >{{ tick }}</span
      >
    </div>
    <div class="track tone-blue">
      <span>{{ copy.main }}</span>
      <div class="track-bed">
        <i
          class="selection"
          :style="{
            left: (current.start / total) * 100 + '%',
            width: ((current.end - current.start) / total) * 100 + '%',
          }" />
        <i
          v-for="page in pages.slice(1)"
          :key="page.start"
          class="mark"
          :style="{ left: (page.start / total) * 100 + '%' }" />
      </div>
    </div>
    <div class="track tone-teal">
      <span>{{ copy.sidebar }}</span>
      <div class="track-bed short">
        <i
          class="side-segment"
          :class="{ empty: !current.sidebar }"
          :style="{ width: (pages[0].sidebar / total) * 100 + '%' }" />
      </div>
    </div>
  </div>
  <div class="sheets">
    <button
      v-for="(page, i) in pages"
      :key="page.start"
      class="sheet-example"
      type="button"
      :class="{ current: active === i }"
      :aria-pressed="selected === i"
      v-on="controls(i)">
      <span class="sheet" aria-hidden="true">
        <span class="side-ink"
          ><i :style="{ height: page.sidebar + '%' }"
            ><span
              v-for="line in Math.round(page.sidebar / 7)"
              :key="line" /></i
        ></span>
        <span class="main-ink"
          ><i :style="{ height: page.end - page.start + '%' }"
            ><span
              v-for="line in Math.round((page.end - page.start) / 7)"
              :key="line" /></i
        ></span>
      </span>
      <strong>{{ copy.page[i] }}</strong>
      <small>{{ page.start }}–{{ page.end }}</small>
    </button>
  </div>
  <div class="fig-detail" aria-live="polite">
    <div class="fig-detail-body" :key="active ?? 0">
      <i class="i-ph-scissors" aria-hidden="true" />
      <div>
        <strong>{{ copy.page[active ?? 0] }}</strong>
        <p>{{ detail }}</p>
        <p v-if="locale === 'en'">
          First words on this page:
          <q lang="zh-CN">{{ current.excerpt }}</q> ({{ current.gloss }}).
        </p>
        <p v-else>本页项目介绍从“{{ current.excerpt }}”开始。</p>
      </div>
    </div>
  </div>
</template>
<style scoped>
.source-scale {
  --gutter: 3.8rem;
  padding: 1.3rem 2rem 0.8rem;
}
.ruler {
  position: relative;
  margin-left: var(--gutter);
  height: 1.2rem;
  color: var(--fig-muted);
  font:
    0.7rem 'DM Mono',
    monospace;
}
.ruler span {
  white-space: nowrap;
  position: absolute;
  transform: translateX(-50%);
}
.ruler span:first-child {
  transform: none;
}
.ruler span:last-child {
  transform: translateX(-100%);
}
.track {
  display: grid;
  grid-template-columns: var(--gutter) 1fr;
  align-items: center;
  margin-bottom: 0.4rem;
  font-size: 0.78rem;
  color: var(--tone);
}
.track-bed {
  position: relative;
  height: 0.8rem;
  border-radius: 4px;
  background: var(--wash);
  border: 1px solid var(--stroke);
  overflow: hidden;
}
.track-bed.short {
  border: 0;
  background: repeating-linear-gradient(
    135deg,
    transparent 0 5px,
    #8881 5px 6px
  );
}
.selection,
.side-segment,
.mark {
  position: absolute;
  inset-block: 0;
}
.selection,
.side-segment {
  background: color-mix(in srgb, var(--tone) 70%, var(--surface));
  transition:
    left 0.34s ease,
    width 0.34s ease,
    opacity 0.22s;
}
.side-segment {
  left: 0;
  border-radius: 4px;
}
.side-segment.empty {
  opacity: 0.17;
}
.mark {
  border-left: 1px solid var(--surface);
}
.sheets {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.6rem;
  align-items: start;
  padding: 0.3rem 1.6rem 1.25rem;
}
.sheet-example {
  display: grid;
  justify-items: center;
  gap: 0.12rem;
  padding: 0.7rem 0 0.4rem;
  color: var(--fig-muted);
  border: 0;
  background: none;
}
.sheet {
  display: grid;
  grid-template-columns: 30% 1fr;
  aspect-ratio: 210/297;
  width: min(76%, 7.5rem);
  background: light-dark(#fff, #22242a);
  border: 1px solid var(--rule);
  box-shadow: 0 2px 6px #0001;
  margin-bottom: 0.6rem;
  transition:
    transform 0.24s,
    box-shadow 0.24s,
    border-color 0.24s;
}
.sheet-example.current .sheet {
  transform: translateY(-4px);
  border-color: var(--blue);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--blue) 16%, transparent);
}
.sheet-example.current strong {
  color: var(--blue);
}
.sheet-example strong {
  font-size: 0.84rem;
  font-weight: 550;
}
.sheet-example small {
  font:
    0.72rem/1.4 'DM Mono',
    monospace;
}
.side-ink,
.main-ink {
  padding: 12% 11%;
}
.side-ink {
  color: var(--teal);
  background: color-mix(in srgb, var(--teal) 16%, var(--surface));
}
.main-ink {
  color: var(--blue);
}
.sheet i {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.sheet i span {
  height: 2px;
  background: currentColor;
  opacity: 0.55;
}
.sheet i span:nth-child(3n) {
  width: 68%;
}
.sheet i span:nth-child(4n + 1) {
  width: 90%;
}
@media (max-width: 540px) {
  .sheets {
    padding: 0.5rem 0.8rem 1rem;
  }
  .sheet {
    width: 86%;
  }
  .source-scale {
    padding: 1.15rem 1rem 0.5rem;
  }
}
</style>
