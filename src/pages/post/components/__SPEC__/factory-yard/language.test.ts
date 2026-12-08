// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import html from '../../factory-yard/index.html?raw'
import { mapLocale, yardText } from '../../factory-yard/i18n'
import { bindPanel, present } from '../../factory-yard/presentation'

it('中文地图在详情与浮标中翻译数据，操作仍发送原命令', () => {
  document.body.innerHTML = new DOMParser().parseFromString(
    html,
    'text/html',
  ).body.innerHTML
  document.documentElement.lang = 'zh-CN'
  vi.stubGlobal('matchMedia', () => new EventTarget())

  const send = vi.fn()
  const lifetime = new AbortController()

  try {
    bindPanel(send, lifetime.signal)
    present('card', {
      kind: 'Truck · flatbed',
      title: 'FB-01',
      status: 'loading at plant',
      rows: [
        ['Route', 'Plant 01 ⇄ Warehouse 01'],
        ['Speed', '15 km/h'],
      ],
      bar: { v: 3, max: 6, label: 'cargo 3/6 pallets · 1.5 t' },
      actions: ['Track'],
      canFollow: true,
    })
    expect(document.querySelector('#cardKind')!.textContent).toContain('平板')
    expect(document.querySelector('#cardTitle')!.textContent).toBe('FB-01')
    expect(document.querySelector('#cardRows')!.textContent).toContain('路线')
    expect(document.querySelector('#cardBar')!.textContent).toMatch(
      /3\/6.*托盘/,
    )

    const button = document.querySelector<HTMLButtonElement>('.act')!

    expect(button.textContent).toBe('追踪')
    button.click()
    expect(send).toHaveBeenCalledWith('action', 'Track')
    present('tagStop', { text: 'next · Warehouse 01', x: 50, y: 50 })
    expect(document.querySelector('#tagStop')!.textContent).toContain('仓库')
    present('readout', 'paused · nothing selected')
    expect(document.querySelector('#readout')!.textContent).toBe(
      '已暂停 · 未选中物件',
    )
    document.documentElement.lang = 'en'
    present('readout', 'paused · nothing selected')
    expect(document.querySelector('#readout')!.textContent).toBe(
      'paused · nothing selected',
    )
  } finally {
    vi.unstubAllGlobals()
    lifetime.abort()
    document.documentElement.lang = ''
    document.body.replaceChildren()
  }
})

it('地图按所选语言绘制地名和天气，保留车辆编号', () => {
  expect(mapLocale('?debug&lang=zh')).toBe('zh')
  expect(mapLocale('')).toBe('en')
  expect(yardText('DOCK 2', 'zh')).toBe('2 号装卸口')
  expect(yardText(' · night · fog', 'zh')).toBe(' · 夜间 · 雾')
  expect(yardText('FRT-7 · to Warehouse 01', 'zh')).toBe('FRT-7 · 前往一号仓库')
  expect(yardText('FRT-7 · to Warehouse 01', 'en')).toBe(
    'FRT-7 · to Warehouse 01',
  )
})

it('中文详情逐项显示住户的实时活动并保留价格中的千位分隔符', () => {
  expect(yardText('2 of 3 · making lunch, having lunch', 'zh')).toBe(
    '2/3 · 正在做午饭、正在吃午饭',
  )
  expect(yardText('SAR 164,000', 'zh')).toBe('164,000 里亚尔')
})

it('原地切换语言时保留暂停、跟随和选中详情，标注和操作按钮双向翻译', async () => {
  const { bindYardLanguage } = await import('../../factory-yard/i18n/document')

  document.body.innerHTML = new DOMParser().parseFromString(
    html,
    'text/html',
  ).body.innerHTML

  const get = (id: string) => document.getElementById(id)!

  try {
    const setLocale = bindYardLanguage(document)

    setLocale('zh')
    present('paused', true)
    present('card', {
      kind: 'Truck',
      title: 'FB-01',
      status: 'loading at plant',
      rows: [['Speed', '0 km/h']],
      actions: ['Track'],
      canFollow: true,
    })
    present('follow', true)
    present('tagSel', { text: 'FB-01 · loading at plant', x: 180, y: 105 })

    const action = document.querySelector<HTMLButtonElement>('.act')!

    action.focus()
    for (const locale of ['en', 'zh'] as const) {
      setLocale(locale)

      const zh = locale === 'zh'

      expect(get('cardTitle').textContent).toBe('FB-01')
      expect(get('card').hidden).toBe(false)
      expect(get('cardFollow').getAttribute('aria-pressed')).toBe('true')
      expect(get('pause').title).toBe(zh ? '继续（空格）' : 'Resume (Space)')
      expect(get('tagSel').textContent).toBe(
        zh ? 'FB-01 · 正在工厂装货' : 'FB-01 · loading at plant',
      )
      expect(get('cardRows').textContent).toContain(zh ? '速度' : 'Speed')
      expect(action.textContent).toBe(zh ? '追踪' : 'Track')
      expect(document.activeElement).toBe(action)
    }
  } finally {
    document.documentElement.lang = ''
    document.body.replaceChildren()
  }
})

it('启动时翻译地名和状态只匹配前缀相符的句式，同时保留带前置变量的翻译', () => {
  const exec = RegExp.prototype.exec
  const unrelated: string[] = []

  const probe = vi.spyOn(RegExp.prototype, 'exec').mockImplementation(function (
    this: RegExp,
    text,
  ) {
    if (
      text === 'a visitor from Orchard 82' &&
      this.source.startsWith('^back at the shop')
    )
      unrelated.push(this.source)

    return exec.call(this, text)
  })

  let translated

  try {
    translated = yardText('a visitor from Orchard 82', 'zh')
  } finally {
    probe.mockRestore()
  }

  expect(translated).toContain('的访客')
  expect(unrelated).toHaveLength(0)
  expect(yardText('17/42 pallets', 'zh')).toContain('托盘')
})
