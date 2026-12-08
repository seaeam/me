<script setup lang="ts">
import { computed, onMounted, onUnmounted, useTemplateRef } from 'vue'
import { flightFrames, groups, palettes, scarfWindow } from './layers'
import { followPointer } from './motion'
import type { BlogLocale } from '@/features/posts/read-posts'

const props = defineProps<{ locale: BlogLocale }>()

const description = computed(() =>
  props.locale === 'en'
    ? 'Wearing his crown, the little prince sits in a chair beside a baobab on B 612. His rose rests under glass at his feet as he watches the sunrise over the clouds. A golden ribbon circles the asteroid. A biplane crosses the sky. In the foreground, pawprints lead to a fox sitting at the edge of a rose garden.'
    : '戴着皇冠的小王子斜坐在 B 612 的猴面包树旁，脚边是玻璃罩里的玫瑰。他望着云海里的日出。金色星环绕过脚下，双翼飞机飞过远空。近处的草坡上，一串爪印通向玫瑰园边坐着的狐狸。',
)

const scarfFrame = {
  left: (100 * scarfWindow.x) / 288 + '%',
  top: (100 * scarfWindow.y) / 348 + '%',
  width: (100 * scarfWindow.width) / 288 + '%',
  height: (100 * scarfWindow.height) / 348 + '%',
  '--frames': scarfWindow.frames,
}

// Clusters follow the same diagonal as the etched Milky Way.
const glints = Array.from({ length: 24 }, (_, i) => {
  const u = (i + 0.75) / 28

  const v =
    0.29 -
    0.37 * u +
    0.043 * Math.sin(u * 8.2 + 0.5) +
    0.011 * Math.sin(i * 2.7)

  return {
    left: u * 100 + '%',
    top: v * 100 + '%',
    '--glint-size': (i % 5 === 0 ? 7 : 2 + (i % 4)) + 'px',
    '--phase': u * 3.7 - 4.8 * (i % 2) + 's',
  }
})

const art = useTemplateRef('art')
const opening = useTemplateRef('opening')
let headerSize: ResizeObserver | undefined
let disposeScene: (() => void) | undefined

onMounted(async () => {
  const nav = opening.value
    ?.closest('.site-body')
    ?.querySelector('.site-header')

  if (nav && opening.value) {
    const header = opening.value
    const compact = window.matchMedia('(max-width: 767.98px)')

    const fit = () =>
      header.style.setProperty(
        compact.matches ? '--compact-nav-height' : '--wide-nav-height',
        nav.getBoundingClientRect().height + 'px',
      )

    fit()
    headerSize = new ResizeObserver(fit)
    headerSize.observe(nav)
  }

  if (!window.CanvasRenderingContext2D) return

  const { mountSunrise } = await import('./scene')

  if (art.value) {
    const stopPainting = mountSunrise(art.value)
    const stopMotion = followPointer(art.value)

    disposeScene = () => {
      stopMotion()
      stopPainting()
    }
  }
})

onUnmounted(() => {
  headerSize?.disconnect()
  disposeScene?.()
})
</script>

<template>
  <header ref="opening" class="prince-opening">
    <div class="prince-stage">
      <div ref="art" class="prince-art" role="img" :aria-label="description">
        <div
          v-for="palette in palettes"
          :key="palette"
          class="prince-palette"
          :data-palette="palette"
          aria-hidden="true">
          <div v-for="group in groups" :key="group[0]" :data-group="group[0]">
            <div class="prince-air">
              <template v-for="layer in group" :key="layer">
                <div
                  v-if="layer === 'scarf'"
                  class="prince-scarf"
                  :style="scarfFrame">
                  <canvas data-scene="b612" data-layer="scarf"></canvas>
                </div>
                <div v-else-if="layer === 'river'" class="prince-starband">
                  <canvas data-scene="b612" data-layer="river"></canvas>
                  <i
                    v-for="(glint, i) in glints"
                    :key="i"
                    class="prince-glint"
                    :style="glint"></i>
                </div>
                <div
                  v-else-if="layer === 'birds'"
                  class="prince-flight-strip"
                  :style="{ '--frames': flightFrames }">
                  <canvas data-scene="b612" data-layer="birds"></canvas>
                </div>
                <canvas v-else data-scene="b612" :data-layer="layer"></canvas>
                <canvas
                  v-if="layer === 'cloud-sea'"
                  class="prince-cloud-wind"
                  data-layer="cloud-wind"
                  hidden></canvas>
              </template>
            </div>
          </div>
        </div>
      </div>
      <div class="prince-title">
        <slot />
      </div>
    </div>
  </header>
</template>

<style src="./sunrise.css"></style>
<style src="./motion.css"></style>
