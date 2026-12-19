import type { CampusBuilding, Elevation } from '../kernel/model-types'
import type { plateBoundary } from '../kernel/plate-boundary'
import type { Building } from './buildings/architecture'
import type { Material, Object3D } from 'three'
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Uint8BufferAttribute,
} from 'three'
import { FILL as yardFills } from '@/pages/post/components/factory-yard/vendor/yard/theme'
import {
  hourOfDay,
  lessonRecess,
  lastLesson,
  isTeachingDay,
} from '../sim/teaching-day'
import {
  closingHour,
  floorUse,
  openingProgress,
  residentialKind,
  venueKind,
} from '../data/venues'
import {
  dormEveningDelay,
  roomHours,
  roomBrightness,
  nightWindows,
  windowSeed,
} from '../sim/residence-hours'

type Residence = NonNullable<Building['residence']>

export type LightBoundary = Pick<ReturnType<typeof plateBoundary>, 'material'>

interface Beam {
  offset: number
  across: number
  along: number
  lift?: number
}

const FILL = yardFills as Record<'window' | 'glass', MeshBasicMaterial>

export function litWindows(
  place: CampusBuilding,
  civil: number,
  day: number,
  count: number,
  floor = 1,
) {
  const hour = hourOfDay(civil)

  const kind = floorUse(place, floor),
    home = residentialKind(kind)

  if (home) {
    const lamps = nightWindows(count, windowSeed(place.id, day))
    const delay = dormEveningDelay(place, civil)
    let lit = 0

    for (let i = 0; i < count; i++) {
      const hours = roomHours(place, i)

      if (
        roomBrightness(
          hours.onNight?.(day) ?? hours,
          hour,
          delay,
          lamps.includes(i),
        )
      )
        lit++
    }

    return lit
  }

  const close = closingHour(place, floor, civil)
  const readyPanes = openingProgress(kind, hour) * count

  if (!readyPanes || hour >= close) return 0

  if (kind === 'class') {
    const scheduled = hour < 19 ? 0.8 : 0.68
    const recess = lessonRecess(civil, place, floor)
    const gap = recess ? Math.min(recess.since, recess.until) : 0

    const occupied = !isTeachingDay(civil)
      ? 0.25
      : 0.25 + (scheduled - 0.25) * Math.max(0, 1 - gap / 8)

    return Math.ceil(readyPanes * occupied * Math.min(1, (close - hour) * 4))
  }

  return Math.ceil(readyPanes * Math.min(0.8, (close - hour) * 0.8))
}

function residenceLights({ mesh, panes, nightSlots }: Residence) {
  const g = mesh.geometry
  const count = panes.length
  const tones = new Uint8BufferAttribute(new Uint8Array(count * 6 * 3), 3, true)
  const light = FILL.window.clone()

  light.color = FILL.window.color
  light.vertexColors = true
  g.setAttribute('color', tones)

  g.setIndex(Array.from({ length: count * 6 }, (_, i) => i))
  g.addGroup(0, 0, 0)
  g.addGroup(0, count * 6, 1)
  mesh.material = [light, FILL.glass]

  // Each six-vertex pane has a single intensity in linear colour space.
  // Keep the actual material ranges in sync on the first tick, even at night.
  let lastNight: number | undefined,
    lamps: number[] = []

  const indices = g.getIndex()!

  return (hour: number, night: number, delay: number, day: number) => {
    let changed = lastNight === undefined

    if (lastNight !== night) {
      lamps = nightSlots
        ? nightWindows(nightSlots.length, night).map((i) => nightSlots[i])
        : nightWindows(count, night)
      lastNight = night
    }

    for (const [i, pane] of panes.entries()) {
      pane.brightness = roomBrightness(
        pane.onNight?.(day) ?? pane,
        hour,
        delay,
        lamps.includes(i),
      )

      const tone = Math.round(255 * pane.brightness)

      const start = i * 18

      if (tone === tones.array[start]) continue

      changed = true
      tones.array.fill(tone, start, start + 18)
    }

    if (!changed) return

    let lit = 0,
      dark = count

    tones.needsUpdate = true
    for (let i = 0; i < count; i++) {
      const start = (tones.array[i * 18] ? lit++ : --dark) * 6

      for (let k = 0; k < 6; k++) indices.setX(start + k, i * 6 + k)
    }

    indices.needsUpdate = true
    g.groups[0].count = g.groups[1].start = lit * 6
    g.groups[1].count = (count - lit) * 6
  }
}

// A lit window is two triangles. Shuffle complete panes, then change the two
// material ranges at nightfall. No new geometry is allocated while the clock runs.
export function facadeLights(
  building: Pick<
    Building,
    'place' | 'residence' | 'shell' | 'roof' | 'base' | 'levels'
  >,
) {
  const batches: {
    g: BufferGeometry
    count: number
    floor: number
    first: number
    group: number
  }[] = []

  const residence = building.residence && residenceLights(building.residence)

  const lateClasses =
    venueKind(building.place) === 'class' && lastLesson(building.place) > 8

  const shop = building.place.groundFloorUse === 'shop'

  const storey = (building.roof - building.base) / building.levels

  building.shell.traverse((mesh) => {
    if (
      !(mesh instanceof Mesh) ||
      mesh.userData.fill !== 'window' ||
      mesh === building.residence?.mesh
    )
      return

    const g = mesh.geometry,
      pos = g.getAttribute('position'),
      count = Math.floor(pos.count / 6)

    if (count === 0 || pos.count !== count * 6) return

    const order = Array.from({ length: count }, (_, i) => i).sort(
      (a, b) =>
        windowSeed(building.place.id, a) - windowSeed(building.place.id, b),
    )

    // Panes on floors with the same opening and closing hours share one draw batch.
    const schedules = new Map<
      number | boolean,
      { floor: number; panes: number[] }
    >()

    for (const pane of order) {
      const floor =
        lateClasses || shop
          ? 1 + Math.floor((pos.getY(pane * 6) - building.base) / storey)
          : 1

      const key = lateClasses
        ? lastLesson(building.place, floor)
        : shop && floor === 1

      if (!schedules.has(key)) schedules.set(key, { floor, panes: [] })

      schedules.get(key)!.panes.push(pane)
    }

    const indices: number[] = []

    for (const { floor, panes } of schedules.values()) {
      const first = indices.length
      const group = g.groups.length

      for (const pane of panes)
        for (let k = 0; k < 6; k++) indices.push(pane * 6 + k)

      g.addGroup(first, panes.length * 6, 0)
      g.addGroup(first, 0, 0)
      g.addGroup(first, 0, 1)
      g.addGroup(first, 0, 1)
      batches.push({ g, count: panes.length, floor, first, group })
    }

    g.setIndex(indices)
    mesh.material = [FILL.window, FILL.glass]
  })

  return (civil: number, day: number) => {
    const night = windowSeed(building.place.id, day)

    residence?.(
      hourOfDay(civil),
      night,
      dormEveningDelay(building.place, civil),
      day,
    )
    for (const { g, count, floor, first, group } of batches) {
      const n = litWindows(building.place, civil, day, count, floor)
      const start = night % count

      const end = Math.min(count, start + n),
        wrap = Math.max(0, start + n - count)

      // Rotate the stable shuffled order each day. The interval can straddle
      // the end of the buffer without moving or reallocating any vertices.
      const ranges = [
        [start, end],
        [0, wrap],
        [wrap, start],
        [end, count],
      ]

      for (const [i, [a, b]] of ranges.entries()) {
        g.groups[group + i].start = first + a * 6
        g.groups[group + i].count = (b - a) * 6
      }
    }
  }
}

// Three.js clones the mesh when the same room layout is used on another floor.
// A patch of light must never intercept a pick on the furniture below it.
class LightPatch extends Mesh<BufferGeometry, Material> {
  raycast() {}
}

// The dim edge of a kerb lamp reaches the opposite traffic lane.
const streetBeam: Beam = { offset: 3, across: 5.4, along: 7.4 }

export function lightPools(
  posts: readonly (readonly number[])[],
  elevation: Elevation,
  boundary?: LightBoundary | null,
  beam = streetBeam,
) {
  const pos: number[] = [],
    colors: number[] = []

  for (const [x, y, ax, ay] of posts) {
    const vertex = (r: number, t: number) => {
      // Offset and spread are measured from the pole along the lamp arm.
      const dx = beam.offset + r * beam.across * Math.cos(t),
        dy = r * beam.along * Math.sin(t)

      const xx = x + ax * dx - ay * dy,
        yy = y + ay * dx + ax * dy

      pos.push(xx, elevation(xx, yy) + (beam.lift ?? 0.11), yy)
      colors.push(1, 1, 1, (1 - r) ** 1.7)
    }

    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        b = ((i + 1) * Math.PI) / 8

      for (const [r, s] of [
        [0, 0.45],
        [0.45, 1],
      ]) {
        vertex(r, a)
        vertex(s, a)
        vertex(s, b)
        if (r) {
          vertex(r, a)
          vertex(s, b)
          vertex(r, b)
        }
      }
    }
  }

  const g = new BufferGeometry()

  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 4))

  const m = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })

  const glow = new LightPatch(g, boundary ? boundary.material(m) : m)

  glow.renderOrder = 1

  const group = new Group()

  group.name = 'lamp-light'
  group.add(glow)
  group.userData.setDusk = (dusk: number) => setPoolLight(group, dusk)

  return group
}

export function setPoolLight(group: Object3D, dusk: number) {
  group.visible = dusk > 0.08

  const glow = group.children[0] as LightPatch

  glow.material.opacity = 0.22 * dusk
}
