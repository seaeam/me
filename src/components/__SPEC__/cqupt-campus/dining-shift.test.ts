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
