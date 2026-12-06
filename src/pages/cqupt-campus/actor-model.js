import { Group, Matrix4, Vector3, SphereGeometry } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { beam } from '../post/components/factory-yard/vendor/yard/models/works'
import { shuttleBody } from './shuttle-body'
import { fieldBall, tennisRacket } from './field-equipment'
import { swimmerModel, swimStroke } from './swimmer-model'
import { articulatedArms } from './articulated-arms'
import { runningStride } from './running-stride'
import { chairLegs } from './chair-legs'
import { seatedThigh } from './chair-motion'
import { buildBicycle, pedalPose, wheelBase } from './bicycle'
import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'
import {
  buildPerson,
  OUTFITS,
} from '../post/components/factory-yard/vendor/yard/models/people'
import {
  BUS_LEN,
  buildBus,
  buildCar,
  buildCarLite,
} from '../post/components/factory-yard/vendor/yard/models/vehicles'

export const studentOutfits = OUTFITS.walker.length

export const teacherOutfits = OUTFITS.staff.length

// The campus simulation tracks centres; Yard's route parameter tracks the nose.
export const frontOffset = {
  shuttle: BUS_LEN / 2,
  van: 2.6,
  car: 2.1,
  cycle: 0.9,
}

export const halfAxleByKind = {
  shuttle: 3.7,
  van: 1.7,
  car: 1.35,
  cycle: wheelBase / 2,
}

export function actorDetailZoom(kind) {
  return kind in frontOffset ||
    ['ball', 'footballer', 'tennisPlayer', 'swimmer'].includes(kind)
    ? 1.5
    : 4.2
}

// The upper arm drops to the elbow and the forearm brings the handle up
// in front of the chest, keeping the canopy over the head.
function umbrellaArm(person, tone) {
  const sleeve = new Part()

  const elbow = [0.04, 0, -0.33],
    wrist = [0.2, 0, -0.13]

  beam(sleeve, [0, 0, 0], elbow, 0.1, tone)
  beam(sleeve, elbow, wrist, 0.1, tone)

  const bent = sleeve.build('umbrellaArm')

  const hand = new Part()
    .box(-0.045, -0.045, -0.04, 0.09, 0.09, 0.08, tone)
    .build('umbrellaHand')

  hand.position.copy(W(0.23, 0, -0.12))
  bent.add(hand)
  bent.position.copy(person.getObjectByName('armR').position)
  bent.visible = false
  person.add(bent)
}

export function buildCampusActor(kind, variant = 0, lite = false) {
  if (kind === 'swimmer') return swimmerModel(variant, lite)
  if (kind === 'football' || kind === 'tennisBall') return fieldBall(kind)
  if (kind === 'cycle') return buildBicycle(variant, lite)
  if (kind === 'ball')
    return new Part()
      .geo(new SphereGeometry(0.12, 8, 6), new Matrix4(), 'k')
      .build('basketball')
  if (['shuttle', 'van', 'car'].includes(kind)) {
    const van = kind === 'van'
    const tone = kind === 'car' && variant % 2 ? 'k' : 'n'

    const vehicle =
      kind === 'shuttle'
        ? buildBus(shuttleBody, variant ? 'LINE ' + variant : 'SHUTTLE')
        : lite
          ? buildCarLite(van, tone)
          : buildCar(van, tone)

    // The source models pivot at the bumper. The campus paths give the centreline position.
    vehicle.position.x = frontOffset[kind]

    const group = new Group()

    group.add(vehicle)

    return group
  }

  const look = ['runner', 'player', 'footballer', 'tennisPlayer'].includes(kind)
    ? 'racer'
    : kind === 'diningStaff' || kind === 'teacher'
      ? 'staff'
      : 'walker'

  const person = buildPerson(look, variant % OUTFITS[look].length, lite)

  if (kind === 'tennisPlayer') {
    const racket = tennisRacket()
    const arm = person.getObjectByName('armR')

    if (arm) {
      racket.position.y = -0.65
      arm.add(racket)
    } else {
      racket.position.set(0, 0.76, -0.21)
      person.add(racket)
    }
  }

  if (kind === 'diningStaff') {
    const apron = new Part()

    apron.extrude(
      [
        [0.134, -0.11, 1.32],
        [0.134, 0.11, 1.32],
        [0.134, 0.16, 1.03],
        [0.134, 0.19, 0.65],
        [0.134, -0.19, 0.65],
        [0.134, -0.16, 1.03],
      ],
      [0.012, 0, 0],
      'nb',
    )
    for (const side of [-1, 1])
      apron.seg('line', W(0.14, side * 0.105, 1.32), W(0, side * 0.08, 1.43))

    person.add(
      apron.build('apron'),
      new Part()
        .cylZ(-0.015, 0, 1.655, 0.145, 0.165, 10, 'nb')
        .build('kitchen-cap'),
    )
  }

  const parcel = person.getObjectByName('carry')

  if (parcel) {
    parcel.visible = false

    const outfit = OUTFITS[look][variant % OUTFITS[look].length]

    person.userData.chairLegs = {
      width: outfit.lower === 'skirt' ? 0.12 : 0.15,
      tone: outfit.lower !== 'skirt' && outfit.bottom === 'k' ? 'kb' : 'nb',
    }
    person.userData.sleeveTone = outfit.top === 'k' ? 'kb' : 'nb'
    umbrellaArm(person, person.userData.sleeveTone)
  }

  return person
}

export function limbPose(group) {
  if (group.name === 'swimmer') return swimStroke(group)
  if (group.name === 'bicycle') return pedalPose(group)

  const leftLeg = group.getObjectByName('legL'),
    rightLeg = group.getObjectByName('legR')

  if (!leftLeg) return () => {}

  const leftArm = group.getObjectByName('armL'),
    rightArm = group.getObjectByName('armR')

  const seated = group.getObjectByName('sitLegs'),
    umbrella = group.getObjectByName('umbrella')

  const bent = group.getObjectByName('umbrellaArm')

  const grip = bent.position
    .clone()
    .add(bent.getObjectByName('umbrellaHand').position)
    .sub(W(0.08, -0.22, 1.25))

  let bendLegs, runningLegs, workingHands

  return (
    phase,
    walking,
    sitting = false,
    wet = false,
    carryBall = false,
    drop = 0.39,
    task,
    motion,
  ) => {
    const bend = Number(sitting)

    if (bend > 0 && bend < 1) bendLegs ??= chairLegs(group)

    bendLegs?.(bend, drop)

    const swing = walking && !sitting ? Math.sin(phase) * 0.5 : 0

    const running = walking && !sitting && task === 'running'

    if (running) runningLegs ??= runningStride(group)

    runningLegs?.(running, phase)
    leftLeg.visible = rightLeg.visible = !sitting && !running
    leftLeg.rotation.z = swing
    rightLeg.rotation.z = -swing
    seated.visible = bend === 1
    if (seated.visible) {
      // The Yard mesh has its soles at 0.36 m and thigh undersides at 0.79 m.
      seated.scale.y = (seatedThigh - drop) / (seatedThigh - 0.36)
      seated.position.y = seatedThigh * (1 - seated.scale.y)
    }

    leftArm.rotation.z = carryBall ? 0.55 : sitting ? 0.35 * bend : -swing * 0.7
    rightArm.rotation.z = sitting ? 0.35 * bend : swing * 0.7
    umbrella.visible = Boolean(wet && !sitting)
    bent.visible = umbrella.visible
    rightArm.visible = !bent.visible
    if (task === 'footballKick') {
      const t = motion?.time ?? 0

      rightLeg.rotation.z = 0.95 * Math.sin((t + 0.11) * 7)
      leftLeg.rotation.z = -0.08
    }

    const tennis = ['forehand', 'backhand', 'tennisReady'].includes(task)

    if (tennis) {
      const swing =
        task === 'tennisReady' ? 0 : Math.sin((motion?.time ?? 0) * 6)

      const side = task === 'backhand' ? -1 : 1

      rightArm.rotation.z = 0.76 + 0.67 * swing
      rightArm.rotation.y = side * 1.45 * swing
      leftArm.rotation.z = 0.42 - 0.23 * swing
    }

    if (task && !tennis)
      workingHands ??= articulatedArms(group, leftArm, rightArm)

    workingHands?.(
      tennis ? undefined : task,
      motion?.time ?? (running ? phase : phase / 5),
      motion?.handHeight,
    )
    if (umbrella.visible) umbrella.position.copy(grip)
    else umbrella.position.set(0, 0, 0)
  }
}

// Fit the chassis to the contact plane below its axles, in both directions.
// A small lift on a convex crest keeps the uphill wheels out of the pavement.
const forward = new Vector3(),
  lateral = new Vector3(),
  normal = new Vector3(),
  basis = new Matrix4()

// This direction is shared by the drawn chassis and its stopping marker.
function wheelDirection(p, ground, axle) {
  const c = Math.cos(p.h),
    s = Math.sin(p.h)

  const rise =
    ground(p.x + c * axle, p.y + s * axle) -
    ground(p.x - c * axle, p.y - s * axle)

  return forward.set(c, rise / (2 * axle), s).normalize()
}

export function parkedFront(p, kind, reach, ground) {
  const heading = wheelDirection(p, ground, halfAxleByKind[kind])

  return [p.x + heading.x * reach, p.y + heading.z * reach]
}

export function placeRoadVehicle(group, p, ground, halfAxle, halfTrack) {
  const c = Math.cos(p.h),
    s = Math.sin(p.h)

  const z = (u, v) => ground(p.x + c * u - s * v, p.y + s * u + c * v)

  const roll = halfTrack
    ? (z(0, halfTrack) - z(0, -halfTrack)) / (2 * halfTrack)
    : 0

  wheelDirection(p, ground, halfAxle)
  lateral.set(-s, roll, c)
  normal.crossVectors(lateral, forward).normalize()
  lateral.crossVectors(forward, normal).normalize()
  group.quaternion.setFromRotationMatrix(
    basis.makeBasis(forward, normal, lateral),
  )

  let height = z(0, 0)

  for (const u of [-halfAxle, halfAxle])
    for (const v of [-halfTrack, halfTrack]) {
      const dx = u * forward.x + v * lateral.x,
        dy = u * forward.z + v * lateral.z

      height = Math.max(
        height,
        ground(p.x + dx, p.y + dy) - u * forward.y - v * lateral.y,
      )
    }

  group.position.set(p.x, height, p.y)
}
