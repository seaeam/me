<script setup lang="ts">
import FigureRange from '../figure-range.vue'
import { computed } from 'vue'
import { museumProjects } from '../staggered-record/projects'

const props = defineProps<{
  locale: 'zh' | 'en'
  binding: string
  candidate: string
  editorName: string
  previewName: string
}>()

const reveal = defineModel<number>({ required: true })

const copies = computed(() => [
  { binding: props.binding, name: props.editorName },
  { binding: props.candidate, name: props.previewName },
])

const splitLabel = computed(() => {
  const percent = Math.round(reveal.value)

  return props.locale === 'zh'
    ? `候选 ${percent}% · 编辑器 ${100 - percent}%`
    : `Candidate ${percent}% · Editor ${100 - percent}%`
})
</script>
<template>
  <div class="comparison" :style="{ '--cut': reveal + '%' }">
    <div class="proof-legend">
      <span>{{ locale === 'zh' ? '候选预览' : 'Candidate' }}</span><span>{{
        locale === 'zh' ? '编辑器' : 'Editor'
      }}</span>
    </div>
    <div class="proof-stack">
      <div class="proof-underlay" aria-hidden="true"></div>
      <div class="proof-pages" aria-hidden="true">
        <div
          v-for="(page, i) in copies"
          :key="i"
          class="proof"
          :class="{
            candidate: i === 1,
            staggered: page.binding === candidate,
          }">
          <header>
            <i class="i-ph-book-open" /><strong>{{
              locale === 'zh' ? '项目经历' : 'Projects'
            }}</strong>
          </header>
          <div
            v-for="item in museumProjects"
            :key="item.id"
            class="proof-entry">
            <small>{{ item.date }}</small>
            <Transition v-if="item.id === 'loans'" name="proof-field">
              <b :key="page.name">{{ page.name }}</b>
            </Transition>
            <b v-else>{{ item.name[locale] }}</b>
            <i /><i />
          </div>
          <Transition name="proof-field">
            <code :key="page.binding">{{ page.binding }}</code>
          </Transition>
        </div>
      </div>
      <div class="split-guide" aria-hidden="true"><b>‹ ›</b></div>
      <FigureRange
        v-model="reveal"
        :max="100"
        full
        :label="locale === 'zh' ? '拖动对照版式' : 'Drag to compare layouts'"
        :value-text="splitLabel" />
    </div>
    <span class="proof-hint"
      ><i class="i-ph-arrows-left-right" />{{
        locale === 'zh'
          ? '拖动分界线，对照两份版式'
          : 'Drag the divider to compare layouts'
      }}</span
    >
  </div>
</template>
<style scoped>
.comparison {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.85rem;
  padding: 1.25rem clamp(1rem, 3.6vw, 2.5rem);
  color: var(--fig-ink);
  background: var(--surface);
  background-image: radial-gradient(var(--rule) 0.8px, transparent 0.8px);
  background-size: 10px 10px;
}
.proof-legend,
.proof-stack {
  width: min(100%, 17rem);
}
.proof-legend {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font: 0.72rem var(--mono);
}
.proof-legend::before,
.proof-legend::after {
  content: '';
  width: 6px;
  height: 6px;
  background: var(--fig-ink);
}
.proof-legend::after {
  background: transparent;
  border: 1px solid;
}
.proof-legend span:first-child {
  margin-right: auto;
}
.proof-stack {
  position: relative;
  isolation: isolate;
}
.proof-underlay {
  position: absolute;
  inset: 2px 0 -2px;
  background: #eee;
  border: 1px solid #bbb;
  transform: rotate(-2deg);
  box-shadow: 0 8px 14px -8px #0005;
}
.proof-pages {
  display: grid;
  position: relative;
  border: 1px solid #777;
  background: #fff;
}
.proof {
  grid-area: 1/1;
  padding: 1rem 1.1rem 0.75rem;
  background: #fff;
  color: #161616;
}
.proof.candidate {
  color: #fff;
  background: #242424;
  clip-path: inset(0 calc(100% - var(--cut)) 0 0);
}
.proof header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  line-height: 1.2;
  padding-bottom: 0.6rem;
  border-bottom: 2px solid;
}
.proof header strong {
  font-size: 1.1rem;
}
.proof-entry {
  position: relative;
  margin: 0.7rem 0 0;
  padding-left: 0.5rem;
  border-left: 2px solid;
  width: calc(100% - 28px);
  display: grid;
  gap: 0.15rem;
  line-height: 1.23;
  transition: transform 0.5s var(--ease);
}
.staggered .proof-entry:nth-of-type(2) {
  transform: translateX(28px);
}
.staggered .proof-entry:nth-of-type(2)::before {
  content: '28 px';
  position: absolute;
  left: -30px;
  top: 50%;
  width: 28px;
  border-bottom: 1px solid currentColor;
  font: 8px/1.35 var(--mono);
  text-align: center;
  white-space: nowrap;
  opacity: 0.8;
}
.proof-entry small {
  font: 0.57rem var(--mono);
  opacity: 0.74;
}
.proof-field-enter-active {
  animation: fig-reveal 0.35s var(--ease);
}
.proof-field-leave-active {
  display: none;
}
.proof-entry b {
  font-size: 0.87rem;
}
.proof-entry i {
  width: 85%;
  height: 1px;
  background: currentColor;
  opacity: 0.36;
}
.proof-entry i:last-child {
  width: 55%;
}
.proof code {
  display: block;
  margin-top: 0.85rem;
  font: 0.59rem var(--mono);
}
.split-guide {
  position: absolute;
  top: 0;
  bottom: 0;
  left: clamp(0%, var(--cut), 100%);
  border-left: 1px dashed #999;
}
.split-guide b {
  display: grid;
  place-items: center;
  position: absolute;
  bottom: 9%;
  left: -0.92rem;
  width: 1.8rem;
  height: 1.8rem;
  border: 1px solid #888;
  border-radius: 50%;
  line-height: 1;
  font-size: 1rem;
  color: #111;
  background: #fff;
  box-shadow: 0 2px 6px #0003;
}
.proof-stack:has(input:focus-visible) {
  outline: 2px solid currentColor;
  outline-offset: 5px;
}
.proof-hint {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.73rem;
  color: var(--fig-muted);
}
@media (forced-colors: active) {
  .proof.candidate {
    border-right: 2px solid CanvasText;
  }
  .split-guide {
    border-color: Highlight;
  }
}
</style>
