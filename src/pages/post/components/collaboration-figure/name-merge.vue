<script setup lang="ts">
import { computed, ref } from 'vue'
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
  <div class="collab-stage">
    <div class="collab-pair">
      <div class="collab-pane tone-teal">
        <span class="pane-label"
          ><i class="i-ph-pencil-simple" aria-hidden="true" />{{
            copy.host
          }}</span
        >
        <output
          ><span v-if="prefix" class="inserted">{{ name.prefix }}</span
          >{{ name.base
          }}<span v-if="deliveredSuffix" class="inserted">{{
            name.suffix
          }}</span></output
        >
        <button
          type="button"
          class="fig-action"
          :disabled="prefix"
          :aria-label="copy.prefix"
          @click="prefix = true">
          {{ copy.prefix }}
        </button>
        <button
          class="send-edit"
          type="button"
          :disabled="!prefix || deliveredPrefix"
          :aria-label="locale === 'zh' ? '发给协作者' : 'Send to collaborator'"
          @click="deliveredPrefix = prefix">
          <i
            :class="deliveredPrefix ? 'i-ph-check' : 'i-ph-paper-plane-tilt'"
            aria-hidden="true" />{{
            deliveredPrefix
              ? locale === 'zh'
                ? '已送达'
                : 'Delivered'
              : locale === 'zh'
                ? '发给协作者'
                : 'Send to collaborator'
          }}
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
          ><span v-if="deliveredPrefix" class="inserted">{{ name.prefix }}</span
          >{{ name.base
          }}<span v-if="suffix" class="inserted">{{
            name.suffix
          }}</span></output
        >
        <button
          type="button"
          class="fig-action"
          :disabled="suffix"
          :aria-label="copy.suffix"
          @click="suffix = true">
          {{ copy.suffix }}
        </button>
        <button
          class="send-edit"
          type="button"
          :disabled="!suffix || deliveredSuffix"
          :aria-label="locale === 'zh' ? '发给发起人' : 'Send to host'"
          @click="deliveredSuffix = suffix">
          <i
            :class="deliveredSuffix ? 'i-ph-check' : 'i-ph-paper-plane-tilt'"
            aria-hidden="true" />{{
            deliveredSuffix
              ? locale === 'zh'
                ? '已送达'
                : 'Delivered'
              : locale === 'zh'
                ? '发给发起人'
                : 'Send to host'
          }}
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
