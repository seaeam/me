<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from 'vue'
import home from '@content/home.md?live-issues'
import MarkdownBody from '@/components/markdown-body/index.vue'
import { site } from '@/lib/site'
import InternshipClock from './components/internship-clock/index.vue'
import ProductKeyboard from './components/product-keyboard/index.vue'
import SantaHat from './components/santa-hat/index.vue'

const internshipStart = Date.parse('2026-11-24T00:00:00+08:00')

const article = useTemplateRef('article')
const clockAnchor = shallowRef<HTMLElement | null>(null)
const christmas = ref(false)
const elapsed = ref(-1)
let timer: number

function tick() {
  window.clearTimeout(timer)
  if (document.hidden) return

  const now = Date.now()
  const beijing = now + 8 * 3_600_000
  const monthDay = new Date(beijing).toISOString().slice(5, 10)

  christmas.value = monthDay >= '12-18' || monthDay === '01-01'

  elapsed.value = Math.floor((now - internshipStart) / 1000)
  timer = window.setTimeout(tick, 1000 - (now % 1000))
}

onMounted(() => {
  clockAnchor.value = article.value!.querySelector('[data-internship]')
  tick()
  document.addEventListener('visibilitychange', tick)
})

onUnmounted(() => {
  window.clearTimeout(timer)
  document.removeEventListener('visibilitychange', tick)
})
</script>

<template>
  <article ref="article" class="home-page reading-column">
    <h1 class="slide-enter" :aria-label="site.name">
      {{ site.name }}
      <SantaHat v-if="christmas" />
    </h1>
    <MarkdownBody :content="home" live-issues>
      <template #productKeys="{ html }">
        <ProductKeyboard :html="html" />
      </template>
    </MarkdownBody>
    <Teleport v-if="clockAnchor && elapsed >= 0" :to="clockAnchor">
      <InternshipClock :seconds="elapsed" />
    </Teleport>
  </article>
</template>

<style>
.home-page > h1 {
  position: relative;
}
:where(.home-page) .markdown-section > :nth-child(1) {
  --stage: 1;
}
:where(.home-page) .markdown-section > :nth-child(2) {
  --stage: 2;
}
:where(.home-page) .markdown-section > :nth-child(3) {
  --stage: 3;
}
:where(.home-page) .markdown-section p {
  line-height: 1.95;
}
.home-page p:has([data-internship]:not(:empty)) {
  display: flex;
  align-items: center;
  gap: 0.28em;
  white-space: nowrap;
}
.home-page p:has([data-internship]) a {
  flex: none;
}
.home-page [data-internship] {
  display: flex;
  min-width: 0;
}
@media (max-width: 359px) {
  .home-page [data-internship]:not(:empty) {
    margin-right: -0.75rem;
  }
}
@media (max-width: 319px) {
  .home-page p:has([data-internship]:not(:empty)) {
    flex-wrap: wrap;
  }
}
:where(.home-page) .markdown-section .home-label {
  white-space: nowrap;
}
:where(.home-page) .markdown-section .home-label i {
  width: 1.1em;
  height: 1.1em;
  margin-inline-end: 0.4em;
  vertical-align: -0.15em;
  opacity: 0.8;
}
:where(.home-page) .markdown-section ul:has(> li > .home-label) {
  display: grid;
  gap: 0.35rem;
  padding: 0;
  list-style: none;
}
:where(.home-page) .markdown-section li:has(> .home-label) {
  display: grid;
  grid-template-columns: 5.25rem minmax(0, 1fr);
  column-gap: 0.5rem;
  margin: 0;
  word-break: keep-all;
}
:where(.home-page) .markdown-section img[src$='/converge.png'],
:where(.home-page) .markdown-section img[src$='/mediastorm.svg'],
:where(.home-page) .markdown-section img[src^='/media/social/'][src$='.svg'] {
  filter: var(--dot-filter);
}
:where(.home-page) .markdown-section ul:has(img) {
  padding: 0;
  list-style: none;
}
:where(.home-page) .markdown-section ul:has(img) > li {
  margin: 0;
}
:where(.home-page) .markdown-section h2 {
  margin: 2.1rem 0 0.55rem;
  color: var(--prose);
  font-size: 1rem;
  font-weight: 500;
}
:where(.home-page) .markdown-section ul:has(img[src^='/media/social/']) {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
  margin: 0;
}
:where(.home-page) .markdown-section a:has(img[src^='/media/social/']) {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding-block: 0.15rem;
}
:where(.home-page) .markdown-section img[src^='/media/social/'] {
  width: 1.05rem;
  height: 1.05rem;
  object-fit: contain;
}
</style>
