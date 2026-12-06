import type { SportsRegistration, DailyPlay } from './sports-types'
import type { CampusField } from '../../kernel/model-types'
import type { CampusActor } from '../traffic/actor-types'
import { courtAxes } from '../../world/sports/court'
import { dailySample } from '../../kernel/daily-variation'
import { outdoorActor } from './outdoor-games'

function heading([x, y]: readonly number[], [xx, yy]: readonly number[]) {
  return Math.atan2(yy - y, xx - x)
}

const mix = (a: number, b: number, u: number) => a + (b - a) * u

export function tennisCourtAngle(field: CampusField) {
  if (!field.tennisCenters) {
    const { point } = courtAxes(field.frame)

    return heading(point(0, 0.5), point(1, 0.5)) - Math.PI / 2
  }

  const [nw, ne, se, sw] = field.frame

  return Math.atan2(
    nw[0] + ne[0] - sw[0] - se[0],
    sw[1] + se[1] - nw[1] - ne[1],
  )
}

export function tennisPractice(field: CampusField, add: SportsRegistration) {
  const angle = tennisCourtAngle(field)

  const c = Math.cos(angle),
    s = Math.sin(angle)

  const half = field.tennisCenters ? 10.58 : 5.2

  for (const [court, center] of (
    field.tennisCenters ?? [field.center]
  ).entries()) {
    const register = (kind: string, play: DailyPlay) =>
      outdoorActor(add, field, 'tennis', kind, play)

    const point = (x: number, y: number) => [
      center[0] + x * c - y * s,
      center[1] + x * s + y * c,
    ]

    const players: CampusActor[] = []

    const stroke = 1.72,
      bounce = 1.22

    let date = NaN,
      phase = 0,
      spread = 0

    function clock(time: number, day: number) {
      if (date !== day) {
        date = day

        const id = field.id + '-' + court

        phase = dailySample(day, id, 'rally', field.worldSeed) * stroke * 4
        spread =
          (field.tennisCenters ? 1 : 0.57) *
          (1.4 + 1.8 * dailySample(day, id, 'crosscourt', field.worldSeed))
      }

      return time + phase
    }

    const wing = (k: number) => Math.sin((k * Math.PI) / 2 + 0.75) * spread
    const side = (k: number) => (k % 2 === 0 ? -1 : 1)

    for (let n = 0; n < 2; n++) {
      players.push(
        register('tennisPlayer', (time, day) => {
          const t = clock(time, day)

          const k = Math.floor(t / stroke),
            u = t / stroke - k

          const from = k % 2 === n ? k : k - 1
          const move = (k - from + u) / 2
          const eased = move * move * (3 - 2 * move)
          const lateral = mix(wing(from), wing(from + 2), eased)
          const [x, y] = point(lateral + side(n) * 0.2, side(n) * (half + 0.82))
          const swingTime = (move < 0.5 ? move : move - 1) * 2 * stroke

          const activity =
            Math.abs(swingTime) < 0.34
              ? wing(move < 0.5 ? from : from + 2) > 0
                ? 'forehand'
                : 'backhand'
              : 'tennisReady'

          return {
            x,
            y,
            h: angle - (side(n) * Math.PI) / 2,
            activity,
            gestureTime: swingTime,
            speed:
              (Math.abs(wing(from + 2) - wing(from)) * 3 * move * (1 - move)) /
              stroke,
          }
        }),
      )
    }

    register('ball', (time, day) => {
      const t = clock(time, day)

      const k = Math.floor(t / stroke),
        dt = t - k * stroke

      const u = dt / stroke

      const [x, y] = point(
        mix(wing(k), wing(k + 1), u),
        side(k) * half * (1 - 2 * u),
      )

      const rising = dt >= bounce
      const duration = rising ? stroke - bounce : bounce
      const age = rising ? dt - bounce : dt

      const start = rising ? 0.034 : 1.06,
        end = rising ? 1.06 : 0.034

      return {
        x,
        y,
        h: angle - (side(k) * Math.PI) / 2,
        altitude:
          mix(start, end, age / duration) + 4.905 * age * (duration - age),
        speed: Math.hypot(
          (2 * half) / stroke,
          (end - start) / duration + 4.905 * (duration - 2 * age),
        ),
        striker: dt < 0.022 ? players[k % 2].id : undefined,
        activity: rising ? 'tennisBounce' : 'tennisFlight',
      }
    })
  }
}
