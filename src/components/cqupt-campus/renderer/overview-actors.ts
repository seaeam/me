import { Mesh, type Object3D, type Scene } from 'three'
import { actorBatch } from './actor-batch'
import { crowdPickLayer } from './crowd-batches'
import { CrowdOutlines } from './crowd-outlines'
import type { MobileItem, WorldItem } from './scene-types'

interface Source {
  actor: MobileItem
  mesh: Mesh
  parents: Object3D[]
}

function batchMovingParts(scene: Scene, actors: MobileItem[]) {
  const templates = new Map<string, Source[]>()

  for (const actor of actors) {
    if (actor.place.kind === 'student' || actor.place.kind === 'rider') continue

    actor.group.traverse((mesh) => {
      if (
        !(mesh instanceof Mesh) ||
        Array.isArray(mesh.material) ||
        mesh.material.transparent ||
        mesh.renderOrder ||
        (!mesh.userData.fill && !mesh.userData.line)
      )
        return

      const key = mesh.geometry.uuid + '/' + mesh.material.uuid
      const collection = templates.get(key) ?? []
      const parents: Object3D[] = []

      for (let p = mesh.parent; p && p !== actor.group; p = p.parent)
        parents.push(p)

      collection.push({ actor, mesh, parents })
      templates.set(key, collection)
    })
  }

  return Array.from(templates.values())
    .filter((parts) => parts.length >= 2)
    .map((parts) => {
      const source = parts[0].mesh
      const batch = actorBatch(scene, source, parts.length)

      return { parts, batch, material: source.material }
    })
}

export function overviewActors(scene: Scene, actors: MobileItem[]) {
  let groups: ReturnType<typeof batchMovingParts> | undefined

  const walkers = actors.filter(
    (a) => a.place.kind === 'student' || a.place.kind === 'rider',
  )

  const omitted: MobileItem[] = []
  let dirtyPicks = false
  let active = false

  return {
    hideBatchedWalkers(far: boolean) {
      omitted.length = 0
      dirtyPicks = far
      if (!far) return

      for (const actor of walkers) {
        const { group, lite } = actor

        if (
          !group.visible ||
          !lite?.visible ||
          group.children.some((child) => child !== lite && child.visible) ||
          lite.children.some(
            (child) =>
              child.visible && child.layers.mask !== 1 << crowdPickLayer,
          )
        )
          continue

        group.visible = false
        omitted.push(actor)
      }
    },
    restoreWalkers() {
      for (const actor of omitted) actor.group.visible = true
    },
    refreshPicks() {
      if (!dirtyPicks) return

      dirtyPicks = false
      // Rendering already used the actor matrix in the crowd batch. A pick
      // needs the original, individually owned surfaces at that same position.
      for (const actor of omitted) actor.lite?.updateWorldMatrix(true, true)
    },
    update(far: boolean, selected: WorldItem | null) {
      if (!far && !active) return

      active = far
      groups ??= batchMovingParts(scene, actors)
      for (const { parts, batch, material } of groups) {
        batch.count = 0
        for (const { actor, mesh, parents } of parts) {
          const draw =
            far &&
            actor.group.visible &&
            actor !== selected &&
            mesh.visible &&
            mesh.material === material &&
            parents.every((p) => p.visible)

          mesh.layers.set(draw ? crowdPickLayer : 0)
          if (draw) batch.setMatrixAt(batch.count++, mesh.matrixWorld)
        }

        if (batch instanceof CrowdOutlines) batch.updateSegmentCount()

        batch.visible = batch.count > 0
        if (!batch.visible) continue

        batch.instanceMatrix.clearUpdateRanges()
        batch.instanceMatrix.addUpdateRange(0, batch.count * 16)
        batch.instanceMatrix.needsUpdate = true
      }
    },
    dispose() {
      for (const { batch } of groups ?? [])
        if ('dispose' in batch) batch.dispose()
    },
  }
}
