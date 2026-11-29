import { computed, ref } from 'vue'

export function useFigureSelection(initial: number | null = null) {
  const selected = ref(initial)
  const hovered = ref<number | null>(null)
  const focused = ref<number | null>(null)

  const active = computed(
    () => hovered.value ?? focused.value ?? selected.value,
  )

  function controls(index: number) {
    return {
      pointerenter(event: PointerEvent) {
        if (event.pointerType !== 'touch') hovered.value = index
      },
      pointerleave() {
        hovered.value = null
      },
      focus() {
        hovered.value = null
        focused.value = index
      },
      blur() {
        focused.value = null
      },
      click() {
        hovered.value = null
        focused.value = null
        selected.value =
          initial === null && selected.value === index ? null : index
      },
    }
  }

  return { active, selected, controls }
}
