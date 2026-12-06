// Actor prototypes share their ink and fill. Borrow translucent variants for
// one render, then restore the exact materials that picking and highlighting use.
export function actorFade() {
  const variants = new Map()
  const borrowed = []

  return {
    apply(group, opacity) {
      const step = Math.max(1, Math.min(9, Math.ceil(opacity * 9)))

      group.traverseVisible((node) => {
        const base = node.material

        if (!base) return

        if (!variants.has(base)) variants.set(base, [])

        const levels = variants.get(base)
        let material = levels[step]

        if (!material) {
          material = base.clone()
          material.transparent = true
          material.depthWrite = false
          material.opacity = (base.opacity * step) / 10
          material.onBeforeCompile = base.onBeforeCompile
          material.customProgramCacheKey = () => base.customProgramCacheKey()
          levels[step] = material
        }

        material.color.copy(base.color)
        borrowed.push([node, base])
        node.material = material
      })
    },
    restore() {
      for (const [node, base] of borrowed) node.material = base

      borrowed.length = 0
    },
    dispose() {
      for (const levels of variants.values()) levels.forEach((m) => m.dispose())

      variants.clear()
    },
  }
}
