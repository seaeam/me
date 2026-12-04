// Run in the campus frame with a person or vehicle selected.
export function checkSelectionControls() {
  const card = document.querySelector('#card:not([hidden])')

  if (!card) throw new Error('尚未选中地图对象')

  const bounds = card.getBoundingClientRect()
  const stage = card.parentElement.getBoundingClientRect()

  const tag = document
    .querySelector('#tagSel:not([hidden])')
    ?.getBoundingClientRect()

  for (const button of document.querySelectorAll('.tools button')) {
    const rect = button.getBoundingClientRect()

    if (
      rect.left < bounds.right &&
      rect.right > bounds.left &&
      rect.top < bounds.bottom &&
      rect.bottom > bounds.top
    )
      throw new Error(button.getAttribute('aria-label') + '与详情卡重叠')
    if (
      tag &&
      bounds.top - stage.top > bounds.left - stage.left &&
      rect.left < tag.right &&
      rect.right > tag.left &&
      rect.top < tag.bottom &&
      rect.bottom > tag.top
    )
      throw new Error(button.getAttribute('aria-label') + '与选中标签重叠')
  }
}
