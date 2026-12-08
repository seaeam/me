import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { siteAt } from '@/components/cqupt-campus/renderer/navigation'

it('点地标时按投影边界取景，最贴近图框的一边仍留一成空白', async () => {
  const { landmarkFrame } =
    await import('@/components/cqupt-campus/renderer/navigation')

  const box = { minX: 200, maxX: 390, minY: -530, maxY: -420 }
  const phone = landmarkFrame(box, 400, 710)
  const wide = landmarkFrame(box, 1120, 430)

  expect(phone.x).toBe(295)
  expect(phone.y).toBe(-475)
  expect(phone.zoom * 190).toBeCloseTo(400 * 0.8)
  expect(phone.zoom).toBeGreaterThan(1.5)
  expect(wide.zoom * 110).toBeCloseTo(430 * 0.8)
})

it('放大后地标随画面中心切换，缩回总览或移出地标便取消高亮', () => {
  const markers = [
    { place: { id: 'hall' }, box: { minX: 10, maxX: 60, minY: 0, maxY: 40 } },
    { place: { id: 'court' }, box: { minX: 50, maxX: 82, minY: 10, maxY: 48 } },
  ]

  expect(siteAt(markers, 55, 28, 2, 1)).toBe('court')
  expect(siteAt(markers, 30, 20, 2, 1)).toBe('hall')
  expect(siteAt(markers, 30, 20, 1.3, 1)).toBe('')
  expect(siteAt(markers, 90, 20, 2, 1)).toBe('')
})

it('越过校园斜边时沿最短距离拉回，指向校园内的位置可以保持', async () => {
  const { nearestGround } =
    await import('@/components/cqupt-campus/renderer/navigation')

  const rim: Coordinate[] = [
    [0, 0],
    [10, 0],
    [0, 10],
    [0, 0],
  ]

  expect(nearestGround(rim, 13, 11)).toEqual([6, 4])
  expect(nearestGround(rim, 2, 1)).toEqual([2, 1])
})

it('手机和桌面都沿用小城的轴测方向，切换视口不会旋转建筑', async () => {
  const { makeProjection } =
    await import('@/components/cqupt-campus/kernel/projection')

  const p = makeProjection().project

  expect(p([1, 0], 0)[0]).toBeCloseTo(-p([0, 1], 0)[0])
  expect(p([1, 0], 0)[1]).toBeCloseTo(p([0, 1], 0)[1])
  expect(p([1, 0], 0)[0]).toBeGreaterThan(0)
})

it('全线概览时密集站位可逐一点击，保留原坐标，选中的站点仍在原位', async () => {
  const { stationPins } =
    await import('@/components/cqupt-campus/renderer/navigation')

  const points = [
    { id: 24, x: 32, y: 25 },
    { id: 26, x: 35, y: 28 },
    { id: 28, x: 36, y: 19 },
    { id: 30, x: 46, y: 20 },
    { id: 38, x: 154, y: 120 },
    { id: 40, x: -50, y: 20 },
  ]

  const pins = stationPins(points, 320, 210, 26)

  expect(pins.map((s) => s.id)).toEqual([24, 26, 28, 30, 38])
  for (const [i, p] of pins.entries()) {
    expect([p.x, p.y]).toEqual([points[i].x, points[i].y])
    expect(p.left).toBeGreaterThanOrEqual(12)
    expect(p.top).toBeGreaterThanOrEqual(12)
    for (const q of pins.slice(0, i))
      expect(Math.hypot(p.left - q.left, p.top - q.top)).toBeGreaterThanOrEqual(
        26,
      )
  }

  for (const id of [26, 38]) {
    const p = requiredFixture(pins.find((p) => p.id === id))

    expect([p.left, p.top]).toEqual([p.x, p.y])
  }
})

it('地标快捷键互不重复，也不占用暂停、跟随、快进和切换主题的按键', async () => {
  const { landmarkKeys } =
    await import('@/components/cqupt-campus/data/landmarks')

  const keys = Object.values(landmarkKeys)

  expect(new Set(keys).size).toBe(keys.length)
  for (const reserved of ['T', 'F', 'N', '0'])
    expect(keys).not.toContain(reserved)
})
