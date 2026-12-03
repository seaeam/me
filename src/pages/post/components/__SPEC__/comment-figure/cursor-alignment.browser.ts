// 在评论文章的开发页调用，竖边与圆点的实际位置需要浏览器排版。
export async function checkCursorAlignment() {
  const plot = document.querySelector<HTMLElement>('.recovery')!
  const steps = plot.querySelectorAll<HTMLButtonElement>('.trace button')
  const axis = plot.querySelector('.axis')!
  const badge = plot.querySelector<HTMLElement>('.cursor')!

  for (const [step, id] of [
    [0, 42],
    [2, 47],
    [0, 42],
  ] as const) {
    steps[step].click()
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    await Promise.all(axis.getAnimations().map((motion) => motion.finished))

    const point = plot.querySelector('[aria-current="location"] .point')!
    const tick = point.getBoundingClientRect()
    const label = badge.getBoundingClientRect()
    const style = getComputedStyle(badge)

    const edgeCenter =
      id === 42
        ? label.left + parseFloat(style.borderLeftWidth) / 2
        : label.right - parseFloat(style.borderRightWidth) / 2

    const offset = edgeCenter - (tick.left + tick.width / 2)

    if (
      badge.querySelector('output')?.textContent !== String(id) ||
      Math.abs(offset) > 0.1
    )
      throw new Error(`Cursor at ${id}: label edge is ${offset}px off center`)
  }
}

// 游标到达右端时，其定位轨道也应留在图内。
export async function checkCursorWidth() {
  const plot = document.querySelector<HTMLElement>('.recovery')!

  plot.querySelectorAll<HTMLButtonElement>('.trace button')[2].click()
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  await Promise.all(
    plot
      .getAnimations({ subtree: true })
      .map((a) => a.finished.catch(() => {})),
  )
  if (plot.scrollWidth > plot.clientWidth + 1)
    throw new Error('The applied cursor enlarges the recovery figure')
}
