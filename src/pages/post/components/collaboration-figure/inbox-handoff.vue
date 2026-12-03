<script setup lang="ts">
import FigureRange from '../figure-range.vue'
import { computed, ref } from 'vue'
import { projectNames } from './example'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const position = ref(0)
const snapping = ref(false)
const step = computed(() => Math.round(position.value))
const lanes = [0, 1, 2, 2] as const

const labels = {
  zh: {
    track: '拖动消息查看接收过程',
    lanes: ['网络适配器', 'Automerge Repo', '表单'],
    steps: ['解码消息', '合并字符', '写入字段', '恢复光标'],
    doc: '接收端文档',
    input: '项目名输入框',
    saved: '已记录光标',
    caret: '光标',
    notes: [
      '私有收件箱收到 automerge-sync。适配器核对会话和目标，解码后把消息交给本地 Repo。',
      'Repo 把“门店”插在原文开头。输入框还显示本地刚改过的项目名，光标停在“班”后面。',
      '表单记下偏移 2，再用 setValue 更新项目名。订阅回调看到 isResettingRef，跳过这次回写。',
      '下一帧，项目名输入框仍有焦点。“门店”占了光标前的两个位置，偏移从 2 变成 4。',
    ],
  },
  en: {
    track: 'Drag the message through the receiver',
    lanes: ['Network adapter', 'Automerge Repo', 'Form'],
    steps: [
      'Decode message',
      'Merge edits',
      'Set field value',
      'Restore caret',
    ],
    doc: 'Receiving document',
    input: 'Project name input',
    saved: 'Saved caret',
    caret: 'Caret',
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

const restoredOffset = computed(
  () => name.value.caret + name.value.prefix.length,
)

const fields = computed(() => {
  const base = previousName.value
  const offset = step.value === 3 ? restoredOffset.value : name.value.caret
  const input = step.value < 2 ? base : mergedName.value

  return [
    {
      label: copy.value.doc,
      icon: 'i-ph-stack',
      hasPrefix: step.value >= 1,
      value: step.value ? mergedName.value : base,
    },
    {
      label: copy.value.input,
      icon: 'i-ph-cursor-text',
      hasPrefix: step.value >= 2,
      value:
        step.value === 2
          ? input
          : input.slice(0, offset) + '|' + input.slice(offset),
    },
  ]
})

function movePacket(value: number, snap = false) {
  snapping.value = snap
  position.value = value
}
</script>

<template>
  <div class="handoff-route signal-console">
    <div class="route-title">
      <b>automerge-sync</b><span>{{ copy.track }}</span>
    </div>
    <div class="route-grid">
      <div
        class="route-line"
        :class="{ snapping }"
        :style="{ '--travel': (position / 3) * 100 + '%' }">
        <span
          v-for="station in [0, 1, 2, 3]"
          :key="station"
          class="station"
          :class="{ passed: step >= station }"
          aria-hidden="true"></span>
        <span class="route-packet" aria-hidden="true"
          ><i class="i-ph-envelope-simple"
        /></span>
        <FigureRange
          :model-value="position"
          @update:model-value="movePacket"
          full
          :max="3"
          :step="0.01"
          :label="locale === 'zh' ? '消息进度' : 'Message progress'"
          :value-text="copy.steps[step]"
          @keydown.left.prevent="movePacket(Math.max(0, step - 1), true)"
          @keydown.right.prevent="movePacket(Math.min(3, step + 1), true)" />
      </div>
      <ol role="list" class="route-steps">
        <li v-for="(label, i) in copy.steps" :key="label">
          <button
            type="button"
            :aria-label="copy.lanes[lanes[i]] + ' · ' + label"
            :aria-current="step === i ? 'step' : undefined"
            @click="movePacket(i, true)">
            {{ label }}
          </button>
        </li>
      </ol>
    </div>
  </div>
  <div class="receipt">
    <div class="receipt-head">
      <strong>{{ copy.lanes[lanes[step]] }}</strong>
      <span>{{
        ['Base64 → bytes', 'Repo', 'setValue', 'requestAnimationFrame'][step]
      }}</span>
    </div>
    <dl
      class="receipt-fields"
      :lang="locale"
      :style="{
        '--prefix-count': name.prefix.length,
        '--saved-offset': name.caret,
      }">
      <div
        v-for="(field, i) in fields"
        :key="i"
        :class="{ current: i === 0 ? step === 1 : step >= 2 }">
        <dt><i :class="field.icon" aria-hidden="true" />{{ field.label }}</dt>
        <dd>
          <samp>
            <span class="spoken-value">{{ field.value }}</span>
            <span
              aria-hidden="true"
              class="ink-line"
              :class="{ merged: field.hasPrefix }">
              <span class="insertion" :data-word="name.prefix" />
              <span class="existing-name" :data-word="previousName" />
              <span
                v-if="i === 1"
                class="caret-guide"
                :class="{ saved: step === 2, restored: step === 3 }">
                <span class="caret" />
              </span>
            </span>
          </samp>
          <small v-if="i === 1" class="offset-note">
            {{ step === 2 ? copy.saved : copy.caret }}
            <span
              >{{ name.caret
              }}<template v-if="step === 3">
                → {{ restoredOffset }}</template
              ></span
            >
          </small>
        </dd>
      </div>
    </dl>
  </div>
  <div class="collab-footer">
    <p aria-live="polite">{{ copy.notes[step] }}</p>
  </div>
</template>

<style scoped>
.handoff-route {
  padding: var(--pad);
}
.route-title,
.receipt-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.3rem 1rem;
  flex-wrap: wrap;
}
.route-title b {
  font: 500 clamp(0.98rem, 2.5vw, 1.26rem)/1.3 var(--mono);
}
.route-title > span {
  font-size: 0.72rem;
  color: var(--wire-muted);
}
.route-grid {
  margin-top: 1.2rem;
}
.route-line {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 52px;
  margin-inline: 12.5%;
}
.route-line::before {
  content: '';
  position: absolute;
  inset: calc(50% - 1px) 0 auto;
  height: 2px;
  background: repeating-linear-gradient(
    to right,
    #868686 0 4px,
    transparent 4px 8px
  );
}
.route-line::after {
  position: absolute;
  inset: calc(50% - 1px) auto auto 0;
  content: '';
  width: var(--travel);
  height: 2px;
  background: var(--signal);
}
.snapping::after {
  transition: width 0.26s cubic-bezier(0.22, 0.72, 0.2, 1);
}
.snapping .route-packet {
  transition: left 0.26s cubic-bezier(0.22, 0.72, 0.2, 1);
}
.route-line .route-packet,
.route-line .station {
  z-index: 1;
}
.route-line :deep(.figure-range) {
  z-index: 2;
}
.route-line:has(:focus-visible) .route-packet i {
  transform: scale(1.25);
}
.station {
  position: relative;
  border: 1px solid #929292;
  background: var(--console);
  border-radius: 50%;
  width: 10px;
  height: 10px;
}
.station:first-child {
  margin-inline-start: -5px;
}
.station:nth-child(4) {
  margin-inline-end: -5px;
}
.station.passed {
  border-color: var(--signal);
  background: var(--signal);
}
.route-packet {
  display: grid;
  place-items: center;
  position: absolute;
  top: 50%;
  left: var(--travel);
  width: 36px;
  height: 24px;
  transform: translate(-50%, -50%);
  color: #1b1b1b;
  background: var(--signal);
  border-radius: 5px;
  box-shadow: 0 0 0 4px var(--console);
}
.route-steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  list-style: none;
  padding: 0;
  margin: 0;
}
.route-steps li {
  padding: 0;
  margin: 0;
  min-width: 0;
}
.route-steps button {
  min-height: 44px;
  width: 100%;
  padding: 0.15rem 0.25rem;
  background: none;
  border: 0;
  font-size: 0.78rem;
  line-height: 1.35;
  color: var(--wire-muted);
}
.route-steps button[aria-current] {
  color: var(--signal);
  text-decoration: underline;
  text-underline-offset: 0.4em;
}
.route-steps button:hover {
  color: var(--signal);
}
.receipt {
  background: var(--sheet);
  padding: var(--pad);
}
.receipt-head {
  align-items: center;
  padding-bottom: 0.7rem;
  border-bottom: 1px solid var(--seam);
}
.receipt-head strong {
  font-size: 0.95rem;
  font-weight: 650;
}
.receipt-head > span {
  font: 0.7rem/1.4 var(--mono);
  color: var(--accent);
}
.receipt-fields {
  margin: 0;
}
.receipt-fields > div {
  display: grid;
  grid-template-columns: minmax(6.5rem, 0.65fr) minmax(0, 1.6fr);
  gap: 0.6rem;
  align-items: start;
  padding: 0.8rem 0;
}
.receipt-fields > div + div {
  border-top: 1px dashed var(--seam);
  padding-bottom: 0;
}
.receipt-fields dt {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--muted);
  font-size: 0.77rem;
}
.receipt-fields dd {
  min-width: 0;
  margin: 0;
}
.receipt-fields dt {
  border-inline-start: 3px solid transparent;
  padding-inline-start: 0.4rem;
  transition:
    border-color 0.2s,
    color 0.2s;
}
.receipt-fields .current dt {
  border-color: var(--accent);
  color: var(--accent);
}
.receipt-fields samp {
  --unit: 1ch;
  --prefix-width: calc(var(--prefix-count) * var(--unit));
  position: relative;
  display: block;
  font: 550 clamp(1rem, 3.6cqi, 1.65rem)/1.4 var(--mono);
  letter-spacing: 0;
}
.receipt-fields:lang(zh) samp {
  --unit: 1em;
}
.spoken-value {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.ink-line {
  position: relative;
  display: inline-flex;
  vertical-align: top;
  white-space: pre;
}
.ink-line [data-word]::before {
  content: attr(data-word);
}
.insertion {
  width: 0;
  opacity: 0;
  overflow: hidden;
  color: var(--sheet);
  background: var(--accent);
  transition:
    width 0.34s cubic-bezier(0.22, 0.72, 0.2, 1),
    opacity 0.24s;
}
.merged .insertion {
  width: var(--prefix-width);
  opacity: 1;
}
.caret-guide {
  position: absolute;
  left: calc(var(--saved-offset) * var(--unit));
  top: -0.06em;
  bottom: -0.15em;
  width: 0;
  color: var(--accent);
  transition: width 0.36s cubic-bezier(0.22, 0.72, 0.2, 1);
}
.caret-guide.restored {
  width: var(--prefix-width);
  border-bottom: 1px dotted currentColor;
}
.caret {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 100%;
  border-left: 2px solid currentColor;
  box-shadow: 1px 0 0 var(--sheet);
}
.caret::after {
  position: absolute;
  bottom: -3px;
  left: -5px;
  content: '';
  width: 8px;
  height: 6px;
  background: currentColor;
  clip-path: polygon(50% 0, 100% 100%, 0 100%);
}
.saved .caret {
  border-left-style: dashed;
  opacity: 0.65;
}
.offset-note {
  display: flex;
  gap: 0.35rem;
  margin-top: 0.5rem;
  color: var(--muted);
  font-size: 0.7rem;
}
.offset-note span {
  font-family: var(--mono);
}
@media (max-width: 500px) {
  .receipt-fields > div {
    grid-template-columns: 1fr;
    gap: 0.35rem;
  }
  .route-steps button {
    font-size: 0.74rem;
  }
}
</style>
