import { expect, it } from 'vitest'
import { board, bindingPose } from '../../prince-book/binding'

it('封板的四个尖角穿孔贯通，纸叠收于板内', () => {
  const outline = board()

  expect(outline.holes).toHaveLength(4)

  const points = outline.getPoints()

  expect(Math.max(...points.map((p) => p.x))).toBeGreaterThan(3)
  expect(Math.max(...points.map((p) => p.y))).toBeGreaterThan(2)
})
it('书从地平线靠近并在开封之前留出静止的观赏段', () => {
  expect(bindingPose(0).arrival).toBe(0)
  expect(bindingPose(1.25).arrival).toBe(1)
  expect(bindingPose(1.25)).toEqual(bindingPose(1.5))
})

it('精装封板先于纸叶完全打开，倒退可恢复角度', () => {
  const before = bindingPose(1.9)

  expect(before.open).toBeGreaterThan(0)
  expect(before.open).toBeLessThan(1)
  expect(before.turns.every((p) => p === 0)).toBe(true)
  expect(bindingPose(3.35).open).toBe(1)
  expect(bindingPose(3.35).turns[0]).toBeGreaterThan(0)
  expect(bindingPose(1.9)).toEqual(before)
})

it('纸叶接连翻动时镜头保持在同一个全景，不跟着每一张纸起伏', () => {
  const middle = bindingPose(3.55)

  expect(middle.framing).toBe(1)
  expect(bindingPose(2.32).framing).toBe(middle.framing)
  expect(bindingPose(4.6).framing).toBe(0)
})
it('封面的星沿印刷椭圆往复绕行，星球轻轻浮动，开书后回到纸面位置', async () => {
  const { coverPose } = await import('../../prince-book/binding')

  const start = coverPose(0, 0),
    high = coverPose(2, 0)

  expect(high.y).not.toBeCloseTo(start.y)
  expect(high.lift).toBeGreaterThan(start.lift)
  expect(coverPose(2, 1).lift).toBe(0)
  for (const t of [0, 1, 3, 5]) {
    const { x, y } = coverPose(t, 0)

    const a = Math.cos(0.32),
      b = Math.sin(0.32)

    expect(
      ((x * a - y * b) / 320) ** 2 + ((x * b + y * a) / 66) ** 2,
    ).toBeCloseTo(1)
  }
})
it('扉页与第一幅立体画之间连续翻过四张插画纸，书脊处不交叉', () => {
  let count = 0

  for (let n = 300; n <= 480; n++) {
    const { turns, inserts } = bindingPose(n / 100)

    expect(inserts).toHaveLength(4)

    const stack = [turns[0], ...inserts, turns[1]]

    expect(stack).toEqual([...stack].sort((a, b) => b - a))
    count = Math.max(count, stack.filter((x) => x > 0 && x < 1).length)
  }

  expect(count).toBeGreaterThanOrEqual(4)
})
it('回程每一屏都复用开场同一位置的视角、立体页、连翻夹页和封面', async () => {
  const { journey, playhead, duration } =
    await import('../../prince-book/timing')

  for (let i = 0; i <= 340; i++) {
    const offset = i / 20
    const opening = journey(playhead(17 - offset))
    const ending = journey(playhead(duration - 18 + offset))

    expect(ending.binding).toBeCloseTo(opening.binding)
    expect(ending.travel).toBeCloseTo(opening.travel)

    const before = bindingPose(opening.binding)
    const after = bindingPose(ending.binding)

    expect(after.framing).toBeCloseTo(before.framing)
    expect(after.open).toBeCloseTo(before.open)
    expect(after.arrival).toBeCloseTo(before.arrival)
    before.turns.forEach((value, j) =>
      expect(after.turns[j]).toBeCloseTo(value),
    )
    before.inserts.forEach((value, j) =>
      expect(after.inserts[j]).toBeCloseTo(value),
    )
  }
})
