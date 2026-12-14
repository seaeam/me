import type { YardContext } from '@/components/terrain-landscape/factory-surface'

function brush(c: YardContext, outline: string) {
  function color(d: string, shade: string | CanvasGradient, width = 0) {
    const path = new Path2D(d)

    c.fillStyle = shade
    c.fill(path)

    if (!width) return

    c.strokeStyle = outline
    c.lineWidth = width
    c.stroke(path)
  }

  function line(d: string, shade: string, width = 2) {
    c.strokeStyle = shade
    c.lineWidth = width
    c.stroke(new Path2D(d))
  }

  function wash(
    x: number,
    y: number,
    x2: number,
    y2: number,
    ...hues: string[]
  ) {
    const g = c.createLinearGradient(x, y, x2, y2)

    hues.forEach((hue, i) => g.addColorStop(i / (hues.length - 1), hue))

    return g
  }

  return { color, line, wash, outline }
}

type Pen = ReturnType<typeof brush>

function tail({ color, wash, line, outline }: Pen, cream: string) {
  const tip = 'Q240 100 250 69C258 93 251 116 241 129L248 124Q237 151 207 165'

  const plume =
    'M110 171C154 173 148 119 194 108' +
    tip +
    'L194 170L201 172Q158 188 110 177Z'

  color(
    plume,
    wash(172, 111, 199, 181, '#f5be72', '#d77a41', '#b35332', '#874431'),
  )
  color(
    'M149 163Q166 127 195 119Q170 133 168 145L179 137Q168 152 149 163',
    '#ffbe6580',
  )
  color(
    'M194 108' +
      tip +
      'L217 149L198 157Q207 146 210 134L191 142Q202 128 204 119L184 130Z',
    wash(228, 91, 237, 156, cream, '#ffedc6', '#e6b47e'),
  )
  line(plume, outline, 2.8)
  line(
    'M153 156Q167 124 184 120M166 151L177 142M171 165Q184 160 191 151',
    '#ffdf9a',
    2,
  )
  line('M219 123Q236 113 242 97M225 136Q231 131 236 124', '#d9955977', 1.7)
}

function torso({ color, wash, line }: Pen, cream: string) {
  const socks = wash(68, 129, 66, 180, '#cf7540', '#854331', '#463037')

  color('M54 109Q55 138 52 164Q38 166 39 176Q42 181 65 177L74 125Z', socks, 2.5)
  color(
    'M55 76Q78 62 96 81C104 101 139 107 148 138' +
      'Q162 178 127 181L79 177Q48 154 55 76Z',
    wash(114, 91, 84, 162, '#f8ba70', '#d8793d', '#ae502b'),
    2.8,
  )
  color('M94 120Q85 137 88 180Q79 186 61 183Q57 174 70 170L64 128', socks, 2.7)
  color(
    'M89 86Q87 104 96 116L89 113Q88 134 71 148L72 138L65 145' +
      'Q53 135 50 119L45 124Q40 108 51 85Z',
    wash(50, 80, 79, 144, '#e6aa67', cream, '#ffe5ab'),
    2.2,
  )
  color(
    'M143 145C138 120 110 115 102 135Q96 147 106 165' +
      'C95 165 88 174 91 181Q115 186 140 179Q154 175 143 145',
    wash(122, 123, 122, 185, '#e39550', '#c66336', '#9c462b'),
  )
  line(
    'M123 124Q103 119 100 141Q99 156 108 164Q88 167 91 181Q111 185 136 180',
    '#893e29',
    2.6,
  )
  line(
    'M105 102Q130 115 137 129M108 111L117 118' +
      'M110 133Q116 128 122 130M103 172L111 169',
    '#ffd08a',
    2.2,
  )
  line('M57 113Q58 126 65 133M75 127L78 120', '#daa36599', 1.7)
  line(
    'M45 175L48 171M67 181L69 177M75 181L77 177M98 180L100 176M106 181L108 178',
    '#e4a376',
    1.7,
  )
}

function portrait({ color, wash, line }: Pen, cream: string, soot: string) {
  color(
    'M46 56Q32 36 38 10Q62 21 72 42Z',
    wash(38, 16, 51, 49, soot, '#b2532b', '#f6a341'),
    2.7,
  )
  color('M43 22Q47 39 51 45L61 40Q54 28 43 22', '#69342e')
  color(
    'M7 58L30 57Q45 32 68 36Q92 37 98 63L109 72L101 72L109 82' +
      'Q94 82 80 92Q55 103 35 83Q12 75 7 58Z',
    wash(55, 36, 66, 89, '#f8c26d', '#e1853c', '#bf5432'),
    2.9,
  )
  color(
    'M9 62Q31 62 41 69Q62 76 86 59L80 69Q91 70 98 67L92 74L106 81' +
      'Q94 80 80 91Q56 101 35 82Q17 75 9 62',
    wash(53, 69, 59, 96, cream, '#ffeabe', '#e4b477'),
  )
  line('M10 63Q16 74 35 83Q43 91 51 93M107 81Q98 81 85 89', '#954831', 2.4)
  color('M4 56Q7 52 18 56Q19 61 11 67Q4 65 4 56', soot, 1.8)
  line('M8 57L12 57M39 53Q46 45 54 46M61 42L68 42M65 81L76 77', '#ffe5aa', 2.6)
  line('M13 66Q22 73 33 70', soot, 2.4)
  color('M39 60Q43 49 55 54L59 52Q56 64 46 64Q43 64 39 60', soot)
  color('M43 57a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0', cream)
  color('M37 72l2 -2l2 2l-2 2ZM47 75l2 -2l2 2l-2 2Z', '#a35537')
}

function listeningEar({ color, wash, line }: Pen, cream: string, soot: string) {
  color(
    'M66 50Q73 19 101 4Q111 33 91 60',
    wash(98, 6, 79, 59, soot, '#ad5930', '#f7a450', '#e18740'),
    2.8,
  )
  color(
    'M73 49Q80 28 97 17Q100 40 88 55L84 49L79 53L80 47Z',
    wash(96, 22, 80, 50, '#462931', '#a24931', '#ee9364'),
  )
  line('M74 44Q79 32 88 26M87 53L90 46M78 52L81 44', cream, 2.1)
}

// 书页放大印刷，保留毛色的渐变和高光。
export function seatedFox(c: YardContext, dark: boolean) {
  const outline = dark ? '#dea360' : '#884f31'
  const cream = dark ? '#ffe4b5' : '#fff6dc'
  const soot = '#382632'
  const pen = brush(c, outline)

  c.save()
  c.scale(0.25, 0.25)
  c.translate(-96, -178)
  c.lineCap = c.lineJoin = 'round'
  tail(pen, cream)
  torso(pen, cream)
  portrait(pen, cream, soot)
  listeningEar(pen, cream, soot)
  c.restore()
}
