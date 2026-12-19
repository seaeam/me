import type { CampusBuilding } from '../../kernel/model-types'
import type { PlanAt, PlayPose } from './field-types'
import { basketballBay, halfCourtGame } from './court'
import { dailySample } from '../../kernel/daily-variation'
import { hourOfDay } from '../../sim/teaching-day'
import type { IndoorActor } from '../buildings/interior-layout-types'

interface PracticePlayer {
  squad: number
  sessionId: string
  kind: 'ball' | 'player'
  id: string
  name: string
  english: string
  play: PlayPose
}

// Positions come from the same room transform as the painted lines and goals.
export function basketballPractice(
  point: PlanAt,
  place: CampusBuilding,
  _heading: number,
  court: number,
) {
  const team: PracticePlayer[] = []

  const sessionId = place.id + '-basket-' + court

  // Alternate groups share the same court, but each has its own players,
  // possession IDs, formations and shooting record.
  for (const squad of [0, 1]) {
    const roster = sessionId + '-team-' + squad

    const field = {
      name: place.name,
      ...basketballBay(point),
      worldSeed: place.worldSeed,
      sessionId: place.worldSeed ? roster : null,
    }

    let number = 0

    halfCourtGame(field, (kind, _path, pose) => {
      const n = ++number
      const shirt = court * 6 + squad * 3 + n

      const actor = {
        kind,
        squad,
        sessionId,
        id: roster + '-' + n,
        name: kind === 'ball' ? '篮球' : '篮球队员 ' + shirt,
        english: kind === 'ball' ? 'Basketball' : 'Basketball player ' + shirt,
        play: pose,
      }

      team.push(actor)

      return { id: actor.id, pose }
    })
  }

  return team
}

// One stroke, one bounce on the receiving half, then the return stroke.
// Both ballistic arcs meet at tabletop height plus the ball's 20 mm radius.
export function tablePractice(
  point: PlanAt,
  place: CampusBuilding,
  heading: number,
) {
  return tableCentres.flatMap(([x, y], i) =>
    rally(
      (u, v) => point(x + u, y + v),
      place.id + '-table-' + i,
      heading,
      i,
      place.worldSeed,
    ),
  )
}

export const tableCentres = [-15, -5, 5, 15].flatMap((x) =>
  [-7, 0, 7].map((y) => [x, y]),
)

function rally(
  point: PlanAt,
  sessionId: string,
  heading: number,
  table: number,
  seed?: string,
) {
  const team: IndoorActor[] = []

  const stroke =
      table === 0 ? 0.7 : 0.62 + 0.17 * dailySample(0, sessionId, 'rally pace'),
    bounce = 0.8 * stroke

  // End on a paddle contact. An odd number of exchanges puts the ball
  // at the opposite end for the next serve, without resetting its position.
  function pointClock(time: number, civil: number) {
    const day = Math.floor(civil / 24)

    const hits =
      5 + 2 * Math.floor(4 * dailySample(day, sessionId, 'exchanges', seed))

    const pause = 1.45 + 1.25 * dailySample(day, sessionId, 'serve', seed)
    const length = hits * stroke + pause
    const round = Math.floor(time / length)
    const elapsed = time - round * length
    const rest = elapsed - hits * stroke

    return {
      t: Math.min(elapsed, hits * stroke) + (round % 2) * stroke,
      rest,
      pause,
      server: 1 - (round % 2),
    }
  }

  for (const [i, side] of [-1, 1].entries()) {
    const [x, y] = point(side * 2.445, -side * 0.21)

    team.push({
      kind: 'player',
      tableTennis: true,
      sessionId,
      id: sessionId + '-' + i,
      name: '乒乓球队员 ' + (table * 2 + i + 1),
      english: 'Table tennis player ' + (table * 2 + i + 1),
      play(time: number, civil: number) {
        const { t, rest, pause, server } = pointClock(time, civil)
        const waiting = rest >= 0

        const ready =
          waiting && i !== server
            ? 0.22 * Math.sin((Math.PI * rest) / pause) ** 2
            : 0

        return {
          detail: waiting
            ? i === server
              ? 'preparingServe'
              : 'receivingServe'
            : undefined,
          x,
          y,
          h: heading + (side === 1 ? Math.PI : 0),
          speed: 0,
          activity: 'rally',
          swing:
            0.78 +
            0.54 * Math.cos((Math.PI * t) / stroke + i * Math.PI) +
            ready,
        }
      },
    })
  }

  team.push({
    kind: 'ball',
    tableTennis: true,
    sessionId,
    id: sessionId + '-ball',
    name: '乒乓球',
    english: 'Table tennis ball',
    play(elapsed: number, civil: number) {
      const { t: time, rest, pause, server } = pointClock(elapsed, civil)

      if (rest >= 0) {
        const [x, y] = point(server ? 1.62 : -1.62, 0)
        const toss = 0.42
        const dt = Math.max(0, rest - (pause - toss))

        return {
          x,
          y,
          h: heading,
          altitude: 1.16 + 4.905 * dt * (toss - dt),
          speed: dt === 0 ? 0 : Math.abs(4.905 * (toss - 2 * dt)),
          activity: 'rally',
          detail: 'preparingServe',
        }
      }

      const t = time % stroke,
        side = Math.floor(time / stroke) % 2 ? -1 : 1

      const before = t < bounce

      const dt = before ? t : t - bounce,
        duration = before ? bounce : stroke - bounce

      const start = before ? 1.16 : 0.78,
        end = before ? 0.78 : 1.16

      const altitude =
        start + ((end - start) * dt) / duration + 4.905 * dt * (duration - dt)

      const [x, y] = point(side * 1.62 * ((2 * t) / stroke - 1), 0)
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

// Independent bookings are staggered so a change of period does not empty
// the whole hall at once. The ball and all players use the same booking.
export function booked(
  session: string,
  civil: number,
  seed?: string,
  squad?: number,
) {
  const hour = hourOfDay(civil)
  const date = Math.floor(civil / 24)
  const offset = dailySample(date, session, 'arrival', seed)
  const slot = Math.floor((hour + offset) / 1.4)
  const middle = 1.4 * (slot + 0.5) - offset
  const busy = middle >= 16 || (middle >= 9 && middle < 12)

  if (squad != null) {
    if ((slot + date) % 2 !== squad) return false
    // Clear the court between groups, including their ball and scoreboard.
    if (Math.abs(hour - middle) > 0.65) return false
  }

  return (
    dailySample(date, session, 'session ' + slot, seed) < (busy ? 0.7 : 0.38)
  )
}

export function exercises(
  point: PlanAt,
  place: CampusBuilding,
  heading: number,
  weights: boolean,
  bars: () => IndoorActor['barbell'],
): IndoorActor[] {
  const spots = weights
    ? [-5, 0, 5].map((x) => [x, 0.73])
    : [-4, 0, 4].flatMap((x) => [-2, 2].map((y) => [x, y]))

  return spots.map(([u, v], i) => {
    const [x, y] = point(u, v)
    const id = place.id + (weights ? '-bench-' : '-mat-') + i

    return {
      id,
      sessionId: id,
      kind: 'player',
      name: (weights ? '力量训练者 ' : '热身学生 ') + (i + 1),
      english: (weights ? 'Lifter ' : 'Stretching student ') + (i + 1),
      barbell: weights ? bars() : undefined,
      play(time, civil) {
        const tempo =
          2.4 +
          dailySample(Math.floor(civil / 24), id, 'tempo', place.worldSeed)

        const reps =
          3 +
          Math.floor(
            3 *
              dailySample(
                Math.floor(civil / 24),
                id,
                'set size',
                place.worldSeed,
              ),
          )

        const phase = (time / tempo) % (reps + 2)
        const lift = phase < reps ? (1 - Math.cos(phase * 2 * Math.PI)) / 2 : 0

        return {
          x,
          y,
          h: heading + Math.PI / 2,
          activity: 'training',
          z: weights ? 0.66 : 0.035,
          tilt: weights ? Math.PI / 2 : 0,
          detail:
            phase >= reps
              ? weights
                ? 'restingBetweenSets'
                : 'recoveringStretch'
              : weights
                ? 'benchPress'
                : 'matStretch',
          gestureTime:
            phase >= reps
              ? (Math.PI * (phase - reps)) / 2
              : (phase * 2 * Math.PI) / 1.7,
          handHeight: 0.48 - 0.23 * lift,
          speed: 0,
        }
      },
    }
  })
}
