type Vertex = [number, number, number]

interface TerrainTile {
  min: Vertex
  max: Vertex
  indices: number[]
  firstFaces: number[]
}

// The depth mesh is submitted in one draw. Only the CPU ray test needs a
// spatial index; each tile points into that same vertex buffer.
export function terrainTiles(
  cells: Iterable<Vertex[]>,
  inside: (point: [number, number]) => boolean,
) {
  const vertices: number[] = []
  const indices: number[] = []
  const tiles = new Map<string, TerrainTile>()

  for (const cell of cells) {
    const [a, , c] = cell
    const center: [number, number] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]

    if (!inside(center)) continue

    const key = center.map((value) => Math.floor(value / 64)).join(',')
    let tile = tiles.get(key)

    if (!tile) {
      tile = {
        min: [Infinity, Infinity, Infinity],
        max: [-Infinity, -Infinity, -Infinity],
        indices: [],
        firstFaces: [],
      }
      tiles.set(key, tile)
    }

    const k = vertices.length / 3
    const faces = [k, k + 2, k + 1, k, k + 3, k + 2]

    tile.firstFaces.push(indices.length / 3)
    tile.indices.push(...faces)
    indices.push(...faces)
    for (const [x, y, h] of cell) {
      // Match the Float32BufferAttribute used for depth and ray intersections.
      const point = [Math.fround(x), Math.fround(h - 0.035), Math.fround(y)]

      vertices.push(...point)
      for (let i = 0; i < 3; i++) {
        tile.min[i] = Math.min(tile.min[i], point[i])
        tile.max[i] = Math.max(tile.max[i], point[i])
      }
    }
  }

  return { vertices, indices, tiles: tiles.values() }
}
