import type { Elevation } from '../../kernel/model-types'
import type { Doorway } from './visit-types'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { halfDoor } from '../../world/buildings/visit-room'
import { entranceFlight } from './entrance-walk'

export function entranceApproach(
  visit: Doorway,
  base: number,
  elevation: Elevation,
) {
  const toe = elevation(...visit.outside)
  const rise = base - toe
  const flight = entranceFlight(visit.run, rise, visit.place?.entranceSteps)

  if (!flight) {
    const sloping = ramp(visit, base, elevation)

    return { ...sloping, surface: sloping.height }
  }

  const { count, going, riser } = flight

  const p = new Part(),
    rails = new Part()

  const at = (side: number, s: number, z: number) =>
    W(...visit.local(side, s - visit.run), z)

  const clamp = (t: number) => Math.max(0, Math.min(1, t))

  for (let i = 0; i <= count; i++) {
    const start = i ? (i - 0.5) * going : 0
    const end = i === count ? visit.run : (i + 0.5) * going
    const height = toe + i * riser

    const a = at(-halfDoor, start, height),
      b = at(halfDoor, start, height)

    const c = at(halfDoor, end, height),
      d = at(-halfDoor, end, height)

    p.poly('deck', [a, b, c, d])
    if (i) {
      p.poly('body', [
        a,
        b,
        at(halfDoor, start, height - riser),
        at(-halfDoor, start, height - riser),
      ])
      p.seg('line', a, b)
    }

    for (const [side, left, right] of [
      [-halfDoor, a, d],
      [halfDoor, b, c],
    ] as const) {
      const foot = (s: number) =>
        at(
          side,
          s,
          Math.min(height, elevation(...visit.local(side, s - visit.run))) -
            0.08,
        )

      p.poly('body', [left, right, foot(end), foot(start)])
      p.seg('line', left, right)
    }
  }

  for (const side of [halfDoor - 0.12, 0.12 - halfDoor]) {
    let last

    for (const s of [0, (count * going) / 2, count * going, visit.run]) {
      const step = Math.min(count, Math.round(s / going))
      const rail = at(side, s, toe + rise * clamp(s / (count * going)) + 0.9)

      const foot = Math.max(
        toe + step * riser,
        elevation(...visit.local(side, s - visit.run)),
      )

      rails.seg('line', at(side, s, foot), rail)
      if (last) rails.seg('line', last, rail)

      last = rail
    }
  }

  const group = p.build('entrance-steps')

  group.add(rails.build('handrails'))

  function heightAt(
    x: number,
    y: number,
    distance: number | undefined,
    moving: boolean,
  ) {
    if (distance === undefined || distance < visit.gate - visit.run)
      return elevation(x, y)
    if (distance >= visit.gate) return base

    const s =
      visit.run +
      (x - visit.door[0]) * visit.n[0] +
      (y - visit.door[1]) * visit.n[1]

    const t = Math.max(0, s / going + 0.5)
    let step = Math.floor(t)

    if (moving) {
      // Lift the body just before an upward edge and lower it after a downward one.
      const fraction = t - step
      const k = rise > 0 ? clamp((fraction - 0.5) * 2) : clamp(fraction * 2)
      const ease = k * k * (3 - 2 * k)

      if (rise > 0) step += ease
      else if (step) step += ease - 1
    }

    return Math.max(elevation(x, y), toe + Math.min(count, step) * riser)
  }

  return {
    group,
    height: (x: number, y: number, distance?: number) =>
      heightAt(x, y, distance, true),
    surface: (x: number, y: number, distance?: number) =>
      heightAt(x, y, distance, false),
  }
}

function ramp(visit: Doorway, base: number, elevation: Elevation) {
  const p = new Part()
  const ramp: ReturnType<typeof W>[] = []

  for (const [side, d] of [
    [-halfDoor, -visit.run],
    [halfDoor, -visit.run],
    [halfDoor, 0],
    [-halfDoor, 0],
  ]) {
    const xy = visit.local(side, d)

    ramp.push(W(...xy, d === 0 ? base : elevation(...xy)))
  }

  p.poly('deck', ramp)
  for (const [i, j] of [
    [0, 1],
    [1, 2],
    [3, 0],
  ])
    p.seg('line', ramp[i], ramp[j])

  return {
    group: p.build('visit-ramp'),
    height(x: number, y: number, distance?: number) {
      if (distance === undefined || distance < visit.gate - visit.run)
        return elevation(x, y)
      if (distance >= visit.gate) return base

      const dx = x - visit.door[0],
        dy = y - visit.door[1]

      const across = Math.max(
        0,
        Math.min(1, 0.5 + (dx * visit.u[0] + dy * visit.u[1]) / (2 * halfDoor)),
      )

      const along = Math.max(
        0,
        Math.min(1, 1 + (dx * visit.n[0] + dy * visit.n[1]) / visit.run),
      )

      // The quad's two triangles meet on its near-left to far-right diagonal.
      return (
        (1 - Math.max(across, along)) * ramp[0].y +
        Math.max(0, across - along) * ramp[1].y +
        along * ramp[2].y
      )
    },
  }
}
