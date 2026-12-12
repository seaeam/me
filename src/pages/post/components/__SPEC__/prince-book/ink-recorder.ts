import { vi, afterEach } from 'vitest'
import type { Ink } from '../../prince-book/prints'
import { library, regions } from '../../prince-book/artwork'

afterEach(() => {
  vi.unstubAllGlobals()
  library.images.clear()
})

export function inkRecorder() {
  const paths: string[] = [],
    images: unknown[] = []

  const dummy = () => {}
  const gradient = () => ({ addColorStop: dummy })

  const c = new Proxy(
    {
      globalAlpha: 1,
      createPattern: () => ({}),
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      drawImage: (img: unknown) => images.push(img),
    },
    { get: (target, name) => Reflect.get(target, name) ?? dummy },
  ) as unknown as Ink

  vi.stubGlobal(
    'Path2D',
    class {
      rect = dummy
      moveTo = dummy
      lineTo = dummy
      closePath = dummy
      constructor(d = '') {
        paths.push(d)
      }
    },
  )
  vi.stubGlobal('document', {
    createElement: () => ({ getContext: () => c }),
    createElementNS: () => ({
      setAttribute: dummy,
      getTotalLength: () => 500,
      getPointAtLength: () => ({ x: 12, y: 17 }),
    }),
  })
  for (const [name] of Object.values(regions))
    library.images.set(name, { width: 2048, height: 2048 } as ImageBitmap)

  return { c, paths, images }
}
