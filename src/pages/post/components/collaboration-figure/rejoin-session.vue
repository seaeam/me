<script setup lang="ts">
import { computed, ref } from 'vue'
import { approval } from './example'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const inspecting = ref(false)
const alone = ref(false)

const copy = computed(() =>
  props.locale === 'en'
    ? {
        options: ['Peer still online', 'Host alone'],
        from: ['Peer’s document', 'Résumé snapshot'],
        host: 'Rejoining host',
        notes: [
          'The peer answers yjs-sync-request with its live Y.Doc, including the bold mark added since the last save.',
          'With no peer online, the host seeds the empty fragment from the last save. In this example the saved HTML still has plain text.',
        ],
      }
    : {
        options: ['协作者仍在线', '只剩发起人'],
        from: ['协作者的文档', '简历快照'],
        host: '重新加入的发起人',
        notes: [
          '协作者响应 yjs-sync-request，发回的 Y.Doc 里已经有了上次保存后加上的粗体。',
          '只剩发起人时，空片段从上次保存的 HTML 恢复。这里保存时还没加粗，所以恢复出来的是常规字重。',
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
        <span class="pane-label">{{ copy.host }}</span>
        <samp
          ><strong v-if="!alone">{{ approval[locale] }}</strong
          ><template v-else>{{ approval[locale] }}</template></samp
        >
      </div>
    </div>
  </div>
  <div class="restore-source">
    <button
      type="button"
      class="fig-action"
      :aria-expanded="inspecting"
      :aria-label="locale === 'en' ? 'Inspect source' : '查看来源'"
      @click="inspecting = !inspecting">
      <i class="i-ph-code" aria-hidden="true" />{{
        locale === 'en' ? 'Inspect source' : '查看来源'
      }}
    </button>
    <pre v-if="inspecting">{{
      alone
        ? '&lt;p&gt;' + approval[locale] + '&lt;/p&gt;'
        : 'yjs-sync-request → Y.Doc'
    }}</pre>
  </div>
  <div class="collab-footer">
    <p aria-live="polite">{{ copy.notes[Number(alone)] }}</p>
  </div>
</template>
