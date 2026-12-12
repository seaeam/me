import { panorama, view } from './landscape'
import { halo } from './firmament'
import { line, oval, place, wash, shadow } from './studio'
import type { Ink } from './prints'
import { ease } from './timing'

export function backdrop(t: number) {
  return {
    city: ease(t, 19.69, 20) * (1 - ease(t, 21.63, 21.96)),
    rail: ease(t, 55.58, 56) * (1 - ease(t, 59.63, 59.94)),
    sahara:
      ease(t, 45.8, 46.29) * (1 - ease(t, 49.5, 49.96)) +
      ease(t, 59.73, 60) * (1 - ease(t, 63.62, 64)),
  }
}

export const city = panorama(({ c, random, night }) => {
  const navy = night ? '#252942' : '#515171'

  for (let i = 0; i < 3; i++) {
    c.globalAlpha = 0.32 + i * 0.2

    const ink = ['#6a698c', '#605876', navy][i]

    c.fillStyle = ink
    for (let x = -1024; x < 1024;) {
      const b = 23 + random() * 43
      const y = 47 + i * 34 + Math.cos(0.013 * x) * 15 - random() * 47

      c.fillRect(x, y, b + 1, 210 - y)
      if (random() < 0.39) {
        oval(c, x + b / 2, y, b * 0.5, b * 0.51, ink)
        c.fillRect(x + b / 2 - 1, y - b * 0.73, 2, b)
      }
      if (random() < 0.18) {
        c.fillRect(x, y - 60, 8, 72)
        c.fillRect(x - 3, y - 49, 14, 4)
        c.fill(new Path2D(`M${x} ${y - 60}l4 -22 4 22Z`))
      }

      c.fillStyle = '#ffcc81'
      for (let k = 5; k < b - 3; k += 9) {
        if (random() < 0.6) c.fillRect(x + k, y + 8, 3, 6)
        if (random() < 0.54) c.fillRect(x + k, y + 22, 3, 5)
      }

      c.fillStyle = ink
      x += b
    }
  }

  c.globalAlpha = 1
  place(
    c,
    313,
    117,
    () => {
      wash(
        c,
        'M-89 13V-93Q-84 -178 0 -178Q83 -178 89 -93V13Z',
        '#afaa9d',
        '#636b84',
        -171,
        29,
        navy,
      )
      for (const x of [-60, -26, 26, 60])
        line(c, `M0 -178Q${x} -165 ${x} -94`, navy, 1.35)

      wash(
        c,
        'M-92 -91Q-66 -153 0 -178Q-11 -164 -49 -95Z',
        '#554967',
        '#282d52',
        -170,
        -93,
      )
      place(
        c,
        -49,
        -121,
        () => {
          wash(c, 'M-99 -17L0 -11V13L-99 17Z', '#8ca5be', '#4d526a', -16, 16)
          line(c, 'M-98 -16V16M-84 -15V15M-26 -11V12', '#ffd487', 4)
        },
        1,
        0.39,
      )
      for (let x = -72; x < 76; x += 21) {
        wash(c, `M${x} -34v-23q7 -13 13 0v23Z`, '#ffeb9c', '#da9556', -58, -28)
        halo(c, x + 6, -43, 29, '#ffb44d64')
      }

      line(c, 'M-95 -93H94M-94 -86H94M-95 -22H94', '#414463', 5)
      line(c, 'M-95 -96H94M-94 -25H94', '#ffd898', 2)
    },
    1,
  )
  // 铜栏杆和青石露台。
  c.fillStyle = night ? '#4a4452' : '#94818a'
  c.fillRect(-1024, 127, 2048, 313)
  for (let x = -1030; x <= 1030; x += 46) {
    wash(
      c,
      `M${x} 123l3 -9 1 -31 -4 -9h18l-4 9 1 31 4 9Z`,
      '#f2ca94',
      '#7a6370',
      76,
      124,
    )
  }

  line(c, 'M-1050 74H1050M-1050 123H1050', '#624758', 9)
  line(c, 'M-1050 71H1050M-1050 120H1050', '#ffcd85', 2.7)
  for (let x = -1060; x < 1080; x += 84)
    line(c, `M${x} 127L${x * 2.6} 451`, '#56405780', 1.3)

  for (const y of [134, 153, 185, 237, 321])
    line(c, `M-1040 ${y}H1040`, '#4f455987', 2)
})

export const country = panorama(({ c, random, night }) => {
  for (let i = 0; i < 3; i++) {
    const base = night
      ? ['#404968', '#465464', '#545954']
      : ['#bbccd3', '#a2bbb1', '#829983']

    c.fillStyle = base[i]

    const bank = new Path2D('M-1030 212')

    for (let x = -1030; x < 1060; x += 10) {
      const y =
        -102 +
        64 * i +
        31 * Math.cos(x * 0.013 + i) +
        21 * Math.sin(x * 0.021 + i) +
        random() * 3

      bank.lineTo(x, y)
      if (i === 2 && random() < 0.72) {
        const r = random() * 24

        oval(c, x, y, r * 0.37, r, base[i])
      }
    }

    bank.lineTo(1060, 212)
    c.fill(bank)
  }

  c.fillStyle = night ? '#5e565b' : '#d7bc92'
  c.fillRect(-1030, 81, 2060, 400)
  for (let j = -10; j < 11; j++) {
    const x = j * 122 + 50

    line(c, `M${x} 82L${x * 2.6} 428`, '#70523555', 1.4)
  }

  for (const y of [93, 113, 154, 215, 308])
    line(c, `M-1024 ${y}H1024`, '#7756355e', 1.5)

  for (let j = -4; j <= 4; j++) {
    place(
      c,
      159 + j * 300,
      24,
      () => {
        line(c, 'M0 0V-174M-18 -156H18M-18 -136H18', '#775a45', 4)
        line(c, 'M-12 -156q150 49 300 0M12 -136q150 46 300 0', '#594839', 1.2)
        for (const x of [-13, 13]) oval(c, x, -158, 3, 5, '#8dacaf')
      },
      0.99,
    )
  }
})

export const cliffs = panorama(({ c, night, random }) => {
  for (let i = 0; i < 2; i++) {
    c.globalAlpha = i ? 0.74 : 0.48

    const ink = night ? '#4b435f' : i ? '#bb7757' : '#bd8479'

    c.fillStyle = ink

    const ridge = new Path2D('M-1050 235')

    for (let x = -1050; x <= 1050; x += 8)
      ridge.lineTo(x, 57 + i * 22 + 27 * Math.cos(x * 0.009 + i) + 5 * random())

    ridge.lineTo(1050, 251)
    c.fill(ridge)
    for (const x of [-705, -433, -302, 269, 447, 624, 769]) {
      place(
        c,
        x + i * 67,
        101 + i * 13,
        () => {
          wash(
            c,
            'M-122 16L-76 -19L-55 -29L-45 -81L-31 -89L-24 -128L-3 -133L14 -129L19 -107L37 -103L43 -38L63 -25L77 -9L115 14Z',
            night ? '#9e7980' : '#ffc583',
            ink,
            -133,
            37,
            ink,
          )
          for (let k = 0; k < 11; k++) {
            const x = random() * 44 - 19

            line(
              c,
              `M${x} ${-87 + random() * 58}l-4 19m3 6l-9 21`,
              ink,
              random() * 3,
            )
          }

          line(
            c,
            'M-35 -70l52 3M-20 -108l32 3M-24 -79l9 1M-31 -24l54 -3',
            '#ffe4ac99',
            2,
          )
        },
        (0.55 + random() * 0.69) * (i ? 0.53 : 1),
      )
    }
  }

  c.globalAlpha = 1
})

function sandWind(c: Ink, t: number, time: number) {
  for (let j = 0; j < 28; j++) {
    const x = ((time * 36 + j * 148.63 + t * 126) % 1311) - 680
    const y = 102 + ((j * 137) % 151)

    place(
      c,
      x,
      y,
      () => line(c, 'M-83 5Q-28 -3 65 0', '#fff3ccab', 1.2),
      0.26 + (j % 7) * 0.12,
    )
  }

  for (let j = 0; j < 39; j++) {
    const x = Math.sin(j * 678.7054) * 566
    const y = 156 + Math.abs(Math.sin(61 * j)) * 96

    if (Math.abs(x) < 240 && y < 197) continue

    place(
      c,
      x,
      y,
      () => {
        shadow(c, 0, 0, 17)
        wash(
          c,
          'M-11 0Q-6 -12 4 -8L11 -1Q6 3 -11 0Z',
          '#ffc986',
          '#ab7351',
          -9,
          3,
          '#986448',
        )
      },
      0.25 + (j % 8) * 0.09,
    )
  }
}

export function horizon(
  c: Ink,
  t: number,
  time: number,
  w: number,
  h: number,
  scale: number,
  y: number,
  night: boolean,
  front: boolean,
) {
  const { city: roof, rail, sahara } = backdrop(t)

  if (!roof && !rail && !sahara) return

  c.save()
  if (!front && (sahara || rail)) {
    c.globalAlpha = sahara || rail

    const g = c.createLinearGradient(0, 0, 0, h * 0.71)

    g.addColorStop(0, night ? '#232851' : rail ? '#8bbaca' : '#8fbfd6')
    g.addColorStop(0.64, night ? '#69516c' : rail ? '#ffe7b7' : '#ffd9ad')
    g.addColorStop(1, '#ffc8a500')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)

    const sun = w * (0.74 + 0.09 * Math.sin(t * 0.61))

    const r = Math.min(w, h)

    c.globalAlpha *= 1 - ease(t, 59.87, 60.34) * (1 - ease(t, 61.31, 61.91))
    halo(c, sun, 0.31 * h, 0.27 * r, '#ffca77ae')
    oval(c, sun, h * 0.31, r * 0.052, r * 0.052, night ? '#ffeab6' : '#fff8d7')
  }

  c.translate(w / 2, y)
  c.scale(scale, scale)

  const span = w / scale + 302

  if (!front && sahara) {
    c.globalAlpha = sahara
    c.translate(73 * Math.sin(t * 0.93), 0)
    view(c, cliffs(night), span)
  } else if (front && sahara) {
    c.globalAlpha = sahara
    sandWind(c, t, time)
  } else if (front && roof) {
    c.globalAlpha = roof
    view(c, city(night), span)
  } else if (!front && rail) {
    c.globalAlpha = rail
    view(c, country(night), span)
  }

  c.restore()
}
