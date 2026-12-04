<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const mapUrl = computed(() => '/factory-yard/?lang=' + props.locale)
const initialUrl = mapUrl.value
const frame = ref<HTMLIFrameElement>()

function syncLocale() {
  frame.value?.contentWindow?.postMessage(
    { type: 'yard-locale', locale: props.locale },
    window.location.origin,
  )
}

watch(() => props.locale, syncLocale)
</script>

<template>
  <figure class="yard-figure">
    <iframe
      ref="frame"
      loading="lazy"
      :src="initialUrl"
      @load="syncLocale"
      :title="
        locale === 'zh'
          ? 'Factory Yard 互动地图'
          : 'Factory Yard interactive map'
      " />
    <figcaption>
      <span
        >Factory Yard ·
        <a href="https://github.com/Khalidabdi1/factory">Khalid Abdi</a></span
      >
      <a :href="mapUrl" target="_blank" rel="noopener">
        {{ locale === 'zh' ? '在新窗口打开地图' : 'Open map in a new window' }}
        <i class="i-ph-arrow-up-right" aria-hidden="true" />
      </a>
    </figcaption>
  </figure>
</template>

<style scoped>
.yard-figure {
  width: min(96rem, calc(100vw - 2rem));
  margin: 1.25rem 0 1.5rem 50%;
  transform: translateX(-50%);
}
iframe {
  display: block;
  width: 100%;
  height: clamp(32rem, 75svh, 64rem);
  border: 0;
  border-radius: 1rem;
}
figcaption {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
  margin: 0.5rem 0.3rem 0;
  font-size: 0.8rem;
}
figcaption a {
  text-underline-offset: 0.2em;
}
figcaption i {
  display: inline-block;
  vertical-align: middle;
}
@media (max-width: 600px) {
  .yard-figure {
    width: calc(100vw - 1rem);
  }
  iframe {
    height: clamp(28rem, 70svh, 40rem);
  }
}
</style>
