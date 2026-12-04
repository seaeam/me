import { expect, it } from 'vitest'
import { shelterWalk } from '../shelter-walk'
import { occupies } from '../clearance'

function block(name, x) {
  return {
    kind: 'building',
    name,
    use: 'apartments',
    center: [x + 5, 0],
    box: { minX: x, maxX: x + 10, minY: -5, maxY: 5 },
    rings: [
      [
        [x, -5],
        [x + 10, -5],
        [x + 10, 5],
        [x, 5],
        [x, -5],
      ],
    ],
  }
}

it('运动员返寝只走向学生宿舍，即使教工住宅就在球场附近', () => {
  const homes = [block('茶花园25栋', 12), block('香樟园10栋', 30)]
  const dorm = block('明理苑2舍', 55)
  const field = { center: [0, 0] }
  const walk = shelterWalk(field, [...homes, dorm], [])
  const path = walk(field.center, 1)
  const end = path.at(path.length)

  expect(end.x).toBeGreaterThan(53)
  expect(end.x).toBeLessThan(67)
  expect(shelterWalk(field, homes, [])).toBeNull()
})

it('斜放的宿舍把返寝终点放在模拟外墙旁，保留到达的楼名', () => {
  const dorm = {
    ...block('宁静苑2舍', 30),
    center: [40, 10],
    box: { minX: 20, minY: -10, maxX: 60, maxY: 30 },
    rings: [
      [
        [20, 0],
        [30, -10],
        [60, 20],
        [50, 30],
        [20, 0],
      ],
    ],
  }

  const field = { center: [10, 30] }
  const path = shelterWalk(field, [dorm], [])(field.center, 1)
  const { x, y } = path.at(path.length)

  expect(occupies([x, y], dorm, 1.5)).toBe(true)
  expect(occupies([x, y], dorm, 1)).toBe(false)
  expect(path.destination).toBe(dorm.name)
})
