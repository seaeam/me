import { it, expect, vi } from 'vitest'

it('图版解码前共用同一请求，按需读入，失败的版画能重试', async () => {
  const { gallery } = await import('../../prince-book/artwork')

  const open = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ width: 20 })

  const prints = gallery(open)

  expect(open).toHaveBeenCalledTimes(0)
  await expect(prints.read('planet')).rejects.toThrow('offline')

  const a = prints.read('planet')
  const b = prints.read('planet')

  expect(await a).toEqual(await b)
  expect(open).toHaveBeenCalledTimes(2)
})
it('裁片两端粘在纸上，同一条折线左右折页保留纸长', async () => {
  const { crease } = await import('../../prince-book/cutout')

  for (const q of [0, 0.3, 0.66, 1]) {
    const base = crease(0.75, 0, q),
      tip = crease(0.75, 1, q)

    expect(base.z).toBe(0)
    expect(base.y).toBeCloseTo(0)
    expect(Math.hypot(tip.z, tip.y)).toBeCloseTo(1)
  }
})
it('书中三幕的远近景、花园和双翼机在首次折页前可用', async () => {
  const { regions } = await import('../../prince-book/artwork')

  expect(regions.hills[0]).toBe('garden')
  expect(regions.plane[0]).toBe('pilot')
})
it('只保留立体书用的图版，正文不会为剪贴人物下载整张图集', async () => {
  const { regions } = await import('../../prince-book/artwork')

  expect(new Set(Object.values(regions).map(([sheet]) => sheet))).toEqual(
    new Set(['planet', 'pilot', 'vixen', 'garden', 'clouds', 'botany']),
  )
})
it('画纸上只有正在画的笔迹和手，铅笔、袖口和手臂共用一个笔尖坐标，不拼贴位图', async () => {
  const { drawingBoard } = await import('../../prince-book/childhood')
  const { inkRecorder } = await import('./ink-recorder')
  const { c, paths, images } = inkRecorder()

  drawingBoard({ c, p: 0.16, night: false, time: 0 }, 1200, 800, 1)
  expect(images).toEqual([])
  expect(paths.some((d) => d.startsWith('M12 247'))).toBe(true)
  expect(paths.some((d) => d.includes('2925 4396'))).toBe(true)
})
it('沙漠相遇用同一本画册的线条完成，不加载写实剪贴画', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { encounter } = await import('../../prince-book/encounter')
  const { c, images } = inkRecorder()

  for (const p of [0.19, 0.39, 0.52, 0.822])
    encounter({ c, p, time: 0, night: false })

  expect(images).toHaveLength(0)
})
it.each(Array.from({ length: 25 }, (_, i) => i + 3))(
  '第 %i 章只有手绘线稿和画布缓存，不拼贴书内图版',
  async (n) => {
    const { shots } = await import('../../prince-book/score')
    const { inkRecorder } = await import('./ink-recorder')
    const { c, images, paths } = inkRecorder()
    const { library } = await import('../../prince-book/artwork')

    for (const p of [0.16, 0.4, 0.65, 0.81])
      shots[n - 1]({ c, p, night: false, time: 0 })

    expect(
      images.filter((img) =>
        [...library.images.values()].some((value) => value === img),
      ),
    ).toHaveLength(0)
    expect(paths.length).toBeGreaterThan(0)
  },
)
it('握笔时中指垫在杆后，食指和拇指从笔杆两侧压住握点', async () => {
  const { drawingBoard } = await import('../../prince-book/childhood')
  const { inkRecorder } = await import('./ink-recorder')
  const { c, paths } = inkRecorder()

  drawingBoard({ c, p: 0.16, night: false, time: 0 }, 1200, 800, 1)

  const shaft = paths.findIndex((d) => d.startsWith('M12 247'))

  expect(paths.slice(0, shaft).some((d) => d.startsWith('M40 131'))).toBe(true)

  const after = paths.slice(shaft)

  expect(after.some((d) => d.startsWith('M41 92'))).toBe(true)
  expect(after.some((d) => d.startsWith('M228 170'))).toBe(true)
})
