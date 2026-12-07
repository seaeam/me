interface CrowdSurface {
  geometry: object
  userData: { fill?: string; line?: string }
  layers: { set(channel: number): void }
}

interface Walker<Matrix, Surface extends CrowdSurface> {
  group: { matrix: Matrix; updateMatrix(): void; visible: boolean }
  lite: { children: Surface[]; visible: boolean }
  pose: { opacity?: number } | null
}

interface CrowdBatch<Matrix> {
  count: number
  visible: boolean
  instanceMatrix: {
    needsUpdate: boolean
    clearUpdateRanges(): void
    addUpdateRange(start: number, count: number): void
  }
  setMatrixAt(index: number, matrix: Matrix): void
  updateSegmentCount?(): void
  dispose?(): void
}

// Keep individual surfaces for picking and for fading figures, which need
// their own transparent material.
export const crowdPickLayer = 1

export function crowdBatches<Matrix, Surface extends CrowdSurface>(
  walkers: Walker<Matrix, Surface>[],
  create: (surface: Surface, capacity: number) => CrowdBatch<Matrix>,
) {
  const capacities = new Map<object, number>()
  const batches = new Map<object, CrowdBatch<Matrix>>()

  const sources = walkers.map((actor) => {
    const surfaces = actor.lite.children.filter(
      (mesh) => mesh.userData.fill || mesh.userData.line,
    )

    for (const { geometry } of surfaces)
      capacities.set(geometry, (capacities.get(geometry) ?? 0) + 1)

    return { actor, surfaces }
  })

  const instances = sources.map(({ actor, surfaces }) => ({
    actor,
    parts: surfaces.flatMap((surface) => {
      const capacity = capacities.get(surface.geometry) ?? 0

      if (capacity < 2) return []

      let batch = batches.get(surface.geometry)

      if (!batch) {
        batch = create(surface, capacity)
        batches.set(surface.geometry, batch)
      }

      return [{ surface, batch }]
    }),
  }))

  function update() {
    for (const batch of batches.values()) batch.count = 0

    for (const { actor, parts } of instances) {
      if (!actor.group.visible || !actor.lite.visible || !actor.pose) continue

      const opaque = (actor.pose.opacity ?? 1) >= 1

      if (opaque) actor.group.updateMatrix()

      for (const { surface, batch } of parts) {
        surface.layers.set(opaque ? crowdPickLayer : 0)
        if (opaque) batch.setMatrixAt(batch.count++, actor.group.matrix)
      }
    }

    for (const batch of batches.values()) {
      batch.updateSegmentCount?.()
      batch.visible = batch.count > 0
      if (!batch.visible) continue

      batch.instanceMatrix.clearUpdateRanges()
      batch.instanceMatrix.addUpdateRange(0, batch.count * 16)
      batch.instanceMatrix.needsUpdate = true
    }
  }

  return {
    update,
    dispose() {
      for (const batch of batches.values()) batch.dispose?.()
    },
  }
}
