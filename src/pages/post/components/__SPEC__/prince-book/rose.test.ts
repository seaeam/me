import { expect, it } from 'vitest'
import { curl, profileGlass } from '../../prince-book/rose'

it('钟罩具有连贯的外壁和内壁，留出容纳外层花瓣的间隙', () => {
  const wall = profileGlass()

  expect(wall[0].distanceTo(wall.at(-1)!)).toBeCloseTo(0)
  expect(wall.filter((p) => p.y === 1.16)).toHaveLength(2)
  for (let i = 0; i <= 16; i++)
    for (let j = 0; j <= 16; j++) {
      const tip = curl(i / 16, j / 16, 1)

      expect(Math.hypot(tip.x, tip.y)).toBeLessThan(0.76)
    }
})
it('花托和花心始终相接，外层花瓣随展开向外翻', () => {
  expect(curl(0.5, 0, 1)).toEqual(curl(0.5, 0, 0))
  expect(curl(0.92, 0.55, 0.2).x).toBeLessThan(curl(0.92, 0.55, 1).x)
})
