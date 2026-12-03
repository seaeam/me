<script setup lang="ts">
import FigureRange from '../figure-range.vue'
import { computed, ref } from 'vue'
import { projectNames } from './example'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const step = ref(0)
const lanes = [0, 1, 2, 2] as const

const labels = {
  zh: {
    lanes: ['网络适配器', 'Automerge Repo', '表单'],
    steps: ['解码消息', '合并字符', '写入字段', '恢复光标'],
    doc: '接收端文档',
    input: '项目名输入框',
    notes: [
      '私有收件箱收到 automerge-sync。适配器核对会话和目标，解码后把消息交给本地 Repo。',
      'Repo 把“门店”插在原文开头。输入框还显示本地刚改过的项目名，光标停在“班”后面。',
      '表单记下偏移 2，再用 setValue 更新项目名。订阅回调看到 isResettingRef，跳过这次回写。',
      '下一帧，项目名输入框仍有焦点。“门店”占了光标前的两个位置，偏移从 2 变成 4。',
    ],
  },
  en: {
    lanes: ['Network adapter', 'Automerge Repo', 'Form'],
    steps: [
      'Decode message',
      'Merge edits',
      'Set field value',
      'Restore caret',
    ],
    doc: 'Receiving document',
    input: 'Project name input',
    notes: [
      'The private inbox receives automerge-sync. The adapter checks the session and target, decodes the message and passes it to the local Repo.',
      'The Repo prepends “Store” and a space. The input still shows “Roster Pilot”, with the caret after “Ros”.',
      'The form saves offset 3, then calls setValue on the name. The subscription sees isResettingRef and skips the write back.',
      'On the next frame the input still has focus. The prefix adds six characters before the caret, moving its offset from 3 to 9.',
    ],
  },
}

const name = computed(() => projectNames[props.locale])

const copy = computed(() => labels[props.locale])
const previousName = computed(() => name.value.base + name.value.suffix)
const mergedName = computed(() => name.value.prefix + previousName.value)

const input = computed(() =>
  step.value < 2 ? previousName.value : mergedName.value,
)

const caret = computed(() =>
  step.value < 2
    ? name.value.caret
    : step.value === 3
      ? name.value.caret + name.value.prefix.length
      : null,
)
</script>

<template>
  <div class="collab-stage">
    <div class="handoff-console">
      <ol role="list" class="handoff-index">
        <li v-for="(label, i) in copy.steps" :key="label">
          <button
            type="button"
            :aria-label="copy.lanes[lanes[i]] + ' · ' + label"
            :aria-current="step === i ? 'step' : undefined"
            @click="step = i">
            {{ label }}
          </button>
        </li>
      </ol>
      <div class="handoff-fields">
        <strong>{{ copy.lanes[lanes[step]] }}</strong>
        <dl class="field-values">
          <div>
            <dt>{{ copy.doc }}</dt>
            <dd>
              <samp>{{ step === 0 ? previousName : mergedName }}</samp>
            </dd>
          </div>
          <div>
            <dt>{{ copy.input }}</dt>
            <dd>
              <samp
                ><template v-if="caret !== null"
                  >{{ input.slice(0, caret) }}<b class="caret">|</b
                  >{{ input.slice(caret) }}</template
                ><template v-else>{{ input }}</template></samp
              >
            </dd>
          </div>
        </dl>
        <FigureRange
          v-model="step"
          :max="3"
          :label="locale === 'zh' ? '消息进度' : 'Message progress'"
          :value-text="copy.steps[step]" />
      </div>
    </div>
  </div>
  <div class="fig-detail" aria-live="polite">
    <p>{{ copy.notes[step] }}</p>
  </div>
</template>

<style scoped>
.handoff-console {
  display: grid;
  grid-template-columns: minmax(7rem, 1fr) 2fr;
  gap: 1.1rem;
  align-items: center;
}
.handoff-index {
  display: grid;
  list-style: none;
  margin: 0;
  padding: 0;
  counter-reset: step;
}
.handoff-index li {
  counter-increment: step;
}
.handoff-index button {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  text-align: start;
  width: 100%;
  min-height: 44px;
  padding: 0.55rem;
  border-bottom: 1px solid var(--rule);
  font-size: 0.84rem;
}
.handoff-index button::before {
  content: counter(step, decimal-leading-zero);
  font: 0.75rem monospace;
  color: var(--fig-muted);
}
.handoff-index button[aria-current] {
  box-shadow: inset 3px 0 var(--fig-ink);
  font-weight: 700;
  background: var(--surface);
}
.handoff-fields {
  min-width: 0;
  padding: 1.2rem;
  background: #202020;
  color: white;
  --fig-ink: white;
  --rule: #888;
  --paper: #222;
}
.handoff-fields strong {
  font: 0.85rem monospace;
  border-bottom: 1px solid #555;
  display: block;
  padding-bottom: 0.7rem;
}
.field-values {
  margin: 0.7rem 0;
  display: grid;
  gap: 0.8rem;
}
.field-values dt {
  font-size: 0.78rem;
  color: #ccc;
}
.field-values dd {
  margin: 0;
}
.caret {
  color: white;
  border-bottom: 2px solid currentColor;
}
@media (max-width: 560px) {
  .handoff-console {
    grid-template-columns: 1fr;
  }
  .handoff-index {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .handoff-fields {
    padding: 0.85rem;
  }
}
</style>
