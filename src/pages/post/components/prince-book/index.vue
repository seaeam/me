<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import PrinceSunrise from '../prince-sunrise/index.vue'
import type { BlogLocale } from '@/features/posts/read-posts'
import { cue } from './cues'
import { playhead, ease, duration, journey, needsFrame } from './timing'

const props = defineProps<{ locale: BlogLocale }>()

const root = useTemplateRef('root')
const screen = useTemplateRef('screen')
const text = useTemplateRef('text')
const reading = ref(false)
const caption = useTemplateRef('caption')
const film = useTemplateRef('film')
const surface = useTemplateRef('surface')
const state = ref<'reading' | 'loading' | 'ready' | 'failed'>('reading')
const phone = ref(false)
const chapterCount = ref(0)
const pictures = ref<'loading' | 'ready' | 'failed'>('loading')
const retry = ref(0)

function turnTo(event: Event) {
  const select = event.currentTarget as HTMLSelectElement
  const index = Number(select.value) - 1
  const chapter = text.value?.querySelectorAll('h2')[index]

  if (!chapter) return

  chapter.tabIndex = -1
  chapter.focus({ preventScroll: true })
  chapter.scrollIntoView({ behavior: 'instant' })
  select.value = ''
}

function mountStory() {
  if (!window.WebGL2RenderingContext) return

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const theme = matchMedia('(prefers-color-scheme: dark)')
  const stage = screen.value!
  const section = root.value!
  const canvas = surface.value!
  const art = stage.querySelector<HTMLElement>('.prince-art')!
  let book: ReturnType<typeof import('./controller').mountBook> | undefined
  let frame = 0
  let origin = 0
  let height = 1
  let dirty = true
  let previous = 0
  let elapsed = 0
  let t = 0
  let active = true
  let visible = true
  let night = false

  const staticView = () =>
    reading.value || reduced.matches || state.value === 'failed'

  function paint(now: number) {
    frame = 0
    if (dirty) update()
    if (!visible || document.hidden || !book || t <= 0.12 || staticView())
      return

    elapsed += Math.min(50, now - previous) / 1000
    previous = now
    book.paint(t, elapsed, night)
    if (needsFrame(t)) frame = requestAnimationFrame(paint)
  }

  function wake() {
    if (
      !frame &&
      visible &&
      !document.hidden &&
      (dirty || (t > 0.12 && book)) &&
      !staticView()
    )
      frame = requestAnimationFrame(paint)
  }

  function scroll() {
    dirty = true
    wake()
  }

  function update() {
    dirty = false
    if (staticView()) {
      art.removeAttribute('data-cloud-rest')
      stage.style.removeProperty('--recede')
      stage.style.removeProperty('--title-visibility')
      stage.style.removeProperty('--beyond')

      return
    }

    t = playhead(Math.max(0, (window.scrollY - origin) / height))

    const shift = ease(t, 0, 1)

    const { travel, chapter, progress, bookVisible, filmVisible } = journey(t)

    const words = caption.value!
    const index = t >= 14 && t < 68 ? chapter : -1

    const beat = index >= 0 ? cue(index, progress, props.locale) : undefined
    const label = beat?.text ?? ''

    if (words.textContent !== label || words.dataset.page !== String(index)) {
      words.dataset.page = String(index)
      words.textContent = label
      words.dataset.place = beat?.place ?? 'foot'
    }

    words.style.opacity = String(beat?.alpha ?? 0)

    const dusk =
      (((t > 19.81 && t < 24.8) || (t > 31.71 && t < 45.86)) &&
        beat?.place !== 'foot') ||
      (index === 26 && progress > 0.655) ||
      (index === 23 && progress > 0.134 && progress < 0.755) ||
      (index === 1 && progress > 0.247 && progress < 0.358) ||
      (index === 13 && progress > 0.136 && progress < 0.46)

    if (words.hasAttribute('data-dusk') !== dusk)
      words.toggleAttribute('data-dusk', dusk)

    art.toggleAttribute('data-cloud-rest', travel === 1)
    stage.style.setProperty('--beyond', String(travel))
    stage.style.setProperty(
      '--title-visibility',
      shift > 0.68 ? 'hidden' : 'visible',
    )
    stage.style.setProperty('--recede', String(shift))

    const showBook = bookVisible && state.value === 'ready'

    if (canvas.hidden === showBook) canvas.hidden = !showBook
    if (film.value!.hidden === filmVisible) film.value!.hidden = !filmVisible
  }

  function sync() {
    night =
      getComputedStyle(art).getPropertyValue('--night-opacity').trim() === '1'
    section.classList.toggle('animated', !staticView())
    height = stage.clientHeight || 1
    origin = section.getBoundingClientRect().top + window.scrollY
    book?.resize()
    update()
    wake()
  }

  const stopReading = watch(
    reading,
    (show) => {
      sync()
      if (show) {
        text.value?.focus({ preventScroll: true })
        text.value?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
      }
    },
    { flush: 'post' },
  )

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  })

  observer.observe(stage)

  const preferences = new MutationObserver(sync)

  preferences.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })

  const size = new ResizeObserver(sync)

  size.observe(stage)

  function fail() {
    if (!active) return

    state.value = 'failed'
    book?.dispose()
    book = undefined
    sync()
  }

  async function load() {
    sync()
    if (reduced.matches || book || state.value === 'loading') return

    state.value = 'loading'
    try {
      const { mountBook } = await import('./controller')

      if (!active) return

      book = mountBook(
        canvas,
        film.value!,
        night,
        () => {
          state.value = 'ready'
          sync()
        },
        fail,
      )
      wake()
    } catch (error) {
      console.error(error)
      fail()
    }
  }

  window.addEventListener('scroll', scroll, { passive: true })
  document.addEventListener('visibilitychange', wake)
  reduced.addEventListener('change', load)
  theme.addEventListener('change', sync)
  canvas.addEventListener('webglcontextlost', fail)
  void load()

  return () => {
    active = false
    stopReading()
    state.value = 'reading'
    reading.value = false
    section.classList.remove('animated')
    art.removeAttribute('data-cloud-rest')
    stage.style.removeProperty('--recede')
    stage.style.removeProperty('--title-visibility')
    stage.style.removeProperty('--beyond')
    window.removeEventListener('scroll', scroll)
    document.removeEventListener('visibilitychange', wake)
    reduced.removeEventListener('change', load)
    theme.removeEventListener('change', sync)
    canvas.removeEventListener('webglcontextlost', fail)
    size.disconnect()
    observer.disconnect()
    preferences.disconnect()

    cancelAnimationFrame(frame)
    book?.dispose()
  }
}

let dispose: (() => void) | undefined

onMounted(() => {
  if (!window.matchMedia) return

  const compact = matchMedia(
    '(max-width: 767.98px), (pointer: coarse) and (max-height: 540px)',
  )

  const switchMode = () => {
    phone.value = compact.matches
  }

  switchMode()
  compact.addEventListener('change', switchMode)

  const stop = watch(
    [phone, retry],
    async ([mobile], _, cleanup) => {
      if (mobile) {
        const area = text.value!

        let active = true
        let remove: (() => void) | undefined

        cleanup(() => {
          active = false
          remove?.()
        })
        chapterCount.value = area.querySelectorAll('h2').length
        pictures.value = 'loading'
        try {
          const { illustrate } = await import('./reader')

          if (!active) return

          remove = illustrate(area, props.locale)
          pictures.value = 'ready'
        } catch {
          if (active) pictures.value = 'failed'
        }

        return
      }

      const unmount = mountStory()

      if (unmount) cleanup(unmount)
    },
    { immediate: true, flush: 'post' },
  )

  dispose = () => {
    compact.removeEventListener('change', switchMode)
    stop()
  }
})
onUnmounted(() => dispose?.())
</script>
<template>
  <div
    class="folio"
    ref="root"
    :class="{ 'folio-reader': phone }"
    :style="phone ? undefined : { '--length': duration + 1 }">
    <div class="folio-screen" ref="screen">
      <PrinceSunrise class="post-header" :locale="locale">
        <slot />
        <button
          v-if="!phone && state === 'ready'"
          type="button"
          class="folio-mode"
          @click="reading = !reading">
          {{
            locale === 'zh'
              ? reading
                ? '观看动画'
                : '阅读全文'
              : reading
                ? 'Watch animation'
                : 'Read full text'
          }}
        </button>
      </PrinceSunrise>
      <template v-if="!phone">
        <canvas class="folio-film" ref="film" aria-hidden="true" hidden />
        <canvas class="folio-book" ref="surface" aria-hidden="true" hidden />
        <p ref="caption" class="folio-caption" aria-hidden="true"></p>
        <p v-if="state === 'loading'" role="status">
          {{ locale === 'en' ? 'Opening the book…' : '正在打开书页…' }}
        </p>
      </template>
    </div>
    <p v-if="!phone && state === 'failed'" role="status">
      {{
        locale === 'en'
          ? 'The animation could not load. Read the story below.'
          : '动画未能加载，可继续阅读下方正文。'
      }}
    </p>
    <div class="folio-index" v-if="phone && chapterCount">
      <select
        :aria-label="locale === 'zh' ? '章节目录' : 'Chapters'"
        @change="turnTo">
        <option value="" disabled selected>
          {{ locale === 'zh' ? '章节目录' : 'Chapters' }}
        </option>
        <option v-for="n in chapterCount" :key="n" :value="n">
          {{ locale === 'zh' ? '第 ' + n + ' 章' : 'Chapter ' + n }}
        </option>
      </select>
    </div>
    <p v-if="phone && pictures !== 'ready'" role="status" class="folio-notice">
      <template v-if="pictures === 'loading'">{{
        locale === 'zh' ? '正在载入插图…' : 'Loading illustrations…'
      }}</template>
      <template v-else>
        {{
          locale === 'zh'
            ? '插图加载失败，仍可阅读全文。'
            : 'Illustrations could not load. You can still read the story.'
        }}
        <button type="button" @click="retry++">
          {{ locale === 'zh' ? '重试' : 'Retry' }}
        </button>
      </template>
    </p>
    <div class="folio-text" ref="text" tabindex="-1"><slot name="text" /></div>
  </div>
</template>
<style src="./folio.css"></style>
