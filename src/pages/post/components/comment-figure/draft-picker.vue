<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'

const props = defineProps<{
  options: string[]
  selected: number
  custom: string
  label: string
}>()

const emit = defineEmits<{ select: [index: number] }>()
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const listId = useId()
const open = ref(false)
const active = ref(0)
const current = computed(() => props.options[props.selected] ?? props.custom)
let prefix = ''
let lastKeyTime = 0

function show() {
  active.value = Math.max(0, props.selected)
  prefix = ''
  open.value = true
  trigger.value?.focus({ preventScroll: true })
}

function choose(index: number) {
  emit('select', index)
  open.value = false
  trigger.value?.focus({ preventScroll: true })
}

function closeOutside(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false
}

function onKey(event: KeyboardEvent) {
  if (event.isComposing || event.metaKey || event.ctrlKey) return

  const last = props.options.length - 1

  switch (event.key) {
    case 'Enter':
    case ' ':
      if (open.value) choose(active.value)
      else show()

      break
    case 'ArrowDown':
    case 'ArrowUp':
      if (!open.value) show()
      else
        active.value = Math.max(
          0,
          Math.min(last, active.value + (event.key === 'ArrowDown' ? 1 : -1)),
        )

      break
    case 'Home':
    case 'End':
      if (!open.value) show()

      active.value = event.key === 'Home' ? 0 : last
      break
    case 'Escape':
      if (!open.value) return

      open.value = false
      break
    case 'Tab':
      open.value = false

      return
    default: {
      if (event.key.length !== 1) return
      if (!open.value) show()

      prefix =
        (event.timeStamp - lastKeyTime < 600 ? prefix : '') +
        event.key.toLowerCase()
      lastKeyTime = event.timeStamp

      const match = props.options.findIndex((option) =>
        option.toLowerCase().startsWith(prefix),
      )

      if (match >= 0) active.value = match
    }
  }
  event.preventDefault()
}

onMounted(() => document.addEventListener('pointerdown', closeOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeOutside))
</script>

<template>
  <div ref="root" class="draft-picker">
    <button
      ref="trigger"
      type="button"
      class="trigger"
      role="combobox"
      aria-haspopup="listbox"
      :aria-label="label + ' · ' + current"
      :aria-expanded="open"
      :aria-controls="listId"
      :aria-activedescendant="open ? listId + '-' + active : undefined"
      @click="open ? (open = false) : show()"
      @blur="open = false"
      @keydown="onKey">
      <i class="i-ph-stack" aria-hidden="true" />
      <span>{{ current }}</span>
      <i class="i-ph-caret-down caret" aria-hidden="true" />
    </button>
    <ul
      v-show="open"
      :id="listId"
      class="choices"
      role="listbox"
      :aria-label="label">
      <li
        v-for="(option, i) in options"
        :id="listId + '-' + i"
        :key="i"
        role="option"
        :aria-selected="i === selected"
        :class="{ active: i === active }"
        @pointermove="active = i"
        @mousedown.prevent
        @click="choose(i)">
        <span>{{ option }}</span>
        <i v-if="i === selected" class="i-ph-check" aria-hidden="true" />
      </li>
    </ul>
  </div>
</template>

<style scoped>
.draft-picker {
  position: relative;
  width: fit-content;
  max-width: 100%;
  font-size: 0.84rem;
}
.trigger,
.choices li {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  color: var(--fig-ink);
}
.trigger {
  max-width: 100%;
  min-width: 8rem;
  min-height: 2.15rem;
  padding: 0.35rem 0.65rem;
  border: 1px solid var(--rule);
  border-radius: 0.45rem;
  background: var(--paper);
  text-align: start;
  font-size: inherit;
  transition:
    border-color 0.16s,
    background-color 0.16s;
}
.trigger > i {
  flex: none;
  color: var(--pen);
}
.caret {
  margin-inline-start: auto;
  transition: transform 0.16s ease-out;
}
.trigger[aria-expanded='true'] .caret {
  transform: rotate(180deg);
}
.trigger:hover,
.trigger[aria-expanded='true'] {
  border-color: color-mix(in srgb, var(--pen) 50%, var(--rule));
  background: color-mix(in srgb, var(--pen) 4%, var(--paper));
}
.choices {
  z-index: 5;
  position: absolute;
  inset: calc(100% + 0.3rem) auto auto 0;
  box-sizing: border-box;
  width: max-content;
  min-width: max(100%, 12rem);
  max-width: calc(100vw - 4.5rem);
  margin: 0;
  padding: 0.25rem;
  list-style: none;
  border: 1px solid var(--rule);
  border-radius: 0.55rem;
  background: var(--paper);
  box-shadow: 0 0.35rem 1.15rem light-dark(#00000012, #0006);
  animation: draft-open 0.14s ease-out;
}
@keyframes draft-open {
  from {
    transform: translateY(-3px);
  }
  to {
    transform: none;
  }
}
.choices li {
  justify-content: space-between;
  min-height: 2.15rem;
  padding: 0.35rem 0.65rem;
  border-radius: 0.3rem;
  cursor: pointer;
}
.choices li.active {
  background: color-mix(in srgb, var(--pen) 8%, var(--paper));
}
.choices li[aria-selected='true'] {
  color: var(--pen);
  font-weight: 550;
}
.choices li i {
  flex: none;
}
@media (max-width: 620px) {
  .trigger,
  .choices li {
    min-height: 44px;
  }
}
</style>
