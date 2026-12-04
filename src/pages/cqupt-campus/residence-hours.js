export function windowSeed(id, index) {
  let h = (index + 1) * 2654435761

  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)

  return (h ^ (h >>> 16)) >>> 0
}

export function roomHours(id, index) {
  const phase = windowSeed(id, index) / 2 ** 32

  // The facade and the room change on the same five-minute clock tick.
  return {
    rise: Math.round((6.45 + phase * 0.6) * 12) / 12,
    bedtime: Math.round((22.4 + phase * 0.8) * 12) / 12,
  }
}

export function roomLit(hours, hour, pane, count, night) {
  if (hour >= hours.rise && hour < hours.bedtime) return true

  // A few windows can keep a bedside light after the desk lamps go out.
  return (pane + count - (night % count)) % count < night % 4
}

export function residenceWindows(shell, place, base, storey) {
  const mesh = shell.children.find((o) => o.userData.fill === 'window')

  if (!mesh) return null

  const pos = mesh.geometry.getAttribute('position')

  const panes = Array.from({ length: pos.count / 6 }, (_, i) => {
    const a = i * 6,
      c = a + 2

    return {
      x: (pos.getX(a) + pos.getX(c)) / 2,
      y: (pos.getZ(a) + pos.getZ(c)) / 2,
      floor: 1 + Math.floor((pos.getY(a) - base) / storey),
      ...roomHours(place.id, i),
    }
  })

  return {
    mesh,
    panes,
    atDesk([x, y], floor) {
      let closest,
        distance = Infinity

      for (const pane of panes) {
        if (pane.floor !== floor) continue

        const d = (pane.x - x) ** 2 + (pane.y - y) ** 2

        if (d < distance) {
          distance = d
          closest = pane
        }
      }

      return closest
    },
  }
}
