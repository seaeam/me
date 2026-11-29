<script setup lang="ts">
import { useId } from 'vue'
import NameMerge from './name-merge.vue'
import RichTextMirror from './rich-text-mirror.vue'
import RejoinSession from './rejoin-session.vue'
import '../figure-surface.css'
import './style.css'

defineProps<{
  kind: 'concurrent-names' | 'rich-text-mirror' | 'rejoin-session'
  locale: 'zh' | 'en'
}>()

const id = useId()

const titles = {
  zh: {
    'concurrent-names': '两个人编辑同一个项目名',
    'rich-text-mirror': '一次加粗的两条路径',
    'rejoin-session': '发起人重连时的正文来源',
  },
  en: {
    'concurrent-names': 'Two edits to one project name',
    'rich-text-mirror': 'Two paths for one bold mark',
    'rejoin-session': 'Restoring the description on rejoin',
  },
}
</script>
<template>
  <figure class="post-figure collab-figure" :aria-labelledby="id">
    <figcaption :id="id">{{ titles[locale][kind] }}</figcaption>
    <NameMerge v-if="kind === 'concurrent-names'" :locale="locale" />
    <RichTextMirror v-else-if="kind === 'rich-text-mirror'" :locale="locale" />
    <RejoinSession v-else :locale="locale" />
  </figure>
</template>
