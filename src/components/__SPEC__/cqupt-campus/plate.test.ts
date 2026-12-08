// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { paperLayer } from '@/components/cqupt-campus/renderer/plate'

it('地形随晨昏连续变暗，同一视野只绘制一次昼夜两张底图', () => {
  const raster = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({
      setTransform: vi.fn(),
    } as Partial<CanvasRenderingContext2D> as CanvasRenderingContext2D)

  const grounds = { draw: vi.fn() }
  const samples: [CanvasImageSource, number][] = []

  const target = {
    globalAlpha: 1,
    drawImage(canvas: CanvasImageSource) {
      samples.push([canvas, this.globalAlpha])
    },
  }

  const view = {
    width: 200,
    height: 100,
    ratio: 1,
    zoom: 2,
    x: 40,
    y: 60,
    ink: { ground: '#ffffff' },
  }

  const night = { ground: '#151515' }

  try {
    const paper = paperLayer(grounds, night)

    for (const dusk of [0, 0.25, 0.75, 1, 0])
      paper.draw(
        target as Partial<CanvasRenderingContext2D> as CanvasRenderingContext2D,
        { ...view, dusk },
      )

    const dayCanvas = samples[0][0],
      nightCanvas = samples[2][0]

    expect(nightCanvas).not.toBe(dayCanvas)
    expect(samples).toEqual([
      [dayCanvas, 1],
      [dayCanvas, 1],
      [nightCanvas, 0.25],
      [dayCanvas, 1],
      [nightCanvas, 0.75],
      [nightCanvas, 1],
      [dayCanvas, 1],
    ])
    expect(grounds.draw.mock.calls.map((c) => c[2])).toEqual([view.ink, night])
    expect(target.globalAlpha).toBe(1)
  } finally {
    raster.mockRestore()
  }
})
