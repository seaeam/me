import type { TerrainCell, TerrainVertex } from '../kernel/model-types'

type Edges = Map<TerrainVertex, Set<TerrainVertex>>

function removeEdge(edges: Edges, from: TerrainVertex, to: TerrainVertex) {
  const ends = edges.get(from)

  if (!ends?.delete(to)) return false
  if (!ends.size) edges.delete(from)

  return true
}

// Adjacent DEM cells traverse their common edge in opposite directions.
// Cancelling those edges preserves both the perimeter and the winding of holes.
export function terrainPatches() {
  const vertices = new Map<string, TerrainVertex>()
  const colors = new Map<string, Edges>()

  function vertex(point: TerrainVertex) {
    const key = point.join(',')
    const previous = vertices.get(key)

    if (previous) return previous

    vertices.set(key, point)

    return point
  }

  function add(color: string, cell: TerrainCell) {
    if (!colors.has(color)) colors.set(color, new Map())

    const edges = colors.get(color)!
    const corners = cell.map(vertex)

    for (let i = 0; i < corners.length; i++) {
      const from = corners[i],
        to = corners[(i + 1) % corners.length]

      if (removeEdge(edges, to, from)) continue
      if (!edges.has(from)) edges.set(from, new Set())

      edges.get(from)!.add(to)
    }
  }

  function finish() {
    const result = new Map<string, TerrainVertex[][]>()

    for (const [color, edges] of colors) {
      const outlines: TerrainVertex[][] = []

      while (edges.size) {
        const start = edges.keys().next().value!
        const ring: TerrainVertex[] = []
        let from = start

        do {
          ring.push(from)

          const next = edges.get(from)!.values().next().value!

          removeEdge(edges, from, next)
          from = next
        } while (from !== start)
        outlines.push(ring)
      }
      result.set(color, outlines)
    }

    return result
  }

  return { add, finish }
}
