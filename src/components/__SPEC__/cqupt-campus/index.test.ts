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

  const offline = new Error('offline')
  const report = vi.spyOn(console, 'error').mockImplementation(() => {})

  const fetch = vi
    .fn()
    .mockRejectedValueOnce(offline)
    .mockResolvedValue({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [] }),
    })

  vi.stubGlobal('fetch', fetch)

  const page = mount(Campus)

  expect(page.get('[role="status"]').text()).toContain('正在加载')
  await flushPromises()
  expect(page.get('[role="status"]').text()).toContain('加载失败')
  expect(report).toHaveBeenCalledWith(expect.any(String), offline)
  report.mockRestore()
  await page.get('[role="status"] button').trigger('click')
  await flushPromises()
  expect(page.get('[role="status"]').text()).toContain('暂无')
  page.unmount()
})

it('恢复读者上次选择的主题，切换后记住新主题', async () => {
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
