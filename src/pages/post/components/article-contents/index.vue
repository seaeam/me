<script setup lang="ts">
import { ref } from 'vue'
import type { BlogHeading } from '@/lib/markdown-content'

defineProps<{
  headings: BlogHeading[]
  label: string
}>()

const display = ref<'closed' | 'preview' | 'pinned'>('closed')
const trigger = ref<HTMLButtonElement>()

function preview(event: PointerEvent) {
  if (event.pointerType === 'mouse' && display.value === 'closed')
    display.value = 'preview'
}

function endPreview() {
  if (display.value === 'preview') display.value = 'closed'
}

function closeWithKeyboard() {
  display.value = 'closed'
  trigger.value?.focus()
}

defineExpose({ preview, endPreview })
</script>

<template>
  <nav
    class="article-contents"
    :aria-label="label"
    @pointerenter="preview"
    @pointerleave="endPreview"
    @keydown.esc="closeWithKeyboard">
    <button
      ref="trigger"
      type="button"
      :aria-label="label"
      :title="label"
      aria-controls="post-heading-links"
      :aria-expanded="display !== 'closed'"
      @pointerenter="preview"
      @click="display = display === 'pinned' ? 'closed' : 'pinned'">
      <span class="i-ri-menu-2-fill" aria-hidden="true" />
    </button>
    <ul
      id="post-heading-links"
      :aria-hidden="display === 'closed'"
      :inert="display === 'closed'">
      <li
        v-for="heading in headings"
        :key="heading.id"
        :style="{ '--heading-level': heading.level }">
        <a :href="'#' + heading.id" @click="display = 'closed'">
          {{ heading.text }}
        </a>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.article-contents {
  display: none;
}
@media screen and (min-width: 1024px) {
  .article-contents {
    position: fixed;
    z-index: 2;
    inset: 90px auto 0 20px;
    display: flex;
    flex-direction: column;
    width: 200px;
    overflow: hidden;
    font-size: 0.8em;
  }
}
@media screen and (min-width: 1280px) {
  .article-contents {
    width: 300px;
  }
}
button {
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  margin-inline: 0.5rem;
  border: 1px solid transparent;
  border-radius: 0.25rem;
  background: transparent;
  color: #828789;
  font-size: 1.125rem;
  line-height: 1.75rem;
  transition: color 0.4s ease;
}
button[aria-expanded='true'],
button:focus-visible {
  color: inherit;
}
button:focus-visible {
  outline-offset: -1px;
}
button span {
  width: 1em;
  height: 1em;
}
ul {
  height: 100%;
  margin: 0.25rem 0 0;
  padding: 0 0 1.25rem;
  overflow-y: auto;
  border-radius: 0.25rem;
  list-style: none;
  opacity: 0.75;
  transition: opacity 0.7s ease;
}
ul[aria-hidden='false'] {
  opacity: 1;
}
ul[aria-hidden='true'] {
  opacity: 0;
}
li {
  padding-inline-start: calc(max(1, var(--heading-level) - 1) * 0.8rem);
  margin-block: 0.5em;
  line-height: 1.5;
}
a {
  border-bottom: 1px solid #7d7d7d4d;
  color: var(--heading);
  text-decoration: none;
  opacity: 0.75;
  transition:
    opacity 0.2s ease,
    border-color 0.3s ease;
}
a:is(:hover, :focus-visible) {
  border-color: currentColor;
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  a,
  button,
  ul {
    transition: none;
  }
}
</style>
