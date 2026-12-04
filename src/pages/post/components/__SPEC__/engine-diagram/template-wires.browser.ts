function templateEdges() {
  const board = document.querySelector('[data-diagram="architecture"]')!
  const nodes = [...board.querySelectorAll<HTMLButtonElement>('.map-node')]

  return [...board.querySelectorAll('g[role="img"]')].map((edge) => {
    const title = edge.querySelector('title')!.textContent!.trim()
    const [from, to] = title.split(' → ')

    const source = nodes.find(
      (node) => node.getAttribute('aria-label') === from,
    )!

    const target = nodes.find((node) => node.getAttribute('aria-label') === to)!

    const mark = target.matches('.renderer')
      ? target
      : target.querySelector('.atlas-mark')!

    return { edge, source, mark: mark.getBoundingClientRect(), title }
  })
}

export function checkTemplateRowSpacing() {
  for (const { source, mark, title } of templateEdges()) {
    const bottom = source.getBoundingClientRect().bottom
    const label = source.querySelector('.atlas-tag')!.getBoundingClientRect()

    if (mark.top - Math.max(bottom, label.bottom) < 18)
      throw new Error(title + ' 的两行节点之间没有足够的连线空间')
  }
}

export function checkTemplateWireEnds() {
  for (const { edge, mark, title } of templateEdges()) {
    const line = edge.querySelector<SVGPathElement>('.atlas-line')!
    const tip = edge.querySelector('use')!.getBoundingClientRect()
    const length = line.getTotalLength()
    const matrix = line.getScreenCTM()!
    const end = line.getPointAtLength(length).matrixTransform(matrix)
    const tipX = tip.left + tip.width / 2

    if (
      Math.abs(end.x - tipX) > 1 ||
      Math.abs(end.y - tip.bottom) > 1 ||
      Math.abs(end.y - mark.top) > 1 ||
      tip.left < mark.left ||
      tip.right > mark.right
    )
      throw new Error(title + ' 的线尾、箭尖和目标上边缘没有对齐')
  }
}
