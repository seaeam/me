// Seek the actual entrance so a slow worker cannot mask a first-frame flash.
export function checkCloudArrival() {
  const cloud = document.querySelector<HTMLElement>(
    '[data-group="cloud-sea"] .prince-air',
  )!

  const arrival = cloud
    .getAnimations()
    .find((a) => (a as CSSAnimation).animationName === 'prince-cloud-arrival')

  if (!arrival) throw new Error('The full sea appears without an entrance')

  const opacityAt = (time: number) => {
    arrival.pause()
    arrival.currentTime = time

    return Number(getComputedStyle(cloud).opacity)
  }

  try {
    const first = opacityAt(0)
    const early = opacityAt(400)
    const middle = opacityAt(1200)

    if (
      first > 0.01 ||
      early <= first ||
      early > 0.25 ||
      middle <= early ||
      middle >= 0.92 ||
      opacityAt(2600) < 0.99
    )
      throw new Error(
        'The cloud sea must develop gradually from a clear first frame',
      )
  } finally {
    arrival.play()
  }
}
