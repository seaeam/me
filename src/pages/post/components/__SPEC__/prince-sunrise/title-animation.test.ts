// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import PrinceLettering from '../../prince-lettering/index.vue'
import PrinceSunrise from '../../prince-sunrise/index.vue'
import { mountSunrise } from '../../prince-sunrise/scene'

vi.mock('../../prince-sunrise/scene', () => ({
  mountSunrise: vi.fn(() => vi.fn()),
}))
vi.mock('../../prince-sunrise/motion', () => ({
  followPointer: () => vi.fn(),
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('CanvasRenderingContext2D', class {})
})

function enterArticle(touch: boolean, strokes: Promise<void>[]) {
  vi.stubGlobal('matchMedia', () => ({ matches: touch }))

  return mount(PrinceSunrise, {
    props: { locale: 'zh' },
    slots: {
      default: () =>
        h(PrinceLettering, {
          onVnodeMounted({ el }) {
            Object.assign(el!, {
              getAnimations: ({ subtree }: { subtree?: boolean } = {}) =>
                subtree ? strokes.map((finished) => ({ finished })) : [],
            })
          },
        }),
    },
  })
}

it.each([
  ['触屏正在书写', true, [new Promise<void>(() => {})]],
  ['桌面正在书写', false, [new Promise<void>(() => {})]],
  ['触屏关闭动效', true, []],
] as const)('%s 时直接绘制日出', async (_, touch, strokes) => {
  const page = enterArticle(touch, [...strokes])

  try {
    await vi.waitFor(() => expect(mountSunrise).toHaveBeenCalledOnce())
  } finally {
    page.unmount()
  }
})

it('离开文章时停止已启动的绘制', async () => {
  const stop = vi.fn()

  vi.mocked(mountSunrise).mockReturnValueOnce(stop)

  const page = enterArticle(true, [])

  await vi.waitFor(() => expect(mountSunrise).toHaveBeenCalledOnce())

  page.unmount()
  expect(stop).toHaveBeenCalledOnce()
})
