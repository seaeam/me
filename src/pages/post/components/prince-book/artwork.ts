import type { Ink } from './prints'

const files = import.meta.glob<string>(
  '../../../../assets/prince/theatre/*.webp',
  { eager: true, query: '?url', import: 'default' },
)

type Sheet = 'planet' | 'clouds' | 'pilot' | 'botany' | 'vixen' | 'garden'

export function gallery(
  open = async (name: Sheet) => {
    const url = files['../../../../assets/prince/theatre/' + name + '.webp']
    const result = await fetch(url)

    if (!result.ok) throw new Error('Missing illustration ' + name)

    return createImageBitmap(await result.blob())
  },
) {
  const queue = new Map<Sheet, Promise<ImageBitmap>>()
  const images = new Map<Sheet, ImageBitmap>()

  function read(name: Sheet) {
    const found = queue.get(name)

    if (found) return found

    const pending = open(name)
      .then((bitmap) => {
        images.set(name, bitmap)

        return bitmap
      })
      .catch((error) => {
        queue.delete(name)
        throw error
      })

    queue.set(name, pending)

    return pending
  }

  return { read, images }
}

export const library = gallery()

export const prepare = (...names: Sheet[]) =>
  Promise.all(names.map(library.read))

// All frames use coordinates in the original printed sheet.
export const regions = {
  hedge: ['garden', 0, 0, 1254, 382],
  hills: ['garden', 0, 385, 1254, 298],
  plane: ['pilot', 903, 639, 613, 330],
  fox: ['vixen', 71, 0, 468, 995],
  plume: ['vixen', 613, 33, 907, 367],
  poppies: ['vixen', 552, 410, 968, 580],
  planet: ['planet', 97, 35, 1056, 1196],
  moon: ['clouds', 0, 0, 1254, 354],
  sun: ['clouds', 0, 356, 1254, 337],
  blush: ['clouds', 0, 710, 1254, 216],
  verge: ['clouds', 0, 940, 1254, 307],
  blossom: ['botany', 3, 27, 533, 473],
  stalk: ['botany', 548, 3, 413, 507],
  can: ['botany', 10, 531, 477, 476],
  volcano: ['botany', 490, 513, 529, 507],
  wheat: ['botany', 1026, 516, 500, 507],
} as const

export type PrintName = keyof typeof regions

export function stamp(
  c: Ink,
  name: PrintName,
  x: number,
  y: number,
  width: number,
  height?: number,
) {
  const [sheet, l, t, w, h] = regions[name]
  const source = library.images.get(sheet)

  if (!source) return

  const size = height ?? (width * h) / w

  c.drawImage(source, l, t, w, h, x, y, width, size)
}

export const paperStock = () =>
  prepare('planet', 'clouds', 'vixen', 'botany', 'garden', 'pilot')
