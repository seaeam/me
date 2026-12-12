import { randomSource } from '@/components/terrain-landscape/scene'
import type { Ink } from './prints'
import { traveller } from './actors'
import {
  composite,
  pencil,
  wash,
  tooth,
  line,
  oval,
  place,
  shadow,
  type Shot,
} from './studio'
import { ease } from './timing'

export function approach(p: number, width: number) {
  return width * 0.86 * (1 - ease(p, 0.84, 0.928))
}

export function landing(p: number) {
  const a = ease(p, -0.16, 0.21)

  return {
    x: -216 + 112 * a,
    y: -110 + 221 * a * a,
    tilt: 0.06 + 0.42 * a - 0.61 * ease(p, 0.14, 0.23),
  }
}

// 只积分当前一帧的转角，减速时不会因为页面已打开很久而倒转。
export function propeller(p: number, elapsed: number) {
  return 16 * elapsed * (1 - ease(p, 0.06, 0.19))
}

export function biplane(c: Ink, angle = 0) {
  c.save()
  c.lineJoin = c.lineCap = 'round'
  c.scale(0.5, 0.5)
  wash(
    c,
    'M-95 -2 Q-94 -49 -73 -43 Q-57 -39 -53 -8L-15 -13 Q-7 -1 5 -12 Q13 -6 23 -18 Q72 -24 87 -19 L92 13Q61 26 21 22 L-86 7 Q-97 7 -95 -2Z',
    '#fff1be',
    '#e9b473',
    -25,
    24,
  )
  line(
    c,
    'M-83 -22 L-66 -25 M-94 -3Q-113 -7 -114 0 L-61 3 M-92 6l8 8 5 -6 M28 21L44 40L62 20 M-34 -10l-6 20',
  )
  wash(
    c,
    'M-64 14Q-49 8 34 11 Q84 11 67 17Q34 22 -53 20Z',
    '#f8d56e',
    '#d89252',
    11,
    21,
  )
  wash(c, 'M71 -21Q96 -26 95 -2 Q96 20 74 19Z', '#ed9971', '#cf6543', -22, 19)
  line(
    c,
    'M-11 16L-3 -44 L29 13 L39 -44 M-3 -44L-38 15L39 -44 L50 12',
    '#62483d',
    1.55,
  )
  line(c, 'M-11 16L-3 -44 M29 13 L39 -44', '#765235', 3.1)
  wash(
    c,
    'M-50 -45Q-39 -57 68 -51Q107 -45 54 -41L-47 -40Z',
    '#ffe9a5',
    '#f0b947',
    -52,
    -40,
  )
  oval(c, 44, 37, 12, 12, '#644535')
  oval(c, 44, 37, 7, 7, '#f7cb7e')
  oval(c, 43, 36, 3, 3, '#916842')
  line(c, 'M76 -14l5 1m-5 5l6 1m-5 6l5 1m-5 5l5 1', '#984b31', 1.25)
  line(c, 'M94 -1H101', '#694839', 4)
  place(c, 101, -1, () => {
    c.scale(0.26, 1)
    c.rotate(angle)
    for (const side of [1, -1]) {
      c.scale(side, side)
      wash(
        c,
        'M-2 0C-4 -7 -11 -30 -5 -35Q3 -39 5 -29L2 0Z',
        '#ffdb8b',
        '#ac633d',
        -34,
        0,
      )
      line(c, 'M-6 -29L4 -28', '#fff1bf', 2)
    }
  })
  oval(c, 101, -1, 3.8, 4.3, '#754d32')
  oval(c, 102, -2, 2.5, 2.7, '#efc070')
  c.restore()
}

export function flight({ c, p, blade }: Shot) {
  const { x, y, tilt } = landing(p)

  shadow(c, x, 148, 178 * ease(p, 0.09, 0.2))
  place(
    c,
    x,
    y,
    () => biplane(c, blade),
    2.05 + 0.63 * (1 - ease(p, 0.04, 0.23)),
    tilt,
  )
}

export function hangar(p: number) {
  return ease(p, 0.224, 0.293)
}

export function sheep(p: number) {
  const frame = Math.max(0, (p - 0.425) / 0.108)
  const attempt = Math.min(3, Math.floor(frame))

  const phase = frame - attempt
  const drawn = ease(phase, 0.12, 0.535)
  const lift = 1 - ease(phase, 0, 0.12) + ease(phase, 0.535, 0.82)
  const ink = attempt === 3 ? 1 : 1 - ease(phase, 0.86, 1)

  return { attempt, drawn, lift, ink, interest: drawn * ink }
}

const coats = [
  'M-74 -31C-84 -46 -71 -57 -60 -56Q-57 -72 -42 -66Q-31 -79 -17 -70Q-4 -78 6 -68Q23 -72 29 -56Q44 -57 44 -43',
  'M-74 -31Q-87 -51 -67 -59Q-62 -77 -46 -71Q-37 -83 -24 -74Q-9 -85 1 -74Q17 -83 27 -68Q36 -71 43 -64',
  'M-74 -31Q-85 -57 -67 -62Q-64 -80 -47 -76Q-30 -89 -16 -77Q-4 -78 9 -65Q29 -69 35 -53Q47 -55 49 -45',
]

const heads = [
  'M43 -43Q59 -48 69 -33C76 -24 91 -9 79 -1Q68 6 52 -7Q42 -12 41 -22 M52 -33Q40 -44 28 -36Q36 -21 52 -33 M59 -24q4 4 8 -1 M75 -8l2 -1M67 -4q3 -4 7 -3M48 -43q-1 -8 7 -5q5 -6 10 1q11 -1 10 11l-7 3',
  'M58 -70Q73 -76 81 -60L97 -43Q101 -33 88 -32Q69 -30 55 -45 M62 -56C74 -92 25 -93 26 -60C28 -31 65 -39 57 -61C53 -75 35 -68 39 -57Q42 -50 48 -56 M68 -54a2 3 0 1 0 4 0a2 3 0 1 0 -4 0 M89 -41l3 -1M81 -35l9 -2M39 -46l-4 5M30 -53l5 -2M32 -72l5 4M44 -80l1 5',
  'M49 -45Q66 -55 74 -38L94 -21Q100 -9 86 -9Q63 -7 48 -24 M53 -37Q30 -48 33 -22Q46 -23 53 -37 M59 -33l11 -3 M64 -30l1 2M85 -18l4 -1 M75 -14q4 -4 9 -1 M57 -18Q62 -8 59 3L67 -1L70 6Q79 -1 78 -9 M45 -44q1 -10 10 -7q10 -9 15 3M74 -25l4 -3',
]

export function lambSketch(attempt: number) {
  // 远侧两腿在腹线后，近侧两腿和蹄尖分别落笔。
  return [
    coats[attempt],
    heads[attempt],
    'M49 -12Q51 -1 38 1Q31 12 19 6Q10 15 -3 8Q-14 16 -23 5Q-33 13 -46 4Q-58 11 -65 -3Q-81 -7 -74 -31 M-74 -36Q-91 -50 -97 -34Q-98 -25 -89 -26Q-94 -16 -76 -22',
    'M-57 5l-6 20 2 14l-3 6h13l-1 -7 1 -13 8 -21 M-62 38l10 -1',
    'M-35 9l3 11 9 13l-3 6h12l-2 -7 -6 -12 3 -11M-23 33l7 -1',
    'M14 9l-2 15 -7 12l-3 6h12l1 -6 7 -10 3 -18M5 36h10',
    'M30 8l1 16 5 16l-3 6h14l-3 -7 -3 -17 1 -22M36 40l8 -1',
    'M-61 -45q1 -10 12 -9q4 -8 13 -4M-24 -41q6 -9 15 -3q7 -6 13 -1M-54 -21q4 9 13 5q6 6 11 0M6 -16q9 8 16 -3 M-78 50q30 2 46 -1M-1 50l60 -1',
  ].join(' ')
}

const box =
  'M-96 -54 L64 -59 L92 -82 L-69 -78 L-96 -54 L-94 30 L67 33 L64 -59 L92 -82 L94 14 L67 33 M-84 15L-38 16 M13 -44L50 -45 M73 -45L75 14' +
  [-51, -12, 28]
    .map(
      (x) =>
        `M${x - 6} -14a6 7 0 1 1 12 0a6 7 0 1 1 -12 0a4 5 0 1 1 8 0a2 3 0 1 1 -4 0`,
    )
    .join('')

export function meeting(p: number) {
  return {
    pilot: ease(p, 0.294, 0.325),
    wake: ease(p, 0.33, 0.38),
    walk: ease(p, 0.337, 0.426),
    close: ease(p, 0.407, 0.468),
    dark: ease(p, 0.247, 0.29) * (1 - ease(p, 0.323, 0.4)),
    dust: ease(p, 0.194, 0.21) * (1 - ease(p, 0.224, 0.271)),
  }
}

export function focus(p: number) {
  return {
    draw: ease(p, 0.37, 0.43),
    lower: ease(p, 0.89, 1),
    // 放下画纸时，机轮已在下一镜的落点。
    plane: p >= 0.89 ? -69 : -184 * hangar(p) - 790 * meeting(p).close,
  }
}

export function paperHeight(p: number, bottom: number) {
  const lift = ease(p, 0.378, 0.425)

  return 21 + (bottom + 144) * (1 - lift + focus(p).lower)
}

function pilot({ c, p }: Shot) {
  const { wake } = meeting(p)
  const { draw } = focus(p)

  shadow(c, -18, 0, 107)

  wash(
    c,
    'M-55 -39Q-9 -116 14 -85 L27 -28 Q76 -18 52 -7 Q33 -1 4 -6 L-8 -45 Q-25 -12 -42 -13Z',
    '#d3c4a0',
    '#a8987b',
    -83,
    -14,
  )
  wash(
    c,
    'M-70 -88Q-52 -125 -24 -117 Q9 -102 -13 -42 L-30 -10Q-66 10 -85 -22Q-91 -47 -70 -88Z',
    '#dfa266',
    '#ad6847',
    -108,
    -11,
  )
  place(c, -44, -108, () => pilotHead(c), 1, 0.58 - 0.73 * wake + 0.46 * draw)
  wash(
    c,
    'M-71 -27Q-24 -96 0 -78 Q14 -71 6 -20L-19 -20L-22 -44Q-43 3 -69 -8Z',
    '#edd9a4',
    '#bca174',
    -75,
    -7,
  )
  wash(
    c,
    'M-18 -33L8 -35L8 -17Q40 -8 24 0L-20 0Z',
    '#bc8456',
    '#7a4633',
    -33,
    0,
  )
  line(c, 'M-17 -29L8 -30 M-17 -5H26', '#f5ce8c')
  wash(
    c,
    'M-60 -91Q-76 -82 -61 -54 Q-51 -41 -18 -61L-18 -81L-44 -76 Q-44 -88 -51 -90',
    '#d7925a',
    '#b26b44',
    -94,
    -55,
  )
  wash(
    c,
    'M-21 -77Q-8 -86 3 -79Q16 -70 6 -56L2 -60Q0 -52 -6 -59L-9 -69L-19 -65Z',
    '#ffe8be',
    '#f3b27c',
    -82,
    -54,
  )
  line(c, 'M-29 -81L-25 -59M-24 -81L-20 -61', '#ffe8be', 4)
}

export function pilotHead(c: Ink) {
  wash(
    c,
    'M-19 -17 Q-35 -42 -15 -59 Q7 -72 22 -50 L22 -32L32 -23L23 -21Q21 -4 8 -5L7 5L-11 6Z',
    '#ffdfb5',
    '#f3ad7e',
    -59,
    -3,
  )
  oval(c, 15, -32, 2.1, 3.4, '#482f24')
  line(c, 'M9 -39q5 -5 9 -2M14 -15q4 3 8 -1')
  wash(
    c,
    'M-33 -22Q-45 -70 -3 -71 Q22 -71 26 -49 Q-8 -52 -6 -23 L-12 -10 L-27 -9Z',
    '#c78350',
    '#8a4e37',
    -68,
    -16,
  )
  line(c, 'M-35 -40L9 -64', '#57392b', 6)
  wash(
    c,
    'M-4 -60 Q13 -81 25 -60 Q26 -46 7 -47 Q-3 -49 -4 -60Z',
    '#e8f8ef',
    '#83b7c6',
    -68,
    -44,
  )
  line(c, 'M3 -56l8 -10M10 -55l7 -8', '#fff7ce')
  oval(c, -18, -24, 6, 7, '#eeaf5d')
  wash(c, 'M-24 -7Q-5 1 10 -8L14 4Q-7 12 -27 4Z', '#fff7df', '#e0c9a7', -8, 5)
}

function air({ c, p, night }: Shot) {
  const { dust, dark } = meeting(p)

  if (dark > 0) {
    c.save()
    c.globalAlpha = dark * 0.84

    const g = c.createLinearGradient(0, -360, 0, 350)

    g.addColorStop(0, '#111b3b')
    g.addColorStop(0.62, '#534c79')
    g.addColorStop(1, '#443842')
    c.fillStyle = g
    c.fillRect(-2400, -2400, 4800, 4800)
    for (let i = 0; i < 233; i++) {
      oval(
        c,
        Math.cos(i * 145) * 845,
        72 - Math.abs(Math.sin(i * 117)) * 535,
        1,
        1,
        night ? '#a0bae9' : '#fff3b9',
      )
    }

    c.restore()
  }
  if (!dust) return

  const random = randomSource(114)
  const age = ease(p, 0.19, 0.274)
  const wheel = -62 - 171 * hangar(p)

  c.save()
  for (let i = 0; i < 132; i++) {
    const u = random()
    const x = wheel - u * (25 + age * 145)

    const y =
      153 - (2 + Math.sin(Math.PI * u) * random() ** 2 * (10 + age * 34))

    const r = random()

    c.globalAlpha = dust * (r < 0.64 ? 0.55 : 0.075) * (1 - u * 0.75)
    oval(
      c,
      x,
      y,
      r < 0.64 ? 0.55 + r : 14 * r,
      r < 0.64 ? 0.69 : 6 * r,
      night ? '#d6c6ae' : '#b37237',
    )
  }

  c.restore()
}

// 左手从下方托住纸角。食指弯在纸背，拇指根部和掌心共用同一层水彩。
function supportingHand(c: Ink) {
  wash(
    c,
    'M-164 134L-115 150C-154 307 -345 1064 -623 2300H-1250C-745 1307 -235 348 -164 134Z',
    '#d69b64',
    '#905039',
    120,
    295,
  )
  // 指尖从纸的下沿露出，远侧在阴影里。
  wash(
    c,
    'M-119 54L-84 58L-85 77Q-85 84 -91 84L-93 84C-93 92 -95 97 -100 97Q-111 96 -114 85Z',
    '#ecaf7e',
    '#c77a50',
    50,
    113,
  )
  c.fillStyle = '#ffd7a2'
  c.fill(
    new Path2D(
      'M-87 73L-88 79Q-91 81 -93 79L-94 73ZM-96 86Q-95 91 -98 94L-102 93Q-103 87 -100 85Z',
    ),
  )
  line(
    c,
    'M-92 84Q-98 84 -103 80M-96 89Q-96 93 -99 94M-94 76L-93 79',
    '#a8603b',
    0.95,
  )
  wash(
    c,
    'M-163 145C-153 117 -160 99 -163 80C-166 65 -173 55 -164 45C-156 36 -142 27 -135 21L-111 5L-86 51L-105 66L-105 105C-106 121 -117 129 -122 153Z',
    '#ffe1bb',
    '#eeac78',
    16,
    158,
  )

  // 食指内侧退到纸后，虎口留出楔形暗部。
  const shade = c.createRadialGradient(-127, 58, 1, -128, 57, 24)

  shade.addColorStop(0, '#8b432cad')
  shade.addColorStop(0.55, '#a7563e64')
  shade.addColorStop(1, '#a7563e00')
  c.fillStyle = shade
  c.fill(new Path2D('M-152 56Q-138 56 -123 49L-123 74Q-139 70 -152 56'))
  line(
    c,
    'M-147 56Q-138 56 -131 52M-142 46l7 -1M-151 118Q-141 123 -126 124',
    '#ba7350',
    1.05,
  )
  wash(
    c,
    'M-167 121Q-140 133 -111 137L-117 157Q-142 154 -174 141Z',
    '#ffecc6',
    '#eac49c',
    119,
    161,
  )
  line(c, 'M-169 137Q-140 148 -120 151', '#bf875c', 1.1)
}

function holdingThumb(c: Ink) {
  const pad =
    'M-142 62C-135 65 -126 73 -124 64Q-122 58 -121 48C-121 40 -119 38 -119 32C-118 24 -115 13 -108 14C-100 14 -98 23 -100 35Q-99 42 -101 49C-105 71 -101 87 -105 105'

  place(c, 3, 2, () => {
    c.fillStyle = '#83412633'
    c.fill(new Path2D(pad))
  })
  wash(c, pad, '#ffe1bb', '#eeac78', 16, 158)
  c.fillStyle = '#ffebd1'

  const nail =
    'M-114 30Q-114 17 -108 18C-102 18 -102 24 -103 31Q-109 33 -114 30Z'

  c.fill(new Path2D(nail))
  line(c, nail, '#b7724b', 1)
  line(
    c,
    'M-117 43Q-112 46 -105 45M-114 47L-110 48M-131 75Q-137 79 -139 87',
    '#be7950',
    1.1,
  )
}

export function encounter(shot: Shot) {
  const { c, p } = shot
  const { walk, close } = meeting(p)
  const { attempt, drawn, ink, lift, interest } = sheep(p)
  const distance = p >= 0.89 ? 0 : hangar(p)
  const { lower, plane } = focus(p)

  air(shot)
  place(
    c,
    plane,
    32 * distance,
    () => {
      c.globalAlpha *= 1 - close * (1 - ease(lower, 0, 0.72))
      flight(shot)
    },
    1 - 0.21 * distance,
  )

  const outside = meeting(p).pilot

  if (!outside) return

  composite(shot, outside * (1 - ease(close, 0, 0.6)), (s) => {
    place(s.c, -44 - 107 * close, 154, () => pilot(s))
  })

  const x = 156 + 60 * close + 65 * (1 - walk) - 44 * lower

  composite(shot, ease(p, 0.325, 0.354), (s) => {
    shadow(s.c, x, 152, 76)
    traveller(s, x, 151, 0.92 + 0.13 * (close - lower), {
      left: true,
      walk,
      distance: 65 / 0.92,
      look: 0.12 + 0.24 * close + 0.26 * lower,
      reach: 0.14 + (attempt === 3 ? 0.31 : 0.06) * interest * (1 - lower),
      bend: (0.06 * close + (attempt === 3 ? drawn * 0.26 : 0)) * (1 - lower),
    })
  })
  if (p <= 0.378 || lower === 1) return

  place(
    c,
    -106,
    paperHeight(p, shot.visibleBottom ?? 490),
    () => {
      c.translate(12, 14)

      const paper = 'M-128 -114L129 -110L128 76Q-59 70 -130 74Q-127 29 -131 -6Z'

      supportingHand(c)
      c.fillStyle = '#fff6e2'
      c.fill(new Path2D(paper))
      line(c, paper, '#917153', 1.5)
      c.save()
      c.clip(new Path2D(paper))
      c.globalAlpha = 0.047
      c.fillStyle = tooth(c)
      c.fillRect(-134, -119, 270, 210)
      c.restore()
      holdingThumb(c)
      if (p <= 0.425) return

      // 每次换画都退到同一处，只有第一张和最后一张需要出入画面。
      const away = 1 - ease(p, 0.425, 0.438) + ease(p, 0.829, 0.864)

      pencil(
        c,
        attempt === 3 ? box : lambSketch(attempt),
        drawn,
        '#604637',
        158,
        0.32,
        p >= 0.864
          ? undefined
          : {
              x: 110,
              y: 136 + (shot.visibleBottom ?? 490) * away,
              lift,
              ink,
            },
      )
    },
    1.08,
    -0.095 * (1 - ease(p, 0.89, 0.94)),
  )
}
