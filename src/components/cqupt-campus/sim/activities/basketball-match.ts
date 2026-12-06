import type { CampusActor } from '../traffic/actor-types'
import type { Coordinate } from '../../kernel/geo-types'
import type { Road } from '../traffic/traffic-types'
import type { BasketballField, PlayPose } from '../../world/sports/field-types'
import { halfCourtGame } from '../../world/sports/court'

type MatchField = BasketballField & { center: Coordinate }
type MatchAdd = (
  kind: string,
  path: Road | null,
  sample: CampusActor['pose'],
  side?: number,
) => Pick<CampusActor, 'pose' | 'id'>

export function halfCourtMatch(field: MatchField, add: MatchAdd) {
  const offense: CampusActor['pose'][] = []
  let ball: PlayPose | undefined

  halfCourtGame({ ...field, scrimmage: true }, (kind, _path, pose) => {
    if (kind === 'ball') ball = pose
    else offense.push(pose)

    return { id: String(offense.length), pose }
  })

  const [cx, cy] = field.center

  if (!field.hoop || !ball)
    throw new Error('A match requires a hoop and a ball')

  const ballAt = ball
  const angle = Math.atan2(field.hoop[1] - cy, field.hoop[0] - cx)
  const teams: string[][] = [[], []]

  function nextAttack(time: number) {
    return Math.floor((time + 1.35) / 12) % 2
  }

  // During the shot the two players pass on opposite sides of their midpoint.
  // The new offense is at the rebounder's hand as the ball leaves the floor.
  function playerAt(side: number, n: number, time: number, civil?: number) {
    const p = offense[n](time, civil)
    const t = time % 12
    const first = Math.floor(time / 12) % 2
    const start = side === first ? Math.PI : 0
    const u = Math.max(0, Math.min(1, (t - 8.9) / 1.75))
    const turn = start + Math.PI * u * u * (3 - 2 * u)

    const dx = 0.69 * (1 + Math.cos(turn)),
      dy = 0.69 * Math.sin(turn)

    const x = p.x + dx * Math.cos(angle) - dy * Math.sin(angle)
    const y = p.y + dx * Math.sin(angle) + dy * Math.cos(angle)

    if (side === nextAttack(time)) return { ...p, x, y }

    const contest = n === 2 && t >= 7.8 && t < 8.95

    return {
      ...p,
      x,
      y,
      activity: 'guarding',
      detail: contest ? 'contestingShot' : 'markingOpponent',
      gestureTime: contest ? t - 7.8 : t,
      handHeight: undefined,
      h: Math.atan2(p.y - y, p.x - x),
    }
  }

  for (let side = 0; side < 2; side++)
    for (let n = 0; n < 3; n++) {
      const actor = add(
        'player',
        null,
        (time, civil) => {
          const p = playerAt(side, n, time, civil)
          const q = playerAt(side, n, time + 0.02, civil)

          return { ...p, speed: Math.hypot(q.x - p.x, q.y - p.y) / 0.02 }
        },
        side,
      )

      teams[side].push(actor.id)
    }

  add('ball', null, (time, civil) => {
    const p = ballAt(time, civil)

    if (!p.carrier) return p

    return { ...p, carrier: teams[nextAttack(time)][Number(p.carrier) - 1] }
  })
}
