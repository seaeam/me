<script setup lang="ts">
import { computed, ref } from 'vue'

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

const copy = computed(() =>
  props.locale === 'en'
    ? {
        host: 'Host',
        guest: 'Collaborator',
        prefix: 'Prepend 门店',
        suffix: 'Append 试点版',
        exchange: 'Exchange edits',
        reset: 'Reset',
        initial: 'Both start with 排班系统 (shift scheduling).',
        pending: 'Local edits are waiting to be exchanged.',
        synced: 'Both copies have received the same edits.',
      }
    : {
        host: '发起人',
        guest: '协作者',
        prefix: '在开头加「门店」',
        suffix: '在末尾加「试点版」',
        exchange: '交换修改',
        reset: '重置',
        initial: '两端的项目名都是「排班系统」。',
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
  <div class="collab-stage">
    <div class="collab-pair">
      <div class="collab-pane tone-teal">
        <span class="pane-label"
          ><i class="i-ph-pencil-simple" aria-hidden="true" />{{
            copy.host
          }}</span
        >
        <output
          ><span v-if="prefix" class="inserted">门店</span>排班系统<span
            v-if="deliveredSuffix"
            class="inserted"
            >试点版</span
          ></output
        >
        <button
          type="button"
          class="fig-action"
          :disabled="prefix"
          :aria-label="copy.prefix"
          @click="prefix = true">
          {{ copy.prefix }}
        </button>
      </div>
      <i class="i-ph-arrows-left-right collab-wire" aria-hidden="true" />
      <div class="collab-pane tone-purple">
        <span class="pane-label"
          ><i class="i-ph-pencil-simple" aria-hidden="true" />{{
            copy.guest
          }}</span
        >
        <output
          ><span v-if="deliveredPrefix" class="inserted">门店</span
          >排班系统<span v-if="suffix" class="inserted">试点版</span></output
        >
        <button
          type="button"
          class="fig-action"
          :disabled="suffix"
          :aria-label="copy.suffix"
          @click="suffix = true">
          {{ copy.suffix }}
        </button>
      </div>
    </div>
  </div>
  <div class="collab-footer">
    <p aria-live="polite">
      {{
        pending ? copy.pending : prefix || suffix ? copy.synced : copy.initial
      }}
    </p>
    <div class="collab-actions">
      <button
        class="fig-action"
        type="button"
        :aria-label="copy.exchange"
        :disabled="!pending"
        @click="exchange">
        <i class="i-ph-arrows-left-right" aria-hidden="true" />{{
          copy.exchange
        }}
      </button>
      <button
        class="collab-reset"
        type="button"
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
