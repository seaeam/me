import { weekday } from './teaching-day'

interface Hall {
  name?: string
}

interface WindowSchedule extends Hall {
  id: string | number
  worldSeed?: string
}

interface RoomHours {
  rise: number
  bedtime: number
}

// Part emits the six vertices of each window in a single position buffer.
interface FacadePart {
  userData: { fill?: string }
  geometry: {
    getAttribute(name: 'position'): {
      count: number
      getX(index: number): number
      getY(index: number): number
      getZ(index: number): number
    }
  }
}

export const undergraduateHall = (place: Hall) =>
  /^(兴业|宁静|明理|知行)苑\d+舍$/.test(place.name ?? '')

export function dormEveningDelay(place: Hall, civil: number) {
  if (!undergraduateHall(place)) return 0

  // After midnight, keep the weekday of the evening that has just ended.
  const evening = weekday(civil - 12)

  return evening === 4 || evening === 5 ? 0.5 : 0
}

export function windowSeed(id: string | number, index: number) {
  let h = (index + 1) * 2654435761

  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)

  return (h ^ (h >>> 16)) >>> 0
}

export function roomHours(place: WindowSchedule, index: number): RoomHours {
  const phase =
    windowSeed(
      place.worldSeed == null ? place.id : place.worldSeed + '/' + place.id,
      index,
    ) /
    2 ** 32

  const spread = undergraduateHall(place) ? 1.1 : 0.8

  // The facade and the room change on the same five-minute clock tick.
  return {
    rise: Math.round((6.45 + phase * 0.6) * 12) / 12,
    bedtime: Math.round((22.4 + phase * spread) * 12) / 12,
  }
}

export function nightWindows(count: number, night: number) {
  const lit = Math.min(count, night % 4)
  const panes = []

  // Draw one window per interval, then rotate the intervals each night.
  for (let i = 0; i < lit; i++) {
    const start = Math.floor((i * count) / lit)
    const span = Math.floor(((i + 1) * count) / lit) - start

    panes.push((start + (windowSeed(night, i) % span) + night) % count)
  }

  return panes
}

export function roomBrightness(
  hours: RoomHours,
  hour: number,
  delay: number,
  smallLamp: boolean,
) {
  if (hour >= hours.rise && hour < hours.bedtime + delay) return 1

  return smallLamp ? 0.12 : 0
}

export function residenceWindows<Part extends FacadePart>(
  shell: { children: Part[] },
  place: WindowSchedule,
  base: number,
  storey: number,
) {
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
      ...roomHours(place, i),
    }
  })

  return {
    mesh,
    panes,
    atDesk([x, y]: readonly number[], floor: number) {
      let closest: (typeof panes)[number] | undefined,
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
