import type { Object3D } from 'three'
import { Group } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { HIP_H } from '@/pages/post/components/factory-yard/vendor/yard/models/people'

const prototypes = new Map<string, Group>()

export function chairLegs(person: Object3D) {
  const { tone, width } = person.userData.chairLegs
  const key = tone + width

  if (!prototypes.has(key)) {
    const thigh = new Part()
    const shin = new Part()

    for (const y of [-0.1, 0.1]) {
      thigh.box(-width / 2, y - width / 2, -0.47, width, width, 0.47, tone)
      shin.box(-width / 2, y - width / 2, -0.42, width, width, 0.42, tone)
      shin.box(-0.07, y - 0.065, -0.47, 0.22, 0.13, 0.08, tone)
    }

    const group = new Group()

    group.add(thigh.build('thighs'), shin.build('shins'))
    prototypes.set(key, group)
  }

  const group = prototypes.get(key)!.clone()
  const [thigh, shin] = group.children

  person.add(group)
  thigh.position.y = HIP_H

  return (bend: number, drop: number) => {
    group.visible = bend > 0 && bend < 1
    if (!group.visible) return

    // Keep the shins upright and the soles on the floor as the hips lower.
    const angle = Math.acos(1 - bend)
    const length = 0.39 + 0.08 * bend

    thigh.rotation.z = angle
    thigh.scale.y = length / 0.47
    shin.position.set(
      length * Math.sin(angle),
      HIP_H - length * Math.cos(angle),
      0,
    )
    shin.scale.y = (shin.position.y - drop * bend) / 0.47
  }
}
