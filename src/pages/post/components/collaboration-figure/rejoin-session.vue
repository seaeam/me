<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { approval } from './example'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const phase = ref<'asking' | 'peer-restored' | 'done'>('done')
let playback: ReturnType<typeof setTimeout> | undefined

const labels = {
  zh: {
    before: '“',
    after: '”是在上次保存后加粗的。',
    replay: '模拟刷新',
    condition: '重连时',
    result: '发起人恢复的正文',
    waiting: '正在询问在线成员',
    fallback: '无人回应，读取存档',
    rows: [
      {
        title: '协作者在线',
        source: '取回对方的实时副本',
        restored: '保留粗体',
      },
      {
        title: '只剩发起人',
        source: '读取上次保存的正文',
        restored: '恢复为普通字重',
      },
    ],
    status: {
      asking: '发起人刷新后正文为空，先询问在线成员。',
      'peer-restored': '协作者已发回粗体。独自重连时，正在读取上次保存的正文。',
      done: '协作者在线时保留粗体。只剩发起人时，恢复上次保存的普通字重。',
    },
  },
  en: {
    before: 'The collaborator bolded “',
    after: '” after the last save.',
    replay: 'Replay refresh',
    condition: 'On rejoining',
    result: 'Text restored for the host',
    waiting: 'Asking for a live copy',
    fallback: 'No reply. Reading saved text…',
    rows: [
      {
        title: 'Peer online',
        source: 'From their live document',
        restored: 'Bold retained',
      },
      {
        title: 'Host alone',
        source: 'From the saved résumé',
        restored: 'Regular weight restored',
      },
    ],
    status: {
      asking:
        'The host starts with an empty document and asks for a live copy.',
      'peer-restored':
        'The collaborator returned bold text. The host alone is reading the last save.',
      done: 'With a collaborator online, the host recovers the bold text. Alone, the host recovers the regular weight from the last save.',
    },
  },
}

const copy = computed(() => labels[props.locale])

function replay() {
  clearTimeout(playback)
  phase.value = 'asking'
  // Space the two outcomes apart so the reader can follow each source.
  playback = setTimeout(() => {
    phase.value = 'peer-restored'
    playback = setTimeout(() => {
      phase.value = 'done'
    }, 820)
  }, 620)
}

const rows = computed(() =>
  copy.value.rows.map((row, index) => {
    const ready =
      phase.value === 'done' || (index === 0 && phase.value === 'peer-restored')

    const pending =
      phase.value === 'asking' ? copy.value.waiting : copy.value.fallback

    return { ...row, ready, note: ready ? row.restored : pending }
  }),
)

onBeforeUnmount(() => clearTimeout(playback))
</script>
<template>
  <div class="rejoin-comparison" :lang="locale">
    <header class="refresh-bar">
      <p>
        {{ copy.before }}<strong>{{ approval[locale] }}</strong
        >{{ copy.after }}
      </p>
      <button type="button" class="replay" @click="replay">
        <i class="i-ph-arrows-clockwise" aria-hidden="true" />{{ copy.replay }}
      </button>
    </header>
    <table class="cases">
      <thead>
        <tr>
          <th scope="col">{{ copy.condition }}</th>
          <th scope="col">{{ copy.result }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, index) in rows"
          :key="index"
          :class="{ restored: row.ready }">
          <th scope="row">
            <div class="origin">
              <span class="source">
                <b>{{ row.title }}</b>
                <small>{{ row.source }}</small>
              </span>
              <span class="route" aria-hidden="true"><i /></span>
            </div>
          </th>
          <td>
            <output
              :aria-label="row.title"
              aria-live="off"
              :data-passage="approval[locale]">
              <Transition name="ink">
                <component
                  :is="index === 0 ? 'strong' : 'span'"
                  v-if="row.ready"
                  >{{ approval[locale] }}</component
                >
              </Transition>
            </output>
            <span class="weight-note">
              <span
                v-for="label in [row.restored, copy.waiting, copy.fallback]"
                :key="label"
                :class="{ current: label === row.note }"
                >{{ label }}</span
              >
            </span>
          </td>
        </tr>
      </tbody>
    </table>
    <p
      class="spoken-status"
      role="status"
      aria-live="polite"
      aria-atomic="true">
      {{ copy.status[phase] }}
    </p>
  </div>
</template>
<style scoped>
.rejoin-comparison {
  --edge: clamp(0.85rem, 3cqi, 1.55rem);
  --ease: cubic-bezier(0.22, 0.72, 0.22, 1);
  border-top: 2px solid var(--accent);
  border-bottom: 1px solid var(--seam);
}
.refresh-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.55rem 1rem;
  padding: 0.85rem var(--edge);
}
.refresh-bar p {
  margin: 0;
  font-size: 0.94rem;
  line-height: 1.6;
}
.refresh-bar strong {
  font-weight: 750;
}
.replay {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.4rem 0.85rem;
  border: 0;
  border-radius: 4px;
  background: var(--accent);
  color: var(--paper);
  font-size: 0.85rem;
  font-weight: 600;
  line-height: 1.3;
  transition: background-color 0.18s;
}
.replay:active,
.replay:focus-visible {
  text-decoration: underline;
  text-underline-offset: 0.22em;
}
@media (hover: hover) {
  .replay:hover {
    background: color-mix(in srgb, var(--accent) 85%, var(--paper));
  }
}
.cases {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  color: var(--accent);
}
.cases :is(th, td) {
  text-align: start;
  vertical-align: middle;
}
.cases th:first-child {
  width: 47%;
}
.cases thead th {
  padding: 0.55rem var(--edge);
  border-block: 1px solid var(--seam);
  font-size: 0.76rem;
  font-weight: 500;
  line-height: 1.35;
  color: var(--muted);
}
.cases tbody :is(th, td) {
  padding: 1.15rem var(--edge);
}
.cases tbody tr + tr > * {
  border-block-start: 1px solid var(--seam);
}
.cases td {
  background: var(--sheet);
}
.origin {
  display: flex;
  align-items: center;
  gap: clamp(0.35rem, 2.5cqi, 1.5rem);
}
.source {
  min-width: 0;
}
.source b {
  display: block;
  font-size: clamp(0.95rem, 2.2cqi, 1.15rem);
  line-height: 1.4;
}
.source small,
.weight-note {
  display: block;
  margin-top: 0.2rem;
  font-weight: 400;
  color: var(--muted);
  font-size: 0.8rem;
  line-height: 1.45;
}
.weight-note {
  display: grid;
}
.weight-note > span {
  grid-area: 1 / 1;
  visibility: hidden;
}
.weight-note .current {
  visibility: visible;
}
.route {
  flex: 1;
  display: block;
  position: relative;
  min-width: 0.75rem;
  height: 1px;
  background: var(--seam);
}
.route i {
  position: absolute;
  inset: 0;
  color: var(--accent);
  background: currentColor;
  transform: scaleX(0);
  transform-origin: left;
  opacity: 0;
  transition:
    transform 0.32s var(--ease),
    opacity 0.18s;
}
.route i::after {
  content: '';
  position: absolute;
  right: 0;
  top: -2px;
  width: 5px;
  height: 5px;
  border: solid currentColor;
  border-width: 1px 1px 0 0;
  rotate: 45deg;
}
.restored .route i {
  transform: scaleX(1);
  opacity: 1;
}
.cases output {
  display: grid;
  position: relative;
  font:
    400 clamp(1.4rem, 4.15cqi, 2.15rem)/1.2 Georgia,
    'Songti SC',
    'STSong',
    serif;
  letter-spacing: -0.035em;
  overflow-wrap: anywhere;
}
.cases output::before,
.cases output > * {
  grid-area: 1 / 1;
}
.cases output strong,
.cases output::before {
  font-weight: 800;
}
.cases output::before {
  /* Reserve the bold specimen's line breaks while its fragment is empty. */
  content: attr(data-passage);
  visibility: hidden;
}
.cases output::after {
  content: '';
  position: absolute;
  inset: 0.1em auto auto 0;
  height: 0.85em;
  width: 1.5px;
  background: var(--muted);
  transition: opacity 0.15s;
}
.restored output::after {
  opacity: 0;
}
.ink-enter-active,
.ink-leave-active {
  transition:
    opacity 0.22s,
    transform 0.32s var(--ease);
}
.ink-enter-from {
  opacity: 0;
  transform: translateX(-0.55em);
}
.ink-leave-to {
  opacity: 0;
  transform: translateY(-0.12em);
}
.spoken-status {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@container collaboration (max-width: 28rem) {
  .refresh-bar {
    flex-wrap: wrap;
  }
  .cases th:first-child {
    width: 46%;
  }
  .cases tbody :is(th, td) {
    padding: 0.9rem var(--edge);
  }
  .origin {
    gap: 0.45rem;
  }
}
</style>
