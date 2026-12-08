import { expect, it } from 'vitest'

it('往返行程只在建立时读取两程时长，端点休息、返向及椅前转身保持连续', async () => {
  const { roundTrip } =
    await import('@/components/cqupt-campus/sim/traffic/round-trip')

  let durations = 0

  const leg = {
    get duration() {
      durations++

      return 10
    },
    at: (time: number) => ({ distance: time, speed: 1 }),
  }

  const inbound = {
    get duration() {
      durations++

      return 10
    },
    at: (time: number) => ({
      distance: time,
      speed: 1,
      bend: 0.4,
      chairHeading: 0.2,
    }),
  }

  const path = {
    length: 10,
    at: (distance: number) => ({ x: distance, y: 2, h: 0 }),
  }

  const at = roundTrip(path, 1, 2, [leg, inbound])

  expect(at(0)).toMatchObject({ x: 0, y: 2, speed: 0, lap: 0, waiting: true })
  expect(at(4)).toMatchObject({ x: 2, speed: 1, returning: false })
  expect(at(12)).toMatchObject({
    x: 10,
    speed: 0,
    returning: true,
    bend: 0.4,
    h: 0.2,
  })
  expect(at(23)).toMatchObject({ x: 1, atStop: 11, returning: true })
  expect(at(24)).toMatchObject({ x: 0, lap: 1, returning: false })
  expect(durations).toBe(2)
})
