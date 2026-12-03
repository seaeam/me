<script setup lang="ts">
import { computed } from 'vue'
import FigureRange from '../figure-range.vue'
import { useFigureSelection } from '../use-figure-selection'
import { figureCopy, pipelineCopy } from './copy'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const { active, selected, controls, pin } = useFigureSelection(0)
const phase = computed(() => active.value ?? 0)
const copy = computed(() => pipelineCopy[props.locale])
const paper = computed(() => figureCopy[props.locale])
const current = computed(() => copy.value.steps[phase.value])

const icons = [
  'i-ph-brackets-curly',
  'i-ph-tree-structure',
  'i-ph-scissors',
  'i-ph-printer',
]

const symbols = [
  'adaptResumeContent',
  'DeclarativeRenderer',
  'buildPageSegments',
  'validatePrintRegions',
]

const handoff = computed(() => {
  if (phase.value === 3)
    return props.locale === 'zh' ? '回到字段映射' : 'Return to field mapping'

  return props.locale === 'zh' ? '送入下一道工序' : 'Send to the next stage'
})
</script>
<template>
  <div class="pipeline-steps" :style="{ '--phase': phase }">
    <button
      v-for="(step, i) in copy.steps"
      :key="i"
      type="button"
      :aria-pressed="selected === i"
      :class="{ chosen: phase === i }"
      v-on="controls(i)">
      <i :class="icons[i]" aria-hidden="true" /><span>{{ step.name }}</span>
    </button>
  </div>
  <div class="press-table process-bench">
    <div aria-live="polite" class="process-output">
      <div class="job-ticket">
        <small class="press-caps">{{ copy.input }}</small>
        <code>{{ current.from }}</code>
        <div class="transfer">
          <i class="i-ph-arrow-elbow-down-right" aria-hidden="true" /><code>{{
            symbols[phase]
          }}</code>
        </div>
        <small class="press-caps">{{ copy.output }}</small>
        <b :key="phase">{{ current.to }}</b>
      </div>
      <div :data-phase="phase" class="impression press-mat">
        <div class="proof-run" aria-hidden="true">
          <div
            v-for="(range, i) in ['0–92', '92–186', '186–241']"
            :key="range"
            class="proof-leaf"
            :class="{ original: !i }"
            :style="{ '--leaf': i }">
            <div class="proof-side">
              <template v-if="!i">
                <small>sidebar</small><span>SQL</span><span>Python</span>
              </template>
            </div>
            <div class="proof-main">
              <template v-if="!i">
                <small class="field-source">item.title</small>
                <small class="column-name">main</small>
                <strong class="process-project">{{ paper.project }}</strong>
                <code class="field-key">p1 / projectName</code>
              </template>
              <span class="press-lines" />
            </div>
            <small class="leaf-number">0{{ i + 1 }}</small>
            <b class="break-label">{{ range }}</b>
          </div>
          <div class="print-stamp"><i class="i-ph-check" /> PDF</div>
        </div>
      </div>
      <p class="process-note" :key="phase">{{ current.detail }}</p>
    </div>
    <div class="feed-strip">
      <span class="press-caps">{{ phase + 1 }} / 4</span>
      <FigureRange
        :model-value="phase"
        :max="3"
        :label="copy.title"
        :value-text="current.name"
        @update:model-value="pin" />
      <button type="button" :aria-label="handoff" @click="pin((phase + 1) % 4)">
        {{ handoff
        }}<i
          :class="
            phase === 3 ? 'i-ph-arrow-counter-clockwise' : 'i-ph-arrow-right'
          "
          aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
<style scoped>
.pipeline-steps {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-block: 1px solid var(--rule);
}
.pipeline-steps button {
  position: relative;
  display: flex;
  gap: 0.4rem;
  align-items: center;
  justify-content: center;
  min-height: 3.1rem;
  padding: 0.4rem 0.2rem;
  border: 0;
  color: var(--fig-muted);
  background: none;
  font-size: 0.78rem;
  text-align: start;
}
.pipeline-steps button + button {
  border-left: 1px solid var(--rule);
}
.pipeline-steps button.chosen {
  background: light-dark(#e3e3e3, #3b3b3b);
  color: light-dark(#535353, #d6d6d6);
}
.pipeline-steps::after {
  content: '';
  position: absolute;
  inset: auto auto 0 calc(var(--phase) * 25%);
  height: 3px;
  width: 25%;
  background: var(--fig-ink);
  pointer-events: none;
  transition: left 0.32s cubic-bezier(0.22, 0.7, 0.25, 1);
}
.process-bench {
  background: var(--sheet);
}
.process-output {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
}
.job-ticket {
  display: grid;
  align-content: center;
  justify-items: start;
  min-width: 0;
  padding: 1.65rem clamp(1.1rem, 4vw, 2.3rem);
}
.job-ticket .press-caps {
  color: #626262;
}
.job-ticket > code {
  font: 0.85rem/1.4 var(--press-mono);
  overflow-wrap: anywhere;
  margin-top: 0.3rem;
}
.transfer {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  width: 100%;
  margin: 0.8rem 0 1rem;
  padding: 0.5rem 0;
  border-block: 1px dashed #a5a5a5;
  color: var(--key-ink);
}
.transfer code {
  font: 0.7rem/1.35 var(--press-mono);
  overflow-wrap: anywhere;
}
.job-ticket > b {
  margin-top: 0.25rem;
  font: normal clamp(1.7rem, 4.6vw, 3.35rem)/1.08 var(--press-serif);
  letter-spacing: -0.045em;
  overflow-wrap: anywhere;
  animation: fig-reveal 0.25s ease;
}
.impression {
  display: grid;
  place-items: center;
  overflow: hidden;
  padding: 2rem 1rem;
  min-height: 14.5rem;
  background-color: #303030;
}
.proof-run {
  width: min(100%, 14rem);
  height: 10rem;
  position: relative;
  isolation: isolate;
  --ease: 0.6s cubic-bezier(0.35, 0, 0.2, 1);
}
.proof-leaf {
  --side: 0%;
  position: absolute;
  top: 17%;
  left: 5%;
  width: 90%;
  height: 66%;
  transform: rotate(-3deg);
  color: var(--type);
  background: var(--sheet);
  box-shadow: 1px 3px 3px #1118;
  opacity: 0;
  transition:
    left var(--ease),
    top var(--ease),
    width var(--ease),
    height var(--ease),
    transform var(--ease),
    opacity 0.4s;
}
.proof-leaf.original {
  opacity: 1;
  z-index: 3;
}
.proof-leaf:nth-child(2) {
  z-index: 2;
}
.proof-side,
.proof-main {
  position: absolute;
  inset-block: 0;
  overflow: hidden;
}
.proof-side {
  inset-inline-start: 0;
  width: var(--side);
  background: #373737;
  color: #fafafa;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding-block: 0.75rem;
  transition: width var(--ease);
}
.proof-side > * {
  padding-inline-start: 0.25rem;
  white-space: nowrap;
}
.proof-main {
  inset-inline: var(--side) 0;
  padding: 0.7rem 0.55rem;
  transition:
    left var(--ease),
    padding var(--ease);
}
.proof-run :is(small, code, .proof-side span, .break-label) {
  font: normal 0.58rem/1.25 var(--press-mono);
}
.process-project {
  display: block;
  position: relative;
  margin-block: 1.15rem 0.45rem;
  font: 600 clamp(1.1rem, 2.4vw, 1.55rem)/1.12 var(--press-serif);
  transition:
    font-size var(--ease),
    margin var(--ease);
}
.field-key {
  display: block;
  padding-top: 0.3rem;
  border-top: 1px solid;
}
.field-source,
.column-name {
  position: absolute;
  top: 0.55rem;
}
.proof-main .press-lines {
  height: 36%;
  margin-top: 0.4rem;
  color: #777;
}
.proof-main .press-lines,
.break-label,
.leaf-number,
.column-name,
.print-stamp {
  opacity: 0;
}
.proof-run
  :is(
    .field-source,
    .column-name,
    .press-lines,
    .field-key,
    .break-label,
    .leaf-number,
    .print-stamp
  ) {
  transition:
    opacity 0.35s,
    transform var(--ease);
}
.leaf-number,
.break-label {
  position: absolute;
  right: 0.3rem;
}
.leaf-number {
  top: 0.35rem;
}
.break-label {
  bottom: 0.3rem;
}
.impression:not([data-phase='0']) .proof-leaf {
  --side: 32%;
  left: 6%;
  width: 88%;
  top: 7%;
  height: 86%;
  transform: rotate(0deg);
}
.impression:not([data-phase='0']) .process-project {
  font-size: 0.96rem;
  margin-top: 1.25rem;
}
.impression:not([data-phase='0']) :is(.field-key, .field-source) {
  opacity: 0;
}
.impression:not([data-phase='0']) .field-key {
  position: absolute;
}
.impression:not([data-phase='0']) :is(.original .column-name, .press-lines) {
  opacity: 1;
}
.impression:is([data-phase='2'], [data-phase='3']) .proof-leaf {
  --side: 35%;
  opacity: 1;
  left: calc(2% + var(--leaf) * 18%);
  top: calc(15% - var(--leaf) * 4%);
  width: 61%;
  height: 78%;
}
.impression:is([data-phase='2'], [data-phase='3'])
  :is(.leaf-number, .break-label) {
  opacity: 1;
}
.impression:is([data-phase='2'], [data-phase='3']) .process-project {
  font-size: 0.8rem;
}
.impression:is([data-phase='2'], [data-phase='3']) .proof-side small {
  display: none;
}
.impression[data-phase='3'] .proof-leaf {
  left: calc(13% + var(--leaf) * 5%);
  top: calc(15% - var(--leaf) * 3%);
}
.print-stamp {
  position: absolute;
  z-index: 4;
  bottom: 10%;
  right: 1%;
  display: flex;
  gap: 0.3rem;
  align-items: center;
  padding: 0.25rem 0.55rem;
  border: 2px solid;
  color: var(--type);
  background: var(--sheet);
  font: 600 1.3rem/1 var(--press-serif);
  transform: rotate(-9deg) translateY(-0.5rem) scale(1.15);
}
.impression[data-phase='3'] .print-stamp {
  opacity: 1;
  transform: rotate(-9deg);
}
.process-note {
  grid-column: 1/-1;
  margin: 0;
  padding: 0.75rem 1.15rem;
  font-size: 0.84rem;
  border-top: 1px solid #949494;
  background: light-dark(#ededed, #323232);
  color: light-dark(#3b3b3b, #e6e6e6);
}
.feed-strip {
  display: grid;
  grid-template-columns: auto minmax(2rem, 1fr) auto;
  gap: 1rem;
  align-items: center;
  padding: 0.4rem 1.15rem;
  background: light-dark(#e5e5e5, #2d2d2d);
  color: light-dark(#3d3d3d, #e2e2e2);
  --fig-ink: currentColor;
  --paper: light-dark(#e5e5e5, #2d2d2d);
  --rule: #989898;
}
.feed-strip button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 44px;
  background: transparent;
  color: inherit;
  border: 1px solid #898989;
  padding: 0.3rem 0.7rem;
  font-size: 0.73rem;
}
@media (max-width: 540px) {
  .pipeline-steps button {
    flex-direction: column;
    gap: 0.12rem;
    font-size: 0.69rem;
    text-align: center;
  }
  .process-output {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  }
  .job-ticket {
    padding: 1.1rem 0.75rem;
  }
  .job-ticket > b {
    font-size: 1.7rem;
  }
  .transfer {
    gap: 0.2rem;
  }
  .transfer code {
    font-size: 0.6rem;
  }
  .impression {
    min-height: 12rem;
    padding: 1rem 0.7rem;
  }
  .proof-run {
    height: 8.5rem;
  }
  .feed-strip {
    gap: 0.6rem;
    padding: 0.3rem 0.8rem;
  }
  .feed-strip button {
    font-size: 0.67rem;
    padding: 0.3rem 0.4rem;
  }
}
@media (max-width: 540px) {
  .process-output {
    grid-template-columns: 1fr;
  }
  .impression {
    min-height: 11rem;
  }
  .proof-run {
    width: min(100%, 13rem);
    height: 9.5rem;
  }
  .job-ticket {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 0.25rem 1rem;
    align-items: start;
    padding-block: 0.8rem;
  }
  .job-ticket > code {
    grid-area: 2/1;
  }
  .job-ticket > b {
    grid-area: 2/2;
    font-size: 1.4rem;
  }
  .job-ticket .transfer {
    grid-area: 3/1/4/3;
    margin: 0;
    padding-bottom: 0;
    border-bottom: 0;
  }
}
</style>
