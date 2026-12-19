import { randomSource } from '@/components/terrain-landscape/scene'
import { seatedFox } from '../prince-sunrise/seated-fox'
import { birds } from '../prince-sunrise/sky'
import { flower } from './garden-rose'
import { line, oval, place, wash, shadow } from './studio'
import { star, type Ink } from './prints'

const gold = '#b58848',
  umber = '#836446'

function tint(c: Ink, x: number, y: number, r: number, pigment: string) {
  const g = c.createRadialGradient(x, y, 3, x, y, r)

  g.addColorStop(0, pigment + 'be')
  g.addColorStop(0.67, pigment + '59')
  g.addColorStop(1, pigment + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

function dusk(c: Ink) {
  tint(c, 0, -13, 229, '#7b88bd')
  c.fillStyle = '#fff0ac'
  c.fill(
    new Path2D(
      'M51 -179C-51 -117 28 -5 130 -87C84 -8 -23 -39 -20 -107Q-15 -167 51 -179',
    ),
  )
  for (const [y, color] of [
    [-12, '#b47964'],
    [33, '#cf9759'],
    [67, '#e4b973'],
  ] as const) {
    place(
      c,
      0,
      y,
      () => {
        const g = c.createLinearGradient(0, -40, 0, 104)

        g.addColorStop(0, color)
        g.addColorStop(1, color + '00')

        const crest = new Path2D('M-224 35Q-123 -45 12 14T222 -13')

        c.strokeStyle = umber
        c.lineWidth = 1.4
        c.stroke(crest)
        crest.lineTo(200, 104)
        crest.lineTo(-200, 104)
        c.fillStyle = g
        c.fill(crest)
      },
      1,
      y * 0.002,
    )
  }

  for (let j = 0; j < 8; j++)
    oval(c, 115 - j * 17, 117 - j * 8 + 7 * (j % 2), 6 - j * 0.42, 2.2, umber)
}

function sheep(c: Ink) {
  tint(c, -52, 12, 177, '#c5d8bb')
  shadow(c, 0, 114, 231)
  place(c, 78, 33, () => {
    wash(
      c,
      'M-82 -39L47 -39L89 -68L-39 -64Z',
      '#ffe0a0',
      '#d79c54',
      -69,
      -20,
      umber,
    )
    wash(c, 'M47 -39L89 -68V36L47 68Z', '#deb47b', '#aa6943', -55, 72, umber)
    wash(c, 'M-82 -39H47V68H-82Z', '#fce7ad', '#d89f66', -48, 81, umber)
    for (const x of [-54, -18, 19]) oval(c, x, 10, 8, 9, '#835537')

    line(c, 'M-65 51h57M4 53l28 -1M64 -38V42M77 -28V13', umber, 1.5)
  })
  place(c, -86, 13, () => {
    for (const x of [-58, -37, 23, 44]) {
      wash(
        c,
        `M${x} 36l-2 51 14 1 -3 -57Z`,
        '#fff2ce',
        '#d6c4a3',
        29,
        99,
        umber,
      )
      line(c, `M${x - 2} 87l14 1`, umber, 7)
    }

    wash(
      c,
      'M-80 -15Q-90 -48 -55 -52Q-43 -84 -15 -68Q15 -84 32 -60Q70 -61 66 -24Q87 -8 64 15Q68 50 36 46Q10 62 -9 47Q-40 66 -55 48Q-95 47 -79 12Q-113 4 -94 -16Z',
      '#fffff6',
      '#ede4ce',
      -69,
      56,
      umber,
    )
    wash(
      c,
      'M31 -29Q60 -62 81 -38L107 -3Q104 14 69 10Q40 5 31 -29Z',
      '#fff6d7',
      '#ecbf8a',
      -46,
      17,
      umber,
    )
    wash(
      c,
      'M53 -33Q35 -53 12 -28Q32 -15 53 -33Z',
      '#fae595',
      '#d6b89d',
      -41,
      -16,
      umber,
    )
    oval(c, 74, -24, 3.5, 5, umber)
    line(
      c,
      'M96 -4l5 2M87 4q4 3 10 1M-56 -22q2 -17 23 -10q3 -14 15 -6M-23 13q8 10 21 1',
      umber,
      2.4,
    )
  })
}

function baobab(c: Ink) {
  tint(c, 42, -20, 193, '#d0bc7c')
  oval(c, -62, -81, 74, 74, '#f1c27d')
  wash(
    c,
    'M-202 152Q-86 83 20 105T201 144Q13 181 -202 152Z',
    '#dedba4',
    '#b6b77b',
    93,
    183,
    umber,
  )
  wash(
    c,
    'M-133 132Q-35 91 -49 -11Q-49 -80 -159 -85L-154 -99Q-80 -104 -42 -72L-92 -143L-72 -150L-5 -72L29 -174L47 -168L32 -89Q92 -148 159 -124L155 -108Q59 -116 42 -31Q19 99 133 132L61 119L84 143L3 116L-32 148L-25 119Z',
    '#efcc85',
    '#bc794b',
    -118,
    165,
    umber,
  )
  line(
    c,
    'M-19 -66Q-2 -17 -25 91M20 -45Q-2 53 30 97M6 14Q5 69 14 78M-65 117l31 -27',
    umber,
    2.4,
  )
  for (const [x, y, s] of [
    [-124, -98, 0.73],
    [94, -134, 0.97],
    [-35, -160, 1.11],
  ]) {
    place(
      c,
      x,
      y,
      () => {
        wash(
          c,
          'M-107 7Q-100 -21 -71 -18Q-50 -61 -12 -42Q21 -66 46 -39Q84 -45 88 -18Q116 -14 112 11Q67 22 14 6Q-42 3 -107 7Z',
          '#ddd76f',
          '#739e77',
          -46,
          13,
          '#687b51',
        )
        line(
          c,
          'M-82 -9q9 -7 22 -6M-26 -31q12 -5 18 -2M47 -22q16 -6 20 5',
          '#fcde88',
          3,
        )
      },
      s,
    )
  }
}

function bell(c: Ink) {
  tint(c, 0, -5, 215, '#efa489')
  shadow(c, 0, 175, 193)
  oval(c, 0, 154, 147, 21, '#aa7944')
  oval(c, 0, 146, 148, 18, '#f4d088')
  wash(
    c,
    'M-131 142Q-113 122 -113 -57C-112 -201 113 -201 113 -57Q115 132 132 142Z',
    '#bae1ec66',
    '#aecad733',
    -164,
    160,
    '#93846b',
  )
  place(c, -6, 144, () => flower(c, 1), 1.56, -0.025)
  line(
    c,
    'M-93 62L-92 -46Q-93 -107 -54 -121M-94 109V85M81 -85q11 17 11 50',
    '#fffdf2',
    7,
  )
  oval(c, 0, -181, 15, 18, gold)
  oval(c, -4, -186, 5, 6, '#fff6ca')
}

function migration(c: Ink) {
  tint(c, 0, 12, 238, '#df9664')
  oval(c, 20, -11, 134, 134, '#f7bb6d')
  for (const y of [-71, 19, 86]) {
    place(
      c,
      0,
      y,
      () => {
        c.fillStyle = '#fff6d3d4'
        c.fill(
          new Path2D(
            'M-220 0Q-113 1 -68 -14Q-14 -29 32 -6Q91 3 215 -3Q103 16 -220 0',
          ),
        )
      },
      0.91,
      y * 0.0012,
    )
  }

  place(c, -162, -47, () => birds(c, 0, 0, 1.13, false), 5.19, -0.1)
  line(c, 'M-165 149C-53 120 48 183 159 110M-80 156Q22 164 72 150', gold, 1.3)
}

function lantern(c: Ink) {
  tint(c, -15, -26, 240, '#586c99')
  shadow(c, 3, 166, 148)
  line(c, 'M0 152V-85', '#4f5366', 14)
  wash(
    c,
    'M-80 -120L-46 -74L-31 6H32L49 -96L75 -120L0 -190Z',
    '#f6d291',
    '#c98c61',
    -193,
    4,
    umber,
  )
  wash(c, 'M-57 -108H57L40 24H-39Z', '#fff4ae', '#ffdb6c', -113, 65, umber)
  tint(c, 0, -60, 122, '#ffcf56')
  oval(c, 0, -37, 21, 35, '#fffceb')
  line(
    c,
    'M-67 -111H68M-49 26H49M-36 36H36M-33 -108L-22 22M32 -108L24 22M-69 165H68M-33 151H33',
    '#4e4b5b',
    8,
  )
  line(c, 'M-42 -133L0 -174L40 -133M5 55V139', '#ffe499', 3)
  oval(c, 0, -196, 9, 10, gold)
}

function fox(c: Ink) {
  tint(c, -7, 19, 216, '#edc15d')

  const rand = randomSource(410)

  for (let i = 0; i < 66; i++) {
    const x = 399 * rand() - 197
    const h = 58 + rand() * 147

    place(
      c,
      x,
      125 + 18 * rand(),
      () => {
        line(c, `M0 0Q12 -60 0 ${-h}`, gold, 1.3)
        for (let k = 0; k < 8; k++) {
          c.scale(-1, 1)
          line(c, `M0 ${-h + k * 4}l7 -12`, i % 3 ? '#dda94f' : '#a99047', 2.9)
        }
      },
      1,
      -0.155,
    )
  }

  shadow(c, 0, 145, 191)
  place(c, -32, 133, () => seatedFox(c, false), 5.43)
}

function well(c: Ink) {
  tint(c, 0, 0, 231, '#86bfcc')
  shadow(c, 0, 170, 223)
  line(c, 'M-122 43V-154H123V40M-154 -151H156', '#8e6138', 22)
  line(c, 'M-126 41V-146M118 31V-142M-156 -156H158', '#edbf75', 5)
  oval(c, 0, -118, 31, 31, umber)
  oval(c, 0, -118, 23, 23, '#df9653')
  line(c, 'M-26 -120V66M27 -119L0 -55M-13 -128l26 23M-13 -105l26 -23', umber, 4)
  oval(c, 0, 47, 146, 31, umber)
  wash(
    c,
    'M-147 45Q0 94 147 45L132 152Q0 194 -134 152Z',
    '#fce8b5',
    '#c28c52',
    47,
    181,
    umber,
  )
  line(
    c,
    'M-139 96Q0 140 139 96M-57 70V112M48 70V113M0 118V168M94 107V160M-88 110V157',
    umber,
    3,
  )
  line(c, 'M-44 -24Q0 -89 44 -24', umber, 4)
  wash(
    c,
    'M-47 -23Q0 -37 47 -23L36 41Q0 54 -37 41Z',
    '#efd5a1',
    '#995944',
    -34,
    41,
  )
  oval(c, 0, -21, 40, 6, '#69adbf')
  line(c, 'M-41 -4Q0 7 42 -4M-38 27Q0 38 38 27', umber, 4)
}

export const vignettes = [
  dusk,
  sheep,
  baobab,
  bell,
  migration,
  lantern,
  fox,
  well,
]

export function frontispiece(c: Ink, index: number) {
  c.save()
  c.translate(300, 385)

  const random = randomSource(index + 201)

  for (let i = 0; i < 180; i++) {
    const x = random() * 408 - 204
    const y = (random() - 0.5) * 496

    c.fillStyle = i % 2 ? '#b278376b' : '#72618655'
    if (i % 12) c.fillRect(x, y, 2, 1.6)
    else star(c, x, y, 3 + random() * 6)
  }

  vignettes[index](c)
  c.restore()
}
