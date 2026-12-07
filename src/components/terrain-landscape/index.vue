<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import factoryOpening from '@/assets/terrain/factory-opening.webp'
import { landscapeCamera } from './camera'
import { buildTerrain, isWater, type Scene } from './scene'
import { factoryRenderer } from './factory-renderer'
import { terrainMotion } from './motion'
import { terrainPainter } from './paint'

const props = defineProps<{ scene: Scene; footer?: boolean }>()
const surface = useTemplateRef('surface')
const opening = useTemplateRef('opening')
// Opening print from factoryPainter at 390 × 170, DPR 2, with the camera at rest.
const phone = '(max-width: 1024px) and (pointer: coarse)'
let dispose: (() => void) | undefined

onMounted(() => {
  if (!window.IntersectionObserver || !window.ResizeObserver) return

  const canvas = surface.value!
  const ctx = canvas.getContext('2d')

  if (!ctx) return

  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false
  let frame = 0
  let last: number | undefined
  let camera = terrainMotion()
  let seconds = 0
  let lastX = NaN
  let lastY = NaN
  let lastReveal = -1
  let focal = 1
  let compactRiver = false
  let phoneFactory = false
  let factory: ReturnType<typeof factoryRenderer> | undefined
  let geometryKey = ''
  let paint: ReturnType<typeof terrainPainter> | undefined

  function tick(now: number) {
    frame = requestAnimationFrame(tick)

    if (factory && !factory.ready) {
      factory.paint(0, 0, 0, 0)
      last = undefined

      return
    }

    const delta = last === undefined ? 0 : now - last

    if (last !== undefined && delta < (props.scene === 'basin' ? 32 : 15.5))
      return

    last = now
    seconds += delta / 1000

    const { panX, panY, phase, reveal, arrival } = camera.advance(
      phoneFactory && lastReveal < 1 ? Math.min(delta, 50) : delta,
      props.scene,
    )

    const particles =
      props.scene === 'factory' ||
      isWater(props.scene) ||
      (props.scene === 'canyon' && !compactRiver)

    // 镜头静止后，刻线场景无需重绘；水面粒子仍随时间闪动。
    const shift = landscapeCamera(
      panX - lastX,
      panY - lastY,
      props.scene === 'basin',
    )

    const movement = ((Math.abs(shift.x) + Math.abs(shift.y)) * focal) / 5.68

    if (!particles && reveal === lastReveal && movement < 0.2) return

    lastX = panX
    lastY = panY
    lastReveal = reveal

    const surfaceTime = compactRiver ? phase * 2.6 : particles ? seconds : phase

    paint?.(surfaceTime, panX, panY, reveal, arrival)
  }

  function refresh() {
    cancelAnimationFrame(frame)
    if (!visible || document.hidden || !paint) return

    if (motion.matches) {
      paint(0, 0, 0, 1)
    } else {
      last = undefined
      frame = requestAnimationFrame(tick)
    }
  }

  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight

    if (!visible || !width || !height) return

    const ratio = Math.min(window.devicePixelRatio || 1, 2)

    const key = [props.scene, width, height, ratio].join('/')

    if (key !== geometryKey) {
      factory?.dispose()
      factory = undefined
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)

      phoneFactory = props.scene === 'factory' && matchMedia(phone).matches
      if (props.scene === 'factory') {
        factory = factoryRenderer(
          ctx!,
          width,
          height,
          ratio,
          phoneFactory ? (opening.value ?? undefined) : undefined,
        )
        paint = factory.paint
        compactRiver = false
      } else {
        const terrain = buildTerrain(
          props.scene,
          width,
          height,
          ratio,
          props.footer,
        )

        focal = terrain.focal
        compactRiver = terrain.compactRiver
        paint = terrainPainter(ctx!, terrain)
      }

      geometryKey = key
      lastReveal = -1
    }

    refresh()
  }

  function move(event: PointerEvent) {
    if (
      !visible ||
      motion.matches ||
      (event.pointerType === 'touch' && !compactRiver)
    )
      return

    if (props.scene === 'harbour') {
      const rect = canvas.getBoundingClientRect()
      const x = (event.clientX - rect.left) / rect.width
      const y = (event.clientY - rect.top) / rect.height

      if (x >= 0 && x <= 1 && y >= 0 && y <= 1)
        camera.point(2 * x - 1, 2 * y - 1)

      return
    }

    camera.point(
      (event.clientX / window.innerWidth) * 2 - 1,
      (event.clientY / window.innerHeight) * 2 - 1,
    )
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) {
      camera.enter()
      lastReveal = -1
      resize()
    } else refresh()
  })

  const size = new ResizeObserver(resize)

  intersection.observe(canvas)
  size.observe(canvas)

  const stop = watch(
    () => props.scene,
    () => {
      camera = terrainMotion()
      seconds = 0
      resize()
    },
    { flush: 'post' },
  )

  window.addEventListener('pointermove', move, { passive: true })

  motion.addEventListener('change', refresh)
  document.addEventListener('visibilitychange', refresh)
  dispose = () => {
    stop()
    factory?.dispose()
    cancelAnimationFrame(frame)
    size.disconnect()
    intersection.disconnect()
    window.removeEventListener('pointermove', move)
    motion.removeEventListener('change', refresh)
    document.removeEventListener('visibilitychange', refresh)
  }
})
onUnmounted(() => dispose?.())
</script>

<template>
  <canvas
    ref="surface"
    class="terrain-landscape"
    :data-scene="props.scene"
    aria-hidden="true">
    <picture v-if="props.scene === 'factory'">
      <source :media="phone" :srcset="factoryOpening" />
      <img
        ref="opening"
        alt=""
        fetchpriority="high"
        src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" />
    </picture>
  </canvas>
</template>

<style>
.terrain-landscape {
  position: absolute;
  z-index: -1;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.terrain-landscape:is(
  [data-scene='summit'],
  [data-scene='basin'],
  [data-scene='canyon'],
  [data-scene='harbour'],
  [data-scene='factory']
) {
  filter: var(--dot-filter);
}
.post-header .terrain-landscape[data-scene='canyon'] {
  filter: grayscale(1) var(--canyon-inversion, invert(0));
}
:root[data-theme='dark'] {
  --canyon-inversion: invert(1);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
    --canyon-inversion: invert(1);
  }
}
@media (max-width: 640px) {
  .post-header .terrain-landscape {
    inset: auto 0 0;
    height: clamp(7rem, 31vw, 11rem);
  }
}
@media screen and (max-width: 767px) {
  .blog-post .post-header:has([data-scene='canyon']) {
    padding-bottom: clamp(7.5rem, 40vw, 12.75rem);
  }
  .post-header .terrain-landscape[data-scene='canyon'] {
    inset: 0;
    height: 100%;
  }
}
@media (min-width: 1024px) {
  #app:has(.article-contents button[aria-expanded='true']) .terrain-landscape {
    mask-image: linear-gradient(to right, transparent 0 215px, #000 37%);
  }
}
@media print {
  .terrain-landscape {
    display: none;
  }
}
</style>
