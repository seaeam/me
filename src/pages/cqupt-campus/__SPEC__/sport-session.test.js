import { expect, it } from 'vitest'
import { sportSessions } from '../sport-session'

it('雨停后按回场路程判断是否赶得上训练，次日清晨再从宿舍出发', () => {
  const route = { length: 80, at: (x) => ({ x, y: 0, h: 0 }) }

  const athlete = {
    kind: 'runner',
    id: 'runner-1',
    sport: { walk: () => route },
    pose: () => ({ x: 0, y: 0, h: 0, activity: 'running' }),
  }

  const space = { place() {}, canWalk: () => true }
  const sessions = sportSessions([athlete])

  const at = (time, dt, hour) => {
    sessions.step(time, dt, hour, space)

    return sessions.positions.get(0)
  }

  at(98, 0, 16)
  expect(at(155, 57, 19).hidden).toBe(true)
  expect(at(161, 0.1, 20.2).activity).toBe('sheltering')
  expect(at(162, 0.1, 7.1).activity).toBe('backToCourt')
})
