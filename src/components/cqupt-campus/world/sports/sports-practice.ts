import type { CampusBuilding } from '../../kernel/model-types'
import type { PlanAt, PlayPose } from './field-types'
import { basketballBay, halfCourtGame } from './court'

interface PracticePlayer {
  kind: 'ball' | 'player'
  id: string
  name: string
  english: string
  play: PlayPose
}

// Positions come from the same room transform as the painted lines and goals.
export function basketballPractice(
  point: PlanAt,
  place: Pick<CampusBuilding, 'id' | 'name'>,
) {
  const team: PracticePlayer[] = []

  const field = { name: place.name, ...basketballBay(point) }

  halfCourtGame(field, (kind, path, pose) => {
    const n = team.length + 1

    const actor = {
      kind,
      id: place.id + '-basket-' + n,
      name: kind === 'ball' ? '篮球' : '篮球队员 ' + n,
      english: kind === 'ball' ? 'Basketball' : 'Basketball player ' + n,
      play: pose,
    }

    team.push(actor)

    return { id: actor.id, pose }
  })

  return team
}

// One stroke, one bounce on the receiving half, then the return stroke.
// Both ballistic arcs meet at tabletop height plus the ball's 20 mm radius.
export function tablePractice(
  point: PlanAt,
  place: Pick<CampusBuilding, 'id' | 'name'>,
  heading: number,
) {
  const team = []

  const stroke = 0.7,
    bounce = 0.56

  for (const [i, side] of [-1, 1].entries()) {
    const [x, y] = point(-5 + side * 2.445, -side * 0.21)

    team.push({
      kind: 'player',
      tableTennis: true,
      id: place.id + '-table-' + i,
      name: '乒乓球队员 ' + (i + 1),
      english: 'Table tennis player ' + (i + 1),
      play(time: number) {
        return {
          x,
          y,
          h: heading + (side === 1 ? Math.PI : 0),
          speed: 0,
          activity: 'rally',
          swing:
            0.78 + 0.54 * Math.cos((Math.PI * time) / stroke + i * Math.PI),
        }
      },
    })
  }

  team.push({
    kind: 'ball',
    tableTennis: true,
    id: place.id + '-table-ball',
    name: '乒乓球',
    english: 'Table tennis ball',
    play(time: number) {
      const t = time % stroke,
        side = Math.floor(time / stroke) % 2 ? -1 : 1

      const before = t < bounce

      const dt = before ? t : t - bounce,
        duration = before ? bounce : stroke - bounce

      const start = before ? 1.16 : 0.78,
        end = before ? 0.78 : 1.16

      const altitude =
        start + ((end - start) * dt) / duration + 4.905 * dt * (duration - dt)

      const [x, y] = point(-5 + side * 1.62 * ((2 * t) / stroke - 1), 0)
      const vertical = (end - start) / duration + 4.905 * (duration - 2 * dt)

      return {
        x,
        y,
        h: heading,
        altitude,
        speed: Math.hypot(3.24 / stroke, vertical),
        activity: 'rally',
      }
    },
  })

  return team
}
