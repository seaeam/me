import type { Color, Material } from 'three'
import type { Ring } from './footprint'
import type { Heading } from '../sim/traffic/traffic-types'

type PlateMaterial = Material & { color: Color; isLineMaterial?: boolean }

import { DataTexture, FloatType, RGBAFormat } from 'three'
import { bounds } from './model'
import { clipRouteSegments } from './route-boundary'

// Each strip stores the edges that can cross a horizontal ray. The GPU uses
// the same even–odd test as picking, including inside a concave corner.
export function plateBoundary(ring: Ring) {
  const step = 16
  const { minY, maxY } = bounds(ring)

  const rows: number[][][] = Array.from(
    { length: Math.max(1, Math.ceil((maxY - minY) / step)) },
    () => [],
  )

  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1],
      b = ring[i]

    if (a[1] === b[1]) continue

    const lo = Math.floor((Math.min(a[1], b[1]) - minY) / step)
    const hi = Math.ceil((Math.max(a[1], b[1]) - minY) / step)

    for (let row = lo; row < hi; row++) rows[row].push([...a, ...b])
  }

  const width = Math.max(1, ...rows.map((row) => row.length))
  const pixels = new Float32Array(width * rows.length * 4)

  rows.forEach((row, j) =>
    row.forEach((edge, i) => pixels.set(edge, (j * width + i) * 4)),
  )

  const texture = new DataTexture(
    pixels,
    width,
    rows.length,
    RGBAFormat,
    FloatType,
  )

  texture.needsUpdate = true

  const materials = new Map<PlateMaterial, PlateMaterial>()

  function inside(x: number, z: number) {
    const row = rows[Math.floor((z - minY) / step)]

    if (!row) return false

    let odd = false

    for (const [ax, az, bx, bz] of row) {
      if (az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az))
        odd = !odd
    }

    return odd
  }

  return {
    inside,
    touches({ x, y, h }: Heading, halfLength: number, halfWidth: number) {
      if (inside(x, y)) return true

      const c = Math.cos(h),
        s = Math.sin(h)

      const corners = [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([u, v]) => [
        x + u * halfLength * c - v * halfWidth * s,
        0,
        y + u * halfLength * s + v * halfWidth * c,
      ])

      const edges = corners.flatMap((a, i) => [...a, ...corners[(i + 1) % 4]])

      return clipRouteSegments(edges, ring).length > 0
    },
    material<T extends PlateMaterial>(base: T): T {
      const cached = materials.get(base)

      // Each key stores only the clone produced by that exact material.
      if (cached) return cached as T

      const m = base.clone()

      // Keep Yard's day/night colour updates on the clipped material.
      m.color = base.color
      m.onBeforeCompile = (shader) => {
        shader.uniforms.plateEdges = { value: texture }

        const position = base.isLineMaterial
          ? 'vec4 plateVertex = vec4(position.y < 0.5 ? instanceStart : instanceEnd, 1.0);'
          : `vec4 plateVertex = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              plateVertex = instanceMatrix * plateVertex;
            #endif`

        shader.vertexShader =
          'varying vec2 vPlatePosition;\n' +
          shader.vertexShader.replace(
            '#include <clipping_planes_vertex>',
            `#include <clipping_planes_vertex>
            ${position}
            vPlatePosition = (modelMatrix * plateVertex).xz;`,
          )
        shader.fragmentShader =
          'uniform highp sampler2D plateEdges;\nvarying vec2 vPlatePosition;\n' +
          shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>',
            `
            #include <clipping_planes_fragment>
            int row = int(floor((vPlatePosition.y - (${minY.toFixed(8)})) / ${step}.0));
            if (row < 0 || row >= ${rows.length}) discard;
            bool inside = false;
            for (int i = 0; i < ${width}; i++) {
              vec4 edge = texelFetch(plateEdges, ivec2(i, row), 0);
              if (edge.y == edge.w) break;
              if ((edge.y > vPlatePosition.y) != (edge.w > vPlatePosition.y) &&
                  vPlatePosition.x < edge.x + (vPlatePosition.y - edge.y) *
                  (edge.z - edge.x) / (edge.w - edge.y)) inside = !inside;
            }
            if (!inside) discard;
          `,
          )
      }
      m.customProgramCacheKey = () =>
        ['campus-plate', width, rows.length, minY, base.isLineMaterial].join(
          '/',
        )
      materials.set(base, m)

      return m
    },
    dispose(disposed: ReadonlySet<Material> = new Set()) {
      texture.dispose()
      for (const m of materials.values()) if (!disposed.has(m)) m.dispose()
    },
  }
}
