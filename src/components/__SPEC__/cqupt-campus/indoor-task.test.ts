import { expect, it } from 'vitest'
import { standingVisit } from '../../cqupt-campus/sim/activities/indoor-task'

it('站在同一工位换向时保持原处和楼层高度', () => {
  const visit = standingVisit(
    [
      [7, 9],
      [7, 9],
    ],
    [0, Math.PI],
    ['checkingStock', 'sortingFiles'],
    0,
    3.2,
  )

  expect(visit.play(0)).toMatchObject({
    x: 7,
    y: 9,
    h: 0,
    z: 3.2,
    speed: 0,
    activity: 'checkingStock',
  })
})
