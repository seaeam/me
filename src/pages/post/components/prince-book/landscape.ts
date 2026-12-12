import { randomSource } from '@/components/terrain-landscape/scene'
import type { Ink } from './prints'
import { cacheByTheme, line, oval, place, wash } from './studio'

type Brush = { c: Ink; random: () => number; night: boolean }

export function panorama(draw: (brush: Brush) => void) {
  return cacheByTheme((night) => {
    const sheet = document.createElement('canvas')

    sheet.width = 3072
    sheet.height = 1140

    const c = sheet.getContext('2d')!

    c.scale(1.5, 1.5)
    c.translate(1024, 320)
    c.lineJoin = c.lineCap = 'round'
    draw({ c, night, random: randomSource(619) })
    // 天空与前景渐隐，横向保留整幅山脊，供镜头平移。
    c.globalCompositeOperation = 'destination-in'

    const g = c.createLinearGradient(0, -320, 0, 440)

    g.addColorStop(0, 'transparent')
    g.addColorStop(0.12, 'black')
    g.addColorStop(0.69, 'black')
    g.addColorStop(0.86, '#0006')
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(-1024, -320, 2048, 760)

    return sheet
  })
}

export function view(c: Ink, sheet: HTMLCanvasElement, span = 2048) {
  const w = Math.max(2048, span)

  c.drawImage(sheet, -w / 2, -320, w, 760)
}

function grove(
  { c, random, night }: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const leaves = night
    ? ['#334e51', '#56706c', '#818453', '#a49a63']
    : ['#668365', '#94a663', '#b3be71', '#dace77']

  oval(c, x, y, w * 0.96, h * 0.96, night ? '#4a6764' : '#aebb82')
  for (let j = 0; j < 78; j++) {
    const a = 2 * Math.PI * random(),
      r = Math.sqrt(random())

    const u = x + w * r * Math.cos(a),
      v = y + h * r * Math.sin(a)

    const size = Math.min(1.1, h / 35)

    oval(
      c,
      u,
      v,
      size * (7 + random() * 12),
      size * (5 + random() * 8),
      leaves[Math.floor(1.2 + random() * 1.65 - Math.sin(a) * r)] + 'b3',
    )
    place(
      c,
      u,
      v,
      () => {
        line(
          c,
          'M-7 2q1 -5 5 -4Q1 -7 5 -3M-4 3l3 -2m3 1l3 -2',
          j % 3 ? '#405c4088' : '#fff0a7',
          1,
        )
      },
      size,
      a * 0.13,
    )
  }
}

function lawn(b: Brush) {
  const { c, night, random } = b

  // 远处被晨雾遮住的白杨和山脊。
  for (let j = 0; j < 3; j++) {
    const y = -71 + j * 33

    const d = Array.from({ length: 34 }, (_, i) => {
      const x = -1088 + i * 67

      return (
        'L' + x + ' ' + (y + Math.sin(x / 125 + j * 1.8) * 32 - random() * 18)
      )
    }).join(' ')

    c.fillStyle = (night ? '#688191' : '#84a9ac') + ['44', '58', '75'][j]
    c.fill(new Path2D('M-1088 100' + d + 'V100Z'))
  }

  for (let j = 0; j < 89; j++) {
    const x = random() * 2000 - 1000

    if (Math.abs(x) < 203) continue

    const y = 34 - 47 * Math.abs(Math.cos(x * 0.008))
    const h = 35 + random() * 90

    place(
      c,
      x,
      y,
      () => {
        c.fillStyle = night ? '#32535291' : '#577c6496'
        c.fill(new Path2D('M0 0Q-16 -6 -6 -44Q0 -92 5 -47Q19 -6 0 0Z'))
        line(c, 'M0 5V-37M0 -18l-4 -7', '#585d4687', 1.4)
      },
      h / 64,
    )
  }

  wash(
    c,
    'M-1030 -14Q-788 -94 -460 46Q-334 -12 -187 9Q12 61 178 1T465 22Q660 -64 1030 16V461H-1030Z',
    night ? '#75856e' : '#dbe0ae',
    night ? '#485f57' : '#acbb79',
    -12,
    176,
    '#79895c60',
  )
  wash(
    c,
    'M-1030 4Q-728 -14 -460 64Q-273 15 -106 41T194 30Q334 -1 460 42Q756 129 1030 34V456H-1030Z',
    night ? '#82936d' : '#c2cd83',
    night ? '#647654' : '#e1d489',
    28,
    237,
    '#92a55d80',
  )
  wash(
    c,
    'M-100 38C130 80 -214 96 28 116Q209 130 -153 222T-430 455H-2L118 222Q300 121 57 103C-161 85 146 75 -81 38Z',
    '#fff0cb',
    '#e6c994',
    49,
    218,
    '#ad884c55',
  )
  for (let j = 0; j < 890; j++) {
    const x = 2060 * random() - 1030,
      y = 62 + random() * 316

    if (x > -122 && x < 179) continue

    place(
      c,
      x,
      y,
      () =>
        line(
          c,
          'M-6 -1l-4 -5m7 7q1 -8 -3 -10m6 9l4 -7M3 0l4 -2',
          j % 2 ? '#64813b99' : '#ffeba1',
          1.15,
        ),
      0.45 + random() * 0.8,
    )
  }
}

function rosette({ c, random }: Brush, x: number, y: number, r: number) {
  const colors = ['#f5887b', '#cf535e', '#faab94', '#d96665']
  const fill = colors[Math.floor(random() * colors.length)]

  place(
    c,
    x,
    y,
    () => {
      c.fillStyle = fill

      const d = 'M-9 0Q-13 -6 -6 -6Q-3 -11 3 -8Q12 -8 9 -1Q11 5 3 7Q-6 10 -9 0Z'

      c.fill(new Path2D(d))
      line(c, d, '#954345', 1.2)
      line(
        c,
        'M-8 -3q6 9 13 3Q6 -5 0 -4Q-6 -3 -1 1L2 -1M0 6l5 -4',
        '#ad394a',
        1.5,
      )
      line(c, 'M-7 -5l3 -1M6 2L4 4', '#ffd3a7', 1.4)
    },
    r * 0.1,
    random() * 1.7 - 0.8,
  )
}

export const roseWalk = panorama((b) => {
  const { c, random } = b

  lawn(b)
  for (let j = 0; j < 27; j++) {
    const x = -1055 + 80 * j

    if (x > -176 && x < -30) continue

    grove(b, x, 24 - 18 * random(), 74, 30 + random() * 18)
    for (let i = 0; i < 22; i++)
      rosette(b, x + random() * 99 - 44, random() * 43 - 18, 2 + random() * 3)
  }

  for (const x of [-203, -189]) {
    line(c, `M${x} 83v-120c-1 -115 147 -122 148 0V73`, '#977551', 3.5)
  }

  for (let j = 0; j < 21; j++) {
    const angle = (Math.PI * j) / 20

    const x = -122 + 81 * Math.cos(angle),
      y = -28 - 99 * Math.sin(angle)

    grove(b, x, y, 14, 12)
    rosette(b, x, y - 8 * random(), 5 + random() * 5)
    if (j % 2 === 0) rosette(b, x + 6, y + 7, 6)
  }

  for (const x of [-197, -48]) {
    line(c, `M${x} 82q-14 -20 0 -32t0 -31t0 -33t0 -28`, '#647643', 3)
    for (let i = 0; i < 11; i++) {
      grove(b, x, -27 + i * 9, 14, 9)
      rosette(b, x + 17 * random() - 7, -29 + i * 9, 6 + random() * 4)
    }
  }

  for (const side of [-1, 1]) {
    for (let j = 0; j < 21; j++) {
      const x = side * (381 + random() * 565)
      const y = 65 + random() * 162

      grove(b, x, y, 99, 54)
      for (let k = 0; k < 21; k++)
        rosette(
          b,
          x + random() * 144 - 72,
          y + random() * 76 - 46,
          4 + random() * 11,
        )
    }

    for (let j = 0; j < 9; j++) {
      const x = side * (182 + random() * 227),
        y = 66 + j * 12

      grove(b, x, y, 70, 29)
      for (let k = 0; k < 14; k++)
        rosette(
          b,
          x + 104 * random() - 53,
          y - 28 + random() * 37,
          4 + random() * 6,
        )
    }
  }
})

export const orchard = panorama((b) => {
  const { c, random } = b

  lawn(b)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 11; j++) {
      const x = side * (402 + 68 * j)

      grove(b, x, 12 + 14 * random(), 64, 31 + random() * 37)
      grove(b, x, 154 + 37 * random(), 73, 31 + random() * 26)
    }
  }

  for (let j = 0; j < 6; j++) {
    grove(b, -403 + 76 * j, 14 + 14 * random(), 46, 12 + 19 * random())
  }

  wash(
    c,
    'M142 148Q237 115 206 1Q193 -36 122 -64L65 -94Q126 -77 165 -78L111 -147L176 -88L210 -77L222 -148L248 -170L239 -85Q284 -86 336 -155Q335 -120 296 -82L354 -94L293 -58Q253 -42 250 -3C236 87 260 131 320 145L270 139L286 151L226 139L175 154L185 141Z',
    '#cb9d60',
    '#876044',
    -125,
    146,
  )
  line(
    c,
    'M163 144Q215 122 218 70M226 119Q249 112 228 36T204 -50L165 -71M242 46Q239 111 268 138M202 -40L138 -70M241 -54L293 -80M220 30q2 -18 8 -15t-5 26Z',
    '#644933',
    1.75,
  )
  line(
    c,
    'M211 96Q229 63 214 21M242 -42L258 -57M180 137l16 -9M218 -4l-4 -28',
    '#f2c986',
    2.3,
  )
  for (const [x, y, w, h] of [
    [230, -154, 109, 44],
    [123, -117, 75, 48],
    [313, -108, 90, 70],
    [68, -68, 64, 37],
    [354, -61, 61, 42],
    [176, -78, 97, 49],
    [265, -116, 70, 47],
  ]) {
    grove(b, x, y, w, h)
    for (let i = 0; i < 4; i++) {
      const u = x + (random() - 0.5) * w * 1.5,
        v = y + random() * h * 0.99

      line(c, `M${u} ${v}l-3 -11`, '#665137', 1.45)
      place(
        c,
        u,
        v,
        () => {
          wash(
            c,
            'M0 -5C9 -10 11 6 1 9C-9 9 -11 -10 0 -5Z',
            '#ff9562',
            '#bf4330',
            -7,
            9,
            '#9c4928',
          )
          line(c, 'M-5 1l1 -3', '#ffd597', 1.3)
        },
        0.73 + random() * 0.3,
      )
    }
  }

  for (let j = 0; j < 5; j++) grove(b, 228 + j * 37, 147, 38, 12 + 9 * random())
})
