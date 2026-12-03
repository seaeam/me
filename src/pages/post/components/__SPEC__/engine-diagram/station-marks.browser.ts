// 在含架构图的实页运行，核对节点符号与直接操作的引文。
export function checkStationMarks() {
  const nodes = document.querySelectorAll<HTMLButtonElement>(
    '.route-atlas .map-node',
  )

  if (!nodes.length) throw new Error('No architecture diagram on this page')

  const symbols = new Set<string>()

  for (const node of nodes) {
    const symbol = node.querySelector('i')
    const quote = node.querySelector('mark')
    const label = node.getAttribute('aria-label')

    if (quote?.textContent && label) continue
    if (!symbol || !label) throw new Error('Missing station label or symbol')

    const style = getComputedStyle(symbol)

    const paint =
      style.maskImage === 'none' ? style.backgroundImage : style.maskImage

    if (paint === 'none' || symbols.has(paint))
      throw new Error('Missing or repeated station symbol: ' + label)

    symbols.add(paint)
  }
}
