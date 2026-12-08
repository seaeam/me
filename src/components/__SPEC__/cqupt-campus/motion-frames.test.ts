import { expect, it } from 'vitest'
import { CampusPath as Path } from '@/components/cqupt-campus/sim/traffic/campus-path'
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
    const distanceAt = (t: number) => 10 + direction * speed * (t - 0.0125)

    const at = (t: number) => {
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
      if (service) expect(p.roadAlong).toBeCloseTo(wanted.roadAlong!, 7)
    }
  },
)

it('两次交通采样之间的多个显示帧共用弯道端点，仍逐帧计算中间位置', () => {
  const queries: number[] = []

  const turn = {
    length: 20,
    at(d: number) {
      queries.push(d)

      return { x: Math.sin(d), y: Math.cos(d), h: -d }
    },
  }

  const frames = motionFrames((t) => [
    {
      x: Math.sin(t),
      y: Math.cos(t),
      h: -t,
      distance: t,
      speed: 1,
      route: turn,
    },
  ])

  frames.at(0)
  for (const time of [0.06, 0.07, 0.08, 0.09, 0.11, 0.12]) {
    const [p] = frames.at(time)

    expect(p.x).toBeCloseTo(Math.sin(time - 0.05), 8)
  }

  expect(queries.filter((d) => d === 0)).toHaveLength(1)
  expect(queries.filter((d) => d === 0.05)).toHaveLength(1)
  expect(queries.filter((d) => d === 0.1)).toHaveLength(1)
})
