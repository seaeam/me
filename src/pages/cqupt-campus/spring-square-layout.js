import { bounds, contains } from './footprint'

export function terraceOutline([x, y], step = 0) {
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

export function treeWellOutline([x, y]) {
  return [
    [x - 0.95, y - 0.95],
    [x + 0.95, y - 0.95],
    [x + 0.95, y + 0.95],
    [x - 0.95, y + 0.95],
  ]
}

export function squareObstacles(square) {
  if (!square.terraceCenter) return []

  const wells = square.grove
    .filter((p) => !square.lawns.some((lawn) => contains(p, lawn)))
    .map(treeWellOutline)

  const fixtures = [terraceOutline(square.terraceCenter), ...wells]

  return [...square.lawns, ...fixtures.map((ring) => [...ring, ring[0]])].map(
    (ring) => ({ rings: [ring], box: bounds(ring) }),
  )
}
