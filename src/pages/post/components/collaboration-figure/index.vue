<script setup lang="ts">
import { useId } from 'vue'
import NameMerge from './name-merge.vue'
import InboxHandoff from './inbox-handoff.vue'
import RichTextMirror from './rich-text-mirror.vue'
import RejoinSession from './rejoin-session.vue'
import '../figure-surface.css'
import './style.css'

defineProps<{
  kind:
    'inbox-handoff' | 'concurrent-names' | 'rich-text-mirror' | 'rejoin-session'
  locale: 'zh' | 'en'
}>()

const id = useId()

const titles = {
  zh: {
    'inbox-handoff': '一条远端修改怎样回到输入框',
    'concurrent-names': '两个人编辑同一个项目名',
    'rich-text-mirror': '加粗从编辑器到预览的时序',
    'rejoin-session': '刷新后，刚加的粗体还在吗？',
  },
  en: {
    'inbox-handoff': 'How a remote edit reaches the input',
    'concurrent-names': 'Two edits to one project name',
    'rich-text-mirror': 'When a bold edit reaches the preview',
    'rejoin-session': 'Does bold text survive a refresh?',
  },
}
</script>
<template>
  <figure
    :data-diagram="kind"
    class="post-figure article-chart collab-figure"
    :class="{ 'editing-figure': kind === 'rich-text-mirror' }"
    :aria-labelledby="id">
    <figcaption :id="id">{{ titles[locale][kind] }}</figcaption>
    <NameMerge v-if="kind === 'concurrent-names'" :locale="locale" />
    <InboxHandoff v-else-if="kind === 'inbox-handoff'" :locale="locale" />
    <RichTextMirror v-else-if="kind === 'rich-text-mirror'" :locale="locale" />
    <RejoinSession v-else :locale="locale" />
  </figure>
</template>
