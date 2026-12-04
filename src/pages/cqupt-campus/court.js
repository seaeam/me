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

export function halfCourtGame(field, add) {
  const court = courtAxes(field.frame)
  const point = (u, v) => court.point(u / court.columns, v / court.rows)
  const hoop = point(0.1, 0.5)
  const players = []
  const cycle = 12
  const venue = field.name || null
  const made = (n) => n % 3 !== 2
  const score = (round) => 2 * (round - Math.floor(round / 3))

  function position(n, t) {
    const angle = (t / cycle) * Math.PI * 2 + n * 2

    return point(
      0.36 + 0.09 * Math.sin(angle),
      0.28 + n * 0.19 + 0.08 * Math.cos(angle),
    )
  }

  for (let n = 0; n < 3; n++) {
    const player = add('player', null, (time) => {
      const t = time % cycle
      const [x, y] = position(n, t)
      const next = position(n, t + 0.05)

      const hasBall =
        n === 0 ? t < 3 : n === 1 ? t >= 3.6 && t < 6 : t >= 6.6 && t < 8.3

      return {
        x,
        y,
        h: Math.atan2(next[1] - y, next[0] - x),
        speed: Math.hypot(next[0] - x, next[1] - y) / 0.05,
        venue,
        activity: hasBall ? 'dribbling' : 'offball',
        score: score(Math.floor(time / cycle)),
      }
    })

    players.push(player)
  }

  add('ball', null, (time) => {
    const round = Math.floor(time / cycle),
      t = time % cycle

    const stats = { venue, score: score(round), h: 0 }
    const shot = t >= 8.3 && t < 9.8

    if (shot || (t >= 3 && t < 3.6) || (t >= 6 && t < 6.6) || t >= 9.8) {
      const rebound = t >= 9.8

      const from = shot
        ? position(2, 8.3)
        : rebound
          ? hoop
          : position(t < 6 ? 0 : 1, t < 6 ? 3 : 6)

      const to = shot
        ? hoop
        : rebound
          ? position(0, 0)
          : position(t < 6 ? 1 : 2, t < 6 ? 3.6 : 6.6)

      const duration = shot ? 1.5 : rebound ? 2.2 : 0.6
      const k = (t - (shot ? 8.3 : rebound ? 9.8 : t < 6 ? 3 : 6)) / duration

      return {
        ...stats,
        x: from[0] + (to[0] - from[0]) * k,
        y: from[1] + (to[1] - from[1]) * k,
        altitude: shot
          ? 1.7 + 1.35 * k + 6 * k * (1 - k)
          : rebound
            ? 3.05 - 2.6 * k
            : 1.2 + 1.5 * k * (1 - k),
        speed: Math.hypot(to[0] - from[0], to[1] - from[1]) / duration,
        activity: shot
          ? 'shooting'
          : rebound
            ? made(round)
              ? 'basket'
              : 'rebound'
            : 'passing',
      }
    }

    const n = t < 3 ? 0 : t < 6 ? 1 : 2
    const player = players[n].pose(time)

    return {
      ...player,
      altitude: 0.23 + 0.9 * Math.abs(Math.sin(time * 5)),
      carrier: players[n].id,
    }
  })
}
