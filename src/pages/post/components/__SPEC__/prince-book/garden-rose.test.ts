import { expect, it } from 'vitest'
import { flower, flowerPose } from '../../prince-book/garden-rose'
import { frontispiece } from '../../prince-book/frontispiece'
import { inkRecorder } from './ink-recorder'

it('花萼先向两侧翻开，外瓣松开后花心才展开', () => {
  const bud = flowerPose(0.33)
  const opening = flowerPose(0.55)
  const full = flowerPose(1)

  expect(opening.sepals[0]).toBeLessThan(bud.sepals[0])
  expect(opening.sepals[1]).toBeGreaterThan(bud.sepals[1])
  expect(full.sepals[0]).toBeLessThan(-Math.PI / 2)
  expect(full.sepals[1]).toBeGreaterThan(Math.PI / 2)
  expect(opening.span).toBeGreaterThan(bud.span)
  expect(opening.heart).toBe(0)
  expect(full.heart).toBe(1)
})

it('插页玻璃罩里的玫瑰与正文盛开的玫瑰共用花瓣、枝叶和四根刺', () => {
  const { c, paths } = inkRecorder()

  flower(c, 1)

  const bloom = paths.splice(0)

  frontispiece(c, 3)

  const start = paths.indexOf(bloom[0])

  expect(start).toBeGreaterThan(-1)
  expect(paths.slice(start, start + bloom.length)).toEqual(bloom)
  expect(bloom.filter((d) => d.startsWith('M1 3Q3 -2 8 -3Q'))).toHaveLength(4)
})
