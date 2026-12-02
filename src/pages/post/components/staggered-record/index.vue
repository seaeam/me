<script setup lang="ts">
import { computed, ref } from 'vue'
import { hideCatalogLabel, museumProjects } from './projects'
import '../figure-surface.css'

defineProps<{ locale: 'zh' | 'en' }>()

const hideCatalog = ref(false)

const visible = computed(() =>
  museumProjects
    .filter((project) => project.id !== 'catalog' || !hideCatalog.value)
    .map((project, index) => ({
      ...project,
      index,
      style: index % 2 === 0 ? 'entryOdd' : 'entryEven',
    })),
)

const loan = computed(() => visible.value.find((item) => item.id === 'loans')!)
</script>

<template>
  <figure class="post-figure staggered-record">
    <figcaption>
      {{
        locale === 'en'
          ? 'Hide the first project and watch the other two move'
          : '隐藏一条经历，看后面两条怎样移位'
      }}
    </figcaption>
    <label class="figure-controls">
      <input v-model="hideCatalog" type="checkbox" />
      {{ hideCatalogLabel[locale] }}
    </label>
    <ol
      :aria-label="
        locale === 'en' ? 'Project entry layout' : '项目经历排版示意'
      ">
      <li v-for="project in visible" :key="project.id" :class="project.style">
        <small>{{ project.date }}</small>
        <strong>{{ project.name[locale] }}</strong>
        <code>{{ project.style }}</code>
      </li>
    </ol>
    <output class="fig-detail">
      <span v-if="locale === 'en'"
        >{{ loan.name.en }} is at index {{ loan.index }} in the visible list and
        uses <code>{{ loan.style }}</code>.</span
      >
      <span v-else
        >“{{ loan.name.zh }}”在可见列表中的下标为 {{ loan.index }}，采用
        <code>{{ loan.style }}</code>。</span
      >
      <span
        >{{ locale === 'en' ? 'Title field' : '标题字段' }}
        <code>project_experience/{{ loan.id }}/projectName</code></span
      >
    </output>
  </figure>
</template>

<style scoped>
.figure-controls {
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}
input {
  accent-color: var(--fig-ink);
}
ol {
  display: grid;
  gap: 0.65rem;
  margin: 0;
  padding: 1rem 1.5rem;
  list-style: none;
  background: var(--surface);
}
li {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.2rem 0.6rem;
  align-items: baseline;
  padding: 0.5rem 0.75rem;
  border-inline-start: 1px solid var(--teal);
  background: var(--paper);
}
li small {
  grid-column: 1 / -1;
  color: var(--fig-muted);
}
li code {
  font-size: 0.78rem;
  color: var(--fig-muted);
}
.entryOdd {
  margin-right: 28px;
}
.entryEven {
  margin-left: 28px;
}
.fig-detail {
  display: grid;
  gap: 0.35rem;
  overflow-wrap: anywhere;
  font-size: 0.86rem;
}
@media (max-width: 580px) {
  ol {
    padding-inline: 1rem;
  }
}
</style>
