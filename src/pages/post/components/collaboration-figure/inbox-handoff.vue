<script setup lang="ts">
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
    <div class="swimlanes">
      <div class="lane-headings" aria-hidden="true">
        <span
          v-for="(label, i) in copy.lanes"
          :key="label"
          :class="{ current: lanes[step] === i }">
          {{ label }}
        </span>
      </div>
      <ol role="list" class="activities">
        <li
          v-for="(label, i) in copy.steps"
          :key="i"
          :style="{ '--lane': lanes[i] }">
          <button
            type="button"
            :aria-label="copy.lanes[lanes[i]] + ' · ' + label"
            :aria-current="step === i ? 'step' : undefined"
            @click="step = i">
            {{ label }}
          </button>
          <div
            v-if="i < lanes.length - 1"
            class="handoff"
            :class="{
              straight: lanes[i] === lanes[i + 1],
              traced: step === i + 1,
            }"
            aria-hidden="true">
            <svg viewBox="0 0 160 24" preserveAspectRatio="none">
              <path
                :d="
                  lanes[i] === lanes[i + 1]
                    ? 'M160 0V24'
                    : 'M0 0V7Q0 12 5 12H155Q160 12 160 17V24'
                " />
            </svg>
          </div>
        </li>
      </ol>
    </div>
  </div>
  <div class="fig-detail" aria-live="polite" aria-atomic="true">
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
    <p>{{ copy.notes[step] }}</p>
  </div>
</template>

<style scoped>
.swimlanes {
  --third: calc(100% / 3);
  --gap: 1.45rem;
  background-image: linear-gradient(
    to right,
    transparent calc(100% - 1px),
    var(--rule) 0
  );
  background-size: var(--third) 100%;
  border-inline-start: 1px solid var(--rule);
}
.lane-headings,
.activities li {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.lane-headings span {
  display: grid;
  place-content: center;
  min-width: 0;
  padding: 0.4rem 0.2rem;
  border-block: 1px solid var(--rule);
  font-size: 0.78rem;
  text-align: center;
  color: var(--fig-muted);
}
.lane-headings .current {
  color: var(--teal);
  background: color-mix(in srgb, var(--teal) 6%, transparent);
}
.activities {
  margin: 0;
  padding: 0.55rem 0;
  list-style: none;
}
.activities li {
  position: relative;
}
.activities li + li {
  margin-top: var(--gap);
}
.activities button {
  grid-column: calc(var(--lane) + 1);
  justify-self: center;
  width: min(calc(100% - 0.7rem), 9.5rem);
  min-height: 2.3rem;
  border: 1px solid var(--rule);
  border-radius: 0.45rem;
  padding: 0.28rem 0.2rem;
  background: var(--surface);
  color: var(--fig-ink);
  font-size: 0.82rem;
}
.activities button[aria-current],
.activities button:hover {
  border-color: var(--teal);
  color: var(--teal);
  background: color-mix(in srgb, var(--teal) 7%, var(--surface));
}
.handoff {
  position: absolute;
  top: 100%;
  left: calc((var(--lane) + 0.5) * var(--third));
  width: var(--third);
  height: var(--gap);
  color: var(--fig-muted);
  pointer-events: none;
}
.handoff.straight {
  left: calc((var(--lane) - 0.5) * var(--third));
}
.handoff.traced {
  color: var(--teal);
}
.handoff svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.handoff path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.2;
  vector-effect: non-scaling-stroke;
}
.handoff::after {
  content: '';
  position: absolute;
  bottom: 0;
  right: -3px;
  border-inline: 3px solid transparent;
  border-top: 5px solid currentColor;
}
.field-values {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem;
  margin: 0 0 0.5rem;
}
.field-values dt {
  font-size: 0.76rem;
  color: var(--fig-muted);
}
.field-values dd {
  margin: 0.2rem 0 0;
}
.field-values samp {
  white-space: pre-wrap;
}
.caret {
  color: var(--teal);
}
</style>
