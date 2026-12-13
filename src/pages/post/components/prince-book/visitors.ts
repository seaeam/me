import { belongings, crust } from './islands'
import { traveller } from './actors'
import type { Ink } from './prints'
import { star, line, oval, place, wash, type Shot } from './studio'
import { sunrise } from '../prince-sunrise/sky'
import { ease } from './timing'

export function costume(number: number) {
  const width = [1.24, 0.84, 0.99, 1.15, 0.78, 1.11][number - 325]
  const height = [1.02, 0.94, 0.86, 0.92, 1.09, 0.94][number - 325]

  const cast = [
    'king',
    'vain',
    'drunk',
    'merchant',
    'keeper',
    'scholar',
  ] as const

  return {
    print: cast[number - 325],
    width,
    height,
    number,
    glasses: number === 328 || number === 330,
  }
}

function visit(shot: Shot, number: number, paint: (c: Ink) => void) {
  const { c } = shot
  const { width, height } = costume(number)

  if (!shot.guestOnly) island(shot)

  belongings(shot, number)
  if (!shot.guestOnly && !shot.scenery) watch(shot, number)

  place(c, 0, 78, () => {
    c.scale(1, 0.78)
    c.fillStyle = '#604637'
    c.font = 'italic 25px Georgia,serif'
    c.fillText(String(number), -24, 94)
  })
  place(c, 99, 46, () => {
    c.scale(width, height)
    paint(c)
  })
}

export function island({ c }: Shot) {
  place(c, 0, 78, () => {
    c.scale(1, 0.78)
    wash(
      c,
      'M-292 5 Q-294 -40 -196 -50C-103 -72 171 -84 256 -36Q319 -7 279 37C222 133 103 169 -23 166Q-172 162 -241 81Q-286 42 -292 5Z',
      '#ffe9ad',
      '#9cacc0',
      -38,
      197,
    )
    crust(c)
    line(
      c,
      'M-202 42q10 -13 26 -5q14 9 -8 13q-17 3 -18 -8 M45 137q63 -6 90 -26 M179 49q-8 -15 23 -18q16 6 1 17t-24 1 M-121 -49l-3 -12m4 12l4 -9',
      '#947454',
      1.6,
    )
  })
}

export function watch(shot: Shot, number: number, shift = 0) {
  const { p } = shot

  const clap =
    number === 326
      ? ease(p, 0.11, 0.23) * (1 - ease(p, 0.36, 0.55)) +
        ease(p, 0.56, 0.67) * (1 - ease(p, 0.7, 0.83))
      : undefined

  traveller(shot, -152, 56, 0.86, {
    look:
      -0.08 + shift - 0.24 * ease(p, 0.07, 0.37) * (1 - ease(p, 0.76, 0.94)),
    clap: clap || undefined,
    reach: clap === undefined ? 0.14 : 0.14 + 0.87 * clap,
  })
}

export function face(c: Ink, glasses = false, beard = false) {
  wash(
    c,
    'M-28 -32Q-32 -63 3 -65Q34 -65 29 -32L20 -12Q14 2 -7 -2 Q-27 0 -26 -19L-40 -21L-28 -32Z',
    '#ffe4b0',
    '#eeab79',
    -60,
    0,
  )
  oval(c, -13, -31, 2.6, 3.6, '#382621')
  line(c, 'M-21 -39Q-16 -44 -7 -40 M-17 -11Q-15 -15 -9 -13')
  oval(c, -5, -22, 8, 4, '#f288725f')
  wash(
    c,
    'M3 -43Q8 -53 2 -59Q-8 -54 -20 -59Q-36 -60 -28 -70Q-12 -64 -4 -71Q10 -78 23 -66Q40 -63 32 -38Q40 -27 24 -17L22 -8L9 -14Q18 -29 8 -30L3 -26Z',
    beard ? '#fffce0' : '#966749',
    beard ? '#c1b7a6' : '#684937',
    -64,
    -14,
  )
  if (glasses)
    line(
      c,
      'M-25 -30C-23 -45 1 -46 -2 -28Q-6 -16 -19 -20Q-25 -22 -25 -30 M-1 -31L10 -29',
      '#473c39',
      2.6,
    )
  if (beard) {
    wash(
      c,
      'M11 -26Q21 -11 26 -10Q17 20 -17 25L-14 20Q-32 19 -35 -4L-41 -7Q-28 -23 -12 -16Q6 -9 11 -26Z',
      '#fff7de',
      '#d4c7b9',
      -18,
      22,
    )
    line(c, 'M-29 -6q11 -10 21 -2 M-22 5l5 8M3 -4L-2 10', '#927767', 1.3)
  }
}

export function king(shot: Shot) {
  const { c, p, night } = shot
  const decree = ease(p, 0.19, 0.44)
  const setting = ease(p, 0.48, 0.81)

  c.save()
  sunrise(c, 262, -116 + 122 * setting, 34, night)
  c.restore()
  visit(shot, 325, (c) => {
    wash(
      c,
      'M-39 -159Q-10 -181 41 -163Q62 -151 66 -104Q75 -18 111 -6 Q96 9 43 -2Q-28 17 -93 0Q-51 -56 -67 -97Z',
      '#ec9570',
      '#bd4250',
      -158,
      0,
    )
    line(
      c,
      'M-44 -92Q-37 -60 -68 -9M17 -128Q-1 -72 28 -11M50 -68Q47 -32 68 -10',
      '#ffcb85',
      2.6,
    )
    wash(
      c,
      'M-82 -26Q-28 1 94 -22L114 -3Q17 25 -93 2Z',
      '#fffdea',
      '#ecc393',
      -18,
      9,
    )
    place(
      c,
      -9,
      -143,
      () => {
        face(c, false, true)
        wash(
          c,
          'M-34 -58L-45 -98L-17 -81L-4 -110L12 -83L38 -103L29 -62Z',
          '#ffeb7e',
          '#e8a237',
          -105,
          -57,
        )
        oval(c, -6, -74, 5, 6, '#c4493d')
      },
      1,
      -0.12 * decree,
    )
    wash(
      c,
      'M-43 -135Q-53 -108 -95 -103L-90 -75Q-55 -65 -27 -96',
      '#f7c174',
      '#ce5851',
      -138,
      -77,
    )
    place(
      c,
      -91,
      -88,
      () => {
        line(c, 'M0 60L0 -70', '#ac7033', 6)
        oval(c, 0, -74, 11, 12, '#efb849')
        line(c, 'M0 -94V-81 M-6 -89H6', '#ad6c2e', 3)
      },
      1,
      -0.39 * decree,
    )
    wash(
      c,
      'M-82 -93Q-105 -105 -102 -86Q-100 -73 -82 -82Z',
      '#ffdfba',
      '#faaf70',
      -99,
      -79,
    )
  })
}

export function trousers(c: Ink) {
  wash(
    c,
    'M-36 -77L32 -69L26 -11Q34 -2 21 0L-8 0Q-17 -8 5 -12L-5 -52L-28 -8L-23 1L-59 1Q-64 -7 -44 -12Z',
    '#8da0ac',
    '#56586d',
    -67,
    0,
  )
  line(c, 'M-45 -13l18 3M6 -11L27 -10', '#f3bf79', 3.8)
}

export function salute(shot: Shot) {
  const bow =
    ease(shot.p, 0.22, 0.36) * (1 - ease(shot.p, 0.43, 0.57)) +
    ease(shot.p, 0.63, 0.72) * (1 - ease(shot.p, 0.79, 0.9))

  visit(shot, 326, (c) => {
    trousers(c)
    wash(
      c,
      'M-23 -147Q4 -155 22 -128L43 -57L-4 -74L-31 -61L-28 -107L-46 -89L-20 -77L-32 -66Q-73 -85 -57 -103Z',
      '#94b2ac',
      '#38676f',
      -141,
      -64,
    )
    line(c, 'M-19 -131L-6 -98L-15 -72M-9 -127L0 -110L-6 -98', '#ffe7ac')
    place(c, -12, -133, () => face(c), 0.86, -0.19 * bow)
    place(
      c,
      9 * bow - 12,
      -181 - 36 * bow,
      () => {
        wash(c, 'M-44 0L-38 -54L32 -62L43 0Z', '#b9b3a4', '#534258', -60, 0)
        line(c, 'M-60 6Q-17 -10 52 -5', '#503d44', 8)
        line(c, 'M-36 -13L35 -19', '#cf7653', 8)
        wash(
          c,
          'M28 -14Q21 -89 71 -96Q78 -47 28 -14Z',
          '#ffcc84',
          '#be6b53',
          -92,
          -24,
        )
      },
      0.8,
      0.13 * bow,
    )
    place(c, 29, -114, () => {
      const y = -62 - 33 * bow

      wash(
        c,
        'M-12 -3Q-5 35 22 -1L19 ' + (y + 6) + 'L4 ' + (y + 6) + 'L3 -12',
        '#94b2ac',
        '#38676f',
        y,
        0,
      )
      place(c, 12, y, () =>
        wash(
          c,
          'M-6 11Q-18 0 -14 -12L-3 -5Q0 -13 5 -9L7 10Z',
          '#ffe3a4',
          '#eaa570',
          -13,
          10,
        ),
      )
    })
  })
}

function bottle(c: Ink, full: boolean) {
  wash(
    c,
    'M-6 -70L6 -70L5 -39Q18 -37 18 -24 L18 0 L-18 0L-18 -25 Q-18 -37 -5 -39Z',
    '#d9e7cc',
    full ? '#4c7762' : '#d1ded7',
    -60,
    0,
  )
  line(c, 'M9 -24L9 -9 M-7 -70L7 -70', '#fff6cc', 2.5)
}

export function drinker(shot: Shot) {
  const slump = ease(shot.p, 0.17, 0.58)

  visit(shot, 327, (c) => {
    wash(
      c,
      'M-67 -46L17 -51L26 -7Q-20 9 -70 -4L-98 0Q-115 -16 -79 -21Z',
      '#adaba0',
      '#65647b',
      -55,
      0,
    )
    wash(
      c,
      'M-48 -54Q-54 -108 7 -120Q54 -110 55 -25L55 -2Q29 7 1 -11Q16 -49 -14 -60Z',
      '#94acaf',
      '#5d6985',
      -127,
      -2,
    )
    place(c, -7, -98, () => face(c, false, true), 0.95, -0.16 - 0.51 * slump)
    wash(
      c,
      'M12 -72Q4 -36 -46 -47 L-69 -101L-58 -111L-35 -70 Q-22 -68 -13 -81',
      '#adb5ba',
      '#617694',
      -105,
      -46,
    )
    wash(
      c,
      'M-56 -84Q-72 -78 -73 -111Q-70 -119 -66 -111 L-59 -121 Q-49 -122 -48 -109Z',
      '#ffddaa',
      '#e3a476',
      -120,
      -94,
    )
    place(c, 76, 4, () => bottle(c, true), 0.9)
    place(c, -30, 18, () => bottle(c, false), 0.81, -1.47)
  })
}

function writingDesk(c: Ink, nod: number, beard: boolean) {
  wash(
    c,
    'M-71 -70 Q-83 -142 -12 -150Q56 -154 60 -54Z',
    '#767089',
    '#474358',
    -147,
    -67,
  )
  place(c, -13, -128, () => face(c, true, beard), 1.03, -0.22 * nod)
  wash(c, 'M-122 -69L95 -65L89 2L-119 0Z', '#efbc81', '#a36849', -69, 2)
  line(c, 'M-130 -67L99 -65', '#674638', 7)
  wash(
    c,
    'M-107 -100Q-73 -111 -32 -92Q-9 -110 46 -95L60 -57Q4 -71 -27 -53Q-62 -68 -117 -60Z',
    '#fffcec',
    '#ffe6ae',
    -100,
    -52,
  )
  line(
    c,
    'M-32 -92L-27 -54M-95 -90l39 3M-94 -84l42 4 M-94 -78L-54 -74',
    '#987249',
    1.4,
  )
  place(
    c,
    18,
    -72,
    () => {
      line(c, 'M-14 0L30 -68', '#583f37', 3.8)
      wash(c, 'M18 -45Q14 -91 46 -101L38 -64Z', '#f1b766', '#df8947', -96, -51)
      wash(
        c,
        'M12 -6Q-8 3 -10 -12Q-13 -19 1 -20 L28 -28L33 -12Z',
        '#ffd7a3',
        '#de9869',
        -22,
        -5,
      )
    },
    1,
    0.19 * nod,
  )
}

export function ledger(shot: Shot) {
  const { p } = shot

  visit(shot, 328, (c) => {
    writingDesk(c, ease(p, 0.14, 0.61) + 0.12 * Math.sin(p * 42), false)
    c.fillStyle = '#fff1cf'
    c.font = 'italic 21px Georgia,serif'
    c.fillText('501 622 731', -69, -19)
    c.fillStyle = shot.night ? '#ffd893' : '#d69737'
    for (const [i, x] of [-165, -137, -110, -103, 60, 94, 86].entries())
      star(
        c,
        x,
        -164 - 41 * Math.sin(i * 2),
        6 + 4 * ease(p, i * 0.05, 0.23 + i * 0.05),
      )
  })
}

export function lamp(c: Ink, on: number) {
  line(c, 'M0 0L0 -164M-15 0L15 0', '#54505b', 8)
  wash(
    c,
    'M-18 -162L-27 -224L0 -254L26 -224L17 -162Z',
    '#f6eed5',
    '#89897e',
    -235,
    -160,
  )
  c.save()
  c.globalAlpha *= on
  sunrise(c, 0, -193, 18, true)
  c.restore()
  line(c, 'M-30 -224L30 -224M-23 -162L22 -162M0 -224L0 -162', '#584951', 4)
}

export function lamplighter(shot: Shot) {
  const { c, p } = shot
  const a = ease(p, 0.05, 0.2) * (1 - ease(p, 0.33, 0.59))
  const sky = c.createLinearGradient(0, -406, 0, 320)

  sky.addColorStop(0, '#14234c')
  sky.addColorStop(0.64, '#455779')
  sky.addColorStop(1, '#635674')
  c.save()
  c.globalAlpha *= 0.78 * a
  c.fillStyle = sky
  c.fillRect(-2500, -2500, 5000, 5000)
  c.fillStyle = '#ffe7a1'
  for (let i = 0; i < 101; i++)
    star(c, Math.cos(i * 3.8) * 804, Math.sin(i * 1.47) * 546, 1.2 + (i % 4))

  c.restore()
  visit(shot, 329, (c) => {
    place(c, -102, 0, () => lamp(c, a), 0.96)
    trousers(c)
    wash(
      c,
      'M-29 -140Q5 -151 19 -129L30 -66Q-11 -56 -38 -69Z',
      '#7baaaf',
      '#406682',
      -145,
      -65,
    )
    place(
      c,
      -12,
      -132,
      () => {
        face(c)
        wash(
          c,
          'M-33 -49L-39 -67Q-6 -83 28 -71L30 -46L-43 -43Z',
          '#857a80',
          '#514454',
          -76,
          -43,
        )
        line(c, 'M-31 -51L26 -54', '#f7be57', 4)
      },
      0.83,
      0.25 * a,
    )
    place(
      c,
      -21,
      -113,
      () => {
        line(c, 'M-69 -58L-7 48', '#83512e', 4)
        wash(
          c,
          'M16 -9Q32 6 4 19Q-4 27 -42 3L-34 -14L-8 0',
          '#96a7aa',
          '#42799a',
          -9,
          21,
        )
        wash(
          c,
          'M-34 -9Q-43 -24 -51 -12 Q-56 1 -39 3Z',
          '#ffd699',
          '#eca372',
          -14,
          4,
        )
      },
      1,
      0.13 - 0.28 * a,
    )
  })
}

export function geographer(shot: Shot) {
  const { p } = shot
  const nod = ease(p, 0.16, 0.48) * (1 - ease(p, 0.61, 0.77))

  visit(shot, 330, (c) => {
    writingDesk(c, nod, true)
    for (let i = 0; i < 3; i++)
      place(c, -17 + i * 17, -74, () => {
        c.globalAlpha *= ease(p, 0.24 + i * 0.05, 0.33 + i * 0.05)
        line(c, 'M-6 2L-1 -8L5 2Z', '#aa6242', 1.8)
      })

    place(c, -85, -112, () => {
      wash(
        c,
        'M-27 -21Q-26 -56 3 -53 Q31 -51 31 -22Q29 5 1 7Q-29 6 -27 -21Z',
        '#d5edda',
        '#81a9b5',
        -51,
        0,
      )
      line(
        c,
        'M-25 -38L-3 -41L6 -24L22 -29L15 -15L2 -9L-7 -23L-24 -19',
        '#658356',
        4,
      )
      line(c, 'M-28 -52Q-43 -19 -24 1T30 1 M-7 12V23H9M-6 23H-21', '#956440', 3)
    })
  })
}
