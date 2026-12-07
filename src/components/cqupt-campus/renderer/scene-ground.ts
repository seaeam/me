import { drawingCanvas } from './drawing-canvas'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import {
  pine,
  tree,
} from '@/pages/post/components/factory-yard/vendor/yard/world/ground'
import {
  Box3,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Sphere,
  Vector3,
} from 'three'
import { occupies } from '../kernel/clearance'
import { contains, segmentDistance } from '../kernel/footprint'
import type { Coordinate } from '../kernel/geo-types'
import type { CampusModel } from '../kernel/model-types'
import { grid } from '../kernel/terrain'
import { halfDoor } from '../world/buildings/visit-room'
import { terrainTiles } from './terrain-tiles'

function faceMesh(
  vertices: number[],
  indices: number[],
  material: MeshBasicMaterial,
) {
  const geometry = new BufferGeometry()

  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()

  return new Mesh(geometry, material)
}

export function groundDepth(model: CampusModel) {
  const { vertices, indices, tiles } = terrainTiles(
    model.terrainCells(),
    (point) => contains(point, model.boundary),
  )

  const surface = faceMesh(
    vertices,
    indices,
    new MeshBasicMaterial({ colorWrite: false, side: DoubleSide }),
  )

  const probes = Array.from(tiles, ({ min, max, indices, firstFaces }) => {
    const geometry = new BufferGeometry()
    const box = new Box3(new Vector3(...min), new Vector3(...max))

    geometry.setAttribute('position', surface.geometry.getAttribute('position'))
    geometry.setIndex(indices)
    geometry.boundingBox = box
    geometry.boundingSphere = box.getBoundingSphere(new Sphere())

    const probe = new Mesh(geometry, surface.material)

    probe.matrixWorld = surface.matrixWorld

    return { probe, firstFaces }
  })

  surface.raycast = (ray, hits) => {
    for (const { probe, firstFaces } of probes) {
      const start = hits.length

      probe.raycast(ray, hits)
      for (let i = start; i < hits.length; i++) {
        const hit = hits[i]

        hit.object = surface
        hit.faceIndex =
          firstFaces[Math.floor((hit.faceIndex ?? 0) / 2)] +
          ((hit.faceIndex ?? 0) % 2)
      }
    }
  }
  surface.renderOrder = -3

  return surface
}

export function forest(
  model: CampusModel,
  cover: readonly string[],
  visits: Iterable<{ approach: Coordinate[] }>,
) {
  const approaches: [Coordinate, Coordinate][] = []

  for (const { approach } of visits)
    for (let i = 1; i < approach.length; i++)
      approaches.push([approach[i - 1], approach[i]])

  const tiles = new Map<string, Part>(),
    obstacles = [...model.buildings, ...model.fields, ...(model.plazas ?? [])]

  const roads = new Path2D()

  for (const { points } of model.roads) {
    roads.moveTo(...points[0])
    for (const p of points.slice(1)) roads.lineTo(...p)
  }

  const mask = drawingCanvas().getContext('2d')

  if (!mask) throw new Error('Canvas unavailable')

  mask.lineWidth = 11

  let seed = 1950

  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

  for (let j = 0; j < cover.length; j++)
    for (let i = 0; i < cover[j].length; i++) {
      if (cover[j][i] !== 'T' || random() > 0.55) continue

      const x = grid.x + (i + random() - 0.5) * 10,
        y = grid.y + (j + random() - 0.5) * 10

      if (
        !contains([x, y], model.boundary) ||
        obstacles.some((p) => occupies([x, y], p, 1)) ||
        mask.isPointInStroke(roads, x, y)
      )
        continue

      const draw = random() < 0.21 ? pine : tree
      const scale = 0.9 + random() * 0.9

      // Allow for the square trunk and the short fillet where the path turns.
      const trunk = Math.SQRT2 * scale * (draw === pine ? 0.15 : 0.22)

      if (
        approaches.some(
          ([a, b]) => segmentDistance(x, y, a, b) <= halfDoor + trunk + 0.15,
        )
      )
        continue

      const tile = Math.floor(x / 160) + ',' + Math.floor(y / 160)

      let batch = tiles.get(tile)

      if (!batch) {
        batch = new Part()
        tiles.set(tile, batch)
      }

      draw(batch, x, y, scale, model.elevation(x, y))
    }

  return Array.from(tiles.values(), (p) => p.build('trees'))
}
