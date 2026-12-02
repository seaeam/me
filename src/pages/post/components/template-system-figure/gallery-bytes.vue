<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()

const samples = [
  {
    label: { zh: '桌面', en: 'Desktop' },
    icon: 'i-ph-monitor',
    size: '1365 × 900',
    count: 9,
    original: 1765686,
    thumbnail: 347360,
  },
  {
    label: { zh: '窄屏', en: 'Narrow screen' },
    icon: 'i-ph-device-mobile',
    size: '390 × 844',
    count: 2,
    original: 392382,
    thumbnail: 91068,
  },
]

const selected = ref(samples[0])
const bytes = computed(() => new Intl.NumberFormat(props.locale))

const rows = computed(() => [
  {
    label: props.locale === 'en' ? 'Original previews' : '原预览图',
    value: selected.value.original,
  },
  {
    label: props.locale === 'en' ? 'Card thumbnails' : '卡片小图',
    value: selected.value.thumbnail,
  },
])

const reduction = computed(() =>
  ((1 - selected.value.thumbnail / selected.value.original) * 100).toFixed(1),
)
</script>
<template>
  <div
    class="figure-controls"
    role="group"
    :aria-label="locale === 'en' ? 'Choose a viewport' : '选择测量视口'">
    <button
      v-for="sample in samples"
      :key="sample.size"
      type="button"
      :aria-label="sample.label[locale]"
      :aria-pressed="selected.size === sample.size"
      @click="selected = sample">
      <i :class="sample.icon" aria-hidden="true" />{{ sample.label[locale] }}
    </button>
  </div>
  <div class="bytes-chart" aria-live="polite">
    <p class="chart-sample">
      {{ selected.size }}
      {{
        locale === 'en'
          ? `viewport · ${selected.count} images in or near view`
          : `视口 · 附近 ${selected.count} 张图`
      }}
    </p>
    <dl>
      <div v-for="row in rows" :key="row.label" class="bar-row">
        <dt>{{ row.label }}</dt>
        <dd>
          <span>{{ bytes.format(row.value) }} B</span>
          <span class="bar-track" aria-hidden="true">
            <span
              :style="{ width: (row.value / selected.original) * 100 + '%' }" />
          </span>
        </dd>
      </div>
    </dl>
    <p class="chart-total">
      <template v-if="locale === 'en'"
        ><strong>{{ reduction }}%</strong> fewer image bytes
        downloaded</template
      >
      <template v-else
        >少下载 <strong>{{ reduction }}%</strong> 的图片字节</template
      >
    </p>
  </div>
</template>

<style scoped>
.bytes-chart {
  padding: 1.1rem 1.5rem 1.35rem;
}
.chart-sample,
.chart-total,
dl,
dd {
  margin: 0;
}
.chart-sample {
  color: var(--fig-muted);
  font-size: 0.84rem;
}
dl {
  display: grid;
  gap: 0.98rem;
  margin-block: 1.1rem;
}
.bar-row {
  display: grid;
  grid-template-columns: 4.8em 1fr;
  gap: 0.5rem;
  align-items: end;
}
dt {
  padding-bottom: 0.1em;
  font-size: 0.9rem;
}
dd {
  font-size: 0.86rem;
  font-variant-numeric: tabular-nums;
}
.bar-track {
  display: block;
  margin-top: 0.25rem;
  background: var(--surface);
}
.bar-track > span {
  display: block;
  height: 0.78rem;
  background: var(--post-sky);
}
.bar-row:first-child .bar-track > span {
  background: repeating-linear-gradient(
    135deg,
    var(--fig-muted) 0 2px,
    transparent 2px 5px
  );
}
.chart-total {
  font-size: 0.92rem;
}
.chart-total strong {
  color: var(--post-sky);
  font-variant-numeric: tabular-nums;
}
@media (max-width: 580px) {
  .bytes-chart {
    padding-inline: 1rem;
  }
}
@media (forced-colors: active) {
  .bar-track > span {
    box-sizing: border-box;
    border: 2px solid CanvasText;
  }
}
</style>
