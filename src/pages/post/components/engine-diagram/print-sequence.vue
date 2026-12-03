<script setup lang="ts">
import '../template-figure/prepress.css'
import FigureRange from '../figure-range.vue'
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const inset = ref(false)
const thickness = ref(1)
const easeEdge = ref(false)
const measuredHeight = 1098.52
const contentHeight = 1097.55

const copyHeight = computed(
  () => measuredHeight - (inset.value ? 0 : 2 * thickness.value),
)

const spare = computed(() => copyHeight.value - contentHeight)

// Round down to the largest border the hundredth-pixel control can represent.
const maxBorder = Math.floor(((measuredHeight - contentHeight) / 2) * 100) / 100

function selectStroke(mode: boolean) {
  easeEdge.value = true
  inset.value = mode
}

function adjustWidth(width: number) {
  easeEdge.value = false
  thickness.value = width
}

function testLimit() {
  selectStroke(false)
  thickness.value = maxBorder
}

// Magnify the same four pixels in both modes so the boundaries are comparable.
function chartPosition(height: number) {
  return ((height - 1095.5) / 4) * 100 + '%'
}

const labels = {
  zh: {
    border: '边框',
    inset: '内描边',
    zoom: '页底局部放大',
    line: '生成复盘清单',
    trial: '试用最宽可用边框',
    width: '描边宽度',
    scale: '高度从正文区顶部算起',
    text: '正文下沿',
    limit: '副本可用高度',
    short: '最后一行超出',
    fits: '页底余下',
    blocked:
      '上下边框占用了正文空间，副本排不下预览的最后一行。分页签名变化，停止导出。',
    passed: '正文能完整排入副本。逐栏校验通过，浏览器可以调用',
  },
  en: {
    border: 'Border',
    inset: 'Inset stroke',
    zoom: 'Page bottom, enlarged',
    line: 'Prepare a review checklist',
    trial: 'Try the widest border that fits',
    width: 'Stroke width',
    scale: 'Heights from the top of the content area',
    text: 'End of content',
    limit: 'Space in print copy',
    short: 'Last line overflows by',
    fits: 'Page has room for',
    blocked:
      'The borders reduce the available height. The last line no longer fits, changing the pagination signature. Export stops here.',
    passed:
      'The last line fits in the print copy. Region checks pass, so the browser can call ',
  },
}

const copy = computed(() => labels[props.locale])
</script>

<template>
  <div class="figure-controls">
    <button type="button" :aria-pressed="!inset" @click="selectStroke(false)">
      {{ copy.border }}
    </button>
    <button type="button" :aria-pressed="inset" @click="selectStroke(true)">
      {{ copy.inset }}
    </button>
  </div>
  <div
    class="print-comparison press-table"
    :class="{ fits: spare >= 0, 'ease-edge': easeEdge }"
    :style="{
      '--content-line': chartPosition(contentHeight),
      '--print-copy-limit': chartPosition(copyHeight),
      '--print-ink-start': chartPosition(copyHeight - (inset ? thickness : 0)),
      '--ink-height': (thickness / 4) * 100 + '%',
    }">
    <div class="inspection press-mat">
      <div class="plot-heading">
        <i class="i-ph-magnifying-glass-plus" aria-hidden="true" /><strong>{{
          copy.zoom
        }}</strong>
      </div>
      <div class="cutaway">
        <div class="ruler" aria-hidden="true">
          <span
            v-for="height in [1096, 1097, 1098, 1099]"
            :key="height"
            :style="{ top: chartPosition(height) }"
            >{{ height }}</span
          >
        </div>
        <div class="paper-section" aria-hidden="true">
          <div class="paper-fill" />
          <div class="surplus" />
          <span class="stroke-band" />
          <b class="last-line">{{ copy.line }}</b>
          <span class="difference" />
          <span class="copy-edge"><i /></span>
          <span class="content-edge" />
        </div>
      </div>
      <small class="press-caps">{{ copy.scale }} · px</small>
    </div>
    <div class="result-slip">
      <div class="print-result" role="status" aria-atomic="true">
        <span class="result-heading">
          <i
            :class="spare >= 0 ? 'i-ph-check-circle' : 'i-ph-warning-circle'"
            aria-hidden="true" />
          {{ spare >= 0 ? copy.fits : copy.short }}
        </span>
        <strong
          ><span>{{ Math.abs(spare).toFixed(2) }}</span> px</strong
        >
        <p>
          {{ spare >= 0 ? copy.passed : copy.blocked
          }}<template v-if="spare >= 0">
            <code>print()</code>{{ locale === 'zh' ? '。' : '.' }}</template
          >
        </p>
      </div>
      <dl>
        <div>
          <dt>{{ copy.text }}</dt>
          <dd>{{ contentHeight }} px</dd>
        </div>
        <div>
          <dt>{{ copy.limit }}</dt>
          <dd>{{ copyHeight.toFixed(2) }} px</dd>
        </div>
      </dl>
    </div>
    <div class="thickness-strip">
      <div class="width-reading">
        <span class="press-caps">{{ copy.width }}</span>
        <b>{{ thickness.toFixed(2) }} px</b>
      </div>
      <FigureRange
        :model-value="thickness"
        @update:model-value="adjustWidth"
        :max="1"
        :step="0.01"
        :label="copy.width"
        :value-text="thickness + ' px'" />
      <button type="button" :aria-label="copy.trial" @click="testLimit">
        <i class="i-ph-crosshair-simple" aria-hidden="true" />
        <span
          >{{ copy.trial }} <b>{{ maxBorder }} px</b></span
        >
      </button>
    </div>
  </div>
</template>
<style scoped>
.print-comparison {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
  --result: #272727;
  background: var(--sheet);
}
.print-comparison.fits {
  --result: #333;
}
.inspection {
  display: grid;
  padding: 1.15rem clamp(1rem, 3vw, 1.85rem) 0.95rem;
  gap: 1.05rem;
  align-content: space-between;
}
.plot-heading {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
.plot-heading i {
  color: var(--hairline);
}
.plot-heading strong {
  font: normal 1.05rem var(--press-serif);
}
.inspection small {
  color: var(--plate-soft);
  letter-spacing: 0;
}
.cutaway {
  position: relative;
  display: grid;
  grid-template-columns: 2.6rem minmax(0, 1fr);
  gap: 0.7rem;
  height: 12rem;
}
.ruler {
  position: relative;
  font: 0.67rem var(--press-mono);
  color: var(--plate-soft);
  border-right: 1px solid currentColor;
  background: repeating-linear-gradient(
      0deg,
      currentColor 0 1px,
      transparent 1px 2.5%
    )
    right / 4px 100% no-repeat;
}
.ruler span {
  position: absolute;
  left: 0;
  transform: translateY(-50%);
}
.ruler span::after {
  content: '';
  position: absolute;
  left: 100%;
  top: 50%;
  width: 7px;
  border-top: 1px solid;
}
.paper-section {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  background: #292929;
  box-shadow: 4px 4px 0 #1b1b1b3d;
}
.paper-fill {
  position: absolute;
  inset: 0 0 auto;
  height: var(--print-copy-limit);
  background: var(--sheet);
}
.surplus {
  position: absolute;
  inset: var(--print-copy-limit) 0 0;
  background: repeating-linear-gradient(
    135deg,
    #b8b8b818 0 1px,
    transparent 1px 7px
  );
}
.last-line {
  position: absolute;
  right: 0;
  left: 0.8rem;
  bottom: calc(100% - var(--content-line));
  white-space: nowrap;
  z-index: 1;
  color: white;
  mix-blend-mode: difference;
  font: normal clamp(1.7rem, 4.4vw, 3.2rem)/0.95 var(--press-serif);
  letter-spacing: -0.04em;
  overflow: hidden;
}
.difference {
  position: absolute;
  inset-inline: 0;
  top: min(var(--print-copy-limit), var(--content-line));
  height: calc(
    max(var(--print-copy-limit), var(--content-line)) -
      min(var(--print-copy-limit), var(--content-line))
  );
  background: repeating-linear-gradient(
    135deg,
    #72727255 0 1px,
    #c3c3c390 1px 5px
  );
}
@property --print-copy-limit {
  syntax: '<percentage>';
  inherits: true;
  initial-value: 0%;
}
@property --print-ink-start {
  syntax: '<percentage>';
  inherits: true;
  initial-value: 0%;
}
.ease-edge {
  transition:
    --print-copy-limit 0.52s ease,
    --print-ink-start 0.52s ease;
}
.stroke-band {
  position: absolute;
  inset-inline: 0;
  top: var(--print-ink-start);
  height: var(--ink-height);
  background: #949494;
}
.copy-edge,
.content-edge {
  position: absolute;
  left: 0;
  right: 0;
}
.copy-edge {
  top: var(--print-copy-limit);
  border-bottom: 2px solid var(--result);
  z-index: 2;
}
.copy-edge i {
  position: absolute;
  right: 0;
  top: -4px;
  border-block: 5px solid transparent;
  border-right: 8px solid var(--result);
}
.content-edge {
  top: var(--content-line);
  border-bottom: 1px dashed #171717;
}
.result-slip {
  padding: clamp(1rem, 3vw, 1.8rem);
  align-self: center;
}
.print-result {
  color: var(--result);
}
.result-heading {
  font-size: 0.79rem;
  display: flex;
  align-items: center;
  gap: 0.3rem;
}
.print-result strong {
  display: block;
  font: normal 0.95rem var(--press-mono);
  margin: 0.1rem 0 0.6rem;
}
.print-result strong span {
  font: normal clamp(2.6rem, 6.5vw, 4.7rem)/1 var(--press-serif);
  letter-spacing: -0.06em;
}
.print-result p {
  font-size: 0.82rem;
  line-height: 1.55;
  margin: 0;
  color: var(--type);
}
.result-slip dl {
  margin: 1rem 0 0;
  display: grid;
  gap: 0.4rem;
}
.result-slip dl div {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.15rem 0.4rem;
  border-top: 1px solid #a8a8a8;
  padding-top: 0.3rem;
}
.result-slip dt {
  font-size: 0.67rem;
}
.result-slip dt::before {
  content: '';
  display: inline-block;
  vertical-align: middle;
  margin-right: 0.35rem;
  width: 0.9rem;
  border-top: 1px dashed currentColor;
}
.result-slip dl div:last-child dt::before {
  border-top: 2px solid;
}
.result-slip dd {
  margin: 0;
  font: 0.75rem var(--press-mono);
}
.thickness-strip {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 1rem;
  align-items: center;
  grid-column: 1/-1;
  color: light-dark(#191919, #e5e5e5);
  background: light-dark(#e2e2e2, #313131);
  padding: 0.45rem 1.15rem;
  --fig-ink: currentColor;
  --paper: light-dark(#e2e2e2, #313131);
  --rule: #a1a1a1;
}
.thickness-strip .width-reading {
  display: grid;
  gap: 0.08rem;
}
.thickness-strip .width-reading b {
  font: 0.9rem var(--press-mono);
}
.thickness-strip button {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: left;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.3rem 0.65rem;
  color: inherit;
  border: 1px solid #8f8f8f;
  background: transparent;
  font-size: 0.7rem;
}
.thickness-strip button b {
  white-space: nowrap;
}
@media (max-width: 570px) {
  .print-comparison {
    grid-template-columns: 1fr;
  }
  .inspection {
    gap: 0.75rem;
  }
  .cutaway {
    height: 9.2rem;
  }
  .result-slip {
    padding: 1rem;
  }
  .print-result {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 1.2rem;
    align-items: center;
  }
  .result-heading {
    grid-column: 1;
    grid-row: 1;
  }
  .print-result strong {
    grid-column: 1;
    grid-row: 2;
    margin: 0;
  }
  .print-result p {
    grid-column: 2;
    grid-row: 1/3;
  }
  .result-slip dl {
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin-top: 0.7rem;
  }
  .thickness-strip {
    grid-template-columns: 1fr 2fr;
    gap: 0.2rem 0.75rem;
  }
  .thickness-strip button {
    grid-column: 1/-1;
    justify-self: start;
    margin-bottom: 0.25rem;
  }
}
</style>
