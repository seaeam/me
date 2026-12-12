import { CanvasTexture, SRGBColorSpace } from 'three'
import { randomSource } from '@/components/terrain-landscape/scene'
import { words } from '../prince-lettering/pen'
import { paintGlobe } from '../prince-sunrise/globe'
import { paintInhabitants } from '../prince-sunrise/inhabitants'
import {
  factorySheet,
  type YardContext,
} from '@/components/terrain-landscape/factory-surface'

export type Ink = YardContext

export function print(w: number, h: number, draw: (c: Ink) => void, ratio = 1) {
  const sheet = factorySheet(w * ratio, h * ratio)
  const c = sheet.getContext('2d')! as Ink

  c.scale(ratio, ratio)
  c.lineCap = c.lineJoin = 'round'
  draw(c)

  const map = new CanvasTexture(sheet)

  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4

  return map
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

export function handwriting(
  c: Ink,
  x: number,
  y: number,
  width: number,
  color: string,
) {
  c.save()
  c.translate(x - width / 2, y - width * 0.09)
  c.scale(width / 401, width / 401)
  c.strokeStyle = color
  c.lineWidth = 1.65
  for (const word of words)
    for (const stroke of word.strokes) {
      for (const offset of [-1, 0, 1]) {
        c.save()
        c.translate(stroke.x + offset * 0.73, -offset * 0.57)
        c.stroke(new Path2D(stroke.path))
        c.restore()
      }
    }

  c.restore()
}

export function celestial(
  c: Ink,
  x: number,
  y: number,
  r: number,
  night = false,
  scarf = true,
) {
  c.save()
  c.translate(x, y)
  c.scale(r / 120, r / 120)
  paintGlobe(
    c,
    120,
    -0.09,
    night ? '#232d46' : '#fff',
    night ? '#ffdd99' : '#a57832',
    night ? '#e3b379' : '#79633d',
    night,
  )
  c.translate(-117.5, -188.8)
  paintInhabitants(c, 230.4, night)
  if (scarf) paintInhabitants(c, 230.4, night, true)

  c.restore()
}

function orbitLine(c: Ink, start: number) {
  c.save()
  c.rotate(-0.32)
  for (let i = 0; i < 6; i++) {
    c.strokeStyle = i ? '#b78e5044' : '#97692c'
    c.lineWidth = i ? 1 : 1.65
    c.beginPath()
    c.ellipse(0, 0, 320 - i, 66 + i * 2, 0, start, start + Math.PI)
    c.stroke()
  }

  c.restore()
}

export function coverLayers(night: boolean) {
  const planet = print(
    480,
    480,
    (c) => celestial(c, 240, 276, 156, night, false),
    1.75,
  )

  const silk = print(
    88,
    60,
    (c) => {
      c.translate(44 - 1.3 * 117.5 + 27, 30 + 36 - 1.3 * 188.8 + 138)
      c.scale(1.3, 1.3)
      paintInhabitants(c, 230.4, night, true)
    },
    2.5,
  )

  const ring = print(
    680,
    300,
    (c) => {
      c.translate(340, 150)
      orbitLine(c, 0)
    },
    1.65,
  )

  const light = print(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 47)

    g.addColorStop(0, '#fffad2')
    g.addColorStop(0.21, '#ffd15caa')
    g.addColorStop(1, '#ffcf5500')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
    c.fillStyle = '#c27b1a'
    star(c, 48, 48, 19)
    c.fillStyle = '#fff9c9'
    star(c, 48, 48, 12)
  })

  return { planet, silk, ring, light }
}

export function coverArt(night: boolean) {
  return print(
    750,
    1000,
    (c) => {
      const random = randomSource(612)
      const g = c.createLinearGradient(0, 0, 540, 1000)

      const tones = night
        ? ['#9ba9c2', '#efe9db', '#cbd2e1', '#929cb4']
        : ['#cedfea', '#fffcf3', '#fff9ed', '#c3d3e2']

      tones.forEach((t, i) => g.addColorStop(i / 3, t))
      c.fillStyle = g
      c.fillRect(0, 0, 750, 1000)

      const gold = '#97692c'
      const ink = '#343f59'

      c.translate(375, 574)
      for (let n = 0; n < 28000; n++) {
        const x = random() * 750 - 375,
          y = random() * 1000 - 574

        c.fillStyle = n % 2 ? '#fff9' : '#49506125'
        c.fillRect(x, y, 0.4 + random() * 1.6, 1)
      }

      for (let i = 0; i < 840; i++) {
        const a = random() * Math.PI * 2,
          r = 80 + Math.sqrt(random()) * 223

        c.fillStyle = i % 3 ? '#926d35a6' : '#41547788'
        star(
          c,
          r * Math.cos(a),
          r * Math.sin(a) * 0.95,
          i % 23 === 0 ? 3 + random() * 4 : random() * 1.7,
        )
      }

      for (let i = 0; i < 144; i++) {
        c.rotate(Math.PI / 72)
        c.strokeStyle = i % 6 ? '#b58a512b' : '#b58a5173'
        c.lineWidth = i % 6 ? 0.9 : 1.5
        c.beginPath()
        c.moveTo(0, 165)
        c.lineTo(0, 235 + (i % 6 ? random() * 14 : 39))
        c.stroke()
      }

      for (const r of [239, 253, 258]) {
        c.strokeStyle = r === 253 ? '#9a7342' : '#52688a9c'
        c.setLineDash(r === 258 ? [1, 6] : [])
        c.beginPath()
        c.arc(0, 0, r, 0, 2 * Math.PI)
        c.stroke()
      }

      c.setLineDash([])
      orbitLine(c, Math.PI)

      c.fillStyle = gold
      for (const [x, y, r] of [
        [0, -251, 21],
        [0, 254, 16],
        [-291, 137, 11],
        [269, -125, 14],
        [194, 159, 9],
        [-198, -154, 8],
      ])
        star(c, x, y, r)

      c.translate(-375, -574)
      for (const [x, y] of [
        [0, 0],
        [0, 1000],
        [750, 0],
        [750, 1000],
      ]) {
        c.save()
        c.translate(x, y)
        c.scale(x ? -1 : 1, y ? -1 : 1)
        c.strokeStyle = '#647495'
        c.lineWidth = 2
        c.stroke(
          new Path2D(
            'M39 220Q37 116 95 95Q116 37 220 39M47 47Q119 58 130 130Q58 119 47 47M53 108Q112 194 70 209Q49 207 63 184M108 53Q194 112 209 70Q207 49 184 63',
          ),
        )
        c.fillStyle = gold
        star(c, 87, 87, 14)
        star(c, 41, 250, 6)
        star(c, 250, 41, 6)
        c.restore()
      }

      handwriting(c, 376, 223, 529, '#fff')
      handwriting(c, 375, 220, 529, '#283146')
      c.fillStyle = ink
      c.textAlign = 'center'
      c.font = '21px Georgia, serif'
      c.letterSpacing = '4px'
      c.fillText('ANTOINE DE SAINT-EXUPÉRY', 375, 907)
      c.fillStyle = gold
      star(c, 375, 78, 14)
      c.fillRect(262, 78, 86, 1.5)
      c.fillRect(402, 78, 86, 1.5)
    },
    1.6,
  )
}
