import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import { hourOfDay, weekday } from './teaching-day'
import { forumAisleAngle, forumTierHeight } from './yifu-forum'

// The example talks use simulation time. A seat's departure walk is also
// its reversed arrival, including every turn and tread of the radial aisle.
export function forumParticipants(seats, world, bearing, front) {
  const focus = front + 2
  const point = (r, angle) => [r * Math.sin(angle), focus + r * Math.cos(angle)]

  const speaker = {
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

  const listeners = seats.map(({ x, y, a, r, row }) => {
    const side = Math.sign(a)
    const aisle = side * forumAisleAngle

    return {
      start: [x, y],
      turns: [
        point(r, aisle),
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

  return [speaker, ...listeners].map((person, i) => {
    const path = new Path([person.start, ...person.turns], 0.08)

    const route = {
      length: path.length,
      at(d) {
        const p = path.at(d)
        const [x, y] = world(p.x, p.y)

        return { x, y, h: p.h + bearing }
      },
      heightAt(d) {
        const p = path.at(d)

        return person.height(p.x, p.y)
      },
    }

    const facing = person.facing + bearing
    const rest = route.at(0)
    const rise = route.heightAt(0)
    const pace = 1.28

    return {
      kind: 'guest',
      name: i ? '听众 ' + i : '报告人',
      english: i ? 'Audience member ' + i : 'Speaker',
      play(time, civil) {
        const hour = hourOfDay(civil)
        const start = hour < 13.25 ? 10 : 15
        const end = start + 1.5
        const returning = hour < start
        const t = Math.max(start - hour, hour - end) * 15 - person.delay

        if (weekday(civil) >= 5 || t >= path.length / pace + 0.55)
          return { ...rest, hidden: true, activity: 'offDuty', speed: 0 }
        if (t <= 0)
          return {
            ...rest,
            h: facing,
            z: rise - (i ? 0.39 : 0),
            speed: 0,
            seated: Boolean(i),
            activity: i ? 'inAudience' : 'presenting',
            swing: i ? undefined : 0.45 + 0.17 * Math.sin(time * 1.7),
          }

        const distance = Math.max(0, (t - 0.55) * pace)
        const p = route.at(distance)
        const k = Math.min(1, t / 0.55)
        const angle = p.h + (returning ? Math.PI : 0) - facing

        return {
          ...p,
          route,
          distance,
          returning,
          h: facing + k * Math.atan2(Math.sin(angle), Math.cos(angle)),
          z: route.heightAt(distance) - (i ? (1 - k) * 0.39 : 0),
          speed: distance > 0 ? pace : 0,
          activity: returning ? 'enter' : 'leave',
          destination: returning ? (i ? '听众席' : '演讲台') : '报告厅出口',
        }
      },
    }
  })
}
