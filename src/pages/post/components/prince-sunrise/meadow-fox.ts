import type { YardContext } from '@/components/terrain-landscape/factory-surface'
import { paintEtching } from './etching'

// 坐姿的尾巴绕到身前，给尾尖、胸毛和两颊留出纸色。
const coat = '#e38b38'
const russet = '#ba6d42'
const umber = '#80543a'

const cub = {
  width: 128,
  rim:
    'M33 44Q24 51 26 62L28 60Q28 67 32 71L32 81' +
    'C25 85 28 90 35 89L40 88Q44 92 55 89L65 88' +
    'C90 95 116 89 115 71C114 59 98 54 82 65' +
    'Q79 55 64 49L52 43Z',
  washes: [
    {
      color: coat,
      path:
        'M44 47L62 49Q78 54 82 65C98 54 114 59 115 71' +
        'C116 89 95 94 75 89L82 86L76 84L85 80L80 77L91 74L87 70' +
        'Q75 70 65 78Q58 84 53 81L57 88L40 89L29 88L33 79L30 65' +
        'L37 70L39 67L43 72' +
        'Q51 69 54 61L56 64L58 54Z',
    },
    {
      color: russet,
      path:
        'M53 74L65 57Q59 66 61 76L54 81L45 89Z' +
        'M91 68Q103 61 109 72Q103 67 91 68',
    },
    {
      color: umber,
      path: 'M29 88L32 81L32 73L40 76L40 87L37 89ZM39 89L42 75L52 73L53 89Z',
    },
  ],
  marks:
    'M31 63L36 70L39 67L43 72Q51 68 54 61L56 64L58 57' +
    'M40 72L40 83Q35 85 40 88M53 70L52 83Q49 82 45 84' +
    'M33 86L32 88M44 87L43 89M63 59Q70 59 72 64M82 65L78 68' +
    'M105 77C98 65 77 68 66 78Q59 84 53 81Q57 88 68 89' +
    'M71 81L64 84M94 77L89 80M107 81L102 84',
  grain:
    'M34 56h.4M35 61h.6M46 65h.4M49 59h.4M55 55h.4M58 68h.6' +
    'M60 71h.6M62 62h.6M70 57h.5M69 69h.6M78 64h.4M85 67h.6' +
    'M100 63h.5M104 66h.4M99 75h.6M84 86h.6M76 82h.6M92 85h.4',
}

const head = {
  width: 128,
  rim:
    'M14 24Q11 14 16 0Q18 -3 30 13Q37 11 43 14L41 11L48 15' +
    'Q61 17 64 34L68 39L65 39L68 45L64 44Q61 51 49 52' +
    'Q38 56 25 50Q13 47 9 38L12 38L9 34L12 33Q12 27 14 24Z',
  washes: [
    {
      color: coat,
      path:
        'M12 32L14 24Q11 14 16 0L30 13L41 13L48 15Q63 19 64 34' +
        'L67 39L60 36L62 39Q55 36 48 41Q40 45 32 38L28 34L23 36' +
        'Q18 33 12 34Z',
    },
    { color: umber, path: 'M14 10L16 0Q17 -2 24 6L18 4Z' },
    { color: russet, path: 'M16 23Q15 15 17 6L26 16L23 16L20 21Z' },
    {
      color: '#ef9781',
      path: 'M12 36Q17 33 20 37Q17 41 12 36M44 41Q49 36 55 40Q51 45 44 41',
    },
  ],
  marks:
    'M15 23Q19 16 28 14M17 19L18 10M19 24L23 23M39 25L43 26' +
    'M52 46L58 43M55 49L59 47M35 16L38 15',
  grain: 'M29 19h.4M32 22h.6M49 31h.4M58 35h.4M39 46h.4M46 49h.5M24 43h.4',
}

const ear = {
  width: 128,
  rim: 'M45 20Q54 9 70 7Q72 10 67 23Q65 29 60 33',
  washes: [
    { color: coat, path: 'M45 20Q54 9 70 7Q72 10 67 23Q65 29 60 33Z' },
    { color: umber, path: 'M59 10L70 7Q71 11 69 17L67 11Z' },
    {
      color: russet,
      path: 'M50 21Q55 16 65 14Q64 22 59 27L58 23L55 25L55 22Z',
    },
  ],
  marks: 'M51 20Q56 16 65 14M63 20L61 23M57 24L59 21',
  grain: 'M58 17h.6M61 18h.5',
}

function expression(body: YardContext, dark: boolean) {
  const ink = '#493329'

  for (const [x, y, size] of [
    [20, 30, 3.4],
    [40, 34, 4],
  ]) {
    body.fillStyle = ink
    body.beginPath()
    body.ellipse(x, y, size, size + 0.8, 0.24, 0, Math.PI * 2)
    body.fill()
    body.fillStyle = '#fff9e5'
    body.beginPath()
    body.arc(x - 0.9, y - 1.6, 1.45, 0, Math.PI * 2)
    body.fill()
  }

  body.fillStyle = ink
  body.fill(new Path2D('M24 36Q27 34 31 37Q30 40 27 40Q24 39 24 36'))
  body.strokeStyle = dark ? '#543728' : '#785031'
  body.lineCap = 'round'
  body.lineWidth = 1.4
  body.stroke(new Path2D('M27 40L27 42Q30 45 34 42M27 42Q24 44 22 41'))
}

export function meadowFox(body: YardContext, ears: YardContext, dark: boolean) {
  const ink = dark ? '#ffe1a6' : '#755a36'
  const paper = dark ? '#d6b689' : '#fff9eb'

  for (const ctx of [body, ears]) ctx.translate(-24, -44.5)

  paintEtching(body, cub, 64, paper, ink, ink)
  paintEtching(body, head, 64, paper, ink, ink)
  paintEtching(ears, ear, 64, paper, ink, ink)

  body.scale(0.5, 0.5)
  expression(body, dark)

  // 几根近处的草叶掩住脚和尾根，让轮廓在坡面断开。
  body.strokeStyle = dark ? '#c2b085' : '#93855c'
  body.globalAlpha = 0.8
  body.lineWidth = 1.3
  body.stroke(
    new Path2D(
      'M14 90Q27 91 34 90M42 92L52 91M64 91L89 88' +
        'M17 91Q18 85 14 79M20 91L23 84M26 93Q25 85 21 81M26 91L29 84' +
        'M62 91L57 84M63 91Q64 84 62 79M66 90L68 85' +
        'M83 90Q83 83 78 78M86 89Q86 80 89 77M92 88L96 83',
    ),
  )
}
