<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { figureCopy } from './copy'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const copy = computed(() => figureCopy[props.locale])
const layout = ref(0)
const inspected = ref<'skills' | 'project'>('skills')
const paper = ref<HTMLElement>()

const regions = computed(() => (layout.value ? ['sidebar', 'main'] : ['main']))
const skillRegion = computed(() => (layout.value ? 'sidebar' : 'main'))

const fieldKey = computed(() =>
  inspected.value === 'project'
    ? 'project_experience/p1/projectName'
    : 'skill_specialty/s1/skill',
)

const regionName = computed(() =>
  inspected.value === 'project' || !layout.value
    ? copy.value.main
    : copy.value.sidebar,
)

async function changeLayout(index: number, restoreFocus = false) {
  if (index === layout.value) return

  const sheet = paper.value!
  const blocks = ['.resume-header', '.project-body', '.skills-block']

  const origins = blocks.map((selector) => {
    const block = sheet.querySelector<HTMLElement>(selector)!
    const rect = block.getBoundingClientRect()

    block.getAnimations?.().forEach((animation) => animation.cancel())

    return rect
  })

  layout.value = index
  await nextTick()

  if (restoreFocus)
    sheet
      .querySelector<HTMLElement>('.skills-block')
      ?.focus({ preventScroll: true })
  if (
    !sheet.animate ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return

  const targets = blocks.map((selector) => {
    const block = sheet.querySelector<HTMLElement>(selector)!

    return { block, target: block.getBoundingClientRect() }
  })

  for (const [i, { block, target }] of targets.entries()) {
    const origin = origins[i]
    const endColor = getComputedStyle(block).color

    const endBackground = getComputedStyle(
      block.closest('.paper-sidebar') ?? sheet,
    ).backgroundColor

    block.animate(
      [
        {
          transform: `translate(${origin.left - target.left}px, ${origin.top - target.top}px)`,
          width: origin.width + 'px',
          color: endColor,
          backgroundColor: endBackground,
        },
        {
          transform: 'none',
          width: target.width + 'px',
          color: endColor,
          backgroundColor: endBackground,
        },
      ],
      { duration: 500, easing: 'cubic-bezier(.35,0,.2,1)' },
    )
  }
}

function moveSkills(event: MouseEvent) {
  inspected.value = 'skills'
  changeLayout(1 - layout.value, event.detail === 0)
}
</script>
<template>
  <div class="figure-controls">
    <button
      v-for="(label, i) in copy.layouts"
      :key="label"
      type="button"
      :aria-pressed="layout === i"
      @click="changeLayout(i)">
      <i :class="i ? 'i-ph-columns' : 'i-ph-rows'" aria-hidden="true" />{{
        label
      }}
    </button>
  </div>
  <div class="layout-comparison press-table">
    <div class="layout-stage press-mat">
      <div
        ref="paper"
        class="paper press-proof"
        :class="{ 'two-columns': layout }">
        <div
          v-for="(region, i) in regions"
          :key="region"
          :class="'paper-' + region">
          <header v-if="i === 0" class="resume-header">{{ copy.name }}</header>
          <div v-if="region === 'main'" class="project-body">
            <strong class="section-bar">{{ copy.projects }}</strong>
            <button
              type="button"
              class="project-type"
              :class="{ inspecting: inspected === 'project' }"
              :aria-label="
                locale === 'zh' ? '检查项目字段' : 'Inspect project field'
              "
              @click="inspected = 'project'">
              {{ copy.project
              }}<i class="i-ph-crosshair-simple" aria-hidden="true" />
            </button>
            <p>{{ copy.excerpt }}</p>
            <span class="press-lines project-lines" aria-hidden="true" />
          </div>
          <button
            v-if="region === skillRegion"
            type="button"
            class="skills-block"
            :class="{ inspecting: inspected === 'skills' }"
            :aria-label="
              locale === 'zh' ? '切换技能区域' : 'Move skills section'
            "
            @click="moveSkills">
            <strong
              >{{ copy.skills
              }}<i class="i-ph-arrows-left-right" aria-hidden="true"
            /></strong>
            <span v-for="(skill, j) in ['SQL', 'Python']" :key="skill"
              >{{ skill }} · {{ copy.skillLevels[j] }}</span
            >
          </button>
        </div>
      </div>
      <span class="sheet-legend press-caps">{{ copy.sheet }} · A4</span>
    </div>
    <div aria-live="polite" class="field-ledger" :data-field="inspected">
      <span class="ledger-label press-caps">{{
        locale === 'zh' ? '字段映射' : 'Field mapping'
      }}</span>
      <div :key="inspected" class="field-reading">
        <b>{{ inspected === 'project' ? copy.project : 'SQL' }}</b>
        <span>{{
          inspected === 'project'
            ? 'p1 · projectName'
            : 's1 · ' + copy.skillLevels[0]
        }}</span>
      </div>
      <div class="ledger-item">
        <span>{{ locale === 'zh' ? '字段键' : 'Field key' }}</span>
        <code>{{ fieldKey }}</code>
      </div>
      <div class="ledger-item destination">
        <i class="i-ph-corner-down-right" aria-hidden="true" />
        <code :key="regionName">{{ regionName }}</code>
      </div>
    </div>
  </div>
</template>
<style scoped src="./style.css"></style>
