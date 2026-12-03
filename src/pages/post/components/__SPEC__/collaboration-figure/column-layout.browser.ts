// 在英文文章中运行。目录出现时，图的实际宽度可能只有视口的一半。
export async function checkRejoinColumn() {
  const figure = document.querySelector<HTMLElement>(
    'figure[data-diagram="rejoin-session"]',
  )!

  const original = figure.style.width

  try {
    for (const width of [296, 568]) {
      figure.style.width = width + 'px'
      await document.fonts.ready
      await new Promise(requestAnimationFrame)

      const frame = figure.getBoundingClientRect()
      const results = [...figure.querySelectorAll('output')]
      const boxes = results.map((field) => field.getBoundingClientRect())

      if (
        Math.abs(boxes[0].left - boxes[1].left) > 1 ||
        boxes.some((box) => box.right > frame.right || box.width < 100) ||
        results.some((field) => field.scrollWidth > field.clientWidth + 1)
      )
        throw new Error('Both outcomes need an aligned, readable text column')
    }
  } finally {
    figure.style.width = original
  }
}

// 在英文文章的窄屏视口检查写回时的滑杆位置和两份字样的基线。
export async function checkMirrorWritePosition() {
  const figure = document.querySelector<HTMLElement>(
    'figure[data-diagram="rich-text-mirror"]',
  )!

  async function press(label: string) {
    figure
      .querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
      .click()
    await new Promise(requestAnimationFrame)
  }

  await document.fonts.ready
  await press('Replay')
  await press('Bold')
  await press('Deliver update')
  await press('299 ms')

  const track = figure.querySelector('input[type="range"]')!
  const before = track.getBoundingClientRect().top
  const [editor, preview] = figure.querySelectorAll('.proof-panel output')

  if (
    Math.abs(
      editor.getBoundingClientRect().top - preview.getBoundingClientRect().top,
    ) > 1
  )
    throw new Error('The two type specimens do not align')

  await press('300 ms')

  const after = track.getBoundingClientRect().top

  if (Math.abs(after - before) > 1)
    throw new Error(`Writing HTML moved the time ruler by ${after - before}px`)

  await press('Replay')
}
