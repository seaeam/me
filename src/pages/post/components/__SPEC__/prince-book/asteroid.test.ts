import { expect, it } from 'vitest'

it('承托星球的两个纸脚分别贴住书页，中央折线不断开', async () => {
  const { cradle } = await import('../../prince-book/paper-craft')

  for (const side of [-1, 1]) {
    expect(cradle(side, 0).z).toBeCloseTo(0)
    expect(cradle(side, 1).x).toBeCloseTo(0)
    expect(cradle(side, 0.5).x * side).toBeGreaterThan(0)
  }
})
it('围巾仅末端受风，领口、树根和纸脚不位移', async () => {
  const { breeze } = await import('../../prince-book/asteroid')

  expect(breeze(0.36, 0.83, 1).ripple).not.toEqual(breeze(0.36, 0.83, 2).ripple)
  for (const u of [0.2, 0.57, 0.71])
    expect(breeze(u, 0.83, 1).ripple).toBeCloseTo(0)

  expect(breeze(0.35, 0.02, 3).ripple).toBeCloseTo(0)
})
