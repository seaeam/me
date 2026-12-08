// Run with normal motion after the article has mounted.
export async function checkCloudParallax() {
  const stage = document.querySelector<HTMLElement>('.prince-stage')!
  const bank = stage.querySelector<HTMLElement>('[data-group="cloud-sea"]')!
  const world = stage.querySelector<HTMLElement>('[data-group="world"]')!
  const sky = stage.getBoundingClientRect()

  async function settle() {
    for (const layer of [bank, world]) layer.getBoundingClientRect()

    await Promise.all(
      [bank, world].flatMap((layer) =>
        layer.getAnimations().map((a) => a.finished),
      ),
    )
  }

  stage.dispatchEvent(new PointerEvent('pointerleave'))
  await settle()

  const start = bank.getBoundingClientRect()
  const planet = world.getBoundingClientRect()

  try {
    for (const x of [sky.left + 1, sky.right - 1]) {
      for (const y of [sky.top + 1, sky.bottom - 1]) {
        stage.dispatchEvent(
          new PointerEvent('pointermove', {
            pointerType: 'mouse',
            clientX: x,
            clientY: y,
          }),
        )
        await settle()

        const moved = bank.getBoundingClientRect()
        const front = world.getBoundingClientRect()

        for (const axis of ['left', 'top'] as const) {
          const drift = moved[axis] - start[axis]
          const foreground = front[axis] - planet[axis]

          if (
            Math.abs(drift) < 1 ||
            drift * foreground >= 0 ||
            Math.abs(drift) >= Math.abs(foreground)
          )
            throw new Error(
              'Cloud parallax must be smaller and opposite to the asteroid',
            )
        }

        const paint = bank.querySelector('.prince-air')!.getBoundingClientRect()

        if (
          paint.left > sky.left ||
          paint.right < sky.right ||
          paint.bottom < sky.bottom
        )
          throw new Error('Moving the clouds exposed an edge')
      }
    }
  } finally {
    stage.dispatchEvent(new PointerEvent('pointerleave'))
    await settle()
  }

  const home = bank.getBoundingClientRect()

  if (
    Math.abs(home.left - start.left) > 0.1 ||
    Math.abs(home.top - start.top) > 0.1
  )
    throw new Error('The clouds must return when the pointer leaves')
}
