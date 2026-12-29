import { buildingFixture } from './visit-fixture'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { expect, it } from 'vitest'
import { venueActivity } from '@/components/cqupt-campus/data/venues'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { visitFixture } from './visit-fixture'

const hall = buildingFixture({
  kind: 'building',
  name: '第九教学楼',
  id: 'teaching',
})

const at = (h: number, m: number) => h + m / 60

it('教室按十二节课的起止分钟切换上课、短课间和换课', () => {
  const starts: Coordinate[] = [
    [8, 0],
    [8, 55],
    [10, 15],
    [11, 10],
    [14, 0],
    [14, 55],
    [16, 15],
    [17, 10],
    [19, 0],
    [19, 55],
    [20, 50],
    [21, 45],
  ]

  for (const [index, [h, m]] of starts.entries()) {
    const start = at(h, m)

    expect(venueActivity(hall, 0, start)).toMatchObject({
      action: 'class',
      period: { number: index + 1 },
    })
    expect(venueActivity(hall, 0, start + 44.99 / 60).action).toBe('class')
    expect(venueActivity(hall, 0, start + 45 / 60).action).not.toBe('class')
  }

  expect(venueActivity(hall, 0, at(8, 50)).action).toBe('shortBreak')
  expect(venueActivity(hall, 0, at(10, 0))).toMatchObject({
    action: 'break',
    period: { number: 3 },
  })
  expect(venueActivity(hall, 0, at(12, 30)).action).toBe('midday')
  expect(venueActivity(hall, 0, at(18, 15)).action).toBe('supper')
})

it('暂停时跳过课铃，座位上的学生也立即显示短课间', () => {
  const { visitor: student } = visitFixture()
  const sim = trafficController([student])
  let seated = sim.at(0, at(8, 30))[0]

  for (let t = 0.25; t <= 45; t += 0.25) seated = sim.at(t, at(8, 30))[0]

  expect(seated).toMatchObject({ seated: true, activity: 'class' })

  const [rest] = sim.at(45, at(8, 50))

  expect(rest).toMatchObject({
    seated: true,
    x: seated.x,
    y: seated.y,
    activity: 'shortBreak',
  })
})
