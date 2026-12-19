import type {
  Berth,
  InstalledBed,
  PlanPoint,
  RoomSeat,
  RoomStation,
  ToWorld,
} from './room-types'

interface SeatTemplate {
  seats: RoomSeat[]
  tasks?: RoomStation[]
  berths: Berth[]
}

export function roomSeats() {
  const seats: RoomSeat[] = []
  const beds = new Map<RoomSeat, InstalledBed>()
  const stations = new Map<RoomSeat, RoomStation>()

  function install(template: SeatTemplate, point: ToWorld, angle: number) {
    for (const [
      i,
      [dx, dy, rot, z, surface = 0.45, aisleDistance],
    ] of template.seats.entries()) {
      const seat: RoomSeat = [
        ...point(dx, dy),
        rot + angle,
        z,
        surface,
        aisleDistance,
      ]

      seats.push(seat)

      const station = template.tasks?.[i]

      if (station) {
        const { trip, spine } = station

        stations.set(seat, {
          deskTask: station.deskTask,
          table: station.table,
          spine: spine && [...point(spine[0], spine[1]), spine[2]],
          trip: trip && {
            ...trip,
            stops: trip.stops.map(([u, v]) => point(u, v)),
            facing: angle + trip.facing,
          },
        })
      }

      const berth = template.berths[i]

      if (!berth) continue

      const [fx, fy, height] = berth.foot
      const [bx, by] = berth.beside
      const aisle = Math.sign(bx) * 0.76

      const approach: PlanPoint[] = berth.approach ?? [
        [aisle, dy],
        [aisle, by],
        [bx, by],
      ]

      beds.set(seat, {
        ladderDelay:
          berth.ladderDelay ??
          (template.berths.some(
            (other) =>
              other !== berth &&
              other.beside[0] === bx &&
              other.beside[1] === by &&
              other.foot[2] < height,
          )
            ? 3.4
            : 0),
        foot: [...point(fx, fy), height],
        h: Math.PI / 2 + angle,
        approach: approach.map(([px, py]) => point(px, py)),
      })
    }
  }

  return { seats, beds, stations, install }
}
