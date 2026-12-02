<script setup lang="ts">
import { computed, ref } from 'vue'
import { hideCatalogLabel, museumProjects } from '../staggered-record/projects'

const props = defineProps<{ locale: 'zh' | 'en' }>()

const labels = {
  zh: {
    editor: '编辑器',
    current: '当前链接',
    history: '历史链接',
    local: '这台设备上的改动',
    cloud: '打开时读云端保存',
    snapshot: '发布时的固定快照',
    save: '保存改动',
    saved: '当前链接读到的正文与编辑器一致。',
    dirty: '有未保存的改动，当前链接仍取上一次保存的正文。',
  },
  en: {
    editor: 'Editor',
    current: 'Current link',
    history: 'Historical link',
    local: 'Edits on this device',
    cloud: 'Last cloud save at the time of opening',
    snapshot: 'Snapshot taken at publication',
    save: 'Save changes',
    saved: 'The current link shows the same content as the editor.',
    dirty:
      'There are unsaved edits. The current link still shows the last save.',
  },
}

const copy = computed(() => labels[props.locale])

const hidden = ref(false)
const savedHidden = ref(false)

const views = computed(() =>
  [
    {
      label: copy.value.editor,
      icon: 'i-ph-pencil-simple',
      source: copy.value.local,
      hidden: hidden.value,
    },
    {
      label: copy.value.current,
      icon: 'i-ph-link',
      source: copy.value.cloud,
      hidden: savedHidden.value,
    },
    {
      label: copy.value.history,
      icon: 'i-ph-clock-counter-clockwise',
      source: copy.value.snapshot,
      hidden: false,
    },
  ].map((view) => ({
    ...view,
    projects: museumProjects.filter(
      (project) => !view.hidden || project.id !== 'catalog',
    ),
  })),
)
</script>
<template>
  <div class="figure-controls share-controls">
    <label
      ><input v-model="hidden" type="checkbox" />
      {{ hideCatalogLabel[locale] }}</label
    >
    <button
      type="button"
      class="fig-action"
      :disabled="savedHidden === hidden"
      @click="savedHidden = hidden">
      <i class="i-ph-floppy-disk" aria-hidden="true" /> {{ copy.save }}
    </button>
  </div>
  <div class="share-sheets">
    <div v-for="view in views" :key="view.label" class="share-sheet">
      <p class="sheet-title">
        <i :class="view.icon" aria-hidden="true" /> {{ view.label }}
      </p>
      <p class="sheet-source">{{ view.source }}</p>
      <ul
        :aria-label="
          locale === 'en'
            ? 'Projects shown in ' + view.label
            : view.label + '显示的项目'
        ">
        <li v-for="project in view.projects" :key="project.id">
          {{ project.name[locale] }}
        </li>
      </ul>
    </div>
  </div>
  <p class="fig-detail system-note" role="status">
    <template v-if="locale === 'en'"
      >The editor shows {{ views[0].projects.length }} projects, the current
      link shows {{ views[1].projects.length }}, and the historical link shows
      {{ views[2].projects.length }}.</template
    >
    <template v-else
      >编辑器 {{ views[0].projects.length }} 项，当前链接
      {{ views[1].projects.length }} 项，历史链接
      {{ views[2].projects.length }} 项。</template
    >
    {{ savedHidden === hidden ? copy.saved : copy.dirty }}
  </p>
</template>

<style scoped>
.share-controls {
  align-items: center;
  justify-content: space-between;
}
.share-controls label {
  display: flex;
  gap: 0.4rem;
  align-items: center;
  cursor: pointer;
  font-size: 0.88rem;
}
input {
  accent-color: var(--post-berry);
}
.share-controls button:disabled {
  cursor: default;
  transform: none;
  color: var(--fig-muted);
  background: var(--surface);
  border-color: var(--rule);
}
.share-sheets {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.9rem;
  padding: 1.15rem 1.5rem;
  background: var(--surface);
}
.share-sheet {
  --source: var(--post-berry);
  padding: 0.75rem;
  border: 1px solid var(--rule);
  border-top: 3px solid var(--source);
  background: var(--paper);
}
.share-sheet:nth-child(2) {
  --source: var(--post-mint);
}
.share-sheet:nth-child(3) {
  --source: var(--post-lilac);
}
.sheet-title {
  margin: 0;
  font-weight: 550;
  color: var(--source);
}
.sheet-source {
  margin: 0.25rem 0 0.65rem;
  font-size: 0.77rem;
  color: var(--fig-muted);
}
ul {
  display: grid;
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.86rem;
}
li {
  padding-inline-start: 0.5rem;
  border-inline-start: 2px solid var(--rule);
}
@media (max-width: 580px) {
  .share-sheets {
    gap: 0.45rem;
    padding: 1rem;
    grid-template-columns: 1fr;
  }
  .share-sheet {
    display: grid;
    grid-template-columns: 1fr 1.05fr;
    align-content: start;
    column-gap: 0.45rem;
  }
  .sheet-source {
    margin: 0.2rem 0 0;
  }
  ul {
    grid-column: 2;
    grid-row: 1 / 3;
  }
}
</style>
