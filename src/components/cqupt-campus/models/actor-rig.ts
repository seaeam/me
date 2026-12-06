import type { Object3D } from 'three'

/** A named joint installed by the constructor of this rig. */
export function joint(group: Object3D, name: string): Object3D {
  const node = group.getObjectByName(name)

  if (!node) throw new Error('Missing actor joint: ' + name)

  return node
}

export type LimbUpdate = (
  phase: number,
  walking?: boolean,
  sitting?: boolean | number,
  wet?: boolean,
  carryBall?: boolean,
  drop?: number,
  task?: string | null,
  motion?: { time?: number; handHeight?: number },
) => void
