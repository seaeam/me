<script setup lang="ts">
import { computed } from 'vue'
import type { AtlasNode } from './map-types'

const props = defineProps<{
  locale: 'zh' | 'en'
  mode: number
  node?: AtlasNode
}>()

defineEmits<{ inspect: [mode: number] }>()

const copy = computed(() =>
  props.locale === 'zh'
    ? {
        title: '输出校样',
        modes: ['编辑', '打印', '快照'],
        names: ['编辑校样', '打印校样', '快照校样'],
        inspect: '查看',
        project: '仓库盘点',
        section: '项目经历',
        skill: '技能',
      }
    : {
        title: 'Output proof',
        modes: ['Editor', 'Print', 'Snapshot'],
        names: ['Editor proof', 'Print proof', 'Snapshot proof'],
        inspect: 'Inspect ',
        project: 'Warehouse Stocktake',
        section: 'Projects',
        skill: 'Skills',
      },
)

const stage = computed(() => props.node?.proof ?? 'preview')
const raw = computed(() => stage.value === 'document')
const projected = computed(() => stage.value === 'projection')

const showBinding = computed(
  () => projected.value || stage.value === 'renderer',
)

const caption = computed(() => {
  if (!props.node || ['preview', 'print', 'snapshot'].includes(stage.value))
    return copy.value.names[props.mode]

  const title = props.node.title

  return typeof title === 'string' ? title : title[props.locale]
})
</script>
<template>
  <section class="specimen" :aria-label="copy.title">
    <div class="specimen-heading">
      <span>{{
        raw || projected || stage === 'catalog' || stage === 'schema'
          ? caption
          : copy.title
      }}</span><code>{{
        raw || projected ? 's1 / p1' : 'navy-sidebar@1'
      }}</code>
    </div>
    <div
      class="press-bed"
      role="img"
      :aria-label="caption"
      :data-stage="stage"
      :data-mode="mode">
      <div class="impression">
        <div class="stored-sheets" aria-hidden="true"><i /><i /></div>
        <div class="type-sheet">
          <div class="blank-slots"><i /><i /></div>
          <i class="i-ph-check-bold schema-check" aria-hidden="true" />
        </div>
        <div class="paper-tail"><span class="continuation" /></div>
        <div class="field-slip skill-slip" data-field="skill">
          <small>{{
            raw ? 's1' : showBinding ? 'item.field' : copy.skill
          }}</small><b>SQL</b>
        </div>
        <div class="field-slip project-slip" data-field="project">
          <small>{{
            raw ? 'p1 · projectName' : showBinding ? 'item.title' : copy.section
          }}</small>
          <strong>{{ copy.project }}</strong>
        </div>
        <div class="binding" aria-hidden="true">
          <i class="i-ph-lock-key" /> navy-sidebar@1
        </div>
      </div>
    </div>
    <div class="proof-outputs" :aria-label="copy.title" role="group">
      <button
        v-for="(name, index) in copy.modes"
        :key="name"
        type="button"
        :aria-pressed="stage === ['preview', 'print', 'snapshot'][index]"
        :aria-label="copy.inspect + copy.names[index]"
        @click="$emit('inspect', index)">
        {{ name }}
      </button>
    </div>
  </section>
</template>
<style scoped>
.specimen {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-width: 0;
  background: var(--stock);
  color: var(--atlas-ink);
}
.specimen-heading,
.proof-outputs {
  display: flex;
  align-items: baseline;
  margin: 0 1rem;
}
.specimen-heading {
  padding-block: 0.75rem;
  justify-content: space-between;
  gap: 0.2rem 0.5rem;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--rim);
}
.specimen-heading span {
  font-size: 0.85rem;
  font-weight: 650;
}
.specimen-heading code {
  font: 0.66rem/1.4 var(--mono);
}
.press-bed {
  overflow: clip;
  display: grid;
  place-items: center;
  min-height: 12rem;
  padding: 1.45rem 1rem;
}
.impression {
  --fold: 67%;
  --side: 34%;
  --page: linear-gradient(
    to right,
    #383838 0 var(--side),
    #fbfbfb var(--side) 100%
  );
  --stock-shadow: 0 6px 15px -7px #0008;
  width: min(79%, 11.5rem);
  aspect-ratio: 0.85;
  position: relative;
  isolation: isolate;
  transform: rotate(-3deg);
  transition: transform 0.38s var(--move);
  font-family: Georgia, 'Songti SC', serif;
}
.type-sheet,
.paper-tail,
.stored-sheets,
.stored-sheets i,
.field-slip,
.binding {
  position: absolute;
}
.type-sheet,
.paper-tail {
  left: 0;
  right: 0;
  background: var(--page);
  transition:
    translate 0.38s var(--move),
    opacity 0.28s;
}
.type-sheet {
  top: 0;
  height: var(--fold);
  box-shadow: 0 -2px 6px #0001;
}
.paper-tail {
  top: calc(var(--fold) - 1px);
  bottom: 0;
  box-shadow: var(--stock-shadow);
}
.paper-tail::before {
  content: '';
  position: absolute;
  top: 0;
  width: 100%;
  border-top: 1px dashed #686868;
  opacity: 0;
  transition: opacity 0.22s;
}
.continuation {
  display: block;
  margin: 5% 8% 0 41%;
  height: 35%;
  background: repeating-linear-gradient(
    to bottom,
    #888 0 1px,
    transparent 1px 5px
  );
}
.stored-sheets,
.stored-sheets i {
  inset: 0;
}
.stored-sheets i {
  background: #fbfbfb;
  box-shadow: var(--stock-shadow);
  transform: translate(0, 1px);
  transition:
    transform 0.4s var(--move),
    opacity 0.22s;
  opacity: 0;
}
.blank-slots {
  position: absolute;
  inset: 15% 7%;
  display: grid;
  grid-template-columns: 29% 1fr;
  gap: 13%;
  opacity: 0;
  transition: opacity 0.22s;
}
.blank-slots i {
  height: 56%;
  border-block: 1px dashed currentColor;
  color: #666;
  background: repeating-linear-gradient(
    135deg,
    transparent 0 5px,
    #6663 5px 6px
  );
}
.blank-slots i:first-child {
  color: #ddd;
  background: repeating-linear-gradient(
    135deg,
    transparent 0 5px,
    #fff4 5px 6px
  );
}
.schema-check {
  position: absolute;
  bottom: 8%;
  right: 10%;
  display: block;
  width: 23%;
  height: 32%;
  color: #212121;
  opacity: 0;
  scale: 0.8;
  transition:
    opacity 0.2s,
    scale 0.32s var(--move);
}
.field-slip {
  box-sizing: border-box;
  min-width: 0;
  top: 14%;
  padding: 3% 2.5%;
  transition:
    left 0.38s var(--move),
    top 0.38s var(--move),
    width 0.38s var(--move),
    opacity 0.22s,
    translate 0.38s var(--move),
    background-color 0.2s,
    color 0.2s;
}
.skill-slip {
  left: 2%;
  width: 29%;
  color: white;
}
.project-slip {
  left: 38%;
  width: 60%;
  color: #191919;
}
.field-slip small {
  display: block;
  font: 0.57rem/1.25 var(--mono);
  margin-bottom: 0.35rem;
}
.field-slip b {
  display: block;
  font: 650 0.96rem/1 var(--mono);
}
.field-slip strong {
  display: block;
  font:
    650 clamp(0.9rem, 2.25cqi, 1.3rem)/1.15 Georgia,
    'Songti SC',
    serif;
  overflow-wrap: anywhere;
}
[data-stage='catalog'] .impression,
[data-stage='schema'] .impression,
[data-stage='document'] .impression,
[data-stage='projection'] .impression,
[data-stage='print'] .impression {
  transform: rotate(0);
}
.press-bed:is([data-stage='catalog'], [data-stage='schema']) .field-slip {
  opacity: 0;
  translate: 0 -12%;
}
.press-bed:is(
    [data-stage='catalog'],
    [data-stage='schema'],
    [data-stage='projection']
  )
  .blank-slots {
  opacity: 1;
}
[data-stage='catalog'] .stored-sheets i {
  opacity: 1;
  transform: translate(-9%, 4%) rotate(-10deg);
}
[data-stage='catalog'] .stored-sheets i + i {
  transform: translate(6%, -3%) rotate(6deg);
}
[data-stage='schema'] .schema-check {
  opacity: 1;
  scale: 1;
}
[data-stage='document'] :is(.type-sheet, .paper-tail) {
  opacity: 0.08;
}
[data-stage='document'] .field-slip {
  left: 4%;
  width: 92%;
  background: #fafafa;
  color: #191919;
  border-inline-start: 2px solid #555;
  box-shadow: var(--stock-shadow);
  padding: 5%;
}
[data-stage='document'] .skill-slip {
  top: 7%;
}
[data-stage='document'] .project-slip {
  top: 52%;
}
[data-stage='projection'] :is(.type-sheet, .paper-tail) {
  opacity: 0.36;
}
[data-stage='projection'] .field-slip {
  top: 4%;
  background: #fafafa;
  color: #171717;
  box-shadow: var(--stock-shadow);
}
[data-stage='projection'] .skill-slip {
  left: -5%;
  width: 40%;
}
[data-stage='projection'] .project-slip {
  left: 42%;
  width: 66%;
  top: 35%;
}
[data-stage='renderer'] .impression {
  transform: rotate(0);
}
[data-stage='print'] .type-sheet,
[data-stage='print'] .field-slip {
  translate: 0 -0.45rem;
}
[data-stage='print'] .paper-tail {
  translate: 0 0.48rem;
}
[data-stage='print'] .paper-tail::before {
  opacity: 1;
}
[data-stage='snapshot'] .impression {
  transform: rotate(3deg);
}
[data-stage='snapshot'] .stored-sheets i {
  opacity: 1;
  transform: translate(-5%, 2%) rotate(-7deg);
}
[data-stage='snapshot'] .stored-sheets i + i {
  transform: translate(-2%, 1%) rotate(-3deg);
}
.binding {
  right: -3%;
  bottom: 7%;
  display: flex;
  gap: 0.28em;
  align-items: center;
  background: #222;
  color: white;
  padding: 0.2em 0.45em;
  font: 0.66rem var(--mono);
  opacity: 0;
  translate: 0 -0.6rem;
  transition:
    opacity 0.2s,
    translate 0.32s var(--move);
}
[data-stage='snapshot'] .binding {
  opacity: 1;
  translate: 0;
}
.proof-outputs {
  gap: 1rem;
  border-top: 1px solid var(--rim);
}
.proof-outputs button {
  min-height: 44px;
  padding: 0;
  background: none;
  border: 0;
  color: var(--quiet);
  font-size: 0.78rem;
}
.proof-outputs [aria-pressed='true'] {
  color: var(--atlas-ink);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 0.35em;
}
@container (max-width:525px) {
  .specimen {
    grid-template: 1fr auto / 47% minmax(0, 1fr);
    align-items: center;
  }
  .press-bed {
    grid-area: 1/1/3/2;
    padding: 1rem 0.75rem;
    min-height: 0;
  }
  .impression {
    width: min(90%, 7.5rem);
    aspect-ratio: 1.03;
  }
  .field-slip small {
    font-size: 0.49rem;
    margin-bottom: 0.18rem;
  }
  .field-slip b {
    font-size: 0.72rem;
  }
  .field-slip strong {
    font-size: 0.75rem;
  }
  .field-slip small {
    white-space: nowrap;
  }
  .field-slip strong:lang(en) {
    font-size: 0.57rem;
    overflow-wrap: normal;
  }
  .binding {
    font-size: 0.5rem;
  }
  .specimen-heading {
    display: grid;
    align-self: end;
    border: 0;
    padding: 0.24rem 0;
    margin-inline: 0.5rem;
  }
  .proof-outputs {
    flex-wrap: wrap;
    gap: 0 0.65rem;
    align-self: start;
    margin-inline: 0.5rem;
  }
  .proof-outputs button {
    font-size: 0.7rem;
  }
}

[data-stage='renderer'] .field-slip {
  translate: 0 -0.28rem;
  box-shadow: 0 0.3rem 0 -0.15rem #64646466;
  background: #fbfbfb;
  color: #181818;
}
[data-stage='renderer'] .blank-slots {
  opacity: 1;
}
[data-stage='renderer'] .type-sheet {
  opacity: 0.72;
}
</style>
