<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const alone = ref(false)

const copy = computed(() =>
  props.locale === 'en'
    ? {
        options: ['Peer still online', 'Host alone'],
        from: ['Peer’s document', 'Résumé snapshot'],
        host: 'Rejoining host',
        notes: [
          'The peer answers yjs-sync-request with its current document. The host applies that update and skips HTML seeding.',
          'With no peer present, the host can seed an empty fragment from the available HTML. A nonempty fragment is left as it is.',
        ],
      }
    : {
        options: ['协作者仍在线', '只剩发起人'],
        from: ['协作者的文档', '简历快照'],
        host: '重新加入的发起人',
        notes: [
          '协作者响应 yjs-sync-request，发回当前文档。发起人应用这份更新，跳过 HTML 初始化。',
          '没有其他成员在场时，发起人可以用已有 HTML 填充空片段。片段里已有内容就跳过。',
        ],
      },
)
</script>
<template>
  <div class="figure-controls">
    <button
      v-for="(option, i) in copy.options"
      :key="i"
      type="button"
      :aria-pressed="alone === Boolean(i)"
      @click="alone = Boolean(i)">
      <i :class="i ? 'i-ph-user' : 'i-ph-users'" aria-hidden="true" />{{
        option
      }}
    </button>
  </div>
  <div class="collab-stage">
    <div class="collab-pair">
      <div class="collab-pane" :class="alone ? 'tone-blue' : 'tone-purple'">
        <span class="pane-label">{{ copy.from[Number(alone)] }}</span>
        <output :key="String(alone)" class="inserted"
          ><i
            :class="alone ? 'i-ph-code' : 'i-ph-tree-structure'"
            aria-hidden="true" />{{ alone ? 'HTML' : 'Y.Doc' }}</output
        >
      </div>
      <i class="i-ph-arrow-right collab-wire wire-live" aria-hidden="true" />
      <div class="collab-pane tone-teal">
        <span class="pane-label">{{ copy.host }}</span><samp
          >Y.XmlFragment</samp
        >
      </div>
    </div>
  </div>
  <div class="collab-footer">
    <p aria-live="polite">{{ copy.notes[Number(alone)] }}</p>
  </div>
</template>
