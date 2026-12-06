import {
  Mesh,
  type Material,
  type MeshBasicMaterial,
  type Object3D,
} from 'three'
import { joint } from './actor-rig'
import { Group } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { hazardFlash } from '@/pages/post/components/factory-yard/vendor/yard/models/vehicles'
import { FILL as yardFills } from '@/pages/post/components/factory-yard/vendor/yard/theme'
import { frontOffset } from './actor-model'
import { inReverse } from '../sim/traffic/motor-traffic'

type MotorKind = 'car' | 'van' | 'shuttle'
type LampPose = {
  speed?: number
  activity?: string | null
  acceleration?: number
}

function lens(
  name: string,
  ends: number[],
  centers: number[],
  z: number,
  width: number,
  height: number,
  material: Material,
) {
  const p = new Part()

  for (const x of ends)
    for (const y of centers)
      p.box(x - 0.05, y - width / 2, z, 0.06, width, height, 'g', {
        lines: false,
      })

  const [mesh] = p.build(name).children

  if (!(mesh instanceof Mesh)) throw new Error('Vehicle lamp mesh is missing')

  mesh.name = name
  mesh.material = material

  return mesh
}

function lampAssembly(kind: MotorKind, tail: Material, active: Material) {
  const lamps = new Group()
  const rear = -frontOffset[kind]
  const bus = kind === 'shuttle'
  const side = bus ? 0.92 : 0.74
  // The saloon's upper stop light sits against the rear window, above the boot.
  const cabinBack = kind === 'car' ? rear + 1 : rear
  const upperHeight = { car: 1.38, van: 2.18, shuttle: 2.94 }[kind]

  lamps.add(
    lens(
      'rear-lights',
      [rear],
      [-side, side],
      bus ? 0.84 : 0.65,
      0.3,
      0.19,
      tail,
    ),
    lens('high-stop-light', [cabinBack], [0], upperHeight, 0.48, 0.09, active),
  )
  if (kind === 'van')
    lamps.add(
      lens(
        'hazard-lights',
        [rear, -rear + 0.045],
        [-0.92, 0.92],
        0.9,
        0.22,
        0.15,
        active,
      ),
    )
  if (kind === 'car')
    lamps.add(
      lens('reverse-lights', [rear], [-0.46, 0.46], 0.65, 0.18, 0.15, active),
    )

  return lamps
}

export function vehicleLights(boundary: {
  material(value: MeshBasicMaterial): MeshBasicMaterial
}) {
  const designs = new Map<MotorKind, Group>()

  const fills = yardFills as Record<
    'glass' | 'lamp' | 'livef',
    MeshBasicMaterial
  >

  const tail = boundary.material(fills.glass.clone())
  const active = boundary.material(fills.livef)

  return {
    shade(dusk: number) {
      tail.color.copy(fills.glass.color).lerp(fills.lamp.color, 0.32 * dusk)
    },
    attach(group: Object3D, kind: MotorKind) {
      if (!designs.has(kind))
        designs.set(kind, lampAssembly(kind, tail, active))

      const lamps = designs.get(kind)!.clone()
      const back = joint(lamps, 'rear-lights') as Mesh
      const upper = joint(lamps, 'high-stop-light')
      const hazard = lamps.getObjectByName('hazard-lights')
      const reverse = lamps.getObjectByName('reverse-lights')

      group.add(lamps)

      return (pose: LampPose, time: number) => {
        const held =
          pose.speed === 0 &&
          ['queued', 'yielding', 'reverseWait', 'boarding'].includes(
            pose.activity ?? '',
          )

        const braking = held || (pose.acceleration ?? 0) < -0.4

        back.material = braking ? active : tail
        upper.visible = braking
        if (reverse) reverse.visible = inReverse(pose.activity)
        if (hazard)
          hazard.visible =
            pose.speed === 0 &&
            (pose.activity === 'delivering' || pose.activity === 'loading') &&
            hazardFlash(time)
      }
    },
  }
}
