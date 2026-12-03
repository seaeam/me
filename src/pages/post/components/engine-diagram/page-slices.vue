<script setup lang="ts">
import '../template-figure/prepress.css'
import FigureRange from '../figure-range.vue'
import { computed, ref } from 'vue'
import { useFigureSelection } from '../use-figure-selection'
import { diagramCopy } from './copy'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const copy = computed(() => diagramCopy[props.locale])

const pages = [
  {
    start: 0,
    end: 92,
    sidebar: 54,
    excerpt: { zh: '核对账面库存', en: 'Check the stock ledger' },
  },
  {
    start: 92,
    end: 186,
    sidebar: 0,
    excerpt: { zh: '列出盘点差异', en: 'List inventory discrepancies' },
  },
  {
    start: 186,
    end: 241,
    sidebar: 0,
    excerpt: { zh: '生成复盘清单', en: 'Prepare a review checklist' },
  },
]

const total = pages[pages.length - 1].end
const { active, selected, controls, pin } = useFigureSelection(0)
const current = computed(() => pages[active.value ?? 0])

const position = ref(0)
const dragging = ref(false)

function seek(offset: number, direct = false) {
  dragging.value = direct
  position.value = offset

  const page = pages.findIndex((page) => offset < page.end)

  pin(page < 0 ? pages.length - 1 : page)
}

const sample = computed(() =>
  selected.value === active.value ? position.value : current.value.start,
)

const words = computed(() =>
  props.locale === 'zh'
    ? {
        source: '原稿坐标',
        offset: '本页取样位置',
        project: '仓库盘点',
        skills: '技能特长',
        window: '裁剪高度',
      }
    : {
        source: 'Source offset',
        offset: 'Sample on this page',
        project: 'Warehouse Stocktake',
        skills: 'Skills',
        window: 'Clip height',
      },
)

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
  <div class="press-table slice-bench">
    <div class="slice-stage press-mat">
      <div class="folio-proof">
        <div
          class="folio press-proof"
          aria-hidden="true"
          :style="{
            '--source-top': -current.start + '%',
            '--clip-height': current.end - current.start + '%',
          }">
          <div class="folio-side">
            <div class="folio-side-data">
              <strong>{{ words.skills }}</strong>
              <span>SQL</span><i /><span>Python</span><i />
            </div>
          </div>
          <div class="folio-window">
            <div class="folio-manuscript">
              <section
                v-for="page in pages"
                :key="page.start"
                :style="{
                  top: page.start + '%',
                  height: page.end - page.start + '%',
                }">
                <span>{{ words.project }}</span>
                <b>{{ page.excerpt[locale] }}</b>
                <i class="press-lines" />
              </section>
            </div>
          </div>
          <i class="folio-cut" />
          <small class="folio-no">{{
            String((active ?? 0) + 1).padStart(2, '0')
          }}</small>
        </div>
        <div
          class="page-probe"
          :style="{ top: sample - current.start + '%' }"
          aria-hidden="true" />
      </div>
      <div class="local-reading press-caps">
        <span>{{ words.offset }}</span>
        <b :aria-label="words.offset">{{ sample - current.start }} / 100</b>
      </div>
    </div>
    <div class="page-register">
      <button
        v-for="(page, i) in pages"
        :key="page.start"
        type="button"
        :class="{ current: active === i }"
        :aria-pressed="selected === i"
        v-on="{ ...controls(i), click: () => seek(page.start) }">
        <span class="register-label">{{ copy.page[i] }}</span>
        <b>{{ page.start }}<i>–</i>{{ page.end }}</b>
        <span class="register-excerpt">{{ page.excerpt[locale] }}</span>
      </button>
    </div>
    <div class="source-strip">
      <div class="press-caps source-heading">
        <span>{{ words.source }}</span>
        <b
          >{{ sample }} <span>/ {{ total }}</span></b
        >
      </div>
      <span class="lane-key press-caps"
        ><span>{{ copy.main }}</span
        ><span>{{ copy.sidebar }}</span></span
      >
      <div
        class="source-ruler"
        :class="{ sliding: selected === active && dragging }"
        :style="{ '--x': (sample / total) * 100 + '%' }">
        <span class="scale-grads" aria-hidden="true">
          <b
            v-for="tick in [0, 92, 186, total]"
            :key="tick"
            :style="{ left: (tick / total) * 100 + '%' }"
            >{{ tick }}</b
          >
        </span>
        <span class="source-lane main-run" aria-hidden="true">
          <i
            :style="{
              left: (current.start / total) * 100 + '%',
              width: ((current.end - current.start) / total) * 100 + '%',
            }" />
        </span>
        <span class="source-lane side-run" aria-hidden="true"
          ><i :style="{ width: (pages[0].sidebar / total) * 100 + '%' }"
        /></span>
        <span class="blade" aria-hidden="true" />
        <FigureRange
          full
          :model-value="sample"
          :max="total"
          :label="words.source"
          :value-text="sample + ' / ' + total"
          @update:model-value="seek($event, true)" />
      </div>
    </div>
  </div>
  <div class="fig-detail" aria-live="polite">
    <div class="fig-detail-body" :key="active ?? 0">
      <i class="i-ph-scissors" aria-hidden="true" />
      <div>
        <strong
          >{{ copy.page[active ?? 0] }} · {{ words.window }}
          {{ current.end - current.start }}</strong
        >
        <p>{{ detail }}</p>
        <p v-if="locale === 'en'">
          This page starts with “{{ current.excerpt.en }}”.
        </p>
        <p v-else>本页项目介绍从“{{ current.excerpt.zh }}”开始。</p>
      </div>
    </div>
  </div>
</template>
<style scoped>
.slice-bench {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  background: var(--sheet);
}
.slice-stage {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 1.35rem;
  padding: 2.4rem 1.4rem 1rem;
}
.folio-proof {
  width: clamp(9rem, 23vw, 13rem);
  aspect-ratio: 210/297;
  position: relative;
  isolation: isolate;
}
.folio-proof::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  transform: translate(-0.55rem, 0.2rem) rotate(-4deg);
  background: #cbcbcb;
  box-shadow: -3px 3px 0 #d6d6d657;
}
.folio {
  height: 100%;
  display: grid;
  grid-template-columns: 32% 1fr;
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.folio-side,
.folio-window {
  position: relative;
  min-width: 0;
  overflow: hidden;
}
.folio-side {
  background: #252525;
  color: #f7f7f7;
}
.folio-side-data,
.folio-manuscript {
  position: absolute;
  inset: var(--source-top) 0 auto;
  transition: top 0.56s cubic-bezier(0.35, 0, 0.2, 1);
}
.folio-side-data {
  height: 54%;
  padding: 26% 14% 0;
}
.folio-window {
  clip-path: inset(0 0 calc(100% - var(--clip-height)));
  transition: clip-path 0.56s ease;
}
.folio-manuscript {
  height: 100%;
}
.folio-manuscript section {
  position: absolute;
  inset-inline: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 10% 9% 4%;
}
.folio-cut {
  position: absolute;
  top: var(--clip-height);
  inset-inline: 32% 0;
  border-top: 1px dashed #6d6d6d;
  transition: top 0.56s ease;
}
.folio-side strong {
  display: block;
  font: 600 0.68rem var(--press-serif);
  margin-bottom: 0.65rem;
}
.folio-side span {
  display: block;
  font: 0.6rem var(--press-mono);
}
.folio-side i {
  display: block;
  width: 80%;
  margin: 3px 0 0.65rem;
  height: 2px;
  background: #d6d6d6;
}
.folio-side i:last-child {
  width: 65%;
}
.folio-manuscript span {
  display: block;
  font: 0.65rem/1.3 var(--press-mono);
  border-block-start: 2px solid;
  padding-top: 0.45rem;
}
.folio-manuscript b {
  display: block;
  margin: 0.85rem 0 0.7rem;
  font: 600 clamp(0.9rem, 2vw, 1.3rem)/1.25 var(--press-serif);
  overflow-wrap: anywhere;
}
.folio-manuscript i {
  flex: 1;
  opacity: 0.45;
  clip-path: polygon(
    0 0,
    100% 0,
    100% 39%,
    65% 39%,
    65% 43%,
    100% 43%,
    100% 92%,
    69% 92%,
    69% 100%,
    0 100%
  );
}
.folio-no {
  position: absolute;
  bottom: 4%;
  left: 6%;
  color: #f7f7f7;
  font: 0.6rem var(--press-mono);
}
.page-probe {
  z-index: 2;
  mix-blend-mode: difference;
  position: absolute;
  left: -0.6rem;
  right: -0.6rem;
  height: 1px;
  background: var(--hairline);
  box-shadow: 0 0 0 1px #5e5e5e33;
}
.page-probe::before,
.page-probe::after {
  content: '';
  position: absolute;
  inset: -3px auto auto 0;
  border: 4px solid transparent;
  border-left-color: var(--hairline);
}
.page-probe::after {
  left: auto;
  right: 0;
  rotate: 180deg;
}
.local-reading {
  display: flex;
  gap: 0.6rem;
  color: var(--plate-soft);
}
.local-reading b {
  color: var(--hairline);
}
.page-register {
  align-self: stretch;
  display: grid;
  align-content: center;
  grid-template-columns: minmax(0, 1fr);
  padding: 1rem clamp(1rem, 4vw, 2.6rem);
}
.page-register button {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.1rem 0.5rem;
  text-align: start;
  align-items: baseline;
  color: var(--type);
  padding: 0.7rem 0.2rem;
  border-block-end: 1px solid #31313136;
  background: transparent;
}
.page-register button.current {
  background: #262626;
  color: #fff;
  border-color: #262626;
}
.page-register button {
  padding-inline: 0.6rem;
  transition:
    background 0.2s,
    color 0.2s;
}
.register-label {
  font-size: 0.77rem;
}
.page-register b {
  font: normal clamp(1.5rem, 3.6vw, 2.4rem)/1.1 var(--press-serif);
  grid-column: 1;
  grid-row: 2;
}
.page-register b i {
  font-style: normal;
  margin-inline: 0.08em;
}
.page-register .current::after {
  content: '↙';
  font-size: 1.4rem;
  grid-column: 2;
  grid-row: 2;
  align-self: center;
}
.register-excerpt {
  font-size: 0.72rem;
  grid-column: 1/-1;
}
.source-strip {
  display: grid;
  grid-template-columns: minmax(6rem, 20%) auto minmax(0, 1fr);
  align-items: center;
  padding: 1.3rem 1.8rem 1.1rem;
  gap: 1.1rem;
  grid-column: 1/-1;
  background: light-dark(#e2e2e2, #2d2d2d);
  color: light-dark(#383838, #e3e3e3);
}
.source-heading {
  display: grid;
  gap: 0.2rem;
}
.source-heading b {
  font: normal 1.35rem var(--press-mono);
}
.source-heading b span {
  font-size: 0.75rem;
}
.source-ruler {
  position: relative;
  min-height: 3.5rem;
  display: grid;
  align-content: end;
  gap: 3px;
  cursor: ew-resize;
}
.source-ruler:has(:focus-visible) .blade::before {
  scale: 1.4;
}
.scale-grads {
  position: absolute;
  inset: 0 0 auto;
  height: 1.65rem;
  border-bottom: 1px solid currentColor;
  background: repeating-linear-gradient(
      90deg,
      currentColor 0 1px,
      transparent 1px 4%
    )
    left bottom / 100% 4px no-repeat;
}
.lane-key {
  display: grid;
  align-self: end;
  gap: 3px;
  text-align: end;
  font-size: 0.62rem;
  line-height: 0.62rem;
}
.scale-grads b {
  white-space: nowrap;
  position: absolute;
  top: -0.1rem;
  transform: translateX(-50%);
  font: 0.67rem var(--press-mono);
}
.scale-grads b:first-child {
  transform: none;
}
.scale-grads b:last-child {
  transform: translateX(-100%);
}
.source-lane {
  position: relative;
  display: block;
  height: 0.62rem;
  background: #92929237;
}
.source-lane i {
  position: absolute;
  height: 100%;
  background: light-dark(var(--key-ink), #c1c1c1);
}
.source-ruler:not(.sliding) :is(.main-run i, .blade) {
  transition:
    left 0.5s ease,
    width 0.5s ease;
}
.side-run i {
  background: light-dark(#555555, #a9a9a9);
}
.blade {
  position: absolute;
  left: var(--x);
  top: 1.25rem;
  bottom: -3px;
  width: 2px;
  background: currentColor;
  transform: translateX(-50%);
}
.blade::before {
  content: '';
  position: absolute;
  left: -4px;
  top: -3px;
  border-inline: 5px solid transparent;
  border-top: 6px solid currentColor;
}
@media (max-width: 540px) {
  .slice-stage {
    padding: 1.6rem 0.95rem 0.8rem;
    gap: 1.1rem;
  }
  .slice-bench {
    grid-template-columns: minmax(0, 1.22fr) minmax(0, 1fr);
  }
  .folio-proof {
    width: min(90%, 9rem);
  }

  .folio-manuscript b {
    font-size: 0.84rem;
  }
  .folio-side strong,
  .folio-manuscript span {
    font-size: 0.55rem;
  }
  .folio-side span {
    font-size: 0.51rem;
  }
  .page-register {
    padding: 0.65rem 0.65rem;
  }
  .page-register button {
    padding: 0.52rem 0;
  }
  .page-register b {
    font-size: 1.38rem;
  }
  .register-excerpt {
    font-size: 0.66rem;
  }
  .register-label,
  .local-reading {
    font-size: 0.65rem;
  }
  .local-reading {
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.1rem 0.4rem;
  }
  .source-strip {
    padding: 1.05rem 0.85rem;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.65rem;
  }
  .source-heading {
    grid-column: 1/-1;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  .source-heading b {
    font-size: 1rem;
  }
}
@media (max-width: 410px) {
  .slice-bench {
    grid-template-columns: 1fr;
  }
  .slice-stage {
    padding: 1.55rem 1rem 0.85rem;
  }
  .folio-proof {
    width: min(100%, 12.25rem);
  }
  .folio-manuscript b {
    font-size: 0.93rem;
    overflow-wrap: normal;
    word-break: normal;
    hyphens: auto;
  }
  .page-register {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    padding: 0 0.5rem;
  }
  .page-register button {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    border-block-end: 2px solid transparent;
    padding: 0.65rem 0.25rem;
    position: relative;
  }
  .page-register .current {
    border-color: var(--key-ink);
  }
  .page-register .current::after {
    content: none;
  }
  .page-register b {
    font-size: 1.2rem;
    white-space: nowrap;
  }
  .register-excerpt {
    display: none;
  }
}
</style>
