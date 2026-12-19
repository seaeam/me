import { expect, it } from 'vitest'
import { counterPose } from '../../cqupt-campus/sim/activities/dining-shift'

it('关闭且无备餐安排的窗口结束动作', () => {
  const pose = counterPose(
    { seat: [2, 3, 0, 0], floor: 1, counter: 1 },
    { open: false, action: null, phase: 0, completed: 0 },
    100,
    2,
  )

  expect(pose).toMatchObject({ x: 2, y: 3, activity: 'closed' })
})

it('首个档口也有订单间隙，用餐高峰接单更频繁，出餐与备货有各自手势', () => {
  const staff = {
    seat: [2, 3, 0, 0] as [number, number, number, number],
    floor: 1,
    counter: 1,
  }

  const during = (hour: number) =>
    Array.from({ length: 90 }, (_, j) => {
      const pose = counterPose(
        staff,
        { open: true, action: 'lunch', phase: 0.5, completed: 4 },
        j * 0.5,
        hour,
        'ridge',
      )

      return 'detail' in pose ? pose.detail : undefined
    })

  const quiet = during(10),
    lunch = during(12)

  expect(quiet).toContain('awaitingOrder')
  expect(
    quiet.some((t) => t === 'checkingStock' || t === 'wipingCounter'),
  ).toBe(true)
  expect(lunch.filter((t) => t === 'portioningFood').length).toBeGreaterThan(
    quiet.filter((t) => t === 'portioningFood').length,
  )
  expect(lunch).toEqual(during(12))
})
