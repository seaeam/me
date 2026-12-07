import { DynamicDrawUsage, InstancedMesh, type Mesh, type Scene } from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { CrowdOutlines } from './crowd-outlines'

export function actorBatch(scene: Scene, source: Mesh, capacity: number) {
  const batch =
    source instanceof LineSegments2
      ? new CrowdOutlines(source, capacity)
      : new InstancedMesh(source.geometry, source.material, capacity)

  batch.count = 0
  batch.visible = false
  batch.frustumCulled = false
  batch.instanceMatrix.setUsage(DynamicDrawUsage)
  // Hits belong to the original actor, including limbs and opening doors.
  batch.raycast = () => {}
  scene.add(batch)

  return batch
}
