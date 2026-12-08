import { expect, it } from 'vitest'
import { trafficNeighbours } from '@/components/cqupt-campus/sim/traffic/traffic-neighbours'

it('提前侧身只查十米范围所在的相邻格，过街预判仍能看到三十米外的同一路段', () => {
  const road = [29, -9, 0].map((x, i) => ({
    actor: { id: i, kind: 'student' },
    pose: { x, y: 0, hidden: false },
  }))

  const grid = trafficNeighbours(road)

  for (const body of road) grid.update(body)

  expect(grid.near({ x: -0.1, y: 0 })).toContain(road[0])
  expect(grid.walkers({ x: -0.1, y: 0 })).toEqual([road[1], road[2]])
  road[0].pose.x = -0.2
  grid.update(road[0])
  expect(grid.walkers({ x: -0.1, y: 0 })).toEqual(road)
  road[1].pose.hidden = true
  grid.update(road[1])
  expect(grid.walkers({ x: -0.1, y: 0 })).toEqual([road[0], road[2]])
})

it('路口查询只把附近的车辆交给驶近的行人，先后顺序按原道路名册', () => {
  const road = ['student', 'shuttle', 'car'].map((kind, i) => ({
    actor: { kind },
    pose: { x: i * 3, y: 0, hidden: false },
  }))

  const index = trafficNeighbours(road)

  for (const body of [...road].reverse()) index.update(body)

  expect(index.vehicles({ x: 5, y: 0 })).toEqual([road[1], road[2]])
  road[1].pose.hidden = true
  index.update(road[1])
  expect(index.vehicles({ x: 5, y: 0 })).toEqual([road[2]])
})

it('路口净空按名册顺序检查出口附近行人及所有可能即将停靠的车辆', () => {
  const row = (kind: string, x: number) => ({
    actor: { kind },
    pose: { x, y: 0, hidden: false },
  })

  const roster = [
    row('student', 3),
    row('shuttle', 200),
    row('student', 160),
    row('car', 40),
    row('student', -3),
  ]

  const index = trafficNeighbours(roster)

  for (const traveller of [...roster].reverse()) index.update(traveller)

  const exit = { x: 0, y: 0 }

  expect(index.atExit(exit)).toEqual([
    roster[0],
    roster[1],
    roster[3],
    roster[4],
  ])
  roster[2].pose.x = 4
  index.update(roster[2])
  expect(index.atExit(exit)).toEqual(roster)
  roster[0].pose.hidden = true
  index.update(roster[0])
  expect(index.atExit(exit)).toEqual(roster.slice(1))
})

it('身体接触只需近处行人，驶近车辆仍从完整预测距离按道路名册检查', () => {
  const row = (kind: string, x: number) => ({
    actor: { kind },
    pose: { x, y: 0, hidden: false },
  })

  const road = [
    row('car', 30),
    row('student', 35),
    row('student', 2),
    row('shuttle', 8),
  ]

  const index = trafficNeighbours(road)

  for (const traveller of [...road].reverse()) index.update(traveller)

  const p = { x: 0, y: 0 }

  expect(index.contacts(p)).toEqual([road[0], road[2], road[3]])
  road[1].pose.x = -0.1
  index.update(road[1])
  expect(index.contacts(p)).toEqual(road)
  road[0].pose.hidden = true
  index.update(road[0])
  expect(index.contacts(p)).toEqual(road.slice(1))
})
