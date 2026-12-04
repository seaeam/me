// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { startEmbedded } from '../embedded'

function mountMap() {
  const worker = Object.assign(new EventTarget(), {
    postMessage: vi.fn(),
    terminate: vi.fn(),
  })

  let intersect

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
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

  canvas.transferControlToOffscreen = () => surface
  document.body.replaceChildren(canvas)

  const loading = startEmbedded(canvas, () => worker)

  const report = (data) =>
    worker.dispatchEvent(new MessageEvent('message', { data }))

  return {
    worker,
    surface,
    loading,
    report,
    visibility: (visible) => intersect([{ isIntersecting: visible }]),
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
    expect.objectContaining({ type: 'init', canvas: surface }),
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
