import { dailySample } from '../kernel/daily-variation'
import type { CampusModel } from '../kernel/model-types'
import { placeRoadVehicle } from '../models/actor-model'
import { crankAdvance } from '../models/bicycle'
import { setShuttleDoors } from '../models/shuttle-body'
import { sittingDrop } from '../sim/activities/chair-motion'
import { motionFrames } from '../sim/activities/motion-frames'
import { simulationStartHour } from '../sim/teaching-day'
import type { CampusActor } from '../sim/traffic/actor-types'
import { doorOpening } from '../sim/traffic/shuttle-stop'
import { trafficController } from '../sim/traffic/traffic-controller'
import type {
  Boundary,
  BuildingItem,
  MobileItem,
  Projection,
  WorldItem,
} from './scene-types'

const breakGestures: Partial<Record<string, string>> = {
  checkingPhone: 'checkingShuttle',
  shoulderBreak: 'shoulderBreak',
  lookingAround: 'relaxedStanding',
  waterBreak: 'drinkingWater',
}

export function animateActor(o: MobileItem, rain: number) {
  const p = o.pose

  if (!p) return

  const running = p.activity === 'running' && p.speed > 0.05

  const task =
    breakGestures[p.detail ?? ''] ??
    (o.place.kind === 'swimmer'
      ? p.detail
      : o.place.kind === 'tennisPlayer' || p.activity === 'footballKick'
        ? p.activity
        : running || (o.place.kind === 'footballer' && p.speed > 0.05)
          ? 'running'
          : p.detail === 'checkingShuttle' ||
              (o.place.kind === 'player' && !p.walkingHome)
            ? p.detail
            : undefined)

  o.limbs(
    o.phase,
    p.speed > 0.05,
    p.bend ?? p.seated,
    !p.indoor && p.activity !== 'boardingShuttle' && rain > 0.3,
    p.carryBall,
    sittingDrop(0.45, o.group.scale.y),
    task,
    task
      ? {
          time: p.gestureTime,
          handHeight:
            p.handHeight != null ? p.handHeight / o.group.scale.y : undefined,
        }
      : undefined,
  )
}

export function sceneMovement(
  project: Projection['project'],
  model: CampusModel,
  boundary: Boundary,
  actors: CampusActor[],
  items: MobileItem[],
  shuttles: MobileItem[],
  destinations: Map<string, BuildingItem>,
  selected: () => WorldItem | null,
  openFor: (item: WorldItem) => void,
) {
  const trafficClock = motionFrames(
    trafficController(actors).at,
    actors.map((actor) => actor.path),
  )

  let lastTime = 0

  function update(
    time: number,
    civil = simulationStartHour + time / 15,
    restore?: boolean,
    rain = 0,
  ) {
    const dt = Math.max(0, time - lastTime)

    lastTime = time

    const positions = trafficClock.at(time, civil, restore)
    const passengers = new Map<string, number>()

    for (const [i, o] of items.entries()) {
      const position = positions[i]

      // A resting student leaves outdoor traffic. Keep the followed student
      // in the open lobby while their next walk is on hold.
      const pose =
        selected() === o &&
        position.indoor &&
        position.entrance &&
        position.hidden
          ? { ...position, hidden: false }
          : position

      const { x, y, h } = pose

      if (o.place.kind === 'rider' && pose.carrier)
        passengers.set(
          pose.carrier,
          (passengers.get(pose.carrier) ?? 0) + (pose.partySize ?? 1),
        )

      const previous = o.pose

      const moved =
        !previous || x !== previous.x || y !== previous.y || h !== previous.h

      const indoors =
        typeof pose.indoor === 'string' ? destinations.get(pose.indoor) : null

      if ((o.building ?? null) !== indoors) {
        o.building = indoors
        o.floor = indoors ? 1 : undefined
      }

      let heading = h

      if (o.place.kind === 'cycle') {
        if (o.pose && !o.pose.hidden && !pose.hidden && !restore) {
          const metres = Math.hypot(x - o.pose.x, y - o.pose.y)

          o.phase += crankAdvance(metres / o.group.scale.x)
        }
      } else if (
        o.place.kind === 'student' &&
        !pose.indoor &&
        !pose.bend &&
        !pose.seated &&
        pose.speed > 0 &&
        o.pose &&
        !o.pose.hidden &&
        !pose.hidden &&
        !restore
      ) {
        const dx = x - o.pose.x
        const dy = y - o.pose.y
        const metres = Math.hypot(dx, dy)

        // A new trip may start elsewhere on the map after a clock change.
        if (metres < 4) {
          heading = metres > 0.00001 ? Math.atan2(dy, dx) : -o.group.rotation.y
          o.phase += metres * 4.5
        }
      } else if (o.person && !pose.seated && pose.speed > 0.05)
        o.phase += dt * pose.speed * 4.5

      if (
        o.place.kind === 'rider' &&
        !pose.hidden &&
        pose.activity === 'waiting'
      ) {
        const date = Math.floor(civil / 24)

        if (o.waitingDate !== date) {
          o.waitingDate = date
          o.waitingOffset =
            10 *
            dailySample(date, o.place.id, 'waiting at stop', o.place.worldSeed)
        }

        const clock = time + (o.waitingOffset ?? 0)
        const slot = Math.floor(clock / 10)
        const seed = o.place.worldSeed

        const sample = seed
          ? dailySample(date, o.place.id, 'phone ' + slot, seed)
          : 0

        // Not every wait warrants checking the timetable. Keep the motion
        // phase continuous within each glance, including when seeking time.
        const start = sample * 6
        const duration = sample > 0.58 ? 0 : 4 - 3 * sample
        const elapsed = clock - slot * 10 - start
        const checking = elapsed >= 0 && elapsed < duration

        const t = checking
          ? (4 * elapsed) / duration
          : 4 + (clock - slot * 10) * 0.6

        const detail =
          rain > 0.3
            ? 'waitingInRain'
            : checking
              ? 'checkingShuttle'
              : 'watchingForShuttle'

        if (detail === 'watchingForShuttle')
          heading += 0.52 * Math.sin(((t - 4) * Math.PI) / 3)

        o.pose = { ...pose, detail, gestureTime: t }
      } else if (rain > 0.3 && breakGestures[pose.detail ?? '']) {
        o.pose = { ...pose, detail: 'umbrellaBreak' }
      } else o.pose = pose

      o.signal?.(pose, time)
      if (o.place.kind === 'shuttle')
        setShuttleDoors(
          o.full,
          doorOpening(pose.activity === 'boarding' ? pose.atStop : null),
        )

      if (moved || previous?.hidden !== pose.hidden)
        o.offPlate =
          !pose.hidden && !boundary.touches(pose, o.halfLength, o.halfWidth)
      if (selected() === o) openFor(o)
      if (o.halfAxle) {
        if (moved)
          placeRoadVehicle(
            o.group,
            pose,
            model.elevation,
            o.halfAxle,
            o.halfTrack,
          )
      } else {
        const approach =
          pose.entranceDistance != null
            ? destinations.get(pose.entrance ?? '')
            : o.destination

        const base = approach
          ? approach.walkHeight(x, y, pose.entranceDistance ?? pose.distance)
          : (pose.surfaceHeight ?? model.elevation(x, y)) + (pose.altitude ?? 0)

        const bend = pose.bend ?? Number(Boolean(pose.seated))

        const seated =
          -bend * sittingDrop(0.45, o.group.scale.y) * o.group.scale.y

        o.group.position.set(x, base + seated, y)
        o.group.rotation.y = -heading
      }

      o.anchor = project(
        [x, y],
        o.group.position.y +
          (o.place.kind === 'ball' || o.place.kind === 'swimmer'
            ? 0.13
            : o.place.kind === 'shuttle'
              ? 3.5
              : 1.74),
      )
    }

    for (const bus of shuttles) bus.riders = passengers.get(bus.place.id) ?? 0
  }

  return { update, advanceTraffic: trafficClock.advance }
}
