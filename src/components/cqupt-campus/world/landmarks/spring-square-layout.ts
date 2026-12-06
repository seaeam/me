import type { Coordinate } from '../../kernel/geo-types'
import type { CampusPlaza } from '../../kernel/model-types'
import { bounds, contains } from '../../kernel/footprint'

export interface SpringSquare extends CampusPlaza {
  terraceCenter: Coordinate
  lawns: Coordinate[][]
  grove: Coordinate[]
}

export function isSpringSquare(square: CampusPlaza): square is SpringSquare {
  return Boolean(square.terraceCenter && square.lawns && square.grove)
}

export function terraceOutline([x, y]: Coordinate, step = 0): Coordinate[] {
  const edge = 6.3 - step * 0.4

  return [
    [-9.5, -4.4],
    [edge - 0.9, -4.4],
    [edge, -3.4],
    [edge, 3.4],
    [edge - 0.9, 4.4],
    [-9.5, 4.4],
  ].map(([u, v]) => [x + u, y + v])
}

export function treeWellOutline([x, y]: Coordinate): Coordinate[] {
  return [
    [x - 0.95, y - 0.95],
    [x + 0.95, y - 0.95],
    [x + 0.95, y + 0.95],
    [x - 0.95, y + 0.95],
  ]
}

export function terraceSeatWings(square: SpringSquare) {
  const [x, y] = square.terraceCenter

  return [-1, 1]
    .map((side): Coordinate[] => {
      const front = y + side * 7.2
      const back = y + side * 8.8

      return [
        [x - 10, front],
        [x - 0.8, front],
        [x - 0.8, back],
        [x - 10, back],
      ]
    })
    .filter((ring) => ring.every((p) => contains(p, square.rings[0])))
}

export function squareObstacles(square: CampusPlaza) {
  if (!isSpringSquare(square)) return []

  const wells = square.grove
    .filter((p) => !square.lawns.some((lawn) => contains(p, lawn)))
    .map(treeWellOutline)

  const fixtures = [
    terraceOutline(square.terraceCenter),
    ...terraceSeatWings(square),
    ...wells,
  ]

  return [...square.lawns, ...fixtures.map((ring) => [...ring, ring[0]])].map(
    (ring) => ({ rings: [ring], box: bounds(ring) }),
  )
}
