import type { BilingualText } from './campus-language'

export type FloorProgramme = readonly [
  focus: keyof typeof programmeTitles,
  chinese: string,
  english: string,
]

// These are uses illustrated by the cutaway. Confirmed rooms and the sources
// for their floor assignments are recorded independently in the campus data.
const programmes: Partial<Record<string, readonly FloorProgramme[]>> = {
  滨湖餐厅: [
    ['coffee', '便利店旁的咖啡吧台', 'Coffee bar beside the shop'],
    ['lounge', '餐后休息区与沿墙卡座', 'Lounge and banquette seating'],
    [
      'reading',
      '学习长桌与小组阅读角',
      'Study counter and group reading corner',
    ],
  ],
  大学城食堂: [
    ['takeaway', '汉堡取餐与外带打包区', 'Burger pickup and takeaway packing'],
    [
      'noodle',
      '面档配料区与半层晶星超市',
      'Noodle toppings and the mezzanine market',
    ],
    ['sharing', '合餐圆桌与茶水分餐岛', 'Group dining and tea service'],
  ],
  中心食堂: [
    ['clearing', '快餐取餐与分类回收线', 'Meal pickup and tray sorting'],
    [
      'demonstration',
      '烹饪示范与食材展示',
      'Cooking demonstrations and ingredient display',
    ],
  ],
  第九教学楼: [
    ['advising', '大课教室与选课咨询台', 'Lecture rooms and course advice'],
    [
      'lectern',
      '投影教室与试讲席',
      'Projection classrooms and practice lectern',
    ],
    ['coaching', '双人辅导桌与推演板', 'Tutorial tables and working boards'],
    [
      'drafting',
      '课件校样与写作工坊',
      'Course-material proofing and writing studio',
    ],
    ['carrels', '分隔自习席', 'Individual study carrels'],
    [
      'reserves',
      '课程参考书架与查阅席',
      'Course reserves and consultation desks',
    ],
  ],
  长波楼: [
    [
      'calibration',
      '惯性传感转台与校准台',
      'Inertial sensor turntable and calibration bench',
    ],
    [
      'instruments',
      '仪器检测与数据记录',
      'Instrument testing and data logging',
    ],
    [
      'research',
      '研究讨论与对照读数',
      'Research discussions and comparative readouts',
    ],
  ],
  第二教学楼: [
    ['reserves', '讲义借阅与目录检索', 'Handout library and catalogue'],
    ['carrels', '带隔板的安静自习席', 'Partitioned quiet study desks'],
    [
      'coaching',
      '小班答疑与共用板书',
      'Small tutorials and shared writing boards',
    ],
  ],
  第三教学楼: [
    [
      'repair',
      '智慧教室与设备维护台',
      'Smart teaching and equipment servicing',
    ],
    ['peripherals', '外设借还与检测台', 'Peripheral loans and testing'],
    [
      'routing',
      '网络接线与端口演示',
      'Network cabling and port demonstrations',
    ],
    ['capture', '课件录制与回看席', 'Lesson capture and playback'],
    ['review', '代码对读与双屏评审', 'Paired code review'],
  ],
  第四教学楼: [
    ['capture', '智慧教室与录课控制席', 'Smart classroom and lesson capture'],
    ['coaching', '小组辅导与板书讨论', 'Group tutorials and board work'],
    [
      'circuits',
      '4301 分组教学与电路演示台',
      'Room 4301 and circuit demonstrations',
    ],
    ['critique', '作业陈列与讲评席', 'Assignment display and critique'],
  ],
  第五教学楼: [
    ['coaching', '分组智慧教室与辅导桌', 'Group teaching and tutorial tables'],
    ['drafting', '拼桌研讨与校样工作台', 'Seminar tables and proofing benches'],
    ['gallery', '课程样件与项目展示廊', 'Project models and display gallery'],
    ['conference', '小组会议与共享演示屏', 'Team meetings and shared display'],
    ['critique', '课程作品评讲与资料架', 'Coursework critiques and reserves'],
  ],
  经济管理学院: [
    ['advising', '来访接待与咨询等候', 'Visitor reception and waiting'],
    ['archive', '归档工作台与卷宗架', 'Records processing and filing'],
    ['analysis', '数据分析与报表核对', 'Data analysis and report checking'],
    [
      'negotiation',
      '案例谈判与旁听席',
      'Case negotiations and observer seating',
    ],
    ['conference', '会议室与会前议程区', 'Meeting room and briefing area'],
    ['reserves', '阅览室与分类书架', 'Reading room and open stacks'],
  ],
  通信学院和逸夫楼: [
    ['control', '圆厅报告席与场务控制台', 'Lecture theatre and event control'],
    [
      'conference',
      '205、211 会议室与会务区',
      'Meeting rooms 205 and 211 with briefing area',
    ],
    ['fibre', '光纤配线与收线工位', 'Fibre patching and cable reels'],
    [
      'instruments',
      '仪表测试与记录台',
      'Instrument testing and logging benches',
    ],
  ],
}

export function floorProgramme(name?: string, level?: number) {
  return name && level ? programmes[name]?.[level - 1] : undefined
}

export const programmeTitles = {
  coffee: ['咖啡吧台', 'coffee bar'],
  lounge: ['休息区', 'lounge'],
  reading: ['阅读角', 'reading corner'],
  takeaway: ['外带打包台', 'takeaway counter'],
  noodle: ['面档配料台', 'noodle toppings'],
  sharing: ['茶水分餐岛', 'tea station'],
  clearing: ['餐盘分类台', 'tray sorting station'],
  demonstration: ['食材展示台', 'ingredient display'],
  advising: ['咨询台', 'advice desk'],
  lectern: ['试讲席', 'practice lectern'],
  coaching: ['辅导桌', 'tutorial tables'],
  drafting: ['校样台', 'proofing bench'],
  carrels: ['自习席', 'study carrels'],
  reserves: ['参考书架', 'open stacks'],
  calibration: ['校准台', 'calibration bench'],
  instruments: ['仪表台', 'instrument benches'],
  research: ['读数讨论席', 'research discussion desks'],
  repair: ['设备维护台', 'repair bench'],
  peripherals: ['外设检测台', 'peripheral testing'],
  routing: ['接线演示台', 'cabling bench'],
  capture: ['录课控制席', 'recording station'],
  review: ['双屏评审席', 'code review desks'],
  circuits: ['电路演示台', 'circuit benches'],
  critique: ['作品讲评区', 'critique area'],
  gallery: ['课程样件廊', 'project gallery'],
  conference: ['会务区', 'briefing area'],
  archive: ['归档工作台', 'records desk'],
  analysis: ['报表核对席', 'report desks'],
  negotiation: ['案例谈判席', 'negotiation desks'],
  control: ['场务控制台', 'event control desk'],
  fibre: ['光纤工位', 'fibre benches'],
} satisfies Record<string, BilingualText>
