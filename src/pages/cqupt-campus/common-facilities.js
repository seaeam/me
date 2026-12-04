import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'

export function commonFacilities(kind) {
  if (kind === 'dorm') return ['water', 'laundry']

  return ['class', 'lab', 'reading', 'office'].includes(kind) ? ['water'] : []
}

// The free space in front is part of the bay, for filling a bottle or
// opening a drum door. Each machine faces the same public aisle.
export function serviceBay(type) {
  const parts = new Map()

  if (type === 'water') {
    const p = new Part()

    p.box(-0.36, -0.84, 0, 0.72, 0.46, 0.75)
    p.box(-0.36, -0.84, 0.75, 0.72, 0.16, 0.49)
    p.box(-0.36, -0.84, 1.24, 0.72, 0.42, 0.13)
    p.box(-0.32, -0.65, 0.75, 0.64, 0.24, 0.035, 'g')
    for (const x of [-0.16, 0.16]) p.cylZ(x, -0.53, 1.16, 0.024, 0.08, 8, 'k')

    parts.set('drinking-water', p)

    return { parts, seats: [], w: 1.16, d: 1.92 }
  }

  for (const [index, name] of ['washer', 'dryer'].entries()) {
    const p = new Part()
    const x = index ? 0.44 : -0.44

    p.box(x - 0.34, -1.01, 0, 0.68, 0.72, 0.94)
    p.cylY(x, -0.29, 0.47, 0.235, 0.035, 20)
    p.cylY(x, -0.253, 0.47, 0.186, 0.015, 20, 'g')
    p.cylY(x + 0.22, -0.29, 0.82, 0.047, 0.024, 10, 'k')
    if (name === 'washer') p.box(x - 0.25, -0.29, 0.79, 0.17, 0.022, 0.07, 'g')
    else
      for (const z of [0.12, 0.16, 0.2])
        p.box(x - 0.23, -0.29, z, 0.19, 0.015, 0.009, 'k')

    parts.set(name, p)
  }

  return { parts, seats: [], w: 1.92, d: 2.12 }
}
