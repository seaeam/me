import type { YardContext } from '@/components/terrain-landscape/factory-surface'

type Pose = {
  head: { x: number; y: number }
  tilt: number
  ear: number
  blink: number
  swing: number
}

export const muzzle = { x: -42, y: -12 }

function brush(c: YardContext, dark: boolean, grain?: CanvasPattern) {
  const outline = dark ? '#dfa569' : '#874124c9'
  const ivory = dark ? '#ffe6c4' : '#fff8e4'

  function color(d: string, shade: string | CanvasGradient, width = 0) {
    const path = new Path2D(d)

    c.fillStyle = shade
    c.fill(path)
    if (!width) return

    if (grain) {
      const alpha = c.globalAlpha

      c.globalAlpha *= 0.38
      c.fillStyle = grain
      c.fill(path)
      c.globalAlpha = alpha
    }

    c.strokeStyle = outline
    c.lineWidth = width
    c.stroke(path)
  }

  function oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    shade: string | CanvasGradient,
    angle = 0,
  ) {
    c.fillStyle = shade
    c.beginPath()
    c.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI)
    c.fill()
  }

  function line(d: string, shade: string, width = 1) {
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

  return { c, color, oval, line, wash, outline, ivory }
}

type Pen = ReturnType<typeof brush>

function tail({ color, line, wash, ivory }: Pen) {
  const plume =
    'M26 -19C54 -16 56 -42 86 -47L82 -45' +
    'C118 -54 133 -25 144 -18Q155 -10 163 -19' +
    'Q158 4 133 -1L138 1C115 0 110 -18 89 -16L94 -14' +
    'C75 -21 64 -2 41 -7Q27 -8 26 -19Z'

  color(
    plume,
    wash(96, -50, 106, -5, '#ffc372', '#f6893b', '#d04918', '#872e18'),
    0.72,
  )
  color(
    'M109 -44C123 -40 136 -23 144 -18Q155 -10 163 -19Q158 4 133 -1' +
      'L138 1C115 0 110 -18 89 -16Q113 -17 122 -8Q116 -22 101 -26' +
      'L115 -24Q103 -35 90 -34Q102 -38 113 -33Q106 -39 96 -40Z',
    wash(103, -22, 140, -21, '#ffb25100', '#ffd894', ivory),
  )
  color(
    'M53 -16Q72 -23 78 -32L73 -24Q97 -40 110 -30Q87 -33 65 -16L75 -20Z',
    '#ffd48067',
  )
  line(
    'M65 -33q9 -11 22 -13M81 -43l9 -4M97 -44q12 0 20 6M112 -34l12 7' +
      'M122 -34q13 12 21 16M127 -22l9 6M135 -13q11 6 15 5M53 -18' +
      'q8 -3 16 -11M61 -20l9 -7M72 -25q18 -11 31 -7M89 -23l9 1',
    '#ffdfaa90',
    0.69,
  )
  line(
    'M68 -31q7 -8 12 -9M84 -38q8 -4 15 -3M113 -31q12 4 19 14M69 -13' +
      'l9 -4M93 -28l7 2M98 -28l12 5M111 -20q13 9 23 12M127 -9l8 4' +
      'M46 -13l7 -1M53 -12l8 -4',
    '#ac3c163d',
    0.68,
  )
  line(
    'M71 -34Q83 -44 96 -42M74 -33Q90 -44 108 -39M89 -38l8 -1M109 -35' +
      'q17 7 24 17m-12 -6 9 8M141 -9q10 5 17 -3',
    '#fff0bc9e',
    0.72,
  )
  line(
    'M47 -11Q61 -10 75 -20M72 -16Q95 -29 107 -20M103 -22' +
      'Q114 -20 123 -12M125 -11l7 5M118 -13l6 4',
    '#9f431856',
    0.8,
  )
  line('M58 -25q7 -12 21 -18M135 -26l7 8M157 -4l4 -6', '#c5682a83', 0.58)
}

function haunch({ color, wash, line, ivory }: Pen) {
  color(
    'M30 -44C51 -47 56 -15 38 -4Q32 -1 19 -6C7 -11 1 -38 30 -44',
    wash(14, -34, 47, -10, '#ffd28a', '#ff963f', '#dd591c', '#ab4117'),
    0.85,
  )
  color(
    'M36 -44C4 -46 4 -8 33 -4Q15 -14 20 -31L18 -28Q20 -39 36 -44',
    wash(15, -38, 26, -10, ivory, '#f7bf80', '#cd8b50'),
  )
  color(
    'M35 -4C27 -3 18 -8 12 -7Q4 -7 4 -2Q4 2 15 0L35 -4',
    wash(13, -9, 12, 1, '#8b4628', '#4c291e'),
    0.9,
  )
  line(
    'M10 0q-1 -3 3 -5M16 -1q0 -2 2 -3M29 -9Q19 -19 23 -30M33 -8' +
      'q9 -6 9 -14',
    '#712f215e',
    0.94,
  )
  line(
    'M14 -23q-1 -12 9 -17M16 -19q1 6 6 9M27 -36q5 -4 11 -3M40 -35' +
      'l2 3M9 -4l2 -1M16 -5l2 -1',
    '#ffe3ac94',
    0.92,
  )
}

function torso(pen: Pen, { x, y }: Pose['head']) {
  const { color, wash, line, ivory } = pen
  const socks = wash(0, -53, 2, -2, '#f18b3d', '#ab4319', '#61301f', '#392424')

  color(
    'M-13 -40C-25 -40 -18 -18 -9 -14L-1 -12L5 -42Z',
    wash(-18, -22, 0, -30, '#f8b76d', '#cb5823', '#773223'),
    0.94,
  )
  color(
    'M-21 -66C-18 -41 -7 -29 -9 -8Q-20 -5 -16 -2Q-14 0 -5 -1L3 -50Z',
    socks,
    0.95,
  )

  // 胸前的白毛和背线共用颈根，低头时一起向前移。
  const breast = `M${x - 16} ${y - 5}C${x - 8} ${y + 13} -30 -81 -29 -65L-26 -69Q-30 -56 -16 -45`

  color(
    `M${x + 2} ${y}L${x + 13} ${y - 8}C${x + 8} ${y + 29} 27 -69 44 -40` +
      'C57 -24 43 -5 13 -5L-1 -4Q2 -30 -17 -53Q-22 -60 -19 -70Z',
    wash(32, -84, -8, -33, '#ffd476', '#f5832a', '#c64315', '#813119'),
    1,
  )
  color(
    'M3 -11Q4 -32 16 -49Q11 -26 31 -6H0',
    wash(1, -21, 16, -9, '#bc7743', '#ffd699', '#a85428'),
  )
  color(
    'M-3 -56C3 -36 -1 -10 -4 -7Q-12 -5 -10 0Q-8 3 3 1Q8 -28 13 -51' + 'L10 -64',
    socks,
  )
  line(
    'M-4 -40Q0 -19 -4 -7Q-13 -4 -10 0Q-7 3 3 1C6 -14 6 -27 10 -41' +
      'Q14 -51 10 -62',
    pen.outline,
    1,
  )
  line(
    'M-13 -2l2 -2M-6 0q-1 -3 2 -4M-2 1q-1 -3 1 -5M4 -10l-1 -9M10 -51' +
      'Q8 -46 8 -41',
    '#eba56788',
    0.79,
  )
  haunch(pen)
  color(
    breast +
      'L-18 -50Q-6 -38 -3 -29Q-8 -48 1 -58L-1 -52Q4 -59 -3 -67' +
      `L1 -65C-7 -73 ${x + 8} ${y + 20} ${x + 6} ${y + 6}Z`,
    wash(-18, -97, -4, -36, '#e4a864', ivory, '#ffebc8', '#c5844b'),
  )
  line(breast, '#93552fbd', 0.82)
  color(
    'M-24 -56Q-25 -65 -15 -76L-19 -66L-13 -72Q-18 -61 -15 -57' +
      'L-20 -60L-19 -53Z',
    '#fffbecad',
  )
  line(
    'M-21 -57l-2 -5M-18 -74q-4 5 -5 8M-12 -70l-3 6M-8 -61l-2 5' +
      'M-14 -54l2 4M-12 -57l1 4M-6 -50l-2 6M-15 -47l3 5M-10 -42l4 6',
    '#c07f474b',
    0.62,
  )
  line(
    'M-20 -66l-3 7M-17 -61l-1 7M-6 -57q-4 5 -3 12M-12 -51l1 4M-9 -65' +
      'l-3 5M-17 -70l-2 3',
    '#bd754c62',
    0.7,
  )
  line(
    'M4 -67l3 9M6 -62v7M1 -52l2 -6M18 -61q3 2 6 7M20 -56l2 3',
    '#ffd38890',
    0.81,
  )
}

function listeningEar(pen: Pen, angle: number) {
  const { c, color, wash, line, ivory } = pen

  c.save()
  c.translate(10, -13)
  c.rotate(angle)
  color(
    'M-10 -10C2 -23 22 -37 33 -48C36 -43 31 -26 30 -18Q26 2 7 8',
    wash(25, -43, 12, 3, '#512417', '#a54315', '#f98629', '#bc3d11'),
    0.97,
  )
  color(
    'M-1 -4Q10 -20 31 -42Q27 -15 18 -7L22 -10Q17 1 2 3L6 0L-5 1Z',
    wash(7, -18, 24, -8, '#ba5f29', '#ffd89f', ivory, '#e39966'),
  )
  line(
    'M7 -6l14 -18M12 -8l8 -10M4 -2l6 -7M15 -5l4 -4M23 -22l3 -8',
    '#fff4d49e',
    0.93,
  )
  line(
    'M3 -6l7 -11M0 -11l17 -17M24 -16l-5 9M22 -19l-3 5M31 -39l-2 8',
    '#9c431278',
    0.66,
  )
  c.restore()
}

function gaze({ c, oval, color, wash, line }: Pen, blink: number) {
  const lid = -21 + 14 * blink
  const eye = `M-17 -10Q-13 ${lid} -6 -10Q-12 -9 -17 -10Z`

  if (blink < 1) {
    color(eye, '#fff6da')
    c.save()
    c.clip(new Path2D(eye))
    oval(
      -14,
      -12.5,
      2.38,
      3.3,
      wash(-14, -15, -14, -9, '#351c17', '#532315', '#bd7434'),
    )
    oval(-14.6, -13.3, 0.68, 0.62, '#fff8de')
    c.restore()
  }

  line(`M-18 -9.6Q-13 ${lid} -5.4 -9.3`, '#45231d', 1.13)
  if (blink < 1) {
    line('M-17 -10Q-11 -9 -6 -10', '#a65328', 0.5)
    line(`M-14 ${lid * 0.5 - 5}l-1.6 -1.25m3.1 1.2 -1.1 -1.7`, '#532819', 0.61)
  }

  color('M-16 -20Q-12 -26 -5 -16Q-12 -22 -16 -20', '#ffe6b6')
}

function portrait(pen: Pen, pose: Pose) {
  const { c, color, wash, line, ivory } = pen

  c.save()
  c.translate(pose.head.x, pose.head.y)
  c.rotate(pose.tilt)

  color(
    'M-15 -23C-16 -36 -4 -66 -1 -70Q1 -71 5 -55C8 -42 14 -37 10 -25' +
      'L-3 -19Z',
    wash(0, -69, 0, -23, '#552417', '#aa4613', '#d84710'),
    1,
  )
  color(
    'M-13 -24Q-15 -35 -1 -64Q3 -41 -7 -26Z',
    wash(-12, -47, 0, -41, '#e17732', ivory, '#f5b678'),
  )
  line('M-11 -30l-1 -5M-8 -32l3 -8M-6 -45l3 -11M-3 -32l3 -6', '#ad4d276b', 0.75)

  const face =
    `M${muzzle.x} ${muzzle.y}` +
    'C-30 -10 -23 -12 -22 -21Q-22 -24 -17 -25Q-7 -28 3 -24' +
    'L20 -10Q22 -5 30 -2L24 -2Q27 1 30 2L20 2L24 4L14 3L17 6L11 4' +
    'L12 7L4 5' +
    'Q-5 10 -17 4C-28 -3 -40 -4 -42 -12Z'

  color(
    face,
    wash(-5, -27, -13, 3, '#ffa647', '#e8681b', '#f6882d', '#f5bd74'),
    0.9,
  )
  color(
    'M-41 -10C-28 -9 -19 -8 -6 -6Q5 -4 22 1L15 0L20 3L11 1L14 4L6 2' +
      'L9 6L2 4L4 9L-4 6L-1 11L-14 5C-25 -2 -38 -3 -41 -10',
    wash(-11, -8, -14, 10, ivory, '#fbe6c5', '#d79151'),
  )
  c.save()
  c.globalAlpha *= 1 - pose.blink
  color('M-24 -16Q-21 -17 -22 -20Q-25 -19 -24 -16', '#5e311f')
  c.restore()
  listeningEar(pen, pose.ear)
  gaze(pen, pose.blink)
  line(
    'M-34 -8Q-22 -7 -12 -2M-34 -7Q-23 -5 -15 0M-35 -6Q-25 -3 -21 0',
    '#723e2aab',
    0.47,
  )
  line(
    'M-22 -23l2 -1M-4 -6Q5 -5 14 -2M9 -1l8 2M-10 0l4 2M20 -3l6 2',
    '#fff0bd98',
    0.62,
  )
  c.translate(muzzle.x, muzzle.y)
  color('M-1 0Q-1 -2 4 0Q5 1 1 3Q-1 2 -1 0', '#42241a')
  line('M0 -.4l1.6 .3', '#ffebce', 0.53)
  c.restore()
}

export function paintFox(
  c: YardContext,
  pose: Pose,
  dark: boolean,
  grain?: CanvasPattern,
) {
  const pen = brush(c, dark, grain)

  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.save()
  c.translate(28, -18)
  c.rotate(pose.swing)
  c.translate(-28, 18)
  tail(pen)
  c.restore()
  torso(pen, pose.head)
  portrait(pen, pose)
  c.restore()
}

export function seatedFox(c: YardContext, dark: boolean) {
  c.save()
  c.scale(0.286, 0.286)
  c.translate(-20, 0)
  paintFox(
    c,
    { head: { x: -11, y: -104 }, tilt: 0, ear: 0, blink: 0, swing: 0 },
    dark,
  )
  c.restore()
}
