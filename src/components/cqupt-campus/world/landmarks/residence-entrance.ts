import type { CampusBuilding, Elevation } from '../../kernel/model-types'
import type { Doorway } from '../../sim/traffic/visit-types'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import {
  FRONT,
  W,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { doorHead } from '../buildings/visit-room'
import { halfDoor, bayOuter, bayDepth, planter } from './residence-porch'

function glazedBay(p: Part, side: number, depth: number) {
  const left = side < 0 ? -bayOuter : halfDoor
  const width = bayOuter - halfDoor

  const top = doorHead - 0.05,
    sill = 0.72

  p.box(left, 0, 0, width, depth, sill)
  p.box(left, 0, sill, width, depth - 0.06, top - sill, 'g')
  p.box(left, 0, top, width, depth, 0.48)

  const face = FRONT(left, depth, top)

  p.rect2(face, 0, 0, width, top - sill, 'line')
  for (let col = 1; col < 8; col++) {
    const x = (width * col) / 8

    p.draw(face, [x, 0, x, top - sill])
  }

  for (let row = 1; row < 5; row++) {
    const y = ((top - sill) * row) / 5

    p.draw(face, [0, y, width, y])
  }
}

function pottedCycad() {
  const p = new Part()

  p.cylZ(0, 0, 0, 0.27, 0.32, 10)
  p.cylZ(0, 0, 0.28, planter.radius, 0.08, 10)
  p.cylZ(0, 0, 0.36, 0.085, 0.38, 7, 'k')
  for (let i = 0; i < 13; i++) {
    const angle = (i * 2 * Math.PI) / 13

    const ux = Math.cos(angle),
      uy = Math.sin(angle)

    const reach = i % 2 ? 0.72 : 0.53
    const crown = W(0, 0, 0.72)
    const ridge = W(reach * 0.48 * ux, reach * 0.48 * uy, 1.13)
    const tip = W(reach * ux, reach * uy, i % 2 ? 0.79 : 0.97)

    for (const side of [-0.07, 0.07]) {
      const edge = W(ridge.x - side * uy, ridge.z + side * ux, 1.07)

      p.poly('grass', [crown, edge, ridge])
      p.poly('grass', [ridge, edge, tip])
    }

    p.seg('detail', crown, ridge).seg('detail', ridge, tip)
  }

  return p.build('potted-cycad')
}

export function residenceEntrance(
  place: CampusBuilding,
  visit: Doorway,
  base: number,
  elevation: Elevation,
) {
  const paired = place.formerNumber === 9
  const p = new Part()
  const depth = paired ? 0.9 : 1.24

  // The original ninth hall has a bay on either side. At the tenth, only
  // the right bay projects and the entrance sits under a deeper canopy.
  if (paired) glazedBay(p, -1, bayDepth(paired))

  glazedBay(p, 1, bayDepth(paired))

  const left = paired ? -halfDoor : -1.58

  p.box(left, 0, doorHead, halfDoor - left, depth, 0.46)
  p.poly('body', [
    W(left, 0, doorHead),
    W(halfDoor, 0, doorHead),
    W(halfDoor, depth, doorHead),
    W(left, depth, doorHead),
  ])

  const plaque = FRONT((left + halfDoor) / 2, depth, doorHead + 0.43)

  p.fill2(plaque, -0.95, 0, 1.9, 0.4, 'deck')
  p.rect2(plaque, -0.95, 0, 1.9, 0.4, 'detail')
  p.text(
    plaque,
    'Residence Hall ' + place.formerNumber,
    0,
    0.29,
    0.21,
    'ink',
    'middle',
    0.06,
  )

  const group = p.build('residence-entrance')
  const [nx, ny] = visit.n

  group.rotation.y = Math.atan2(-nx, -ny)
  group.position.set(visit.door[0], base, visit.door[1])
  for (const side of paired ? [-planter.side, planter.side] : [planter.side]) {
    const front = planter.front
    const x = visit.door[0] - side * ny - front * nx
    const y = visit.door[1] + side * nx - front * ny
    const pot = pottedCycad()

    pot.position.set(side, elevation(x, y) - base, front)
    group.add(pot)
  }

  return group
}
