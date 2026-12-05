// Court and player positions share the long/short axes of the mapped field.
export function courtAxes(frame) {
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
    point(u, v) {
      return [
        a[0] + u * (end[0] - a[0]) + v * (side[0] - a[0]),
        a[1] + u * (end[1] - a[1]) + v * (side[1] - a[1]),
      ]
    },
  }
}

export function basketballBay(point) {
  return {
    frame: [point(-7.5, -14), point(7.5, -14), point(7.5, 14), point(-7.5, 14)],
    hoop: point(0, -12.425),
  }
}

export function mappedBasketballCourts(frame, centers) {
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

export function halfCourtGame(field, add) {
  const court = courtAxes(field.frame)
  const point = (u, v) => court.point(u / court.columns, v / court.rows)
  const hoop = field.hoop ?? point(0.1, 0.5)

  const edge = point(0, 1),
    origin = point(0, 0)

  const span = Math.hypot(edge[0] - origin[0], edge[1] - origin[1])
  const lateral = edge.map((v, i) => (v - origin[i]) / span)
  const offset = (p, d) => p.map((v, i) => v + d * lateral[i])
  const pickup = offset(hoop, 0.72)
  const players = []
  const cycle = 12
  const venue = field.name || null
  const made = (n) => n % 3 !== 2
  const score = (round) => 2 * (round - Math.floor(round / 3))

  // Keep a lane to the basket for the rebounder. The two wings stay wide
  // enough to turn towards the exit at any point in a possession.
  const spots = [
    [0.28, 0.36],
    [0.4, 0.55],
    [0.4, 0.79],
  ]

  function position(n, t) {
    const angle = (t / cycle) * Math.PI * 2 + n * 2

    const normal = point(
      spots[n][0] + 0.09 * Math.sin(angle),
      spots[n][1] + 0.08 * Math.cos(angle),
    )

    if (n !== 0 || (t >= 3 && t < 7)) return normal

    const k =
      t < 3
        ? (3 - t) / 4.35
        : Math.min((t - 7) / 3.65, (cycle + 3 - t) / 4.35, 1)

    const eased = k * k * (3 - 2 * k)

    return normal.map((v, i) => v + eased * (pickup[i] - v))
  }

  const hand = (n, t) => offset(position(n, t), 0.28)

  for (let n = 0; n < 3; n++) {
    const player = add('player', null, (time) => {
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
        h: Math.atan2(next[1] - y, next[0] - x),
        speed: Math.hypot(next[0] - x, next[1] - y) / 0.05,
        venue,
        activity: hasBall ? 'dribbling' : 'offball',
        score: score(Math.floor(time / cycle) + (t >= 9.8 ? 1 : 0)),
      }
    })

    players.push(player)
  }

  add('ball', null, (time) => {
    const round = Math.floor(time / cycle),
      t = time % cycle

    const stats = { venue, score: score(round + (t >= 9.8 ? 1 : 0)), h: 0 }
    const rim = made(round) ? hoop : offset(hoop, 0.225)
    const rimHeight = made(round) ? 3.05 : 3.17

    function flight(from, to, u, z, vertical, duration, activity) {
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
    function arc(from, to, dt, duration, start, end, activity) {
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
      if (t >= start && t < start + 0.6)
        return arc(
          hand(n, start),
          hand(n + 1, start + 0.6),
          t - start,
          0.6,
          1.12,
          1.12,
          'passing',
        )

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
    const player = players[n].pose(time)

    const [start, end, bounces] =
      t >= 10.65
        ? [10.65, 12, 2]
        : [
            [0, 3, 4],
            [3.6, 6, 3],
            [6.6, 8.3, 2],
          ][n]

    const u = (t - start) / (end - start)
    const k = (u * bounces + 0.5) % 1
    const lift = n === 2 ? Math.max(0, (u - 0.75) * 4) * 0.58 : 0
    const [x, y] = hand(n, t)

    return {
      ...player,
      x,
      y,
      altitude: 0.12 + 4 * k * (1 - k) * (1 + lift),
      carrier: players[n].id,
    }
  })
}
