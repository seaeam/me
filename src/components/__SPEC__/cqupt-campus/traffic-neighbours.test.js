import { expect, it } from 'vitest'
import { trafficNeighbours } from '@/components/cqupt-campus/sim/traffic/traffic-neighbours'

it('提前侧身只查十米范围所在的相邻格，过街预判仍能看到三十米外的同一路段', () => {
  const road = [29, -9, 0].map((x, i) => ({
    actor: { id: i, kind: 'student' },
    pose: { x, y: 0 },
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
    pose: { x: i * 3, y: 0 },
  }))

  const index = trafficNeighbours(road)

  for (const body of [...road].reverse()) index.update(body)

  expect(index.vehicles({ x: 5, y: 0 })).toEqual([road[1], road[2]])
  road[1].pose.hidden = true
  index.update(road[1])
  expect(index.vehicles({ x: 5, y: 0 })).toEqual([road[2]])
})
