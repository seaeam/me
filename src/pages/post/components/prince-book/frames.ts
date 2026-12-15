import sheet from './sketches/frames.svg?no-inline'
import type { Moment } from './moments'

// 每一幅画按景深叠放。首层铺开到词宽，近景在图稿中按各自的锚点对齐。
const layers: Partial<Record<Moment[1], string[]>> = {
  forest: ['glade', 'bracken', 'spruce', 'kitten'],
  dunes: ['mirage', 'ridge', 'sun', 'biplane'],
  asteroid: ['ellipse', 'planet', 'satellite'],
  baobab: ['roots', 'trunk', 'crown', 'seed'],
  lamp: ['beam', 'lamp', 'flame', 'dipper'],
  brief: ['zephyr', 'fading', 'petal', 'shed'],
  roses: ['arbour', 'trellis', 'buds', 'butterfly'],
  orchard: ['meadow', 'bough', 'apples', 'tail', 'fox'],
  grain: ['harvest', 'stalks', 'ears', 'chaff'],
  railway: ['viaduct', 'engine', 'steam'],
  moonlight: ['night', 'crescent', 'meteor', 'dune'],
  well: ['poolside', 'pulley', 'pail', 'reeds'],
  bellJar: ['dome', 'stem', 'bud', 'glint'],
}

export function frameWord(mark: HTMLElement, effect: Moment[1]) {
  const parts = layers[effect]

  if (!parts) return

  const ns = 'http://www.w3.org/2000/svg'
  const drawing = document.createElementNS(ns, 'svg')

  mark.dataset.frame = effect
  drawing.classList.add('folio-frame')
  drawing.setAttribute('aria-hidden', 'true')
  drawing.setAttribute('focusable', 'false')

  for (const id of parts) {
    const layer = document.createElementNS(ns, 'use')

    layer.dataset.part = id
    layer.setAttribute('href', sheet + '#' + id)
    layer.setAttribute('width', '100%')
    layer.setAttribute('height', '100%')
    drawing.append(layer)
  }

  mark.append(drawing)
}
