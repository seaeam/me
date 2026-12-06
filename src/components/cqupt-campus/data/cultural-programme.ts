import type { BilingualText } from './campus-language'

interface CulturalFloor {
  layout: BilingualText
  focus: BilingualText
}

// These are the illustrated uses of the selectable cutaway floors.
export const culturalFloors: Partial<Record<string, readonly CulturalFloor[]>> =
  {
    重庆邮电大学雨红莲: [
      {
        layout: ['展廊与活动登记处', 'Exhibition gallery and registration'],
        focus: ['展廊', 'gallery'],
      },
      {
        layout: ['装裱与备展工坊', 'Framing and exhibition preparation'],
        focus: ['装裱台', 'framing benches'],
      },
    ],
    宜伦楼: [
      {
        layout: ['数学答疑区', 'Mathematics tutorials'],
        focus: ['答疑区', 'tutorial area'],
      },
      {
        layout: ['建模与制图区', 'Modelling and plotting'],
        focus: ['制图台', 'plotting benches'],
      },
      {
        layout: [
          '教师办公室与来访室',
          'Faculty offices and consultation rooms',
        ],
        focus: ['教师办公区', 'faculty offices'],
      },
    ],
    学术报告厅: [
      {
        layout: ['演讲厅与签到区', 'Auditorium and registration'],
        focus: ['主会场', 'main auditorium'],
      },
      {
        layout: [
          '论文研讨与圆桌讨论区',
          'Research seminars and roundtable discussions',
        ],
        focus: ['研讨圆桌', 'seminar tables'],
      },
      {
        layout: [
          '音视频控制室与排演室',
          'Audiovisual control and rehearsal rooms',
        ],
        focus: ['音控台', 'sound desk'],
      },
    ],
    数字图书馆: [
      {
        layout: ['自助借还与设备借用', 'Self-service loans and device lending'],
        focus: ['借还中心', 'loans desk'],
      },
      {
        layout: ['文献数字化工作区', 'Digitisation studio'],
        focus: ['数字化工作台', 'digitisation benches'],
      },
      {
        layout: ['视听阅览区', 'Audio and video library'],
        focus: ['视听区', 'media library'],
      },
      {
        layout: [
          '电子文献检索与静阅区',
          'Electronic resources and quiet reading',
        ],
        focus: ['静阅区', 'quiet reading area'],
      },
    ],
  }
