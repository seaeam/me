<script setup lang="ts">
import { computed, ref } from 'vue'
import MessageRail from './message-rail.vue'
import { projectNames } from './example'

const props = defineProps<{ locale: 'zh' | 'en' }>()
const prefix = ref(false)
const suffix = ref(false)
const deliveredPrefix = ref(false)
const deliveredSuffix = ref(false)

const pending = computed(
  () =>
    prefix.value !== deliveredPrefix.value ||
    suffix.value !== deliveredSuffix.value,
)

const name = computed(() => projectNames[props.locale])

const copy = computed(() =>
  props.locale === 'en'
    ? {
        host: 'Host',
        guest: 'Collaborator',
        prefix: 'Prepend “Store”',
        suffix: 'Append “Pilot”',
        exchange: 'Exchange edits',
        toGuest: 'Send to collaborator',
        toHost: 'Send to host',
        received: 'Delivered',
        ready: 'Ready to send',
        idle: 'No edit to send',
        hint: 'Tap or drag to send',
        reset: 'Reset',
        initial: 'Both copies start with “Roster”.',
        pending: 'Local edits are waiting to be exchanged.',
        synced: 'Both copies have received the same edits.',
      }
    : {
        host: '发起人',
        guest: '协作者',
        prefix: '在开头加“门店”',
        suffix: '在末尾加“试点版”',
        exchange: '交换修改',
        toGuest: '发给协作者',
        toHost: '发给发起人',
        received: '已送达',
        ready: '待发送',
        idle: '尚无修改',
        hint: '点按或拖动发送',
        reset: '重置',
        initial: '两端的项目名都是“排班系统”。',
        pending: '本地修改尚未全部送达对端。',
        synced: '两端已经收到相同的修改。',
      },
)

function exchange() {
  deliveredPrefix.value = prefix.value
  deliveredSuffix.value = suffix.value
}

function reset() {
  prefix.value = false
  suffix.value = false
  exchange()
}
</script>
<template>
  <div class="name-pair">
    <div
      v-for="side in ['host', 'guest'] as const"
      :key="side"
      class="name-copy">
      <div class="collab-label">
        {{ copy[side] }}
      </div>
      <output
        ><TransitionGroup name="merge-word"
          ><span
            v-if="side === 'host' ? prefix : deliveredPrefix"
            key="prefix"
            class="name-word insert prefix"
            :class="{ incoming: side === 'guest' }"
            >{{ name.prefix }}</span
          ><span key="base" class="name-word">{{ name.base }}</span
          ><span
            v-if="side === 'guest' ? suffix : deliveredSuffix"
            key="suffix"
            class="name-word insert suffix"
            :class="{ incoming: side === 'host' }"
            >{{ name.suffix }}</span
          ></TransitionGroup
        ></output
      >
      <button
        class="collab-button"
        type="button"
        :aria-label="side === 'host' ? copy.prefix : copy.suffix"
        :disabled="side === 'host' ? prefix : suffix"
        @click="side === 'host' ? (prefix = true) : (suffix = true)">
        <i
          v-if="side === 'host' ? prefix : suffix"
          class="i-ph-check"
          aria-hidden="true" />
        <svg
          v-else
          class="word-insert"
          :class="{ append: side === 'guest' }"
          viewBox="0 0 20 16"
          aria-hidden="true">
          <path
            d="M1 8 H7 M4 5 V11 M10 2 V14 M13 5 H19 M13 8 H17 M13 11 H19" /></svg
        >{{ side === 'host' ? copy.prefix : copy.suffix }}
      </button>
    </div>
  </div>
  <div class="merge-wire signal-console">
    <div class="merge-heading">
      <b>Automerge</b><span>{{ copy.hint }}</span>
    </div>
    <MessageRail
      :action="copy.toGuest"
      :label="copy.toGuest"
      :cargo="name.prefix.trim()"
      :payload="
        deliveredPrefix ? copy.received : prefix ? copy.ready : copy.idle
      "
      :pending="prefix && !deliveredPrefix"
      :delivered="deliveredPrefix"
      @send="deliveredPrefix = true" />
    <MessageRail
      :action="copy.toHost"
      :label="copy.toHost"
      :cargo="name.suffix.trim()"
      :payload="
        deliveredSuffix ? copy.received : suffix ? copy.ready : copy.idle
      "
      :pending="suffix && !deliveredSuffix"
      :delivered="deliveredSuffix"
      reverse
      @send="deliveredSuffix = true" />
  </div>
  <div class="collab-footer">
    <p aria-live="polite">
      {{
        pending ? copy.pending : prefix || suffix ? copy.synced : copy.initial
      }}
    </p>
    <div class="collab-actions">
      <button
        type="button"
        class="collab-button primary"
        :aria-label="copy.exchange"
        :disabled="!pending"
        @click="exchange">
        <i class="i-ph-arrows-left-right" aria-hidden="true" />{{
          copy.exchange
        }}
      </button>
      <button
        type="button"
        class="collab-button plain"
        :aria-label="copy.reset"
        :disabled="!prefix && !suffix"
        @click="reset">
        <i class="i-ph-arrow-counter-clockwise" aria-hidden="true" />{{
          copy.reset
        }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.word-insert {
  width: 1.16em;
  height: 1em;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
}
.word-insert.append {
  transform: scaleX(-1);
}

.name-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  background: var(--sheet);
}
.name-copy {
  display: grid;
  grid-template-rows: auto 1fr auto;
  justify-items: start;
  padding: var(--pad);
  gap: 0.8rem;
  min-width: 0;
}
.name-copy + .name-copy {
  border-inline-start: 1px solid var(--seam);
}
.name-copy output {
  position: relative;
  width: 100%;
  font-weight: 550;
  letter-spacing: -0.05em;
  font-size: clamp(1.32rem, 3.5vw, 2.65rem);
  line-height: 1.22;
  margin-block: 0.3rem;
  min-height: 2.45em;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.name-word {
  display: inline-block;
  vertical-align: baseline;
  white-space: pre;
}
.insert {
  color: var(--accent);
  background: var(--highlight);
}
.insert.incoming {
  background: var(--accent);
  color: var(--sheet);
}
.prefix {
  border-block-end: 1px solid currentColor;
  --from: -0.35em;
}
.suffix {
  border-block-end: 1px dashed currentColor;
  --from: 0.35em;
}
.merge-word-move,
.merge-word-enter-active,
.merge-word-leave-active {
  transition:
    transform 0.28s cubic-bezier(0.22, 0.72, 0.2, 1),
    opacity 0.22s;
}
.merge-word-enter-from,
.merge-word-leave-to {
  opacity: 0;
  transform: translateX(var(--from));
}
.merge-word-leave-active {
  position: absolute;
}
.merge-wire {
  padding: 1rem var(--pad);
}
.merge-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.4rem;
  margin-bottom: 0.65rem;
}
.merge-heading b {
  font: 0.95rem var(--mono);
}
.merge-heading span {
  color: var(--wire-muted);
  font-size: 0.73rem;
}
@media (max-width: 520px) {
  .name-copy {
    padding: 0.85rem;
    gap: 0.5rem;
  }
  .name-copy .collab-button {
    font-size: 0.75rem;
    padding-inline: 0.45rem;
  }
}
</style>
