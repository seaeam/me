import { expect, it } from 'vitest'
import { lift } from '../../prince-book/folds'

it('书页未完全落下时，B 612 已被折线带起，落稳时完全展开', () => {
  expect(lift(3.83, 0)).toBeGreaterThan(0)
  expect(lift(4.32, 0)).toBeGreaterThan(0)
  expect(lift(4.8, 0)).toBe(1)
  expect(lift(6.33, 0)).toBeGreaterThan(0.9)
})
it('折面由相邻纸叶牵动，同一开度的三个纸艺机构保持一致', async () => {
  const { hingeRise } = await import('../../prince-book/folds')
  const { bindingPose } = await import('../../prince-book/binding')

  for (const [t, i] of [
    [4.36, 0],
    [7.41, 1],
    [10.54, 2],
  ]) {
    const page = bindingPose(t).turns[i + 1]

    expect(page).toBeLessThan(1)
    expect(lift(t, i)).toBeCloseTo(hingeRise(page))
    expect(lift(t, i)).toBeGreaterThan(0.1)
  }

  expect(hingeRise(0.5)).toBeCloseTo(0.5)
  expect(hingeRise(1)).toBe(1)
})

it('麦田单独展开并在镜头穿过时保持竖立，逆向退回玫瑰时收平', () => {
  expect(lift(10.02, 2)).toBeGreaterThan(0)
  expect(lift(11.7, 2)).toBe(1)
  expect(lift(13, 2)).toBe(1)
  expect(lift(9.38, 2)).toBe(0)
})
it('纸云的折脚保持原长，近侧褶尖比中央更靠近读者', async () => {
  const { crease } = await import('../../prince-book/cutout')

  for (const q of [0, 0.26, 0.5, 0.85, 1]) {
    const { y, z } = crease(0.5, 1.07, q)

    expect(Math.hypot(y, z)).toBeCloseTo(1.07)
    expect(y).toBeLessThan(crease(0, 1.07, q).y)
    expect(0.78 + y).toBeLessThan(1.93)
  }
})
it('翻页的两面分别牵住相邻机关，闭合前没有提前折回，倒滚完全一致', () => {
  expect(lift(6.22, 0)).toBe(1)
  for (const t of [6.45, 6.72, 7.03, 7.5, 7.63, 7.5, 7.03, 6.45]) {
    expect(lift(t, 0)).toBeGreaterThan(0)
    expect(lift(t, 1)).toBeGreaterThan(0)
    expect(lift(t, 0) + lift(t, 1)).toBeCloseTo(1, 9)
  }
})

it('V 折脊线与左右粘线的夹角固定，折脊长度不随开度变化', async () => {
  const { linkage } = await import('../../prince-book/folds')

  for (let i = 0; i <= 20; i++) {
    const { yaw, span, run, rise, slant } = linkage(i / 20, 0, 0.5)

    expect(Math.hypot(slant, rise)).toBeCloseTo(1, 8)
    expect(Math.hypot(span, run)).toBeCloseTo(1, 8)
    expect(run * rise * 0.5 - slant).toBeCloseTo(0, 8)
    expect(yaw).toBeCloseTo(((1 - i / 20) * Math.PI) / 2)
  }
})
it('折拢的长纸瓣退到页边内侧，最外一片也和封面保留纸厚', async () => {
  const { foldLimits } = await import('../../prince-book/carriage')
  const closed = foldLimits(0)

  expect(closed.height).toBeLessThan(1.93)
  expect(closed.width).toBeLessThan(2.91)
  expect(closed.margin).toBeGreaterThan(0.05)
  expect(foldLimits(1).margin).toBe(0)
})
