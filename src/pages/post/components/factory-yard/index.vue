<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { worldSeed } from '@/components/cqupt-campus/kernel/world-seed'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const campus = ref(false)
const seed = ref('')

const mapUrl = computed(
  () =>
    (campus.value ? '/cqupt-campus/' : '/factory-yard/') +
    '?lang=' +
    props.locale +
    (campus.value ? '&seed=' + seed.value : ''),
)

const frameUrl = ref(mapUrl.value)
const mounted = ref(false)

// The prerendered frame reserves its space before the client loads the map.
onMounted(() => {
  mounted.value = true
})

function showCampus(show: boolean) {
  if (show && !seed.value) seed.value = worldSeed()

  campus.value = show
  frameUrl.value = mapUrl.value
  frame.value?.scrollIntoView?.({ block: 'center' })
}

const frame = ref<HTMLIFrameElement>()

function syncLocale() {
  frame.value?.contentWindow?.postMessage(
    {
      type: campus.value ? 'campus-locale' : 'yard-locale',
      locale: props.locale,
    },
    window.location.origin,
  )
}

watch(() => props.locale, syncLocale)

defineExpose({ showCampus })
</script>

<template>
  <figure class="yard-figure">
    <iframe
      :key="frameUrl"
      ref="frame"
      loading="lazy"
      :src="mounted ? frameUrl : undefined"
      @load="syncLocale"
      :title="
        campus
          ? locale === 'zh'
            ? '重庆邮电大学校园地图'
            : 'CQUPT campus map'
          : locale === 'zh'
            ? 'Factory Yard 互动地图'
            : 'Factory Yard interactive map'
      " />
    <figcaption>
      <span v-if="campus"
        >{{
          locale === 'zh' ? '重庆邮电大学 · 南山校园' : 'CQUPT · Nanshan campus'
        }}
        ·
        <button type="button" @click="showCampus(false)">
          {{ locale === 'zh' ? '切回 Factory Yard' : 'Back to Factory Yard' }}
        </button></span
      >
      <span v-else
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
figcaption button {
  color: inherit;
  font: inherit;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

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
