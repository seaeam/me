// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import type {
  CampusSnapshot,
  Station,
} from '@/components/cqupt-campus/page-types'
import type { ViewOptions } from '@/components/cqupt-campus/renderer/view'
import type { CampusField } from '@/components/cqupt-campus/kernel/model-types'
import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import Campus from '@/components/cqupt-campus/index.vue'

type MountArgs = Parameters<
  typeof import('@/components/cqupt-campus/renderer/view').mountCampus
>

const initialState: CampusSnapshot = {
  clock: '10:00',
  weekday: 5,
  dayType: 'workday',
  paused: false,
  night: false,
  following: false,
}

// The real map and traffic model are built before the lazy view is mounted.
async function settleCampus() {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

it('资料加载失败时可重试，成功的空资料单独反馈', async () => {
  vi.stubGlobal('matchMedia', () => new EventTarget())

  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [] }),
    })

  vi.stubGlobal('fetch', fetch)

  const page = mount(Campus)

  expect(page.get('[role="status"]').text()).toContain('正在加载')
  await flushPromises()
  expect(page.get('[role="status"]').text()).toContain('加载失败')
  await page.get('[role="status"] button').trigger('click')
  await flushPromises()
  expect(page.get('[role="status"]').text()).toContain('暂无')
  page.unmount()
})

it('沿用小城的线稿图版和读者上次选择的主题', async () => {
  localStorage.setItem('factory-yard-theme', 'dark')

  const media = new EventTarget()

  vi.stubGlobal('matchMedia', () => media)
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [] }),
    }),
  )

  const page = mount(Campus, { attachTo: document.body })

  await flushPromises()
  expect(page.find('figure .cap .sites').exists()).toBe(true)
  expect(page.get('#pause').attributes('title')).toBe('暂停（空格）')
  expect(page.get('.fine').text()).toBe(
    '拖动平移 · 滚轮缩放 · 点击物件查看详情',
  )
  expect(page.get('.coarse').text()).toBe(
    '拖动平移 · 双指缩放 · 轻点物件查看详情',
  )
  expect(page.get('footer').text()).not.toContain('OpenStreetMap')
  expect(page.find('footer details').exists()).toBe(false)
  expect(page.get('[aria-labelledby="campus-title"] h1').text()).toBe(
    '重庆邮电大学',
  )
  expect(page.get('.plate-clock').text()).toContain('图 2')
  expect(page.find('time').exists()).toBe(false)
  expect(page.get('.readout').text()).toContain('暂无地物')
  expect(document.documentElement.dataset.theme).toBe('dark')
  await page.get('#theme').trigger('click')
  expect(document.documentElement.dataset.theme).toBe('light')
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 't', repeat: true }))
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('factory-yard-theme')).toBe('light')
  page.unmount()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

it('校园对象到达而绘图器还未就绪时，地点按钮会等待', async () => {
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => ({
      ok: true,
      json: async () =>
        readCampusGeometry(url.includes('atlas') ? 'atlas' : 'campus'),
    })),
  )
  vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
    mountCampus() {
      throw new Error('WebGL unavailable')
    },
  }))

  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const page = mount(Campus)

  await vi.waitFor(() =>
    expect(
      page.get('button[aria-label="老图书馆"]').attributes('disabled'),
    ).toBeDefined(),
  )
  expect(page.get('button[aria-label="老图书馆"]').attributes('title')).toBe(
    '老图书馆 (L)',
  )
  page.unmount()
  error.mockRestore()
  vi.doUnmock('@/components/cqupt-campus/renderer/view')
})

it('地标条隐藏滚动条，鼠标滚轮可以浏览后面的地标', async () => {
  const { readFileSync } = await import('node:fs')

  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )

  const page = mount(Campus, { attachTo: document.body })
  const sheet = document.createElement('style')

  sheet.textContent = readFileSync(
    'src/components/cqupt-campus/style.css',
    'utf8',
  )
  document.head.append(sheet)

  try {
    const nav = page.get('.sites').element

    expect(getComputedStyle(nav).scrollbarWidth).toBe('none')
    Object.defineProperties(nav, {
      clientWidth: { value: 200 },
      scrollWidth: { value: 500 },
    })

    const wheel = (props: WheelEventInit) => {
      const event = new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        ...props,
      })

      nav.dispatchEvent(event)

      return event.defaultPrevented
    }

    expect(wheel({ deltaY: 90 })).toBe(true)
    expect(nav.scrollLeft).toBe(90)
    expect(wheel({ deltaX: 45 })).toBe(false)
    expect(wheel({ deltaY: -10, ctrlKey: true })).toBe(false)
    nav.scrollLeft = 300
    expect(wheel({ deltaY: 50 })).toBe(false)
    expect(wheel({ deltaY: -1, deltaMode: 2 })).toBe(true)
    expect(nav.scrollLeft).toBe(100)
  } finally {
    page.unmount()
    sheet.remove()
  }
})

it('图版标题栏沿用 Yard 的时钟和地点两栏，六个工具使用同一顺序', async () => {
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )

  const page = mount(Campus)

  try {
    const html = (
      await import('@/pages/post/components/factory-yard/index.html?raw')
    ).default

    const yard = new DOMParser().parseFromString(html, 'text/html')

    const controls = (root: ParentNode) =>
      Array.from(root.querySelectorAll('.tools button'), (b) => b.id)

    const caption = (root: ParentNode) =>
      Array.from(
        root.querySelector('figure > .cap')!.children,
        (b) => b.tagName,
      )

    expect(page.find('select').exists()).toBe(false)
    expect(caption(page.element)).toEqual(caption(yard))
    expect(controls(page.element)).toEqual(controls(yard))
  } finally {
    page.unmount()
  }
})

it('校园复用小城详情面板的状态、动作区和关闭后的焦点', async () => {
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [] }),
    })),
  )

  const page = mount(Campus, { attachTo: document.body })

  await flushPromises()
  expect(page.get('#card').attributes('hidden')).toBeDefined()
  expect(page.get('#cardRows').element.tagName).toBe('DL')
  expect(page.get('#cardFollow').element.parentElement!.id).toBe('cardFoot')
  await page.get('#cardClose').trigger('click')
  expect(document.activeElement!.id).toBe('view')
  page.unmount()
})

it.each([
  ['zh', '第八教学楼', '查看 8321 机房', '传媒机房', '8321'],
  ['zh', '第八教学楼', '查看 8231 美术教室', '8231 美术教室', 'studio'],
  [
    'en',
    'Teaching Building 8',
    'View art studio 8231',
    'Art studio 8231',
    'studio',
  ],
  [
    'en',
    'Teaching Building 8',
    'View computer lab 8332',
    'Media computer labs',
    '8332',
  ],
  ['zh', '学术报告厅', '查看主会场', '演讲厅与签到区', 'classroom'],
  ['zh', '老图书馆', '查看学术报告厅', '学术报告厅', 'classroom'],
  [
    'en',
    'Old Library',
    'View lecture hall',
    'Academic lecture hall',
    'classroom',
  ],
  ['zh', '数字图书馆', '查看数字化工作台', '文献数字化工作区', 'programme'],
  ['zh', '数字图书馆', '查看自助服务终端', '学生自助服务终端', 'kiosk'],
  [
    'en',
    'Digital Library',
    'View student kiosk',
    'Student self-service kiosk',
    'kiosk',
  ],
  ['zh', '大学城食堂', '查看超市', '晶星超市（二、三楼之间）', 'shop'],
  ['zh', '中心食堂', '查看内部', '17 号档口瑞幸咖啡', 'interior'],
  ['zh', '大学城食堂', '查看一号商铺', '一楼一号商铺汉堡王', 'foodCounter'],
  [
    'en',
    'University Town Dining Hall',
    'View Unit 1',
    '1F, Unit 1Burger King',
    'foodCounter',
  ],
  ['zh', '莘莘美食城', '查看超市', '新世纪超市（一楼）', 'shop'],
  [
    'en',
    'Shenshen Food Court',
    'View shop',
    'New Century Supermarket (1F)',
    'shop',
  ],
  [
    'en',
    'University Town Dining Hall',
    'View shop',
    'Jingxing Market (between 2F and 3F)',
    'shop',
  ],
] as const)(
  '%s 版的 %s 详情定位已绘制的室内设施',
  async (lang, landmark, action, label, target) => {
    const { readFileSync } = await import('node:fs')

    window.history.replaceState({}, '', '?sources&lang=' + lang)
    vi.stubGlobal('matchMedia', () => new EventTarget())
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => ({
        ok: true,
        json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
      })),
    )

    const inspect = vi.fn()

    vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
      mountCampus(...[, , model, , { onSelect, onState }]: MountArgs) {
        return {
          inspect,
          dispose() {},
          locate(id: string) {
            onSelect(model.buildings.find((b) => b.id === id)!)
            onState({
              ...initialState,
              weekday: 5,
              clock: '10:00',
              venueAction: 'reading',
              levels: 4,
              floorMode: target === 'programme' ? 2 : 0,
              hasProgramme: target === 'programme',
              hasTeachingRoom: ['8321', '8332', 'classroom'].includes(target),
              computerLabs: ['8321', '8332'].includes(target)
                ? ['8321', '8331', '8332']
                : [],
              hasShop: target === 'shop',
              hasFoodCounter: target === 'foodCounter',
              hasDrawingStudio: target === 'studio',
              services: target === 'kiosk' ? ['water', 'student-kiosk'] : [],
            })
          },
        }
      },
    }))

    const page = mount(Campus, { attachTo: document.body })

    try {
      const selector = 'button[aria-label="' + landmark + '"]'

      await settleCampus()
      expect(page.get<HTMLButtonElement>(selector).element.disabled).toBe(false)
      await page.get(selector).trigger('click')
      expect(page.get('.hi').text()).toContain(lang === 'zh' ? '周六' : 'Sat')
      expect(page.get('#cardRows').text()).toContain(label)
      expect(page.get('#cardRows').text()).toContain(
        lang === 'zh' ? '共 4 层' : '4 floors',
      )
      await page.get('button[data-action="' + action + '"]').trigger('click')
      expect(inspect).toHaveBeenCalledWith(
        ...(target === 'interior' ? [] : [target]),
      )
      if (landmark === '莘莘美食城' || landmark === 'Shenshen Food Court') {
        expect(page.get('#cardRows').text()).toContain(
          lang === 'zh' ? '兴业苑食堂' : 'Xingye Dining Hall',
        )
        expect(page.get('.sources').text()).toContain(
          lang === 'zh' ? '三楼' : 'third floor',
        )
        expect(page.find('a[href*="14968259.html"]').exists()).toBe(true)
        expect(page.get('#cardRows').text()).toContain(
          lang === 'zh' ? '快乐食间' : 'Kuaile Shijian',
        )
      }

      if (landmark === '学术报告厅') {
        expect(page.get('#cardRows').text()).not.toContain('智慧黑板')
        expect(page.find('a[href*="CyxbsMobile"]').exists()).toBe(false)

        return
      }

      expect(
        page
          .find(
            {
              8321: 'a[href*="668027"]',
              8332: 'a[href*="668027"]',
              studio: 'a[href*="72030.html"]',
              kiosk: 'a[href*="7411104.html"]',
              programme: 'a[href*="023C1745"]',
              classroom: 'a[href*="cqzgd.gov.cn"]',
              shop: 'a[href*="rgxn5p6N"]',
              foodCounter: 'a[href*="16024320.html"]',
              interior: 'a[href*="15049743.html"]',
            }[target]!,
          )
          .exists(),
      ).toBe(true)
    } finally {
      page.unmount()
      vi.doUnmock('@/components/cqupt-campus/renderer/view')
      window.history.replaceState({}, '', '/')
    }
  },
)

it('从校园地图浏览四条校车线路，按站序点选并定位南部校区站点', async () => {
  const { readFileSync } = await import('node:fs')

  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => ({
      ok: true,
      json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
    })),
  )

  const showStops = vi.fn()

  vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
    mountCampus(...[, , , , { onStopPositions, onCloseStops }]: MountArgs) {
      showStops.mockImplementation((stops: Station[]) => {
        onStopPositions(
          stops.map(({ id }, i) => ({
            id,
            x: 40 + i * 10,
            y: 50,
            top: 50,
            left: 40 + i * 10,
          })),
        )
        if (!stops.length) onCloseStops!()
      })

      return { showStops, dispose() {} }
    },
  }))

  const page = mount(Campus, { attachTo: document.body })

  try {
    const toggle = page.get<HTMLButtonElement>('button[aria-label="校车站点"]')

    await settleCampus()
    expect(toggle.element.disabled).toBe(false)
    await toggle.trigger('click')

    const line = page.get<HTMLSelectElement>('select[aria-label="校车线路"]')
    const stop = page.get<HTMLSelectElement>('select[aria-label="定位车站"]')

    expect(line.findAll('option')).toHaveLength(4)
    await line.setValue('2')
    expect(stop.findAll('option')).toHaveLength(18)
    expect(page.get('.readout').text()).toBe('未选中物件')

    const section = page.get<HTMLSelectElement>('select[aria-label="停靠区段"]')

    expect(section.findAll('option').map((o) => o.text())).toEqual([
      '腾飞门 → 三四教/逸夫楼 → 北校门路口',
      '北校门路口 → 国际学院',
    ])
    expect(section.element.value).toBe('0')
    await section.setValue('1')
    expect(showStops.mock.lastCall![4]).toBe('shuttle-10')
    await page.get('button[aria-label="切换行车方向"]').trigger('click')
    expect(section.findAll('option')[1].text()).toBe('国际学院 → 北校门路口')
    expect(showStops.mock.lastCall![4]).toBe('shuttle-10')
    await line.setValue('3')
    expect(section.findAll('option').map((o) => o.text())).toEqual([
      '崇文门 → 重邮信科楼',
      '后勤处路口 → 南部校区十字路口',
    ])
    await section.setValue('1')
    await stop.setValue('38')
    expect(stop.element.selectedOptions[0].textContent).toContain('后勤处路口')
    expect(page.get('.readout').text()).toBe('未选中物件')
    expect(showStops.mock.lastCall!.slice(1)).toEqual([
      38,
      3,
      false,
      'shuttle-11',
    ])
    await page.get('button[aria-label="切换行车方向"]').trigger('click')
    expect(section.findAll('option')[1].text()).toBe(
      '南部校区十字路口 → 后勤处路口',
    )
    expect(showStops.mock.lastCall!.slice(1)).toEqual([
      38,
      3,
      true,
      'shuttle-11',
    ])
    await line.setValue('4')
    await page.get('button[aria-label="1 · 南部校区80栋"]').trigger('click')
    expect(stop.element.value).toBe('40')
    expect(showStops.mock.lastCall![1]).toBe(40)
    expect(
      page
        .get('button[aria-label="1 · 南部校区80栋"]')
        .attributes('aria-pressed'),
    ).toBe('true')
    await stop.setValue('38')
    expect(showStops.mock.lastCall![1]).toBe(38)
    await page.get('button[aria-label="切换行车方向"]').trigger('click')
    expect(stop.findAll('option')[1].text()).toBe('1 · 腾飞门')
    expect(page.get('.shuttle-section').text()).toContain(
      '停靠 · 崇文门 → 重邮信科楼',
    )
    expect(stop.element.value).toBe('38')
    expect(showStops.mock.lastCall![0][0].id).toBe(4)
    await stop.setValue('')
    expect(showStops.mock.lastCall![1]).toBeUndefined()
    await toggle.trigger('click')
    expect(page.find('select').exists()).toBe(false)
    expect(page.find('button[aria-label="1 · 南部校区80栋"]').exists()).toBe(
      false,
    )
  } finally {
    page.unmount()
    vi.doUnmock('@/components/cqupt-campus/renderer/view')
  }
})

it.each([
  ['zh', '未选中物件', '已暂停', '校车 1', '车上乘客', '方向', '向西'],
  [
    'en',
    'nothing selected',
    'paused',
    'Shuttle 1',
    'Passengers on board',
    'Direction',
    'westbound',
  ],
])(
  '%s 版底栏跟随选中对象，详情卡显示车上人数和骑行方向',
  async (lang, none, paused, shuttle, riders, label, west) => {
    const { readFileSync } = await import('node:fs')

    window.history.replaceState({}, '', '?sources&lang=' + lang)
    vi.stubGlobal('matchMedia', () => new EventTarget())
    vi.stubGlobal('fetch', async (url: string) => ({
      ok: true,
      json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
    }))

    let selection!: ViewOptions
    let stadium!: CampusField

    vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
      mountCampus(...[, , model, , events]: MountArgs) {
        selection = events
        stadium = model.fields.find((field) => field.name === '风华运动场')!

        return { dispose() {} }
      },
    }))

    const page = mount(Campus, { attachTo: document.body })

    try {
      await settleCampus()
      expect(selection).toBeDefined()
      expect(page.get('.sources').text()).toContain(
        lang === 'zh' ? '共覆盖九个站点' : 'serve nine distinct stops',
      )

      selection.onState({
        ...initialState,
        homeView: false,
        viewId: stadium.id,
        zoomRatio: 19,
      })
      await flushPromises()
      expect(page.get('.readout').text()).toBe(none)

      const stops = [
        { id: 1, center: [0, 0], name: '崇文门', english: 'Chongwen Gate' },
        { id: 2, center: [0, 0], name: '腾飞门', english: 'Tengfei Gate' },
        {
          id: 3,
          center: [0, 0],
          name: '物业管理中心',
          english: 'Property Services Centre',
        },
      ]

      selection.onSelect({
        kind: 'shuttle',
        id: 'bus',
        fullLine: stops,
        lineNumber: 1,
        stations: stops.slice(0, 2),
        mobile: true,
        name: '校车 1',
        english: 'Shuttle 1',
      })

      const pose = {
        clock: '12:00',
        weekday: 0,
        paused: true,
        status: lang === 'zh' ? '让行' : 'Giving way',
        direction: 'westbound',
      }

      const stopName = lang === 'zh' ? '腾飞门' : 'Tengfei Gate'

      selection.onState({
        ...initialState,
        ...pose,
        riders: 2,
        atStop: true,
        stopName,
        street: lang === 'zh' ? '友谊路' : 'Youyi Road',
      })
      await flushPromises()
      expect(page.get('.readout').text()).toBe(
        [paused, shuttle, pose.status].join(' · '),
      )
      expect(page.get('#cardRows').text()).toContain(riders + '2')
      expect(page.get('#cardRows').text()).toContain(
        lang === 'zh' ? '道路友谊路' : 'StreetYouyi Road',
      )
      expect(page.get('#cardRows').text()).toContain(
        (lang === 'zh' ? '本站' : 'At') + stopName,
      )
      expect(page.get('#cardRows').text()).toContain(
        lang === 'zh' ? '往物业管理中心' : 'towards Property Services Centre',
      )
      selection.onState({ ...initialState, ...pose, riders: 0, inbound: true })
      await flushPromises()
      expect(page.get('#cardRows').text()).toContain(riders + '0')
      expect(page.get('#cardRows').text()).toContain(
        lang === 'zh' ? '往崇文门' : 'towards Chongwen Gate',
      )
      expect(page.get('.sources').text()).toContain(
        lang === 'zh'
          ? '物业管理中心 → 腾飞门 → 崇文门'
          : 'Property Services Centre → Tengfei Gate → Chongwen Gate',
      )
      selection.onSelect({
        kind: 'cycle',
        id: 'cycle',
        mobile: true,
        name: '骑行者 1',
        english: 'Cyclist 1',
      })
      selection.onState({
        ...initialState,
        ...pose,
        nearestStop: { name: stopName, metres: 35 },
      })
      await flushPromises()
      expect(page.get('#cardRows').text()).toContain(
        lang === 'zh'
          ? '最近站点腾飞门 · 直线约 35 米'
          : 'Nearest stopTengfei Gate · about 35 m away in a straight line',
      )
      expect(page.get('#cardRows').text()).toContain(label + west)
      selection.onSelect(null)
      await flushPromises()
      expect(page.get('.readout').text()).toBe(paused + ' · ' + none)
    } finally {
      page.unmount()
      vi.doUnmock('@/components/cqupt-campus/renderer/view')
      window.history.replaceState({}, '', '/')
    }
  },
)

it('新行政楼单独标出一楼会议室和四楼教育信息化办公室', async () => {
  const { readFileSync } = await import('node:fs')

  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal('fetch', async (url: string) => ({
    ok: true,
    json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
  }))
  vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
    mountCampus(...[, , model, , { onSelect }]: MountArgs) {
      return {
        dispose() {},
        locate(id: string) {
          onSelect(model.buildings.find((b) => b.id === id)!)
        },
      }
    },
  }))

  const page = mount(Campus, { attachTo: document.body })

  try {
    const selector = 'button[aria-label="新行政楼"]'

    await settleCampus()
    expect(page.get<HTMLButtonElement>(selector).element.disabled).toBe(false)
    await page.get(selector).trigger('click')

    const rows = page.get('#cardRows').text()

    expect(rows).toContain('第 1 层会议室')
    expect(rows).toContain('第 4 层教育信息化办公室')
  } finally {
    page.unmount()
    vi.doUnmock('@/components/cqupt-campus/renderer/view')
  }
})

it.each(['zh', 'en'])(
  '%s 宿舍详情按选中楼栋列出对应的房型、批复和实拍',
  async (lang) => {
    const { readFileSync } = await import('node:fs')

    window.history.replaceState({}, '', '?sources&lang=' + lang)
    vi.stubGlobal('matchMedia', () => new EventTarget())
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => ({
        ok: true,
        json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
      })),
    )

    let select!: (name: string) => void

    vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
      mountCampus(...[, , model, , { onSelect }]: MountArgs) {
        select = (name: string) =>
          onSelect(model.buildings.find((b) => b.name === name)!)

        return { dispose() {} }
      },
    }))

    const page = mount(Campus, { attachTo: document.body })

    try {
      await settleCampus()
      for (const [name, size, approval, image] of [
        ['兴业苑2舍', 6, '9645929', 'xy4.jpg'],
        ['兴业苑3舍', 6, '5585015', 'xy4.jpg'],
        ['宁静苑9舍', 4, '5579664', 'nj5.jpg'],
      ] as const) {
        select(name)
        await flushPromises()
        expect(page.get('#cardRows').text()).toContain(
          lang === 'zh'
            ? '示例房型' + size + ' 人间'
            : 'Modelled room type' + size + ' beds',
        )
        expect(page.find('.sources a[href*="' + approval + '"]').exists()).toBe(
          true,
        )
        expect(page.find('.sources a[href$="' + image + '"]').exists()).toBe(
          true,
        )
        expect(page.find('.sources a[href*="12329601"]').exists()).toBe(false)

        expect(page.get('.sources').text()).toContain('23:30')
        expect(page.get('.sources a[href*="colleges.chat"]').text()).toBe(
          lang === 'zh' ? '学生住宿记录' : 'Student accounts',
        )

        const storeys = page.find('.sources a[href$=".pdf#page=21"]')

        expect(storeys.exists()).toBe(name === '兴业苑3舍')
        if (storeys.exists()) {
          expect(storeys.text()).toBe(
            lang === 'zh' ? '市教委公寓记录' : 'Municipal residence records',
          )
          expect(page.get('.sources').text()).toContain(
            lang === 'zh' ? '至少 5 层' : 'at least 5 storeys',
          )
        }
      }

      for (const [name, size, photo] of [
        ['知行苑5舍', 4, 'zx2.jpg'],
        ['知行苑7舍', 6, 'zx4.jpg'],
        ['知行苑8舍', 6, 'zx4.jpg'],
      ] as const) {
        select(name)
        await flushPromises()
        expect(page.get('#cardRows').text()).toContain(
          lang === 'zh'
            ? '示例房型' + size + ' 人间'
            : 'Modelled room type' + size + ' beds',
        )
        expect(page.find('.sources a[href$="/' + photo + '"]').exists()).toBe(
          true,
        )
        expect(page.find('.sources a[href$="/zhixingyuan.vue"]').exists()).toBe(
          true,
        )
        expect(page.find('.sources a[href*="12329601"]').exists()).toBe(false)
      }

      for (const [name, number, photo] of [
        ['宁静苑2舍', 9, 'nj1.jpg'],
        ['宁静苑3舍', 10, 'nj4.jpg'],
      ] as const) {
        select(name)
        await flushPromises()

        const link = page.get('.sources a[href$="/' + photo + '"]')

        expect(link.text()).toBe(
          lang === 'zh'
            ? '原 ' + number + ' 栋入口照片'
            : 'Former Hall ' + number + ' entrance photograph',
        )
      }

      select('明志苑1舍')
      await flushPromises()
      expect(page.find('.sources a[href*="colleges.chat"]').exists()).toBe(
        false,
      )
    } finally {
      page.unmount()
      vi.doUnmock('@/components/cqupt-campus/renderer/view')
      window.history.replaceState({}, '', '/')
    }
  },
)

it.each([
  ['zh', '游泳池', '北侧弧形小池', '泳池卫星影像'],
  ['en', 'Swimming Pools', 'Curved pool to the north', 'Pool imagery'],
])(
  '%s 泳池详情区分标准池和北侧小池，可核对水面轮廓',
  async (lang, name, small, source) => {
    const { readFileSync } = await import('node:fs')

    window.history.replaceState({}, '', '?sources&lang=' + lang)
    vi.stubGlobal('matchMedia', () => new EventTarget())
    vi.stubGlobal('fetch', async (url: string) => ({
      ok: true,
      json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
    }))
    vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
      mountCampus(...[, , model, , { onSelect }]: MountArgs) {
        return {
          dispose() {},
          locate(id: string) {
            onSelect(model.fields.find((field) => field.id === id)!)
          },
        }
      },
    }))

    const page = mount(Campus, { attachTo: document.body })

    try {
      await settleCampus()
      await page.get('button[aria-label="' + name + '"]').trigger('click')
      expect(page.get('#cardRows').text()).toContain(small + '1')
      expect(page.get('#cardRows').text()).toContain(
        lang === 'zh' ? '训练跳台（示意）' : 'Diving platforms (illustrated)',
      )
      expect(page.get('#cardRows').text()).toContain(
        lang === 'zh' ? '3 米、5 米' : '3 m and 5 m',
      )

      const link = page
        .get('.sources')
        .findAll('a')
        .find((a) => a.text() === source)!

      expect(link.attributes('href')).toContain('center=106.60482,29.53625')
    } finally {
      page.unmount()
      vi.doUnmock('@/components/cqupt-campus/renderer/view')
      window.history.replaceState({}, '', '/')
    }
  },
)

it('沿用快进按钮，短按跳六小时，长按在同一时刻比较不同日期', async () => {
  const { readFileSync } = await import('node:fs')
  const skip = vi.fn()
  const cycleDay = vi.fn()

  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal('fetch', async (url: string) => ({
    ok: true,
    json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
  }))
  vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
    mountCampus: () => ({ skip, cycleDay, dispose() {} }),
  }))

  const page = mount(Campus, { attachTo: document.body })

  try {
    await settleCampus()
    expect(page.find('.cap select').exists()).toBe(false)

    const button = page.get('#time')

    const dispatch = (type: string, timeStamp: number) => {
      const event = new MouseEvent(type, { bubbles: true })

      Object.defineProperty(event, 'timeStamp', { value: timeStamp })
      button.element.dispatchEvent(event)
    }

    dispatch('pointerdown', 250)
    dispatch('click', 300)
    dispatch('pointerdown', 400)
    dispatch('pointerup', 1000)
    dispatch('pointerleave', 1000)
    dispatch('click', 1000)
    expect(skip).toHaveBeenCalledTimes(1)
    expect(cycleDay).toHaveBeenCalledTimes(1)
    dispatch('pointerdown', 1100)
    window.dispatchEvent(new Event('blur'))
    dispatch('click', 1800)
    expect(skip).toHaveBeenCalledTimes(2)
    expect(cycleDay).toHaveBeenCalledTimes(1)
  } finally {
    page.unmount()
    vi.restoreAllMocks()
    vi.doUnmock('@/components/cqupt-campus/renderer/view')
  }
})

it('只画外壳的建筑卡片只显示名称，选回图书馆后恢复状态和楼层', async () => {
  const { readFileSync } = await import('node:fs')

  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal('fetch', async (url: string) => ({
    ok: true,
    json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
  }))

  let exterior = true

  vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
    mountCampus(...[, , model, , { onState, onSelect }]: MountArgs) {
      return {
        dispose() {},
        locate(id: string) {
          const place = model.buildings.find((b) =>
            exterior ? !b.name : b.id === id,
          )!

          onSelect(place)
          onState({
            ...initialState,
            status: exterior ? '' : '开放阅览',
            levels: 4,
            floorMode: 0,
          })
        },
      }
    },
  }))

  const page = mount(Campus, { attachTo: document.body })

  try {
    await settleCampus()

    const pick = page.get('button[aria-label="老图书馆"]')

    await pick.trigger('click')
    expect(page.get('#cardTitle').text()).not.toBe('')
    expect(page.get('#cardRows').text()).toBe('')
    expect(page.get<HTMLElement>('#cardStatus').element.hidden).toBe(true)
    expect(page.get<HTMLDListElement>('#cardRows').element.hidden).toBe(true)
    exterior = false
    await pick.trigger('click')
    expect(page.get<HTMLElement>('#cardStatus').element.hidden).toBe(false)
    expect(page.get('#cardRows').text()).toContain('共 4 层')
  } finally {
    page.unmount()
    vi.doUnmock('@/components/cqupt-campus/renderer/view')
  }
})

it('整栋与单层详情直接显示楼层操作，均省略人物活动汇总', async () => {
  const { readFileSync } = await import('node:fs')

  window.history.replaceState({}, '', '?lang=zh')
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal('fetch', async (url: string) => ({
    ok: true,
    json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
  }))

  vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
    mountCampus(...[, , model, , { onSelect, onState }]: MountArgs) {
      const showFloor = (floorMode: number) =>
        onState({
          ...initialState,
          venueAction: 'reading',
          levels: 4,
          floorMode,
        })

      return {
        dispose() {},
        locate(id: string) {
          onSelect(model.buildings.find((b) => b.id === id)!)
          showFloor(0)
        },
        showFloor,
      }
    },
  }))

  const page = mount(Campus, { attachTo: document.body })

  try {
    await settleCampus()
    await page.get('button[aria-label="老图书馆"]').trigger('click')

    const card = page.get('#card')

    expect(card.get('#cardTitle').text()).toBe('老图书馆')
    expect(card.text()).not.toContain('楼内实况')
    await card.get('button[data-action="查看第 1 层"]').trigger('click')
    expect(card.get('#cardRows').text()).toContain('第 1 层')
    expect(card.text()).not.toContain('本层实况')
    expect(card.find('button[data-action="查看第 2 层"]').exists()).toBe(true)
  } finally {
    page.unmount()
    vi.doUnmock('@/components/cqupt-campus/renderer/view')
  }
})

it('运动场详情按当前在场人员显示按钮，点击定位正在游泳的学生', async () => {
  const { readFileSync } = await import('node:fs')

  window.history.replaceState({}, '', '?lang=zh')
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => ({
      ok: true,
      json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
    })),
  )

  const locate = vi.fn()

  vi.doMock('@/components/cqupt-campus/renderer/view', () => ({
    mountCampus(...[, , model, , { onSelect, onState }]: MountArgs) {
      locate.mockImplementation((id) => {
        const pool = model.fields.find((p) => p.id === id)

        if (!pool) return

        onSelect(pool)
        onState({
          ...initialState,
          fieldActivity: {
            total: 2,
            samples: [{ id: 'swimmer-1', kind: 'swimmer' }],
          },
        })
      })

      return { locate, dispose() {} }
    },
  }))

  const page = mount(Campus, { attachTo: document.body })

  try {
    await settleCampus()
    await page.get('button[aria-label="游泳池"]').trigger('click')
    await page.get('button[data-action="查看泳者"]').trigger('click')
    expect(locate).toHaveBeenLastCalledWith('swimmer-1')
  } finally {
    page.unmount()
    vi.doUnmock('@/components/cqupt-campus/renderer/view')
  }
})

it('无种子入口生成可重开的同世界地址，保留语言、资料参数和锚点', async () => {
  window.history.replaceState({}, '', '/cqupt-campus/?lang=en&sources#bottom')
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [] }),
    }),
  )

  const first = mount(Campus)

  await flushPromises()

  const url = new URL(location.href)

  first.unmount()
  try {
    expect(url.searchParams.get('seed')).toMatch(/^[a-f0-9]{16}$/)
    expect(url.searchParams.get('lang')).toBe('en')
    expect(url.searchParams.has('sources')).toBe(true)
    expect(url.hash).toBe('#bottom')

    const reopened = mount(Campus)

    await flushPromises()
    expect(location.href).toBe(url.href)
    reopened.unmount()
  } finally {
    window.history.replaceState({}, '', '/')
  }
})
