import { Group, Matrix4, SphereGeometry } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { beam } from '../post/components/factory-yard/vendor/yard/models/works'

export function swimmerModel(variant, lite) {
  const group = new Group()
  const body = new Part()
  const sphere = new SphereGeometry(1, lite ? 6 : 10, lite ? 4 : 6)

  group.name = 'swimmer'

  function oval(x, side, height, length, width, depth, tone) {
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

  group.add(body.build('swim-body'))
  sphere.dispose()

  return group
}

export function crawlStroke(group) {
  const left = group.getObjectByName('stroke-left')
  const right = group.getObjectByName('stroke-right')

  return (phase) => {
    left.rotation.z = phase
    right.rotation.z = phase + Math.PI
  }
}
