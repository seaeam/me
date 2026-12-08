import { readCampusGeometry } from './read-campus-geometry'
import { expect, it } from 'vitest'

it('同日同人同一项选择可回放，跨日、换人、换活动均产生独立取样', async () => {
  const { dailySample } =
    await import('@/components/cqupt-campus/kernel/daily-variation')

  const sample = (day: number, id: string, event: string) =>
    dailySample(day, id, event)

  const a = sample(0, 'guest-10', 'break')

  expect(sample(0, 'guest-10', 'break')).toBe(a)

  const values = new Set([
    a,
    sample(1, 'guest-10', 'break'),
    sample(0, 'guest-11', 'break'),
    sample(0, 'guest-10', 'desk'),
  ])

  expect(values.size).toBe(4)
  for (const n of values) {
    expect(n).toBeGreaterThanOrEqual(0)
    expect(n).toBeLessThan(1)
  }
})

it('同一位访客每轮的节奏稍有变化，步行时钟连续，球员和球保持同拍', async () => {
  const { occupantTime } =
    await import('@/components/cqupt-campus/sim/activities/occupant-choices')

  const b = { place: { id: 'library', center: [0, 0] as [number, number] } }

  const make = (x: number, play?: unknown) => ({
    seat: [x, 0, 0, 0] as [number, number, number, number],
    floor: 1,
    play,
  })

  const person = make(1)
  const sample = (t: number, p = person) => occupantTime(p, b, t, 10)

  const durations = Array.from(
    { length: 6 },
    (_, i) => sample(i * 32 + 6) - sample(i * 32),
  )

  expect(new Set(durations.map((n) => n.toFixed(3))).size).toBeGreaterThan(2)
  for (let t = 0; t < 160; t += 0.25) {
    expect(sample(t + 0.25) - sample(t)).toBeGreaterThan(0.18)
    expect(sample(t + 0.25) - sample(t)).toBeLessThan(0.32)
  }

  const player = make(2, () => 0),
    ball = make(3, () => 0)

  expect(sample(55, player)).toBe(sample(55, ball))
})

it('世界种子隔离同人同日选择与楼内动作，可从相同种子复现', async () => {
  const { dailySample } =
    await import('@/components/cqupt-campus/kernel/daily-variation')

  const { worldSeed } =
    await import('@/components/cqupt-campus/kernel/world-seed')

  const { occupantTime } =
    await import('@/components/cqupt-campus/sim/activities/occupant-choices')

  expect(worldSeed('winter')).toBe('winter')
  expect(worldSeed()).toMatch(/^[a-f0-9]{16}$/)

  const sample = (seed: string) => dailySample(2, 'guest', 'route', seed)

  expect(sample('winter')).toBe(sample('winter'))
  expect(sample('winter')).not.toBe(sample('summer'))

  const clock = (seed: string) =>
    occupantTime(
      { seat: [0, 1, 0, 0], floor: 1 },
      {
        place: {
          id: 'library',
          center: [0, 0] as [number, number],
          worldSeed: seed,
        },
      },
      70,
      58,
    )

  expect(clock('winter')).toBe(clock('winter'))
  expect(clock('winter')).not.toBe(clock('summer'))
})

it('连续播放与跳时到同一天同一刻，天气相同，换世界有不同晴雨', async () => {
  const { campusDay } = await import('@/components/cqupt-campus/sim/simulation')

  function weather(seed: string, skip: boolean) {
    const day = campusDay(true, seed)

    if (skip) for (let i = 0; i < 4; i++) day.skip()
    else day.tick(360)

    return Array.from({ length: 90 }, () => {
      const { rain, fog } = day.weather()

      day.tick(3)

      return [rain, fog]
    })
  }

  expect(weather('ridge', false)).toEqual(weather('ridge', true))

  const forecasts = ['ridge', 'town', 'may', 'winter'].map((seed) =>
    JSON.stringify(weather(seed, false)),
  )

  expect(new Set(forecasts).size).toBeGreaterThan(2)
})

it('同一校区的道路人物、车辆发车和客流按世界分开采样', async () => {
  const { admits, firstDepartureClock } =
    await import('@/components/cqupt-campus/sim/attendance')

  const { throughPassengers } =
    await import('@/components/cqupt-campus/sim/traffic/shuttle-demand')

  function cohort(seed: string) {
    return Array.from({ length: 120 }, (_, i) => {
      const actor = {
        kind: 'student',
        id: 's' + i,
        entryClock: 0,
        service: { rank: (i + 0.5) / 120 },
        worldSeed: seed,
      }

      return [
        admits(actor, 10),
        firstDepartureClock(actor, 10),
        throughPassengers(10, 'line' + i, 3, false, seed),
      ]
    })
  }

  const a = cohort('ridge'),
    b = cohort('winter')

  expect(a).toEqual(cohort('ridge'))
  for (let column = 0; column < 3; column++)
    expect(a.map((r) => r[column])).not.toEqual(b.map((r) => r[column]))
})

it('同一条路开场的行人和小车不会在每个世界都从相同坐标出发', async () => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  const osm = readCampusGeometry('campus'),
    atlas = readCampusGeometry('atlas'),
    terrain = readFileSync(
      'src/components/cqupt-campus/data/terrain.csv',
      'utf8',
    )

  function street(seed: string) {
    const model = makeCampus(osm, terrain, atlas, seed)
    const actors = makeTraffic(model)

    return ['student', 'car'].map((kind) =>
      actors
        .filter((a) => a.kind === kind && !a.visit)
        .slice(0, 10)
        .map((a) => {
          const p = a.pose(0, 10)

          return [p.x, p.y]
        }),
    )
  }

  const first = street('campus-a'),
    second = street('campus-b')

  expect(first).toEqual(street('campus-a'))
  for (let i = 0; i < 2; i++) expect(first[i]).not.toEqual(second[i])
})

it('自习室固定的座位每天轮换到场者，同世界同日仍是同一批人', async () => {
  const { occupantRank } =
    await import('@/components/cqupt-campus/sim/activities/occupant-choices')

  const roster = (worldSeed: string, civil: number) => {
    const building = {
      place: { id: 'reader', worldSeed, center: [0, 0] as [number, number] },
    }

    return Array.from({ length: 48 }, (_, i) => ({
      seat: [i, 3, 0, 0] as [number, number, number, number],
      seatRank: (0.61803398875 * i) % 1,
      deskIndex: i,
      roomKind: 'reading',
      floor: 2,
    }))
      .filter((p) => occupantRank(p, building, civil)! < 0.45)
      .map((p) => p.deskIndex)
  }

  expect(roster('ridge', 10)).toEqual(roster('ridge', 10.1))
  expect(roster('ridge', 10)).not.toEqual(roster('ridge', 10 + 24))
  expect(roster('ridge', 10)).not.toEqual(roster('valley', 10))
})
