import * as T from 'three'
import { mesh } from './case'
import { print } from './prints'

export function contact(
  parent: T.Group,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const shade = print(256, 128, (c) => {
    c.scale(2, 1)

    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)

    g.addColorStop(0, '#3a2940c9')
    g.addColorStop(0.38, '#4d344978')
    g.addColorStop(1, '#53434a00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })

  const m = new T.MeshBasicMaterial({
    map: shade,
    transparent: true,
    depthWrite: false,
  })

  m.userData.shadow = true

  const pool = mesh(parent, new T.PlaneGeometry(w, h, 32, 10), m, x, y, 0.0075)

  pool.castShadow = false

  return m
}

export function cradle(side: number, t: number) {
  return { x: side * 0.385 * (1 - t), z: 0.22 * t }
}

export function mount(parent: T.Group) {
  for (const side of [-1, 1]) {
    const geo = new T.PlaneGeometry(1, 1, 14, 5)
    const p = geo.attributes.position

    for (let k = 0; k < p.count; k++) {
      const a = p.getX(k) + 0.5,
        b = p.getY(k)

      const { x, z } = cradle(side, a)

      p.setXYZ(k, x, -0.08 + b * (0.38 + 0.26 * a) - 0.13 * (1 - a), z)
    }

    geo.computeVertexNormals()
    mesh(
      parent,
      geo,
      new T.MeshStandardMaterial({
        side: T.DoubleSide,
        color: 0x737fa0,
        roughness: 0.95,
      }),
    )
  }
}
