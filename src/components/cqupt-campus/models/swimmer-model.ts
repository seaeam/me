import type { Object3D } from 'three'
import { joint, type LimbUpdate } from './actor-rig'
import { Group, Matrix4, SphereGeometry } from 'three'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'

export function swimmerModel(variant: number, lite: boolean) {
  const group = new Group()
  const body = new Part()
  const sphere = new SphereGeometry(1, lite ? 6 : 10, lite ? 4 : 6)

  group.name = 'swimmer'

  function oval(
    x: number,
    side: number,
    height: number,
    length: number,
    width: number,
    depth: number,
    tone: string,
  ) {
    const matrix = new Matrix4().makeScale(length, depth, width)

    body.geo(sphere, matrix.setPosition(x, height, side), tone)
  }

  oval(0, 0, -0.05, 0.4, 0.21, 0.14, 'n')
  oval(-0.29, 0, -0.085, 0.24, 0.16, 0.13, 'k')
  oval(0.49, 0, 0.015, 0.14, 0.12, 0.16, 'n')
  oval(0.465, 0, 0.085, 0.13, 0.12, 0.105, variant % 2 ? 'n' : 'k')
  for (const side of [-1, 1]) {
    beam(
      body,
      [-0.34, side * 0.09, -0.09],
      [-0.97, side * 0.12, -0.15],
      0.13,
      'n',
    )

    const arm = new Part()

    beam(arm, [0, 0, 0], [0.3, side * 0.08, 0.12], 0.095, 'n')
    beam(arm, [0.3, side * 0.08, 0.12], [0.62, side * 0.035, 0.03], 0.08, 'n')

    const shoulder = arm.build(side < 0 ? 'stroke-left' : 'stroke-right')

    shoulder.position.set(0.22, -0.01, side * 0.18)
    shoulder.rotation.z = side < 0 ? 0 : Math.PI
    group.add(shoulder)
  }

  const ripple = new Part()

  for (const side of [-1, 1])
    for (const offset of [0, 0.52]) {
      ripple.seg(
        'detail',
        W(-0.2 - offset, side * 0.23, 0.025),
        W(-0.65 - offset, side * 0.39, 0.025),
      )
      ripple.seg(
        'detail',
        W(-0.65 - offset, side * 0.39, 0.025),
        W(-1.01 - offset, side * 0.58, 0.025),
      )
    }

  group.add(body.build('swim-body'), ripple.build('swimmer-wake'))
  sphere.dispose()

  return group
}

export function swimStroke(group: Object3D): LimbUpdate {
  const left = joint(group, 'stroke-left')
  const right = joint(group, 'stroke-right')

  const wake = joint(group, 'swimmer-wake')

  return (phase, moving, sitting, wet, carryBall, drop, task) => {
    wake.visible = Boolean(moving)
    wake.scale.z = 0.91 + 0.09 * Math.cos(phase)

    const sweep = task === 'breaststroke' ? 0.86 * (1 - Math.cos(phase)) : 0

    left.rotation.y = sweep
    right.rotation.y = -sweep
    left.rotation.z = task === 'breaststroke' ? 0.045 * Math.cos(phase) : phase
    right.rotation.z =
      task === 'breaststroke' ? left.rotation.z : phase + Math.PI
  }
}
