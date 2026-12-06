import type { Object3D } from 'three'
import { joint } from './actor-rig'
import { Matrix4, TorusGeometry } from 'three'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import {
  addUpperBody,
  HIP_H,
  OUTFITS,
} from '@/pages/post/components/factory-yard/vendor/yard/models/people'
import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'

export const wheelBase = 1.14

const wheelRadius = 0.36
const wheelTurnsPerCrankTurn = 2
const crankX = 0.04
const crankHeight = 0.36
const crankLength = 0.16
const legLength = 0.38
const hipX = -0.17
const hipHeight = 0.92

const pedalSides: [string, number][] = [
  ['L', 1],
  ['R', -1],
]

function frame(lite: boolean) {
  const p = new Part()
  const rear: [number, number, number] = [-wheelBase / 2, 0, wheelRadius]
  const front: [number, number, number] = [wheelBase / 2, 0, wheelRadius]
  const seat: [number, number, number] = [hipX, 0, 0.82]
  const crank: [number, number, number] = [crankX, 0, crankHeight]
  const head: [number, number, number] = [0.43, 0, 0.86]

  for (const [a, b] of [
    [rear, seat],
    [rear, crank],
    [seat, crank],
    [crank, head],
    [seat, head],
    [head, front],
    [head, [0.43, 0, 0.97]],
  ])
    beam(p, a, b, 0.032, 'kb')

  p.box(-0.33, -0.1, 0.79, 0.32, 0.2, 0.07, 'k')
  p.box(0.4, -0.24, 0.94, 0.06, 0.48, 0.06, 'k')
  p.box(0.45, -0.046, 0.94, 0.08, 0.092, 0.064, 'l')
  p.box(-0.35, -0.035, 0.79, 0.05, 0.07, 0.055, 'l')

  // The tyre is circular. Keep its outline planted and turn the spokes inside.
  const tube = 0.03
  const tyre = new TorusGeometry(wheelRadius - tube, tube, 4, lite ? 10 : 16)

  for (const centre of [rear, front])
    p.geo(tyre, new Matrix4().setPosition(W(...centre)), 'kb')

  const bike = p.build('bicycle')
  const spokes = new Part()
  const diameters = lite ? 2 : 4

  for (let i = 0; i < diameters; i++) {
    const angle = (Math.PI * i) / diameters
    const x = (wheelRadius - tube) * Math.cos(angle)
    const z = (wheelRadius - tube) * Math.sin(angle)

    spokes.seg('line', W(-x, 0, -z), W(x, 0, z))
  }

  for (const [name, centre] of [
    ['rearWheel', rear],
    ['frontWheel', front],
  ] as const) {
    const wheel = spokes.build(name)

    wheel.position.copy(W(...centre))
    bike.add(wheel)
  }

  return bike
}

function seatedRider(outfit: (typeof OUTFITS.walker)[number]) {
  const torso = new Part()
  const shoulder = addUpperBody(torso, { ...outfit, lower: 'trousers' })
  const body = torso.build('riderTorso')
  const lean = 0.42

  body.rotation.z = -lean
  body.position.set(
    hipX - HIP_H * Math.sin(lean),
    hipHeight - HIP_H * Math.cos(lean),
    0,
  )

  const arms = new Part()
  const sleeve = outfit.top === 'k' ? 'kb' : 'nb'

  for (const [, sign] of pedalSides) {
    const shoulderJoint = body.localToWorld(W(0, sign * shoulder, 1.37))
    const side = sign * 0.21
    const elbow = [0.14, side, 1.11]
    const grip = [0.43, side, 0.99]

    beam(
      arms,
      [shoulderJoint.x, shoulderJoint.z, shoulderJoint.y],
      elbow,
      0.11,
      sleeve,
    )
    beam(arms, elbow, grip, 0.09, sleeve)
    arms.box(0.39, side - 0.045, 0.955, 0.09, 0.09, 0.08, 'nb')
  }

  return [body, arms.build('riderArms')]
}

export function buildBicycle(variant: number, lite: boolean) {
  const bike = frame(lite)
  const outfit = OUTFITS.walker[variant % OUTFITS.walker.length]
  const trousers = outfit.bottom === 'k' ? 'kb' : 'nb'
  const crank = new Part()

  bike.add(...seatedRider(outfit))

  for (const [side, sign] of pedalSides) {
    const lateral = sign * 0.145
    const extent = sign * crankLength

    beam(crank, [0, sign * 0.085, 0], [extent, sign * 0.085, 0], 0.028, 'kb')
    beam(crank, [extent, sign * 0.085, 0], [extent, lateral, 0], 0.025, 'kb')

    const pedal = new Part()
      .box(-0.055, -0.055, -0.014, 0.11, 0.11, 0.028, 'kb')
      .build('pedal' + side)

    const shoe = new Part()
      .box(-0.055, -0.055, -0.055, 0.2, 0.11, 0.085, 'kb')
      .build('shoe' + side)

    shoe.position.set(-0.075, 0.014 + 0.055, 0)
    pedal.add(shoe)

    const thigh = new Part()
      .box(-0.065, -0.065, -legLength, 0.13, 0.13, legLength, trousers)
      .build('thigh' + side)

    const shin = new Part()
      .box(-0.05, -0.055, -legLength, 0.1, 0.11, legLength, trousers)
      .build('shin' + side)

    thigh.position.set(hipX, hipHeight, lateral)
    bike.add(pedal, thigh, shin)
  }

  const axle = crank.build('crank')

  axle.position.set(crankX, crankHeight, 0)
  bike.add(axle)
  pedalPose(bike)(0)

  return bike
}

export function crankAdvance(metres: number) {
  return metres / (wheelRadius * wheelTurnsPerCrankTurn)
}

export function pedalPose(bike: Object3D) {
  const crank = joint(bike, 'crank')
  const frontWheel = joint(bike, 'frontWheel')
  const rearWheel = joint(bike, 'rearWheel')

  const legs = pedalSides.map(([side, sign]) => ({
    sign,
    pedal: joint(bike, 'pedal' + side),
    shoe: joint(bike, 'shoe' + side),
    thigh: joint(bike, 'thigh' + side),
    shin: joint(bike, 'shin' + side),
  }))

  return (phase: number) => {
    crank.rotation.z = -phase
    frontWheel.rotation.z = rearWheel.rotation.z =
      -phase * wheelTurnsPerCrankTurn

    for (const { sign, pedal, shoe, thigh, shin } of legs) {
      const x = crankX + sign * crankLength * Math.cos(phase)
      const y = crankHeight - sign * crankLength * Math.sin(phase)

      pedal.position.set(x, y, thigh.position.z)

      const dx = x + shoe.position.x - hipX
      const dy = y + shoe.position.y - hipHeight
      const reach = Math.hypot(dx, dy)

      // The forward intersection of the two fixed-length limb circles.
      const bend = Math.sqrt(legLength ** 2 - (reach / 2) ** 2) / reach
      const kneeX = dx / 2 - dy * bend
      const kneeY = dy / 2 + dx * bend

      thigh.rotation.z = Math.atan2(kneeX, -kneeY)
      shin.position.set(hipX + kneeX, hipHeight + kneeY, thigh.position.z)
      shin.rotation.z = Math.atan2(dx - kneeX, kneeY - dy)
    }
  }
}
