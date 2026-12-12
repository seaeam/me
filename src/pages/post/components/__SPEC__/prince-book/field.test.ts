import { expect, it } from 'vitest'
import { patch } from '../../prince-book/field'

it('麦穗疏密与高度重现，中间留出狐狸的落脚区', () => {
  const stalks = patch()

  expect(stalks).toEqual(patch())
  expect(
    stalks.filter((s) => s.y < -0.72).every((s) => Math.abs(s.x) > 0.46),
  ).toBe(true)
  expect(new Set(stalks.map((s) => s.height)).size).toBeGreaterThan(100)
})
it('狐狸坐定后先竖耳，随后才抬头，尾尖随之落回，脚掌不滑', async () => {
  const { listening } = await import('../../prince-book/fox')

  expect(listening(0.22).ear).toBeGreaterThan(0)
  expect(listening(0.22).nose).toBe(0)
  expect(listening(0.78).nose).toBeGreaterThan(0)
  expect(listening(1).tip).toBeCloseTo(0)
})
