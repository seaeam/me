<script setup lang="ts">
import { computed } from 'vue'
import FormattedPhrase from '../collaboration-figure/formatted-phrase.vue'
import { approval, projectNames } from '../collaboration-figure/example'

interface Receipt {
  changed: boolean
  delay: number
}

const props = defineProps<{
  locale: 'zh' | 'en'
  origin: number | null
  preview: Receipt
  form: Receipt
  editor: Receipt
}>()

const name = computed(() => projectNames[props.locale])
const phrase = computed(() => approval[props.locale])

const captions = computed(() =>
  props.locale === 'zh'
    ? ['本地预览', '对端表单', '对端编辑器']
    : ['Local preview', 'Peer form', 'Peer editor'],
)
</script>
<template>
  <div class="sync-receipts" :class="{ tracing: origin !== null }">
    <div
      class="receipt"
      :class="{ receiving: preview.changed }"
      :style="{ '--arrival': preview.delay + 'ms' }">
      <div class="receipt-label">
        <i class="i-ph-file-arrow-down" aria-hidden="true" />{{ captions[0] }}
      </div>
      <output :aria-label="captions[0]" role="group">
        <span class="preview-name">
          <span
            class="splice"
            :class="{ inserted: preview.changed && origin === 0 }"
            aria-hidden="true"
            ><span :data-ink="name.prefix" /></span
          ><span v-if="preview.changed && origin === 0" class="atlas-sr">{{
            name.prefix
          }}</span
          >{{ name.base }}
        </span>
        <FormattedPhrase
          :text="phrase"
          :bold="preview.changed && origin === 1" />
      </output>
    </div>
    <div
      class="receipt"
      :class="{ receiving: form.changed }"
      :style="{ '--arrival': form.delay + 'ms' }">
      <div class="receipt-label">
        <i class="i-ph-clipboard-text" aria-hidden="true" />{{ captions[1] }}
      </div>
      <output
        :aria-label="captions[1]"
        role="group"
        class="form-values"
        :class="{ markup: origin === 1 }">
        <span class="form-name" :aria-hidden="origin === 1">
          <span
            class="splice"
            :class="{ inserted: form.changed && origin === 0 }"
            aria-hidden="true"
            ><span :data-ink="name.prefix" /></span
          ><span v-if="form.changed && origin === 0" class="atlas-sr">{{
            name.prefix
          }}</span
          >{{ name.base + name.suffix }}
        </span>
        <span class="form-html" :aria-hidden="origin !== 1">
          &lt;p&gt;<b v-if="form.changed && origin === 1">&lt;strong&gt;</b
          >{{ phrase
          }}<b v-if="form.changed && origin === 1">&lt;/strong&gt;</b>&lt;/p&gt;
        </span>
      </output>
    </div>
    <div
      class="receipt"
      :class="{ receiving: editor.changed }"
      :style="{ '--arrival': editor.delay + 'ms' }">
      <div class="receipt-label">
        <i class="i-ph-note-pencil" aria-hidden="true" />{{ captions[2] }}
      </div>
      <output :aria-label="captions[2]" role="group">
        <FormattedPhrase
          :text="phrase"
          :bold="editor.changed && origin === 1" />
      </output>
    </div>
  </div>
</template>
<style scoped>
.sync-receipts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-bottom: 1px solid var(--rim);
  background: var(--stock);
}
.receipt {
  min-width: 0;
  padding: 0.7rem clamp(0.7rem, 2.3cqi, 1.15rem) 0.9rem;
}
.receipt + .receipt {
  border-inline-start: 1px solid var(--rim);
}
.receipt-label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.74rem;
  color: var(--quiet);
  min-height: 1.6rem;
}
.receipt-label i {
  font-size: 1.05rem;
}
.receipt output {
  display: grid;
  align-content: start;
  gap: 0.18rem;
  margin-top: 0.24rem;
  color: var(--atlas-ink);
  font:
    1rem/1.4 Georgia,
    'Songti SC',
    serif;
  transition: opacity 0.23s;
}
.tracing .receipt:not(.receiving) output {
  opacity: 0.6;
}
.receipt-label::after {
  content: '';
  height: 2px;
  background: currentColor;
  flex: 1;
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.32s var(--move);
}
.receiving .receipt-label::after {
  transform: scaleX(1);
}
.preview-name {
  font-size: 0.82rem;
  font-weight: 600;
}
.splice {
  display: inline-grid;
  grid-template-columns: 0fr;
  vertical-align: bottom;
  transition: grid-template-columns 0.33s var(--move);
}
.splice > span {
  min-width: 0;
  overflow: hidden;
}
.splice > span::before {
  content: attr(data-ink);
  white-space: pre;
  text-decoration: underline;
  text-underline-offset: 0.16em;
}
.splice.inserted {
  grid-template-columns: 1fr;
  transition-delay: var(--arrival);
}
.form-values > span {
  grid-area: 1/1;
  align-self: start;
  transition:
    opacity 0.22s,
    translate 0.28s var(--move);
}
.form-values .form-html {
  font: 0.71rem/1.5 var(--mono);
  overflow-wrap: anywhere;
}
.form-values:not(.markup) .form-html,
.form-values.markup .form-name {
  opacity: 0;
  translate: 0 0.25rem;
}
.receiving :deep(.bold .phrase-ink)::before,
.receiving :deep(.bold .phrase-ink)::after,
.receiving .receipt-label::after {
  transition-delay: var(--arrival);
}
.receiving .form-html b {
  animation: receipt-tag 0.18s ease-out var(--arrival) backwards;
}
@keyframes receipt-tag {
  from {
    opacity: 0;
  }
}
@container (max-width:525px) {
  .sync-receipts {
    grid-template-columns: 1fr;
  }
  .receipt {
    display: grid;
    grid-template-columns: minmax(5.7rem, 33%) minmax(0, 1fr);
    gap: 0.7rem;
    align-items: center;
    padding: 0.45rem 0.8rem;
    min-height: 2.7rem;
  }
  .receipt + .receipt {
    border-inline-start: 0;
    border-top: 1px solid var(--rim);
  }
  .receipt-label {
    min-height: 0;
    line-height: 1.35;
  }
  .receipt output {
    margin: 0;
    font-size: 0.91rem;
  }
  .receipt:first-child output {
    display: block;
  }
  .preview-name {
    display: block;
    font-size: 0.72rem;
  }
}
</style>
