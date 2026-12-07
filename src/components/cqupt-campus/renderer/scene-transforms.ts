import { Box3, Frustum, type Object3D, type Ray, type Scene } from 'three'

function updateVisible(node: Object3D) {
  if (!node.visible) return

  node.updateWorldMatrix(false, false)
  for (const child of node.children) updateVisible(child)
}

export function sceneTransforms(scene: Scene, fixedRoots: Object3D[]) {
  const fixed = new Set(fixedRoots)
  const moving = scene.children.filter((root) => !fixed.has(root))
  const groups: { root: Object3D; box: Box3 }[] = []
  const culled: Object3D[] = []
  const padded = new Frustum()

  for (const root of fixedRoots) {
    if (root.children.length) {
      // setFromObject also composes each child's permanent world matrix.
      const box = new Box3().setFromObject(root)

      if (!box.isEmpty()) groups.push({ root, box })
    } else root.updateWorldMatrix(true, false)
  }

  const bounds = new Map(groups.map(({ root, box }) => [root, box]))

  scene.matrixWorldAutoUpdate = false

  return {
    groups,
    pickRoots(ray: Ray, opened?: Object3D) {
      return scene.children.filter((root) => {
        const box = bounds.get(root)

        return !box || root === opened || ray.intersectsBox(box)
      })
    },
    update(cut?: Object3D) {
      for (const root of moving) updateVisible(root)

      // Only the opened building has a moving interior under a fixed site.
      if (cut) updateVisible(cut)
    },
    cull(frustum: Frustum, pixelMargin: number, opened?: Object3D | null) {
      // Wide outlines extend beyond the box of their centreline geometry.
      padded.copy(frustum)
      for (const plane of padded.planes) plane.constant += pixelMargin

      for (const { root, box } of groups) {
        if (!root.visible || root === opened || padded.intersectsBox(box))
          continue

        root.visible = false
        culled.push(root)
      }
    },
    restore() {
      for (const root of culled) root.visible = true

      culled.length = 0
    },
  }
}
