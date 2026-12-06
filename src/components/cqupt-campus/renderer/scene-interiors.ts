import type { Object3D } from 'three'
import { Mesh } from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { venueKind, venueOpen } from '../data/venues'
import { occupantTime } from '../sim/activities/occupant-choices'
import type { Building } from '../world/buildings/architecture'
import { displayFloor, openSection } from '../world/buildings/architecture'
import { positionOccupant } from '../world/buildings/indoor-occupants'
import { lineMaterial } from './scene-materials'
import type {
  BuildingItem,
  GuestItem,
  PickingOwners,
  Projection,
  SceneDay,
  StairItem,
  WorldItem,
} from './scene-types'

export function sceneInteriors(
  project: Projection['project'],
  pickables: PickingOwners,
) {
  let openBuilding: BuildingItem | null = null,
    stairGuest: StairItem | null = null,
    guests: GuestItem[] = []

  const cache = new WeakMap<Object3D, GuestItem>(),
    stairsCache = new WeakMap<Object3D, StairItem>()

  const interiorStrokes = new Map<string, LineMaterial>()

  function shadeFurniture(section: NonNullable<Building['section']>) {
    for (const floor of section.floors)
      floor.getObjectByName('inside')?.traverse((node) => {
        const key = node.userData.line

        if (
          !['line', 'detail', 'koline'].includes(key) ||
          !(node instanceof Mesh) ||
          node.material !== lineMaterial(key)
        )
          return

        let stroke = interiorStrokes.get(key)

        if (!stroke) {
          stroke = lineMaterial(key).clone()
          interiorStrokes.set(key, stroke)
        }

        node.material = stroke
      })
  }

  function showBuilding(nextBuilding: BuildingItem | null) {
    if (openBuilding === nextBuilding) return
    if (openBuilding) openSection(openBuilding, false)

    openBuilding = nextBuilding
    guests = []
    stairGuest = null
    if (nextBuilding) {
      const furnished = Boolean(nextBuilding.section)

      openSection(nextBuilding, true)
      if (!nextBuilding.section) return
      if (!furnished) shadeFurniture(nextBuilding.section)

      const { section, place, base } = nextBuilding

      const anchor = project([section.center[0], section.center[1]], base + 1)

      section.anchor = anchor

      const kind = venueKind(place)

      const roles: Partial<Record<string, [string, string]>> = {
        class: ['教室里的学生', 'Classroom student'],
        reading: ['阅览学生', 'Student reader'],
        dorm: ['住校生', 'Student resident'],
        home: ['住户', 'Resident'],
        hotel: ['住客', 'Hotel guest'],
      }

      const role = roles[kind ?? ''] ?? ['访客', 'Visitor']

      guests = [...section.visitors, ...section.teachers].map((occupant, i) => {
        const { group, seat } = occupant

        const cached = cache.get(group)

        if (cached) return cached

        const person: GuestItem = {
          place: {
            name: occupant.name ?? role[0] + ' ' + (i + 1),
            english: occupant.english ?? role[1] + ' ' + (i + 1),
            kind: occupant.kind ?? (kind === 'class' ? 'student' : 'guest'),
            mobile: true,
            id: occupant.id ?? place.id + '-guest-' + i,
          },
          building: nextBuilding,
          ...occupant,
          anchor: project([seat[0], seat[1]], base + 1.5),
          pose: {
            x: seat[0],
            y: seat[1],
            h: seat[2],
            activity: 'enter',
            speed: 0,
            venue: place.name,
          },
        }

        cache.set(group, person)
        pickables.set(group, person)

        return person
      })
      if (section.climber) {
        const { group, animate } = section.climber

        stairGuest = stairsCache.get(group) ?? {
          place: {
            name: '楼梯上的访客',
            english: 'Visitor on the stairs',
            kind: 'guest',
            mobile: true,
            id: place.id + '-stairs',
          },
          building: nextBuilding,
          group,
          animate,
          climbing: true,
          floor: 1,
          anchor,
          pose: {
            x: group.position.x,
            y: group.position.z,
            h: -group.rotation.y,
            activity: 'ascending',
            speed: 0.88,
            venue: place.name,
          },
        }
        stairsCache.set(group, stairGuest)
        pickables.set(group, stairGuest)
      }
    }
  }

  function prepareGuests(day: SceneDay, selected: WorldItem | null) {
    if (!openBuilding) return

    const civil = day.civilHours()

    for (const guest of guests) {
      const { group, layer } = guest

      if (!layer.visible) continue

      guest.pose = positionOccupant(
        guest,
        openBuilding,
        occupantTime(guest, openBuilding, day.hour() * 15, civil),
        civil,
      )

      const { x, y, z } = group.position
      const height = y + layer.position.y

      guest.footHeight = Math.max(openBuilding.base + layer.position.y, height)
      guest.anchor = project(
        [x, z],
        height +
          (guest.kind === 'ball'
            ? 0.12 * group.scale.x
            : 1.74 * Math.cos(group.rotation.z)),
      )
    }

    const climber = openBuilding.section?.climber

    if (stairGuest && openBuilding.section && climber) {
      const { section, base } = openBuilding
      const { group } = stairGuest

      const clock = occupantTime(
        stairGuest,
        openBuilding,
        day.hour() * 15,
        civil,
      )

      const p = climber.pose(clock)
      const open = venueOpen(civil, openBuilding.place, Math.max(2, p.floor))
      const movingFloor = section.floors[p.floor - 1]

      if (
        open &&
        selected === stairGuest &&
        section.shown > 0 &&
        section.shown !== p.floor
      )
        displayFloor(openBuilding, p.floor)

      const foot =
        base + p.z + movingFloor.position.y - (p.floor - 1) * section.storey

      group.position.set(p.x, foot, p.y)
      group.rotation.y = -p.h
      group.visible = open && movingFloor.visible
      stairGuest.floor = p.floor
      stairGuest.footHeight = foot
      stairGuest.layer = movingFloor
      stairGuest.pose = {
        ...p,
        venue: openBuilding.place.name,
        activity: open ? p.activity : 'closed',
        speed: open ? p.speed : 0,
        hidden: !open,
      }
      stairGuest.animate(
        clock * p.speed * 4.5,
        open && p.speed > 0,
        false,
        false,
      )
      stairGuest.anchor = project([p.x, p.y], foot + 1.74)
    }
  }

  return {
    interiorStrokes,
    showBuilding,
    prepareGuests,
    get building() {
      return openBuilding
    },
    indoorActor(id: string) {
      return stairGuest?.place.id === id
        ? stairGuest
        : guests.find((guest) => guest.place.id === id)
    },
  }
}
