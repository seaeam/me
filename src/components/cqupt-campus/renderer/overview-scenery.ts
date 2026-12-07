import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  InterleavedBufferAttribute,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  type Scene,
} from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { crowdPickLayer } from './crowd-batches'
import {
  overviewWindows,
  windowSource,
  type WindowSource,
} from './overview-windows'

interface Surface {
  mesh: Mesh
  positions: Float32Array
}

interface Tile {
  group: Group
  surfaces: Map<Material, Surface[]>
  windows: Map<string, WindowSource[]>
  light: (() => void)[]
  originals: Mesh[]
  built: boolean
}

const identity = new Matrix4()

function positions(mesh: Mesh) {
  const { geometry, material } = mesh

  if (
    Array.isArray(material) ||
    material.transparent ||
    mesh.renderOrder ||
    geometry.drawRange.start !== 0 ||
    geometry.drawRange.count !== Infinity ||
    mesh.layers.mask !== 1 ||
    !mesh.matrixWorld.equals(identity)
  )
    return

  if (mesh instanceof LineSegments2) {
    const start = geometry.getAttribute('instanceStart')

    if (
      start instanceof InterleavedBufferAttribute &&
      mesh.geometry.instanceCount === start.count &&
      start.data.stride === 6 &&
      start.offset === 0 &&
      start.data.array instanceof Float32Array
    )
      return start.data.array

    return
  }

  // Lamps change material at dusk. Window ranges follow room occupancy.
  if (
    !mesh.userData.fill ||
    mesh.userData.fill === 'lamp' ||
    !(material instanceof MeshBasicMaterial) ||
    material.map ||
    material.vertexColors ||
    geometry.index ||
    geometry.groups.length ||
    Object.keys(geometry.attributes).length !== 1
  )
    return

  const attribute = geometry.getAttribute('position')

  if (
    attribute instanceof BufferAttribute &&
    attribute.itemSize === 3 &&
    attribute.array instanceof Float32Array
  )
    return attribute.array
}

function buildTile(tile: Tile) {
  tile.built = true
  for (const [material, parts] of tile.surfaces) {
    if (parts.length < 2) continue

    const count = parts.reduce((n, part) => n + part.positions.length, 0)
    const merged = new Float32Array(count)
    let offset = 0

    for (const part of parts) {
      merged.set(part.positions, offset)
      offset += part.positions.length
      tile.originals.push(part.mesh)
    }

    const mesh =
      material instanceof LineMaterial
        ? new LineSegments2(
            new LineSegmentsGeometry().setPositions(merged),
            material,
          )
        : new Mesh(
            new BufferGeometry().setAttribute(
              'position',
              new BufferAttribute(merged, 3),
            ),
            material,
          )

    mesh.raycast = () => {}
    tile.group.add(mesh)
  }

  for (const panes of tile.windows.values()) {
    const batch = overviewWindows(panes)

    tile.group.add(batch.mesh)
    tile.originals.push(...panes.map((pane) => pane.mesh))
    tile.light.push(batch.update)
  }

  tile.windows.clear()
  tile.surfaces.clear()
}

export function overviewScenery(
  scene: Scene,
  sites: { root: Object3D; box: Box3 }[],
  facadeDetails: readonly Object3D[],
) {
  const hiddenAtDistance = new Set(facadeDetails)
  const tiles = new Map<string, Tile>()
  const owners = new Map<Object3D, Tile>()

  for (const { root, box } of sites) {
    // Match the 160 m forest tiles so a pan can drop batches at the map edge.
    const x = Math.floor((box.min.x + box.max.x) / 320)
    const z = Math.floor((box.min.z + box.max.z) / 320)
    const key = x + ',' + z
    let tile = tiles.get(key)

    if (!tile) {
      tile = {
        group: new Group(),
        surfaces: new Map(),
        originals: [],
        windows: new Map(),
        light: [],
        built: false,
      }
      tile.group.name = 'overview-scenery'
      tile.group.visible = false
      tiles.set(key, tile)
      scene.add(tile.group)
    }

    owners.set(root, tile)

    const { surfaces, windows } = tile

    root.traverseVisible((node) => {
      if (!(node instanceof Mesh) || hiddenAtDistance.has(node)) return
      if (Array.isArray(node.material)) {
        const pane = windowSource(node)

        if (!pane || !node.matrixWorld.equals(identity)) return

        const key = pane.materials.map((m) => m.uuid).join(',')
        const list = windows.get(key) ?? []

        list.push(pane)
        windows.set(key, list)

        return
      }

      const values = positions(node)

      if (!values) return

      const parts = surfaces.get(node.material) ?? []

      parts.push({ mesh: node, positions: values })
      surfaces.set(node.material, parts)
    })
  }

  let previousFar: boolean | undefined,
    previousTile: Tile | undefined,
    previousTick: number | undefined

  return (far: boolean, individual: Object3D | undefined, tick: number) => {
    const selectedTile = individual && owners.get(individual)

    if (
      far === previousFar &&
      selectedTile === previousTile &&
      (!far || previousTick === tick)
    )
      return

    const relight = previousTick !== tick

    previousTick = tick

    previousFar = far
    previousTile = selectedTile
    for (const tile of tiles.values()) {
      const draw = far && tile !== selectedTile

      if (draw && !tile.built) buildTile(tile)
      if (draw && (relight || !tile.group.visible))
        for (const light of tile.light) light()
      if (draw === tile.group.visible) continue

      // The original faces remain in the raycaster's layer and own every pick.
      for (const mesh of tile.originals)
        mesh.layers.set(draw ? crowdPickLayer : 0)

      tile.group.visible = draw
    }
  }
}
