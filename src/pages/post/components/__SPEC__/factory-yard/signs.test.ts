// @vitest-environment jsdom
import { Matrix4, Mesh, MeshBasicMaterial } from 'three'
import { expect, it, vi } from 'vitest'
import { configure } from '../../factory-yard/platform'

it('场景标牌原地重绘双语文字，复用纹理、几何和锚点', async () => {
  const context = {
    measureText: (value: string) => ({ width: value.length * 12 }),
    clearRect: vi.fn(),
    fillText: vi.fn(),
  }

  const canvas = { width: 0, height: 0, getContext: () => context }

  configure({
    locale: 'zh',
    textureCanvas: () => canvas,
    colors: { '--ink': '#000', '--mono': 'monospace' },
  })

  const { Part, setSignLocale } =
    await import('../../factory-yard/vendor/yard/kernel/part')

  const sign = new Part()
    .text(new Matrix4(), 'WAREHOUSE 01', 0, 0, 1, 'ink', 'middle')
    .build().children[0]

  if (!(sign instanceof Mesh) || !(sign.material instanceof MeshBasicMaterial))
    throw new Error('Expected a sign mesh with a basic material')

  const texture = sign.material.map
  const geometry = sign.geometry
  const [initialText, anchor, baseline] = context.fillText.mock.calls[0]

  expect(initialText).toBe('一号仓库')
  setSignLocale('en')
  expect(context.fillText).toHaveBeenLastCalledWith(
    'WAREHOUSE 01',
    anchor,
    baseline,
  )
  setSignLocale('zh')
  expect(context.fillText).toHaveBeenLastCalledWith(
    '一号仓库',
    anchor,
    baseline,
  )
  expect(canvas.width).toBeGreaterThanOrEqual(
    context.measureText('WAREHOUSE 01').width,
  )
  expect(sign.material.map).toBe(texture)
  expect(sign.geometry).toBe(geometry)
})
