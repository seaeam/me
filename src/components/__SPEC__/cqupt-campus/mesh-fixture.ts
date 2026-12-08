import { Mesh, type Object3D } from 'three'

export function meshFixture(node: Object3D | undefined): Mesh {
  if (!(node instanceof Mesh))
    throw new Error('Expected a mesh in the campus scene')

  return node
}

export function materialFixture(node: Object3D | undefined) {
  const { material } = meshFixture(node)

  if (Array.isArray(material))
    throw new Error('Expected a single mesh material')

  return material
}
