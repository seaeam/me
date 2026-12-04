<script setup lang="ts">
import { computed, ref } from 'vue'
import { loanRegister } from '../staggered-record/projects'
import BindingProof from './binding-proof.vue'
import { useFigureTransition } from './use-figure-transition'

const props = defineProps<{ locale: 'zh' | 'en' }>()

const labels = {
  zh: {
    preview: '预览候选',
    apply: '应用模板',
    rename: '改项目名',
    undo: '撤销换版',
    editor: '编辑器快照',
    name: '馆际借展登记',
    stale: '正文已经改动，重新预览后才能应用。',
    ready: '候选预览已按当前正文排版，可以应用。',
    applied: '模板绑定已写入，正文沿用编辑器里的内容。',
    undone: '已恢复原版绑定，项目名取自当前正文。',
    edited: '项目名已写入正文。',
  },
  en: {
    preview: 'Preview candidate',
    apply: 'Apply template',
    rename: 'Rename project',
    undo: 'Undo switch',
    editor: 'Editor snapshot',
    name: 'Intermuseum Loan Register',
    stale: 'The content has changed. Refresh the preview before applying.',
    ready:
      'The candidate preview matches the current content and can be applied.',
    applied: 'The template binding was written. The editor keeps its content.',
    undone: 'The original binding is back. The project keeps its current name.',
    edited: 'The edited project name was written to the content.',
  },
}

const copy = computed(() => labels[props.locale])
const candidate = 'staggered-record@1'
const applied = ref(false)
const renamed = ref(false)
const previewRenamed = ref(false)
const reveal = ref(57)
const transition = useFigureTransition()
const stale = computed(() => renamed.value !== previewRenamed.value)
const note = ref<'ready' | 'applied' | 'undone' | 'edited' | 'stale'>('ready')
const binding = computed(() => (applied.value ? candidate : 'default@3'))

const name = computed(() =>
  renamed.value ? copy.value.name : loanRegister[props.locale],
)

const previewName = computed(() =>
  previewRenamed.value ? copy.value.name : loanRegister[props.locale],
)

function moveDivider(to: number) {
  const from = reveal.value

  if (from === to) {
    transition.stop()

    return
  }

  transition.play((progress) => {
    reveal.value = from + (to - from) * progress
  })
}

function dragDivider(value: number) {
  transition.stop()
  reveal.value = value
}

function preview() {
  previewRenamed.value = renamed.value
  moveDivider(100)
  note.value = 'ready'
}

function apply() {
  if (stale.value || applied.value) return

  applied.value = true
  moveDivider(0)
  note.value = 'applied'
}

function rename() {
  renamed.value = !renamed.value
  note.value = !applied.value && stale.value ? 'stale' : 'edited'
}

function undo() {
  applied.value = false
  moveDivider(0)
  note.value = 'undone'
}
</script>
<template>
  <div class="binding-bench">
    <BindingProof
      :model-value="reveal"
      @update:model-value="dragDivider"
      :locale="locale"
      :binding="binding"
      :candidate="candidate"
      :editor-name="name"
      :preview-name="previewName" />
    <div class="binding-console">
      <small class="fine"
        ><i class="i-ph-hard-drives" /> {{ copy.editor }}</small
      >
      <dl>
        <div>
          <dt>templateBinding</dt>
          <dd :key="binding">{{ binding }}</dd>
        </div>
        <div>
          <dt>projectName</dt>
          <dd :key="name">{{ name }}</dd>
        </div>
      </dl>
      <div class="binding-controls">
        <button
          type="button"
          class="press"
          :aria-label="copy.preview"
          :disabled="applied"
          @click="preview">
          <i class="i-ph-eye" />{{ copy.preview }}
        </button>
        <button
          type="button"
          class="press primary"
          :disabled="stale || applied"
          :aria-label="copy.apply"
          @click="apply">
          <i class="i-ph-check" />{{ copy.apply }}
        </button>
        <button
          type="button"
          class="press"
          :aria-label="copy.rename"
          @click="rename">
          <i class="i-ph-pencil-simple" />{{ copy.rename }}
        </button>
        <button
          type="button"
          class="press"
          :disabled="!applied"
          :aria-label="copy.undo"
          @click="undo">
          <i class="i-ph-arrow-u-up-left" />{{ copy.undo }}
        </button>
      </div>
    </div>
  </div>
  <p class="fig-detail system-note" role="status">{{ copy[note] }}</p>
</template>
<style scoped>
.binding-bench {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.binding-console {
  padding: clamp(1rem, 3vw, 1.8rem);
  align-self: center;
}
dl {
  margin: 0.65rem 0 1rem;
}
dl div {
  border-top: 1px solid var(--rule);
  padding: 0.5rem 0;
}
dt {
  font: 0.73rem var(--mono);
  color: var(--fig-muted);
}
dd {
  margin: 0.22rem 0 0;
  font-size: 1rem;
  animation: fig-reveal 0.35s var(--ease);
}
.binding-controls {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.35rem;
}
.binding-controls .press {
  padding-inline: 0.3rem;
}
@media (max-width: 540px) {
  .binding-bench {
    grid-template-columns: 1fr;
  }
}
</style>
