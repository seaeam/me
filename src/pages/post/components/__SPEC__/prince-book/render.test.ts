import { expect, it } from 'vitest'
import { frameQueue, rehearsal } from '../../prince-book/render'

it('渲染繁忙时只保留最后一个滚动位置，倒滚不会积压旧指令', () => {
  const received: number[] = []
  const queue = frameQueue<number>((v) => received.push(v))

  queue.offer(4)
  queue.offer(5)
  queue.offer(1)
  expect(received).toEqual([4])
  queue.done()
  expect(received).toEqual([4, 1])
  queue.done()
  queue.offer(0)
  expect(received).toEqual([4, 1, 0])
})

it('封面升起途中不抢绘立体插页，停稳后再准备第一张', () => {
  for (const t of [0.13, 0.35, 0.65, 1, 1.17]) {
    expect(rehearsal(t)).toEqual([])
  }

  expect(rehearsal(1.18)).toEqual([0])
})

it('在书页可见前准备对应的场景，停读时不重复创建', () => {
  expect(rehearsal(0.1)).toEqual([])
  expect(rehearsal(1.2)).toEqual([0])
  expect(rehearsal(4.7)).toEqual([0, 1])
  expect(rehearsal(8.1)).toEqual([1, 2])
  expect(rehearsal(13)).toEqual([2])
})

it('封皮同时使用两种材质，纹理队列只收录真实的贴图和独立图层', async () => {
  const { MeshBasicMaterial, Texture } = await import('three')
  const { pageMaps } = await import('../../prince-book/pages')

  const image = new Texture(),
    layer = new Texture()

  const pearl = new MeshBasicMaterial()
  const ink = new MeshBasicMaterial({ map: image })

  ink.userData.layer = layer
  expect(pageMaps([pearl, ink])).toEqual([image, layer])
  expect(pageMaps(pearl)).toEqual([])
})

it('页头空闲时先准备星球，再给扉页、玫瑰、麦田排练，滚动后停止后台排练', async () => {
  const { warmup } = await import('../../prince-book/render')
  const queue = warmup()

  expect(queue.next()).toBe(5.28)
  expect(queue.next()).toBe(3.57)
  expect(queue.next()).toBe(8.51)
  expect(queue.next()).toBe(11.74)
  expect(queue.next()).toBeUndefined()

  const abort = warmup()

  abort.next()
  abort.stop()
  expect(abort.next()).toBeUndefined()
})

it('两个引擎都能并行编译，只有存在延迟上传的 WebKit 需要逐页试绘', async () => {
  const { requiresProof } = await import('../../prince-book/render')

  expect(
    requiresProof('AppleWebKit/605.1.15 Version/26.4 Safari/605.1.15'),
  ).toBe(true)
  expect(
    requiresProof('AppleWebKit/537.36 HeadlessChrome/158.0.0.0 Safari/537.36'),
  ).toBe(false)
  expect(requiresProof('Gecko/20100101 Firefox/137.0')).toBe(false)
})
it('Blink 页头分批准备星球和玻璃罩，滚动后取消剩余工作', async () => {
  const { warmup } = await import('../../prince-book/render')
  const queue = warmup(false)

  expect(queue.next()).toBe(1.18)
  expect(queue.next()).toBe(8.51)
  expect(queue.next()).toBeUndefined()

  const immediate = warmup(false)

  immediate.next()
  immediate.stop()
  expect(immediate.next()).toBeUndefined()
})
it('封面从画外准备，同尺寸通知不清空已经绘制的画布', async () => {
  const { initialBinding, sameView } = await import('../../prince-book/render')
  const view = { width: 1500, height: 840, ratio: 2 }

  expect(initialBinding(0)).toBe(0.12)
  expect(initialBinding(3.7)).toBe(3.7)
  expect(sameView(view, { ...view })).toBe(true)
  expect(sameView(view, { ...view, ratio: 1 })).toBe(false)
})
