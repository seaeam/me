// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'
import { visitFixture } from './visit-fixture'

configure({ colors: {}, locale: 'zh', present() {} })

const { makeBuilding, openSection } = await import('../architecture')

function floors(name) {
  const { place } = visitFixture({ name })
  const b = makeBuilding(place, () => 0)

  openSection(b, true)

  return b.section.floors
}

it('校医院首层集中挂号候诊，各楼层诊室的检查床与诊桌位于隔间内', () => {
  const [ground, ...upper] = floors('校医院')

  expect(ground.getObjectByName('reception')).toBeDefined()
  expect(ground.getObjectByName('waiting-bench')).toBeDefined()
  for (const floor of upper)
    expect(floor.getObjectByName('reception')).toBeUndefined()

  for (const floor of [ground, ...upper]) {
    expect(floor.getObjectByName('consultation-desks')).toBeDefined()
    expect(floor.getObjectByName('exam-couches')).toBeDefined()
    expect(floor.getObjectByName('partitions')).toBeDefined()
  }
})

it('住宅有独立起居角，宾馆保留双床、书桌和行李架', () => {
  const [home] = floors('住宅楼')
  const [hotel] = floors('重邮宾馆')

  expect(home.getObjectByName('living-room')).toBeDefined()
  expect(hotel.getObjectByName('luggage-rack')).toBeDefined()
  for (const floor of [home, hotel]) {
    expect(floor.getObjectByName('study-desks')).toBeDefined()
    expect(floor.getObjectByName('beds')).toBeDefined()
  }
})

it('报到通知注明的三栋学院楼在首层留出专用会议桌和座椅', async () => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('../model')

  const campus = makeCampus(
    JSON.parse(
      readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8'),
    ),
    readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8'),
  )

  for (const name of [
    '自动化学院',
    '网络空间安全与信息法学院',
    '马克思主义学院',
  ]) {
    const place = campus.buildings.find((p) => p.name === name)
    const b = makeBuilding(place, campus.elevation)

    openSection(b, true)

    const [ground, ...upper] = b.section.floors

    const people = b.section.visitors.filter((p) => p.floor === 1)

    expect(
      people.every((p) => b.section.seats.includes(p.seat)),
      name,
    ).toBe(true)
    expect(ground.getObjectByName('meeting-table'), name).toBeDefined()
    expect(upper.every((f) => !f.getObjectByName('meeting-table'))).toBe(true)
  }
})
