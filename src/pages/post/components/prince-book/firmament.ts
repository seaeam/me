import { randomSource } from '@/components/terrain-landscape/scene'
import type { Ink } from './prints'
import { star, cacheByTheme, place, line, oval, wash } from './studio'
import { ease } from './timing'

export function heavens(t: number) {
  const intro = ease(t, 19.52, 20) * (1 - ease(t, 24, 25.84))
  const voyage = ease(t, 31.38, 32) * (1 - ease(t, 45.47, 46.17))
  const phase = Math.max(0, (t - 32) / 2)
  const leg = Math.floor(phase)
  const u = phase - leg

  return { alpha: intro + voyage, drift: leg + ease(u, 0.81, 1) + 0.08 * phase }
}

export function halo(c: Ink, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)

  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

export const galaxy = cacheByTheme((night) => {
  const plate = document.createElement('canvas')

  plate.width = 2560
  plate.height = 1280

  const c = plate.getContext('2d')!
  const rand = randomSource(888)
  const sky = c.createLinearGradient(0, 0, 112, 1280)

  sky.addColorStop(0, night ? '#0d1531' : '#25355b')
  sky.addColorStop(0.37, night ? '#243457' : '#576894')
  sky.addColorStop(0.63, night ? '#3e456d' : '#9996b0')
  sky.addColorStop(0.84, night ? '#483659' : '#f4c4ac')
  sky.addColorStop(1, night ? '#1a2742' : '#fff0c4')
  c.fillStyle = sky
  c.fillRect(0, 0, 2560, 1280)
  for (let i = 0; i < 570; i++) {
    const x = rand() * 2560,
      y = 740 - x * 0.23 + 104 * Math.sin(x * 0.004) + 210 * (rand() - 0.5)

    halo(c, x, y, 27 + rand() ** 2 * 205, i % 2 ? '#f5c2cd19' : '#70d0ff1a')
  }

  for (let i = 0; i < 19500; i++) {
    const x = rand() * 2560,
      y =
        i % 5
          ? 740 -
            x * 0.23 +
            104 * Math.sin(x * 0.004) +
            520 * (rand() - 0.5) * rand()
          : rand() * 1280

    c.globalAlpha = 0.14 + rand() ** 2 * 0.67
    c.fillStyle = i % 3 ? '#fff2cb' : '#c1e6ff'

    const r = 0.6 + rand() ** 5 * 2

    if (i % 144 === 0) {
      halo(c, x, y, 17, '#ffb97c88')
      c.fillStyle = '#fff3b8'
      star(c, x, y, 3 + rand() * 6)
    } else c.fillRect(x, y, r, r)
  }

  return plate
})

function moon(c: Ink, pink: boolean, ringed: boolean) {
  halo(c, 0, 0, 137, '#ffca8763')

  const shape = 'M-60 0C-61 -80 59 -79 60 0C60 79 -60 81 -60 0Z'

  wash(
    c,
    shape,
    pink ? '#ffd998' : '#c4eeeb',
    pink ? '#d58476' : '#708bbb',
    -52,
    94,
    '#ffe2ab',
  )
  c.save()
  c.clip(new Path2D(shape))
  for (let i = 0; i < 7; i++) {
    const y = i * 13 - 40

    line(
      c,
      `M-67 ${y}q59 16 139 -7`,
      i % 2 ? '#fff0bd55' : '#54447933',
      2 + (i % 4),
    )
  }

  const shadow = c.createRadialGradient(-26, -38, 0, -21, -22, 92)

  shadow.addColorStop(0, '#fff8d963')
  shadow.addColorStop(0.67, '#30376516')
  shadow.addColorStop(1, '#272452ae')
  c.fillStyle = shadow
  c.fillRect(-63, -63, 126, 126)
  c.restore()
  if (ringed) {
    line(c, 'M-56 -19C-163 -15 -115 23 1 17S151 -13 56 -18', '#ffe9ae', 4)
    line(c, 'M-56 -22C-182 -16 -128 28 1 21S162 -11 56 -21', '#ffe9ae', 1.2)
    oval(c, 89, 8, 5, 5, '#fae3ad')
  }
}

export function cosmos(
  c: Ink,
  w: number,
  h: number,
  t: number,
  time: number,
  night: boolean,
) {
  const { alpha, drift } = heavens(t)

  if (!alpha) return

  const unit = Math.min(w, h)

  c.save()
  c.globalAlpha = alpha

  const shift = 0.038 * drift + 0.011 * Math.sin(0.17 * time)

  const span = Math.max(w * 1.35, 2 * h)

  c.drawImage(
    galaxy(night),
    -(span - w * 1.35) * 0.5 - w * (0.03 + shift),
    0,
    span,
    h,
  )

  const hues = [
    '#f6a534',
    '#d3799f',
    '#82678a',
    '#4a91c8',
    '#293259',
    '#75b2c4',
    '#498ec5',
  ]

  const index = Math.floor(drift)

  for (const i of [index, index + 1]) {
    c.globalAlpha = alpha * (1 - Math.abs(i - drift))
    halo(c, w * 0.62, h * 0.57, unit * 0.83, (hues[i] ?? hues[6]) + '84')
  }

  c.globalAlpha = alpha
  for (let j = 0; j < 3; j++) {
    const y = h * (0.63 + j * 0.019)

    line(
      c,
      `M-10 ${y} Q${w * 0.61} ${y + h * 0.35} ${w + 30} ${h * 0.23 + j * 12}`,
      '#ffdb9b53',
      j ? 0.63 : 1.25,
    )
  }

  const rand = randomSource(628)

  for (let i = 0; i < 68; i++) {
    const x = ((rand() + 2 - drift * 0.14) % 1) * w
    const y = (0.06 + 0.83 * rand()) * h

    c.globalAlpha = alpha * (0.64 + 0.34 * Math.sin(time * 1.55 + i))
    c.fillStyle = i % 3 ? '#fff8cf' : '#ffd699'
    star(c, x, y, (0.0015 + rand() * 0.004) * unit)
  }

  for (let i = 0; i <= 8; i++) {
    const x = 0.116 + 0.773 * i - 0.772 * drift

    if (x < -0.21 || x > 1.21) continue

    const y = i % 2 ? 0.575 : 0.32

    c.globalAlpha = alpha * 0.89
    place(
      c,
      w * x,
      h * y + 6 * Math.sin(i + time * 0.46),
      () => moon(c, i % 3 !== 0, i % 3 !== 1),
      unit * (i % 2 ? 0.00054 : 0.00091),
      i % 2 ? 0.25 : -0.4,
    )
  }

  c.globalAlpha = alpha

  const u = (time * 0.15 + t * 0.08) % 1

  place(
    c,
    w * (1.25 - 1.68 * u),
    h * (0.04 + 0.5 * u),
    () => {
      const g = c.createLinearGradient(0, 0, 175, 0)

      g.addColorStop(0, '#fff0b6')
      g.addColorStop(1, '#ffe3b100')
      c.fillStyle = g
      c.fill(new Path2D('M0 -2L175 0L0 1Z'))
      c.fillStyle = '#fff7ce'
      star(c, 0, 0, 4)
    },
    unit / 833,
    -0.29,
  )
  c.restore()
}
