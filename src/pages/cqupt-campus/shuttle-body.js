import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { Group } from 'three'
import {
  FRONT,
  W,
} from '../post/components/factory-yard/vendor/yard/kernel/iso'
import { doorAlong } from './shuttle-stop'

const halfDoor = 0.65

// The windows are painted panels on the Yard coach. Draw each seated
// passenger at the sill of the corresponding window on either side.
function passengerWindows(windows, length, side, sill) {
  const seats = new Group()

  seats.name = 'passenger-windows'
  for (const offset of [-0.23, 0.23]) {
    for (const [i, middle] of windows.entries()) {
      const person = new Part()

      for (const [u, y] of [
        [middle, side + 0.045],
        [1.2 + i * 1.75, -side - 0.045],
      ]) {
        const point = (x, z) => W(u + offset + x - length, y, sill + z)

        person.poly('kob', [
          point(-0.2, 0),
          point(0.2, 0),
          point(0.18, 0.21),
          point(0.09, 0.28),
          point(-0.09, 0.28),
          point(-0.18, 0.21),
        ])
        person.poly(
          'kob',
          Array.from({ length: 10 }, (_, n) => {
            const a = (n * Math.PI) / 5

            return point(Math.cos(a) * 0.12, 0.38 + Math.sin(a) * 0.14)
          }),
        )
      }

      const seat = person.build('occupied-seat')

      seat.visible = false
      seats.add(seat)
    }
  }

  return seats
}

export function shuttleBody(p, length, side, floor, height) {
  const right = FRONT(-length, side, floor + height)
  const leaves = []
  const windows = []

  p.box(-length, -side, floor, length, side * 2, 0.13)
  p.box(-length, -side, floor, length, 0.07, height)
  p.box(-length, -side, floor, 0.08, side * 2, height)
  p.box(-0.08, -side, floor, 0.08, side * 2, height)
  p.box(-length, -side, floor + height - 0.12, length, side * 2, 0.12)

  let start = 0

  function panel(end) {
    p.box(start - length, side - 0.08, floor, end - start, 0.08, height)
    p.draw(right, [start, 1.75, end, 1.75])

    const count = Math.round((end - start) / 1.75)

    for (let i = 0; i < count; i++) {
      const span = (end - start) / count,
        u = start + i * span + 0.15

      windows.push(start + (i + 0.5) * span)
      p.fill2(right, u, 0.35, span - 0.3, 1.05, 'window')
      p.rect2(right, u, 0.35, span - 0.3, 1.05, 'line')
    }
  }

  for (const [name, offset] of [
    ['rear', doorAlong.rear],
    ['front', doorAlong.front],
  ]) {
    const middle = length / 2 + offset

    panel(middle - halfDoor)
    p.box(
      middle - halfDoor - length,
      side - 0.08,
      floor + height - 0.34,
      2 * halfDoor,
      0.08,
      0.34,
    )
    for (const sign of [-1, 1]) {
      const x = middle - length + Math.min(0, sign) * halfDoor
      const leaf = new Part()

      leaf.box(x, side - 0.05, floor + 0.13, halfDoor, 0.07, height - 0.47)
      leaf.fill2(
        right,
        x + length + 0.05,
        0.45,
        halfDoor - 0.1,
        1.0,
        'glass',
        0.05,
      )
      leaves.push(leaf.build(name + '-door-' + sign))
    }

    start = middle + halfDoor
  }

  panel(length)

  return [
    ...leaves,
    passengerWindows(windows, length, side, floor + height - 1.4),
  ]
}

export function setShuttleDoors(group, opening) {
  if (group.userData.doorOpening === opening) return

  group.userData.doorOpening = opening
  for (const name of ['front', 'rear']) {
    for (const sign of [-1, 1]) {
      const leaf = group.getObjectByName(name + '-door-' + sign)

      leaf.position.x = sign * halfDoor * opening
      leaf.position.z = 0.08 * opening
    }
  }
}
