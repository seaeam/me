import { expect, it } from 'vitest'
import { hemLift } from '../../prince-sunrise/scarf'

it('风沿围巾传到末端，领口固定，半幅和末端能同时向不同方向起伏', () => {
  const phases = Array.from({ length: 48 }, (_, i) => (i * Math.PI) / 24)

  expect(phases.every((phase) => hemLift(0, phase) === 0)).toBe(true)
  expect(hemLift(1, 0)).toBeCloseTo(0)
  expect(Math.max(...phases.map((phase) => hemLift(1, phase)))).toBeGreaterThan(
    2,
  )
  expect(
    phases.some((phase) => hemLift(0.45, phase) * hemLift(1, phase) < 0),
  ).toBe(true)
})
