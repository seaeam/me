// 在实页取样；DOM 环境不进行排版，无法检验裁剪距离和运动中的边界。
export async function checkPressMotion(
  kind: 'page-slices' | 'runtime' | 'print-sequence',
) {
  const figure = document.querySelector('[data-diagram="' + kind + '"]')!
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  const click = (selector: string) =>
    figure.querySelector<HTMLButtonElement>(selector)!.click()

  if (kind === 'page-slices') {
    const strip = figure.querySelector<HTMLElement>('.folio-manuscript')

    if (!strip) throw new Error('纸页中没有可裁剪的连续原稿')

    const frame = figure.querySelector('.folio-proof')!.getBoundingClientRect()
    const paper = figure.querySelector('.press-proof')!.getBoundingClientRect()

    if (
      Math.abs(paper.left - frame.left) > 1 ||
      Math.abs(paper.right - frame.right) > 1
    )
      throw new Error('分栏简历的纸面与预览框左右边界不一致')

    const top = () => strip.getBoundingClientRect().top
    const start = top()

    click('.page-register button:nth-child(2)')
    await wait(100)

    const middle = top()

    await wait(600)

    const end = top()

    if (
      !(start > middle && middle > end) ||
      Math.abs(start - end - paper.height * 0.92) > 1
    )
      throw new Error('第二页未展示原稿上移 92 单位的过程')
  } else if (kind === 'runtime') {
    const asset = figure.querySelector<SVGElement>('.runtime-asset')

    if (!asset) throw new Error('图上缺少可观察加载状态的模板素材')

    click('.figure-controls button:nth-child(2)')
    click('.fig-action')
    await wait(460)
    click('.fig-action')
    await wait(100)

    const opacity = Number(getComputedStyle(asset).opacity)

    await wait(600)
    if (!(
      opacity > 0 &&
      opacity < 1 &&
      Number(getComputedStyle(asset).opacity) === 1
    ))
      throw new Error('素材从读取到就绪时没有逐步显现')
  } else {
    click('.figure-controls button:nth-child(2)')
    await wait(95)

    const rect = (selector: string) =>
      figure.querySelector(selector)!.getBoundingClientRect()

    const edge = rect('.copy-edge').top
    const content = rect('.content-edge').top
    const band = rect('.difference')

    if (
      Math.abs(band.top - Math.min(edge, content)) > 1 ||
      Math.abs(band.bottom - Math.max(edge, content)) > 1
    )
      throw new Error('过渡中的余量阴影偏离了纸边和正文边界')
  }
}

export async function checkEditedContent() {
  const figure = document.querySelector('[data-diagram="runtime"]')!

  figure
    .querySelector<HTMLButtonElement>('.figure-controls button:nth-child(3)')!
    .click()
  await new Promise((resolve) => setTimeout(resolve, 600))

  const added = figure.querySelector<SVGGeometryElement>('.edited-lines')

  if (!added || parseFloat(getComputedStyle(added).strokeDashoffset) !== 0)
    throw new Error('改过的项目介绍没有显现在测量页')

  figure.querySelector<HTMLButtonElement>('.fig-action')!.click()
  await new Promise((resolve) => setTimeout(resolve, 600))
  if (
    !added.isConnected ||
    parseFloat(getComputedStyle(added).strokeDashoffset) !== 0
  )
    throw new Error('生成快照后丢失了改过的项目介绍')
}
