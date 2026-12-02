<script setup lang="ts">
import { ref } from 'vue'
import { loanRegister } from '../staggered-record/projects'

defineProps<{ locale: 'zh' | 'en' }>()

const original = 'default@3'
const candidate = 'staggered-record@1'
const renamed = { zh: '馆际借展登记', en: 'Intermuseum Loan Register' }

const frames = [
  {
    action: { zh: '预览候选', en: 'Preview candidate' },
    icon: 'i-ph-eye',
    binding: original,
    project: loanRegister,
    written: '',
    note: {
      zh: '候选预览按错层履历排版。编辑器中的绑定仍指向原版。',
      en: 'The preview uses Staggered Record. The editor’s binding still points to the original template.',
    },
  },
  {
    action: { zh: '应用模板', en: 'Apply template' },
    icon: 'i-ph-check',
    binding: candidate,
    project: loanRegister,
    written: 'binding',
    note: {
      zh: '预览与当前正文相符，应用操作只写入候选模板的绑定。',
      en: 'The preview matches the current content. Applying the template writes only the new binding.',
    },
  },
  {
    action: { zh: '改项目名', en: 'Rename project' },
    icon: 'i-ph-pencil-simple',
    binding: candidate,
    project: renamed,
    written: 'project',
    note: {
      zh: '作者给项目名加上“馆际”两个字，这次写入属于正文。',
      en: 'The author adds “Intermuseum” to the project name. This edit writes to the resume content.',
    },
  },
  {
    action: { zh: '撤销换版', en: 'Undo switch' },
    icon: 'i-ph-arrow-u-up-left',
    binding: original,
    project: renamed,
    written: 'binding',
    note: {
      zh: '模板恢复为原版。刚刚改过的项目名仍是“馆际借展登记”。',
      en: 'The original template is back. The project keeps its edited name, “Intermuseum Loan Register.”',
    },
  },
]

const frame = ref(frames[0])
</script>
<template>
  <div
    class="figure-controls"
    role="group"
    :aria-label="
      locale === 'en'
        ? 'View the resume snapshot at each step'
        : '查看各时点的简历快照'
    ">
    <button
      v-for="step in frames"
      :key="step.icon"
      type="button"
      :aria-label="step.action[locale]"
      :aria-pressed="frame.icon === step.icon"
      @click="frame = step">
      <i :class="step.icon" aria-hidden="true" />{{ step.action[locale] }}
    </button>
  </div>
  <div class="binding-state" aria-live="polite">
    <p class="candidate">
      <i class="i-ph-layout" aria-hidden="true" />
      {{ locale === 'en' ? 'Candidate template' : '候选模板' }}
      <code>{{ candidate }}</code>
    </p>
    <dl>
      <div :class="{ written: frame.written === 'binding' }">
        <dt>
          {{ locale === 'en' ? 'Template binding' : '模板绑定' }}
          <code>templateBinding</code>
          <small v-if="frame.written === 'binding'">{{
            locale === 'en' ? 'Written in this step' : '本步写入'
          }}</small>
        </dt>
        <dd>
          <code>{{ frame.binding }}</code>
        </dd>
      </div>
      <div :class="{ written: frame.written === 'project' }">
        <dt>
          {{ locale === 'en' ? 'Project name' : '项目名' }}
          <code>projectName</code>
          <small v-if="frame.written === 'project'">{{
            locale === 'en' ? 'Written in this step' : '本步写入'
          }}</small>
        </dt>
        <dd>{{ frame.project[locale] }}</dd>
      </div>
    </dl>
    <p class="fig-detail system-note">{{ frame.note[locale] }}</p>
  </div>
</template>

<style scoped>
.candidate {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin: 1rem 1.5rem 0.75rem;
  font-size: 0.85rem;
  color: var(--fig-muted);
}
.candidate code {
  color: var(--post-lilac);
}
dl {
  display: grid;
  margin: 0 1.5rem 1.15rem;
}
dl > div {
  border-inline-start: 3px solid var(--rule);
  padding: 0.55rem 0.9rem;
  background: var(--surface);
}
dl > div + div {
  border-top: 1px solid var(--paper);
}
dl > div.written {
  border-inline-start-color: var(--post-berry);
  background: color-mix(in srgb, var(--post-berry) 7%, var(--paper));
}
dt {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.45rem;
  font-size: 0.8rem;
  color: var(--fig-muted);
}
dt code {
  font-size: 0.75rem;
}
dt small {
  color: var(--post-berry);
}
dd {
  margin: 0.23rem 0 0;
  font-size: 1rem;
}
@media (max-width: 580px) {
  .candidate,
  dl {
    margin-inline: 1rem;
  }
}
</style>
