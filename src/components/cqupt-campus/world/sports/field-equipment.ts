import type { Vector3Tuple } from 'three'
import { Matrix4, SphereGeometry, Vector3 } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'

export function fieldBall(kind: string) {
  const football = kind === 'football'
  const radius = football ? 0.11 : 0.0335
  const shell = new Part()
  const sphere = new SphereGeometry(radius, 16, 12)

  shell.geo(sphere, new Matrix4(), 'n')
  sphere.dispose()

  if (football) {
    for (let i = 0; i < 12; i++) {
      const z = 1 - (2 * i + 1) / 12
      const a = i * Math.PI * (3 - Math.sqrt(5))
      const width = Math.sqrt(1 - z * z)
      const normal = new Vector3(width * Math.cos(a), z, width * Math.sin(a))
      const x = new Vector3(0, 1, 0).cross(normal).normalize()
      const y = normal.clone().cross(x)
      const center = normal.clone().multiplyScalar(radius + 0.0005)

      for (let j = 0; j < 5; j++) {
        const point = (k: number) =>
          center
            .clone()
            .addScaledVector(x, 0.026 * Math.cos((k * 2 * Math.PI) / 5))
            .addScaledVector(y, 0.026 * Math.sin((k * 2 * Math.PI) / 5))

        shell.tri('kob', center, point(j), point(j + 1))
      }
    }
  }

  return shell.build(kind)
}

export function tennisRacket() {
  const p = new Part()

  beam(p, [0, 0, 0], [0.19, 0, -0.09], 0.032, 'k')
  for (const side of [-1, 1])
    beam(p, [0.17, 0, -0.08], [0.29, side * 0.09, -0.13], 0.018, undefined)

  const frame = (a: number): Vector3Tuple => [
    0.42 + 0.19 * Math.cos(a),
    0.135 * Math.sin(a),
    -0.15 - 0.065 * Math.cos(a),
  ]

  for (let i = 0; i < 24; i++)
    beam(
      p,
      frame((i * Math.PI) / 12),
      frame(((i + 1) * Math.PI) / 12),
      0.016,
      undefined,
    )

  for (const v of [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75]) {
    const lat = Math.asin(v),
      mer = Math.acos(v)

    p.seg('detail', W(...frame(lat)), W(...frame(Math.PI - lat)))
    p.seg('detail', W(...frame(mer)), W(...frame(-mer)))
  }

  return p.build('tennis-racket')
}

export function tennisTrail() {
  const p = new Part()

  p.seg('detail', W(-0.5, 0, 0), W(-0.09, 0, 0))

  return p.build('tennis-flight-trail')
}
