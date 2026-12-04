import { expect, it } from 'vitest'
import { sportSessions } from '../sport-session'

it('雨停后按回场路程判断是否赶得上训练，次日清晨再从宿舍出发', () => {
  const route = {
    length: 80,
    at: (x) => ({ x, y: 0, h: 0 }),
    destination: '宁静苑2舍',
  }

  const athlete = {
    kind: 'runner',
    id: 'runner-1',
    sport: { walk: () => route },
    pose: () => ({
      x: 0,
      y: 0,
      h: 0,
      activity: 'running',
      venue: '太极运动场',
    }),
  }

  const space = { place() {}, canWalk: () => true }
  const sessions = sportSessions([athlete])

  const at = (time, dt, hour) => {
    sessions.step(time, dt, hour, space)

    return sessions.positions.get(0)
  }

  expect(at(98, 0, 16)).toMatchObject({ destination: '宁静苑2舍', venue: null })
  expect(at(155, 57, 19)).toMatchObject({ hidden: true, venue: '宁静苑2舍' })
  expect(at(161, 0.1, 20.2).activity).toBe('sheltering')
  expect(at(162, 0.1, 7.1)).toMatchObject({
    activity: 'backToCourt',
    destination: '太极运动场',
  })
})
