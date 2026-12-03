<script setup lang="ts">
import { computed, ref } from 'vue'
import { hideCatalogLabel, museumProjects } from './projects'
import '../figure-surface.css'
import '../template-system-figure/style.css'

defineProps<{ locale: 'zh' | 'en' }>()

const hideCatalog = ref(false)
const selectedId = ref('loans')

const visible = computed(() =>
  museumProjects
    .filter((p) => !hideCatalog.value || p.id !== 'catalog')
    .map((project, index) => ({
      ...project,
      index,
      even: index % 2 === 1,
      style: index % 2 === 1 ? 'entryEven' : 'entryOdd',
    })),
)

function retireEntry(element: Element) {
  element.setAttribute('inert', '')
}

const tracked = computed(
  () =>
    visible.value.find((item) => item.id === selectedId.value) ??
    visible.value[0],
)
</script>
<template>
  <figure class="post-figure system-figure staggered-record">
    <figcaption>
      {{
        locale === 'zh'
          ? '隐藏一条经历，看后面两条怎样移位'
          : 'Hide the first project and watch the other two move'
      }}
    </figcaption>
    <div class="entry-bench">
      <div class="entry-page">
        <label class="visibility"
          ><input v-model="hideCatalog" type="checkbox" />{{
            hideCatalogLabel[locale]
          }}</label
        >
        <div class="entry-ruler" aria-hidden="true"><span>28 px</span></div>
        <ol
          :aria-label="
            locale === 'zh' ? '项目经历排版示意' : 'Project entry layout'
          ">
          <TransitionGroup name="reflow" @before-leave="retireEntry">
            <li
              v-for="project in visible"
              :key="project.id"
              :class="project.style">
              <button
                type="button"
                :aria-pressed="project.id === tracked.id"
                :aria-label="project.name[locale]"
                @click="selectedId = project.id">
                <small>{{ project.date }}</small>
                <b>{{ project.name[locale] }}</b>
                <i
                  v-if="project.id === tracked.id"
                  class="i-ph-crosshair"
                  aria-hidden="true" />
              </button>
            </li>
          </TransitionGroup>
        </ol>
      </div>
      <output class="field-probe">
        <span class="probe-label"
          ><i class="i-ph-crosshair" />
          {{ locale === 'zh' ? '跟踪字段' : 'Tracked field' }}</span
        >
        <strong>{{ tracked.name[locale] }}</strong>
        <div class="probe-row">
          <span>item.index</span><b>{{ tracked.index }}</b>
        </div>
        <div class="probe-row">
          <span>style</span><b>{{ tracked.style }}</b>
        </div>
        <div class="probe-row">
          <span>{{ locale === 'zh' ? '左侧留白' : 'Left inset' }}</span><b
            >{{ tracked.even ? 28 : 0 }} px</b
          >
        </div>
        <div
          class="inset-track"
          :class="{ indented: tracked.even }"
          aria-hidden="true">
          <i />
        </div>
        <span class="field-key"
          >project_experience/<wbr />{{ tracked.id }}/<wbr />projectName</span
        >
      </output>
    </div>
  </figure>
</template>
<style scoped>
.entry-bench {
  display: grid;
  grid-template-columns: 1.25fr 0.85fr;
}
.entry-page {
  padding: 1.4rem;
  background: var(--surface);
}
.visibility {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  font-size: 0.86rem;
}
.entry-ruler {
  margin: 1.6rem 0 0.55rem;
  height: 0.5rem;
  border-bottom: 1px solid var(--fig-muted);
  background: repeating-linear-gradient(
    90deg,
    var(--fig-muted) 0 1px,
    transparent 1px 7px
  );
}
.entry-ruler span {
  white-space: nowrap;
  display: block;
  width: 29px;
  position: relative;
  top: -1.05rem;
  font: 0.62rem var(--mono);
  text-align: center;
  border-bottom: 1px solid;
}
ol {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 0;
  min-height: 12.2rem;
  background: linear-gradient(
    90deg,
    var(--rule) 1px,
    transparent 1px 28px,
    var(--rule) 28px 29px,
    transparent 29px
  );
}
li {
  padding-bottom: 0.45rem;
}
li button {
  position: relative;
  display: grid;
  align-content: center;
  gap: 0.15rem;
  text-align: start;
  width: calc(100% - 28px);
  padding: 0.55rem 1.5rem 0.55rem 0.65rem;
  min-height: 3.5rem;
  background: var(--paper);
  border: 1px solid var(--rule);
  border-inline-start: 2px solid var(--fig-muted);
  transition:
    transform 0.5s var(--ease),
    background 0.3s,
    color 0.3s;
  line-height: 1.25;
}
li button[aria-pressed='true'] {
  background: var(--fig-ink);
  color: var(--paper);
  border-color: var(--fig-ink);
}
li small {
  font: 0.63rem var(--mono);
  opacity: 0.8;
}
li b {
  font-size: 0.9rem;
}
li i {
  position: absolute;
  right: 0.55rem;
  top: 50%;
  transform: translateY(-50%);
}
.entryEven button {
  transform: translateX(28px);
}
.reflow-move,
.reflow-enter-active,
.reflow-leave-active {
  transition:
    transform 0.5s var(--ease),
    opacity 0.3s;
}
.reflow-enter-from,
.reflow-leave-to {
  opacity: 0;
  transform: translateY(-0.6rem);
}
.reflow-leave-active {
  position: absolute;
  width: 100%;
}
.field-probe {
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: #191919;
  color: white;
  padding: clamp(1rem, 3vw, 1.7rem);
}
.probe-label,
.field-key {
  font: 0.72rem/1.6 var(--mono);
  color: #ccc;
}
.field-probe strong {
  font-size: 1.4rem;
  margin: 0.4rem 0 0.9rem;
}
.probe-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.3rem;
  border-top: 1px solid #555;
  padding: 0.42rem 0;
  font: 0.8rem var(--mono);
}
.probe-row span {
  color: #bbb;
}
.inset-track {
  width: 29px;
  height: 0.4rem;
  position: relative;
  border: 1px solid #999;
  border-top: none;
  margin: 0 0 0.7rem auto;
}
.inset-track i {
  position: absolute;
  bottom: -0.17rem;
  left: -0.16rem;
  width: 0.32rem;
  height: 0.32rem;
  background: #fff;
  border-radius: 50%;
  transition: transform 0.48s var(--ease);
}
.inset-track.indented i {
  transform: translateX(28px);
}
.field-key {
  padding-top: 0.6rem;
  border-top: 1px dashed #666;
  overflow-wrap: anywhere;
}
@media (max-width: 560px) {
  .entry-bench {
    grid-template-columns: 1fr;
  }
  .entry-page,
  .field-probe {
    padding: 1rem;
  }
  .field-probe strong {
    margin: 0.2rem 0 0.4rem;
  }
}
</style>
