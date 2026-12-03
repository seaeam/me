<script setup lang="ts">
import { computed, ref } from 'vue'
import { hideCatalogLabel, museumProjects } from '../staggered-record/projects'

const props = defineProps<{ locale: 'zh' | 'en' }>()

const labels = {
  zh: {
    editor: '编辑器',
    current: '当前链接',
    history: '历史链接',
    device: '本地草稿',
    cloud: '最近一次保存',
    archive: '发布时的快照',
    save: '保存改动',
    saved: '当前链接已与保存的正文同步。',
    dirty: '有未保存的改动。当前链接仍读取上一次保存的正文。',
    openCurrent: '打开当前链接',
    openHistory: '打开历史链接',
    liveDetail: '读取云端简历，再按其中的精确绑定取模板。',
    historyDetail: '读取发布时封存的正文快照、模板定义和素材清单。',
    projects: '项',
  },
  en: {
    editor: 'Editor',
    current: 'Current link',
    history: 'Historical link',
    device: 'Local draft',
    cloud: 'Last cloud save',
    archive: 'Published snapshot',
    save: 'Save changes',
    saved: 'The current link shows the saved content.',
    dirty: 'Unsaved edits. The current link still reads the previous save.',
    openCurrent: 'Open current link',
    openHistory: 'Open historical link',
    liveDetail:
      'Read the cloud résumé and load the exact version in its binding.',
    historyDetail:
      'Read the content snapshot, template definition and asset manifest stored at publication.',
    projects: 'projects',
  },
}

const copy = computed(() => labels[props.locale])
const hidden = ref(false)
const savedHidden = ref(false)
const reader = ref<'current' | 'history' | null>(null)
const revision = ref(0)
const dirty = computed(() => hidden.value !== savedHidden.value)

function projects(hide: boolean) {
  return museumProjects.filter((p) => !hide || p.id !== 'catalog')
}

const links = computed(
  () =>
    [
      {
        id: 'current',
        name: copy.value.current,
        source: copy.value.cloud,
        action: copy.value.openCurrent,
        items: projects(savedHidden.value),
        icon: 'i-ph-cloud',
      },
      {
        id: 'history',
        name: copy.value.history,
        source: copy.value.archive,
        action: copy.value.openHistory,
        items: museumProjects,
        icon: 'i-ph-archive',
      },
    ] as const,
)

function save() {
  savedHidden.value = hidden.value
  revision.value++
}
</script>
<template>
  <div class="share-routing">
    <div class="draft">
      <small><i class="i-ph-pencil-simple" /> {{ copy.device }}</small>
      <h3>{{ copy.editor }}</h3>
      <ul :aria-label="copy.editor">
        <TransitionGroup name="project-row">
          <li v-for="project in projects(hidden)" :key="project.id">
            {{ project.name[locale] }}
          </li>
        </TransitionGroup>
      </ul>
      <label
        ><input v-model="hidden" type="checkbox" />{{
          hideCatalogLabel[locale]
        }}</label
      >
      <button type="button" class="press" :disabled="!dirty" @click="save">
        <i class="i-ph-floppy-disk" />{{ copy.save }}
      </button>
    </div>
    <div class="readers">
      <div v-for="link in links" :key="link.id" class="reader">
        <i
          v-if="link.id === 'current' && revision"
          :key="revision"
          class="save-signal"
          aria-hidden="true" />
        <div class="reader-head">
          <small class="fine">{{ link.source }}</small>
          <button
            type="button"
            :aria-label="link.action"
            :aria-expanded="reader === link.id"
            @click="reader = reader === link.id ? null : link.id">
            <i :class="link.icon" />{{ link.name }}
            <i class="i-ph-caret-down" />
          </button>
        </div>
        <ul :aria-label="link.name">
          <TransitionGroup name="project-row">
            <li v-for="project in link.items" :key="project.id">
              {{ project.name[locale] }}
            </li>
          </TransitionGroup>
        </ul>
        <Transition name="unfold"
          ><div v-if="reader === link.id" class="source-detail">
            <div>
              <output>{{
                link.id === 'current' ? copy.liveDetail : copy.historyDetail
              }}</output>
            </div>
          </div></Transition
        >
      </div>
    </div>
  </div>
  <p role="status" class="fig-detail system-note">
    {{ dirty ? copy.dirty : copy.saved }}
  </p>
</template>
<style scoped>
.share-routing {
  display: grid;
  grid-template-columns: 0.9fr 1.25fr;
  align-items: stretch;
}
.draft {
  background: #1e1e1e;
  color: white;
  padding: clamp(1.1rem, 3vw, 2rem);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
}
.draft small {
  color: #ccc;
  font: 0.72rem var(--mono);
}
h3 {
  margin: 0.3rem 0 0.6rem;
  font-size: 1.5rem;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  font-size: 0.85rem;
  line-height: 1.6;
}
ul {
  position: relative;
}
.project-row-move,
.project-row-enter-active,
.project-row-leave-active {
  transition:
    transform 0.38s var(--ease),
    opacity 0.22s;
}
.project-row-enter-from,
.project-row-leave-to {
  opacity: 0;
  transform: translateX(-0.5rem);
}
.project-row-leave-active {
  position: absolute;
}
.draft ul {
  width: 100%;
  min-height: 5.2rem;
}
.draft li::before,
.reader li::before {
  content: '—';
  opacity: 0.55;
  margin-right: 0.45rem;
}
.draft label {
  margin: 0.7rem 0 0.5rem;
  font-size: 0.78rem;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  cursor: pointer;
}
.draft input {
  accent-color: #fff;
}
.draft .press {
  background: white;
  color: #191919;
}
.readers {
  padding: 1.2rem 1.2rem 1.2rem 2rem;
  display: grid;
  gap: 0.6rem;
  background: var(--surface);
}
.reader {
  position: relative;
  align-self: center;
  border-radius: 0;
  border: 1px solid var(--rule);
  background: var(--paper);
  padding: 0.8rem 1rem;
}
.reader::before {
  content: '';
  position: absolute;
  width: 2rem;
  right: 100%;
  top: 50%;
  border-top: 1px solid var(--fig-muted);
}
.reader:nth-child(2)::before {
  border-top-style: dashed;
}
.reader:nth-child(2) {
  box-shadow:
    2px 3px 0 var(--surface),
    3px 4px 0 var(--rule);
}
.reader-head {
  display: grid;
  gap: 0.15rem;
}
.reader button {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  text-align: start;
  width: 100%;
  font-size: 1rem;
  line-height: 1.4;
}
.reader button i:last-child {
  margin-left: auto;
  transition: transform 0.3s;
}
.reader button:hover {
  text-decoration: underline;
  text-underline-offset: 0.22rem;
}
.reader button[aria-expanded='true'] i:last-child {
  transform: rotate(180deg);
}
.reader ul {
  margin-top: 0.4rem;
}
.source-detail {
  display: grid;
  grid-template-rows: 1fr;
}
.source-detail > div {
  min-height: 0;
  overflow: hidden;
}
.unfold-enter-active,
.unfold-leave-active {
  transition:
    grid-template-rows 0.35s var(--ease),
    opacity 0.28s;
}
.unfold-enter-from,
.unfold-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}
.reader output {
  display: block;
  border-top: 1px solid var(--rule);
  margin-top: 0.5rem;
  padding-top: 0.5rem;
  font-size: 0.8rem;
  line-height: 1.5;
  animation: fig-reveal 0.3s var(--ease);
}
.save-signal {
  position: absolute;
  top: calc(50% - 3px);
  left: -2rem;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--fig-ink);
  animation: deliver 0.6s var(--ease) both;
}
@keyframes deliver {
  0% {
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
  90% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateX(2rem);
  }
}
@media (max-width: 530px) {
  .share-routing {
    grid-template-columns: 1fr;
  }
  .draft {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 0.6rem;
  }
  .draft ul {
    grid-column: 2;
    grid-row: 1/4;
    min-height: 0;
  }
  .draft h3 {
    grid-column: 1;
  }
  .draft label,
  .draft .press {
    grid-column: 1/-1;
    justify-self: start;
  }
  .readers {
    position: relative;
    padding: 0.8rem 1rem 0.8rem 1.7rem;
  }
  .reader::before {
    width: 1rem;
  }
  .readers::before {
    content: '';
    position: absolute;
    top: 0;
    bottom: 25%;
    left: 0.7rem;
    border-left: 1px solid var(--fig-muted);
  }
}
</style>
