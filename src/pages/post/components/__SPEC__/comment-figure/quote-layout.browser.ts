async function settleProof(proof: HTMLElement) {
  // A wrap can retarget a running leader transition after the first frame.
  for (;;) {
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)

    const active = proof
      .getAnimations({ subtree: true })
      .filter((a) => a.playState === 'running' || a.pending)

    if (!active.length) return

    await Promise.allSettled(active.map((a) => a.finished))
  }
}

// 在英文文章的实页调用。字素尺的行高与换行取决于排版引擎。
export async function checkQuoteLayout() {
  const proof = document.querySelector<HTMLElement>('.quote-lab')!
  const picker = proof.querySelector<HTMLButtonElement>('[role="combobox"]')!

  const glyph = (offset: number) =>
    proof.querySelector<HTMLElement>(`[data-offset="${offset}"]`)!

  proof.style.width = '366px'
  picker.click()
  proof.querySelectorAll<HTMLElement>('[role="option"]')[3].click()
  await document.fonts.ready
  await settleProof(proof)

  try {
    const space = glyph(4).getBoundingClientRect()
    const letter = glyph(3).getBoundingClientRect()

    if (Math.abs(space.height - letter.height) > 1)
      throw new Error('Space offsets must share the type baseline')

    if (
      Math.abs(
        glyph(16).getBoundingClientRect().top -
          glyph(23).getBoundingClientRect().top,
      ) > 1
    )
      throw new Error('The word checkout should stay on one line')
  } finally {
    proof.style.removeProperty('width')
  }
}

// 在宽屏文章中，校样的引线应从当前高亮连到批注边线。
export async function checkQuoteLeader() {
  const proof = document.querySelector<HTMLElement>('.quote-lab')!
  const picker = proof.querySelector<HTMLButtonElement>('[role="combobox"]')!

  for (const index of [0, 1, 2]) {
    picker.click()
    proof.querySelectorAll<HTMLElement>('[role="option"]')[index].click()
    await settleProof(proof)

    const mark = proof.querySelector('mark')!.getBoundingClientRect()
    const note = proof.querySelector('.review-note')!.getBoundingClientRect()
    const leader = proof.querySelector('.ink-leader')?.getBoundingClientRect()

    if (
      !leader ||
      Math.abs(leader.left - mark.right) > 10 ||
      Math.abs(leader.right - note.left) > 2
    )
      throw new Error('The leader should join the selected quote to the margin')
  }
}

// 引线沿窄屏的页边走，两次手动关联都应指向当前选中的引文。
export async function checkMobileQuoteRelink() {
  const proof = document.querySelector<HTMLElement>('.quote-lab')!

  proof.querySelector<HTMLButtonElement>('[role="combobox"]')!.click()
  await new Promise(requestAnimationFrame)
  proof.querySelectorAll<HTMLElement>('[role="option"]')[3].click()
  await new Promise(requestAnimationFrame)

  for (const occurrence of [0, 1, 0]) {
    proof
      .querySelectorAll<HTMLButtonElement>('.match:not([inert]) button')
      [occurrence].click()
    await settleProof(proof)

    const mark = proof
      .querySelector('.pinned:not([inert]) mark')!
      .getBoundingClientRect()

    const line = proof.querySelector('.ink-leader')?.getBoundingClientRect()
    const tail = proof.querySelector('.leader-end')?.getBoundingClientRect()
    const note = proof.querySelector('.review-note')!.getBoundingClientRect()

    if (
      !line ||
      Math.abs(line.right - mark.left) > 8 ||
      Math.abs(line.top - mark.top) > 10 ||
      !tail ||
      Math.abs(tail.right - note.left) > 2
    )
      throw new Error(
        'The mobile leader must connect the chosen occurrence to its comment',
      )
  }
}
