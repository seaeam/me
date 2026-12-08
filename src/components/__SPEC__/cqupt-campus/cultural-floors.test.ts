// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import assert from 'node:assert/strict'
import { type Object3D, Box3, Raycaster, Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: (s) => ({ width: s.length * 10 }),
      clearRect() {},
      fillText() {},
    }),
  }),
})

const { makeBuilding, openSection, displayFloor } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const world = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const visits = new Map(
  makeTraffic(world)
    .filter((a) => a.visit)
    .map((a) => [a.visit!.place.id, a.visit]),
)

const cases: [string, string[][]][] = [
  [
    '重庆邮电大学雨红莲',
    [
      ['gallery-spine', 'story-vitrines', 'event-signup', 'viewingExhibit'],
      [
        'fabrication-bench',
        'panel-drying-rack',
        'mounting-bench',
        'packingExhibit',
      ],
    ],
  ],
  [
    '宜伦楼',
    [
      ['tutorial-commons', 'problem-wall', 'graph-board', 'discussingDiagram'],
      ['modelling-studio', 'plotting-bench', 'model-grids', 'plottingResults'],
      ['faculty-suite', 'visiting-room', 'faculty-files', 'reviewingSolution'],
    ],
  ],
  [
    '学术报告厅',
    [
      ['lecture-stage', 'cloakroom', 'poster-reception', 'presentingTalk'],
      ['seminar-suite', 'paper-forum', 'discussion-table', 'discussingPaper'],
      [
        'broadcast-booth',
        'sound-console',
        'rehearsal-studio',
        'checkingAudioLevels',
      ],
    ],
  ],
  [
    '数字图书馆',
    [
      ['loan-hall', 'rfid-return-sorter', 'device-lending', 'checkingInBooks'],
      [
        'digitisation-studio',
        'camera-cradle',
        'overhead-scanner',
        'scanningPages',
      ],
      ['media-theatre', 'listening-booths', 'media-review', 'cueingRecording'],
      [
        'quiet-reading-wing',
        'research-benches',
        'quiet-monitors',
        'readingDatabase',
      ],
    ],
  ],
]

it.each(cases)(
  '%s 整栋和分层共用实际展陈、设备与人物，每层可从楼梯进入',
  (name, levels) => {
    const p = world.buildings.find((p) => p.name === name)!,
      b = makeBuilding(p, world.elevation, visits.get(p.id))

    openSection(b, true)
    assert(b.section)
    expect(b.section.floors).toHaveLength(levels.length)
    for (const [i, parts] of levels.entries()) {
      const floor = b.section.floors[i]

      displayFloor(b, i + 1)
      expect(floor.visible).toBe(true)
      for (const key of parts.slice(0, -1))
        expect(
          floor.getObjectByName(key),
          name + ' ' + (i + 1) + 'F ' + key,
        ).toBeDefined()

      // A wing occupies a room-sized area inside the real shell. Old scattered
      // model desks in a corner should not accidentally satisfy the test.
      floor.updateWorldMatrix(true, true)

      const extent = new Box3()
        .setFromObject(floor.getObjectByName(parts[0])!)
        .getSize(new Vector3())

      expect(Math.max(extent.x, extent.z), parts[0]).toBeGreaterThan(7)

      const focus = b.section.programmeRooms?.[i + 1]

      expect(focus, parts[0] + ' 楼层特写').toBeDefined()

      const center = new Box3()
        .setFromObject(floor.getObjectByName(parts[0])!)
        .getCenter(new Vector3())

      expect(
        contains([center.x, center.z], focus.corners),
        parts[0] + JSON.stringify([center.x, center.z, focus.corners]),
      ).toBe(true)

      const users = b.section.visitors.filter((p) => p.floor === i + 1)
      const seen = new Set()

      for (const person of users)
        for (let t = 0; t < 48; t += 1.2) {
          const pose = positionOccupant(person, b, t, 10)

          if (pose.hidden) continue

          seen.add(pose.detail ?? pose.activity)
          expect(contains([pose.x, pose.y], p.rings[0])).toBe(true)
        }

      expect(seen, parts.at(-1)).toContain(parts.at(-1))
    }

    displayFloor(b, 0)
    expect(b.section.floors.every((f) => f.visible)).toBe(true)
    expect(b.section.climber).toBeDefined()
  },
)

it('数字馆保留可容纳多组读者的阅览区，纸本周转、加工质检、观演和靠窗静读各有专席', () => {
  const place = world.buildings.find((p) => p.name === '数字图书馆')!
  const b = makeBuilding(place, world.elevation, visits.get(place.id))

  openSection(b, true)
  assert(b.section)
  for (const [i, feature] of [
    'collection-islands',
    'proofing-monitors',
    'screening-room',
    'window-carrels',
  ].entries()) {
    const layer = b.section.floors[i]

    expect(layer.getObjectByName(feature), feature).toBeDefined()
    expect(layer.getObjectByName('lift-cabins')).toBeDefined()
    if (i === 3) {
      expect(layer.getObjectByName('reference-ranges')).toBeDefined()
      expect(layer.getObjectByName('reshelving-cart')).toBeDefined()
      expect(layer.getObjectByName('desk-outlets')).toBeDefined()
    }

    const occupied = b.section.visitors.filter((p) => p.floor === i + 1).length

    expect(occupied, feature).toBeGreaterThanOrEqual(26)
  }
})

it('报告厅主场的演讲席至少容纳九十人，两组观众之间留有从后门至讲台的通道', () => {
  const place = world.buildings.find((p) => p.name === '学术报告厅')!
  const b = makeBuilding(place, world.elevation, visits.get(place.id))

  openSection(b, true)
  assert(b.section)

  const audience = b.section.seats.filter(([x, y]) =>
    contains([x, y], b.section!.teachingRoom!),
  )

  expect(audience.length).toBeGreaterThanOrEqual(90)

  const listeners = b.section.visitors.filter(
    (p) =>
      p.floor === 1 && ['listeningToTalk', 'takingNotes'].includes(p.deskTask!),
  )

  expect(listeners.length).toBeGreaterThan(30)
  expect(
    listeners.some(
      (p) => positionOccupant(p, b, 13, 10).detail === 'listeningToTalk',
    ),
  ).toBe(true)
})

it('雨红莲两翼分设志愿物资站和实物模型展台，二层有独立包装线', () => {
  const place = world.buildings.find((p) => p.name === '重庆邮电大学雨红莲')!
  const b = makeBuilding(place, world.elevation)

  openSection(b, true)
  assert(b.section)

  const [ground, upper] = b.section.floors

  const center = (object: Object3D) =>
    new Box3().setFromObject(object).getCenter(new Vector3())

  const model = ground.getObjectByName('campus-diorama')!
  const kit = ground.getObjectByName('volunteer-kit')!

  expect(model).toBeDefined()
  expect(kit).toBeDefined()
  expect(ground.getObjectByName('audio-guide-alcove')).toBeDefined()
  expect(center(model).distanceTo(center(kit))).toBeGreaterThan(20)
  expect(upper.getObjectByName('packing-line')).toBeDefined()
})

it.each([
  ['重庆邮电大学雨红莲', 1, 'viewingExhibit'],
  ['重庆邮电大学雨红莲', 2, 'packingExhibit'],
  ['宜伦楼', 2, 'plottingResults'],
  ['学术报告厅', 1, 'presentingTalk'],
  ['学术报告厅', 3, 'checkingAudioLevels'],
  ['数字图书馆', 1, 'checkingInBooks'],
  ['数字图书馆', 2, 'scanningPages'],
  ['数字图书馆', 3, 'cueingRecording'],
])(
  '%s 第 %i 层的 %s 工位整段步行避开楼梯、展柜和操作台',
  (name, level, detail) => {
    const place = world.buildings.find((p) => p.name === name)!,
      b = makeBuilding(place, world.elevation, visits.get(place.id))

    openSection(b, true)
    assert(b.section)

    const floor = b.section.floors[level - 1],
      hall = floor.getObjectByName('inside')!,
      meshes: Object3D[] = []

    floor.updateWorldMatrix(true, true)
    hall.traverse((o) => {
      if (o.userData.fill) meshes.push(o)
    })

    const actor = b.section.visitors.find(
      (p) =>
        p.floor === level &&
        p.standing &&
        Array.from({ length: 36 }, (_, i) => p.play!(i, 10).detail).includes(
          detail,
        ),
    )!

    expect(actor, detail).toBeDefined()

    const ray = new Raycaster()
    const down = new Vector3(0, -1, 0)
    const base = b.base + floor.position.y
    let last

    for (let i = 0; i < 150; i++) {
      const at = positionOccupant(actor, b, i * 0.22, 10)

      if (last)
        expect(Math.hypot(at.x - last.x, at.y - last.y)).toBeLessThan(0.39)

      last = at
      expect(contains([at.x, at.y], b.section.stairs!.hole)).toBe(false)
      for (const [u, v] of [
        [0, 0],
        [0.21, 0],
        [-0.21, 0],
        [0, 0.21],
        [0, -0.21],
      ]) {
        ray.set(new Vector3(at.x + u, base + 3.25, at.y + v), down)

        const hits = ray.intersectObjects(meshes, false)
        const feet = actor.group.position.y + floor.position.y

        if (detail === 'presentingTalk') {
          expect(feet - base).toBeCloseTo(0.32)

          const stage = hits.find(
            (h) => h.object.parent!.name === 'lecture-stage',
          )

          expect(stage?.point.y).toBeCloseTo(feet, 3)
        }

        const hit = hits.find((h) => h.point.y > feet + 0.16)

        expect(hit?.object.parent!.name, detail + ' ' + i).toBeUndefined()
      }
    }
  },
)
