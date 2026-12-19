import { ease } from './timing'
import { line, oval, place, pencil, wash, tooth, type Shot } from './studio'

export function sketch(p: number) {
  return {
    entry: ease(p, 0, 0.105),
    line: ease(p, 0.105, 0.29),
    exit: ease(p, 0.29, 0.392),
    inside: ease(p, 0.48, 0.66),
  }
}

const boa =
  'M-320 71Q-316 65 -265 56C-195 44 -187 -44 -132 -60Q-96 -76 -72 -67' +
  'C13 -173 147 -131 179 -28Q201 45 236 51C253 54 280 51 298 52' +
  'Q318 53 320 68C320 75 312 75 293 75Q-92 80 -298 74Q-323 74 -320 71Z'

function elephant(c: Shot['c']) {
  const outline = '#514945'

  function nails(x: number, y: number) {
    place(c, x, y, () =>
      line(c, 'M0 0q2 -7 7 0q3 -8 8 0q3 -6 7 0', outline, 1.16),
    )
  }

  line(c, 'M112 -65C159 -39 141 0 166 22', outline, 2.7)
  wash(c, 'M163 18Q173 18 174 34Q164 30 163 18Z', '#71665e', '#474351', 18, 34)
  wash(
    c,
    'M-81 -7L-84 50Q-91 63 -80 63L-54 63Q-47 62 -51 51L-42 -11M53 -4C60 15 54 40 48 51Q42 62 53 62L80 62Q89 60 86 49L96 -5',
    '#a6a9a4',
    '#777e90',
    3,
    69,
    outline,
  )
  nails(-82, 62)
  nails(51, 61)
  // 鼻尖向上回钩。背弧、肩胛和近侧两腿共用一条连续的外轮廓。
  wash(
    c,
    'M-101 -45C-74 -43 -67 -54 -49 -71C-8 -112 62 -114 107 -76C141 -49 140 -20 130 7Q126 30 138 51Q148 65 132 66L108 66Q99 66 99 57C101 32 82 31 81 10C57 26 11 27 -9 17Q-14 34 -9 54Q-6 68 -17 68L-41 68Q-54 68 -46 53Q-40 38 -45 18C-69 18 -73 30 -103 15Q-119 9 -126 13C-144 18 -128 65 -174 65C-194 66 -204 49 -201 36Q-198 29 -188 33C-186 43 -179 49 -171 45C-158 39 -172 1 -152 -20C-145 -40 -119 -53 -101 -45Z',
    '#d9dedb',
    '#8997a8',
    -98,
    65,
    outline,
  )
  nails(-44, 66)
  nails(103, 64)
  line(
    c,
    'M-9 17Q-6 5 -11 -4M81 10Q76 -9 91 -27M-43 38q7 2 13 0M102 43q7 1 12 -2M-158 5l9 3M-159 14l8 2M-160 23l7 1M-161 31l6 2M-195 36l5 -1',
    outline,
    1.28,
  )
  wash(
    c,
    'M-89 -34C-75 -69 -28 -77 -12 -55Q-3 -40 -20 -24Q-28 -15 -31 0Q-42 23 -62 15Q-83 9 -89 -34Z',
    '#d5d9d9',
    '#a79599',
    -58,
    25,
    outline,
  )
  line(
    c,
    'M-80 -31C-73 -49 -49 -59 -32 -53M-79 -22Q-72 -6 -60 -1M-139 -23q9 -7 17 -1M-128 6q9 8 18 0',
    outline,
    1.45,
  )
  oval(c, -130, -13, 3.2, 3.65, '#392f2d')
  oval(c, -131, -14, 1, 1, '#fff8e4')
  wash(
    c,
    'M-124 3Q-129 23 -151 34Q-123 33 -113 7Q-116 2 -124 3Z',
    '#fffde6',
    '#edd8b2',
    0,
    37,
    outline,
  )
  line(
    c,
    'M-38 -72C-13 -94 36 -101 61 -88M-148 -17Q-144 -28 -130 -34',
    '#fcf2da9c',
    2.1,
  )
}

export function childhood({ c, p, night, visibleBottom = 450 }: Shot) {
  const pose = sketch(p)
  const ink = night ? '#f8d598' : '#624e3e'

  place(
    c,
    0,
    -18,
    () => {
      c.save()
      c.globalAlpha *= ease(p, 0.295, 0.34)
      wash(c, boa, '#e9bc78', '#b87e52', -103, 80, ink)
      oval(c, 303, 61, 3.45, 2.35, '#44291e')
      line(c, 'M320 68Q320 73 313 74', '#563722b3', 1.65)
      c.restore()

      if (pose.entry > 0 && pose.exit < 1) {
        pencil(c, boa, pose.line, ink, 277, 0.14, {
          x: pose.exit ? 152 : 46,
          y: visibleBottom + 282,
          lift: 1 - pose.entry + pose.exit,
        })
      }

      c.save()
      c.beginPath()

      const cut = -219 + 449 * pose.inside
      const edge = 'M' + cut + ' -143 q-37 93 5 228'

      c.clip(new Path2D(boa))
      c.clip(new Path2D(edge + 'H-240V-143Z'))
      elephant(c)

      c.restore()
      if (pose.inside > 0 && pose.inside < 1) {
        c.save()
        c.clip(new Path2D(boa))

        const shade = c.createLinearGradient(cut - 43, 0, cut + 4, 0)

        shade.addColorStop(0, '#46232100')
        shade.addColorStop(0.43, '#54241766')
        shade.addColorStop(0.64, '#ffefc9')
        shade.addColorStop(1, '#dc905100')
        c.fillStyle = shade
        c.fillRect(cut - 43, -144, 47, 232)
        line(c, edge, '#7e60438c', 0.89)
        c.restore()
      }
    },
    0.93 + 0.088 * pose.inside,
  )
}

export function drawingBoard(
  shot: Shot,
  w: number,
  h: number,
  coverage: number,
) {
  const { c, p, night } = shot
  const zoom = Math.min(w / 862, h / 637)
  const press = ease(p, 0.64, 0.8)
  const leave = ease(p, 0.81, 1)
  const turn = 1 - coverage

  place(
    c,
    w / 2,
    h * (0.5 + 0.12 * press + 0.31 * turn),
    () => {
      const wide = w / zoom,
        high = h / zoom

      const y = -high * 0.67 + turn * high * 1.19

      c.beginPath()
      c.moveTo(-wide, y + 127)
      c.quadraticCurveTo(70, y - 143, wide, y)
      c.lineTo(wide, high)
      c.lineTo(-wide, high)
      c.closePath()

      const paper = c.createLinearGradient(
        -wide * 0.5,
        -high * 0.4,
        wide * 0.47,
        high * 0.5,
      )

      paper.addColorStop(0, night ? '#25304a' : '#d6e0ea')
      paper.addColorStop(0.56, night ? '#393953' : '#fff9e9')
      paper.addColorStop(1, night ? '#1a2037' : '#f3e4cf')
      c.fillStyle = paper
      c.fill()
      c.clip()
      c.save()
      c.globalAlpha = 0.19
      c.fillStyle = tooth(c)
      c.fillRect(-wide, y - 140, wide * 2, high * 2)
      c.restore()

      c.lineJoin = c.lineCap = 'round'
      if (p < 0) return

      place(
        c,
        -wide * 0.68 * leave,
        0,
        () => childhood({ ...shot, visibleBottom: high * 0.62 }),
        0.9 + 0.21 * ease(p, 0.41, 0.65),
        -0.06 + press * 0.17,
      )
    },
    zoom,
    -0.065 + 0.074 * press,
  )
}
