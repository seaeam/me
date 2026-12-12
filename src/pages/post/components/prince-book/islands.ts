import { halo } from './firmament'
import { line, oval, place, shadow, wash, type Shot } from './studio'
import { star, type Ink } from './prints'
import { ease } from './timing'

function standard(c: Ink, wind: number) {
  wash(c, 'M-24 0H24L15 -9H-17Z', '#ffda79', '#a85c2a', -10, 4)
  line(c, 'M0 -9V-197', '#805235', 5)
  line(c, 'M1 -11V-193', '#ffda86', 1.5)
  oval(c, 0, -201, 6, 8, '#ffce61')
  wash(
    c,
    `M-1 -190Q-34 ${-197 + wind} -74 ${-181 + wind}l13 19 -16 21Q-44 ${-159 + wind} -1 -145Z`,
    '#ffb174',
    '#b93547',
    -195,
    -138,
  )
  line(c, 'M-15 -180l-6 18 -22 -1 -5 -17 11 10 6 -13 6 13Z', '#ffd976', 2.6)
  line(c, 'M-24 -157l-17 -1', '#ffdf8a', 2)
}

function mirror(c: Ink, time: number) {
  wash(c, 'M-24 0Q-10 -13 -8 -23H8Q13 -8 25 0Z', '#eac984', '#9e7844', -25, 0)
  oval(c, 0, -78, 44, 64, '#80563f')
  oval(c, 0, -78, 42, 62, '#edc168')
  oval(c, 0, -78, 36, 56, '#956842')
  oval(c, 0, -78, 34, 54, '#b1d4d5')
  line(c, 'M-26 -76L10 -113M-22 -62L22 -104M-6 -55L26 -87', '#e6eee0', 4)
  c.fillStyle = '#fffed9'
  star(c, 22, -123, 7 + Math.sin(time * 2) * 3)
}

function cask(c: Ink) {
  wash(
    c,
    'M-24 -2Q-33 -30 -24 -59Q-2 -64 24 -59Q35 -31 24 -2Q4 7 -24 -2Z',
    '#daad72',
    '#805038',
    -60,
    7,
  )
  for (const x of [-17, -6, 6, 17])
    line(c, `M${x} -56q${x * 0.42} 22 0 56`, '#724028', 1.2)

  line(c, 'M-26 -46Q0 -40 26 -46M-26 -14Q1 -7 26 -14', '#554853', 5)
  oval(c, 0, -59, 24, 5, '#67443c')
  oval(c, 0, -59, 20, 3.2, '#c68c5b')
}

function volumes(c: Ink, h: number) {
  for (let i = 0; i < h; i++) {
    place(
      c,
      0,
      -i * 14,
      () => {
        wash(
          c,
          'M-24 -1Q-28 -6 -24 -13L23 -14L24 -1Z',
          '#fff5c6',
          '#d4b985',
          -12,
          0,
        )
        line(
          c,
          'M23 -13L-22 -13Q-30 -6 -23 0H24',
          i % 2 ? '#99443e' : '#3d5969',
          3.5,
        )
        line(c, 'M-13 -8L18 -9', '#b48146', 0.9)
      },
      1,
      0.052 * Math.sin(i * 7 + 1),
    )
  }
}

function sundial(c: Ink, a: number) {
  wash(
    c,
    'M-24 -4L-10 -11L-7 -41H8L12 -10L24 -4Q0 4 -24 -4Z',
    '#eee1bd',
    '#a2856c',
    -40,
    3,
  )
  oval(c, 0, -42, 33, 11, '#754f3b')
  oval(c, 0, -44, 32, 10, '#ffe4a8')
  line(c, `M0 -44L${27 * Math.cos(a)} ${-44 + 7 * Math.sin(a)}`, '#7a5549', 2)
  wash(c, 'M-8 -43L6 -63V-42Z', '#ffdf84', '#b26c34', -60, -43)
}

function chart(c: Ink) {
  wash(
    c,
    'M-24 -46Q-22 -54 -14 -51L25 -48L24 -1L-22 -2Z',
    '#fff6d1',
    '#ebcc95',
    -49,
    8,
  )
  line(
    c,
    'M-15 -41Q-4 -47 3 -35Q3 -31 16 -26L7 -21L-6 -29Q-17 -26 -15 -41M2 -18l11 4M6 -12l7 1',
    '#9d6741',
    1.3,
  )
  line(c, 'M-20 -45V-7M24 -45V-5', '#c09961', 6)
  oval(c, 24, -46, 4, 3, '#795139')
}

export function belongings({ c, p, time }: Shot, n: number) {
  shadow(c, 96, 52, 145)

  const a = p * Math.PI * 2
  const breeze = Math.sin(time * 1.86)

  switch (n) {
    case 325:
      place(c, -232, 61, () => standard(c, breeze * 7), 0.94, -0.064)
      place(c, 208, 54, () => standard(c, 5 * breeze), 0.78, 0.071)
      break
    case 326:
      place(c, 220, 60, () => mirror(c, time), 0.89, 0.13)
      for (let i = 0; i < 21; i++) {
        const u = (ease(p, 0.2, 0.85) + i * 0.39) % 1
        const x = 33 + Math.sin(i * 3.74) * 145

        place(
          c,
          x,
          51 - u * 179,
          () => {
            c.globalAlpha *= Math.sin(Math.PI * u) * ease(p, 0.16, 0.24)
            line(c, 'M-4 1l5 -4', i % 2 ? '#ffbf54' : '#ef7d65', 3)
          },
          1,
          i + time,
        )
      }

      break
    case 327:
      place(c, 207, 57, () => cask(c), 1.48)
      place(c, 250, 72, () => cask(c), 0.85)
      break
    case 328:
      place(c, 241, 56, () => volumes(c, 5), 0.92, -0.09)
      place(c, -54, 57, () => volumes(c, 3), 0.84, 0.08)
      for (let i = 0; i < 10; i++) {
        const u = (p * 2 + i / 10) % 1

        const x = 246 - (154 + 34 * Math.cos(i)) * u,
          y = -124 + 84 * u - 71 * Math.sin(Math.PI * u)

        c.save()
        c.globalAlpha *= Math.sin(Math.PI * u)
        halo(c, x, y, 21, '#ffdb8088')
        c.fillStyle = '#fff1a1'
        star(c, x, y, 6)
        c.restore()
      }

      break
    case 329:
      place(c, 206, 51, () => sundial(c, a))
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12 + a

        const x = 221 * Math.cos(angle),
          y = 62 + 28 * Math.sin(angle)

        line(
          c,
          `M${x} ${y}l${x * 0.05} ${6 * Math.sin(angle)}`,
          '#9b6b4099',
          1.7,
        )
      }

      break
    case 330:
      place(c, 237, 51, () => chart(c), 1.21, 0.16)
      place(c, -51, 49, () => volumes(c, 4), 0.81)
  }
}

export function crust(c: Ink) {
  line(
    c,
    'M-274 19Q-228 84 -93 84M-217 89Q-145 135 -56 134M-180 88Q-123 109 -84 111M142 84Q219 79 276 16M218 62Q251 44 261 23M-259 5Q-211 20 -171 22M135 123l17 -8',
    '#855b497c',
    1.1,
  )
  line(
    c,
    'M-234 36q46 33 118 35M168 89q51 -18 74 -43M-151 134l36 12',
    '#ffefbe99',
    3,
  )
  for (const [x, y, r] of [
    [-83, 46, 12],
    [83, 113, 8],
    [138, 51, 13],
    [202, 13, 6],
    [-215, 3, 10],
    [-120, 78, 7],
  ]) {
    oval(c, x, y, r, r * 0.48, '#8966508c')
    oval(c, x + 2, y + 1, r * 0.85, r * 0.4, '#ffecb678')
  }

  for (let j = 0; j < 70; j++) {
    const x = Math.sin(j * 133.6) * 249,
      y = 5 + 19 * Math.cos(j * 146)

    oval(c, x, y, 0.8 + (j % 4) * 0.36, 1, j % 4 ? '#a3784961' : '#fff3be')
  }
}
