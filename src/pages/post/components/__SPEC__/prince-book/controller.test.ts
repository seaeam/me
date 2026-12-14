import { afterEach, expect, it, vi } from 'vitest'
import { mountBook } from '../../prince-book/controller'

const film = {
  resize: vi.fn(),
  paint: vi.fn(),
  prepare: vi.fn(function* () {
    yield drawScene()
    yield drawScene()
  }),
}

const drawScene = vi.fn()

vi.mock('../../prince-book/film', () => ({ cinema: () => film }))

function startBook() {
  vi.stubGlobal('devicePixelRatio', 2)
  vi.stubGlobal(
    'Worker',
    class {
      postMessage() {}
      terminate() {}
    },
  )
  vi.stubGlobal('OffscreenCanvas', class {})
  vi.stubGlobal('WebGL2RenderingContext', class {})

  const canvas = {
    parentElement: { clientWidth: 1640, clientHeight: 996 },
    transferControlToOffscreen: () => ({}),
  } as unknown as HTMLCanvasElement

  return mountBook(canvas, canvas, false, vi.fn(), vi.fn())
}

afterEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
})

it('在页头准备信封和玫瑰的画布，首次滑动就能绘制', async () => {
  const book = startBook()

  try {
    await vi.dynamicImportSettled()
    book.paint(0.5, 1, false)
    expect(film.paint).toHaveBeenCalledWith(0.5, 1, false)
  } finally {
    book.dispose()
  }
})

it('只看页头时不生成后续章节的大幅插画', async () => {
  vi.stubGlobal('requestIdleCallback', (fn: () => void) => fn())

  const book = startBook()

  try {
    await vi.dynamicImportSettled()
    expect(drawScene).not.toHaveBeenCalled()
  } finally {
    book.dispose()
  }
})

it('入场和回滚时暂停后续插画预绘，停下后继续，离开后停止', async () => {
  vi.useFakeTimers()

  const idle: (() => void)[] = []

  vi.stubGlobal('requestIdleCallback', (fn: () => void) => idle.push(fn))

  const book = startBook()

  await vi.dynamicImportSettled()
  book.paint(0.6, 1, false)
  idle.shift()?.()
  expect(drawScene).not.toHaveBeenCalled()

  vi.advanceTimersByTime(250)
  idle.shift()?.()
  expect(drawScene).not.toHaveBeenCalled()

  vi.advanceTimersByTime(250)
  book.paint(0.45, 1.5, false)
  idle.shift()?.()
  expect(drawScene).not.toHaveBeenCalled()

  vi.advanceTimersByTime(500)
  book.paint(0.45, 2, false)
  idle.shift()?.()
  expect(drawScene).toHaveBeenCalledTimes(1)

  book.dispose()
  idle.shift()?.()
  expect(drawScene).toHaveBeenCalledTimes(1)
})
