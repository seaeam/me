const names = {
  宿舍: 'Residence hall',
  数字图书馆: 'Digital Library',
  太极运动场: 'Taiji Sports Ground',
  风华体育场: 'Fenghua Stadium',
  重庆邮电大学雨红莲: 'Yuhonglian',
  第九教学楼: 'Teaching Building 9',
  第二教学楼: 'Teaching Building 2',
  第八教学楼: 'Teaching Building 8',
  桂花篮球场: 'Guihua Basketball Courts',
  灯光篮球场: 'Floodlit Basketball Courts',
  滨湖餐厅: 'Lakeside Dining Hall',
  长波楼: 'Changbo Hall',
  风雨操场: 'Indoor Sports Hall',
  通信学院和逸夫楼: 'Communications School & Yifu Building',
  宜伦楼: 'Yilun Hall',
  重邮宾馆: 'CQUPT Guesthouse',
  莘莘美食城: 'Shenshen Food Court',
  学术报告厅: 'Lecture Hall',
  自动化学院: 'School of Automation',
  先进制造学院: 'School of Advanced Manufacturing',
  马克思主义学院: 'School of Marxism',
  网络空间安全与信息法学院: 'School of Cybersecurity and Information Law',
  校医院: 'Campus Clinic',
  综合服务中心: 'Campus Services Centre',
  住宅楼: 'Residential Building',
  衍生食堂: 'Yansheng Dining Hall',
  '信科大楼(Information Technology Building)':
    'Information Technology Building',
  先进制造工程学院实验中心: 'Advanced Manufacturing Laboratories',
  实验楼A栋: 'Laboratory Building A',
  实验楼B栋: 'Laboratory Building B',
  实验楼C栋: 'Laboratory Building C',
}

export const labels = [
  '第九教学楼',
  '重庆邮电大学雨红莲',
  '数字图书馆',
  '太极运动场',
  '滨湖餐厅',
  '长波楼',
  '风华体育场',
  '第八教学楼',
  '桂花篮球场',
  '第二教学楼',
  '灯光篮球场',
  '风雨操场',
  '宜伦楼',
  '莘莘美食城',
  '学术报告厅',
]

const residences = {
  宁静苑: 'Ningjing',
  香樟园: 'Xiangzhang',
  茶花园: 'Chahua',
  明志苑: 'Mingzhi',
}

function englishName(name) {
  if (names[name]) return names[name]

  const hall = /^(宁静苑|香樟园|茶花园|明志苑)(\d+)[栋舍]$/.exec(name)

  return hall ? residences[hall[1]] + ' Hall ' + hall[2] : name
}

export function placeName(place, lang) {
  if (!place) return ''
  if (place.mobile) return lang === 'en' ? place.english : place.name
  if (place.name) {
    if (lang === 'en') return englishName(place.name)

    return place.name.replace('重庆邮电大学雨红莲', '雨红莲')
  }
  if (place.kind === 'sport')
    return lang === 'en' ? 'Sports ground' : '运动场地'

  return lang === 'en' ? 'Campus building' : '校园建筑'
}

const shortNames = {
  第九教学楼: ['九教', 'Hall 9'],
  重庆邮电大学雨红莲: ['雨红莲', 'Yuhonglian'],
  数字图书馆: ['数字图书馆', 'Library'],
  太极运动场: ['太极', 'Taiji'],
  滨湖餐厅: ['滨湖', 'Lakeside'],
  长波楼: ['长波楼', 'Changbo'],
  风华体育场: ['风华', 'Fenghua'],
  第八教学楼: ['八教', 'Hall 8'],
  桂花篮球场: ['桂花球场', 'Guihua'],
  第二教学楼: ['二教', 'Hall 2'],
  灯光篮球场: ['灯光球场', 'Courts'],
  风雨操场: ['风雨操场', 'Gym'],
  宜伦楼: ['宜伦楼', 'Yilun'],
  莘莘美食城: ['莘莘', 'Food court'],
  学术报告厅: ['报告厅', 'Auditorium'],
}

export function siteLabel(place, lang) {
  return (
    shortNames[place.name]?.[lang === 'en' ? 1 : 0] ?? placeName(place, lang)
  )
}
