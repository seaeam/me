import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'

function loadCampus(atlas?: Parameters<typeof makeCampus>[2]) {
  const source = readFileSync(
    'public/media/cqupt-campus/campus.geojson',
    'utf8',
  )

  const terrain = readFileSync(
    'src/components/cqupt-campus/data/terrain.csv',
    'utf8',
  )

  return makeCampus(JSON.parse(source), terrain, atlas)
}

it('保留九教的内院和地图记录的六层高度依据', () => {
  const college = requiredFixture(
    loadCampus().buildings.find((place) => place.name === '第九教学楼'),
  )

  expect(college.rings.length).toBe(2)
  expect(college.levels).toBe(6)
  expect(college.height).toBeGreaterThan(12)
})

it('八层住宅和宁静苑一舍的楼板高于门楣，地图原始高度可追溯', () => {
  const { buildings } = loadCampus()

  for (const [id, spacing] of [
    ['way/1336360617', 2.8],
    ['way/1336360619', 3.2],
  ] as const) {
    const p = requiredFixture(buildings.find((b) => b.id === id))

    expect(p.height / p.levels!).toBeCloseTo(spacing)
    expect(p.levels).toBe(8)
    expect(p.mappedHeight).toBe(16)
    expect(p.heightSource).toBe('estimated-storeys')
  }
})

it('地图地标共用米制平面坐标，山地高程在相邻采样点之间连续', () => {
  const campus = loadCampus()
  const centroid = campus.buildings.find((b) => b.name === '数字图书馆')!.center

  expect(centroid[0]).toBeGreaterThan(-210)
  expect(centroid[0]).toBeLessThan(-100)
  expect(centroid[1]).toBeLessThan(-575)
  expect(campus.elevation(-487.5, -925)).toBeCloseTo(
    (campus.samples[0][0] + campus.samples[0][1]) / 2,
  )
  expect(campus.fields.filter((b) => b.name === '太极运动场')).toHaveLength(1)
})

it('风雨操场按公开的两个运动楼层建模，并独立保留场馆估高', () => {
  const source = JSON.parse(
    readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8'),
  )

  const atlas = JSON.parse(
    readFileSync('public/media/cqupt-campus/atlas.geojson', 'utf8'),
  )

  const campus = makeCampus(
    source,
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    atlas,
  )

  const hall = requiredFixture(
    campus.buildings.find((p) => p.name === '风雨操场'),
  )

  expect(hall.sportsFloors).toEqual(['table-tennis', 'basketball'])
  expect(hall.levels).toBe(2)
  expect(hall.heightSource).toBe('satellite')
  expect(hall.height).toBe(atlas.matchedHeights[hall.id])
})

it('信科大楼中文标签不夹英文，并按校方资料能确认的高层建模', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')

  const tower = requiredFixture(
    loadCampus().buildings.find((p) => p.id === 'way/1336751002'),
  )

  expect(placeName(tower, 'zh')).toBe('信科大楼')
  expect(placeName(tower, 'en')).toBe('Information Technology Building')
  expect(tower.levels).toBeGreaterThanOrEqual(20)
  expect(tower.heightSource).toBe('documented-minimum')
})

it('二教南侧的老图书馆和数字图书馆分别标名，旧馆按阅览场所开放', async () => {
  const { placeName, labels } =
    await import('@/components/cqupt-campus/data/landmarks')

  const { venueKind } = await import('@/components/cqupt-campus/data/venues')
  const { buildings } = loadCampus()
  const old = requiredFixture(buildings.find((b) => b.id === 'way/1004917475'))

  const digital = requiredFixture(
    buildings.find((b) => b.name === '数字图书馆'),
  )

  expect(placeName(old, 'zh')).toBe('老图书馆')
  expect(placeName(old, 'en')).toBe('Old Library')
  expect(venueKind(old)).toBe('reading')
  expect(labels).toContain(old.name)
  expect(digital.id).not.toBe(old.id)
})

it('大学城食堂按楼宇标为三层餐饮建筑，滨湖餐厅也使用餐饮用途', async () => {
  const { placeName, labels } =
    await import('@/components/cqupt-campus/data/landmarks')

  const { venueKind } = await import('@/components/cqupt-campus/data/venues')
  const { buildings } = loadCampus()

  const dining = requiredFixture(
    buildings.find((p) => p.id === 'way/1336360620'),
  )

  expect(placeName(dining, 'zh')).toBe('大学城食堂')
  expect(placeName(dining, 'en')).toBe('University Town Dining Hall')
  expect(labels).toContain(dining.name)
  expect(dining.levels).toBe(3)
  expect(dining.heightSource).toBe('published-levels')
  for (const p of [dining, buildings.find((p) => p.name === '滨湖餐厅')]) {
    expect(p!.use).toBe('canteen')
    expect(venueKind(p!)).toBe('lunch')
  }
})

it('腾飞门作为独立地标保存在校前道路旁，中英文名称均可定位', async () => {
  const { placeName, labels } =
    await import('@/components/cqupt-campus/data/landmarks')

  const campus = loadCampus()

  const gate = requiredFixture(
    campus.monuments?.find((p) => p.name === '腾飞门'),
  )

  expect(gate).toBeDefined()
  expect(placeName(gate, 'en')).toBe('Tengfei Gate')
  expect(labels).toContain(gate.name)
  expect(campus.buildings).not.toContain(gate)
  expect(gate.center.every(Number.isFinite)).toBe(true)
})

it('未标校名的各栋房屋有独立的双语位置描述，已标楼名优先', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')
  const missing = loadCampus().buildings.filter((b) => !b.name)

  for (const lang of ['zh', 'en'] as const) {
    const labels = missing.map((b) => placeName(b, lang))

    expect(new Set(labels).size).toBe(missing.length)
    expect(labels.join(' ')).not.toMatch(/undefined/)
  }
})

it('三教、四教和五教是教学区三个独立可定位的教学楼，四教在三教北面、五教在东面', async () => {
  const { placeName, labels, landmarkKeys } =
    await import('@/components/cqupt-campus/data/landmarks')

  const { venueKind } = await import('@/components/cqupt-campus/data/venues')
  const { buildings } = loadCampus()

  const halls = ['第三教学楼', '第四教学楼', '第五教学楼'].map((name) =>
    buildings.find((p) => p.name === name),
  )

  for (const [i, hall] of halls.entries()) {
    expect(hall).toBeDefined()
    expect(placeName(hall, 'en')).toBe('Teaching Building ' + (i + 3))
    expect(labels).toContain(hall!.name)
    expect(venueKind(hall!)).toBe('class')
    expect(hall!.rings.length - 1).toBe(i === 0 ? 2 : 1)
    expect(hall!.teachingFacility).toBe(
      i === 2 ? 'group-classroom' : 'smart-classroom',
    )
  }

  const [three, four, five] = halls

  expect(four!.center[1]).toBeLessThan(three!.center[1])
  expect(five!.center[0]).toBeGreaterThan(four!.center[0])
  expect(new Set(Object.values(landmarkKeys)).size).toBe(labels.length)
})

it('游泳池按校园引导图具名，地标入口和双语卡片使用同一处两池场地', async () => {
  const { labels, placeName } =
    await import('@/components/cqupt-campus/data/landmarks')

  const field = requiredFixture(
    loadCampus().fields.find((p) => p.use === 'swimming'),
  )

  expect(field.basins).toBe(2)
  expect(labels).toContain(field.name)
  expect(placeName(field, 'zh')).toBe('游泳池')
  expect(placeName(field, 'en')).toBe('Swimming Pools')
})

it('游泳场地整平衔接原地形，中央平台与池角之间没有山坡', () => {
  const campus = loadCampus()
  const field = requiredFixture(campus.fields.find((p) => p.use === 'swimming'))
  const height = campus.elevation(...field.center)

  for (const point of field.rings[0]) {
    expect(campus.elevation(...point)).toBeCloseTo(height)
  }

  const far = requiredFixture(
    campus.buildings.find((p) => p.name === '数字图书馆'),
  )

  expect(Math.abs(campus.elevation(...far.center) - height)).toBeGreaterThan(1)
})

it('落在建筑轮廓内的两个公寓楼号可点选，中英文都保留地图编号和来源', async () => {
  const { contains } = await import('@/components/cqupt-campus/kernel/model')
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')

  const source = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const osm = source('campus'),
    atlas = source('atlas')

  const campus = makeCampus(
    osm,
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    atlas,
  )

  for (const [id, node, pt, number] of [
    ['gba/57533', 4925405020, [106.6058532, 29.5337863], 24],
    ['way/1336751024', 4925405722, [106.6057559, 29.5335182], 25],
  ] as const) {
    const matches = [...osm.features, ...atlas.features].filter(
      (f) =>
        f.properties.kind === 'building' &&
        contains(pt, f.geometry.coordinates[0]),
    )

    expect(matches.map((f) => f.id)).toEqual([id])

    const p = requiredFixture(campus.buildings.find((b) => b.id === id))

    expect(p.mapNameNode).toBe(node)
    expect(p.formerNumber).toBe(number)
    expect(placeName(p, 'zh')).toBe('明理苑' + (number - 23) + '舍')
    expect(placeName(p, 'en')).toBe('Mingli Hall ' + (number - 23))
  }
})

it('明理苑与兴业苑沿迎新图的楼序命名，选中的每栋都按学生寝室使用', async () => {
  const { venueKind } = await import('@/components/cqupt-campus/data/venues')
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')

  const data = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    data('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const groups: [string, string, number, string[]][] = [
    [
      '明理苑',
      'Mingli',
      24,
      [
        'gba/57533',
        'way/1336751024',
        'way/1336751025',
        'way/1336751026',
        'way/1336751027',
        'way/1336751028',
        'way/1336751029',
      ],
    ],
    [
      '兴业苑',
      'Xingye',
      17,
      ['way/1336751046', 'way/1336751047', 'way/1336751048', 'way/1336751049'],
    ],
  ]

  for (const [area, english, first, ids] of groups) {
    for (const [i, id] of ids.entries()) {
      const building = requiredFixture(
        campus.buildings.find((b) => b.id === id),
      )

      expect(placeName(building, 'zh')).toBe(area + (i + 1) + '舍')
      expect(placeName(building, 'en')).toBe(english + ' Hall ' + (i + 1))
      expect(building.formerNumber).toBe(first + i)
      expect(venueKind(building)).toBe('dorm')
    }
  }
})

it('宁静苑一至五舍各对应唯一的楼体与迎新图楼号', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')
  const { venueKind } = await import('@/components/cqupt-campus/data/venues')
  const campus = loadCampus()

  for (const [i, id] of [
    'way/1336360619',
    'way/1336360618',
    'way/1206863307',
    'way/1336751006',
    'way/1336751007',
  ].entries()) {
    const name = '宁静苑' + (i + 1) + '舍'
    const matches = campus.buildings.filter((b) => placeName(b, 'zh') === name)

    expect(matches.map((b) => b.id)).toEqual([id])
    expect(matches[0].formerNumber).toBe(i + 8)
    expect(placeName(matches[0], 'en')).toBe('Ningjing Hall ' + (i + 1))
    expect(venueKind(matches[0])).toBe('dorm')
  }
})

it('延生食堂南侧和明理苑七舍以南的四栋公寓都有独立的宿舍名称', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')
  const { venueKind } = await import('@/components/cqupt-campus/data/venues')

  const campus = loadCampus(
    JSON.parse(readFileSync('public/media/cqupt-campus/atlas.geojson', 'utf8')),
  )

  for (const [id, cn, en, number] of [
    ['way/1336751097', '明理苑8舍', 'Mingli Hall 8', 31],
    ['gba/58417', '宁静苑6舍', 'Ningjing Hall 6', 32],
    ['way/1336751098', '宁静苑9舍', 'Ningjing Hall 9', 35],
    ['way/1336751033', '明理苑9舍', 'Mingli Hall 9', 39],
  ] as const) {
    const place = requiredFixture(campus.buildings.find((p) => p.id === id))

    expect(placeName(place, 'zh')).toBe(cn)
    expect(placeName(place, 'en')).toBe(en)
    expect(place.formerNumber).toBe(number)
    expect(venueKind(place)).toBe('dorm')
  }
})

it('重复的茶花园楼号不再指向十一处，已核实的紫竹园住宅保留自己的楼号', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')
  const { venueKind } = await import('@/components/cqupt-campus/data/venues')
  const campus = loadCampus()

  const home = requiredFixture(
    campus.buildings.find((p) => p.id === 'way/1336751067'),
  )

  expect(placeName(home, 'zh')).toBe('紫竹园40幢')
  expect(placeName(home, 'en')).toBe('Zizhu Garden, Building 40')
  expect(home.nameSource).toBe('shuttle-basemap')
  expect(venueKind(home)).toBe('home')

  const unverified = campus.buildings.filter(
    (p) => p.ambiguousName === '茶花园25栋',
  )

  expect(unverified).toHaveLength(10)
  for (const lang of ['zh', 'en'] as const) {
    const names = unverified.map((p) => placeName(p, lang))

    expect(new Set(names).size).toBe(10)
    for (const name of names)
      expect(name).toContain(lang === 'zh' ? '公寓楼' : 'apartment building')
  }

  expect(campus.buildings.some((p) => p.name === '茶花园25栋')).toBe(false)
})

it('校车底图标出的四栋知行苑有各自的中英文楼名和原公寓号', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')
  const { venueKind } = await import('@/components/cqupt-campus/data/venues')

  const { buildings } = loadCampus(
    JSON.parse(readFileSync('public/media/cqupt-campus/atlas.geojson', 'utf8')),
  )

  for (const [id, n, former] of [
    ['gba/57390', 3, 3],
    ['gba/57174', 5, 5],
    ['gba/57204', 7, 15],
    ['gba/57384', 8, 16],
  ] as const) {
    const hall = requiredFixture(buildings.find((p) => p.id === id))

    expect(placeName(hall, 'zh')).toBe('知行苑' + n + '舍')
    expect(placeName(hall, 'en')).toBe('Zhixing Hall ' + n)
    expect(hall.formerNumber).toBe(former)
    expect(hall.nameSource).toBe('shuttle-basemap')
    expect(venueKind(hall)).toBe('dorm')
  }
})

it('楼号待核实的公寓以邻近的已命名住宅作为方位参照', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')
  const { buildings } = loadCampus()
  const west = buildings.find((p) => p.id === 'way/1336751008')
  const south = buildings.find((p) => p.id === 'way/1336751069')

  expect(placeName(west, 'zh')).toContain('茶花园24栋西侧公寓楼')
  expect(placeName(south, 'zh')).toContain('紫竹园40幢南侧公寓楼')
  expect(placeName(south, 'en')).toContain('south of Zizhu Garden, Building 40')
})

it('雨红莲旁的中心食堂按历史轮廓单独点选，两个餐饮楼层共用营业时间', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')

  const { venueKind, venueOpen } =
    await import('@/components/cqupt-campus/data/venues')

  const campus = loadCampus()

  const hall = requiredFixture(
    campus.buildings.find((p) => p.name === '中心食堂'),
  )

  expect(hall).toBeDefined()
  expect(hall.formerWay).toBe(982252508)
  expect(hall.footprintSource).toBe('historical-osm')
  expect(hall.rings[0]).toHaveLength(5)
  expect(placeName(hall, 'en')).toBe('Central Dining Hall')
  expect(hall.levels).toBe(2)
  expect(venueKind(hall)).toBe('lunch')
  expect(venueOpen(12, hall)).toBe(true)
  expect(venueOpen(23, hall)).toBe(false)

  const red = requiredFixture(
    campus.buildings.find((p) => p.name === '重庆邮电大学雨红莲'),
  )

  expect(
    Math.hypot(red.center[0] - hall.center[0], red.center[1] - hall.center[1]),
  ).toBeLessThan(55)
})

it('经管楼在八教与风雨操场之间，可从地标选到六层学院楼', async () => {
  const campus = loadCampus()

  const { landmarkKeys, placeName } =
    await import('@/components/cqupt-campus/data/landmarks')

  const { venueKind } = await import('@/components/cqupt-campus/data/venues')

  const hall = requiredFixture(
    campus.buildings.find((p) => p.name === '经济管理学院'),
  )

  expect(hall).toBeDefined()
  expect(hall.formerWay).toBe(483883671)
  expect(placeName(hall, 'en')).toBe('School of Economics and Management')
  expect(landmarkKeys[hall.name!]).toBeTruthy()
  expect(hall.levels).toBeGreaterThanOrEqual(6)
  expect(venueKind(hall)).toBe('office')

  const gym = requiredFixture(
    campus.buildings.find((p) => p.name === '风雨操场'),
  )

  const teaching = requiredFixture(
    campus.buildings.find((p) => p.name === '第八教学楼'),
  )

  expect(hall.center[0]).toBeGreaterThan(gym.center[0])
  expect(hall.center[0]).toBeLessThan(teaching.center[0])
  expect(hall.rings[0].length).toBeGreaterThan(5)
})

it('体育学院归在风雨操场，选场馆仍显示场馆用途', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')
  const { venueKind } = await import('@/components/cqupt-campus/data/venues')
  const campus = loadCampus()
  const halls = campus.buildings.filter((b) => b.department === '体育学院')

  expect(halls).toHaveLength(1)
  expect(halls[0].name).toBe('风雨操场')
  expect(venueKind(halls[0])).toBe('gym')
  expect(placeName({ name: halls[0].department }, 'en')).toBe(
    'School of Physical Education',
  )
})

it('明理苑一、二、六舍的模型保留外观照片和校方寝室报道能支持的至少六层', () => {
  const atlas = JSON.parse(
    readFileSync('public/media/cqupt-campus/atlas.geojson', 'utf8'),
  )

  const campus = loadCampus(atlas)

  for (const n of [1, 2, 6]) {
    const hall = requiredFixture(
      campus.buildings.find((p) => p.name === '明理苑' + n + '舍'),
    )

    expect(hall.levels).toBeGreaterThanOrEqual(6)
    expect(hall.height).toBeGreaterThanOrEqual(6 * 3)
    expect(hall.levelsSource).toBe('published-minimum')
  }
})

it('校车底图上可逐栋辨认的十三处楼号对应独立轮廓，中文和英文使用同一编号', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')
  const campus = loadCampus()

  const buildings: Coordinate[] = [
    [50, 1336751052],
    [52, 1336751054],
    [55, 1336751061],
    [56, 1336751030],
    [57, 1336751031],
    [58, 1336751032],
    [59, 1336751099],
    [68, 1336751100],
    [69, 1336751101],
    [71, 1336751103],
    [73, 1336751105],
    [77, 1336751109],
    [80, 1336751112],
  ]

  for (const [number, id] of buildings) {
    const place = requiredFixture(
      campus.buildings.find((p) => p.id === 'way/' + id),
    )

    expect(placeName(place, 'zh')).toBe(number + '栋')
    expect(placeName(place, 'en')).toBe('Building ' + number)
    expect(place.nameSource).toBe('shuttle-basemap')
  }

  const terminal = campus.shuttleLines[3][0]

  const destination = requiredFixture(
    campus.buildings.find((p) => p.name === '80栋'),
  )

  expect(terminal.name).toBe('南部校区80栋')
  expect(destination.center[0]).toBeGreaterThan(terminal.center[0])
  expect(destination.center[1]).toBeGreaterThan(terminal.center[1])
})

it('知行苑五舍和八舍的剖面包括门牌外观照片能辨认的三个楼层', () => {
  const { buildings } = loadCampus(
    JSON.parse(readFileSync('public/media/cqupt-campus/atlas.geojson', 'utf8')),
  )

  for (const [name, photo] of [
    ['知行苑5舍', 'zx1.jpg'],
    ['知行苑8舍', 'zx3.jpg'],
  ] as const) {
    const hall = requiredFixture(buildings.find((p) => p.name === name))

    expect(hall.levels).toBe(3)
    expect(hall.levelsSource).toBe('published-minimum')
    expect(hall.storeyPhoto).toBe(photo)
  }
})

it('两个室外田径场的跑道和内场在各自的平台上，与相邻泳池保留独立高程', () => {
  const { fields, elevation } = loadCampus()
  const sports = fields.filter((f) => f.use!.includes('soccer') || f.basins)
  const levels = sports.map((f) => elevation(...f.center))

  expect(sports).toHaveLength(3)
  expect(new Set(levels.map(Math.round)).size).toBe(3)
  for (const [i, field] of sports.entries()) {
    for (const [x, y] of field.rings[0]) {
      for (const t of [0.25, 0.5, 0.75, 1]) {
        const p = field.center.map((v, k) => v + ((k ? y : x) - v) * t)

        expect(elevation(p[0], p[1]), field.name).toBeCloseTo(levels[i], 5)
      }
    }
  }
})

it('风华运动场按校方场馆名称进入地标导航，保留独立英文名', async () => {
  const { labels, placeName } =
    await import('@/components/cqupt-campus/data/landmarks')

  const field = requiredFixture(
    loadCampus().fields.find((p) => p.id === 'way/277744172'),
  )

  expect(placeName(field, 'zh')).toBe('风华运动场')
  expect(placeName(field, 'en')).toBe('Fenghua Stadium')
  expect(labels).toContain(field.name)
})

it('崇文门位于同名站附近，与腾飞门分别定位并显示各自的中英文名', async () => {
  const { placeName, landmarkKeys } =
    await import('@/components/cqupt-campus/data/landmarks')

  const campus = loadCampus()

  const gate = requiredFixture(
    campus.monuments.find((p) => p.name === '崇文门'),
  )

  const first = requiredFixture(
    campus.monuments.find((p) => p.name === '腾飞门'),
  )

  expect(gate).toBeDefined()
  expect(placeName(gate, 'en')).toBe('Chongwen Gate')
  expect(landmarkKeys[gate.name!]).toMatch(/^[A-Z]$/)
  expect(landmarkKeys[gate.name!]).not.toBe(landmarkKeys[first.name!])

  const stop = requiredFixture(
    campus.shuttleLines.flat().find((s) => s.name === gate.name),
  )

  expect(
    Math.hypot(...gate.center.map((n, i) => n - stop.center[i])),
  ).toBeLessThan(35)
})

it.each([
  ['兴业苑1舍', 6, 21],
  ['兴业苑3舍', 5, 21],
  ['宁静苑2舍', 6, 21],
  ['宁静苑3舍', 6, 15],
  ['宁静苑5舍', 4, 6],
  ['明理苑5舍', 4, 21],
  ['明理苑7舍', 6, 21],
])('%s 的剖面覆盖市教委公示中可核实的最高楼层', (name, minimum, page) => {
  const campus = loadCampus(
    JSON.parse(readFileSync('public/media/cqupt-campus/atlas.geojson', 'utf8')),
  )

  const hall = requiredFixture(campus.buildings.find((p) => p.name === name))

  expect(hall.levels).toBe(minimum)
  expect(hall.height / hall.levels!).toBeCloseTo(3.3)
  expect(hall.levelsSource).toBe('published-minimum')
  expect(hall.levelsReference).toMatch(
    'P020220117414927074758.pdf#page=' + page,
  )
})
