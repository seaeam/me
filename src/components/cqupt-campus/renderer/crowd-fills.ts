interface FillSurface {
  geometry: object
  userData: { fill?: string }
  layers: { set(channel: number): void }
}

interface Walker<Matrix, Surface extends FillSurface> {
  group: { matrix: Matrix; updateMatrix(): void; visible: boolean }
  lite: { children: Surface[]; visible: boolean }
  pose: { opacity?: number } | null
}

interface FillBatch<Matrix> {
  count: number
  visible: boolean
  instanceMatrix: {
    needsUpdate: boolean
    clearUpdateRanges(): void
    addUpdateRange(start: number, count: number): void
  }
  setMatrixAt(index: number, matrix: Matrix): void
  dispose(): void
}

// The original faces stay in the picking layer. Wide outlines keep their
// own draw order, and fading people need their own transparent material.
export const crowdPickLayer = 1

export function crowdFills<Matrix, Surface extends FillSurface>(
  walkers: Walker<Matrix, Surface>[],
  create: (surface: Surface, capacity: number) => FillBatch<Matrix>,
) {
  const capacities = new Map<object, number>()
  const batches = new Map<object, FillBatch<Matrix>>()

  const sources = walkers.map((actor) => {
    const fills = actor.lite.children.filter((mesh) => mesh.userData.fill)

    for (const { geometry } of fills)
      capacities.set(geometry, (capacities.get(geometry) ?? 0) + 1)

    return { actor, fills }
  })

  const instances = sources.map(({ actor, fills }) => ({
    actor,
    parts: fills.flatMap((face) => {
      const capacity = capacities.get(face.geometry) ?? 0

      if (capacity < 2) return []

      let batch = batches.get(face.geometry)

      if (!batch) {
        batch = create(face, capacity)
        batches.set(face.geometry, batch)
      }

      return [{ face, batch }]
    }),
  }))

  function update() {
    for (const batch of batches.values()) batch.count = 0

    for (const { actor, parts } of instances) {
      if (!actor.group.visible || !actor.lite.visible || !actor.pose) continue

      const opaque = (actor.pose.opacity ?? 1) >= 1

      if (opaque) actor.group.updateMatrix()

      for (const { face, batch } of parts) {
        face.layers.set(opaque ? crowdPickLayer : 0)
        if (opaque) batch.setMatrixAt(batch.count++, actor.group.matrix)
      }
    }

    for (const batch of batches.values()) {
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
      for (const batch of batches.values()) batch.dispose()
    },
  }
}
