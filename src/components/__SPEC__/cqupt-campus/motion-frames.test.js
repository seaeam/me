import { expect, it } from 'vitest'
import { Path } from '@/pages/post/components/factory-yard/vendor/yard/kernel/path'
import { motionFrames } from '@/components/cqupt-campus/sim/activities/motion-frames'

const path = new Path(
  [
    [0, 0],
    [12, 0],
    [12, 20],
  ],
  2,
)

it.each([
  ['校车', 5.5, false, true],
  ['配送车', 4, false, true],
  ['小汽车', 7, true, true],
  ['自行车', 3.8, false, true],
  ['侧身让行的学生', 1.6, true, false],
])(
  '%s 入弯的显示帧沿实际里程转向并保留避让偏移',
  (_, speed, returning, service) => {
    const direction = returning ? -1 : 1
    const distanceAt = (t) => 10 + direction * speed * (t - 0.0125)

    const at = (t) => {
      const distance = distanceAt(t)
      const p = path.at(distance)

      return {
        ...p,
        x: p.x + (service ? 0 : 0.45 - 0.25 * t),
        y: p.y + (service ? 0 : 0.13),
        h: p.h + (returning ? Math.PI : 0),
        ...(service ? { route: path, roadAlong: 30 + distance } : {}),
        distance,
        returning,
        speed,
      }
    }

    const frames = motionFrames((t) => [at(t)], [path])

    frames.at(0)

    for (const t of [0.005, 0.015, 0.025, 0.045]) {
      const [p] = frames.at(0.05 + t)
      const wanted = at(t)

      expect(p.x).toBeCloseTo(wanted.x, 7)
      expect(p.y).toBeCloseTo(wanted.y, 7)
      expect(Math.cos(p.h)).toBeCloseTo(Math.cos(wanted.h), 7)
      expect(Math.sin(p.h)).toBeCloseTo(Math.sin(wanted.h), 7)
      if (service) expect(p.roadAlong).toBeCloseTo(wanted.roadAlong, 7)
    }
  },
)
