import * as T from 'three'
import { regions, stamp, type PrintName } from './artwork'
import { print } from './prints'
import { mesh } from './case'

// A fold line runs from the two glued feet into the die cut.
// Arc length stays fixed as the little pleat between the feet opens.
export function crease(u: number, length: number, open: number) {
  const a =
    1.06 + 0.27 * open + (0.13 - 0.09 * open) * (1 - Math.abs(u * 2 - 1))

  return { z: length * Math.sin(a), y: length * Math.cos(a) }
}

export function cutout(
  parent: T.Group,
  name: PrintName,
  x: number,
  y: number,
  width: number,
  height: number,
  skew = 0,
  z = 0,
) {
  const [, , , w, h] = regions[name]
  const tex = print(w, h, (c) => stamp(c, name, 0, 0, w, h))

  const mat = new T.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xaaaaaa,
    alphaTest: 0.36,
    side: T.DoubleSide,
    roughness: 0.97,
  })

  mat.alphaToCoverage = true

  const geo = new T.PlaneGeometry(1, 1, 48, 28)
  const part = mesh(parent, geo, mat, x, y, z)
  const { position: p, uv } = geo.attributes

  function fold(q: number) {
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)

      const { y, z } = crease(u, v * height, q)
      const dx = (u - 0.5) * width

      p.setXYZ(i, dx, dx * skew + 0.11 * dx * dx + y, z)
    }

    p.needsUpdate = true
    geo.computeVertexNormals()
  }

  fold(1)

  return { part, fold, uv, p }
}
