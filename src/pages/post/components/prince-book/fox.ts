import * as T from 'three'
import { cutout } from './cutout'
import { ease } from './timing'

// The rustle reaches the nearer ear, muzzle, then the very end of the tail.
export function listening(p: number) {
  return {
    ear: ease(p, 0.06, 0.24) - 0.71 * ease(p, 0.32, 0.52),
    nose: ease(p, 0.24, 0.76) - 0.31 * ease(p, 0.81, 1),
    tip: Math.sin(Math.PI * ease(p, 0.53, 1)),
  }
}

export function fox(parent: T.Group) {
  const fur = new T.Group()

  parent.add(fur)
  fur.rotation.x = -Math.PI / 2

  const body = cutout(fur, 'fox', 0, 0, 1.07, 2.18, -0.06)
  const tail = cutout(fur, 'plume', 0.82, 0.115, 1.47, 0.65, 0.06)

  const base = body.p.clone(),
    sweep = tail.p.clone()

  return (p: number, time: number) => {
    const { ear, nose, tip } = listening(p)
    const breath = Math.sin(time * 1.66)
    const vtx = body.p

    for (let i = 0; i < vtx.count; i++) {
      const x = base.getX(i),
        z = base.getZ(i)

      const neck = ease(z, 1.12, 1.57)
      const flick = ease(z, 1.68, 2.12) * ear
      const chest = Math.sin(Math.PI * ease(z, 0.43, 1.42))
      const angle = neck * (0.23 - 0.29 * nose + breath * 0.013)
      const dx = x * Math.cos(angle) - (z - 1.39) * Math.sin(angle)
      const dz = x * Math.sin(angle) + (z - 1.39) * Math.cos(angle)

      vtx.setXYZ(
        i,
        dx + flick * (x < 0.1 ? -0.041 : 0.136) - chest * 0.012 * breath,
        base.getY(i) - neck * 0.12 * nose,
        1.39 + dz + flick * 0.068,
      )
    }

    vtx.needsUpdate = true
    for (let i = 0; i < tail.p.count; i++) {
      const u = tail.uv.getX(i)
      const curl = 0.17 * tip + 0.026 * Math.sin(time * 1.58 - u * 3)

      tail.p.setXYZ(
        i,
        sweep.getX(i),
        sweep.getY(i) - u * u * 0.53,
        sweep.getZ(i) + u * u * curl,
      )
    }

    tail.p.needsUpdate = true
  }
}
