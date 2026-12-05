// A short level landing joins the last tread to the threshold. Rise and
// going are dimensions of the model, shared by the drawing and walking pace.
export function entranceFlight(run, rise, minimumSteps = 0) {
  if (!minimumSteps && Math.abs(rise) <= run * 0.1) return null

  const count = Math.max(minimumSteps, Math.ceil(Math.abs(rise) / 0.18))

  return { count, riser: rise / count, going: (run - 0.6) / count }
}

export function entranceJourney(visit, cruise) {
  if (!visit?.flight) return

  const { path, gate, run, flight } = visit
  const pace = Math.min(1, flight.going * 1.8)
  const toe = gate - run
  const segments = []

  let start = 0,
    elapsed = 0,
    previous = cruise

  for (const [end, speed] of [
    [Math.max(0, toe - 1), cruise],
    [toe, pace],
    [gate, pace],
    [Math.min(path.length, gate + 1), cruise],
    [path.length, cruise],
  ]) {
    if (end <= start) continue

    const duration = (2 * (end - start)) / (previous + speed)
    const acceleration = (speed - previous) / duration

    segments.push({
      start,
      elapsed,
      until: elapsed + duration,
      previous,
      acceleration,
    })
    elapsed += duration
    start = end
    previous = speed
  }

  const at = (seconds) => {
    const segment = segments.find((s) => seconds < s.until)

    if (!segment) return { distance: path.length, speed: cruise }

    const t = Math.max(0, seconds - segment.elapsed)
    const speed = segment.previous + t * segment.acceleration

    return {
      distance: segment.start + (t * (segment.previous + speed)) / 2,
      speed,
    }
  }

  return [
    { duration: elapsed, at },
    {
      duration: elapsed,
      at(t) {
        const { distance, speed } = at(elapsed - t)

        return { distance: path.length - distance, speed }
      },
    },
  ]
}
