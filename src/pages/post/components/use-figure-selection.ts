import { computed, ref } from 'vue'

export function useFigureSelection(initial: number | null = null) {
  const selected = ref(initial)
  const hovered = ref<number | null>(null)
  const focused = ref<number | null>(null)

  const active = computed(
    () => hovered.value ?? focused.value ?? selected.value,
  )

  function pin(index: number) {
    hovered.value = null
    focused.value = null
    selected.value = index
  }

  function controls(index: number) {
    return {
      pointerenter(event: PointerEvent) {
        // WebKit can synthesize mouse entry while a touch scroll moves a node.
        if (
          event.pointerType === 'touch' ||
          window.matchMedia?.('(hover: none)').matches
        )
          return

        hovered.value = index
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

  return { active, selected, controls, pin }
}

// Keyboard activation should leave focus on the destination when its link disappears.
export function focusRouteNode(
  event: MouseEvent,
  board: HTMLElement | undefined,
  index: number,
) {
  if (event.detail === 0) board?.querySelectorAll('button')[index]?.focus()
}
