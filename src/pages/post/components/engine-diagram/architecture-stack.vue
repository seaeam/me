<script setup lang="ts">
import { computed } from 'vue'
import { useFigureSelection } from '../use-figure-selection'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const { active, selected, controls } = useFigureSelection()

const rows = [
  {
    tone: 'teal',
    icon: 'i-ph-stack',
    parts: ['i-ph-file-code', 'i-ph-text-aa', 'i-ph-image'],
    width: '66%',
  },
  {
    tone: 'purple',
    icon: 'i-ph-tree-structure',
    parts: ['i-ph-brackets-curly', 'i-ph-columns', 'i-ph-paint-brush'],
    width: '83%',
  },
  {
    tone: 'green',
    icon: 'i-ph-files',
    parts: ['i-ph-ruler', 'i-ph-monitor', 'i-ph-printer'],
    width: '100%',
  },
]

const labels = {
  zh: {
    subtitle: '模板与正文在解释器汇合，各栏的断点由分页器计算。',
    overview: [
      '渲染路径',
      '模板决定布局，简历提供字段。屏幕预览与打印使用同一组分页区间。',
    ],
    layers: [
      [
        '模板与正文',
        '定义 · 字段 · 素材',
        'templateBinding 指向指定版本。简历快照提供正文、栏目顺序和外观，素材按 ID 取用。',
      ],
      [
        '节点解释器',
        'DeclarativeRenderer',
        'repeat 为每条经历提供 item，field 读取 item.title，sections 将章节送入各自的区域。',
      ],
      [
        '分页与输出',
        '测量 · 预览 · 打印',
        '各栏按最终宽度测出断点。预览据此裁剪，打印副本重新测量并核对同一组区间。',
      ],
    ],
  },
  en: {
    subtitle:
      'The renderer combines layout and content. The paginator finds the breaks.',
    overview: [
      'Rendering path',
      'The template supplies the layout and the résumé supplies its fields. Preview and print use the same page segments.',
    ],
    layers: [
      [
        'Template and content',
        'Definition · Fields · Assets',
        'templateBinding pins the version. The résumé snapshot supplies the text, section order and appearance. Images resolve by asset ID.',
      ],
      [
        'Node interpreter',
        'DeclarativeRenderer',
        'A repeat introduces an item, a field reads item.title, and sections routes each section into its assigned region.',
      ],
      [
        'Pagination and output',
        'Measure · Preview · Print',
        'The paginator measures each column at its final width. The preview clips those segments and the print copy checks them again.',
      ],
    ],
  },
}

const copy = computed(() => labels[props.locale])

const detail = computed(() =>
  active.value === null
    ? copy.value.overview
    : [copy.value.layers[active.value][0], copy.value.layers[active.value][2]],
)
</script>

<template>
  <p class="fig-subtitle">{{ copy.subtitle }}</p>
  <div class="layer-stack">
    <button
      v-for="(row, i) in rows"
      :key="row.tone"
      type="button"
      class="stack-row"
      :class="[
        'tone-' + row.tone,
        { muted: active !== null && active !== i, lit: active === i },
      ]"
      :style="{ '--layer-width': row.width }"
      :aria-pressed="selected === i"
      v-on="controls(i)">
      <span class="stage">
        <span class="plate">
          <svg
            viewBox="0 0 400 78"
            preserveAspectRatio="none"
            aria-hidden="true">
            <path
              d="M39 2H361Q365 2 367 6L397 71Q399 76 393 76H7Q1 76 3 71L33 6Q35 2 39 2Z"
              vector-effect="non-scaling-stroke" />
          </svg>
          <i :class="row.icon" aria-hidden="true" /><strong>{{
            copy.layers[i][0]
          }}</strong>
        </span>
      </span>
      <span class="related">
        <span class="symbols" aria-hidden="true">
          <span v-for="symbol in row.parts" :key="symbol"
            ><i :class="symbol"
          /></span>
        </span>
        <span>{{ copy.layers[i][1] }}</span>
      </span>
    </button>
  </div>
  <div
    class="fig-detail"
    :class="active !== null && 'tone-' + rows[active].tone"
    aria-live="polite">
    <div :key="active ?? 'overview'" class="fig-detail-body">
      <i
        :class="active === null ? 'i-ph-path' : rows[active].icon"
        aria-hidden="true" />
      <div>
        <strong>{{ detail[0] }}</strong>
        <p>{{ detail[1] }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.layer-stack {
  padding: 1.35rem 2.1rem 1.5rem;
}
.fig-detail {
  min-height: 5.8rem;
}
.stack-row {
  display: grid;
  position: relative;
  width: 100%;
  grid-template-columns: minmax(0, 2.35fr) minmax(0, 1fr);
  align-items: center;
  color: var(--tone);
  cursor: pointer;
  border: 0;
  padding: 0;
  background: none;
  transition:
    opacity 0.2s,
    filter 0.2s;
}
.stack-row + .stack-row {
  margin-top: 0.95rem;
}
.stage {
  display: grid;
  position: relative;
  place-items: center;
  min-width: 0;
}
.stage::after {
  content: '';
  position: absolute;
  left: 50%;
  right: 0;
  top: 50%;
  height: 1px;
  background: var(--stroke);
}
.stack-row + .stack-row .stage::before {
  content: '';
  position: absolute;
  bottom: 100%;
  height: 0.95rem;
  left: 50%;
  border-left: 1px solid var(--rule);
}
.plate {
  z-index: 1;
  display: flex;
  position: relative;
  justify-content: center;
  align-items: center;
  gap: 0.6rem;
  width: var(--layer-width);
  min-height: 4.75rem;
  padding: 0 7%;
  transition:
    transform 0.2s,
    filter 0.2s;
  isolation: isolate;
}
.plate svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: -1;
  overflow: visible;
}
.plate path {
  fill: var(--wash);
  stroke: var(--stroke);
}
.plate strong {
  color: var(--fig-ink);
  font-size: 0.94rem;
  font-weight: 550;
}
.plate i {
  font-size: 1.55rem;
  flex: none;
}
.related {
  display: grid;
  justify-items: start;
  gap: 0.28rem;
  margin-left: 0.65rem;
  text-align: start;
  font-size: 0.77rem;
  font-weight: 500;
}
.symbols {
  display: flex;
  gap: 0.28rem;
}
.symbols span {
  display: grid;
  place-items: center;
  width: 1.78rem;
  height: 1.78rem;
  border: 1px solid var(--stroke);
  background: var(--wash);
  border-radius: 0.4rem;
}
.stack-row.muted {
  opacity: 0.34;
  filter: grayscale(0.62);
}
.stack-row.lit .plate {
  transform: translateY(-2px) scale(1.016);
  filter: drop-shadow(0 6px 6px #0001);
}
.stack-row.lit .stage::after {
  background: var(--tone);
}
@media (max-width: 580px) {
  .layer-stack {
    padding: 1rem 0.8rem 1.25rem;
  }
  .stack-row {
    grid-template-columns: minmax(0, 1.85fr) minmax(0, 1fr);
  }
  .plate {
    width: calc(45% + var(--layer-width) * 0.55);
    min-height: 4rem;
    padding: 0 10%;
    gap: 0.3rem;
  }
  .plate i {
    font-size: 1.12rem;
  }
  .plate strong,
  .related {
    font-size: 0.76rem;
  }
  .symbols span {
    width: 1.4rem;
    height: 1.4rem;
  }
  .related {
    margin-left: 0.25rem;
    overflow-wrap: anywhere;
  }
}
</style>
