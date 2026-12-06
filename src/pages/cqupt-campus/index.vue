<script setup>
import { floorProgramme, programmeTitles } from './floor-programmes'
import { culturalFloors } from './cultural-programme'
import {
  computed,
  onMounted,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
} from 'vue'
import { outdoorStudentSample } from './campus-population'
import { sportObservers } from './outdoor-games'
import { makeTraffic } from './simulation'
import { exteriorOnly, venueKind } from './venues'
import { undergraduateHall } from './residence-hours'
import { makeCampus } from './model'
import { worldSeed } from './daily-variation'
import {
  balconyHalls,
  hallRoomSizes,
  mingliRoomSizes,
  zhixingRooms,
} from './residence-room'
import { yardText } from '../post/components/factory-yard/i18n'
import { configure } from '../post/components/factory-yard/platform'
import {
  bindPanel,
  palette,
  present,
} from '../post/components/factory-yard/presentation'
import {
  labels,
  landmarkKeys,
  campusShops,
  placeName,
  siteLabel,
} from './landmarks'
import terrain from './terrain.csv?raw'
import canopy from './cover.txt?raw'

const query = new URLSearchParams(location.search)
const seed = worldSeed(query.get('seed'))

if (query.get('seed') !== seed) {
  const url = new URL(location.href)

  url.searchParams.set('seed', seed)
  history.replaceState(history.state, '', url)
}

const lang = ref(query.get('lang') === 'en' ? 'en' : 'zh')
const showSources = query.has('sources')

const canvas = ref()
const land = ref()
const status = ref('loading')
const active = shallowRef(null)
const landmarks = shallowRef([])
const shuttleLines = shallowRef([])
const shuttleSections = shallowRef(new Map())
const routeNumber = ref(0)
const routeSection = ref(0)
const routeInbound = ref(false)
const stationId = ref('')
const stationPins = shallowRef([])
const routeToggle = ref()

const state = shallowRef({
  clock: '10:00',
  weekday: 4,
  dayType: 'workday',
  paused: false,
  night: false,
  following: false,
})

const figure = shallowRef(null)
const roomSizes = computed(() => hallRoomSizes[active.value?.name])
const balconyHall = computed(() => balconyHalls[active.value?.name])
const zhixingRoom = computed(() => zhixingRooms[active.value?.name])

const welcomeGuide =
  'https://github.com/RedrockTeam/welcome-2019-PC/blob/d890ed7a05814c9fc833a66ae1f9fbdd47815b8e/src/'

const loading = new AbortController()
const zh = computed(() => lang.value === 'zh')
const words = (cn, en) => (zh.value ? cn : en)

const weekdays = [
  ['周一', 'Mon'],
  ['周二', 'Tue'],
  ['周三', 'Wed'],
  ['周四', 'Thu'],
  ['周五', 'Fri'],
  ['周六', 'Sat'],
  ['周日', 'Sun'],
]

const control = (english) => yardText(english, lang.value)

const selectedStops = computed(() => {
  const line = active.value?.fullLine ?? []

  return state.value.inbound ? [...line].reverse() : line
})

const routeStations = computed(() => {
  const stops = shuttleLines.value[routeNumber.value - 1] ?? []

  return routeInbound.value ? [...stops].reverse() : stops
})

const sectionsOnLine = computed(
  () => shuttleSections.value.get(routeNumber.value) ?? [],
)

const activeSection = computed(() => sectionsOnLine.value[routeSection.value])

function sectionLabel(section) {
  const stops = routeInbound.value
    ? [...section.stations].reverse()
    : section.stations

  return stops.map((s) => words(s.name, s.english)).join(' → ')
}

const visibleStops = computed(() => {
  const pins = new Map(stationPins.value.map((p) => [p.id, p]))

  return routeStations.value.flatMap((station, i) => {
    const pin = pins.get(station.id)

    return pin ? [{ ...pin, station, number: i + 1 }] : []
  })
})

function showLine(number, inbound = false, stations) {
  routeNumber.value = Number(number)
  routeInbound.value = inbound
  routeSection.value = Math.max(
    0,
    sectionsOnLine.value.findIndex((s) => s.stations === stations),
  )
  showStop('')
}

function reverseLine() {
  routeInbound.value = !routeInbound.value
  showStop(stationId.value)
}

function leaderStyle(p) {
  const dx = p.left - p.x,
    dy = p.top - p.y

  return {
    left: p.x + 'px',
    top: p.y + 'px',
    width: Math.hypot(dx, dy) + 'px',
    transform: 'rotate(' + Math.atan2(dy, dx) + 'rad)',
  }
}

function showStop(id) {
  stationId.value = id === '' ? '' : Number(id)
  figure.value.showStops(
    routeStations.value,
    stationId.value || undefined,
    routeNumber.value,
    routeInbound.value,
    activeSection.value?.id,
  )
}

function leaveLine() {
  figure.value.showStops([])
  routeToggle.value.focus()
}

function mobileKind(kind) {
  if (kind === 'shuttle') return words('校车', 'Shuttle')
  if (['car', 'van', 'cycle'].includes(kind)) return words('车辆', 'Vehicle')
  if (kind === 'ball') return words('运动器材', 'Sports equipment')

  return words('人物', 'Person')
}

const title = computed(() =>
  words('重庆邮电大学', 'Chongqing University of Posts and Telecommunications'),
)

const featured = computed(() =>
  labels
    .map((name) => landmarks.value.find((p) => p.name === name))
    .filter(Boolean),
)

const heightNote = computed(() => {
  const p = active.value

  if (!p) return ''
  if (p.heightSource === 'estimated-storeys')
    return words(
      `地图标注 ${p.levels} 层、总高 ${p.mappedHeight} 米，折算后每层仅 ${p.mappedHeight / p.levels} 米。剖面保留地图层数，参考历史设计资料按每层 ${p.storeyEstimate} 米绘制，总高估算为 ${p.height} 米。实际楼高待核实。`,
      `The map lists ${p.levels} storeys in ${p.mappedHeight} m, just ${p.mappedHeight / p.levels} m per storey. The cutaway keeps the mapped floor count and uses ${p.storeyEstimate} m per storey from historical design guidance. The resulting ${p.height} m height is an estimate.`,
    )
  if (p.id === 'chunhua-qiushi-square')
    return words(
      '二教和老图书馆之间是春华秋实广场。铺地、草坪和步行通道参照公开卫星影像，银杏与矮台参照 2018 年迎新照片。树位、边界和踏步尺寸为估算。模型在矮台上设计了银杏叶雕塑，台前铺扇形石带，两侧设坐阶。',
      'Chunhua Qiushi Square lies between Teaching Building 2 and the Old Library. Public satellite imagery shows the paving, lawns and walk. A 2018 welcome photograph shows ginkgo trees and a low stepped platform. Tree positions, boundaries and step dimensions are estimated. The model adds a folded ginkgo-leaf sculpture on the platform, fan-shaped bands of stone in front and stepped seating on either side.',
    )
  if (p.id === 'chongwen-gate')
    return words(
      '崇文门是老校门。横廊、双高柱和临街校名参照 2020 年照片绘制。位置依据拍摄方向及崇文门站估算。临街访客窗口、置物台和校内侧返校登记窗的布置为示意。',
      'Chongwen Gate is the old campus entrance. Its canopy, twin piers and street-facing university name follow a 2020 photograph. The camera bearing and the shuttle stop locate the gate approximately. The street-side visitor window, bag shelf and campus-side check-in counter are illustrative.',
    )
  if (p.id === 'tengfei-gate')
    return words(
      '双弧梁、斜柱和三角校徽参考腾飞门的实景照片。位置、跨度和高度为估算。模型在校徽外侧布置导览图和等候椅。',
      'The twin curved beams, inclined pier and triangular crest follow the Tengfei Gate photograph. Placement is estimated from the photograph and public map. The span and height are illustrative. A modelled campus map and bench sit beyond the crest.',
    )
  if (p.heightSource === 'documented-minimum')
    return words(
      `校方资料列有第 ${p.levels} 层的房间，模型画到这一层。横向带窗、端墙窄窗和屋顶挑出的三角桁架参考实景照片。总高度和退台尺寸为估算。`,
      `Published university room numbers extend to floor ${p.levels}, the highest floor shown in the model. The ribbon windows, narrow end-wall windows and projecting roof truss follow a photograph. Overall height and setbacks are estimated.`,
    )
  if (p.name === '重庆邮电大学雨红莲')
    return words(
      '外墙的砖缝、多格窗、挑檐和白字铭牌参考了雨红莲的实景照片。屋脊高度和窗距为估算。',
      'Brickwork, divided windows, overhanging eaves and the white nameplate follow the exterior photograph. Roof pitch and window spacing are estimated.',
    )
  if (p.poolOutlines)
    return words(
      '两座长池各约 50 米 × 25 米，每池按影像中可辨的十条泳道标线绘制。西池比东池略靠北，东池北端另有一处弧形小池。树冠遮挡处的岸线和池岸标高为估算，小池用途待核实。西池南端的双层跳台、训练区浮绳和两个长池北端的出发台均为模拟布置。',
      'The two long pools measure roughly 50 × 25 m in the imagery, with ten visible lane markings apiece. The west pool sits slightly farther north. A separate curved pool lies north of the east pool. Its use is unverified. Deck elevation and edges obscured by trees are estimated. The diving tower and cordoned training area at the south end of the west pool, and the starting blocks at the north ends of both pools, are illustrative additions.',
    )
  if (p.basins)
    return words(
      '两座室外标准游泳池的位置与排列参考校园引导图。池岸标高、尺寸与泳道数为估算。',
      'The campus guide shows two outdoor pools side by side. Deck elevation, pool dimensions and lane counts are estimated.',
    )
  if (p.tennisCenters)
    return words(
      '校车底图在数字图书馆北侧标出中心网球场。卫星影像可辨四片场地，位置和朝向据此估算。单双打场线和球网按国际网联规则绘制。',
      'The shuttle map places Central Tennis Courts north of the Digital Library. Four courts are visible in satellite imagery, which was used to estimate their positions and orientation. Singles and doubles lines and nets follow ITF rules.',
    )
  if (p.use === 'tennis')
    return words(
      '公开地图将这块约 18 米 × 10 米的用地标为网球场。场线和球网的位置待核实。短场对练使用示意的便携矮网。',
      'The public map labels this roughly 18 m × 10 m site as a tennis court. Its markings and net position are unconfirmed. The short-court practice uses an illustrative portable net.',
    )
  if (p.courtsIllustrated)
    return words(
      '公开地图标出桂花篮球场的用地轮廓。模型在轮廓内布置两块标准全场，篮架、标线、场灯、休息长椅和自动售卖机的位置均为示意。',
      'The public map provides the outline of Guihua Basketball Courts. The two regulation courts, baskets, markings, lights, benches and vending machine are illustrative.',
    )
  if (p.courts)
    return words(
      '九块球场的中心取自公开地图。场线和篮架按标准篮球场尺寸绘制，朝向和台面标高为估算。',
      'The nine court centres come from the public map. Court lines and baskets use regulation dimensions. Orientation and terrace elevation are estimated.',
    )
  if (p.events) {
    const stand =
      p.name === '太极运动场'
        ? words(
            '西侧带顶看台分为七个座区，中央主席台后方还有座席。',
            'The covered west stand has seven seating sections, with seats behind the central platform.',
          )
        : words(
            '东侧主席台有顶棚，两翼是露天阶梯看台。',
            'The east stand has a roof over the central platform and open terraces on either side.',
          )

    return (
      stand +
      words(
        '看台排数、座位数和高度为估算。',
        ' Row counts, seat counts and stand heights are estimated. ',
      ) +
      words(
        '田赛项目的位置取自公开地图。投掷圈、沙坑和起跳板参照田径场地规则绘制，朝向与助跑道长度为估算。',
        'The public map locates the field events. Throwing circles, pits and take-off boards follow athletics facility guidelines. Their orientation and the runway lengths are estimates.',
      )
    )
  }
  if (p.kind === 'sport')
    return words(
      '场地轮廓取自公开地图，划线为示意。',
      'Mapped field outline with illustrative markings.',
    )
  if (p.storeyPhoto)
    return words(
      `宿管会外观照片上可辨至少 ${p.levels} 层。模型绘出这 ${p.levels} 层，层高为估算。`,
      `At least ${p.levels} storeys are visible in the residence photograph. The model shows these floors with estimated storey heights.`,
    )
  if (p.name === '明理苑2舍')
    return words(
      '校方报道列有 626 寝室。模型据室号推定至少六层，层高为估算。',
      'The university reports a room numbered 626. The model infers at least six storeys from that number. Storey height is estimated.',
    )
  if (p.levelsSource === 'dining-licence')
    return words(
      '餐饮许可记载莘莘美食城位于兴业苑食堂三楼。模型把热食、冷食和饮品档口布置在共享餐座两侧，店面位置、数量和层高为估算。',
      'The food service licence places Shenshen Food Court on the third floor of Xingye Dining Hall. Hot-food, cold-food and drink stalls flank shared tables in the model. The number and location of stalls and storey heights are estimated.',
    )
  if (p.levelsSource === 'published-minimum')
    return words(
      '公开资料可确认至少 ' +
        p.levels +
        ' 层，模型按这个层数绘制。层高为估算。',
      'Public records confirm at least ' +
        p.levels +
        ' storeys. The model shows that many, with estimated storey heights.',
    )
  if (p.heightSource === 'published-levels')
    return words(
      '模型绘出公开资料可确认的 ' + p.levels + ' 个餐饮楼层，层高为估算。',
      'The model shows ' +
        p.levels +
        ' documented dining floors. Storey heights are estimated.',
    )
  if (p.heightSource === 'levels')
    return words(
      '地图记录 ' + p.levels + ' 层，模型高度按层数估算。',
      'Mapped as ' +
        p.levels +
        ' storeys. Height estimated from the storey count.',
    )
  if (p.heightSource === 'mapped')
    return words(
      '地图标注高度 ' + p.height + ' 米。',
      'Mapped height ' + p.height + ' m.',
    )
  if (p.heightSource === 'satellite')
    return words(
      '卫星模型估高约 ' + Math.round(p.height) + ' 米。',
      'Satellite height estimate of about ' + Math.round(p.height) + ' m.',
    )

  return words(
    '公开地图提供了轮廓，楼高待核实。',
    'Mapped footprint. Building height is unverified.',
  )
})

function floorLabel(n) {
  return words('第 ' + n + ' 层', n + 'F')
}

function bellTime(minutes) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

const selectedProgramme = computed(
  () =>
    state.value.hasProgramme &&
    floorProgramme(active.value?.name, state.value.floorMode),
)

const actions = computed(() => {
  const p = active.value,
    v = state.value

  if (!p) return []
  if (p.lineNumber)
    return [
      [
        words('查看全线站点', 'Show all stops'),
        () => showLine(p.lineNumber, v.inbound, p.stations),
      ],
    ]
  if (p.mobile && v.buildingId && v.visitorFloor && !v.carrier)
    return [
      [
        words('返回楼层', 'Back to floor'),
        () => {
          figure.value.locate(v.buildingId)
          figure.value.showFloor(v.visitorFloor)
        },
      ],
    ]
  if (p.mobile)
    return v.carrier
      ? [
          [
            p.kind === 'ball'
              ? words('查看持球者', 'Select ball carrier')
              : words('查看校车', 'Select shuttle'),
            () => figure.value.locate(v.carrier),
          ],
        ]
      : []
  if (p.kind === 'sport')
    return (v.fieldActivity?.samples ?? []).map(({ id, kind }) => [
      words(...sportObservers[kind]),
      () => figure.value.locate(id),
    ])
  if (!v.venueAction) return []

  const next = (v.floorMode + 1) % (v.levels + 1)
  const culturalFocus = culturalFloors[p.name]?.[v.floorMode - 1]?.focus

  const mainHall =
    p.name === '学术报告厅' && v.floorMode === 1 && v.hasTeachingRoom

  const focus = selectedProgramme.value
    ? programmeTitles[selectedProgramme.value[0]]
    : v.hasProgramme && !mainHall && culturalFocus

  return [
    ...(v.levels > 1
      ? [
          [
            next
              ? words('查看', 'View ') + floorLabel(next)
              : words('整栋剖面', 'Whole building'),
            () => figure.value.showFloor(next),
          ],
        ]
      : []),
    [words('查看内部', 'Look inside'), () => figure.value.inspect()],
    ...(focus
      ? [
          [
            words('查看', 'View ') + words(...focus),
            () => figure.value.inspect('programme'),
          ],
        ]
      : []),
    ...(v.hasDrawingStudio
      ? [
          [
            words('查看 8231 美术教室', 'View art studio 8231'),
            () => figure.value.inspect('studio'),
          ],
        ]
      : []),
    ...(v.computerLabs ?? []).map((number) => [
      words('查看 ' + number + ' 机房', 'View computer lab ' + number),
      () => figure.value.inspect(number),
    ]),
    ...(v.hasTeachingRoom && !v.computerLabs?.length
      ? [
          [
            p.name === '学术报告厅'
              ? words('查看主会场', 'View main auditorium')
              : ['lecture-hall', 'yifu-forum'].includes(p.teachingFacility)
                ? words('查看学术报告厅', 'View lecture hall')
                : p.teachingFacility === 'media-lab'
                  ? words('查看传媒机房', 'View media lab')
                  : words('查看智慧教室', 'View smart classroom'),
            () => figure.value.inspect('classroom'),
          ],
        ]
      : []),
    ...(v.meetingRooms ?? []).map((number) => [
      words('查看 ' + number + ' 会议室', 'View meeting room ' + number),
      () => figure.value.inspect(number),
    ]),
    ...(v.hasShop
      ? [[words('查看超市', 'View shop'), () => figure.value.inspect('shop')]]
      : []),
    ...(v.hasFoodCounter
      ? [
          [
            words('查看一号商铺', 'View Unit 1'),
            () => figure.value.inspect('foodCounter'),
          ],
        ]
      : []),
    ...(v.services?.includes('student-kiosk')
      ? [
          [
            words('查看自助服务终端', 'View student kiosk'),
            () => figure.value.inspect('kiosk'),
          ],
        ]
      : []),
  ]
})

const card = computed(() => {
  const p = active.value,
    v = state.value

  if (!p) return null

  const rows = []

  if (p.kind === 'sport' && v.fieldActivity)
    rows.push([
      words('模拟在场人数', 'People on site'),
      String(v.fieldActivity.total),
    ])
  if (p.mobile) {
    if (v.street) rows.push([words('道路', 'Street'), v.street])
    if (v.nearestStop) {
      const { name, metres } = v.nearestStop

      const distance = metres
        ? words(
            '直线约 ' + metres + ' 米',
            'about ' + metres + ' m away in a straight line',
          )
        : words('直线不足 5 米', 'less than 5 m away in a straight line')

      rows.push([words('最近站点', 'Nearest stop'), name + ' · ' + distance])
    }
    if (v.direction)
      rows.push([words('方向', 'Direction'), control(v.direction)])
    if (v.speed) rows.push([words('速度', 'Speed'), control(v.speed)])
    if (v.visitorFloor)
      rows.push([words('所在楼层', 'Floor'), floorLabel(v.visitorFloor)])
    if (p.matchSide != null)
      rows.push([words('球队', 'Team'), p.matchSide === 0 ? 'A' : 'B'])
    if (v.teamScores)
      rows.push([
        words('比分（A / B）', 'Score (A / B)'),
        v.teamScores.join(' – '),
      ])
    else if (v.score != null)
      rows.push([words('本场得分', 'Points scored'), String(v.score)])
    if (p.kind === 'runner' && v.lap != null)
      rows.push([words('圈数', 'Lap'), String(v.lap)])
    if (v.venue) rows.push([words('地点', 'Place'), v.venue])
    if (v.destination)
      rows.push([
        words('目的地', 'Destination'),
        placeName({ name: v.destination }, lang.value),
      ])

    if (p.lineNumber) {
      const end = selectedStops.value.at(-1)
      const line = words(p.lineNumber + ' 号线', 'Line ' + p.lineNumber)

      rows.push([
        words('线路', 'Route'),
        end
          ? line + words(' · 往' + end.name, ' · towards ' + end.english)
          : line,
      ])

      const stations = v.inbound ? [...p.stations].reverse() : p.stations

      rows.push([
        words('模拟区段', 'Modelled section'),
        stations.map((s) => words(s.name, s.english)).join(' → '),
      ])
    }

    if (v.stopName)
      rows.push([
        v.atStop ? words('本站', 'At') : words('下一站', 'Next stop'),
        v.stopName,
      ])
    if (v.riders != null)
      rows.push([words('车上乘客', 'Passengers on board'), String(v.riders)])
  } else if (!exteriorOnly(p) && v.levels > 1)
    rows.push([
      words('楼层', 'Floors'),
      (v.floorMode > 0
        ? floorLabel(v.floorMode)
        : words('整栋', 'Whole building')) +
        ' · ' +
        words('共 ' + v.levels + ' 层', v.levels + ' floors'),
    ])

  if (selectedProgramme.value)
    rows.push([
      words('本层分区（示意）', 'Illustrated floor layout'),
      words(selectedProgramme.value[1], selectedProgramme.value[2]),
    ])

  if (p.formerNumber)
    rows.push([
      words('原公寓楼号', 'Former building number'),
      words(p.formerNumber + ' 栋', 'Building ' + p.formerNumber),
    ])

  if (v.services?.length && !(v.floorMode > 1)) {
    const serviceNames = {
      water: words('直饮水设备', 'Drinking water'),
      laundry: words('洗衣机和烘干机', 'Washer and dryer'),
      'shared-washroom': words('公共卫浴', 'Communal washroom'),
      'student-kiosk': words('学生自助服务终端', 'Student self-service kiosk'),
    }

    const names = v.services
      .map((service) => serviceNames[service])
      .filter(Boolean)
      .join(words('、', ' · '))

    rows.push([words('首层公共设施', 'Ground-floor facilities'), names])
  }
  if (v.period) {
    const { number, start, end } = v.period

    const label =
      v.venueAction === 'class'
        ? words('本节课', 'Current period')
        : words('下一节', 'Next period')

    rows.push([
      label,
      words('第 ' + number + ' 节', 'Period ' + number) +
        ' · ' +
        bellTime(start) +
        '–' +
        bellTime(end),
    ])
  }

  if (p.id === 'chunhua-qiushi-square')
    rows.push([
      words('位置', 'Location'),
      words(
        '第二教学楼与老图书馆之间',
        'Between Teaching Building 2 and the Old Library',
      ),
    ])

  if (p.basins)
    rows.push([
      words('室外标准泳池', 'Standard outdoor pools'),
      String(p.basins),
    ])

  if (p.poolOutlines) {
    const small = p.poolOutlines.filter((pool) => !pool.lanes).length

    rows.push([
      words('训练跳台（示意）', 'Diving platforms (illustrated)'),
      words('3 米、5 米', '3 m and 5 m'),
    ])

    if (small)
      rows.push([
        words('北侧弧形小池', 'Curved pool to the north'),
        String(small),
      ])
  }

  if (p.events) {
    for (const [type, zh, en] of [
      ['shot_put', '铅球场地', 'Shot put areas'],
      ['long_jump', '跳远场地', 'Long jump areas'],
      ['triple_jump', '三级跳远场地', 'Triple jump areas'],
    ]) {
      const count = p.events.filter((event) => event.type === type).length

      if (count) rows.push([words(zh, en), String(count)])
    }
  }

  if (p.tennisCenters)
    rows.push([
      words('网球场', 'Tennis courts'),
      String(p.tennisCenters.length),
    ])

  if (p.courts)
    rows.push(
      [words('篮球场', 'Courts'), String(p.courts.length)],
      [words('篮筐', 'Baskets'), String(p.courts.length * 2)],
    )

  if (p.department)
    rows.push([
      words('院系', 'School'),
      placeName({ name: p.department }, lang.value),
    ])

  if (p.sportsFloors)
    rows.push(
      [floorLabel(1), words('乒乓球馆', 'Table tennis hall')],
      [
        floorLabel(2),
        words('篮球馆 · 三块球场', 'Basketball hall · three courts'),
      ],
    )

  const administration = p.id === 'new-administration-building'

  for (const [floor, facility] of Object.entries(p.floorFacilities ?? {})) {
    const name =
      facility === 'yifu-meetings'
        ? words('205、211 会议室', 'Meeting rooms 205 and 211')
        : facility === 'drawing-studio'
          ? words('8231 美术教室', 'Art studio 8231')
          : facility === 'meeting-room'
            ? words(administration ? '会议室' : '学院会议室', 'Meeting room')
            : words('学院阅览室', 'Reading room')

    rows.push([floorLabel(Number(floor)), name])
  }

  if (administration)
    rows.push([floorLabel(4), words('教育信息化办公室', 'IT Office')])

  if (p.name === '大学城食堂')
    rows.push([
      words('餐饮', 'Dining'),
      words('千喜鹤美食城', 'Qianxihe Food Court'),
    ])
  if (p.groundDiningUnit === 'burger-counter')
    rows.push([
      words('一楼一号商铺', '1F, Unit 1'),
      words('汉堡王', 'Burger King'),
    ])
  if (p.name === '中心食堂')
    rows.push([
      words('17 号档口', 'Stall 17'),
      words('瑞幸咖啡', 'Luckin Coffee'),
    ])

  if (p.name === '莘莘美食城') {
    rows.push([
      words('所在楼宇', 'Building'),
      words('兴业苑食堂（三楼餐饮）', 'Xingye Dining Hall (food court on 3F)'),
    ])
    rows.push([
      words('兴业苑餐饮', 'Dining in Xingye'),
      words('快乐食间', 'Kuaile Shijian Dining Hall'),
    ])
  }

  const shop = campusShops[p.name]

  if (shop) rows.push([words('配套', 'Shop'), words(...shop.label)])

  const culturalFloor = culturalFloors[p.name]?.[(v.floorMode || 1) - 1]

  if (culturalFloor)
    rows.push([
      v.floorMode
        ? words('本层布局（示意）', 'Illustrated floor layout')
        : words('首层布局（示意）', 'Illustrated ground floor'),
      words(...culturalFloor.layout),
    ])
  else if (v.hasTeachingRoom)
    rows.push([
      p.teachingLevel || p.teachingFacility === 'lecture-hall'
        ? floorLabel(p.teachingLevel ?? 1)
        : words('首层示例', 'Ground-floor example'),
      ['lecture-hall', 'yifu-forum'].includes(p.teachingFacility)
        ? words('学术报告厅', 'Academic lecture hall')
        : p.teachingFacility === 'media-lab'
          ? words('传媒机房', 'Media computer labs')
          : p.teachingFacility === 'group-classroom'
            ? words('分组研讨教室', 'Group discussion classroom')
            : words(
                '智慧黑板、实物展台',
                'Interactive board and document camera',
              ),
    ])

  if (roomSizes.value) {
    const sizes = roomSizes.value

    rows.push([
      mingliRoomSizes[p.name] || balconyHall.value || zhixingRoom.value
        ? words('示例房型', 'Modelled room type')
        : words('房型', 'Room types'),
      zh.value
        ? sizes.map((n) => n + ' 人间').join('、')
        : new Intl.ListFormat('en-GB').format(sizes.map(String)) + ' beds',
    ])
  }

  return {
    kind: p.mobile
      ? mobileKind(p.kind)
      : p.kind === 'sport'
        ? words('运动场地', 'Sports ground')
        : p.kind === 'monument' || p.kind === 'plaza'
          ? words('校园地标', 'Campus landmark')
          : words('校园建筑', 'Campus building'),
    title: placeName(p, lang.value),
    status: v.status,
    rows,
    actions: actions.value.map(([label]) => label),
    canFollow: !!p.mobile,
  }
})

const readout = computed(() => {
  if (status.value !== 'ready')
    return {
      loading: words('加载中', 'loading'),
      empty: words('暂无地物', 'no mapped features'),
      failed: words('加载失败', 'load failed'),
      graphics: words('图形不可用', 'graphics unavailable'),
    }[status.value]

  const p = active.value
  const v = state.value
  const parts = []

  if (v.paused) parts.push(words('已暂停', 'paused'))
  if (routeNumber.value) {
    parts.push(words(routeNumber.value + ' 号线', 'line ' + routeNumber.value))

    const stop = routeStations.value.find((s) => s.id === stationId.value)
    const end = routeStations.value.at(-1)

    if (stop) parts.push(words(stop.name, stop.english))
    if (end) parts.push(words('往' + end.name, 'towards ' + end.english))
  } else if (p) {
    parts.push(placeName(p, lang.value))
    if (v.following) parts.push(words('跟随中', 'following'))
    if (v.floorMode > 0) parts.push(floorLabel(v.floorMode))

    parts.push(card.value.status)
    if (p.kind === 'shuttle' && v.riders != null)
      parts.push(control(v.riders + ' on board'))
  } else {
    const site = featured.value.find((place) => place.id === v.viewId)

    parts.push(
      site
        ? placeName(site, lang.value)
        : v.homeView
          ? words('全校总览', 'campus overview')
          : words('自由视野', 'free view'),
    )
  }
  if (v.zoomRatio) parts.push(v.zoomRatio + '×')

  return parts.filter(Boolean).join(' · ')
})

watch(
  [card, () => state.value.following],
  () => {
    if (!document.getElementById('card')) return

    present('card', card.value)
    present('follow', state.value.following)
  },
  { flush: 'post' },
)

function receiveLocale(event) {
  const { type, locale } = event.data ?? {}

  if (
    event.origin === location.origin &&
    event.source === window.parent &&
    type === 'campus-locale' &&
    (locale === 'en' || locale === 'zh')
  )
    lang.value = locale
}

watch(
  lang,
  () => {
    document.documentElement.lang = zh.value ? 'zh-CN' : 'en'
    document.title = title.value
    figure.value?.setLocale(lang.value)
  },
  { immediate: true },
)

async function readGeometry(file) {
  const response = await fetch('/media/cqupt-campus/' + file + '.geojson', {
    signal: loading.signal,
  })

  if (!response.ok) throw new Error('Map unavailable')

  const data = await response.json()

  if (data.type !== 'FeatureCollection' || !Array.isArray(data.features))
    throw new Error('Invalid map')

  return data
}

async function load() {
  status.value = 'loading'
  try {
    const [osm, atlas] = await Promise.all([
      readGeometry('campus'),
      readGeometry('atlas'),
    ])

    if (!osm.features.length && !atlas.features.length) {
      status.value = 'empty'

      return
    }

    const model = makeCampus(osm, terrain, atlas, seed)

    shuttleLines.value = model.shuttleLines

    const places = [
      ...model.buildings,
      ...model.fields,
      ...model.monuments,
      ...model.plazas.filter((p) => p.name),
    ]

    if (!places.length) {
      status.value = 'empty'

      return
    }

    const seen = new Set()

    landmarks.value = places
      .filter((p) => {
        if (!p.name || seen.has(p.name)) return false

        seen.add(p.name)

        return true
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'zh'))

    const actors = makeTraffic(model)

    const sections = new Map()

    for (const bus of actors) {
      if (!bus.stations) continue
      if (!sections.has(bus.lineNumber)) sections.set(bus.lineNumber, [])

      const line = sections.get(bus.lineNumber)

      if (!line.some((item) => item.stations === bus.stations)) line.push(bus)
    }

    shuttleSections.value = sections

    configure({
      stage: canvas.value.parentElement,
      canvas: canvas.value,
      locale: lang.value,
      colors: palette(),
      textureCanvas: () => document.createElement('canvas'),
      present,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    })

    const { mountCampus } = await import('./view')

    if (loading.signal.aborted) return

    figure.value = mountCampus(
      canvas.value,
      land.value,
      model,
      canopy.trim().split('\n'),
      {
        language: () => lang.value,
        actors,
        onStopPositions: (pins) => {
          stationPins.value = pins
        },
        onCloseStops: () => {
          routeNumber.value = 0
        },
        onState: (value) => {
          state.value = value
        },
        onSelect: (place) => {
          active.value = place
        },
      },
    )
    status.value = 'ready'
  } catch (error) {
    if (!loading.signal.aborted) {
      console.error('Campus scene could not load', error)
      status.value = /webgl/i.test(error?.message ?? '') ? 'graphics' : 'failed'
    }
  }
}

let timePressed

function scrollSites(event) {
  // Leave trackpad swipes, browser zoom and Shift-wheel to the browser.
  if (!event.deltaY || event.deltaX || event.ctrlKey || event.shiftKey) return

  const nav = event.currentTarget
  const previous = nav.scrollLeft

  const unit =
    event.deltaMode === 2
      ? nav.clientWidth
      : event.deltaMode === 1
        ? nav.clientHeight
        : 1

  const right = Math.max(0, nav.scrollWidth - nav.clientWidth)
  const next = Math.max(0, Math.min(right, previous + event.deltaY * unit))

  if (next !== previous) {
    nav.scrollLeft = next
    event.preventDefault()
  }
}

function pressTime(event) {
  timePressed = event.timeStamp
}

function cancelTimePress() {
  timePressed = undefined
}

function changeTime(event) {
  const held = timePressed != null && event.timeStamp - timePressed >= 550

  timePressed = undefined
  if (held || event.shiftKey) figure.value?.cycleDay()
  else figure.value?.skip()
}

onMounted(() => {
  try {
    const stored = localStorage.getItem('factory-yard-theme')

    if (stored === 'dark' || stored === 'light')
      document.documentElement.dataset.theme = stored
  } catch {
    /* Storage can be unavailable in embedded pages. */
  }

  bindPanel((command, value) => {
    if (command === 'action')
      actions.value.find(([label]) => label === value)?.[1]()
    if (command === 'zoomIn') figure.value?.zoomBy(1.4)
    if (command === 'zoomOut') figure.value?.zoomBy(1 / 1.4)
    if (command === 'home') figure.value?.home()
    if (command === 'pause') figure.value?.togglePause()
    if (command === 'cardFollow') figure.value?.toggleFollow()
    if (command === 'palette') figure.value?.updateInk()
    if (command === 'cardClose') figure.value?.clearSelection()
  }, loading.signal)
  window.addEventListener('message', receiveLocale)
  window.addEventListener('blur', cancelTimePress, { signal: loading.signal })
  void load()
})
onBeforeUnmount(() => {
  loading.abort()
  window.removeEventListener('message', receiveLocale)
  figure.value?.dispose()
})
</script>
<template>
  <main>
    <figure aria-labelledby="campus-title">
      <h1 id="campus-title" class="visually-hidden">
        {{ words('重庆邮电大学', 'CQUPT') }}
      </h1>
      <header class="cap campus-caption">
        <span class="hi plate-clock">
          {{ words('图 2', 'Fig 2') }}
          <template v-if="status === 'ready'">
            ·
            <span v-if="state.dayType === 'holiday'"
              >{{ words('节假日', 'Holiday') }} ·
            </span>
            <span v-if="weekdays[state.weekday]">{{
              words(...weekdays[state.weekday]) + ' '
            }}</span><time>{{ state.clock }}</time
            ><span v-if="state.night"> · {{ words('夜间', 'night') }}</span
            ><span v-if="state.weather"> · {{ control(state.weather) }}</span>
          </template>
        </span>
        <nav
          class="sites"
          :aria-label="words('校园地标', 'Campus landmarks')"
          @wheel="scrollSites">
          <button
            ref="routeToggle"
            type="button"
            :disabled="!figure || !shuttleLines.length"
            :aria-label="words('校车站点', 'Shuttle stops')"
            :aria-expanded="Boolean(routeNumber)"
            @click="routeNumber ? leaveLine() : showLine(1)">
            {{ words('校车站点', 'Shuttle stops') }}
          </button>
          <button
            v-for="p in featured"
            :key="p.id"
            :disabled="!figure"
            type="button"
            :title="placeName(p, lang) + ' (' + landmarkKeys[p.name] + ')'"
            :aria-keyshortcuts="landmarkKeys[p.name]"
            :aria-label="placeName(p, lang)"
            :aria-current="state.viewId === p.id"
            @click="figure.locate(p.id, false)">
            {{ siteLabel(p, lang) }}
          </button>
        </nav>
        <div
          v-if="routeNumber"
          class="shuttle-selectors"
          @keydown.esc.stop="leaveLine">
          <select
            :aria-label="words('校车线路', 'Shuttle route')"
            :value="routeNumber"
            @change="showLine($event.target.value)">
            <option v-for="(_, i) in shuttleLines" :key="i" :value="i + 1">
              {{ words(i + 1 + ' 号线', 'Line ' + (i + 1)) }}
            </option>
          </select>
          <select
            :aria-label="words('定位车站', 'Locate stop')"
            :value="stationId"
            @change="showStop($event.target.value)">
            <option value="">{{ words('全线站点', 'All stops') }}</option>
            <option v-for="(s, i) in routeStations" :key="s.id" :value="s.id">
              {{ i + 1 + ' · ' + words(s.name, s.english) }}
            </option>
          </select>
          <button
            type="button"
            :aria-label="words('切换行车方向', 'Reverse direction')"
            @click="reverseLine">
            {{ words('反向', 'Reverse') }}
          </button>
        </div>
        <small v-if="routeNumber" class="shuttle-section" aria-live="polite">
          <template v-if="activeSection">
            {{ words('模拟停靠 ·', 'Simulated stops ·') }}
            <select
              v-if="sectionsOnLine.length > 1"
              v-model.number="routeSection"
              :aria-label="words('模拟停靠区段', 'Simulated service section')"
              @change="showStop(stationId)">
              <option
                v-for="(section, i) in sectionsOnLine"
                :key="section.id"
                :value="i">
                {{ sectionLabel(section) }}
              </option>
            </select>
            <template v-else>{{ sectionLabel(activeSection) }}</template>
          </template>
          <template v-else>{{
            words('本线暂无模拟班次', 'No simulated service on this line')
          }}</template>
        </small>
      </header>
      <div id="stage" class="stage">
        <canvas ref="land" aria-hidden="true" class="land" />
        <canvas
          id="view"
          ref="canvas"
          tabindex="0"
          role="img"
          aria-describedby="campus-readout"
          :aria-label="
            words(
              '重邮校园轴测地图。方向键平移，回车查看画面中心的物件，加减号缩放，0 键总览，空格暂停，N 快进，方括号切换车辆，F 跟随，Esc 关闭详情，数字键定位地标。',
              'Isometric campus map. Arrow keys pan, Enter inspects the centre, plus and minus zoom, and 0 resets. Space pauses, N skips six hours, brackets cycle vehicles, F follows, Escape closes details and numeric keys select landmarks.',
            )
          " />
        <nav
          id="tools"
          class="tools"
          :aria-label="words('地图视野', 'Map view')">
          <button
            id="zoomIn"
            type="button"
            :disabled="!figure"
            :aria-label="words('放大', 'Zoom in')"
            :title="control('Zoom in (+)')">
            <svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>
          </button>
          <button
            id="zoomOut"
            type="button"
            :disabled="!figure"
            :aria-label="words('缩小', 'Zoom out')"
            :title="control('Zoom out (−)')">
            <svg viewBox="0 0 16 16"><path d="M3 8h10" /></svg>
          </button>
          <button
            id="home"
            type="button"
            :disabled="!figure"
            :aria-label="words('总览', 'Reset')"
            :title="control('Reset view (0)')">
            <svg viewBox="0 0 16 16">
              <path d="M2.5 7.5 8 3l5.5 4.5M4 6.5V13h8V6.5" />
            </svg>
          </button>
          <span class="gap"></span>
          <button
            id="pause"
            type="button"
            :disabled="!figure"
            :aria-pressed="state.paused"
            :aria-label="
              state.paused ? words('继续', 'Resume') : words('暂停', 'Pause')
            "
            :title="control(state.paused ? 'Resume (Space)' : 'Pause (Space)')">
            <svg viewBox="0 0 16 16">
              <path
                :d="
                  state.paused ? 'M5 3.5v9l7-4.5z' : 'M5.5 3.5v9M10.5 3.5v9'
                " />
            </svg>
          </button>
          <button
            id="theme"
            type="button"
            :aria-label="words('切换明暗主题', 'Switch theme')"
            :title="control('Light or dark (T)')">
            <svg viewBox="0 0 16 16">
              <circle cx="8" cy="8" r="5" />
              <path d="M8 3a5 5 0 0 0 0 10z" fill="currentColor" />
            </svg>
          </button>
          <button
            id="time"
            type="button"
            :disabled="!figure"
            :aria-label="words('快进六小时', 'Skip six hours')"
            :title="
              words(
                '快进六小时（N） · 长按或 Shift+N 切换日期',
                'Skip six hours (N) · Hold or press Shift+N to switch days',
              )
            "
            @pointerdown="pressTime"
            @pointercancel="cancelTimePress"
            @pointerleave="$event.buttons && cancelTimePress()"
            @contextmenu.prevent
            @click.stop="changeTime">
            <svg viewBox="0 0 16 16">
              <circle cx="8" cy="8" r="5.5" />
              <path d="M8 4.8V8l2.2 1.6" />
            </svg>
          </button>
        </nav>
        <div class="tag hover" id="tagHover" hidden></div>
        <div class="tag" id="tagSel" hidden></div>
        <div class="tag stop" id="tagStop" hidden></div>
        <div v-if="routeNumber" class="shuttle-pins">
          <template v-for="s in visibleStops" :key="s.id">
            <i
              v-if="s.left !== s.x || s.top !== s.y"
              aria-hidden="true"
              :style="leaderStyle(s)"></i>
          </template>
          <button
            v-for="s in visibleStops"
            :key="s.id"
            type="button"
            :aria-label="
              s.number + ' · ' + words(s.station.name, s.station.english)
            "
            :aria-pressed="stationId === s.id"
            :style="{ left: s.left + 'px', top: s.top + 'px' }"
            @click="showStop(s.id)">
            {{ s.number
            }}<span>{{ words(s.station.name, s.station.english) }}</span>
          </button>
        </div>
        <aside
          class="card selection"
          id="card"
          role="region"
          :aria-label="words('选中详情', 'Selection details')"
          hidden>
          <div class="head">
            <span id="cardKind"></span
            ><button
              id="cardClose"
              :aria-label="words('关闭详情', 'Close details')"
              :title="control('Close (Esc)')">
              ×
            </button>
          </div>
          <div class="title" id="cardTitle"></div>
          <div class="status" id="cardStatus" :hidden="!card?.status"></div>
          <div class="bar" id="cardBar" hidden>
            <span></span>
            <div><i></i></div>
          </div>
          <dl id="cardRows" :hidden="!card?.rows.length"></dl>
          <div class="foot" id="cardFoot">
            <button
              id="cardFollow"
              aria-pressed="false"
              :title="control('Follow (F)')">
              {{ control('Follow') }}
            </button>
          </div>
        </aside>
        <p class="note" role="status" v-if="status !== 'ready'">
          <template v-if="status === 'loading'">{{
            words('正在加载校园地图…', 'Loading campus map…')
          }}</template>
          <template v-else-if="status === 'empty'">{{
            words('暂无可展示的校园地物。', 'No mapped campus features.')
          }}</template>
          <template v-else
            >{{
              status === 'graphics'
                ? words(
                    '这幅地图需要 WebGL，请在浏览器中启用。',
                    'This map requires WebGL. Enable it in your browser.',
                  )
                : words('校园地图加载失败。', 'The campus map could not load.')
            }}
            <button type="button" @click="load">
              {{ words('重试', 'Retry') }}
            </button></template
          >
        </p>
      </div>
      <footer class="cap">
        <span class="fine">{{
          control('Drag to pan · scroll to zoom · click anything')
        }}</span>
        <span class="coarse">{{
          control('Drag to pan · pinch to zoom · tap anything')
        }}</span>
        <span class="keyboard-hint">{{
          words(
            '方向键平移 · 加减号缩放 · 回车查看中心物件',
            'Arrows to pan · +/− to zoom · Enter to inspect centre',
          )
        }}</span>
        <div v-if="showSources" class="credits">
          <details open>
            <summary
              :aria-label="
                words('地图署名和模型资料', 'Map credits and sources')
              ">
              © OpenStreetMap · Overture
            </summary>
            <div class="sources">
              <h2>{{ words('模型资料', 'Model sources') }}</h2>
              <p>
                {{
                  words(
                    '重邮 2027 年研究生报考指南列有在校学生约 3.2 万人。按每 50 名在校生取一个步行样本，整幅图共安排约 ' +
                      outdoorStudentSample +
                      ' 名行人分时出行。模型在晚间保留散步和返宿人流，23:00 后陆续减少出行。各时段人数和楼内上座率为模拟值。',
                    'CQUPT’s 2027 graduate admissions guide reports about 32,000 students. The map samples one walker per 50 enrolled students, giving approximately ' +
                      outdoorStudentSample +
                      ' walkers who travel at different times. Evening walks and trips back to the halls continue after dark. Fewer people set out after 23:00. Foot traffic and room occupancy are simulated.',
                  )
                }}
                <a
                  href="https://m.chinakaoyan.com/info/article/id/675403.shtml"
                  >{{ words('研究生报考指南', 'Graduate admissions guide') }}</a
                >
              </p>
              <p>
                {{
                  words(
                    '长按快进按钮或按 Shift+N，可比较同一时刻的 12 月 4 日（工作日）、12 月 5 日（周末）和 1 月 1 日（元旦）。2027 年的假期和调休上班日依照国务院办公厅公布的日期安排，教室在休息日开放自习。',
                    'Hold the time button or press Shift+N to compare the same time on 4 December (workday), 5 December (weekend), or 1 January (New Year’s Day). The 2027 calendar follows the State Council’s public holidays and make-up working days. Classrooms host independent study on days off.',
                  )
                }}
                <a
                  href="https://www.forestry.gov.cn/lyj/1/szxx/20261105/695102.html"
                  >{{ words('2027 年放假安排', '2027 holiday calendar') }}</a
                >
              </p>
              <p>
                {{
                  words(
                    '地图首次打开时会生成世界种子。保留地址中的 seed 参数，重新打开就能重看这个校园同一天的天气、车辆班次和活动安排。换一天，来上课、坐校车或去游泳的人也会变。',
                    'The map generates a world seed on your first visit. Keep the seed in the address to replay that campus’s weather, traffic and activities on the same date. On another day, a different mix of people comes to class, takes the shuttle or goes swimming.',
                  )
                }}
              </p>
              <p v-if="active?.name === '宜伦楼'">
                {{
                  words(
                    '学校教师主页列有宜伦楼 304 办公室。剖面据数统学院的教学工作设置答疑桌、草图板和办公区，位置与陈设均为示意。',
                    'A faculty profile lists an office in Room 304 of Yilun Building. The consultation tables, graph boards and offices illustrate the work of the mathematics and statistics faculty. Their positions and furnishings are simulated.',
                  )
                }}
                <a
                  href="https://faculty.cqupt.edu.cn/lizhenkun/zh_CN/index.htm"
                  >{{ words('数统学院教师主页', 'Faculty profile') }}</a
                >
              </p>
              <p v-if="active?.name === '重庆邮电大学雨红莲'">
                {{
                  words(
                    '校报记载了雨红莲广场的志愿活动。楼内的登记桌、可移动展板和活动手册用于模拟一次校园展览。',
                    'The university newspaper records volunteer activities on Yuhonglian Square. The indoor sign-in desk, movable panels and programmes are set up for a fictional campus exhibition.',
                  )
                }}
                <a
                  href="https://xcb.cqupt.edu.cn/__local/F/FC/87/FBCF921DBDE7C2594220EEC815C_FAC598A9_1B5663.pdf#page=3"
                  >{{ words('校报活动报道', 'University newspaper') }}</a
                >
              </p>
              <p v-if="active?.name === '数字图书馆'">
                {{
                  words(
                    '本科教学质量报告记载校图书馆系统使用 RFID 管理馆藏。剖面将自助借还、电子文献检索和有声资料安排在不同区域，席位数量和设备位置为示意。',
                    'The university teaching quality report describes RFID use across the university library system. The cutaway illustrates separate areas for self-service loans, electronic journals and audio materials. Equipment locations and seat counts are simulated.',
                  )
                }}
                <a
                  href="https://www.cqupt.edu.cn/__local/6/77/35/030BC5BB3EB8D927D67ABDA31ED_023C1745_1C0152.pdf?e=.pdf#page=12"
                  >{{
                    words(
                      '本科教学质量报告',
                      'Undergraduate teaching quality report',
                    )
                  }}</a
                >
              </p>
              <p v-if="active?.fullLine">
                <strong>{{
                  words(
                    active.lineNumber + ' 号线全线站序',
                    'Line ' + active.lineNumber + ' stops',
                  )
                }}</strong>
                {{
                  selectedStops.map((s) => words(s.name, s.english)).join(' → ')
                }}
              </p>
              <p v-if="active && !active.mobile">
                {{ heightNote }}
                <template v-if="active.id === 'chunhua-qiushi-square'">
                  <a
                    href="https://github.com/RedrockTeam/welcome2018/blob/5abad33ad65173b4cd002b48cb656d75b3ef59fc/pc/img/3.629af94b.png"
                    >{{
                      words('红岩网校广场实景', 'Redrock welcome photograph')
                    }}</a
                  >
                  ·
                  <a href="https://www.sohu.com/a/253741345_742223">{{
                    words(
                      '重邮青年的广场导览',
                      'Campus youth guide to the square',
                    )
                  }}</a>
                  ·
                  <a
                    href="https://www.arcgis.com/apps/mapviewer/index.html?layers=10df2279f9684e4a9f6a7f08febac2a9&amp;center=106.60272,29.53451&amp;level=19"
                    >{{
                      words('广场卫星影像', 'Overhead imagery of the square')
                    }}</a
                  >
                </template>
                <template v-if="active.storeyPhoto">
                  <a
                    :href="
                      welcomeGuide +
                      'assets/img/Strategy/xueshengsushe/' +
                      active.storeyPhoto
                    "
                    >{{ words('楼栋实景照片', 'Building photograph') }}</a
                  >
                </template>
                <template v-if="active.storeyReference">
                  <a :href="'https://www.openstreetmap.org/' + active.id">{{
                    words('地图原始标注', 'Original map record')
                  }}</a>
                  ·
                  <a :href="active.storeyReference">{{
                    words('层高估算参考', 'Storey height reference')
                  }}</a>
                </template>
                <a
                  v-if="active.levelsReference"
                  :href="active.levelsReference"
                  >{{
                    words('市教委公寓记录', 'Municipal residence records')
                  }}</a
                >
              </p>
              <p v-if="active?.ambiguousName">
                {{
                  words(
                    '原地图把多栋公寓都标为“' +
                      active.ambiguousName +
                      '”。这栋楼的门牌号待核实，图中用附近地标和方位区分。',
                    'Several apartment buildings share the map label “' +
                      placeName({ name: active.ambiguousName }, 'en') +
                      '”. The building number is unconfirmed. Its label here gives the direction from a nearby landmark.',
                  )
                }}
                <a :href="'https://www.openstreetmap.org/' + active.id">{{
                  words('查看原地图标注', 'Original map label')
                }}</a>
              </p>
              <p v-if="active?.nameSource === 'shuttle-basemap'">
                {{
                  words(
                    '楼号取自掌上重邮校车底图，按建筑轮廓、相邻道路和楼栋排列配对。底图未标注测绘日期。',
                    'Building numbers follow the Handheld CQUPT shuttle map. Outlines, adjacent streets and the order of buildings were used to match its labels. The map does not give a survey date.',
                  )
                }}
                <a
                  href="https://cdn.redrock.team/schoolbus/33c404bc3634b1c266c74e3a8753e2df.png"
                  >{{ words('查看校车底图', 'Shuttle base map') }}</a
                >
              </p>
              <p v-if="active?.formerNumber">
                {{
                  words(
                    '苑名和原公寓楼号据红岩网校 2019 级迎新地图，按相邻楼栋的排列与公开轮廓配对。',
                    'Residence names and former building numbers follow the 2019 Redrock welcome map. Their order was matched to the mapped footprints.',
                  )
                }}
                <a
                  href="https://github.com/RedrockTeam/welcome-2019-PC/blob/d890ed7a05814c9fc833a66ae1f9fbdd47815b8e/src/assets/img/Map/map.jpg"
                  >{{ words('查看迎新地图', 'Welcome map') }}</a
                >
                <span v-if="active.mapNameNode"> · </span>
                <a
                  v-if="active.mapNameNode"
                  :href="
                    'https://www.openstreetmap.org/node/' + active.mapNameNode
                  "
                  >{{ words('查看原地图标注', 'Original map label') }}</a
                >
              </p>
              <p v-if="active?.footprintSource === 'historical-osm'">
                {{
                  words(
                    '食堂的位置与迎新地图一致。外墙沿用 2021 年地图轮廓，改造后的边界和餐位布置待核实。',
                    'The location agrees with the welcome map. The exterior follows the 2021 footprint. The outline after renovation and the seating layout remain unverified.',
                  )
                }}
                <a
                  :href="
                    'https://www.openstreetmap.org/way/' +
                    active.formerWay +
                    '/history'
                  "
                  >{{ words('历史轮廓', 'Historical footprint') }}</a
                >
                ·
                <a
                  href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202508/t20250819_14913828.html"
                  >{{ words('餐饮许可', 'Food service licence') }}</a
                >
                ·
                <a
                  href="https://cq.cri.cn/n/20260928/af65329d-687d-48e5-8e36-6ce0a0b8e983.html"
                  >{{ words('二楼活动报道', 'Second-floor event') }}</a
                >
              </p>
              <p v-if="active?.footprintSource === 'overture-reconstruction'">
                {{
                  words(
                    '楼名与历史地图核对，外墙按公开楼翼轮廓补绘。楼翼之间的连接和局部边界为估算。',
                    'The name follows the historical map. The exterior follows mapped wings, with estimated connections and local boundaries.',
                  )
                }}
                <a
                  :href="
                    'https://www.openstreetmap.org/way/' +
                    active.formerWay +
                    '/history'
                  "
                  >{{ words('这栋楼的历史地图', 'Building map history') }}</a
                >
              </p>
              <p v-if="active?.id === 'new-administration-building'">
                {{
                  words(
                    '新行政楼位于数字图书馆旁。学校公告记载一楼设有会议室，教育信息化办公室位于四楼。剖面将办事大厅设在一层入口，二、三层分别模拟档案办理和项目会商。两栋楼的分界及各室尺寸为估算。',
                    'The New Administration Building adjoins the Digital Library. University records place a meeting room on the ground floor and the IT office on the fourth. The model places a public service hall at the entrance, records services on the second floor and project meeting rooms on the third. The wing boundary and room dimensions are estimates.',
                  )
                }}
                <a href="https://cykkgs.cqupt.edu.cn/article/42">{{
                  words('一楼会议室依据', 'Ground-floor meeting room')
                }}</a>
                ·
                <a href="https://xxb.cqupt.edu.cn/">{{
                  words('四楼办公地点', 'Fourth-floor office')
                }}</a>
              </p>
              <p
                v-if="
                  active?.floorFacilitiesSource === '2022-graduate-registration'
                ">
                {{
                  words(
                    '2022 级研究生报到通知记载了这栋楼的首层会议室。模型中的桌椅和会议室在楼层内的位置为示意。',
                    'The 2022 graduate registration notice lists a ground-floor meeting room in this building. Its furniture and position on the floor are illustrative.',
                  )
                }}
                <a
                  href="https://www.chinakaoyan.com/info/article/id/468091.shtml"
                  >{{
                    words('研究生报到通知', 'Graduate registration notice')
                  }}</a
                >
              </p>
              <p v-if="active?.name === '经济管理学院'">
                {{
                  words(
                    '五楼会议室见学院 2026 年活动报道，六楼阅览室见 2022 级研究生报到通知。房间在本层的位置和家具摆放为示意。',
                    'A 2026 university report places the meeting room on 5F. The 2022 graduate registration notice lists the reading room on 6F. Their positions on each floor and the furniture arrangements are illustrative.',
                  )
                }}
                <a href="https://jgxy.cqupt.edu.cn/info/1013/22791.htm">{{
                  words('学院活动报道', 'School event report')
                }}</a>
                ·
                <a
                  href="https://www.chinakaoyan.com/info/article/id/468091.shtml"
                  >{{
                    words('研究生报到通知', 'Graduate registration notice')
                  }}</a
                >
              </p>
              <p
                v-if="
                  state.services?.length ||
                  active?.use === 'canteen' ||
                  campusShops[active?.name]
                ">
                <template v-if="state.services?.length">{{
                  words(
                    '学校入学指南列有直饮水设备，学生公寓另配自助洗衣机和烘干机。模型在首层示意其摆放位置和数量。',
                    'The student guide lists drinking-water dispensers and self-service washers and dryers in student housing. Their number and ground-floor placement are illustrative.',
                  )
                }}</template>
                <template v-if="active?.name === '莘莘美食城'"
                  >{{
                    words(
                      '入学指南记载新世纪超市位于兴业苑食堂一楼。店面位置、面积和货架排列为示意，营业时段按模型中的楼宇作息模拟。',
                      'The student guide places New Century Supermarket on the ground floor of Xingye Dining Hall. Its footprint, position and shelving are illustrative. Opening hours follow the simulated building schedule.',
                    )
                  }}
                  <a
                    href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202509/t20250904_14968259.html"
                    >{{
                      words(
                        '兴业苑食堂三楼餐饮许可',
                        'Third-floor food service licence',
                      )
                    }}</a
                  >
                  ·
                </template>
                <template v-else-if="active?.name === '滨湖餐厅'">
                  {{
                    words(
                      '滨湖餐厅启用时，校方介绍这里兼供就餐、休闲和学习。剖面把便利店放在一楼，二楼设卡座，三楼设学习长桌。楼层安排和陈设为示意。',
                      'When Binhu Dining Hall opened, the university described it as a place to eat, relax and study. The cutaway places the shop on the ground floor, booth seating on the second and study counters on the third. The floor assignments and furnishings are illustrative.',
                    )
                  }}
                  <a href="https://cbgc.scol.com.cn/news/5435030">{{
                    words('餐厅启用报道', 'Dining hall opening report')
                  }}</a>
                  ·
                </template>
                <template v-else-if="active?.name === '大学城食堂'">{{
                  words(
                    '指南把晶星超市列在二、三楼之间。模型将店面接在楼梯的半层平台，店铺尺寸和陈设为示意。',
                    'The guide places Jingxing Market between the second and third floors. The model connects it to the stair landing. Its dimensions and fittings are illustrative.',
                  )
                }}</template>
                <template v-else-if="active?.name === '明理苑8舍'">{{
                  words(
                    '指南把学惠GO超市列在一楼。店面在模型中朝向入口大厅，具体位置、尺寸和陈设为示意。',
                    'The guide places Xuehui GO Market on the ground floor. The model faces the shop toward the lobby. Its position, dimensions and fittings are illustrative.',
                  )
                }}</template>
                <a
                  href="https://app.gaokaozhitongche.com/newsguide/h/rgxn5p6N"
                  >{{
                    words(
                      '2026 新生入学指南 · 校园生活服务',
                      'Campus services in the 2026 student guide',
                    )
                  }}</a
                >
              </p>
              <p v-if="active?.groundDiningUnit === 'burger-counter'">
                {{
                  words(
                    '2026 年 9 月公示的餐饮许可将汉堡王列在大学城食堂一楼一号商铺。点餐和取餐柜台、备餐台及通道的位置和尺寸为示意。',
                    'A food service licence published in September 2026 lists Burger King in Unit 1 on the ground floor. The positions and dimensions of the order counter, pickup counter, prep bench and aisles are illustrative.',
                  )
                }}
                <a
                  href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202609/t20260903_16024320.html"
                  >{{
                    words('一号商铺餐饮许可', 'Unit 1 food service licence')
                  }}</a
                >
              </p>
              <p v-if="active?.name === '莘莘美食城'">
                {{
                  words(
                    '餐饮许可将快乐食间列在兴业苑，所在楼层待核实。',
                    'The food service licence places Kuaile Shijian in Xingye. Its floor has yet to be confirmed.',
                  )
                }}
                <a
                  href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202508/t20250807_14884677.html"
                  >{{
                    words(
                      '快乐食间餐饮许可',
                      'Kuaile Shijian food service licence',
                    )
                  }}</a
                >
              </p>
              <p v-if="active?.name === '中心食堂'">
                {{
                  words(
                    '瑞幸咖啡的餐饮许可地址为中心食堂 17 号档口，所在楼层待核实。',
                    'The food service licence lists Luckin Coffee at stall 17 in Central Dining Hall. Its floor has yet to be confirmed.',
                  )
                }}
                <a
                  href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202509/t20250928_15049743.html"
                  >{{
                    words('17 号档口餐饮许可', 'Stall 17 food service licence')
                  }}</a
                >
                {{
                  words(
                    '2021 年，中心食堂二楼曾举办厨艺劳动技能示范。模型据此搭设示范灶和备料桌。',
                    'In 2021 the second floor hosted a cooking skills demonstration. The model recreates the activity with a hob and a preparation table.',
                  )
                }}
                <a
                  href="https://jjc.cqupt.edu.cn/__local/C/02/95/B6C7DCBB11812B404BC15AFEBA9_0318DC07_62F0F.pdf#page=15"
                  >{{
                    words(
                      '学校劳动教育资料',
                      'University report on practical education',
                    )
                  }}</a
                >
              </p>
              <p v-if="state.services?.includes('student-kiosk')">
                {{
                  words(
                    '2023 年信息化服务指南在这栋楼列有学生自助服务终端，可打印成绩单和学籍证明。模型在首层大厅画出一台，机型、尺寸和摆位为示意，现状待核实。',
                    'The 2023 IT guide lists a student kiosk here for printing transcripts and enrolment certificates. The model shows one in the ground-floor lobby. Its design, dimensions and position are illustrative. The current installation is unverified.',
                  )
                }}
                <a href="https://www.yikaochacha.com/chongqing/7411104.html">{{
                  words('2023 级信息化服务指南', '2023 student IT guide')
                }}</a>
              </p>
              <p v-if="active && venueKind(active) === 'class'">
                {{
                  words(
                    '节次时间取自掌上重邮课表，模拟从周五上午开始。连堂之间的十分钟短休，学生留在座位上。午休时，大部分学生沿过道离开，下午课前陆续回座。周末以自习为主，晚间开放的教室较少。楼层排课和人数为示意。',
                    'Bell times follow the CyxbsMobile timetable. The simulation starts on Friday morning. Students stay seated through the ten-minute breaks between paired lessons. Most leave for lunch and walk back to their seats before afternoon classes. Weekends are for independent study, and fewer classrooms open in the evening. Floor schedules and attendance are illustrative.',
                  )
                }}
                <a
                  href="https://github.com/RedrockMobile/CyxbsMobile/blob/a811a37fc633383318faab6710f7284597886a68/cyxbs-pages/course/api/src/commonMain/kotlin/com/cyxbs/pages/course/api/CourseUtils.kt#L25-L57"
                  >{{ words('查看节次时间', 'Timetable source') }}</a
                >
                ·
                <a
                  href="https://www.cqupt.edu.cn/__local/6/77/35/030BC5BB3EB8D927D67ABDA31ED_023C1745_1C0152.pdf?e=.pdf#page=13"
                  >{{
                    words(
                      '校方对空闲教室开放的说明',
                      'University report on access to unused classrooms',
                    )
                  }}</a
                >
              </p>
              <p v-if="active && venueKind(active) === 'lunch'">
                {{
                  words(
                    '模拟食堂从 06:30 开始备餐，先开供餐台灯，07:00 开门时再开餐桌上方的吊灯。早、中、晚餐时各窗口供餐，两餐之间每层保留一个供餐窗口，其余人员备餐。20:45 开始收拾柜台，21:00 熄灯。灯具、窗口位置和排班为示意。',
                    'In the simulation, preparation starts at 06:30 under the counter lights. The lights above the dining tables come on when the hall opens at 07:00. All counters serve at mealtimes. Between meals, one counter per dining floor stays open while the other staff prepare food. Cleanup starts at 20:45 and the lights go out at 21:00. Light fittings, counter positions and shifts are illustrative.',
                  )
                }}
              </p>
              <p v-if="active && venueKind(active) === 'reading'">
                {{
                  words(
                    '共用阅览桌两侧各坐两人，中央设桌灯，桌边留出取书通道。家具数量和摆位为示意。模拟开馆前一刻钟开始亮灯，07:00 接待读者，22:00 闭馆熄灯。实际开放时间待核实。',
                    'Shared reading tables seat two readers on each side, with a central light and an aisle to the shelves. Fittings, furniture counts and positions are illustrative. In the simulation, lights start coming on at 06:45, readers enter at 07:00 and the lights go out at closing time at 22:00. Current library hours await verification.',
                  )
                }}
              </p>
              <p v-if="active?.events">
                <a :href="'https://www.openstreetmap.org/' + active.id">{{
                  words('运动场地图', 'Stadium map')
                }}</a>
                ·
                <a
                  href="https://worldathletics.org/about-iaaf/documents/technical-information"
                  >{{
                    words(
                      '世界田联场地手册',
                      'World Athletics facilities manual',
                    )
                  }}</a
                >
              </p>
              <p v-if="active?.tennisCenters">
                <a
                  href="https://cdn.redrock.team/schoolbus/33c404bc3634b1c266c74e3a8753e2df.png"
                  >{{ words('校车底图', 'Campus shuttle map') }}</a
                >
                ·
                <a
                  href="https://www.arcgis.com/apps/mapviewer/index.html?layers=10df2279f9684e4a9f6a7f08febac2a9&amp;center=106.60266,29.53857&amp;level=19"
                  >{{ words('场地影像', 'Court imagery') }}</a
                >
                ·
                <a
                  href="https://www.itftennis.com/media/7221/2026-rules-of-tennis-english.pdf"
                  >{{ words('国际网联场地规则', 'ITF court rules') }}</a
                >
              </p>
              <p v-else-if="active?.use === 'tennis'">
                <a :href="'https://www.openstreetmap.org/' + active.id">{{
                  words('查看场地轮廓', 'Mapped field outline')
                }}</a>
              </p>
              <p v-if="active?.courtCenters">
                {{
                  words(
                    '公开地图在场地内分别标注了九块室外篮球场，每块有两个篮筐。模型按 28 米 × 15 米的全场布线，篮圈距场面 3.05 米。场边高杆灯的位置和开灯时段为模拟。晚间收场后，队员离开球场再熄灯。',
                    'The public map marks nine outdoor courts, each with two baskets. The model uses a 28 m × 15 m playing area with the rims 3.05 m above the surface. Pole positions and lighting hours are illustrative. After evening play ends, the lights stay on until the players leave the courts.',
                  )
                }}
                <a href="https://www.openstreetmap.org/way/635792847">{{
                  words('球场位置', 'Court locations')
                }}</a>
                ·
                <a href="https://www.openstreetmap.org/node/14325414229">{{
                  words('单场记录', 'Individual court record')
                }}</a>
                ·
                <a
                  href="https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2024-v10a.pdf"
                  >{{ words('国际篮联场地规则', 'FIBA court rules') }}</a
                >
              </p>
              <p v-if="active?.standRoof">
                {{
                  words(
                    '西看台顶棚的四角按卫星影像定位，南北长约 145 米，东西宽约 23 米。后檐临池边道路，座席和主席台面向跑道。',
                    'The west stand roof spans about 145 m north to south and 23 m across, based on its four corners in the imagery. The rear eave faces the road beside the pools. The seats and central platform face the track.',
                  )
                }}
                <a
                  href="https://www.arcgis.com/apps/mapviewer/index.html?layers=10df2279f9684e4a9f6a7f08febac2a9&amp;center=106.60533,29.53575&amp;level=19"
                  >{{
                    words('太极西看台卫星影像', 'Taiji west stand imagery')
                  }}</a
                >
              </p>
              <p v-if="active?.basins">
                {{
                  words(
                    '模拟开放时段为 07:00 至 21:00。两个长池各有学生分道往返，阵雨或闭场前会先游到池端休息。',
                    'In the simulation the pools open from 07:00 to 21:00. Students swim laps in separate lanes and stop at the end wall before showers or closing time.',
                  )
                }}
                <template v-if="active.poolOutlines">
                  {{
                    words(
                      '长池两端的转身横线长 1 米，距池端 2 米，参照世界泳联的标线规则。',
                      'The model follows World Aquatics lane markings, with a 1 m crossbar 2 m from each end wall.',
                    )
                  }}
                  <a
                    href="https://www.arcgis.com/apps/mapviewer/index.html?layers=10df2279f9684e4a9f6a7f08febac2a9&amp;center=106.60482,29.53625&amp;level=19"
                    >{{ words('泳池卫星影像', 'Pool imagery') }}</a
                  >
                  ·
                  <a
                    href="https://resources.fina.org/fina/document/2025/06/26/330175ce-12b8-42e1-84bf-65cb5ed063e0/Competition-Regulations_June-2025_Clean-updated-25.06.2025-.pdf#page=92"
                    >{{
                      words(
                        '世界泳联泳道标线规则',
                        'World Aquatics lane markings',
                      )
                    }}</a
                  >
                  ·
                </template>
                <a
                  href="https://www.siemenscup-cimc.org.cn/uploadEditor/202306_2708/file/20230621/【竞赛通知】教育部2023年第十七届CIMC“西门子杯”中国智能制造挑战赛全国初赛西部五赛区（重庆邮电大学）竞赛通知6382296749292190751733177.pdf#page=5"
                  >{{ words('赛事校园引导图', 'Tournament campus map') }}</a
                >
                ·
                <a href="https://www.gccrcjob.com/detailsgc.aspx?aid=6749">{{
                  words('体育学院设施简介', 'Sports department facilities')
                }}</a>
              </p>
              <p v-if="active?.sportsFloors">
                {{
                  words(
                    '校方记录了一楼乒乓球馆、二楼篮球馆。体育学院简介列有三块篮球场。球台数量、场地朝向、层高和训练区位置为估算。',
                    'University records place table tennis on the ground floor and basketball upstairs. The sports department lists three basketball courts. Table count, court orientation, storey heights and training area locations are estimated.',
                  )
                }}
                <a
                  href="https://www.chinakaoyan.com/info/article/id/468091.shtml"
                  >{{
                    words('校方报到通知', 'University registration notice')
                  }}</a
                >
                ·
                <a href="https://www.gccrcjob.com/detailsgc.aspx?aid=6749">{{
                  words('体育学院设施简介', 'Sports department facilities')
                }}</a>
                ·
                <a href="https://cq.weather.com.cn/zt/tqzt/1962901.shtml">{{
                  words('体育学院与场馆位置', 'School and hall location')
                }}</a>
              </p>
              <p v-if="active?.floorFacilities?.[2] === 'drawing-studio'">
                {{
                  words(
                    '2025 年学校专升本考查通知将动画专业的素描考场设在八教 8231，要求考生自带四开画板或画夹。模型按房号将教室放在二楼。房间在楼层内的位置、画架和画凳的数量、静物台的摆放均为示意。',
                    'The university’s 2025 transfer admissions notice assigned the animation drawing exam to room 8231 and asked candidates to bring a board or portfolio for quarter-sheet paper. The model infers the second floor from the room number. The room’s position on that floor, the number of easels and stools, and the placement of the still-life table are illustrative.',
                  )
                }}
                <a href="https://www.hlsok.com/cq/news/72030.html">{{
                  words(
                    '2025 年素描考场通知（转载）',
                    '2025 drawing exam notice (reprint)',
                  )
                }}</a>
              </p>
              <p v-if="active?.teachingFacility === 'media-lab'">
                {{
                  words(
                    '2026 年学校复试公告列出八教三楼的三间传媒机房，房号为 8321、8331 和 8332。模型为每个座位配置一台电脑，房间在楼层内的位置、机位数和桌椅间距为示意。',
                    'The university’s 2026 admissions notice lists three media computer labs on the third floor of Building 8 — rooms 8321, 8331 and 8332. The model shows a computer at each seat. Room positions on the floor, workstation counts and furniture spacing are illustrative.',
                  )
                }}
                <a href="https://cmsy.cqupt.edu.cn/">{{
                  words('重邮传媒实验中心', 'CQUPT Media Experiment Centre')
                }}</a>
                ·
                <a href="https://kaoyan.xdf.cn/202407/13861558.html">{{
                  words(
                    '2024 年校方复试公告（转载）',
                    '2024 university notice (reprint)',
                  )
                }}</a>
                ·
                <a
                  href="https://www.chinakaoyan.com/graduate/info/nid/668027/schoolID/751.shtml"
                  >{{
                    words(
                      '2026 年校方复试安排（转载）',
                      '2026 university timetable (reprint)',
                    )
                  }}</a
                >
              </p>
              <p v-if="active?.teachingFacility === 'smart-classroom'">
                {{
                  words(
                    '校基金会的项目评估记录了三教、四教使用的智慧黑板、书写板和教学实物展台。首层剖面展示一间配有这些设备的教室，房间位置和尺寸为示意。',
                    'The university foundation lists interactive boards, writing boards and document cameras in Teaching Buildings 3 and 4. The ground-floor cutaway shows an example. Its location and dimensions are illustrative.',
                  )
                }}
                <a
                  href="https://jyjjh.cqupt.edu.cn/__local/A/86/C8/1E85B55E21EC2D062A0258C63AE_F4DB0C4A_380166.pdf#page=7"
                  >{{
                    words(
                      '校基金会设备清单',
                      'University foundation equipment list',
                    )
                  }}</a
                >
              </p>
              <p v-if="active?.name === '第四教学楼'">
                {{
                  words(
                    '《重庆日报》记载了 4301 智慧教室的电子电路公开课。模型按房号在三层安排分组教室，桌组和显示屏的位置为示意。',
                    'Chongqing Daily reports an electronics class in smart classroom 4301. The model infers the third floor from the room number and illustrates a possible layout for group desks and displays.',
                  )
                }}
                <a
                  href="https://epaper.cqrb.cn/cqrb/2025-09/01/004/cqrb20250901004.pdf"
                  >{{ words('重庆日报现场报道', 'Chongqing Daily report') }}</a
                >
              </p>
              <p v-if="active?.name === '长波楼'">
                {{
                  words(
                    '校方教师主页将惯性传感与系统实验室列在长波楼 1122。首层传感器转台和相邻工作台用于说明实验流程，具体位置与设备为示意。',
                    'A university staff profile lists the Inertial Sensing and Systems Laboratory in Changbo Hall, room 1122. The ground-floor turntable and adjacent benches illustrate how a sensor might be tested. Their positions and equipment are modelled.',
                  )
                }}
                <a
                  href="https://faculty.cqupt.edu.cn/luyongle/en/jsxx/52550/jsxx/jsxx.htm"
                  >{{ words('校方教师主页', 'University staff profile') }}</a
                >
              </p>
              <p v-if="active?.teachingFacility === 'yifu-forum'">
                {{
                  words(
                    '重邮 2026 年 10 月的会场照片中，讲台居中，主屏两侧各有一块小屏。听众席和排桌沿弧线逐级升高。模型将报告厅放在逸夫楼西侧弧形楼翼的首层作示意，实际楼层、尺寸和席位数待核实。工作日上午、下午可预约讲座；当天是否开讲、开场时间和到场人数由模拟生成。',
                    'An October 2026 university photograph shows a central lectern, a main screen flanked by two smaller displays, and curved tiers of desks and seats. The model illustrates the hall on the ground floor of the rounded west wing. Its actual floor, dimensions and seat count are unverified. The simulation varies morning and afternoon bookings, start times and attendance on weekdays.',
                  )
                }}
                <a
                  href="https://www.cqnews.net/web/content_1560710750293278720.html"
                  >{{
                    words(
                      '重邮拍摄的会议现场',
                      'University photograph of the hall',
                    )
                  }}</a
                >
              </p>
              <p v-if="active?.floorFacilities?.[2] === 'yifu-meetings'">
                {{
                  words(
                    '公开活动报道记载了逸夫楼的 205 和 211 会议室。205 的面对面长桌、桌面话筒、后排旁听席和投影幕参考 2018 年座谈会照片。模型按房号将两间画在二层，具体位置、尺寸、现有陈设及 211 的桌椅摆放为示意。',
                    'University reports identify meeting rooms 205 and 211. Room 205’s facing desks, microphones, observer rows and projection screen follow a 2018 photograph. The model infers the second floor from the room numbers. Room positions, dimensions, current furnishings and the table layout in room 211 are illustrative.',
                  )
                }}
                <a href="https://news.xiyou.edu.cn/info/1002/14269.htm">{{
                  words('205 会议室照片', 'Room 205 photograph')
                }}</a>
                ·
                <a href="https://scie.cqupt.edu.cn/">{{
                  words('通信学院活动报道', 'Communications school reports')
                }}</a>
              </p>
              <p v-if="active?.teachingFacility === 'lecture-hall'">
                {{
                  words(
                    '校方讲座通知将报告厅标在老图书馆入口处。讲台、投影幕和排桌参考现场照片，房间尺寸、朝向和座位数为估算。',
                    'The university places the lecture hall at the Old Library entrance. The lectern, projection screen and rows of desks follow an event photograph. Room dimensions, orientation and seat count are estimates.',
                  )
                }}
                <a href="https://scie.cqupt.edu.cn/info/1632/29843.htm">{{
                  words('校方讲座通知', 'University lecture notice')
                }}</a>
                ·
                <a
                  href="https://www.cqzgd.gov.cn/h5/article/1384222717525815298/h5/content_1384222717525815298.html"
                  >{{
                    words('报告厅现场照片', 'Photograph of the lecture hall')
                  }}</a
                >
              </p>
              <p v-if="active?.teachingFacility === 'group-classroom'">
                {{
                  words(
                    '五教设有智慧教室。《重庆日报》曾在重邮采访一间分组研讨教室，师生围桌而坐，每桌配一块智慧屏。报道未注明房号。模型用五教首层展示这种布置，桌椅尺寸为示意。',
                    'Building 5 has smart classrooms. A Chongqing Daily reporter visited a room on campus where groups sat around tables, each with its own screen. The report gives no room number. The model illustrates this layout on the ground floor of Building 5, with estimated furniture dimensions.',
                  )
                }}
                <a href="https://cqgjxh.com/bygj/shownews.php?id=2606">{{
                  words(
                    '校方教学建设记录',
                    'University teaching facilities report',
                  )
                }}</a>
                ·
                <a
                  href="https://news.cqupt.edu.cn/cquptCampus/subpages/pdf/pdf/2022/重庆邮电大学2022年度外媒报道合集.pdf#page=42"
                  >{{ words('重邮课堂现场报道', 'Campus classroom report') }}</a
                >
              </p>
              <p v-if="active?.id === 'chongwen-gate'">
                <a
                  href="https://commons.wikimedia.org/wiki/File:Chongwen_Gate_Chongqing_University_of_Posts_and_Telecommunications.jpg"
                  >{{
                    words(
                      '崇文门实景照片 · Junyi Lou 摄',
                      'Chongwen Gate photograph by Junyi Lou',
                    )
                  }}</a
                >
                ·
                <a href="https://cykkgs.cqupt.edu.cn/article/68">{{
                  words(
                    '校方公布的崇文路门址',
                    'University notice identifying the gate on Chongwen Road',
                  )
                }}</a>
              </p>
              <p v-if="active?.id === 'tengfei-gate'">
                <a
                  href="https://commons.wikimedia.org/wiki/File:Tengfei_Gate_Chongqing_University_of_Posts_and_Telecommunications.jpg"
                  >{{
                    words(
                      '腾飞门实景照片 · Junyi Lou 摄',
                      'Tengfei Gate photograph by Junyi Lou',
                    )
                  }}</a
                >
              </p>

              <p v-if="active?.entrancePhoto">
                {{
                  active.formerNumber === 9
                    ? words(
                        '迎新照片中，原 9 栋门牌下方是入口，两侧各有一扇格窗。',
                        'The welcome-guide photograph shows the entrance beneath the former Hall 9 sign, with a gridded window on each side.',
                      )
                    : words(
                        '原 10 栋的门牌在雨棚正面，右侧格窗向外突出。',
                        'At former Hall 10 the sign sits on the canopy, with a projecting window bay on the right.',
                      )
                }}
                {{
                  words(
                    '模型按照片绘出门前的短台阶，门位和尺寸为估算。',
                    'The short entrance steps follow the photograph. The doorway position and dimensions are estimated.',
                  )
                }}
                <a
                  :href="
                    welcomeGuide +
                    'assets/img/Strategy/xueshengsushe/' +
                    active.entrancePhoto
                  ">
                  {{
                    words(
                      '原 ' + active.formerNumber + ' 栋入口照片',
                      'Former Hall ' +
                        active.formerNumber +
                        ' entrance photograph',
                    )
                  }}
                </a>
              </p>
              <p v-if="active && undergraduateHall(active)">
                {{
                  words(
                    '模型参考住校生的记录安排熄灯。周日至周四，各寝室最晚在 23:30 关主灯，周五、周六延至零点。深夜偶尔有几扇窗透着微光。点开剖面能看到，临窗寝室关掉主灯后，书桌上的小灯只照亮桌面。灯具位置为示意，各楼实际作息可能不同。',
                    'In the model, the last room lights go out by 23:30 on Sunday through Thursday and by midnight on Friday and Saturday. A few windows may still glow faintly overnight. In the cutaway, a small lamp in a room by one of these windows casts light on the desk after the ceiling light goes out. The fittings are illustrative. The times follow student accounts and can vary by hall.',
                  )
                }}
                <a
                  href="https://colleges.chat/universities/chong-qing-you-dian-da-xue/"
                  >{{ words('学生住宿记录', 'Student accounts') }}</a
                >
              </p>
              <p v-if="mingliRoomSizes[active?.name]">
                {{
                  words(
                    '红岩网校 2019 年迎新指南记录了明理苑的六人间和独立卫浴。示例寝室按照片将两组上下铺和两组上床下桌沿墙布置。房间尺寸、卫浴位置和各层房型分布为估算。',
                    'Redrock’s 2019 welcome guide documents six-bed rooms with private bathrooms at Mingli. Its photographs show a bunk and a loft with desks on each side. Room dimensions, bathroom location and the distribution of room types across floors are illustrative.',
                  )
                }}
                <a
                  :href="
                    welcomeGuide +
                    'components/strategy/xsssCarousel/mingliyuan.vue'
                  "
                  >{{ words('明理苑住宿指南', 'Mingli residence guide') }}</a
                >
                ·
                <a
                  :href="
                    welcomeGuide + 'assets/img/Strategy/xueshengsushe/ml5.jpg'
                  "
                  >{{ words('寝室实景照片', 'Room photograph') }}</a
                >
                <template v-if="active.name === '明理苑2舍'">
                  ·
                  <a
                    href="https://news.cqupt.edu.cn/#/xwzx/article/27cebd10840111f1b876d5bf54c80b9d"
                    >{{
                      words('校方寝室报道', 'University residence report')
                    }}</a
                  >
                </template>
              </p>
              <p v-else-if="zhixingRoom">
                {{
                  zhixingRoom.layout === 'shared-table'
                    ? words(
                        '2019 年迎新照片中，两组上下铺之间摆着一张合用长桌。指南记载这类四人间使用楼层公共卫浴。剖面按照片摆放床桌，房间尺寸和数量为估算。',
                        'The 2019 welcome photograph shows a shared table between two bunks. The guide describes four-bed rooms with communal bathrooms on each floor. The cutaway follows the furniture arrangement. Room dimensions and counts are estimates.',
                      )
                    : words(
                        '迎新指南把原 15、16 栋列为带阳台和独立卫浴的六人间。示例寝室参照 2019 年照片，在过道两边布置上下铺、书桌和上铺。房间尺寸和数量为估算。',
                        'The welcome guide records six-bed rooms with balconies and private bathrooms in former Halls 15 and 16. The cutaway follows the 2019 photograph, with bunks and loft beds with desks on either side of the aisle. Room dimensions and counts are estimates.',
                      )
                }}
                <a
                  :href="
                    welcomeGuide +
                    'components/strategy/xsssCarousel/zhixingyuan.vue'
                  "
                  >{{ words('知行苑住宿指南', 'Zhixing residence guide') }}</a
                >
                ·
                <a
                  :href="
                    welcomeGuide +
                    'assets/img/Strategy/xueshengsushe/' +
                    zhixingRoom.photo
                  "
                  >{{ words('寝室实景照片', 'Room photograph') }}</a
                >
              </p>
              <p v-else-if="balconyHall">
                {{
                  balconyHall.size === 4
                    ? words(
                        '原第 35 栋的批复列有四人间。剖面参考宁静苑迎新照片，四张上床下桌分列过道两边。',
                        'The approval for former Building 35 records four-bed rooms. The cutaway follows a Ningjing welcome-guide photograph, with two loft beds and desks on each side of the aisle.',
                      )
                    : words(
                        '这栋公寓的批复列有六人间。剖面参考兴业苑迎新指南，每侧一组上下铺、一组上床下桌。',
                        'The approval for this hall records six-bed rooms. Following the Xingye welcome guide, the cutaway has a bunk and a loft bed with desks on each side of the aisle.',
                      )
                }}
                {{
                  words(
                    '独立卫浴和洗衣阳台参考 2019 年实景。房间数量、尺寸和楼层排列为示意。',
                    'The private bathroom and wash balcony follow the 2019 guide. Room counts, dimensions and floor layouts are illustrative.',
                  )
                }}
                <a
                  :href="
                    'https://fzggw.cq.gov.cn/zwgk/zfxxgkml/jgxx/jgzc/' +
                    balconyHall.approval +
                    '.html'
                  "
                  >{{ words('该楼房型批复', 'Room capacity approval') }}</a
                >
                ·
                <a
                  :href="
                    welcomeGuide +
                    'components/strategy/xsssCarousel/' +
                    balconyHall.guide +
                    '.vue'
                  "
                  >{{ words('迎新住宿指南', 'Residence guide') }}</a
                >
                ·
                <a
                  :href="
                    welcomeGuide +
                    'assets/img/Strategy/xueshengsushe/' +
                    balconyHall.photo
                  "
                  >{{ words('迎新实景照片', 'Guide photograph') }}</a
                >
              </p>
              <p v-else-if="roomSizes">
                {{
                  words(
                    '各舍房型取自公开批复。每层的房间排列和家具位置为示意。',
                    'Room capacities follow the published approval. Room arrangements and furniture positions are illustrative.',
                  )
                }}
                <a
                  href="https://fzggw.cq.gov.cn/zwgk/zfxxgkml/jgxx/jgzc/202309/t20230912_12329601.html"
                  >{{ words('明志苑房型依据', 'Mingzhi room capacities') }}</a
                >
              </p>
              <p>
                <a
                  href="https://faculty.cqupt.edu.cn/yujianhang/zh_CN/index.htm"
                  >{{
                    words(
                      '信科大楼层数依据',
                      'Source for the tower’s minimum storey count',
                    )
                  }}</a
                >
                ·
                <a href="https://m.bjnews.com.cn/detail/159853308815341.html">{{
                  words(
                    '校方绘制的主塔与裙楼轮廓',
                    'University illustration of the tower and podium',
                  )
                }}</a>
                ·
                <a
                  href="https://h5.cqliving.com/info/detail/14490112.html?cid=14490112"
                  >{{
                    words('信科大楼立面照片', 'Photograph of the tower façade')
                  }}</a
                >
                ·
                <a href="https://m.cetv.cn/p/587460.html">{{
                  words('太极运动场看台实景', 'Taiji grandstand photograph')
                }}</a>
                ·
                <a
                  href="https://www.cqgh.org/web/article/1471948156494479360/web/content_1471948156494479360.html"
                  >{{ words('风华运动场实景', 'Fenghua track photograph') }}</a
                >
              </p>
              <p>
                {{
                  words(
                    '校园轮廓和道路采用 2026 年 12 月 4 日下载的公开地图，模拟也从当天开始。晨昏按南山校区经纬度和北京时间推算，采用水平地平线。建筑、林地与运动场按米制坐标绘制，外立面、树木、场地标线、路灯位置与照明范围为示意。人物、班次、活动出入口、楼梯、室内陈设和校园活动为虚构模拟。',
                    'Campus outlines and roads come from the map retrieved on 4 December 2026, the opening date of the simulation. Dawn and dusk use the coordinates of the Nanshan campus, China Standard Time and a level horizon. Buildings, woodland and playing fields are mapped in metres. Façades, trees, court markings, lamp positions and the areas they light are illustrative. People, services, entrances used by simulated visitors, stairs, room furnishings and daily activities are fictional.',
                  )
                }}
              </p>
              <p>
                {{
                  words(
                    '四条校车线路的站名、站序和运营时段（07:30 至 22:00）取自掌上重邮。四条线都有往返班次。1 号线、2 号线分别增设经过留学生楼、国际学院的模拟区段，校车由北校门进出。3 号线在后勤处路口和南部校区十字路口双向停靠。全线图的往返虚线按公开道路推算，沿各自的行车方向靠右绘制。“模拟停靠”区段共覆盖九个站点。切换区段和方向，可以查看乘客等车的那一侧。其余站标采用掌上重邮公布的坐标。出入校路线、班次和客流为模拟。工作日上午、午间和傍晚的班车通常更满，休息日客流较少。车上人数包含在这一段上下车的乘客和从上一段坐过来的乘客。发班时为末站上下客预留时间，收班后校车会继续驶出地图。',
                    'Stop names, order and service hours (07:30–22:00) come from Handheld CQUPT. All four routes run in both directions. Additional sections of lines 1 and 2 serve the International Student Residence and International College respectively, entering and leaving through the North Gate. In the south, line 3 serves Logistics Office Junction and South Campus Junction in both directions. On the route map, dashes follow the estimated right-hand lane in each direction. The sections listed under “Simulated stops” serve nine distinct stops. Choose a section and direction to locate its boarding kerb. Other markers use the coordinates published by Handheld CQUPT. Gate approaches, departures and passenger numbers are simulated. Shuttles are usually busier on workday mornings, around lunch and in the late afternoon. Weekends and holidays tend to be quieter. The onboard count includes local passengers and those riding through from earlier stops. Departures allow time for boarding and alighting at the last stop. Coaches can leave the map after service hours.',
                  )
                }}
                <a
                  href="https://be-prod.redrock.cqupt.edu.cn/schoolbus/map/line"
                  >{{ words('校车线路表', 'Campus shuttle route data') }}</a
                >
              </p>
              <p>
                {{
                  words(
                    '文峰图书馆已投入使用。学习资源中心地上七层、地下一层，核准总建筑面积为 38,088 平方米。新馆的占地轮廓仍待核实。',
                    'Wenfeng Library has opened. The learning resources centre has seven storeys above ground and one below, with 38,088 m² of approved gross floor area. Its footprint still needs verification.',
                  )
                }}
                <a
                  href="https://jjc.cqupt.edu.cn/info/1183/1962.htm"
                  target="_blank"
                  rel="noopener"
                  >{{ words('校方公告', 'University notice') }}</a
                >
                ·
                <a
                  href="https://fzggw.cq.gov.cn/zfxxgk/fdzdgknr/xzxk/xzxkjg/202006/t20200610_7559545.html"
                  target="_blank"
                  rel="noopener"
                  >{{ words('项目批复', 'Project approval') }}</a
                >
                ·
                <a
                  href="https://jkq.cq.gov.cn/zwxx/jkdt/202605/t20260528_15713135_wap.html"
                  >{{
                    words(
                      '新馆层数依据',
                      'Source for the new library’s storey count',
                    )
                  }}</a
                >
                ·
                <a
                  href="https://gis.cqupt.edu.cn/"
                  target="_blank"
                  rel="noopener"
                  >{{ words('校方可视化校园', 'Official campus map') }}</a
                >
              </p>
              <ul>
                <li>
                  <a
                    href="https://www.cqupt.edu.cn/__local/6/77/35/030BC5BB3EB8D927D67ABDA31ED_023C1745_1C0152.pdf?e=.pdf#page=12"
                    >{{
                      words(
                        '校方记载的老图书馆与数字图书馆',
                        'University record of the Old Library and Digital Library',
                      )
                    }}</a
                  >
                  ·
                  <a href="https://www.openstreetmap.org/way/1004917475">{{
                    words('老图书馆的地图轮廓', 'Mapped library footprint')
                  }}</a>
                </li>
                <li>
                  <a
                    href="https://k.sina.cn/article_7054766337_p1a47f310100100wp87.html?from=edu"
                    target="_blank"
                    rel="noopener"
                    >{{
                      words(
                        '数字图书馆正面照片（第 4 张）',
                        'Digital Library façade (photo 4)',
                      )
                    }}</a
                  >
                  ·
                  <a href="https://xxb.cqupt.edu.cn/2023/img/01.jpg">{{
                    words(
                      '校方两翼外观照片',
                      'University photograph of both wings',
                    )
                  }}</a>
                  ·
                  <a
                    :href="
                      welcomeGuide +
                      'assets/img/Landscape/youyuanfengguang/数字图书馆.png'
                    "
                    >{{
                      words(
                        '红岩迎新网入口树池照片',
                        'Entrance garden in the Redrock welcome guide',
                      )
                    }}</a
                  >
                  ·
                  {{
                    words(
                      '数字图书馆的斜向玻璃幕墙与新行政楼围合成广场。面对入口，左手边的树池里立着球形庭院灯。读者沿铺装步道走到雨棚下进馆。两翼分界、门洞宽度、铺装标高及树木和灯位均为估算。',
                      'The glazed front of the Digital Library and the administration wing enclose a forecourt. Globe lamps stand in the planting bed to the left of the entrance. Readers follow the paved walk to the canopy. The boundary between wings, doorway width, paving elevation, and positions of trees and lamps are estimated.',
                    )
                  }}
                </li>
                <li>
                  <a
                    href="https://www.ichongqing.info/education/chongqing-university-of-posts-and-telecommunications/"
                    target="_blank"
                    rel="noopener"
                    >{{
                      words('雨红莲外观照片', 'Yuhonglian exterior photograph')
                    }}</a
                  >
                  · iChongqing
                </li>
                <li>
                  <a
                    href="https://stac.overturemaps.org/2026-11-18.0/buildings/building/collection.json"
                    >© Overture Maps Foundation</a
                  >
                  ·
                  <a href="https://opendatacommons.org/licenses/odbl/1-0/"
                    >ODbL 1.0</a
                  >
                  ·
                  <a href="https://doi.org/10.5281/zenodo.8174931">{{
                    words(
                      '东亚建筑轮廓（Qian Shi 等，2023）',
                      'East Asian building footprints (Qian Shi et al., 2023)',
                    )
                  }}</a>
                  ·
                  <a href="https://creativecommons.org/licenses/by/4.0/"
                    >CC BY 4.0</a
                  >
                </li>
                <li>
                  © OpenStreetMap contributors ·
                  <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noopener"
                    >ODbL</a
                  >
                  ·
                  <a href="/media/cqupt-campus/campus.geojson" download
                    >GeoJSON</a
                  >
                </li>
                <li>
                  <a
                    href="https://doi.org/10.14459/2025mp1782307"
                    target="_blank"
                    rel="noopener"
                    >GlobalBuildingAtlas</a
                  >, Zhu et al. (2025) ·
                  <a
                    href="https://creativecommons.org/licenses/by-nc/4.0/"
                    target="_blank"
                    rel="noopener"
                    >CC BY-NC 4.0</a
                  >
                  ·
                  <a href="/media/cqupt-campus/atlas.geojson" download
                    >GeoJSON</a
                  >
                </li>
                <li>
                  <a
                    href="https://registry.opendata.aws/terrain-tiles/"
                    target="_blank"
                    rel="noopener"
                    >Mapzen Terrain Tiles</a
                  >
                  · USGS SRTM
                  <p>
                    {{
                      words(
                        '运动场周边车道和人行道的坡度按道路中心线和地形高程估算。',
                        'Street and footway grades around the sports grounds are estimated from mapped road centrelines and terrain elevations.',
                      )
                    }}
                  </p>
                </li>
                <li>
                  <a
                    href="https://doi.org/10.5281/zenodo.7254221"
                    target="_blank"
                    rel="noopener"
                    >© ESA WorldCover project 2021</a
                  >
                  · Contains modified Copernicus Sentinel data (2021) processed
                  by ESA WorldCover consortium ·
                  <a
                    href="https://creativecommons.org/licenses/by/4.0/"
                    target="_blank"
                    rel="noopener"
                    >CC BY 4.0</a
                  >
                </li>
              </ul>
            </div>
          </details>
        </div>
        <output
          id="campus-readout"
          class="hi readout"
          aria-live="off"
          :title="readout"
          >{{ readout }}</output
        >
      </footer>
    </figure>
  </main>
</template>
