<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const committed = ref(false)

const copy = computed(
  () =>
    ({
      zh: {
        catalog: '公开目录',
        assets: '本批新增预览图',
        failed: '发布中断',
        done: '事务已提交',
        retry: '重试发布',
        reset: '回看中断',
        old: '原有 63 套',
        added: '本批 37 套',
        held: '12 张图已入库，公开目录仍是 63 套。',
        released: '74 张图已齐备，版本和目录一起提交，公开目录增至 100 套。',
      },
      en: {
        catalog: 'Public catalog',
        assets: 'New preview images',
        failed: 'Release interrupted',
        done: 'Transaction committed',
        retry: 'Retry release',
        reset: 'Revisit interruption',
        old: '63 existing',
        added: '37 additions',
        held: '12 images are in storage. Readers can still choose from 63 templates.',
        released:
          'All 74 images are ready. Committing the versions and entries together makes 100 templates available.',
      },
    })[props.locale],
)
</script>
<template>
  <div class="release-spread" :class="{ committed }">
    <div class="release-console">
      <small
        ><i :class="committed ? 'i-ph-check-circle' : 'i-ph-pause-circle'" />
        {{ committed ? copy.done : copy.failed }}</small
      >
      <div class="catalog-count">
        <span>{{ copy.catalog }}</span>
        <strong class="readout" aria-hidden="true"
          ><i class="count-reel"><b>63</b><b>100</b></i></strong
        >
      </div>
      <div class="asset-count">
        <span>{{ copy.assets }}</span><b class="mono"
          >{{ committed ? 74 : 12 }} / 74</b
        >
      </div>
      <button
        class="press"
        type="button"
        :aria-label="committed ? copy.reset : copy.retry"
        @click="committed = !committed">
        <i
          :class="
            committed ? 'i-ph-arrow-counter-clockwise' : 'i-ph-arrow-right'
          " />{{ committed ? copy.reset : copy.retry }}
      </button>
    </div>
    <div class="catalog-proof">
      <div class="catalog-tiles" aria-hidden="true">
        <i
          v-for="n in 100"
          :key="n"
          :class="{ addition: n > 63 }"
          :style="{
            '--delay':
              (n > 63
                ? Math.floor((n - 64) / 10) * 42 + ((n - 1) % 10) * 14
                : 0) + 'ms',
          }" />
      </div>
      <div class="tile-key">
        <span>{{ copy.old }}</span><span>{{ copy.added }}</span>
      </div>
    </div>
  </div>
  <p class="fig-detail system-note" role="status">
    {{ committed ? copy.released : copy.held }}
  </p>
</template>
<style scoped>
.release-spread {
  display: grid;
  grid-template-columns: 0.85fr 1.15fr;
}
.release-console {
  background: #191919;
  color: white;
  padding: clamp(1rem, 3.4vw, 2rem);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}
.release-console small {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font: 0.75rem var(--mono);
  color: #ddd;
}
.catalog-count {
  display: grid;
  gap: 0.3rem;
}
.catalog-count span,
.asset-count span {
  font-size: 0.84rem;
  color: #ccc;
}
.catalog-count strong {
  font-size: clamp(4rem, 8vw, 6rem);
  display: block;
  height: 1.05em;
  overflow: hidden;
}
.count-reel {
  display: grid;
  font-style: normal;
  transition: transform 0.65s var(--ease);
}
.count-reel b {
  line-height: 1.05;
  font-weight: inherit;
}
.committed .count-reel {
  transform: translateY(-50%);
}
.asset-count {
  display: grid;
  gap: 0.25rem;
}
.release-console .press {
  background: #fff;
  color: #171717;
  border: 1px solid white;
}
.catalog-proof {
  display: grid;
  place-content: center;
  gap: 1rem;
  padding: clamp(1rem, 3.5vw, 2rem);
  background-color: var(--surface);
  background-image: radial-gradient(var(--rule) 0.65px, transparent 0.8px);
  background-size: 10px 10px;
}
.catalog-tiles {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 4px;
  width: clamp(12rem, 31vw, 18rem);
}
.catalog-tiles i {
  aspect-ratio: 1.36;
  transform-origin: center bottom;
  background: var(--fig-ink);
  border: 1px solid var(--fig-ink);
  border-radius: 2px;
  position: relative;
}
.catalog-tiles i::after {
  content: '';
  position: absolute;
  inset: 26% 26% 40% 18%;
  border-block: 1px solid var(--paper);
  opacity: 0.58;
}
.catalog-tiles .addition {
  border-style: dashed;
  border-color: var(--fig-muted);
  background: var(--paper);
  transition:
    background 0.26s var(--delay),
    transform 0.4s var(--ease) var(--delay);
}
.catalog-tiles .addition::after {
  display: none;
}
.committed .addition {
  background: repeating-linear-gradient(
    -45deg,
    var(--fig-ink) 0 2px,
    var(--paper) 2px 4px
  );
  border-style: solid;
  animation: tile-release 0.42s var(--ease) var(--delay) both;
}
@keyframes tile-release {
  from {
    transform: perspective(100px) translateY(5px) rotateX(-65deg);
    opacity: 0.42;
  }
}
.tile-key {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.72rem;
}
.tile-key span::before {
  content: '';
  display: inline-block;
  width: 0.55rem;
  height: 0.55rem;
  margin-right: 0.3rem;
  background: var(--fig-ink);
}
.tile-key span:last-child::before {
  border: 1px dashed currentColor;
  background: transparent;
}
.committed .tile-key span:last-child::before {
  background: repeating-linear-gradient(
    -45deg,
    currentColor 0 1px,
    transparent 1px 3px
  );
}
@media (max-width: 500px) {
  .release-spread {
    grid-template-columns: 0.8fr 1fr;
  }
  .release-console,
  .catalog-proof {
    padding: 0.85rem;
  }
  .catalog-tiles {
    width: 100%;
    min-width: 0;
    gap: 2px;
  }
  .catalog-proof {
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .catalog-count strong {
    font-size: 3.4rem;
  }
  .tile-key {
    flex-wrap: wrap;
  }
}
</style>
