import { placeName } from './landmarks'
import type {
  CampusPlace,
  CampusSnapshot,
  CardContext,
  SelectionCard,
  Words,
} from '../page-types'

function bellTime(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

export function movementRows(
  p: CampusPlace,
  v: CampusSnapshot,
  { words, control, floorLabel, lang, selectedStops }: CardContext,
) {
  const rows: SelectionCard['rows'] = []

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
  if (v.direction) rows.push([words('方向', 'Direction'), control(v.direction)])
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
      placeName({ name: v.destination }, lang),
    ])

  if (p.lineNumber) {
    const end = selectedStops.at(-1)
    const line = words(p.lineNumber + ' 号线', 'Line ' + p.lineNumber)

    rows.push([
      words('线路', 'Route'),
      end
        ? line + words(' · 往' + end.name, ' · towards ' + end.english)
        : line,
    ])

    const stations = v.inbound
      ? [...(p.stations ?? [])].reverse()
      : (p.stations ?? [])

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

  return rows
}

export function programmeRows(
  p: CampusPlace,
  v: CampusSnapshot,
  { words, programme }: CardContext,
) {
  const rows: SelectionCard['rows'] = []

  if (programme)
    rows.push([
      words('本层分区（示意）', 'Illustrated floor layout'),
      words(programme[1], programme[2]),
    ])

  if (p.formerNumber)
    rows.push([
      words('原公寓楼号', 'Former building number'),
      words(p.formerNumber + ' 栋', 'Building ' + p.formerNumber),
    ])

  if (v.services?.length && !((v.floorMode ?? 0) > 1)) {
    const serviceNames: Record<string, string> = {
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

  return rows
}

export function sportsRows(p: CampusPlace, words: Words) {
  const rows: SelectionCard['rows'] = []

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

  return rows
}
