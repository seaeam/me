import type { Coordinate } from '../../kernel/geo-types'
import type { CampusField, Elevation } from '../../kernel/model-types'
import { Group } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { terraceFront, terracePitch, terraceRise } from './stand-layout'
import { courtAxes } from './court'
import { tracksideFacilities } from './trackside'

function surveyedRoof(corners: Coordinate[]) {
  const [rearNorth, frontNorth, frontSouth, rearSouth] = corners.map((p) =>
    W(...p),
  )

  const length =
    (rearNorth.distanceTo(rearSouth) + frontNorth.distanceTo(frontSouth)) / 2

  const depth =
    (rearNorth.distanceTo(frontNorth) + rearSouth.distanceTo(frontSouth)) / 2

  const rear = W(0, 0),
    front = W(0, 0)

  return {
    length,
    depth,
    point(x: number, y: number): Coordinate {
      const t = x / length

      rear.lerpVectors(rearNorth, rearSouth, t)
      front.lerpVectors(frontNorth, frontSouth, t)

      const p = rear.lerp(front, y / depth)

      return [p.x, p.z]
    },
  }
}

export function spectatorStand(field: CampusField, elevation: Elevation) {
  const group = new Group()

  if (!field.use?.includes('soccer')) return group

  const { point, ab, bc } = courtAxes(field.frame)

  const span = Math.max(ab, bc),
    width = Math.min(ab, bc)

  const west = point(0.5, 0)[0] < point(0.5, 1)[0] ? 0 : 1
  const taiji = field.name === '太极运动场'

  const tiers = new Part(),
    canopy = new Part(),
    aisles = new Part()

  const platform = new Part(),
    seats = new Part()

  function build(edge: number, rows: number, covered: boolean) {
    const survey =
      covered && field.standRoof ? surveyedRoof(field.standRoof) : null

    const pitch = terracePitch,
      rise = terraceRise

    const front = terraceFront(rows),
      eave = front + 0.75

    const rearEave = survey ? eave - survey.depth : 0.5
    const level = survey ? elevation(...field.center) : undefined

    const groundPoint = (x: number, y: number) =>
      survey
        ? survey.point(x, y - rearEave)
        : point(x / span, edge + ((1 - 2 * edge) * y) / width)

    const at = (x: number, y: number, z: number) => {
      const xy = groundPoint(x, y)

      return W(...xy, (level ?? elevation(...xy)) + z)
    }

    function deck(
      part: Part,
      x1: number,
      x2: number,
      y1: number,
      y2: number,
      h1: number,
      h2: number,
      tone = 'deck',
    ) {
      const q = [at(x1, y1, h1), at(x2, y1, h1), at(x2, y2, h2), at(x1, y2, h2)]

      part.poly(tone, q)
      part.seg(part === seats || part === tiers ? 'detail' : 'line', q[0], q[1])
    }

    const x0 = survey ? 0 : (covered ? 0.12 : 0.13) * span,
      x1 = survey?.length ?? span - x0

    const middle = (x0 + x1) / 2

    const halfStage = (x1 - x0) * (taiji ? 1 / 14 : 0.18)

    const aisleInset = taiji ? 0.6 : 0

    const left = middle - halfStage + aisleInset,
      right = middle + halfStage - aisleInset

    const replaced = taiji ? 4 : rows

    const rear = front - replaced * pitch,
      stageHeight = 0.3 + replaced * rise

    const high = rows * rise + 3.4

    // The six stair aisles divide the covered Taiji stand into seven blocks.
    const stairs =
      covered && taiji
        ? Array.from({ length: 6 }, (_, i) => x0 + ((i + 1) * (x1 - x0)) / 7)
        : covered
          ? [left - 0.6, right + 0.6]
          : Array.from({ length: 5 }, (_, i) => x0 + ((i + 1) * (x1 - x0)) / 6)

    for (let i = 0; i < rows; i++) {
      const y = front - i * pitch,
        z = 0.3 + i * rise

      const spans =
        covered && i < replaced
          ? [
              [x0, left],
              [right, x1],
            ]
          : [[x0, x1]]

      for (const [a, b] of spans) {
        deck(tiers, a, b, y, y - pitch, z, z)
        deck(tiers, a, b, y, y, Math.max(0, z - rise), z, 'body')
      }

      for (const x of stairs) {
        deck(
          aisles,
          x - 0.6,
          x + 0.6,
          y - pitch / 2,
          y - pitch,
          z + rise / 2,
          z + rise / 2,
        )
        deck(
          aisles,
          x - 0.6,
          x + 0.6,
          y - pitch / 2,
          y - pitch / 2,
          z,
          z + rise / 2,
          'body',
        )
      }

      if (taiji && covered)
        for (let x = x0 + 0.35; x < x1 - 0.35; x += 0.54) {
          if (stairs.some((s) => Math.abs(x - s) < 0.9)) continue
          if (i < replaced && x > left && x < right) continue

          // A short mounting bracket fixes each shell to its concrete tread.
          seats.poly('body', [
            at(x - 0.1, y - 0.46, z),
            at(x + 0.1, y - 0.46, z),
            at(x + 0.1, y - 0.46, z + 0.24),
            at(x - 0.1, y - 0.46, z + 0.24),
          ])
          deck(
            seats,
            x - 0.22,
            x + 0.22,
            y - 0.22,
            y - 0.56,
            z + 0.24,
            z + 0.24,
            'body',
          )
          deck(
            seats,
            x - 0.22,
            x + 0.22,
            y - 0.56,
            y - 0.6,
            z + 0.24,
            z + 0.5,
            'deck',
          )
        }
    }

    if (!covered) return

    // The Taiji photograph shows seats behind the platform. At Fenghua the
    // platform extends to the rear wall and only this central bay has a roof.
    deck(platform, left, right, front, rear, stageHeight, stageHeight)
    deck(platform, left, right, front, front, 0, stageHeight, 'body')
    for (const x of [left, right])
      platform.poly('body', [
        at(x, rear, 0),
        at(x, front, 0),
        at(x, front, stageHeight),
        at(x, rear, stageHeight),
      ])

    const ca = taiji ? x0 : left,
      cb = taiji ? x1 : right

    const tip = taiji ? high + 0.25 : high

    deck(canopy, ca, cb, rearEave, eave, high, tip)
    deck(canopy, ca, cb, eave, eave, tip - 0.22, tip, 'body')

    deck(canopy, ca, cb, rearEave, eave, high - 0.22, tip - 0.22)
    deck(canopy, ca, cb, rearEave, rearEave, high - 0.22, high, 'body')
    for (const x of [ca, cb]) {
      const back = at(x, rearEave, high),
        nose = at(x, eave, tip)

      canopy.poly('body', [
        back,
        nose,
        at(x, eave, tip - 0.22),
        at(x, rearEave, high - 0.22),
      ])
      canopy.seg('line', back, nose)
    }

    if (!taiji) deck(platform, left, right, 1.2, 1.2, stageHeight, high, 'body')

    const bays = Math.max(1, Math.round((cb - ca) / 10))

    for (let i = 0; i <= bays; i++) {
      const x = ca + 0.25 + ((cb - ca - 0.5) * i) / bays

      const corners = [
        [x - 0.14, 0.86],
        [x + 0.14, 0.86],
        [x + 0.14, 1.14],
        [x - 0.14, 1.14],
      ]

      const feet = corners.map(([u, v]) => {
        const xy = groundPoint(u, v)

        return W(...xy, elevation(...xy))
      })

      const heads = corners.map(([u, v]) =>
        at(
          u,
          v,
          high + ((tip - high) * (v - rearEave)) / (eave - rearEave) - 0.22,
        ),
      )

      for (let j = 0; j < corners.length; j++) {
        const k = (j + 1) % corners.length

        canopy.poly('body', [feet[j], feet[k], heads[k], heads[j]])
      }

      if (survey) canopy.seg('line', at(x, rearEave, high), at(x, 1, high - 1))
      if (taiji) {
        canopy.seg('line', at(x, 1, high - 1), at(x, eave, tip - 0.22))
        canopy.seg('detail', at(x, 1, high), at(x, front / 2, high - 0.56))
      }
    }
  }

  const coveredRows = field.standRoof ? 16 : taiji ? 10 : 5

  build(taiji ? west : 1 - west, coveredRows, true)
  if (taiji) build(1 - west, 5, false)

  group.add(
    tiers.build('seating-tiers'),
    canopy.build('canopy'),
    aisles.build('aisles'),
    platform.build('rostrum'),
  )
  if (taiji) group.add(seats.build('grandstand-seats'))

  tracksideFacilities(group, field, elevation)

  return group
}
