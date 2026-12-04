// Two sides of the same mapped road form a circuit. At a turnaround the
// tangent stays continuous, so vehicles do not jump into the opposing lane.
export function roadCircuit(path) {
  const radius = 1.35
  const turn = Math.PI * radius
  // Leave the junction mouth clear while a vehicle turns through 180°.
  const inset = Math.min(7, path.length * 0.12)
  const straight = path.length - 2 * inset
  const leg = straight + turn
  const length = 2 * leg

  return {
    closed: true,
    length,
    at(distance) {
      const along = ((distance % length) + length) % length
      const back = along >= leg
      const s = along % leg
      const run = Math.min(s, straight)
      const p = path.at(inset + (back ? straight - run : run))
      const h = p.h + (back ? Math.PI : 0)
      const bend = Math.max(0, s - straight) / radius

      return {
        x: p.x - radius * Math.sin(h - bend),
        y: p.y + radius * Math.cos(h - bend),
        h: h - bend,
      }
    },
  }
}

export function roadCars({ paths, metres }, add) {
  if (!paths.length) return

  const total = Math.max(paths.length, Math.round(metres / 60))

  paths.forEach((path, index) => {
    const count =
      Math.floor(total / paths.length) + (index < total % paths.length ? 1 : 0)

    const speed = 4.5 + (index % 3) * 0.35

    const driving = path.length / speed,
      layover = Math.max(15, driving * 0.22)

    const period = driving + layover

    for (let i = 0; i < count; i++) {
      const phase = ((i + 0.28 + (index % 5) * 0.08) * driving) / count

      const actor = add('car', path, (t) => {
        const clock = (t + phase) % period
        const hidden = clock >= driving
        const distance = Math.min(path.length, clock * speed)

        return {
          ...path.at(distance),
          distance,
          speed: hidden ? 0 : speed,
          hidden,
          activity: hidden ? 'offCampus' : 'driving',
        }
      })

      actor.entryClock = period - phase
      actor.cruise = speed
    }
  })
}

// Keep the full shuttle clear of junction mouths. Prefer a stretch on which
// both bumpers fit along the kerb. Some mapped roads curve throughout.
function stopAlong(road, ratio, low, high) {
  const aim = road.length * ratio

  const begin = road.length * low,
    end = road.length * high

  let nearest

  for (let offset = 0; offset <= Math.max(end - aim, aim - begin); offset++) {
    for (const d of offset ? [aim - offset, aim + offset] : [aim]) {
      if (
        d < begin ||
        d > end ||
        road.junctions?.some((j) => Math.abs(d - j.distance) < 12)
      )
        continue

      nearest ??= d

      const p = road.at(d)

      const straight = [-6, 6].every((span) => {
        const end = road.at(d + span)

        return (
          Math.hypot(
            end.x - p.x - span * Math.cos(p.h),
            end.y - p.y - span * Math.sin(p.h),
          ) < 0.2
        )
      })

      if (straight) return d
    }
  }

  return nearest
}

function serviceStops(road) {
  if (road.stations)
    return [
      { along: 0 },
      ...road.stations.map((stop) => ({ ...stop })),
      { along: road.length },
    ]

  const stops = [{ along: 0 }]

  for (const [number, ideal, low, high] of [
    [1, 0.23, 0.08, 0.45],
    [2, 0.67, 0.52, 0.92],
  ]) {
    const along = stopAlong(road, ideal, low, high)

    if (along != null) stops.push({ along, number })
  }

  stops.push({ along: road.length })

  return stops
}

// Integrate the speed profile along the lane. Where stops are close, the
// vehicle starts braking before it reaches its usual cruising speed.
function serviceLeg(length, cruise, leavingStop, approachingStop) {
  const acceleration = 1.6,
    braking = 2.5

  const ramp =
    (leavingStop ? 1 / acceleration : 0) + (approachingStop ? 1 / braking : 0)

  const peak = ramp ? Math.min(cruise, Math.sqrt((2 * length) / ramp)) : cruise
  const up = leavingStop ? peak / acceleration : 0
  const down = approachingStop ? peak / braking : 0
  const running = Math.max(0, length / peak - (up + down) / 2)
  const duration = up + running + down

  return {
    duration,
    at(t) {
      if (t < up)
        return { distance: (acceleration * t * t) / 2, speed: acceleration * t }
      if (t < up + running || !down)
        return { distance: peak * (t - up / 2), speed: peak }

      const remaining = Math.max(0, duration - t)

      return {
        distance: length - (braking * remaining * remaining) / 2,
        speed: braking * remaining,
      }
    },
  }
}

// A service crosses the campus, stopping at the kerb. The opposite trip
// starts after an off-map layover, on the other side of the same roads.
export function throughService(outbound, inbound, speed, dwell) {
  const legs = []
  const runs = []
  let period = 0

  function append(duration, pose) {
    legs.push({ start: period, end: period + duration, pose })
    period += duration
  }

  for (const [direction, road] of [outbound, inbound].entries()) {
    const stops = dwell
      ? serviceStops(road)
      : [{ along: 0 }, { along: road.length }]

    const run = {
      road,
      start: period,
      dwell: (stops.length - 2) * dwell,
      stops: stops.filter((stop) => stop.number),
    }

    runs.push(run)
    for (let i = 1; i < stops.length; i++) {
      const start = stops[i - 1].along,
        end = stops[i].along

      const route = {
        length: end - start,
        closed: false,
        at: (d) => road.at(start + d),
      }

      const leg = serviceLeg(
        route.length,
        speed,
        stops[i - 1].number,
        stops[i].number,
      )

      const began = period
      const dwellAhead = (stops.length - 1 - i) * dwell

      function at(d, velocity, t, waiting = false) {
        const next = stops[i + Number(waiting)]

        return {
          ...route.at(d),
          route,
          distance: d,
          road,
          roadAlong: start + d,
          speed: velocity,
          secondsToExit: run.end - began - t - (waiting ? leg.duration : 0),
          dwellToExit: dwellAhead - (waiting ? t : 0),
          waiting,
          inbound: !!direction,
          atStopNumber: waiting ? stops[i].number : null,
          atStation: waiting ? stops[i].station : null,
          nextStation: next?.station,
          nextStopNumber: next?.number ?? null,
          nextStopAlong: next?.number ? next.along : null,
          terminal: i === stops.length - 1,
        }
      }

      append(leg.duration, (t) => {
        const { distance, speed } = leg.at(t)

        return at(distance, speed, t)
      })
      if (stops[i].number) {
        stops[i].arrival = period
        append(dwell, (t) => ({ ...at(route.length, 0, t, true), atStop: t }))
      }
    }

    run.end = period

    const layover = 17

    append(layover, (t) => {
      const next = runs[1 - direction]

      return {
        ...road.at(road.length),
        hidden: true,
        route: null,
        distance: road.length,
        speed: 0,
        atStop: t,
        remainingLayover: layover - t,
        secondsToExit: next.end - next.start,
        dwellToExit: next.dwell,
      }
    })
  }

  function trip(t) {
    const local = t % period,
      leg = legs.find((s) => local < s.end) ?? legs[0]

    return leg.pose(local - leg.start)
  }

  return Object.assign(trip, { runs, period })
}
