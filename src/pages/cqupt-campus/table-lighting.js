import { Group } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'
import { FILL } from '../post/components/factory-yard/vendor/yard/theme'
import { lightPools, setPoolLight } from './campus-lighting'
import { venueActivity, venueKind } from './venues'

// The three fittings cast onto the furniture already in the cutaway.
// Keep the dining pendants attached to the underside of their own storey.
function fitting(kind, length, storey) {
  const part = new Part()
  const dining = kind === 'dining'
  const counter = kind === 'counter'
  const surface = counter ? 0.94 : 0.76
  const top = dining ? storey - 0.24 : counter ? 1.92 : 1.23
  const half = length * (counter ? 0.43 : 0.32)

  for (const sign of [-1, 1]) {
    const x = sign * (half - 0.07)
    const foot = dining ? top : surface
    const rise = dining ? storey - top : top - foot

    const back = counter ? 0.33 : 0

    part.box(x - 0.018, back - 0.018, foot, 0.036, 0.036, rise)
    if (counter) part.box(x - 0.018, 0, top - 0.04, 0.036, back, 0.04)
  }

  part.box(-half, -0.085, top - 0.055, 2 * half, 0.17, 0.055)
  // An opal diffuser wraps the lower edges of the fitting.
  for (const side of [-1, 1]) {
    const y = side * 0.078

    part.poly('lamp', [
      W(-half + 0.025, y, top - 0.085),
      W(half - 0.025, y, top - 0.085),
      W(half - 0.025, y, top - 0.055),
      W(-half + 0.025, y, top - 0.055),
    ])
  }

  part.poly('lamp', [
    W(-half + 0.025, -0.078, top - 0.085),
    W(half - 0.025, -0.078, top - 0.085),
    W(half - 0.025, 0.078, top - 0.085),
    W(-half + 0.025, 0.078, top - 0.085),
  ])

  return part
}

export function addTableLights(furniture, circuits, base, storey) {
  for (const { kind, positions, length } of circuits.values()) {
    const fixtures = new Part()
    const part = fitting(kind, length, storey)
    const counter = kind === 'counter'
    const group = new Group()

    group.name = kind + '-lights'
    for (const [x, y, dx, dy] of positions)
      fixtures.put(part, x, y, Math.atan2(dy, dx), base)

    group.add(
      fixtures.build('fixtures'),
      lightPools(positions, () => base + (counter ? 0.94 : 0.76), null, {
        offset: 0,
        across: length * 0.49,
        along: counter ? 0.37 : 0.43,
        lift: 0.005,
      }),
    )
    furniture.add(group)
  }
}

export function tableLightClock(floors, place) {
  if (!['lunch', 'reading'].includes(venueKind(place))) return

  const circuits = []

  for (const [i, floor] of floors.entries()) {
    for (const kind of ['reading', 'dining', 'counter']) {
      for (const group of floor.getObjectsByProperty(
        'name',
        kind + '-lights',
      )) {
        const lens = group
          .getObjectByName('fixtures')
          .children.find((o) => o.userData.fill === 'lamp')

        circuits.push({
          kind,
          floor: i + 1,
          lens,
          pool: group.getObjectByName('lamp-light'),
        })
      }
    }
  }

  if (!circuits.length) return

  return (civil, dusk) => {
    for (const { kind, floor, lens, pool } of circuits) {
      const state = venueActivity(place, 0, civil, floor)

      const preparing =
        (kind === 'counter' && state.action === 'mealPrep') ||
        (kind === 'reading' && state.action === 'libraryPrep')

      const power = state.open ? 1 : preparing ? state.phase : 0

      lens.material = power ? FILL.lamp : FILL.glass
      setPoolLight(pool, power * dusk)
    }
  }
}
