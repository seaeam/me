import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
} from 'three'
import { FILL } from '../post/components/factory-yard/vendor/yard/theme'
import { closingHour, venueKind } from './venues'

function seed(id, day) {
  let h = (day + 1) * 2654435761

  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)

  return (h ^ (h >>> 16)) >>> 0
}

export function litWindows(place, hour, day, count) {
  const kind = venueKind(place),
    home = ['dorm', 'home', 'hotel'].includes(kind)

  const n = seed(place.id, day)

  if (home) {
    if (hour < 5.75 || hour >= 23.5) return Math.min(count, n % 4)
    if (hour >= 21.5)
      return Math.ceil(count * (0.12 + 0.3 * ((23.5 - hour) / 2)))

    return Math.ceil(count * 0.68)
  }

  const close = closingHour(place)

  if (hour < 6.5 || hour >= close) return 0

  return Math.ceil(count * Math.min(0.8, (close - hour) * 0.8))
}

// A lit window is two triangles. Shuffle complete panes, then change the two
// material ranges at nightfall. No new geometry is allocated while the clock runs.
export function facadeLights(building) {
  const batches = []

  building.shell.traverse((mesh) => {
    if (mesh.userData.fill !== 'window') return

    const g = mesh.geometry,
      pos = g.getAttribute('position'),
      count = Math.floor(pos.count / 6)

    if (count === 0 || pos.count !== count * 6) return

    const order = Array.from({ length: count }, (_, i) => i).sort(
      (a, b) => seed(building.place.id, a) - seed(building.place.id, b),
    )

    const indices = order.flatMap((i) =>
      [0, 1, 2, 3, 4, 5].map((k) => i * 6 + k),
    )

    g.setIndex(indices)
    g.addGroup(0, indices.length, 0)
    g.addGroup(0, 0, 0)
    g.addGroup(0, 0, 1)
    g.addGroup(0, 0, 1)
    mesh.material = [FILL.window, FILL.glass]
    batches.push({ g, count })
  })

  return (hour, day) => {
    for (const { g, count } of batches) {
      const n = litWindows(building.place, hour, day, count)
      const start = seed(building.place.id, day) % count

      const end = Math.min(count, start + n),
        wrap = Math.max(0, start + n - count)

      // Rotate the stable shuffled order each day. The interval can straddle
      // the end of the buffer without moving or reallocating any vertices.
      const ranges = [
        [start, end],
        [0, wrap],
        [wrap, start],
        [end, count],
      ]

      for (const [i, [a, b]] of ranges.entries()) {
        g.groups[i].start = a * 6
        g.groups[i].count = (b - a) * 6
      }
    }
  }
}

export function lightPools(posts, elevation) {
  const pos = [],
    colors = []

  for (const [x, y, ax, ay] of posts) {
    const vertex = (r, t) => {
      const dx = 2.1 + r * 4.3 * Math.cos(t),
        dy = r * 2.7 * Math.sin(t)

      const xx = x + ax * dx - ay * dy,
        yy = y + ay * dx + ax * dy

      pos.push(xx, elevation(xx, yy) + 0.11, yy)
      colors.push(1, 1, 1, (1 - r) ** 1.7)
    }

    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        b = ((i + 1) * Math.PI) / 8

      for (const [r, s] of [
        [0, 0.45],
        [0.45, 1],
      ]) {
        vertex(r, a)
        vertex(s, a)
        vertex(s, b)
        if (r) {
          vertex(r, a)
          vertex(s, b)
          vertex(r, b)
        }
      }
    }
  }

  const g = new BufferGeometry()

  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 4))

  const m = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })

  const glow = new Mesh(g, m)

  glow.raycast = () => {}
  glow.renderOrder = 1

  const group = new Group()

  group.name = 'lamp-light'
  group.add(glow)
  group.userData.setDusk = (dusk) => {
    group.visible = dusk > 0.08
    m.opacity = 0.22 * dusk
  }

  return group
}
