import { homeWorld } from './earth'
import { flower } from './home'
import { star, type Ink } from './prints'
import { line, place, oval, shadow, wash } from './studio'
import { ease, journey } from './timing'
import { randomSource } from '@/components/terrain-landscape/scene'

export function returnPath(t: number, time: number) {
  const arc = ease(t, 68, 69.64)
  const home = ease(t, 81.19, 82.76)

  return {
    home,
    x: 0.5 + 0.29 * Math.sin(arc * Math.PI) - 0.17 * Math.sin(home * Math.PI),
    y: 0.34 - 0.24 * arc + 0.31 * home - 0.0075 * Math.sin(time),
    radius: (0.091 - 0.044 * arc + 0.077 * home) * ease(t, 67.72, 68),
  }
}

function post(c: Ink) {
  shadow(c, 0, 33, 136)
  place(
    c,
    0,
    0,
    () => {
      wash(
        c,
        'M-105 -48H109V54H-105Z',
        '#fff7dc',
        '#ecd5ae',
        -38,
        89,
        '#9a744a',
      )
      for (let i = 0; i < 18; i++) {
        for (const y of [-43, 49])
          line(
            c,
            `M${i * 11.8 - 102} ${y}l6 -5`,
            i % 2 ? '#b85440' : '#507296',
            3,
          )
      }

      line(c, 'M-102 42L-3 -15L106 43', '#ba925e', 1.1)
      wash(
        c,
        'M-103 -41L-8 15Q2 21 10 14L108 -42',
        '#fff8df',
        '#eedec6',
        -37,
        30,
        '#a98155',
      )
      oval(c, 1, 11, 17, 15, '#9d4234')
      oval(c, 1, 9, 14, 13, '#cc643c')
      c.fillStyle = '#ffcc84'
      star(c, 1, 9, 8)
    },
    1,
    -0.13,
  )
  place(
    c,
    -14,
    -9,
    () => {
      shadow(c, 0, 52, 124)
      wash(
        c,
        'M-91 41L-102 40L-92 34L86 30Q99 35 88 42Z',
        '#ffdf77',
        '#be6c2e',
        30,
        43,
      )
      line(c, 'M69 31V42M73 31V42', '#fff3c7', 2)
      line(c, 'M-91 36l-9 4', '#3e3341', 3)
    },
    1,
    0.33,
  )
}

function sprig(c: Ink) {
  shadow(c, -28, 30, 137)
  place(c, 36, 43, () => flower(c, 1), 1.24, -0.91)
  for (const [x, y] of [
    [-117, 27],
    [-75, 51],
    [64, 8],
  ]) {
    place(
      c,
      x,
      y,
      () =>
        wash(c, 'M0 0Q-21 -14 -19 2Q-14 12 0 0Z', '#f99d7c', '#bd4642', -7, 6),
      1,
      x,
    )
  }
}

export function keepsakes(
  c: Ink,
  t: number,
  time: number,
  w: number,
  h: number,
  night: boolean,
) {
  const { binding } = journey(t)
  const show = ease(binding, 0.31, 1.29) * (1 - ease(binding, 4.06, 4.74))

  const unit = Math.min(w / 885, h / 664)

  c.save()
  c.lineCap = c.lineJoin = 'round'
  if (show > 0) {
    const y = h * (w < h ? 0.783 : 0.852) + unit * (1 - show) * 111
    const margin = Math.min(0.17 * w, 145 * unit)

    c.globalAlpha = show
    place(c, margin, y + 3 * Math.sin(time), () => post(c), unit, -0.12)
    place(c, w - margin, y - 3 * Math.sin(time), () => sprig(c), unit)
  }

  c.restore()
  if (t <= 67.72) return

  const { x, y, radius } = returnPath(t, time)
  const size = Math.min(w, h)
  const r = radius * size
  const gold = night ? '#ffdb90' : '#b97128'
  const random = randomSource(612)

  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.translate(x * w, y * h)

  const glow = c.createRadialGradient(0, 0, r * 0.45, 0, 0, 3 * r)

  glow.addColorStop(0, '#fff5c7e0')
  glow.addColorStop(0.42, '#ffc25555')
  glow.addColorStop(1, '#ffc76000')
  c.fillStyle = glow
  c.fillRect(-3 * r, -3 * r, 6 * r, 6 * r)
  for (let j = 0; j < 282; j++) {
    const angle = 6.28 * random() + time * (0.11 + 0.05 * random())
    const d = (1.37 + random() ** 3 * 3.3) * r
    const a = d * Math.cos(angle)
    const b = d * Math.sin(angle) * 0.51 - 0.22 * a

    c.globalAlpha = 0.63 + 0.35 * Math.sin(2 * time + j)
    c.fillStyle = j % 3 ? gold : '#fff8bf'
    if (j % 18 === 0) star(c, a, b, Math.min(5, r * 0.1))
    else c.fillRect(a, b, 1.3, 1.3)
  }

  c.globalAlpha = 1
  place(
    c,
    0,
    0,
    () => homeWorld({ c, p: 0, time, night }, 39),
    r / 172,
    0.05 * Math.sin(time * 0.67),
  )
  if (t > 82) {
    c.globalAlpha = ease(t, 82, 82.84)
    c.translate(0, 0.215 * size)
    c.scale(size / 580, size / 580)
    line(c, 'M-154 0H-67M67 0H154', gold, 0.75)
    c.fillStyle = gold
    star(c, -60, 0, 4)
    star(c, 60, 0, 4)

    const ink = night ? '#ffe7a6' : '#634632'

    line(
      c,
      'M-45 -9C-54 -31 6 -8 10 -24M-9 -18C-30 -9 -18 24 -41 18Q-52 14 -38 9M-36 -1Q-23 1 -11 -3M-2 -4C-23 24 4 12 10 -2L4 11C23 -16 26 -1 20 7C17 13 25 17 39 2',
      ink,
      2,
    )
    oval(c, 1, -11, 1.8, 2, ink)
  }

  c.restore()
}
