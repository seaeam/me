import type { BilingualText, CampusLocaleCode } from './campus-language'

interface PlaceLabel {
  name?: string
  kind?: string
  english?: string
  mobile?: boolean
  description?: BilingualText
}

interface MappedLabel extends PlaceLabel {
  id: string
  center: readonly number[]
  ambiguousName?: string
  use?: string
}

const names: Partial<Record<string, string>> = {
  向东出校园: 'Eastbound campus exit',
  向西出校园: 'Westbound campus exit',
  向南出校园: 'Southbound campus exit',
  向北出校园: 'Northbound campus exit',
  步道东端: 'East end of the footpath',
  步道西端: 'West end of the footpath',
  步道南端: 'South end of the footpath',
  步道北端: 'North end of the footpath',
  宿舍: 'Residence hall',
  报告厅出口: 'Hall exit',
  听众席: 'Audience seats',
  演讲台: 'Lectern',
  友谊路: 'Youyi Road',
  崇文门: 'Chongwen Gate',
  腾飞门: 'Tengfei Gate',
  数字图书馆: 'Digital Library',
  新行政楼: 'New Administration Building',
  老图书馆: 'Old Library',
  春华秋实广场: 'Chunhua Qiushi Square',
  太极运动场: 'Taiji Sports Ground',
  风华运动场: 'Fenghua Stadium',
  游泳池: 'Swimming Pools',
  中心网球场: 'Central Tennis Courts',
  重庆邮电大学雨红莲: 'Yuhonglian',
  第九教学楼: 'Teaching Building 9',
  第二教学楼: 'Teaching Building 2',
  第三教学楼: 'Teaching Building 3',
  第四教学楼: 'Teaching Building 4',
  第五教学楼: 'Teaching Building 5',
  第八教学楼: 'Teaching Building 8',
  桂花篮球场: 'Guihua Basketball Courts',
  灯光篮球场: 'Floodlit Basketball Courts',
  滨湖餐厅: 'Lakeside Dining Hall',
  长波楼: 'Changbo Hall',
  风雨操场: 'Indoor Sports Hall',
  体育学院: 'School of Physical Education',
  通信学院和逸夫楼: 'Communications School & Yifu Building',
  宜伦楼: 'Yilun Hall',
  重邮宾馆: 'CQUPT Guesthouse',
  莘莘美食城: 'Shenshen Food Court',
  学术报告厅: 'Lecture Hall',
  自动化学院: 'School of Automation',
  经济管理学院: 'School of Economics and Management',
  先进制造学院: 'School of Advanced Manufacturing',
  马克思主义学院: 'School of Marxism',
  网络空间安全与信息法学院: 'School of Cybersecurity and Information Law',
  校医院: 'Campus Clinic',
  综合服务中心: 'Campus Services Centre',
  住宅楼: 'Residential Building',
  大学城食堂: 'University Town Dining Hall',
  中心食堂: 'Central Dining Hall',
  '信科大楼(Information Technology Building)':
    'Information Technology Building',
  先进制造工程学院实验中心: 'Advanced Manufacturing Laboratories',
  实验楼A栋: 'Laboratory Building A',
  实验楼B栋: 'Laboratory Building B',
  实验楼C栋: 'Laboratory Building C',
}

export const campusShops: Partial<
  Record<string, { label: BilingualText; level: number }>
> = {
  莘莘美食城: {
    label: ['新世纪超市（一楼）', 'New Century Supermarket (1F)'],
    level: 1,
  },
  明理苑8舍: {
    label: ['学惠GO超市（一楼）', 'Xuehui GO Market (1F)'],
    level: 1,
  },
  大学城食堂: {
    label: ['晶星超市（二、三楼之间）', 'Jingxing Market (between 2F and 3F)'],
    level: 2.5,
  },
  滨湖餐厅: { label: ['亲亲便利店', 'Qinqin Convenience Store'], level: 1 },
}

export const landmarkKeys: Partial<Record<string, string>> = {
  第九教学楼: '1',
  重庆邮电大学雨红莲: '2',
  数字图书馆: '3',
  太极运动场: '4',
  滨湖餐厅: '5',
  长波楼: '6',
  风华运动场: '7',
  第八教学楼: '8',
  桂花篮球场: '9',
  第二教学楼: 'P',
  灯光篮球场: 'E',
  风雨操场: 'V',
  游泳池: 'Y',
  中心网球场: 'K',
  宜伦楼: 'O',
  莘莘美食城: 'S',
  学术报告厅: 'R',
  老图书馆: 'L',
  大学城食堂: 'U',
  中心食堂: 'C',
  经济管理学院: 'J',
  腾飞门: 'G',
  崇文门: 'B',
  第三教学楼: 'D',
  第四教学楼: 'H',
  第五教学楼: 'W',
  新行政楼: 'A',
  通信学院和逸夫楼: 'I',
  春华秋实广场: 'Q',
}

export const labels = Object.keys(landmarkKeys)

const housingNames: Partial<Record<string, string>> = {
  知行苑: 'Zhixing',
  宁静苑: 'Ningjing',
  香樟园: 'Xiangzhang',
  茶花园: 'Chahua',
  紫竹园: 'Zizhu',
  明志苑: 'Mingzhi',
  明理苑: 'Mingli',
  兴业苑: 'Xingye',
}

function englishName(name: string): string {
  if (names[name]) return names[name]

  const numbered = /^(\d+)栋$/.exec(name)

  if (numbered) return 'Building ' + numbered[1]

  const building = /^(.*[苑园])(\d+)([栋幢舍])$/.exec(name)

  if (!building || !housingNames[building[1]]) return name

  const [, area, number, unit] = building

  const label =
    area.endsWith('园') && unit !== '舍' ? ' Garden, Building ' : ' Hall '

  return housingNames[area] + label + number
}

export function placeName(
  place: PlaceLabel | null | undefined,
  lang: CampusLocaleCode,
): string {
  if (!place) return ''
  if (place.mobile) return (lang === 'en' ? place.english : place.name) ?? ''
  if (place.name) {
    if (lang === 'en') return englishName(place.name)

    return place.name
      .replace(/\s*[(（][A-Za-z][^()（）]*[)）]/g, '')
      .replace('重庆邮电大学雨红莲', '雨红莲')
  }
  if (place.description) return place.description[lang === 'en' ? 1 : 0]
  if (place.kind === 'sport')
    return lang === 'en' ? 'Sports ground' : '运动场地'

  return lang === 'en' ? 'Campus building' : '校园建筑'
}

const shortNames: Partial<Record<string, BilingualText>> = {
  第九教学楼: ['九教', 'Hall 9'],
  重庆邮电大学雨红莲: ['雨红莲', 'Yuhonglian'],
  数字图书馆: ['数字图书馆', 'Library'],
  太极运动场: ['太极', 'Taiji'],
  滨湖餐厅: ['滨湖', 'Lakeside'],
  长波楼: ['长波楼', 'Changbo'],
  风华运动场: ['风华', 'Fenghua'],
  第八教学楼: ['八教', 'Hall 8'],
  桂花篮球场: ['桂花球场', 'Guihua'],
  第二教学楼: ['二教', 'Hall 2'],
  第三教学楼: ['三教', 'Hall 3'],
  第四教学楼: ['四教', 'Hall 4'],
  第五教学楼: ['五教', 'Hall 5'],
  灯光篮球场: ['灯光球场', 'Courts'],
  风雨操场: ['风雨操场', 'Gym'],
  宜伦楼: ['宜伦楼', 'Yilun'],
  莘莘美食城: ['莘莘', 'Food court'],
  学术报告厅: ['报告厅', 'Auditorium'],
  老图书馆: ['老图书馆', 'Old Library'],
  春华秋实广场: ['春华秋实', 'Chunhua Qiushi'],
  通信学院和逸夫楼: ['逸夫楼', 'Yifu'],
  大学城食堂: ['大学城食堂', 'University Town'],
  中心食堂: ['中心食堂', 'Central dining'],
  经济管理学院: ['经管楼', 'Economics'],
}

export function siteLabel(place: PlaceLabel, lang: CampusLocaleCode) {
  return (
    shortNames[place.name ?? '']?.[lang === 'en' ? 1 : 0] ??
    placeName(place, lang)
  )
}

// An unlabelled outline gets a description relative to a named landmark.
// The number only distinguishes outlines sharing that description on this map.
export function describeUnlabelled(
  buildings: MappedLabel[],
  fields: MappedLabel[],
) {
  const known = [...buildings, ...fields].filter((p) =>
    labels.includes(p.name ?? ''),
  )

  const housingLandmarks = [
    ...known,
    ...buildings.filter((p) => /园\d+[栋幢]$/.test(p.name ?? '')),
  ]

  const groups = new Map<string, MappedLabel[]>()

  const uses: Partial<Record<string, BilingualText>> = {
    dormitory: ['宿舍楼', 'residence hall'],
    apartments: ['公寓楼', 'apartment building'],
    house: ['住宅', 'house'],
    residential: ['住宅楼', 'residential building'],
    university: ['校舍', 'university building'],
    swimming: ['游泳池', 'swimming pool'],
    basketball: ['篮球场', 'basketball court'],
    tennis: ['网球场', 'tennis court'],
  }

  for (const place of [...buildings, ...fields]) {
    if (place.name) continue

    const [x, y] = place.center
    const landmarks = place.ambiguousName ? housingLandmarks : known

    const nearest = landmarks.reduce<MappedLabel | null>(
      (best, p) =>
        !best ||
        Math.hypot(x - p.center[0], y - p.center[1]) <
          Math.hypot(x - best.center[0], y - best.center[1])
          ? p
          : best,
      null,
    )

    const use = uses[place.use ?? ''] ?? ['建筑', 'building']

    let cn = use[0],
      en = use[1]

    if (nearest) {
      const dx = x - nearest.center[0],
        dy = y - nearest.center[1]

      const side =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? ['东', 'east']
            : ['西', 'west']
          : dy > 0
            ? ['南', 'south']
            : ['北', 'north']

      cn = siteLabel(nearest, 'zh') + side[0] + '侧' + cn
      en += ' ' + side[1] + ' of ' + siteLabel(nearest, 'en')
    }

    const group = groups.get(cn) ?? []

    group.push(place)
    groups.set(cn, group)
    place.description = [cn, en]
  }

  for (const group of groups.values()) {
    if (group.length < 2) continue

    group.sort((a, b) => a.id.localeCompare(b.id))
    group.forEach((p, i) => {
      const description = p.description

      if (description)
        p.description = [
          description[0] + ' · ' + (i + 1),
          description[1] + ' · ' + (i + 1),
        ]
    })
  }
}

export function serviceStopName(
  kind: string | undefined,
  number: number | undefined,
  lang: CampusLocaleCode,
  station?: { name: string; english: string },
) {
  if (!number) return ''
  if ((kind === 'shuttle' || kind === 'van') && station)
    return lang === 'zh' ? station.name : station.english
  if (kind === 'shuttle')
    return (lang === 'zh' ? '校车站 ' : 'Shuttle stop ') + number
  if (kind === 'van')
    return (lang === 'zh' ? '装卸点 ' : 'Loading bay ') + number

  return ''
}
