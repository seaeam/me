import * as T from 'three'
import { mesh } from './case'
import { cutout } from './cutout'
import { silkPoint } from '../prince-sunrise/silk'
import { randomSource } from '@/components/terrain-landscape/scene'
import { contact, mount } from './paper-craft'
import { ease } from './timing'

export function orbit(parent: T.Group, night: boolean) {
  const points = [],
    colors = []

  const random = randomSource(612)

  for (let i = 0; i < 6300; i++) {
    const a = random() * Math.PI * 2
    const u = random() + random() - 1
    const p = silkPoint(a, u, 0.37)

    const col = new T.Color(night ? '#ffcf74' : '#c5892f').lerp(
      new T.Color('#fff3bf'),
      p.sheen,
    )

    points.push(p.x, -p.y * 0.29, p.depth * 0.32)
    colors.push(col.r, col.g, col.b)
  }

  const g = new T.BufferGeometry()

  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))

  const grain = new T.PointsMaterial({
    size: 0.018,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
  })

  const ribbon = new T.Points(g, grain)

  parent.add(ribbon)

  return ribbon
}

export function breeze(u: number, v: number, time: number) {
  const silk =
    ease(u, 0.28, 0.4) *
    (1 - ease(u, 0.41, 0.55)) *
    ease(v, 0.77, 0.8) *
    (1 - ease(v, 0.89, 0.91))

  const head =
    ease(u, 0.52, 0.6) * (1 - ease(u, 0.7, 0.77)) * ease(v, 0.84, 0.92)

  return { head, ripple: Math.sin(time * 2.21 + u * 27) * silk * 0.025 }
}

export function asteroid(parent: T.Group, night: boolean) {
  const shadow = contact(parent, 0, -0.42, 2.65, 1.18)

  mount(parent)

  const dusk = cutout(parent, 'moon', -0.93, 0.65, 3.33, 1.15, 0.076)
  const dawn = cutout(parent, 'sun', 0.99, 0.86, 3.48, 1.16, -0.18)
  const world = cutout(parent, 'planet', 0, -0.44, 2.05, 2.45, -0.085)
  const haze = cutout(parent, 'blush', 0.04, -0.71, 3.19, 0.5, -0.067)
  const flier = cutout(parent, 'plane', -1.26, 0.8, 0.65, 0.36, 0.11, 1.18)

  // A fine brass wire carries the aircraft above the bank of clouds.
  const wire = mesh(
    parent,
    new T.CylinderGeometry(0.003, 0.003, 1.28, 5, 15),
    new T.MeshStandardMaterial({ color: 0xd5ae62 }),
    -1.26,
    0.8,
    0.64,
  )

  wire.rotation.x = Math.PI / 2

  const lower = cutout(parent, 'poppies', 1.66, -1.13, 1.5, 0.7, 0.39)

  contact(parent, 1.58, -1.03, 1.9, 0.44).opacity = 0.55
  contact(parent, -1.37, -1.17, 2.44, 0.59).opacity = 0.48

  const garden = cutout(parent, 'verge', -1.38, -1.22, 2.21, 0.59, -0.37)
  const sprig = cutout(parent, 'wheat', 1.91, -0.87, 0.95, 0.95, 0.35)
  const band = orbit(parent, night)

  band.rotation.x = 1.47
  band.position.set(0.26, -0.36, 0.92)
  band.scale.set(0.79, 0.85, 1.02)

  let last = -1
  const { uv, p } = world
  const origin = p.clone()

  return (q: number, time: number, life = 0) => {
    shadow.opacity = q * 0.72
    if (last !== q) {
      lower.fold(q * q)
      flier.fold(q)
      dusk.fold(q)
      dawn.fold(q)
      haze.fold(Math.sqrt(q))
      garden.fold(q * q)
      sprig.fold(q * q)
      last = q
    }

    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)

      const { head, ripple: wind } = breeze(u, v, time)

      p.setZ(i, origin.getZ(i) + wind + head * 0.028 * Math.sin(life * Math.PI))
      p.setY(
        i,
        origin.getY(i) +
          wind -
          0.078 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI),
      )
    }

    p.needsUpdate = true
    flier.part.rotation.x = 0.16 + 0.07 * Math.sin(time * 0.87)
    band.rotation.y = -0.25 - 0.064 * Math.sin(time * 0.52)
  }
}
