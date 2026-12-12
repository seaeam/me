import { randomSource } from '@/components/terrain-landscape/scene'
import { airframe } from '../prince-sunrise/aircraft'
import { roseSprig, seatedFox } from '../prince-sunrise/rose-garden'
import { silkPoint } from '../prince-sunrise/silk'
import { celestial, star, type Ink } from './prints'

export function plate(n: number) {
  return {
    scene: ['flight', 'home', 'rose', 'fox'][Math.floor(n / 2) - 1],
    origin: n % 2 ? 600 : 0,
  }
}

export function engrave(c: Ink, n: number, figure = false) {
  const { scene, origin } = plate(n)
  const rand = randomSource(612 + n - (n % 2))
  const home = scene === 'home'
  const field = scene === 'fox'
  const rose = scene === 'rose'
  const hue = rose ? '#cf756f' : field ? '#d59a38' : '#839dc3'

  c.save()
  c.translate(-origin, 0)
  if (!figure) {
    const wash = c.createRadialGradient(610, 412, 7, 610, 412, 500)

    wash.addColorStop(0, hue + '52')
    wash.addColorStop(1, hue + '00')
    c.fillStyle = wash
    c.fillRect(0, 0, 1200, 790)
    for (let j = 0; j < 4; j++) {
      const path = new Path2D()

      for (let x = 44; x <= 1156; x += 4) {
        const y =
          384 +
          44 * j +
          Math.sin(x * 0.011 + j * 2.2) * 43 +
          Math.cos(x * 0.028 + j * 2.9) * 11

        path.lineTo(x, y + rand() * 2)
      }

      path.lineTo(1156, 670)
      path.lineTo(44, 670)
      path.closePath()

      const hill = c.createLinearGradient(0, 324 + 43 * j, 0, 670)

      hill.addColorStop(0, [hue, '#92849e', '#d2a45d', '#bb9366'][j] + '6d')
      hill.addColorStop(1, '#d6ac8200')
      c.fillStyle = hill
      c.fill(path)
    }

    for (let i = 0; i < 4300; i++) {
      const a = rand() * Math.PI * 2
      const p = silkPoint(a, rand() * 2 - 1, 0.27)

      c.fillStyle = i % 3 ? '#ad753d99' : '#78557782'

      const x = 600 + 425 * p.x
      const y = 414 + 148 * p.y - 90 * p.x

      if (i % 70 === 0) star(c, x, y, 3 + rand() * 6)
      else c.fillRect(x, y, 1 + rand() * 2, 1.3)
    }
  }
  if (figure) {
    if (home) celestial(c, 652, 426, 166)
    else if (rose) {
      for (const [x, y, size, a] of [
        [307, 495, 4.2, -0.46],
        [605, 572, 8.6, 0.07],
        [941, 554, 4.3, 0.33],
      ]) {
        c.save()
        c.translate(x, y)
        c.scale(size, size)
        roseSprig(c, 1.64, a, false, true)
        c.restore()
      }
    } else if (field) {
      for (let i = 0; i < 230; i++) {
        const x = 99 + rand() * 1002
        const y = 552 + rand() * 63 + 30 * Math.sin(x * 0.014)
        const h = (0.16 + rand() * 0.84) * (90 + 54 * Math.sin(0.031 * x))

        c.save()
        c.translate(x, y)
        c.rotate(-0.47 + rand() * 0.38)
        c.strokeStyle = i % 3 ? '#b67837b0' : '#cc902c8a'
        c.lineWidth = 1.5
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(0, -h)
        for (let j = 0; j < 7; j++) {
          c.moveTo(0, -h + j * 3)
          c.lineTo(j % 2 ? 5 : -5, -h + j * 3 - 9)
        }

        c.stroke()
        c.restore()
      }

      c.save()
      c.translate(641, 522)
      c.scale(4.72, 4.72)
      seatedFox(c, false)
      c.restore()
    } else {
      c.save()
      c.translate(649, 229)
      c.rotate(-0.27)
      c.scale(4.2, 4.2)
      airframe(c, false)
      c.restore()
    }

    c.restore()

    return
  }

  c.strokeStyle = '#997540a6'
  c.lineWidth = 1.4
  for (const [x, y] of [
    [215, 297],
    [139, 365],
    [382, 167],
    [492, 275],
    [957, 168],
    [1068, 276],
  ]) {
    c.fillStyle = '#b8813d'
    star(c, x, y, 9 + rand() * 8)
    c.beginPath()
    c.arc(x, y, 15 + rand() * 12, 0, 6.28)
    c.stroke()
  }

  if (home || scene === 'flight') {
    c.setLineDash([2, 6])
    c.stroke(new Path2D('M139 365L215 297L382 167L492 275L318 295L215 297'))
    c.save()
    c.translate(305, 424)
    c.rotate(-0.2)
    c.scale(1.66, 1.66)
    if (home) airframe(c, false)
    else {
      c.fillStyle = '#806344'
      c.font = 'italic 30px Georgia'
      c.fillText('B 612', -26, -5)
    }

    c.restore()
  }

  c.restore()
}

export function fibers(c: Ink, seed: number) {
  const rand = randomSource(seed)

  for (let j = 0; j < 5; j++) {
    c.strokeStyle = [
      '#67493615',
      '#88684717',
      '#ffffff91',
      '#f8e2ba63',
      '#86777616',
    ][j]
    c.lineWidth = 0.5 + rand() * 0.55
    c.beginPath()
    for (let i = 0; i < 2000; i++) {
      const x = rand() * 600,
        y = rand() * 800

      c.moveTo(x, y)
      c.lineTo(x + rand() * 6 - 2, y + rand() * 4 - 2)
    }

    c.stroke()
  }
}

export function atlas(c: Ink) {
  const random = randomSource(616)

  const ink = '#5d6581',
    gold = '#a5763e'

  c.save()
  c.translate(303, 390)

  const r = 205
  const tint = c.createRadialGradient(40, -52, 14, 0, 0, r)

  tint.addColorStop(0, '#83a7c33c')
  tint.addColorStop(0.82, '#94b7d463')
  tint.addColorStop(1, '#f9d69233')

  function circle(rx: number, ry: number) {
    c.beginPath()
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    c.stroke()
  }

  c.lineWidth = 1.35
  c.strokeStyle = gold
  circle(r, r)
  c.fillStyle = tint
  c.fill()
  circle(r + 14, r + 14)
  c.save()
  c.rotate(-0.34)
  c.strokeStyle = '#70839b59'
  c.lineWidth = 0.86
  for (let i = 1; i <= 6; i++) {
    circle(r, (r * i) / 7)
    circle((r * i) / 7, r)
  }

  for (let i = 0; i < 180; i++) {
    c.rotate(Math.PI / 90)
    c.strokeStyle = i % 5 ? '#9d774d87' : gold
    c.beginPath()
    c.moveTo(0, r + 4)
    c.lineTo(0, r + (i % 5 ? 7 : 11))
    c.stroke()
  }

  for (let i = 0; i < 1000; i++) {
    const a = random() * Math.PI * 2,
      d = r * Math.sqrt(random())

    c.fillStyle = i % 3 ? '#aa7c3cb0' : '#384f738c'

    const x = Math.cos(a) * d,
      y = Math.sin(a) * d

    if (i % 34) c.fillRect(x, y, 0.7 + random(), 1.6)
    else star(c, x, y, 2 + random() * 4)
  }

  c.strokeStyle = ink
  c.lineWidth = 1.2
  for (const d of [
    'M-150 -44l30 -29 46 18 14 -57 53 -28',
    'M-22 121l57 -27 30 25 51 -48 13 -44',
    'M-101 89l-18 -41 -32 -23',
  ]) {
    c.stroke(new Path2D(d))
  }

  c.fillStyle = gold
  for (const [x, y] of [
    [-150, -44],
    [-120, -73],
    [-74, -55],
    [-60, -112],
    [-7, -140],
    [-22, 121],
    [35, 94],
    [65, 119],
    [116, 71],
    [129, 27],
    [-101, 89],
    [-119, 48],
    [-151, 25],
  ])
    star(c, x, y, 5)

  c.restore()

  c.strokeStyle = gold
  c.lineWidth = 2
  c.setLineDash([6, 5])
  c.stroke(
    new Path2D('M-184 124C-122 46 36 70 14 -2C-8 -52 -74 19 9 5Q67 0 87 -79'),
  )
  c.setLineDash([])
  celestial(c, 94, -74, 45)
  c.fillStyle = '#885327'
  c.font = 'italic 21px Georgia,serif'
  c.fillText('B 612', 106, -4)
  c.save()
  c.translate(-166, 77)
  c.rotate(-0.43)
  c.scale(1.25, 1.25)
  airframe(c, false)
  c.restore()

  c.fillStyle = gold
  for (const i of [-1, 1]) {
    star(c, 0, i * (r + 14), 10)
    star(c, i * (r + 14), 0, 10)
    c.strokeStyle = '#b87b32a1'
    c.stroke(new Path2D(`M-81 ${i * (r + 58)}h56m50 0h56`))
    star(c, 0, i * (r + 58), 6)
  }

  c.restore()
}
