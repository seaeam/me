// @vitest-environment jsdom
import assert from 'node:assert/strict'
import { Mesh, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { visitFixture } from './visit-fixture'
import { selectionStatus } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

it.each([
  ['向上', (x: number, y: number) => y * 0.09],
  ['向下', (x: number) => Math.max(0, 44 - x) * 0.3],
])('%s的山地入口有平踏面、双侧扶手和与门槛齐平的平台', async (_, ground) => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place, visitor: student } = visitFixture({}, ground)
  const visit = student.visit
  const b = makeBuilding(place, ground, visit)
  const entry = b.group.getObjectByName('entrance-steps')!

  expect(entry).toBeDefined()
  openSection(b, true)
  assert(b.section)
  b.group.updateMatrixWorld(true)
  expect(entry.visible).toBe(true)

  const rails = entry.getObjectByName('handrails')!

  expect(rails).toBeDefined()

  const sides = new Set()

  for (const line of rails.children) {
    assert(line instanceof Mesh)

    const start = line.geometry.getAttribute('instanceStart')
    const end = line.geometry.getAttribute('instanceEnd')

    for (let i = 0; i < start.count; i++) {
      const side = (p: typeof start) =>
        (p.getX(i) - visit.door[0]) * visit.u[0] +
        (p.getZ(i) - visit.door[1]) * visit.u[1]

      expect(Math.abs(side(start))).toBeGreaterThan(0.95)
      expect(side(start)).toBeCloseTo(side(end))
      sides.add(Math.sign(side(start)))
    }
  }

  expect(sides.size).toBe(2)

  const meshes = entry.children.filter(
    (o) => o instanceof Mesh && o.userData.fill,
  )

  const z = (d: number) => {
    const [x, y] = visit.local(0, d)

    const ray = new Raycaster(
      new Vector3(x, b.top + 2, y),
      new Vector3(0, -1, 0),
    )

    return ray.intersectObjects(meshes, false)[0]?.point.y
  }

  let last,
    edges = 0

  for (let i = 1; i < 400; i++) {
    // A ray exactly on a shared edge can hit either adjacent tread.
    const d = -visit.run + (visit.run * (i + 0.37)) / 400
    const height = z(d)

    expect(height).toBeTypeOf('number')
    if (last != null && Math.abs(height - last) > 1e-5) {
      expect(Math.abs(height - last)).toBeLessThanOrEqual(0.181)
      edges++
    }

    last = height

    const p = visit.local(0, d)
    const guide = b.routeHeight(...p, visit.gate + d)

    expect(guide).toBeCloseTo(Math.max(height, ground(...p)), 4)
  }

  expect(edges).toBeGreaterThan(3)
  expect(z(-0.45)).toBeCloseTo(b.base)
  expect(z(-0.01)).toBeCloseTo(b.base)
})

it('下行入口最后一级踏步接上平台，学生双向经过门槛时身体高度连续', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const ground = (x: number) => Math.max(0, 44 - x) * 0.3
  const { place, visitor: student } = visitFixture({}, ground)
  const v = student.visit
  const b = makeBuilding(place, ground, v)
  const foot = (d: number) => b.walkHeight(...v.local(0, d), v.gate + d)

  let z = foot(-v.run - 0.01)

  for (let i = 0; i <= 410; i++) {
    const next = foot(-v.run + i * 0.01)

    expect(Math.abs(next - z)).toBeLessThan(0.035)
    z = next
  }

  expect(foot(-0.1)).toBeCloseTo(b.base)
})

it('学生进楼和出楼时都提前减速，上下台阶的用时与双脚在场景中走过的距离一致', () => {
  const { visitor: student } = visitFixture(
    {},
    (x: number, y: number) => y * 0.09,
  )

  const { gate, run } = student.visit
  const steps = [0, 0]
  const landed = [false, false]
  let previous = student.pose(0)

  for (let i = 1; i < 6000; i++) {
    const p = student.pose(i / 40)
    const side = Number(p.returning)

    if (p.distance! > gate - run + 0.4 && p.distance! < gate - 0.5) {
      expect(p.speed).toBeLessThan(1.05)
      expect(Math.abs(p.distance! - previous.distance!) * 40).toBeCloseTo(
        p.speed,
        4,
      )
      steps[side]++
    }
    if (p.distance! > gate - run - 0.6 && p.distance! < gate - run - 0.2) {
      expect(p.speed).toBeGreaterThan(0.65)
      expect(p.speed).toBeLessThan(1.52)
    }
    if (p.seated || (p.waiting && !p.indoor)) landed[side] = true

    previous = p
  }

  expect(Math.min(...steps)).toBeGreaterThan(120)
  expect(landed).toEqual([true, true])
})

it.each([
  [
    (x: number, y: number) => y * 0.09,
    ['上台阶', '下台阶'],
    ['Walking up steps', 'Walking down steps'],
  ],
  [
    (x: number) => Math.max(0, 44 - x) * 0.3,
    ['下台阶', '上台阶'],
    ['Walking down steps', 'Walking up steps'],
  ],
])(
  '中英文标签依据学生的实际升降方向区分入楼和出楼',
  (ground, chinese, english) => {
    const { visitor: student } = visitFixture({}, ground)
    const seen = new Set()

    for (let tick = 0; tick < 400 && seen.size < 2; tick++) {
      const p = student.pose(tick / 4)

      if (p.ramp! < 0.15 || p.ramp! > 0.7) continue

      const side = Number(p.returning)

      expect(selectionStatus(student, p.activity, 'zh', p)).toBe(chinese[side])
      expect(selectionStatus(student, p.activity, 'en', p)).toBe(english[side])
      seen.add(side)
    }

    expect(seen.size).toBe(2)
  },
)

it.each([
  ['数字图书馆', 22, (x: number, y: number) => y * 0.09],
  ['滨湖餐厅', 21, (x: number) => Math.max(0, 44 - x) * 0.3],
])(
  '%s 停止入场时就在脚下的踏步折返，按原来的台阶步速走回街上',
  async (name, close, ground) => {
    const { trafficController } =
      await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

    const { visitor: student } = visitFixture({ name }, ground)
    const sim = trafficController([student])
    const tick = 0.05

    const turn = Array.from({ length: 1500 }, (_, i) => i * tick).find((t) => {
      const p = student.pose(t)

      return !p.returning && p.ramp! > 0.25 && p.ramp! < 0.4
    })!

    expect(turn).toBeDefined()

    const civil = (t: number) => close - 0.25 + (t - turn - tick / 2) / 15
    let p

    for (let i = 0; i <= Math.round(turn / tick); i++)
      [p] = sim.at(i * tick, civil(i * tick))

    assert(p)
    expect(p.returning).toBe(false)

    const onStair = p.distance

    for (let i = 1; i <= Math.round(turn / tick); i++) {
      const t = turn + i * tick
      const [back] = sim.at(t, civil(t))
      const outward = student.pose(turn - i * tick)

      expect(back.returning).toBe(true)
      expect(back.hidden).toBeFalsy()
      expect(back.distance).toBeCloseTo(outward.distance!, 5)
      expect(Math.hypot(back.x - outward.x, back.y - outward.y)).toBeLessThan(
        0.001,
      )
      expect(back.speed).toBeCloseTo(outward.speed, 5)
      expect(back.distance).toBeLessThan(onStair!)
    }
  },
)
