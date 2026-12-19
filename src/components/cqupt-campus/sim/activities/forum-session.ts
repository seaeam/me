import type { PlanPoint, ToWorld } from '../../world/buildings/room-types'
import { dailySample } from '../../kernel/daily-variation'
import { CampusPath as Path } from '../traffic/campus-path'
import { hourOfDay, isTeachingDay } from '../teaching-day'
import { chairFront, chairPoint, chairTime, chairWalk } from './chair-motion'
import {
  forumAisleAngle,
  forumTierHeight,
} from '../../world/interiors/yifu-forum'

interface Speaker {
  start: PlanPoint
  turns: PlanPoint[]
  facing: number
  height(x: number, y: number): number
  delay: number
}
interface Booking {
  day: number
  afternoon: boolean
  start: number
  end: number
  confirmed: boolean
  seats: boolean[]
  question: number
  speaker: number
}

// The example talks use simulation time. A seat's departure walk is also
// its reversed arrival, including every turn and tread of the radial aisle.
export function forumParticipants(
  seats: { x: number; y: number; a: number; r: number; row: number }[],
  world: ToWorld,
  bearing: number,
  front: number,
  seed?: string,
) {
  const focus = front + 2

  const point = (r: number, angle: number): PlanPoint => [
    r * Math.sin(angle),
    focus + r * Math.cos(angle),
  ]

  const speaker: Speaker = {
    start: [0, front + 0.76],
    turns: [
      [2.95, front + 0.76],
      [3.88, front + 0.76],
      [5, front + 0.54],
      [5, front - 0.22],
    ],
    facing: Math.PI / 2,
    height: (x) => (x < 3.3 ? 0.24 : x < 3.64 ? 0.12 : 0),
    delay: 1.7,
  }

  const listeners = seats.map<Speaker>(({ x, y, a, r, row }) => {
    const side = Math.sign(a)
    const aisle = side * forumAisleAngle

    return {
      start: [x, y],
      turns: [
        point(r - chairFront, aisle),
        point(2.75, aisle),
        ...[0.82, 1.06, 1.25].map((bend) => point(2.75, side * bend)),
        [side * 3.65, focus + 0.84],
        [side * 5, front + 1.05],
        [side * 5, front - 0.22],
      ],
      facing: -Math.PI / 2 - a,
      height(x, y) {
        return forumTierHeight(x, y - focus)
      },
      delay: row * 0.78 + (side > 0 ? 0.32 : 0),
    }
  })

  let booking: Booking | undefined

  function session(civil: number) {
    const day = Math.floor(civil / 24)
    const afternoon = hourOfDay(civil) >= 13.25

    if (booking?.day === day && booking.afternoon === afternoon) return booking

    const draw = (purpose: string | number) =>
      dailySample(day, afternoon ? 'yifu-pm' : 'yifu-am', String(purpose), seed)

    const start =
      seed == null
        ? afternoon
          ? 15
          : 10
        : (afternoon ? 14 : 9) + Math.floor(draw('start') * 6) / 4

    const attendance = seed == null ? 1 : 0.4 + 0.6 * draw('audience')

    const present = listeners.map((_, index) => draw(index) < attendance)
    const pool = present.flatMap((yes, index) => (yes ? [index + 1] : []))

    booking = {
      day,
      afternoon,
      start,
      end:
        start + (seed == null ? 1.5 : 1 + Math.floor(draw('length') * 3) / 4),
      confirmed:
        isTeachingDay(civil) && (seed == null || draw('booked') < 0.78),
      seats: present,
      question: start + 0.44 + 0.27 * draw('question'),
      speaker:
        seed && pool.length && draw('discussion') < 0.73
          ? pool[Math.floor(draw('speaker') * pool.length)]
          : -1,
    }

    return booking
  }

  return [speaker, ...listeners].map((person, i) => {
    const seat: [number, number, number] = [...person.start, person.facing]
    const standing = chairPoint(seat, chairFront)

    const path = new Path(
      [person.start, ...(i ? [standing] : []), ...person.turns],
      (p) => (p === standing ? 0 : 0.08),
    )

    const route = {
      length: path.length,
      at(d: number) {
        const p = path.at(d)
        const [x, y] = world(p.x, p.y)

        return { x, y, h: p.h + bearing }
      },
      heightAt(d: number) {
        const p = path.at(d)

        return person.height(p.x, p.y)
      },
    }

    const facing = person.facing + bearing
    const rest = route.at(0)
    const rise = route.heightAt(0)
    const pace = 1.28

    const duration = i
      ? chairTime + (path.length - chairFront) / pace
      : 0.55 + path.length / pace

    return {
      kind: 'guest',
      seatHeight: 0.48,
      name: i ? '听众 ' + i : '报告人',
      english: i ? 'Audience member ' + i : 'Speaker',
      play(time: number, civil: number) {
        const hour = hourOfDay(civil)

        const { start, end, confirmed, seats, question, speaker } =
          session(civil)

        const returning = hour < start
        const t = Math.max(start - hour, hour - end) * 15 - person.delay

        if (!confirmed || (i && !seats[i - 1]) || t >= duration)
          return { ...rest, hidden: true, activity: 'offDuty', speed: 0 }
        if (t <= 0) {
          const elapsed = (hour - question) * 15
          const discussion = speaker > 0 && elapsed >= 0 && elapsed < 3.6

          const detail = discussion
            ? i === speaker
              ? elapsed < 1.2
                ? 'raisingHand'
                : 'audienceQuestion'
              : i
                ? 'listeningToTalk'
                : 'listeningQuestion'
            : undefined

          return {
            detail,
            gestureTime:
              detail === 'raisingHand' ? (elapsed * 2) / 1.2 : undefined,
            ...rest,
            h: facing,
            z: rise,
            speed: 0,
            seated: Boolean(i),
            activity: i ? 'inAudience' : 'presenting',
            swing: i ? undefined : 0.45 + 0.17 * Math.sin(time * 1.7),
          }
        }

        const motion = i
          ? chairWalk(path, person.facing, t, returning, pace)
          : null

        const distance = motion?.distance ?? Math.max(0, (t - 0.55) * pace)
        const p = route.at(distance)
        const k = Math.min(1, t / 0.55)
        const angle = p.h + (returning ? Math.PI : 0) - facing

        return {
          ...p,
          route,
          distance,
          returning,
          h: motion
            ? motion.h + bearing
            : facing + k * Math.atan2(Math.sin(angle), Math.cos(angle)),
          bend: motion?.bend ?? 0,
          z: route.heightAt(distance),
          speed: motion?.speed ?? (distance > 0 ? pace : 0),
          activity: returning ? 'enter' : 'leave',
          destination: returning ? (i ? '听众席' : '演讲台') : '报告厅出口',
        }
      },
    }
  })
}
