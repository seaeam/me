import type { RoomHours } from '../../sim/residence-hours'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { BoxGeometry, Group, Mesh } from 'three'
import type { BedroomLayout } from '../buildings/interior-layout-types'
import { lightPools, setPoolLight } from '../campus-lighting'
import { litLens, unlitLens } from './fixture-materials'

export interface WindowPane extends RoomHours {
  x: number
  y: number
  floor: number
  brightness?: number
}

interface BedroomRoom extends BedroomLayout {
  panes: WindowPane[]
  near?: WindowPane
}

export interface BedroomResidence {
  panes: WindowPane[]
  rooms?: BedroomRoom[][]
  nightSlots?: number[]
  atDesk(point: readonly number[], floor: number): WindowPane | undefined
}

// A window beside a partition belongs to just one room. Ignore panes beyond
// the modelled bedroom and its wall recess, such as those along a stairwell.
function nearestRoom(
  pane: { x: number; y: number },
  rooms: BedroomRoom[],
  margin: number,
) {
  let nearest
  let distance = Infinity

  for (const room of rooms) {
    const dx = pane.x - room.center[0],
      dy = pane.y - room.center[1]

    const c = Math.cos(room.angle),
      s = Math.sin(room.angle)

    const u = Math.max(0, Math.abs(dx * c + dy * s) - room.w / 2)
    const v = Math.max(0, Math.abs(dy * c - dx * s) - room.d / 2)

    if (u * u + v * v > margin ** 2) continue

    const metres = Math.hypot(dx, dy)

    if (metres < distance) {
      nearest = room
      distance = metres
    }
  }

  return nearest
}

export function connectBedroomWindows(
  residence: BedroomResidence,
  floors: { room: { bedrooms: BedroomLayout[] } }[],
) {
  const candidates = new Set<WindowPane>()

  residence.rooms = floors.map(({ room }, i) => {
    const rooms: BedroomRoom[] = room.bedrooms.map((layout) => ({
      ...layout,
      panes: [],
    }))

    for (const pane of residence.panes)
      if (pane.floor === i + 1) nearestRoom(pane, rooms, 1.5)?.panes.push(pane)

    for (const room of rooms) {
      const distance = (p: WindowPane) =>
        Math.hypot(p.x - room.chair[0], p.y - room.chair[1])

      const nearest = room.panes.reduce<WindowPane | undefined>(
        (best, pane) =>
          !best || distance(pane) < distance(best) ? pane : best,
        undefined,
      )

      room.near = nearest ?? residence.atDesk(room.center, i + 1)
      if (!nearest) continue

      // Roommates share the ceiling switch. Only the window nearest to the
      // desk can transmit the smaller lamp's light once the main light is off.
      for (const pane of room.panes) {
        pane.onNight = nearest.onNight
        pane.rise = nearest.rise
        pane.bedtime = nearest.bedtime
      }

      candidates.add(nearest)
    }

    return rooms
  })

  // A desk beside an internal partition may be physically closer to a
  // neighbour's window. Resolve the actual room before looking outside.
  const nearestPane = residence.atDesk

  residence.atDesk = (point, floor) => {
    const room = nearestRoom(
      { x: point[0], y: point[1] },
      residence.rooms?.[floor - 1] ?? [],
      0,
    )

    return room?.near ?? nearestPane(point, floor)
  }

  residence.nightSlots = residence.panes.flatMap((p, i) =>
    candidates.has(p) ? [i] : [],
  )
}

export function bedroomLightClock(
  building: { residence: BedroomResidence | null; base: number },
  floors: Group[],
  storey: number,
) {
  const { residence, base } = building

  if (!residence?.rooms?.some((rooms) => rooms.length)) return

  const ceiling = new Part().box(-0.46, -0.085, -0.11, 0.92, 0.17, 0.11)
  const lamp = new Part()

  lamp.box(-0.055, 0.085, 0, 0.11, 0.09, 0.025)
  lamp.box(-0.015, 0.12, 0.025, 0.03, 0.025, 0.21)
  lamp.box(-0.035, -0.065, 0.225, 0.07, 0.21, 0.03)

  const mainLens = new BoxGeometry(0.89, 0.032, 0.14)
  const deskLens = new BoxGeometry(0.06, 0.015, 0.18)

  const beam = {
    offset: 0,
    across: 0.16,
    along: 0.17,
    lift: 0.005,
  }

  const patch = lightPools([[0, 0, 1, 0]], () => 0, null, beam)

  const circuits: {
    main: Mesh
    desk: Mesh
    pool: ReturnType<typeof lightPools>
    near?: WindowPane
    windowDesk: boolean
  }[] = []

  for (const [i, rooms] of residence.rooms.entries()) {
    const fittings = new Part()

    for (const {
      center,
      angle,
      chair,
      facing,
      deskHeight,
      near,
      panes,
    } of rooms) {
      const group = new Group()
      const main = new Mesh(mainLens, unlitLens)
      const desk = new Mesh(deskLens, unlitLens)
      const pool = patch.clone()
      const x = chair[0] + 0.8 * Math.cos(facing)
      const z = chair[1] + 0.8 * Math.sin(facing)
      const y = base + deskHeight

      fittings.put(ceiling, ...center, angle, base + storey)
      fittings.put(lamp, x, z, facing, y)
      main.position.set(center[0], base + storey - 0.126, center[1])
      main.rotation.y = -angle
      desk.position.set(
        x - 0.04 * Math.sin(facing),
        y + 0.218,
        z + 0.04 * Math.cos(facing),
      )
      pool.position.set(x, y, z)
      desk.rotation.y = pool.rotation.y = -facing
      group.name = 'bedroom-lamps'
      main.name = 'ceiling-diffuser'
      desk.name = 'desk-diffuser'
      pool.visible = false
      group.add(main, desk, pool)
      floors[i].add(group)
      circuits.push({ main, desk, pool, near, windowDesk: panes.length > 0 })
    }

    if (rooms.length) floors[i].add(fittings.build('bedroom-light-fittings'))
  }

  return (dusk: number) => {
    // All tabletop pools share one material. Each room switches independently.
    setPoolLight(patch, dusk * 0.65)
    for (const { main, desk, pool, windowDesk, near } of circuits) {
      const overhead = dusk > 0.08 && near?.brightness === 1

      const small =
        windowDesk &&
        patch.visible &&
        (near?.brightness ?? 0) > 0 &&
        (near?.brightness ?? 0) < 1

      main.material = overhead ? litLens : unlitLens
      desk.material = small ? litLens : unlitLens
      pool.visible = small
    }
  }
}
