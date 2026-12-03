// 点按、拖动或用键盘聚焦图表控件后，在实页检查控件与外层轨道。
export function checkInteractionFocus(
  focused: Element | null = document.activeElement,
) {
  const figure = focused?.closest('figure[data-diagram]')

  if (!figure) throw new Error('图表内没有焦点')

  for (let item = focused; item && item !== figure; item = item.parentElement) {
    const style = getComputedStyle(item)

    if (parseFloat(style.opacity) === 0) continue
    if (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0)
      throw new Error('交互出现外框 ' + item.className)
  }
}
