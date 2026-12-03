function story() {
  const scene = document.querySelector<HTMLElement>('.annotation-spread')!
  const action = scene.querySelector('button')!

  return { scene, action }
}

async function settle(scene: HTMLElement) {
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  await Promise.all(
    scene
      .getAnimations({ subtree: true })
      .map((a) => a.finished.catch(() => {})),
  )
  await new Promise(requestAnimationFrame)
}

export async function checkMovingQuote() {
  const { scene, action } = story()
  const quote = scene.querySelector('mark')!
  const proof = scene.querySelector('.proof')!
  const line = scene.querySelector<SVGPathElement>('.leader path')!
  const origin = quote.getBoundingClientRect().left
  const question = scene.querySelector('blockquote')!

  function checkAttachment() {
    const head = line.getPointAtLength(0)
    const paper = proof.getBoundingClientRect()
    const word = scene.querySelector('mark')!.getBoundingClientRect()
    const dot = scene.querySelector('.thread-pin')!.getBoundingClientRect()
    const tail = line.getPointAtLength(line.getTotalLength())

    if (
      Math.abs(paper.left + head.x - word.left - word.width / 2) > 2 ||
      Math.abs(paper.top + tail.y - dot.top) > 2
    )
      throw new Error(
        'The connector must join the highlighted word to the discussion',
      )
  }

  await settle(scene)
  checkAttachment()
  action.click()
  await settle(scene)
  checkAttachment()
  if (
    scene.querySelector('mark') !== quote ||
    quote.getBoundingClientRect().left < origin + 12
  )
    throw new Error('Inserting a word should visibly shift the same quote')

  action.click()
  await settle(scene)
  if (scene.querySelector('mark') || getComputedStyle(line).opacity !== '0')
    throw new Error(
      'Replacing the quoted words should remove the highlight and its connector',
    )

  action.click()
  await settle(scene)
  if (
    scene.querySelector('blockquote') !== question ||
    !scene.querySelector('.reply')
  )
    throw new Error('The reply should arrive under the original question')

  action.click()
  await settle(scene)
  checkAttachment()
}

export async function checkActionPosition() {
  const { scene, action } = story()
  const start = action.getBoundingClientRect()

  for (let i = 0; i < 4; i++) {
    action.focus({ preventScroll: true })
    action.click()
    await settle(scene)

    const rect = action.getBoundingClientRect()

    if (
      Math.abs(rect.left - start.left) > 1 ||
      Math.abs(rect.top - start.top) > 1 ||
      Math.abs(rect.width - start.width) > 1 ||
      rect.height < 44
    )
      throw new Error(
        'Every step must leave the action in the same touch target',
      )
  }
}
