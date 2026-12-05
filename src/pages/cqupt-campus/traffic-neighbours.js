// Prediction looks up to 30 m ahead. Include all adjacent 40 m cells,
// preserving the controller's original ordering for simultaneous crossings.
export function trafficNeighbours(road) {
  const cells = new Map()
  const occupied = new Map()
  const priority = new Map(road.map((t, i) => [t, i]))
  const cell = (x) => Math.floor(x / 40)

  function update(t) {
    const { x, y, hidden } = t.pose

    const cx = cell(x),
      cy = cell(y)

    const next = hidden ? null : cx + ',' + cy
    const previous = occupied.get(t)

    if (next === previous?.key || (!next && !previous)) return

    for (const bucket of previous?.buckets ?? []) {
      bucket.members.delete(t)
      bucket.ordered = null
    }

    occupied.delete(t)
    if (!next) return

    const buckets = []

    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        const key = i + ',' + j

        if (!cells.has(key)) cells.set(key, { members: new Set() })

        const bucket = cells.get(key)

        bucket.members.add(t)
        bucket.ordered = null
        buckets.push(bucket)
      }
    }

    occupied.set(t, { key: next, buckets })
  }

  road.forEach(update)

  return {
    near(p) {
      const bucket = cells.get(cell(p.x) + ',' + cell(p.y))

      if (!bucket) return []

      return (bucket.ordered ??= [...bucket.members].sort(
        (a, b) => priority.get(a) - priority.get(b),
      ))
    },
    *travellers() {
      for (const t of road) {
        yield t
        // A departure, arrival or detour must be visible to the next traveller.
        update(t)
      }
    },
  }
}
