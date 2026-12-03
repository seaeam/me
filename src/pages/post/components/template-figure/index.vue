<script setup lang="ts">
import FigureRange from '../figure-range.vue'
import { computed, nextTick, ref, useId } from 'vue'
import type { BlogFigure } from '@/lib/markdown-content'
import { figureCopy, pipelineCopy } from './copy'
import { useFigureSelection } from '../use-figure-selection'
import '../figure-surface.css'

const props = defineProps<{
  kind: Extract<BlogFigure, 'templates' | 'pipeline'>
  locale: 'zh' | 'en'
}>()

const copy = computed(() => figureCopy[props.locale])
const titleId = useId()

const skills = ['SQL', 'Python']

const layout = ref(0)
const paper = ref<HTMLElement>()
const { active, selected, controls, pin } = useFigureSelection(0)
const phase = computed(() => active.value ?? 0)

const phases = [
  {
    icon: 'i-ph-brackets-curly',
    tone: 'teal',
    symbol: ['adaptResume', 'Content'],
  },
  {
    icon: 'i-ph-tree-structure',
    tone: 'blue',
    symbol: ['Declarative', 'Renderer'],
  },
  { icon: 'i-ph-scissors', tone: 'purple', symbol: ['buildPage', 'Segments'] },
  { icon: 'i-ph-printer', tone: 'green', symbol: ['validatePrint', 'Regions'] },
]

const pipeline = computed(() => pipelineCopy[props.locale])
const current = computed(() => pipeline.value.steps[phase.value])

async function changeLayout(index: number) {
  if (index === layout.value) return

  const from = paper.value
    ?.querySelector('.skills-block')
    ?.getBoundingClientRect()

  layout.value = index
  await nextTick()

  const block = paper.value?.querySelector<HTMLElement>('.skills-block')

  if (
    !from ||
    !block?.animate ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return

  const to = block.getBoundingClientRect()

  block.animate(
    [
      {
        transform:
          'translate(' +
          (from.left - to.left) +
          'px, ' +
          (from.top - to.top) +
          'px)',
        opacity: 0.6,
      },
      { transform: 'translate(0, 0)', opacity: 1 },
    ],
    { duration: 320, easing: 'cubic-bezier(.2,.65,.25,1)' },
  )
}
</script>

<template>
  <figure
    :data-diagram="kind"
    class="post-figure template-figure"
    :aria-labelledby="titleId">
    <template v-if="kind === 'templates'">
      <figcaption>
        <strong :id="titleId">{{ copy.templates }}</strong>
      </figcaption>
      <div class="figure-controls">
        <button
          v-for="(label, i) in copy.layouts"
          :key="i"
          type="button"
          :aria-pressed="layout === i"
          @click="changeLayout(i)">
          <i :class="i ? 'i-ph-columns' : 'i-ph-rows'" aria-hidden="true" />
          {{ label }}
        </button>
      </div>
      <div class="layout-comparison">
        <div class="module-source tone-teal">
          <small
            ><i class="i-ph-brackets-curly" aria-hidden="true" />
            {{ copy.data }}</small
          >
          <code>skill_specialty</code>
          <div class="tokens">
            <span v-for="skill in skills" :key="skill">{{ skill }}</span>
          </div>
          <p aria-live="polite">
            <span :key="layout">{{ layout ? copy.sidebar : copy.main }}</span>
          </p>
        </div>
        <i class="figure-arrow i-ph-arrow-right" aria-hidden="true" />
        <div class="sheet-stage">
          <div ref="paper" class="paper" :class="{ 'two-columns': layout }">
            <div v-if="layout" class="paper-sidebar">
              <b>{{ copy.name }}</b>
              <button
                class="skills-block"
                type="button"
                :aria-label="
                  locale === 'zh' ? '切换技能区域' : 'Move skills section'
                "
                @click="changeLayout(1 - layout)">
                <strong>{{ copy.skills }}</strong>
                <span v-for="(skill, i) in skills" :key="skill">
                  {{ skill }} · {{ copy.skillLevels[i] }}
                </span>
                <i class="i-ph-arrows-left-right" aria-hidden="true" />
              </button>
            </div>
            <div class="paper-main">
              <b v-if="!layout">{{ copy.name }}</b>
              <strong>{{ copy.projects }}</strong>
              <span>{{ copy.project }}</span>
              <span>{{ copy.excerpt }}</span>
              <button
                v-if="!layout"
                class="skills-block"
                type="button"
                :aria-label="
                  locale === 'zh' ? '切换技能区域' : 'Move skills section'
                "
                @click="changeLayout(1 - layout)">
                <strong>{{ copy.skills }}</strong>
                <span v-for="(skill, i) in skills" :key="skill">
                  {{ skill }} · {{ copy.skillLevels[i] }}
                </span>
                <i class="i-ph-arrows-left-right" aria-hidden="true" />
              </button>
            </div>
          </div>
          <small>{{ copy.sheet }}</small>
        </div>
      </div>
    </template>
    <template v-else>
      <figcaption>
        <strong :id="titleId">{{ pipeline.title }}</strong>
      </figcaption>
      <div class="pipeline-console">
        <div class="pipeline-steps">
          <button
            v-for="(step, i) in pipeline.steps"
            :key="i"
            type="button"
            :aria-pressed="selected === i"
            :class="['tone-' + phases[i].tone, { chosen: phase === i }]"
            v-on="controls(i)">
            <i :class="phases[i].icon" aria-hidden="true" /><span>{{
              step.name
            }}</span>
          </button>
        </div>
        <div aria-live="polite" class="pipeline-readout">
          <div :key="phase" class="pipeline-detail">
            <div class="phase-box tone-blue">
              <small>{{ pipeline.input }}</small>
              <code>{{ current.from }}</code>
            </div>
            <div class="operator" :class="'tone-' + phases[phase].tone">
              <i :class="phases[phase].icon" aria-hidden="true" />
              <code
                >{{ phases[phase].symbol[0] }}<wbr />{{
                  phases[phase].symbol[1]
                }}</code
              >
            </div>
            <div class="phase-box tone-purple" :data-phase="phase">
              <div class="phase-specimen" aria-hidden="true">
                <i
                  v-for="page in phase === 2 ? 3 : 1"
                  :key="page"
                  :style="{ '--page': page }"
                  ><b v-if="phase === 3">PDF</b><b v-else-if="!phase">{ }</b
                  ><span v-else
                /></i>
              </div>
              <small>{{ pipeline.output }}</small>
              <code>{{ current.to }}</code>
            </div>
          </div>
          <div class="fig-detail">
            <p :key="phase">{{ current.detail }}</p>
          </div>
        </div>
      </div>
      <div class="lab-scrub">
        <span
          >{{ pipeline.steps[phase].name }} <b>{{ phase + 1 }} / 4</b></span
        ><FigureRange
          :model-value="phase"
          :max="3"
          :label="pipeline.title"
          :value-text="current.name"
          @update:model-value="pin" />
      </div>
    </template>
  </figure>
</template>

<style scoped src="./style.css"></style>
