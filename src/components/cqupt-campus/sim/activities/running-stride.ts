import type { Object3D } from 'three'
import { joint } from '../../models/actor-rig'
import { Group } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { HIP_H } from '@/pages/post/components/factory-yard/vendor/yard/models/people'

const segment = 0.435
const sole = 0.06
const prototypes = new Map<string, Group>()

function trackLeg(tone: string) {
  if (!prototypes.has(tone)) {
    const thigh = new Part()
      .box(-0.065, -0.065, -segment, 0.13, 0.13, segment, tone)
      .build('thigh')

    const shin = new Part()
      .box(-0.054, -0.054, -segment, 0.108, 0.108, segment, tone)
      .build('shin')

    const shoe = new Part()
      .box(-0.075, -0.062, -sole, 0.22, 0.124, 0.08, tone)
      .build('track-shoe')

    shoe.position.y = shin.position.y = -segment
    shin.add(shoe)
    thigh.add(shin)
    prototypes.set(tone, thigh)
  }

  return prototypes.get(tone)!.clone()
}

export function runningStride(person: Object3D) {
  const legs = new Group()

  const joints = [0.1, -0.1].map((side) => {
    const thigh = trackLeg(person.userData.chairLegs.tone)
    const shin = joint(thigh, 'shin')

    thigh.position.set(0, HIP_H, side)
    legs.add(thigh)

    return { thigh, shin, shoe: joint(shin, 'track-shoe') }
  })

  person.add(legs)

  return (running: boolean, phase: number) => {
    legs.visible = running
    if (!running) return

    for (const [i, { thigh, shin, shoe }] of joints.entries()) {
      const step = (phase / (2 * Math.PI) + i / 2) % 1
      const swing = Math.max(0, (step - 0.42) / 0.58)

      // During contact the foot travels backwards at the speed of the track.
      // Recover the heel above the surface, then extend the knee for landing.
      const forward =
        step < 0.42
          ? 0.29 - (0.58 * step) / 0.42
          : -0.29 * Math.cos(Math.PI * swing)

      const down = HIP_H - sole - 0.28 * Math.sin(Math.PI * swing) ** 2
      const half = Math.acos(Math.hypot(forward, down) / (2 * segment))

      thigh.rotation.z = Math.atan2(forward, down) + half
      shin.rotation.z = -2 * half
      shoe.rotation.z = -thigh.rotation.z - shin.rotation.z
    }
  }
}
