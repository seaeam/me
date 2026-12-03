import type { AtlasNode } from './map-types'

interface Connection {
  source: AtlasNode
  target: AtlasNode
  delayMs?: number
}

export const linkTravelMs = 200

// Edges arrive in document order, from the input columns to the receivers.
export function traceEdit<Link extends Connection>(
  links: Link[],
  inputs: AtlasNode[],
  inspected: AtlasNode,
  preferred: number,
) {
  const before = new Set([inspected])

  for (const link of [...links].reverse()) {
    if (before.has(link.target)) before.add(link.source)
  }

  const origin = before.has(inputs[preferred]) ? preferred : 1 - preferred
  const reached = new Set([inputs[origin]])
  const after = new Set([inspected])
  const route = new Map<Link, number>()
  const arrival = new Map<AtlasNode, number>()

  for (const link of links) {
    if (!reached.has(link.source)) continue

    reached.add(link.target)
    if (after.has(link.source)) after.add(link.target)
    if (!before.has(link.target) && !after.has(link.source)) continue

    const departure = (arrival.get(link.source) ?? 0) + (link.delayMs ?? 0)

    route.set(link, departure)
    arrival.set(link.target, departure + linkTravelMs)
  }

  return { origin, route, after, arrival }
}
