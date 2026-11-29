<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const step = ref(0)

const html = computed(() =>
  step.value === 3 ? '<p><strong>Button</strong></p>' : '<p>Button</p>',
)

const labels = {
  zh: {
    actors: ['协作者的编辑器', '发起人的编辑器', '发起人的预览'],
    timeline: '远端更新先送达的一次时序',
    pause: '停顿 300 ms',
    signals: ['本地加粗', 'yjs-update', 'getHTML()'],
    routes: [
      '协作者在本地编辑',
      '协作者发给发起人',
      '发起人的编辑器写回表单，供预览读取',
    ],
    mirror: '表单里的 projectInfo',
    actions: ['加粗 Button', '送达更新', '经过 300 ms', '重新演示'],
    notes: [
      '两端的项目介绍都是 Button，表单保存着同一段文字的 HTML。',
      '协作者选中的 Button 已经加粗。此时发起人的编辑器仍显示普通文字。',
      '发起人的编辑器应用 Yjs 更新，Button 随之加粗。预览还在读旧 HTML。',
      '编辑停顿 300 ms 后，编辑器把最新 HTML 写回表单。预览读到 strong 标签，Button 也变粗了。',
    ],
  },
  en: {
    actors: ['Guest editor', 'Host editor', 'Host preview'],
    timeline: 'One delivery order, with the remote update arriving first',
    pause: '300 ms pause',
    signals: ['Apply bold', 'yjs-update', 'getHTML()'],
    routes: [
      'Edit in the guest editor',
      'Guest to host',
      'Host editor to the form read by the preview',
    ],
    mirror: 'projectInfo in the form',
    actions: ['Bold Button', 'Deliver update', 'Let 300 ms elapse', 'Replay'],
    notes: [
      'Both editors show Button in plain text. The form holds the HTML for that paragraph.',
      'Button is bold in the guest editor. The host still sees plain text.',
      'The host editor applies the Yjs update and displays Button in bold. The preview still reads the old HTML.',
      'After a 300 ms pause, the editor writes the latest HTML to the form. The preview reads the strong element and renders Button in bold.',
    ],
  },
}

const copy = computed(() => labels[props.locale])
</script>

<template>
  <div class="collab-stage">
    <div class="seq-actors">
      <div
        v-for="(actor, i) in copy.actors"
        :key="i"
        class="seq-actor"
        :class="['tone-teal', 'tone-purple', 'tone-blue'][i]">
        <span class="pane-label">{{ actor }}</span>
        <output>
          <strong v-if="step > i" class="inserted">Button</strong>
          <span v-else>Button</span>
        </output>
      </div>
    </div>
    <ol class="seq-events" role="list" :aria-label="copy.timeline">
      <li
        v-for="(signal, i) in copy.signals"
        :key="i"
        :aria-current="step === i + 1 ? 'step' : undefined"
        :class="{ delivered: step > i }">
        <span class="seq-signal">
          <small v-if="i === 2" class="seq-pause">{{ copy.pause }}</small>
          <span class="seq-label">{{ signal }}</span>
          <span class="seq-arrow" aria-hidden="true" />
        </span>
        <span class="sr-only">{{ copy.routes[i] }}</span>
      </li>
    </ol>
    <div class="mirror-readout" :class="{ 'mirror-current': step === 3 }">
      <span class="pane-label">{{ copy.mirror }}</span>
      <code>{{ html }}</code>
    </div>
  </div>
  <div class="collab-footer">
    <p aria-live="polite">{{ copy.notes[step] }}</p>
    <button
      type="button"
      class="fig-action"
      @click="step = (step + 1) % copy.actions.length">
      <i
        :class="step === 3 ? 'i-ph-arrow-counter-clockwise' : 'i-ph-play'"
        aria-hidden="true" />{{ copy.actions[step] }}
    </button>
  </div>
</template>

<style scoped>
.seq-actors {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.seq-actor {
  display: grid;
  align-content: space-between;
  justify-items: center;
  gap: 0.3rem;
  margin-inline: 3px;
  padding: 0.5rem 0.2rem;
  border-block-start: 2px solid var(--stroke);
  background: var(--wash);
  text-align: center;
}
.seq-events {
  position: relative;
  isolation: isolate;
  margin: 0;
  padding: 0.65rem 0;
  list-style: none;
  background-image: linear-gradient(var(--rule) 55%, transparent 0);
  background-size: 1px 6px;
  background-repeat: repeat-y;
  background-position: center;
}
.seq-events::before,
.seq-events::after {
  content: '';
  position: absolute;
  inset-block: 0;
  left: calc(100% / 6);
  border-left: 1px dashed var(--rule);
  z-index: -1;
}
.seq-events::after {
  left: calc(100% * 5 / 6);
}
.seq-events li {
  color: var(--fig-muted);
}
.seq-events li.delivered {
  color: var(--fig-ink);
}
.seq-events li[aria-current='step'] {
  color: var(--teal);
  font-weight: 600;
}
.seq-signal {
  display: grid;
  align-content: center;
  gap: 3px;
  width: calc(100% / 3);
  min-height: 2.65rem;
  margin-left: calc(100% / 6);
}
.seq-events li:last-child .seq-signal {
  margin-left: 50%;
}
.seq-label {
  justify-self: center;
  font: 0.76rem/1.4 monospace;
}
.seq-pause {
  justify-self: center;
  font-size: 0.7rem;
  color: var(--fig-muted);
}
.seq-actor strong {
  font-weight: 700;
}
.seq-arrow {
  position: relative;
  border-bottom: 1px solid currentColor;
}
.seq-arrow::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: -3px;
  width: 6px;
  height: 6px;
  border: solid currentColor;
  border-width: 1px 1px 0 0;
  transform: rotate(45deg);
}
.seq-events li:first-child .seq-arrow {
  width: 50%;
  height: 0.6rem;
  border: solid currentColor;
  border-width: 1px 1px 1px 0;
}
.seq-events li:first-child .seq-arrow::after {
  left: 0;
  transform: rotate(-135deg);
}
</style>
