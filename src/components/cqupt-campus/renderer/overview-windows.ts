import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  type Material,
  Mesh,
  MeshBasicMaterial,
} from 'three'

export interface WindowSource {
  mesh: Mesh
  materials: Material[]
  positions: Float32Array
  indices: BufferAttribute
}

export function windowSource(mesh: Mesh): WindowSource | undefined {
  const { geometry, material } = mesh
  const position = geometry.getAttribute('position')

  if (
    mesh.userData.fill !== 'window' ||
    !Array.isArray(material) ||
    material.length !== 2 ||
    !material.every(
      (m) =>
        m instanceof MeshBasicMaterial && !m.transparent && !m.vertexColors,
    ) ||
    geometry.getAttribute('color') ||
    !geometry.index ||
    !(position instanceof BufferAttribute) ||
    !(position.array instanceof Float32Array)
  )
    return

  return {
    mesh,
    materials: material,
    positions: position.array,
    indices: geometry.index,
  }
}

// The facade clock changes material ranges, but each window's six vertices stay
// in place. Combine the current ranges into two draws without copying vertices.
export function overviewWindows(sources: WindowSource[]) {
  const vertexCount = sources.reduce((n, s) => n + s.positions.length / 3, 0)
  const count = sources.reduce((n, s) => n + s.indices.count, 0)
  const positions = new Float32Array(3 * vertexCount)

  const indices =
    vertexCount <= 65535 ? new Uint16Array(count) : new Uint32Array(count)

  const index = new BufferAttribute(indices, 1).setUsage(DynamicDrawUsage)

  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(positions, 3))
    .setIndex(index)

  let offset = 0

  const pieces = sources.map((source) => {
    const first = offset

    positions.set(source.positions, first * 3)
    offset += source.positions.length / 3

    return { source, first }
  })

  geometry.addGroup(0, 0, 0)
  geometry.addGroup(0, 0, 1)

  const mesh = new Mesh(geometry, sources[0].materials)

  mesh.raycast = () => {}

  return {
    mesh,
    update() {
      let lit = 0,
        dark = count

      for (const { source, first } of pieces) {
        for (const group of source.mesh.geometry.groups) {
          let dest = lit

          if (group.materialIndex === 1) {
            dark -= group.count
            dest = dark
          } else lit += group.count

          for (let i = 0; i < group.count; i++)
            indices[dest + i] = first + source.indices.array[group.start + i]
        }
      }

      index.needsUpdate = true
      geometry.groups[0].count = lit
      geometry.groups[1].start = dark
      geometry.groups[1].count = count - dark
    },
  }
}
