import type { TrafficPoint } from './traffic-types'

interface Occupant<T> {
  item: T
  order: number
  cx: number
  cy: number
  buckets: Bucket<T>[]
}

interface Bucket<T> {
  entries: Set<Occupant<T>>
  sorted?: readonly T[]
}

const empty: readonly never[] = []

// Index each body in the nine cells that can query it. Most steps stay in
// their cell, so thousands of lookups can reuse the same ordered candidates.
export class TrafficGrid<T extends object> {
  private columns = new Map<number, Map<number, Bucket<T>>>()
  private occupants = new Map<T, Occupant<T>>()
  private order = 0

  constructor(private readonly cellWidth: number) {}

  update(item: T, point: TrafficPoint, order?: number) {
    const cx = Math.floor(point.x / this.cellWidth)
    const cy = Math.floor(point.y / this.cellWidth)
    let occupant = this.occupants.get(item)

    if (occupant?.cx === cx && occupant.cy === cy) return
    if (occupant) {
      this.leaveBuckets(occupant)
      occupant.cx = cx
      occupant.cy = cy
    } else {
      occupant = { item, order: order ?? this.order++, cx, cy, buckets: [] }
      this.occupants.set(item, occupant)
    }

    for (let x = cx - 1; x <= cx + 1; x++) {
      let column = this.columns.get(x)

      if (!column) this.columns.set(x, (column = new Map()))

      for (let y = cy - 1; y <= cy + 1; y++) {
        let bucket = column.get(y)

        if (!bucket) column.set(y, (bucket = { entries: new Set() }))

        bucket.entries.add(occupant)
        bucket.sorted = undefined
        occupant.buckets.push(bucket)
      }
    }
  }

  private leaveBuckets(occupant: Occupant<T>) {
    for (const bucket of occupant.buckets) {
      bucket.entries.delete(occupant)
      bucket.sorted = undefined
    }

    occupant.buckets.length = 0
  }

  remove(item: T) {
    const occupant = this.occupants.get(item)

    if (!occupant) return

    this.leaveBuckets(occupant)
    this.occupants.delete(item)
  }

  near(point: TrafficPoint): readonly T[] {
    const bucket = this.columns
      .get(Math.floor(point.x / this.cellWidth))
      ?.get(Math.floor(point.y / this.cellWidth))

    if (!bucket) return empty

    return (bucket.sorted ??= [...bucket.entries]
      .sort((a, b) => a.order - b.order)
      .map((entry) => entry.item))
  }
}
