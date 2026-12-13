import { factorySheet } from '@/components/terrain-landscape/factory-surface'
import { randomSource } from '@/components/terrain-landscape/scene'
import type { Ink } from './prints'

export type Shot = {
  c: Ink
  p: number
  time: number
  night: boolean
  composite?: (alpha: number, draw: Take) => void
  blade?: number
  visibleBottom?: number
  span?: number
  separateRose?: boolean
  guestOnly?: boolean
  scenery?: boolean
}

export type Take = (shot: Shot) => void

export function composite(shot: Shot, alpha: number, draw: Take) {
  if (alpha <= 0) return
  if (alpha < 1 && shot.composite) shot.composite(alpha, draw)
  else draw(shot)
}

export function cacheByTheme<T>(draw: (night: boolean) => T) {
  const prints = new Map<boolean, T>()

  return (night: boolean) => {
    if (!prints.has(night)) prints.set(night, draw(night))

    return prints.get(night)!
  }
}

export function place(
  c: Ink,
  x: number,
  y: number,
  draw: () => void,
  s = 1,
  rotation = 0,
) {
  c.save()
  c.translate(x, y)
  c.rotate(rotation)
  c.scale(s, s)
  draw()
  c.restore()
}

export function line(c: Ink, d: string, color = '#745941', width = 2) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke(new Path2D(d))
}

let paper: CanvasPattern | null

export function tooth(c: Ink) {
  if (paper) return paper

  const texture = factorySheet(180, 180)

  const dye = texture.getContext('2d')!
  const rand = randomSource(317)

  for (let i = 0; i < 7700; i++) {
    dye.fillStyle = ['#65484261', '#ffecc281', '#ece6ef70', '#81544352'][i % 4]
    dye.fillRect(rand() * 180, rand() * 180, rand() * 2.44, 0.9)
  }

  paper = c.createPattern(texture, 'repeat')

  return paper!
}

export function wash(
  c: Ink,
  d: string,
  light: string,
  shade: string,
  top: number,
  bottom: number,
  ink = '#6a5041',
) {
  const shape = new Path2D(d)

  c.save()

  const g = c.createLinearGradient(-20, top, 10, bottom)

  g.addColorStop(0, light)
  g.addColorStop(0.63, shade)
  g.addColorStop(1, light)
  c.fillStyle = g
  c.fill(shape)

  const opacity = c.globalAlpha

  c.globalAlpha *= 0.36
  c.fillStyle = tooth(c)
  c.fill(shape)
  c.globalAlpha = opacity
  c.setLineDash([4.1, 0.61, 2.17, 0.55])
  c.strokeStyle = ink
  c.lineWidth = 1.52
  c.stroke(shape)
  c.restore()
}

export function oval(
  c: Ink,
  x: number,
  y: number,
  rx: number,
  ry: number,
  tone: string,
) {
  c.fillStyle = tone
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fill()
}

export function shadow(c: Ink, x: number, y: number, w: number) {
  place(c, x, y, () => {
    c.scale(1, 0.14)

    const fog = c.createRadialGradient(0, 0, 0, 0, 0, w)

    fog.addColorStop(0, '#62465763')
    fog.addColorStop(1, '#68465800')
    c.fillStyle = fog
    c.fillRect(-w, -w, w * 2, w * 2)
  })
}

function strokes(d: string) {
  // 每次重新落笔都会重置 Canvas 虚线的起点。按绝对 M 分笔，分别量弧长。
  let distance = 0
  let last: DOMPoint | undefined

  const marks = d.split(/(?=M)/).map((raw) => {
    const path = raw.trim()
    const pen = document.createElementNS('http://www.w3.org/2000/svg', 'path')

    pen.setAttribute('d', path)

    const length = pen.getTotalLength()
    const from = last
    const to = pen.getPointAtLength(0)
    const move = from ? Math.hypot(to.x - from.x, to.y - from.y) * 0.42 : 0
    const start = distance + move

    last = pen.getPointAtLength(length)
    distance = start + length

    return { path, pen, start, length, from, to, move }
  })

  return { distance, marks, last }
}

const paths = new Map<string, ReturnType<typeof strokes>>()

export function pencilGrip(width: number) {
  const scale = width / 414

  return { x: -12 * scale, y: -247 * scale, scale }
}

function writingHand(c: Ink) {
  const skin = '#ffe1bb',
    shade = '#f5bb87',
    ink = '#684534'

  // The cuff and its continuation share a contour. Nothing ends at the wrist.
  wash(
    c,
    'M215 263 C246 240 260 191 299 168 Q374 211 435 286 C855 722 1650 2270 2925 4396 L2640 4566 C1530 2470 730 914 297 386 Q242 334 215 263Z',
    '#cc915f',
    '#92604a',
    212,
    596,
  )
  // 掌根接入袖口，蜷起的中指在笔杆后托住笔。
  wash(
    c,
    'M40 106C34 76 83 67 127 75Q162 77 204 108C234 132 258 155 320 188L248 293Q223 268 197 259Q166 251 134 230L77 199Z',
    skin,
    shade,
    75,
    301,
  )
  wash(
    c,
    'M63 180 Q44 204 70 228C81 241 118 255 145 247Q164 240 147 212L111 184Z',
    '#ffdbaf',
    '#e89f76',
    180,
    254,
  )
  wash(
    c,
    'M40 131C18 146 23 172 45 192 Q64 209 104 231 C127 244 150 232 137 214C125 198 104 191 89 180L69 132Z',
    skin,
    shade,
    135,
    247,
  )
  line(
    c,
    'M107 228Q103 218 116 208Q129 210 133 223 M162 198Q139 187 128 171',
    '#b47657',
    1.8,
  )
  wash(
    c,
    'M12 247 L39 210 L304 11 Q318 5 330 32 L58 234 Z',
    '#ffe083',
    '#eaa23c',
    11,
    211,
  )
  wash(
    c,
    'M12 247L39 210Q42 218 50 219L58 234Z',
    '#ffe9b4',
    '#f8ce91',
    206,
    235,
  )
  line(c, 'M56 211L310 19', '#fff6b5', 3.2)
  line(c, 'M12 247L25 231L31 240Z', '#453535', 4)
  wash(c, 'M304 11Q325 -5 337 10 Q348 23 330 32Z', '#fa9a71', '#d36554', 9, 32)
  line(c, 'M298 17L317 40M289 23L309 46', ink, 3)
  // 食指绕到左侧，拇指从右侧压下。两处指腹之间露出笔杆。
  wash(
    c,
    'M41 92C30 102 33 120 41 136L48 172C51 189 65 200 77 185Q86 175 83 158L78 124Q93 113 106 111',
    skin,
    shade,
    85,
    204,
  )
  line(
    c,
    'M41 92Q55 83 73 111L78 124 M48 144Q55 138 66 139 M53 149L60 146',
    '#aa694a',
    2.2,
  )
  wash(
    c,
    'M57 162 Q63 155 74 158 Q80 172 70 184 Q58 183 57 162Z',
    '#ffefd5',
    '#ffcca8',
    157,
    187,
    '#bf805f',
  )
  wash(
    c,
    'M228 170C199 150 197 135 168 131Q150 127 133 140L93 165C79 175 84 193 103 197Q122 201 156 184C178 191 189 219 222 223',
    skin,
    shade,
    75,
    301,
  )
  wash(
    c,
    'M94 176Q98 169 109 164L125 182Q117 193 102 191Q92 190 94 176Z',
    '#fff1d6',
    '#ffcba3',
    162,
    192,
    '#bf805f',
  )
  line(
    c,
    'M132 156Q141 158 146 170M138 152L144 156M232 240Q238 245 249 240',
    '#b57251',
    2.1,
  )
  wash(
    c,
    'M201 276 Q256 242 298 169 Q310 159 325 174 L357 206 Q328 279 247 328 L204 301Q191 292 201 276Z',
    '#d89a5b',
    '#af7253',
    166,
    328,
  )
  line(
    c,
    'M222 306Q298 267 344 191M257 326Q286 360 319 370M276 320L299 338',
    ink,
    3,
  )
  oval(c, 249, 279, 10, 10, '#764128')
  oval(c, 248, 277, 7, 7, '#ffcb62')
}

export function pencil(
  c: Ink,
  d: string,
  fraction: number,
  color: string,
  width = 157,
  inclination = 0.14,
  rest?: { x: number; y: number; lift: number; ink?: number },
) {
  if (fraction <= 0 && !rest) return

  let sketch = paths.get(d)

  if (!sketch) {
    sketch = strokes(d)
    paths.set(d, sketch)
  }

  const at = sketch.distance * fraction
  let point

  c.save()
  c.globalAlpha *= rest?.ink ?? 1
  for (const { path, pen, start, length, from, to, move } of sketch.marks) {
    const lengthDrawn = at - start

    if (lengthDrawn >= length || fraction >= 1) {
      line(c, path, color, 2.45)
      continue
    }
    if (lengthDrawn < 0 && from) {
      const u = 1 + lengthDrawn / move

      point = {
        x: from.x + (to.x - from.x) * u,
        y: from.y + (to.y - from.y) * u - 6 * Math.sin(Math.PI * u),
      }
    } else {
      if (lengthDrawn > 0)
        trace(c, path, lengthDrawn / length, length, color, 2.45)

      point = pen.getPointAtLength(lengthDrawn)
    }

    break
  }

  c.restore()

  // 落笔前与抬笔后，手仍在运动，笔迹只取首尾点之间的弧长。
  if (!point && rest) point = sketch.last
  if (!point) return

  const lift = rest?.lift ?? 0
  const x = point.x + ((rest?.x ?? point.x) - point.x) * lift

  const y =
    point.y +
    ((rest?.y ?? point.y) - point.y) * lift -
    23 * Math.sin(Math.PI * lift)

  place(
    c,
    x,
    y,
    () => {
      const grip = pencilGrip(width)

      c.translate(grip.x, grip.y)
      c.scale(grip.scale, grip.scale)
      writingHand(c)
    },
    1,
    inclination - 0.28 * lift + 0.052 * Math.sin(fraction * 2 * Math.PI),
  )
}

export function trace(
  c: Ink,
  d: string,
  fraction: number,
  length: number,
  color: string,
  width = 3,
) {
  c.save()
  c.setLineDash([length * fraction, length * 2])
  line(c, d, color, width)
  c.restore()
}

export function star(c: Ink, x: number, y: number, r: number) {
  c.beginPath()
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4,
      d = j % 2 ? 0.21 * r : r

    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 1.32)
  }

  c.fill()
}
