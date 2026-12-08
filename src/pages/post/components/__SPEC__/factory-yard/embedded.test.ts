// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import type { WorkerResponse } from '../../factory-yard/types'
import { startEmbedded } from '../../factory-yard/embedded'

function mountMap() {
  const worker = Object.assign(new EventTarget(), {
    postMessage: vi.fn(),
    terminate: vi.fn(),
  })

  let intersect: (entries: { isIntersecting: boolean }[]) => void

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof intersect) {
        intersect = callback
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () =>
    Object.assign(new EventTarget(), { matches: false }),
  )

  const canvas = document.createElement('canvas'),
    surface = {}

  Object.defineProperty(canvas, 'transferControlToOffscreen', {
    value: () => surface,
  })
  document.body.replaceChildren(canvas)

  const loading = startEmbedded(canvas, 'zh', () => worker)

  const report = (data: WorkerResponse) =>
    worker.dispatchEvent(new MessageEvent('message', { data }))

  return {
    worker,
    surface,
    loading,
    report,
    visibility: (visible: boolean) => intersect([{ isIntersecting: visible }]),
  }
}

it('地图后台初始化失败时把错误交还给可重试的界面', async () => {
  const { worker, loading, report } = mountMap()

  report({ type: 'error', message: 'Map failed' })
  await expect(loading).rejects.toThrow('Map failed')
  expect(worker.terminate).toHaveBeenCalledOnce()
})

it('后台未就绪时文章仍能响应点击，地图就绪后才接通控件', async () => {
  const { worker, loading, report, surface } = mountMap()
  const ready = vi.fn()
  const articleButton = document.createElement('button')
  const onClick = vi.fn()

  articleButton.onclick = onClick
  document.body.append(articleButton)

  const settled = loading.then(ready)

  articleButton.click()
  await Promise.resolve()
  expect(onClick).toHaveBeenCalledOnce()
  expect(ready).not.toHaveBeenCalled()
  expect(worker.postMessage).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'init', canvas: surface, locale: 'zh' }),
    [surface],
  )
  report({ type: 'ready' })
  await settled
  expect(ready).toHaveBeenCalledOnce()
  window.dispatchEvent(new Event('pagehide'))
  expect(worker.terminate).toHaveBeenCalledOnce()
})

it('滚出文章中的地图时停止调度后台画面', async () => {
  const { worker, loading, report, visibility } = mountMap()

  report({ type: 'ready' })
  await loading
  visibility(false)
  expect(worker.postMessage).toHaveBeenCalledWith({
    type: 'visibility',
    visible: false,
  })
  visibility(true)
  expect(worker.postMessage).toHaveBeenCalledWith({
    type: 'visibility',
    visible: true,
  })
  window.dispatchEvent(new Event('pagehide'))
})

it('翻译导航引起换行时，将更新后的画布尺寸与语言一起交给原后台', async () => {
  const { loading, report, worker } = mountMap()

  report({ type: 'ready' })

  const setLanguage = await loading
  const stage = document.querySelector('canvas')!.parentElement!

  vi.spyOn(stage, 'clientWidth', 'get').mockReturnValue(810)
  vi.spyOn(stage, 'clientHeight', 'get').mockReturnValue(500)
  try {
    setLanguage('en')
    expect(worker.postMessage).toHaveBeenLastCalledWith({
      type: 'locale',
      locale: 'en',
      width: 810,
      height: 500,
    })
    expect(worker.terminate).not.toHaveBeenCalled()
  } finally {
    vi.restoreAllMocks()
    window.dispatchEvent(new Event('pagehide'))
  }
})
