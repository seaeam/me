import { campusShops, placeName } from './landmarks'
import { culturalFloors } from './cultural-programme'
import { lookup } from './page-lookups'
import type {
  CampusPlace,
  CampusSnapshot,
  CardContext,
  SelectionCard,
} from '../page-types'

export function facilityRows(
  p: CampusPlace,
  v: CampusSnapshot,
  { lang, words, floorLabel, hasSampleRoom, roomSizes }: CardContext,
) {
  const rows: SelectionCard['rows'] = []

  if (p.department)
    rows.push([
      words('院系', 'School'),
      placeName({ name: p.department }, lang),
    ])

  if (p.sportsFloors)
    rows.push(
      [
        floorLabel(1),
        words(
          '乒乓球、力量训练、垫上训练',
          'Table tennis, weights and mat exercises',
        ),
      ],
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

  const shop = lookup(campusShops, p.name)

  if (shop)
    rows.push([words('配套', 'Shop'), words(shop.label[0], shop.label[1])])

  const culturalFloor = lookup(culturalFloors, p.name)?.[(v.floorMode || 1) - 1]

  if (culturalFloor)
    rows.push([
      v.floorMode
        ? words('本层布局（示意）', 'Illustrated floor layout')
        : words('首层布局（示意）', 'Illustrated ground floor'),
      words(culturalFloor.layout[0], culturalFloor.layout[1]),
    ])
  else if (v.hasTeachingRoom)
    rows.push([
      p.teachingLevel || p.teachingFacility === 'lecture-hall'
        ? floorLabel(p.teachingLevel ?? 1)
        : words('首层示例', 'Ground-floor example'),
      ['lecture-hall', 'yifu-forum'].includes(p.teachingFacility ?? '')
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

  if (roomSizes) {
    const sizes = roomSizes

    rows.push([
      hasSampleRoom
        ? words('示例房型', 'Modelled room type')
        : words('房型', 'Room types'),
      lang === 'zh'
        ? sizes.map((n) => n + ' 人间').join('、')
        : new Intl.ListFormat('en-GB').format(sizes.map(String)) + ' beds',
    ])
  }

  return rows
}
