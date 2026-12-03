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
      <span>{{ current }}</span>
      <i class="i-ph-caret-down caret" aria-hidden="true" />
    </button>
    <Transition name="unfold">
      <ul
        v-show="open"
        :aria-hidden="!open"
        :inert="open ? undefined : true"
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
    </Transition>
  </div>
</template>

<style scoped>
.draft-picker {
  position: relative;
  min-width: 0;
  font-size: 0.86rem;
}
.trigger,
.choices li {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--proof-text);
}
.trigger {
  max-width: 100%;
  min-height: 44px;
  padding: 0.35rem 0.55rem;
  border: 0;
  background: transparent;
  text-align: start;
  font-size: inherit;
}
.trigger > span {
  line-height: 1.35;
}
.caret {
  flex: none;
  transition: transform 160ms;
}
.trigger[aria-expanded='true'] .caret {
  transform: rotate(180deg);
}
.trigger:hover,
.trigger[aria-expanded='true'],
.choices li.active {
  background: var(--proof-tint);
}
.choices {
  z-index: 5;
  position: absolute;
  inset: calc(100% + 2px) auto auto 0;
  width: max-content;
  min-width: 100%;
  max-width: min(16rem, 70vw);
  margin: 0;
  padding: 0.25rem;
  border: 1px solid var(--proof-rule);
  background: var(--proof-white);
  list-style: none;
  box-shadow: 0.2rem 0.25rem 0
    color-mix(in srgb, var(--proof-text) 10%, transparent);
}
.unfold-enter-active,
.unfold-leave-active {
  transition:
    opacity 140ms ease-out,
    transform 190ms cubic-bezier(0.2, 0.7, 0.25, 1),
    clip-path 190ms ease-out;
}
.unfold-enter-from,
.unfold-leave-to {
  opacity: 0;
  transform: translateY(-0.28rem);
  clip-path: inset(0 0 22%);
}
.unfold-enter-to,
.unfold-leave-from {
  clip-path: inset(-0.35rem);
}
.choices li {
  justify-content: space-between;
  min-height: 44px;
  padding: 0.35rem 0.55rem;
  line-height: 1.4;
  cursor: pointer;
}
.choices li[aria-selected='true'] {
  color: var(--proof-ink);
}
.choices li i {
  flex: none;
}
</style>
