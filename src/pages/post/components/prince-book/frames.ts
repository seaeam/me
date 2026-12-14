import sheet from './sketches/frames.svg?no-inline'
import { illustration } from './emblems'
import type { Moment } from './moments'

// 远景随词长铺开，近景保持比例。第四项留空时沿用原有的词旁动作。
type Frame = [land: string, left: string, right: string, subject?: string]

const frames: Partial<Record<Moment[1], Frame>> = {
  friend: ['paper', 'post', 'post', 'scene-bond'],
  frost: ['ice', 'frosted', 'frosted'],
  pencils: ['paper', 'crayons', 'crayons'],
  flight: ['sky', 'cloud', 'cloud', 'plane'],
  sleep: ['night', 'cloud', 'stars'],
  alone: ['night', 'ridge', 'stars'],
  dunes: ['sand', 'dune', 'dune'],
  raft: ['sea', 'wave', 'wave', 'scene-waves'],
  shelter: ['meadow', 'fence', 'grass', 'box'],
  pasture: ['meadow', 'grass', 'fence', 'sheep'],
  string: ['paper', 'knot', 'knot', 'scene-bond'],
  orbit: ['cosmos', 'stars', 'orbit', 'planet'],
  asteroid: ['cosmos', 'orbit', 'stars', 'planet'],
  paints: ['paper', 'daubs', 'daubs', 'scene-pencils'],
  window: ['sill', 'shutter', 'shutter'],
  baobab: ['earth', 'trunk', 'trunk', 'tree'],
  sprout: ['earth', 'root', 'grass'],
  thicket: ['meadow', 'grass', 'grass', 'scene-sprout'],
  nursery: ['meadow', 'seedling', 'seedling', 'scene-sprout'],
  sad: ['shade', 'drops', 'ridge'],
  twilight: ['dusk', 'hill', 'hill', 'sunset'],
  thorns: ['leaf', 'thorn', 'thorn'],
  rain: ['pool', 'drops', 'drops'],
  mushroom: ['earth', 'toadstool', 'toadstool', 'scene-sprout'],
  petals: ['blossom', 'briar', 'leaves'],
  bud: ['leaf', 'leaves', 'leaves', 'bloom'],
  sunrise: ['dawn', 'hill', 'grass'],
  perfume: ['blossom', 'briar', 'falling', 'scene-wind'],
  love: ['blossom', 'leaves', 'briar'],
  wind: ['sky', 'leaves', 'cloud'],
  flock: ['sky', 'cloud', 'cloud'],
  lava: ['dusk', 'crater', 'crater', 'volcano'],
  wings: ['meadow', 'flower', 'leaves', 'butterfly'],
  cool: ['night', 'leaves', 'stars', 'scene-wind'],
  throne: ['velvet', 'ermine', 'ermine', 'crown'],
  justice: ['paper', 'scale', 'scale', 'crown'],
  praise: ['velvet', 'laurel', 'laurel', 'star'],
  applause: ['velvet', 'curtain', 'curtain', 'hat'],
  cellar: ['shade', 'bottles', 'bottles', 'bottle'],
  glint: ['cosmos', 'stars', 'stars', 'star'],
  island: ['sea', 'wave', 'palm', 'scene-sunrise'],
  drawer: ['wood', 'handle', 'handle', 'lock'],
  lamp: ['night', 'lamp', 'stars', 'scene-light'],
  sunshine: ['dawn', 'hill', 'cloud', 'scene-sunrise'],
  atlas: ['paper', 'pages', 'pages', 'map'],
  waves: ['sea', 'wave', 'wave'],
  summit: ['ice', 'peak', 'peak', 'mountain'],
  brief: ['blossom', 'falling', 'falling', 'scene-petals'],
  dance: ['velvet', 'curtain', 'curtain', 'scene-song'],
  poles: ['ice', 'peak', 'frosted', 'lantern'],
  earth: ['cosmos', 'orbit', 'stars', 'earth'],
  bracelet: ['sand', 'coil', 'coil', 'snake'],
  roots: ['earth', 'root', 'root'],
  three: ['sand', 'dune', 'grass'],
  snow: ['ice', 'frosted', 'peak', 'scene-frost'],
  roses: ['blossom', 'briar', 'briar', 'rose'],
  meadow: ['meadow', 'flower', 'grass'],
  orchard: ['meadow', 'apple', 'apple', 'fox'],
  bond: ['meadow', 'stalks', 'grass'],
  grain: ['harvest', 'stalks', 'stalks', 'wheat'],
  wheat: ['harvest', 'stalks', 'stalks'],
  vines: ['leaf', 'grapes', 'grapes', 'scene-wind'],
  bellJar: ['glass', 'glass', 'glass', 'rose'],
  railway: ['rail', 'signal', 'signal', 'train'],
  carriage: ['sill', 'curtain', 'curtain', 'scene-dunes'],
  spring: ['pool', 'reeds', 'reeds', 'drop'],
  moonlight: ['night', 'night-sand', 'night-sand', 'scene-alone'],
  oasis: ['sand', 'palm', 'dune', 'well'],
  treasure: ['dusk', 'house', 'house', 'star'],
  reflections: ['pool', 'wave', 'wave', 'scene-sunrise'],
  yule: ['night', 'pine', 'pine', 'star'],
  well: ['pool', 'stone', 'stone', 'well'],
  honey: ['dawn', 'dune', 'hill'],
  wall: ['sand', 'stone', 'stone', 'wall'],
  scarf: ['dawn', 'tassel', 'tassel', 'scarf'],
  constellation: ['cosmos', 'stars', 'stars', 'rose'],
  melody: ['pool', 'drops', 'reeds', 'scene-song'],
  laughter: ['cosmos', 'stars', 'stars', 'scene-listen'],
  listen: ['night', 'stars', 'stars'],
  letter: ['paper', 'post', 'post', 'paper'],
}

export function frameWord(mark: HTMLElement, effect: Moment[1]) {
  const frame = frames[effect]

  if (!frame) return

  const [land, left, right, subject] = frame
  const ns = 'http://www.w3.org/2000/svg'
  const drawing = document.createElementNS(ns, 'svg')

  mark.dataset.frame = effect
  mark.dataset.land = land
  drawing.classList.add('folio-frame')
  drawing.setAttribute('aria-hidden', 'true')
  drawing.setAttribute('focusable', 'false')

  for (const id of ['land-' + land, left, right]) {
    const layer = document.createElementNS(ns, 'use')

    layer.setAttribute('href', sheet + '#' + id)
    layer.setAttribute('width', '100%')
    layer.setAttribute('height', '100%')
    drawing.append(layer)
  }

  mark.append(drawing)

  if (effect === 'listen') mark.dataset.subject = 'bell'
  if (!subject) return

  if (subject.startsWith('scene-')) {
    mark.append(illustration(subject, 100, 26))
  } else {
    mark.dataset.subject = subject
    mark.append(illustration(subject, 40, 28))
  }
}
