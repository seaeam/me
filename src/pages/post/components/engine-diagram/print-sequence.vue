<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const inset = ref(false)
const measuredHeight = 1098.52
const contentHeight = 1097.55
const copyHeight = computed(() => measuredHeight - (inset.value ? 0 : 2))
const spare = computed(() => copyHeight.value - contentHeight)

// Magnify the same four pixels in both modes so the boundaries are comparable.
function chartPosition(height: number) {
  return ((height - 1095.5) / 4) * 100 + '%'
}

const labels = {
  zh: {
    border: '1 px 边框',
    inset: '内描边',
    zoom: '页底局部放大',
    scale: '高度从正文区顶部算起',
    text: '正文下沿',
    limit: '副本可用高度',
    short: '最后一行超出',
    fits: '页底余下',
    blocked:
      '上下边框各占 1 px，副本排不下预览的最后一行。分页签名变化，停止导出。',
    passed: '内描边不占正文空间。逐栏校验通过，浏览器可以调用',
  },
  en: {
    border: '1 px border',
    inset: 'Inset stroke',
    zoom: 'Page bottom, enlarged',
    scale: 'Heights from the top of the content area',
    text: 'End of content',
    limit: 'Space in print copy',
    short: 'Last line overflows by',
    fits: 'Page has room for',
    blocked:
      'The top and bottom borders take 1 px each. The last line no longer fits, changing the pagination signature. Export stops here.',
    passed:
      'The inset stroke leaves the content area intact. Region checks pass, so the browser can call',
  },
}

const copy = computed(() => labels[props.locale])
</script>

<template>
  <div class="figure-controls">
    <button type="button" :aria-pressed="!inset" @click="inset = false">
      {{ copy.border }}
    </button>
    <button type="button" :aria-pressed="inset" @click="inset = true">
      {{ copy.inset }}
    </button>
  </div>
  <div
    class="print-comparison"
    :class="{ fits: inset }"
    :style="{
      '--content-line': chartPosition(contentHeight),
      '--copy-limit': chartPosition(copyHeight),
    }">
    <div class="plot-heading">
      <span
        ><i class="i-ph-magnifying-glass-plus" aria-hidden="true" />{{
          copy.zoom
        }}</span
      >
      <small>{{ copy.scale }}</small>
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
        <div class="difference" />
        <div class="content-end" />
      </div>
      <dl>
        <div class="content-line">
          <dt>{{ copy.text }}</dt>
          <dd>{{ contentHeight }} px</dd>
        </div>
        <div class="copy-limit">
          <dt>{{ copy.limit }}</dt>
          <dd>{{ copyHeight.toFixed(2) }} px</dd>
        </div>
      </dl>
    </div>
    <div class="print-result" role="status" aria-atomic="true">
      <i
        :class="inset ? 'i-ph-check-circle' : 'i-ph-warning-circle'"
        aria-hidden="true" />
      <div>
        <strong
          >{{ inset ? copy.fits : copy.short }}
          {{ Math.abs(spare).toFixed(2) }} px</strong
        >
        <p>
          {{ inset ? copy.passed : copy.blocked
          }}<template v-if="inset">
            &nbsp;<code>print()</code
            >{{ locale === 'zh' ? '。' : '.' }}</template
          >
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.print-comparison {
  --accent: var(--red);
  --paper-width: 63%;
  --ruler-width: 2.7rem;
}
.print-comparison.fits {
  --accent: var(--teal);
}
.plot-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.15rem 1rem;
  margin: 1.2rem 1.5rem 0.6rem;
}
.plot-heading span {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  font-weight: 550;
}
.plot-heading i,
.plot-heading small {
  color: var(--fig-muted);
}
.plot-heading small {
  font-size: 0.76rem;
}
.cutaway {
  position: relative;
  height: 10rem;
  margin: 0 1.5rem 1rem;
  isolation: isolate;
  background-image: radial-gradient(var(--rule) 0.75px, transparent 0.9px);
  background-size: 11px 11px;
}
.paper-section {
  position: absolute;
  inset: 0 auto 0 var(--ruler-width);
  width: calc(var(--paper-width) - var(--ruler-width));
}
.paper-fill {
  position: absolute;
  inset: 0 0 auto;
  height: var(--copy-limit);
  border-inline: 1px solid var(--rule);
  background: linear-gradient(to bottom, transparent, var(--surface) 18%);
}
.difference {
  position: absolute;
  inset-inline: 0;
  top: min(var(--content-line), var(--copy-limit));
  bottom: calc(100% - max(var(--content-line), var(--copy-limit)));
  background: repeating-linear-gradient(
    -45deg,
    transparent 0 4px,
    color-mix(in srgb, var(--accent) 24%, transparent) 4px 5px
  );
}
.ruler span {
  position: absolute;
  inset-inline-start: 0;
  transform: translateY(-50%);
  color: var(--fig-muted);
  font: 0.7rem/1 monospace;
}
.content-end {
  position: absolute;
  inset: 0 12% calc(100% - var(--content-line)) 9%;
  border-bottom: 2px solid var(--fig-muted);
  background: linear-gradient(
    transparent,
    color-mix(in srgb, var(--fig-muted) 12%, transparent)
  );
}
.cutaway dl {
  margin: 0;
}
.cutaway dl > div {
  --line-ink: var(--fig-muted);
  position: absolute;
  inset-inline: 0;
  display: grid;
  grid-template-columns: calc(var(--paper-width) + 1.2rem) 1fr;
  align-content: center;
  transform: translateY(-50%);
  line-height: 1.25;
}
.cutaway dl > div::before {
  content: '';
  position: absolute;
  left: var(--ruler-width);
  top: 50%;
  width: calc(var(--paper-width) - var(--ruler-width) + 0.5rem);
  border-top: 1px dashed var(--line-ink);
}
.cutaway dt,
.cutaway dd {
  grid-column: 2;
  margin: 0;
}
.cutaway dt {
  font-size: 0.79rem;
  color: var(--fig-muted);
}
.cutaway dd {
  font:
    550 0.95rem/1.4 'DM Mono',
    monospace;
  color: var(--line-ink);
}
.cutaway .content-line {
  top: var(--content-line);
}
.cutaway dl .copy-limit {
  --line-ink: var(--accent);
  top: var(--copy-limit);
}
.cutaway .copy-limit::before {
  border-top: 2px solid var(--line-ink);
}
.print-result {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  border-top: 1px solid var(--rule);
  padding: 0.9rem 1.5rem 1rem;
}
.print-result > i {
  flex: none;
  margin-top: 0.2em;
  color: var(--accent);
}
.print-result strong {
  color: var(--accent);
  font-size: 0.9rem;
  font-weight: 550;
}
.print-result p {
  margin: 0.2rem 0 0;
  color: var(--fig-muted);
  font-size: 0.84rem;
}
@media (max-width: 580px) {
  .print-comparison {
    --paper-width: 46%;
    --ruler-width: 2.1rem;
  }
  .plot-heading,
  .cutaway {
    margin-inline: 1rem;
  }
  .plot-heading {
    display: grid;
  }
  .print-result {
    padding-inline: 1rem;
  }
}
</style>
