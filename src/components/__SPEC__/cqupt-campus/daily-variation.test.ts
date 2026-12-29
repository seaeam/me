import { expect, it } from 'vitest'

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
