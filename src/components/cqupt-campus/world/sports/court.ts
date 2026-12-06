import type { Coordinate } from '../../kernel/geo-types'
import type { PlanAt, BasketballField, RegisterPlayer } from './field-types'
import { dailySample } from '../../kernel/daily-variation'

// Court and player positions share the long/short axes of the mapped field.
export function courtAxes(frame: Coordinate[]) {
  const [a, b, c, d] = frame
  const ab = Math.hypot(b[0] - a[0], b[1] - a[1])
  const bc = Math.hypot(c[0] - b[0], c[1] - b[1])
  const end = ab > bc ? b : d
  const side = ab > bc ? d : b

  return {
    ab,
    bc,
    columns: Math.max(1, Math.round(Math.max(ab, bc) / 30)),
    rows: Math.max(1, Math.round(Math.min(ab, bc) / 18)),
    point(u: number, v: number): Coordinate {
      return [
        a[0] + u * (end[0] - a[0]) + v * (side[0] - a[0]),
        a[1] + u * (end[1] - a[1]) + v * (side[1] - a[1]),
      ]
    },
  }
}

export function basketballBay(point: PlanAt) {
  return {
    frame: [point(-7.5, -14), point(7.5, -14), point(7.5, 14), point(-7.5, 14)],
    hoop: point(0, -12.425),
  }
}

export function mappedBasketballCourts(
  frame: Coordinate[],
  centers: Coordinate[],
) {
  const axes = courtAxes(frame)

  const a = axes.point(0, 0),
    b = axes.point(1, 0)

  // The template's y axis runs between the hoops, along the court block.
  const angle = Math.atan2(a[0] - b[0], b[1] - a[1])

  const c = Math.cos(angle),
    s = Math.sin(angle)

  return centers.map((center) => ({
    center,
    angle,
    ...basketballBay((x, y) => [
      center[0] + x * c - y * s,
      center[1] + x * s + y * c,
    ]),
  }))
}

interface Score {
  score: number
  teamScores?: number[]
}

const formations = {
  giveAndGo: [
    [0.28, 0.36],
    [0.4, 0.55],
    [0.4, 0.79],
  ],
  perimeter: [
    [0.32, 0.23],
    [0.51, 0.55],
    [0.48, 0.83],
  ],
  baselineDrive: [
    [0.27, 0.27],
    [0.39, 0.59],
    [0.22, 0.87],
  ],
}

export function halfCourtGame(field: BasketballField, add: RegisterPlayer) {
  const court = courtAxes(field.frame)

  const point = (u: number, v: number) =>
    court.point(u / court.columns, v / court.rows)

  const hoop = field.hoop ?? point(0.1, 0.5)

  const edge = point(0, 1),
    origin = point(0, 0)

  const span = Math.hypot(edge[0] - origin[0], edge[1] - origin[1])
  const lateral = edge.map((v, i) => (v - origin[i]) / span)
  const offset = (p: number[], d: number) => p.map((v, i) => v + d * lateral[i])
  const pickup = offset(hoop, 0.72)
  const players: ReturnType<RegisterPlayer>[] = []
  const cycle = 12
  const venue = field.name || null
  const identity = field.sessionId ?? venue ?? 'basketball'
  const choices = ['giveAndGo', 'perimeter', 'baselineDrive'] as const
  let date = -Infinity
  let round: number | undefined

  let bouncePass = 0,
    dribbleCount = 0,
    drift = 0

  let style: keyof typeof formations = 'giveAndGo'
  let totals: Score[] = []

  function formation(n: number) {
    if (!field.sessionId) return 'giveAndGo'

    const draw = dailySample(date, identity, 'formation-' + n, field.worldSeed)

    return choices[Math.floor(draw * choices.length)]
  }

  function made(n: number, tactic = style) {
    return (
      dailySample(date, identity, 'shot-' + n, field.worldSeed) >
      (tactic === 'perimeter' ? 0.48 : 0.36)
    )
  }

  function score(through: number) {
    while (totals.length <= through) {
      const n = totals.length - 1

      const tactic = formation(n)

      const points = made(n, tactic) ? (tactic === 'perimeter' ? 3 : 2) : 0
      const stats: Score = { score: totals[n].score + points }

      const previousTeams = totals[n].teamScores

      if (previousTeams) {
        stats.teamScores = [...previousTeams]
        stats.teamScores[n % 2] += points
      }

      totals.push(stats)
    }

    return totals[through]
  }

  function setFormation(time: number, civil = 0) {
    const day = Math.floor(civil / 24)
    const play = Math.floor(time / cycle)

    if (date !== day) {
      date = day
      totals = [
        field.scrimmage ? { score: 0, teamScores: [0, 0] } : { score: 0 },
      ]
      round = undefined
    }
    if (round === play) return

    round = play
    style = formation(play)
    bouncePass = Math.floor(
      dailySample(day, identity, 'pass-' + play, field.worldSeed) * 3,
    )
    dribbleCount =
      play === 0
        ? 0
        : Math.floor(
            dailySample(day, identity, 'dribbles-' + play, field.worldSeed) * 3,
          ) - 1
    drift =
      (dailySample(day, identity, 'cut-' + play, field.worldSeed) - 0.5) * 0.08
  }

  function position(n: number, t: number) {
    const angle = (t / cycle) * Math.PI * 2 + n * 2

    const spot = formations[style][n]
    const start = formations.giveAndGo[n]
    // Meet at the same outlet positions at the beginning and end of a play.
    const u = Math.max(0, Math.min(1, t / 2, (cycle - t) / 2))
    const shape = u * u * (3 - 2 * u)
    const cutAcross = drift * Math.sin((Math.PI * t) / cycle) ** 2

    const normal = point(
      start[0] + (spot[0] - start[0]) * shape + 0.09 * Math.sin(angle),
      start[1] +
        (spot[1] - start[1]) * shape +
        0.08 * Math.cos(angle) +
        cutAcross,
    )

    if (n === 2 && style !== 'perimeter') {
      const lane =
        style === 'baselineDrive'
          ? point(0.105, 0.7 + cutAcross)
          : point(0.205, 0.7 + cutAcross)

      const progress = Math.max(
        0,
        Math.min(1, (t - 5.4) / 2.9, (11.5 - t) / 3.2),
      )

      const cut = progress * progress * (3 - 2 * progress)

      return normal.map((v, i) => v + cut * (lane[i] - v))
    }

    if (n !== 0 || (t >= 3 && t < 7)) return normal

    const k =
      t < 3
        ? (3 - t) / 4.35
        : Math.min((t - 7) / 3.65, (cycle + 3 - t) / 4.35, 1)

    const eased = k * k * (3 - 2 * k)

    return normal.map((v, i) => v + eased * (pickup[i] - v))
  }

  function facing(n: number, t: number, [x, y]: number[]) {
    const target = n < 2 ? position(n + 1, t) : hoop

    return Math.atan2(target[1] - y, target[0] - x)
  }

  function hand(n: number, t: number) {
    const p = position(n, t)
    const h = facing(n, t, p)

    // In front of the right shoulder, in the same body frame as the player.
    return [
      p[0] + 0.32 * Math.cos(h) + 0.21 * Math.sin(h),
      p[1] + 0.32 * Math.sin(h) - 0.21 * Math.cos(h),
    ]
  }

  function dribbleHeight(n: number, t: number) {
    const [start, end, bounces] =
      t >= 10.65
        ? [10.65, 12, 2]
        : [
            [0, 3, 4],
            [3.6, 6, 3],
            [6.6, 8.3, 2],
          ][n]

    const u = (t - start) / (end - start)
    const k = (u * (bounces + dribbleCount) + 0.5) % 1
    const lift = n === 2 ? Math.max(0, (u - 0.75) * 4) * 0.58 : 0

    return 0.12 + 4 * k * (1 - k) * (1 + lift)
  }

  function ballGesture(n: number, t: number, hasBall: boolean) {
    if (hasBall) {
      const gather = n === 2 && t >= 7.9
      const height = dribbleHeight(n, t) + (gather ? -0.06 : 0.1)

      return {
        detail: gather ? 'gatheringShot' : 'controllingDribble',
        handHeight: Math.max(0.84, height),
      }
    }

    const send = [3, 6, 8.3][n]
    const catchAt = [10.65, 3.6, 6.6][n]

    if (t >= send && t < send + 0.55)
      return {
        detail: n === 2 ? 'shotFollowThrough' : 'passingToTeammate',
        gestureTime: t - send,
      }
    if (t >= catchAt - 0.6 && t < catchAt)
      return { detail: 'readyToCatch', gestureTime: catchAt - t }
  }

  for (let n = 0; n < 3; n++) {
    const player = add('player', null, (time, civil) => {
      setFormation(time, civil)

      const t = time % cycle
      const [x, y] = position(n, t)
      const next = position(n, t + 0.05)

      const hasBall =
        n === 0
          ? t < 3 || t >= 10.65
          : n === 1
            ? t >= 3.6 && t < 6
            : t >= 6.6 && t < 8.3

      return {
        x,
        y,
        h: facing(n, t, [x, y]),
        detail: style,
        ...ballGesture(n, t, hasBall),
        playStyle: style,
        speed: Math.hypot(next[0] - x, next[1] - y) / 0.05,
        venue,
        activity: hasBall ? 'dribbling' : 'offball',
        ...score(Math.floor(time / cycle) + (t >= 9.8 ? 1 : 0)),
      }
    })

    players.push(player)
  }

  add('ball', null, (time, civil) => {
    setFormation(time, civil)

    const round = Math.floor(time / cycle),
      t = time % cycle

    const stats = {
      venue,
      playStyle: style,
      ...score(round + (t >= 9.8 ? 1 : 0)),
      h: 0,
    }

    const rim = made(round) ? hoop : offset(hoop, 0.225)
    const rimHeight = made(round) ? 3.05 : 3.17

    function flight(
      from: number[],
      to: number[],
      u: number,
      z: number,
      vertical: number,
      duration: number,
      activity: string,
    ) {
      return {
        ...stats,
        x: from[0] + (to[0] - from[0]) * u,
        y: from[1] + (to[1] - from[1]) * u,
        altitude: z,
        speed: Math.hypot(
          (to[0] - from[0]) / duration,
          (to[1] - from[1]) / duration,
          vertical,
        ),
        activity,
      }
    }

    // Constant gravity in flight. Each interval shares its endpoints with the
    // adjacent dribble, pass or rebound, including at the end of a cycle.
    function arc(
      from: number[],
      to: number[],
      dt: number,
      duration: number,
      start: number,
      end: number,
      activity: string,
    ) {
      const u = dt / duration

      return flight(
        from,
        to,
        u,
        start + (end - start) * u + 4.905 * dt * (duration - dt),
        (end - start) / duration + 4.905 * (duration - 2 * dt),
        duration,
        activity,
      )
    }

    for (const [n, start] of [
      [0, 3],
      [1, 6],
    ])
      if (t >= start && t < start + 0.6) {
        if (bouncePass === n) {
          const dt = t - start
          const from = hand(n, start)
          const to = hand(n + 1, start + 0.6)
          const floor = from.map((v, i) => (v + to[i]) / 2)

          return dt < 0.3
            ? arc(from, floor, dt, 0.3, 1.12, 0.12, 'passing')
            : arc(floor, to, dt - 0.3, 0.3, 0.12, 1.12, 'passing')
        }

        return arc(
          hand(n, start),
          hand(n + 1, start + 0.6),
          t - start,
          0.6,
          1.12,
          1.12,
          'passing',
        )
      }

    if (t >= 8.3 && t < 9.8)
      return arc(hand(2, 8.3), rim, t - 8.3, 1.5, 1.7, rimHeight, 'shooting')

    if (t >= 9.8 && t < 10.65) {
      const dt = t - 9.8,
        duration = 0.85

      const down = made(round) ? (rimHeight - 1.7) / 1.5 - 4.905 * 1.5 : -5

      const impact =
        (down + Math.sqrt(down * down + 19.62 * (rimHeight - 0.12))) / 9.81

      const activity = made(round) ? 'basket' : 'rebound'
      const end = hand(0, 10.65)
      const floor = rim.map((v, i) => v + ((end[i] - v) * impact) / duration)

      return dt < impact
        ? arc(rim, floor, dt, impact, rimHeight, 0.12, activity)
        : arc(floor, end, dt - impact, duration - impact, 0.12, 1.12, activity)
    }

    const n = t < 3 || t >= 10.65 ? 0 : t < 6 ? 1 : 2
    const player = players[n].pose(time, civil)

    const [x, y] = hand(n, t)

    return {
      ...stats,
      x,
      y,
      speed: player.speed,
      activity: 'dribbling',
      altitude: dribbleHeight(n, t),
      carrier: players[n].id,
    }
  })
}
