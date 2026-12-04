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

// A service crosses the campus, stopping at the kerb. The opposite trip
// starts after an off-map layover, on the other side of the same roads.
export function throughService(outbound, inbound, speed, dwell) {
  const legs = []
  let period = 0

  function append(duration, pose) {
    legs.push({ start: period, end: period + duration, pose })
    period += duration
  }

  for (const [direction, road] of [outbound, inbound].entries()) {
    const stops = [0, road.length * 0.23, road.length * 0.67, road.length]

    for (let i = 1; i < stops.length; i++) {
      const start = stops[i - 1],
        end = stops[i]

      const route = {
        length: end - start,
        closed: false,
        at: (d) => road.at(start + d),
      }

      function at(d, waiting = false) {
        const next = i + Number(waiting)

        return {
          ...route.at(d),
          route,
          distance: d,
          road,
          roadAlong: start + d,
          speed: waiting ? 0 : speed,
          waiting,
          inbound: !!direction,
          atStopNumber: waiting ? i : null,
          nextStopNumber: next < stops.length - 1 ? next : null,
          nextStopAlong: next < stops.length - 1 ? stops[next] : null,
          terminal: i === stops.length - 1,
        }
      }

      append(route.length / speed, (t) => at(Math.min(route.length, t * speed)))
      if (i < 3)
        append(dwell, (t) => ({ ...at(route.length, true), atStop: t }))
    }

    append(17, (t) => ({
      ...road.at(road.length),
      hidden: true,
      route: null,
      distance: road.length,
      speed: 0,
      atStop: t,
    }))
  }

  return (t) => {
    const local = t % period,
      leg = legs.find((s) => local < s.end) ?? legs[0]

    return leg.pose(local - leg.start)
  }
}
