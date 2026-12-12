import { randomSource } from '@/components/terrain-landscape/scene'
import { star, type Ink } from './prints'
import { line, oval, place } from './studio'
import { ease } from './timing'

export function constellation(p: number) {
  const gather = ease(p, 0.859, 0.987)

  return {
    outline: ease(p, 0.619, 0.747) * (1 - ease(p, 0.864, 0.951)),
    gather,
    sky: ease(p, 0.587, 0.717) * (1 - ease(p, 1, 1.26)),
  }
}

// 按画笔顺序分开取点。各段只量一次，倒滚时每粒光仍回到原来的位置。
const contours = [
  'M-17 -56C-43 -52 -48 -69 -40 -76Q-59 -82 -44 -97Q-51 -113 -29 -116Q-38 -126 -21 -130Q-25 -122 -12 -125Q-2 -138 -6 -144Q8 -143 9 -130Q27 -136 32 -122Q43 -131 48 -119Q39 -124 39 -114Q53 -106 58 -113Q63 -96 42 -92Q30 -88 24 -102Q23 -86 7 -86Q14 -92 10 -99Q4 -85 -7 -83M-37 -103Q-18 -109 -16 -115M2 -120Q11 -108 24 -111',
  'M39 -92Q37 -83 44 -79L38 -75Q32 -59 17 -59L17 -51M-8 -82C-21 -91 -21 -71 -9 -72M29 -70Q33 -68 36 -71M26 -82l1 2',
  'M-20 -57Q-4 -47 23 -57L23 -43Q1 -36 -22 -44ZM-17 -49C-81 -87 -88 -13 -184 -57L-160 -31L-180 -16C-111 6 -86 -56 -22 -41M-33 -45C-89 -62 -98 -19 -144 -30',
  'M-18 -42L-24 4L-37 37Q0 51 36 37L23 5L25 -42M-2 5Q10 7 23 4M-17 -38Q-36 -26 -16 16L1 11Q-6 -20 -5 -29Q-6 -39 -17 -38M-14 16Q-5 34 -1 13M7 -34L16 -25L7 -15',
  'M-24 41L-20 74L-32 109L-13 115L6 75L1 44M1 85L16 113L35 109L21 71L21 43M-31 110L-37 129Q-12 136 3 131Q5 123 -9 121L-12 114M15 113L17 130L57 129Q54 120 38 119L35 109',
]

function scatter() {
  const random = randomSource(2407)

  return contours.flatMap((d, k) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')

    path.setAttribute('d', d)

    const length = path.getTotalLength()

    return Array.from({ length: Math.ceil(length * 0.79) }, (_, i) => {
      const { x, y } = path.getPointAtLength(i / 0.79)
      const seed = random()
      const spread = random() ** 4 * 10 + 0.4

      return {
        x: x + Math.cos(i) * spread,
        y: y + Math.sin(i) * spread,
        phase: seed * 6.28,
        delay: random(),
        size: 0.4 + random() ** 3 * 1.83,
        gold: k === 0 || k === 2,
      }
    })
  })
}

let points: ReturnType<typeof scatter> | undefined

function halo(c: Ink, x: number, y: number, r: number, light: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)

  g.addColorStop(0, light)
  g.addColorStop(1, '#ffbd5300')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

export function afterglow(
  c: Ink,
  p: number,
  time: number,
  width: number,
  height: number,
) {
  const { sky, outline, gather } = constellation(p)

  if (!sky) return

  c.save()
  c.globalAlpha = sky

  const skyInk = c.createLinearGradient(0, 0, 0, height)

  skyInk.addColorStop(0, '#101c43')
  skyInk.addColorStop(0.44, '#343568')
  skyInk.addColorStop(0.66, '#705578d7')
  skyInk.addColorStop(1, '#362a4be0')
  c.fillStyle = skyInk
  c.fillRect(0, 0, width, height)

  const unit = Math.min(width / 444, height / 585)

  const x = width * 0.5,
    y = height * (0.34 - 0.0075 * Math.sin(time))

  // 落点与尾声的小行星共用屏幕坐标。
  const rise = height * 0.457
  const random = randomSource(798)

  for (let i = 0; i < 638; i++) {
    const u = random(),
      v = random()

    c.globalAlpha = sky * (0.53 + 0.42 * Math.sin(time * 1.3 + 13 * i))
    c.fillStyle = i % 4 ? '#fff4ca' : '#c8e5ff'
    if (i % 19 === 0) star(c, u * width, v * height * 0.75, random() * 3 + 1)
    else
      c.fillRect(u * width, v * height * 0.77, random() * 1.85, 0.6 + random())
  }

  c.translate(x, rise)
  c.scale(unit, unit)

  const target = (y - rise) / unit

  c.globalAlpha = sky
  halo(c, 8, 0, 212, '#ffbf6244')
  // 风从沙丘掠过，越过围巾，留下两道逐渐收窄的弧。
  for (let i = 0; i < 7; i++) {
    const dy = i * 4 + Math.sin(time + i * 0.35) * 8
    const d = `M-1080 218C-305 ${218 - dy} -192 ${-32 + dy} 5 ${40 + dy}S390 ${-42 + dy} 1130 -305`

    c.globalAlpha = sky * (i % 3 ? 0.1 : 0.37)
    line(c, d, '#ffda84', i % 3 ? 0.6 : 1.15)
  }

  for (let i = 0; i < 1170; i++) {
    const u = ((random() + time * 0.014) % 1) * 2 - 1
    const v = (random() - 0.5) * random() ** 3
    const px = u * ((width / unit) * 0.58)

    const py =
      52 - px * 0.16 + 37 * Math.sin(px * 0.011 + time * 0.16) + v * 275

    c.globalAlpha = sky * random() * 0.75
    c.fillStyle = i % 4 ? '#ffd892' : '#f8fbff'
    c.fillRect(px, py, random() * 2, 0.6 + random())
  }

  if (outline) {
    c.globalAlpha = outline
    for (const [i, d] of contours.entries())
      line(c, d, i === 2 ? '#ffd866' : '#fff3bd', i === 2 ? 1.9 : 1.12)

    oval(c, 27, -81, 2, 3, '#fffde9')
  }

  points ??= scatter()
  for (const dot of points) {
    const assemble = ease(
      p,
      0.567 + dot.delay * 0.09,
      0.722 + dot.delay * 0.047,
    )

    const fly = ease(p, 0.839 + dot.delay * 0.055, 0.972 + dot.delay * 0.022)
    const drift = (1 - assemble) * 240 + Math.sin(fly * Math.PI) * 83
    const a = dot.phase + time * 0.23 + fly * 3.3
    const px = dot.x * (1 - fly) + drift * Math.cos(a)
    const py = dot.y * (1 - fly) + target * fly + drift * Math.sin(a) * 0.67

    c.globalAlpha =
      sky *
      (0.59 + 0.4 * Math.sin(time * 2 + dot.phase)) *
      (1 - ease(fly, 0.8, 1))
    c.fillStyle = dot.gold ? '#ffcf62' : '#fffbda'
    if (dot.size > 2.12) star(c, px, py, dot.size * 1.42)
    else c.fillRect(px, py, dot.size, dot.size)
  }

  c.globalAlpha = sky * (0.4 + 0.6 * gather)
  halo(c, 0, target, 91 + 21 * Math.sin(time * 2), '#fff5a8cc')
  if (gather > 0)
    place(
      c,
      0,
      target,
      () => {
        c.globalAlpha = sky * gather
        for (let i = 0; i < 42; i++) {
          c.rotate(Math.PI / 21)
          c.globalAlpha = sky * gather * random() ** 2
          line(c, `M0 18V${22 + random() ** 3 * 73}`, '#ffda87', 0.9)
        }
      },
      1,
      0.09 * time,
    )

  c.restore()
}
