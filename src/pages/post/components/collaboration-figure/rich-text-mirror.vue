<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const step = ref(0)

const html = computed(() =>
  step.value === 3 ? '<p><strong>Button</strong></p>' : '<p>Button</p>',
)

const copy = computed(() =>
  props.locale === 'en'
    ? {
        editors: ['Collaborator’s editor', 'Host editor'],
        mirror: 'HTML for the preview',
        actions: [
          'Bold Button',
          'Deliver update',
          'Let 300 ms elapse',
          'Replay',
        ],
        notes: [
          'Both editors start with the same paragraph.',
          'The collaborator has applied the bold mark locally.',
          'The peer has applied the Yjs update. The HTML mirror still holds the earlier paragraph.',
          'After a pause in editing, the mirror includes the bold mark.',
        ],
      }
    : {
        editors: ['协作者的编辑器', '发起人的编辑器'],
        mirror: '预览读取的 HTML',
        actions: ['加粗 Button', '送达更新', '经过 300 ms', '重新演示'],
        notes: [
          '两端从同一段项目介绍开始。',
          '协作者的编辑器已经加粗选中的文字。',
          '发起人已应用 Yjs 更新，HTML 镜像暂时保留上一版。',
          '输入停顿后，写回的 HTML 里也有了加粗标记。',
        ],
      },
)
</script>
<template>
  <div class="collab-stage">
    <div class="collab-pair">
      <template v-for="(label, i) in copy.editors" :key="i">
        <i
          v-if="i"
          class="i-ph-arrow-right collab-wire"
          :class="{ 'wire-live': step === 2 }"
          aria-hidden="true" />
        <div class="collab-pane" :class="i ? 'tone-purple' : 'tone-teal'">
          <span class="pane-label"
            ><i class="i-ph-text-b" aria-hidden="true" />{{ label }}</span
          >
          <output
            ><strong v-if="step > i" class="inserted">Button</strong
            ><span v-else>Button</span></output
          >
        </div>
      </template>
    </div>
    <div class="mirror-readout" :class="{ 'mirror-current': step === 3 }">
      <span class="pane-label"
        ><i class="i-ph-code" aria-hidden="true" />{{ copy.mirror }}</span
      >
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
