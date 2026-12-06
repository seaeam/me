import type { SportsRegistration, DailyPlay } from './sports-types'
import type { CampusField } from '../../kernel/model-types'
import type { Coordinate } from '../../kernel/geo-types'
import type { CampusActor } from '../traffic/actor-types'
import { openTerrace } from '../../world/sports/stand-layout'
import { dailySample } from '../../kernel/daily-variation'
import { outdoorActor } from './outdoor-games'

function heading([x, y]: readonly number[], [xx, yy]: readonly number[]) {
  return Math.atan2(yy - y, xx - x)
}

const mix = (a: number, b: number, u: number) => a + (b - a) * u

export function footballPractice(
  field: CampusField,
  stadium: {
    point(x: number, y: number): number[]
    halfLength: number
    halfWidth: number
  },
  elevation: (x: number, y: number) => number,
  add: SportsRegistration,
) {
  const athletes: CampusActor[] = []

  const register = (kind: string, play: DailyPlay) =>
    outdoorActor(add, field, 'football', kind, play)

  const hold = 2.65,
    beat = 4.5

  const anchors = [
    [-0.35, -0.22],
    [-0.04, -0.51],
    [0.34, -0.2],
    [0.31, 0.4],
    [-0.27, 0.39],
  ]

  const combinations = [
    [0, 1, 2, 3, 4],
    [0, 3, 4, 1, 2],
    [0, 4, 3, 2, 1],
    [0, 2, 1, 4, 3],
  ]

  let date = NaN,
    phase = 0,
    mirror = 1

  let combinationsByMove = new Map<number, number[]>()

  function clock(time: number, day: number) {
    if (day !== date) {
      date = day
      combinationsByMove = new Map()
      phase =
        dailySample(day, field.name ?? field.id, 'kickoff', field.worldSeed) *
        beat *
        anchors.length
      mirror =
        dailySample(day, field.name ?? field.id, 'wing', field.worldSeed) < 0.5
          ? -1
          : 1
    }

    return time + phase
  }

  function passer(step: number) {
    const move = Math.floor(step / anchors.length)

    if (!combinationsByMove.has(move)) {
      const draw = dailySample(
        date,
        field.name ?? field.id,
        'combination-' + move,
        field.worldSeed,
      )

      combinationsByMove.set(
        move,
        combinations[Math.floor(draw * combinations.length)],
      )
    }

    return combinationsByMove.get(move)![step % anchors.length]
  }

  function position(n: number, t: number) {
    const [x, y] = anchors[n]
    const a = t * 0.58 + n * 1.8

    return stadium.point(
      x * stadium.halfLength + 3.2 * Math.sin(a),
      mirror * (y * stadium.halfWidth + 2.7 * Math.cos(0.7 * a)),
    )
  }

  function foot(n: number, t: number, receiver: number): Coordinate {
    const [x, y] = position(n, t)
    const h = heading([x, y], position(receiver, t))
    const reach = 0.49 + 0.09 * Math.sin(t * 8)

    return [
      x + Math.cos(h) * reach - Math.sin(h) * 0.1,
      y + Math.sin(h) * reach + Math.cos(h) * 0.1,
    ]
  }

  for (let n = 0; n < anchors.length; n++) {
    const player = register('footballer', (time, day) => {
      const t = clock(time, day),
        u = t % beat

      const step = Math.floor(t / beat)
      const owner = passer(step)
      const [x, y] = position(n, t)
      const next = position(n, t + 0.03)
      const kick = n === owner && Math.abs(u - hold) < 0.34

      return {
        x,
        y,
        h: heading([x, y], position(n === owner ? passer(step + 1) : owner, t)),
        activity: kick
          ? 'footballKick'
          : n === owner && u < hold
            ? 'footballControl'
            : 'footballSupport',
        gestureTime: u - hold,
        speed: Math.hypot(next[0] - x, next[1] - y) / 0.03,
      }
    })

    athletes.push(player)
  }

  for (const side of [-1, 1])
    register('footballer', (time, day) => {
      const t = clock(time, day)
      const a = t * 0.43 + side

      const [x, y] = stadium.point(
        side * 6 + 3 * Math.sin(a),
        mirror * (side * 4 + 4 * Math.cos(a)),
      )

      const target = position(passer(Math.floor(t / beat)), t)

      return {
        x,
        y,
        h: heading([x, y], target),
        activity: 'footballPress',
        speed: 0.43 * Math.hypot(3 * Math.cos(a), 4 * Math.sin(a)),
      }
    })

  const ball = register('ball', (time, day) => {
    const t = clock(time, day),
      u = t % beat

    const step = Math.floor(t / beat)

    const n = passer(step),
      receiver = passer(step + 1)

    if (u < hold) {
      const [x, y] = foot(n, t, receiver)

      return {
        x,
        y,
        h: 0,
        altitude: 0.11,
        speed: 1.5,
        carrier: athletes[n].id,
        activity: 'footballControl',
      }
    }

    const start = foot(n, t - u + hold, receiver),
      end = foot(receiver, t - u + beat, passer(step + 2))

    const f = (u - hold) / (beat - hold)
    const k = f * (1.22 - 0.22 * f)

    return {
      x: mix(start[0], end[0], k),
      y: mix(start[1], end[1], k),
      h: heading(start, end),
      altitude: 0.11,
      speed:
        (Math.hypot(end[0] - start[0], end[1] - start[1]) * (1.22 - 0.44 * f)) /
        (beat - hold),
      activity: 'footballPass',
    }
  })

  const seats = openTerrace(field)

  for (let n = 0; n < seats.length; n++) {
    register('spectator', (time, day) => {
      const seat = seats[n - (n % 2) + ((n + day) % 2)]
      const p = ball.pose(time, day * 24 + 10)

      return {
        ...seat,
        surfaceHeight: elevation(seat.x, seat.y) + seat.top - 0.45,
        h: heading([seat.x, seat.y], [p.x, p.y]),
        speed: 0,
        seated: true,
        activity: 'watchingFootball',
      }
    })
  }
}
