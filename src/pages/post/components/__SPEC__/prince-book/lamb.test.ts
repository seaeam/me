// @vitest-environment jsdom
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { expect, it } from 'vitest'
import { lambSketch } from '../../prince-book/encounter'

function strokes(attempt: number) {
  const svg = new SVGLoader().parse(
    `<svg xmlns="http://www.w3.org/2000/svg"><path d="${lambSketch(attempt)}"/></svg>`,
  )

  return svg.paths[0].subPaths
}

it('三次素描的头部轮廓不同，病羊垂头，公羊抬头，老羊略低头', () => {
  const [lamb, ram, ewe] = [0, 1, 2].map((attempt) => {
    const points = strokes(attempt).flatMap((stroke) => stroke.getPoints())

    return points.reduce((a, b) => (a.x > b.x ? a : b)).y
  })

  expect(ram).toBeLessThan(ewe)
  expect(ewe).toBeLessThan(lamb)
})

// 每条腿从羊毛画到蹄底再折回，按从后到前的顺序量取轮廓。
function legs(attempt: number) {
  return strokes(attempt)
    .map((stroke) => stroke.getPoints(32))
    .filter((points) => points[0].y < 13 && points.some(({ y }) => y > 34))
    .sort((a, b) => a[0].x - b[0].x)
}

it.each([0, 1, 2])('第 %i 稿的四只蹄子分开着地', (attempt) => {
  const feet = legs(attempt)

  expect(feet).toHaveLength(4)

  let previousToe = -Infinity

  for (const points of feet) {
    expect(Math.max(...points.map(({ y }) => y))).toBe(47)

    const sole = points.filter(({ y }) => y === 47).map(({ x }) => x)

    expect(Math.min(...sole)).toBeGreaterThan(previousToe + 3)
    expect(Math.max(...sole) - Math.min(...sole)).toBeGreaterThan(5)
    previousToe = Math.max(...sole)
  }
})

it.each([0, 1, 2])(
  '第 %i 稿后腿飞节向后，前腿腕部在球节上方或稍靠前',
  (attempt) => {
    const limbs = legs(attempt)

    for (const [index, points] of limbs.entries()) {
      function center(y: number) {
        const xs = points.slice(1).flatMap((b, i) => {
          const a = points[i]

          if (a.y < y === b.y < y) return []

          return [a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)]
        })

        expect(xs).toHaveLength(2)

        return (Math.min(...xs) + Math.max(...xs)) / 2
      }

      const offset = center(20) - center(35)

      if (index < 2) expect(offset).toBeLessThan(-1)
      else {
        expect(offset).toBeGreaterThan(-1)
        expect(offset).toBeLessThan(4)
      }
    }
  },
)

it('病羊、公羊和老羊的重心不同，蹄印也随之变化', () => {
  const stances = [0, 1, 2].map((attempt) =>
    legs(attempt).map((points) => points.find(({ y }) => y === 47)?.x),
  )

  expect(new Set(stances.map((xs) => xs.join(','))).size).toBe(3)
})
