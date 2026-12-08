// @vitest-environment jsdom
import { Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

const { buildCampusActor, limbPose } =
  await import('@/components/cqupt-campus/models/actor-model')

it('跑步时双脚轮换蹬地与屈膝回收，脚底不陷入跑道，回到步行后恢复走姿', () => {
  const runner = buildCampusActor('runner')
  const animate = limbPose(runner)
  const steps = []

  for (let i = 0; i < 40; i++) {
    animate((Math.PI * i) / 20, true, false, false, false, 0, 'running')
    runner.updateWorldMatrix(true, true)

    const shoes = runner.getObjectsByProperty('name', 'track-shoe')

    expect(shoes).toHaveLength(2)

    const feet = shoes.map((s) => s.localToWorld(new Vector3(0, -0.06, 0)).y)

    for (const foot of feet) expect(foot).toBeGreaterThan(-0.002)

    steps.push(feet)
  }

  for (const i of [0, 1])
    expect(steps.some((p) => p[i] < 0.005 && p[1 - i] > 0.18)).toBe(true)

  animate(1, true)

  const visible: string[] = []

  runner.traverseVisible((p) => visible.push(p.name))
  expect(visible).toContain('legL')
  expect(visible).not.toContain('track-shoe')
})
