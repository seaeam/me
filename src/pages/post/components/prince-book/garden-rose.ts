import type { Ink } from './prints'
import { place, line, tooth } from './studio'
import { ease } from './timing'

export function flowerPose(open: number) {
  const spread = ease(open, 0.32, 0.78)

  return {
    joint: -112,
    bud: ease(open, 0.15, 0.33),
    span: 32 + 68 * ease(open, 0.38, 0.98),
    growth: 0.24 + 0.76 * ease(open, 0, 0.38),
    sepals: [-0.38 - 1.45 * spread, 0.41 + 1.25 * spread],
    heart: ease(open, 0.56, 0.98),
  }
}

function tint(
  c: Ink,
  d: string,
  top: number,
  base: number,
  ...shades: string[]
) {
  const shape = new Path2D(d)
  const pigment = c.createLinearGradient(-6, top, 3, base)

  shades.forEach((shade, i) =>
    pigment.addColorStop(i / (shades.length - 1), shade),
  )
  c.fillStyle = pigment
  c.fill(shape)

  const opacity = c.globalAlpha

  c.globalAlpha *= 0.45
  c.fillStyle = tooth(c)
  c.fill(shape)
  c.globalAlpha = opacity
}

function leaf(c: Ink) {
  const edge =
    'M0 0Q1 -8 9 -13L8 -11Q14 -17 21 -17L19 -15Q27 -17 32 -21' +
    'Q31 -14 26 -9L29 -10Q23 -4 17 -3L18 -2Q9 1 0 0Z'

  const vein = 'M0 0Q19 -8 31 -20'

  tint(c, edge, -18, 1, '#dfc775', '#93a35e', '#3e6a55')
  tint(
    c,
    vein + 'Q30 -15 26 -9L29 -10Q23 -4 17 -3L18 -2Q9 1 0 0Z',
    -16,
    1,
    '#b7be70',
    '#627e51',
    '#36574d',
  )
  line(c, edge, '#55582fd9', 0.78)
  line(c, vein, '#f6d885', 0.7)
  line(
    c,
    'M6 -3l4 -8M12 -6l3 -7M19 -11l2 -4M12 -6l8 -.3M19 -11l6 -.5M8 -3' + 'l5 .4',
    '#f8e6a299',
    0.49,
  )
}

function sprig(c: Ink, side: number) {
  c.scale(side, 1)
  line(c, 'M0 0Q6 -12 19 -16M11 -12l-1 -5M14 -14l5 2', '#566342', 1.3)
  place(c, 10, -15, () => leaf(c), 0.66, -0.68)
  place(c, 16, -14, () => leaf(c), 0.94, 0.12)
  place(c, 16, -13, () => leaf(c), 0.69, 0.72)
}

function stalk(c: Ink) {
  const stem = 'M0 0C26 -65 -17 -68 9 -119'

  line(c, stem, '#4f613c', 3.5)
  line(c, 'M0 0C25 -65 -18 -68 8 -119', '#a3a34d', 1.72)
  line(c, 'M1 -6Q8 -24 7 -39M4 -65Q-3 -86 1 -99', '#f8dc87', 0.61)
  for (const [x, y, side] of [
    [6, -17, -1],
    [9, -42, 1],
    [4, -68, -1],
    [1, -94, 1],
  ]) {
    place(c, x, y, () => {
      c.scale(side, 1)
      tint(
        c,
        'M1 3Q3 -2 8 -3Q3 -3 1 -6Z',
        -6,
        2,
        '#b54d36',
        '#96462e',
        '#b19449',
      )
      line(c, 'M1 3Q3 -2 8 -3', '#794b33', 0.59)
    })
  }

  place(c, 8, -28, () => sprig(c, 1), 0.9, 0.16)
  place(c, 7, -56, () => sprig(c, -1), 1, -0.06)
  place(c, 1, -80, () => leaf(c), 0.95, 0.18)
}

export function flower(c: Ink, open: number) {
  const { joint, span, bud, growth, sepals, heart } = flowerPose(open)

  c.save()
  c.scale(growth, growth)
  stalk(c)
  place(c, 6, joint, () => {
    if (bud > 0)
      place(c, 0, 0, () => petals(c, (span - 32) / 68, heart), bud, -0.1)

    for (const angle of sepals) {
      place(
        c,
        0,
        0,
        () => {
          const d = 'M-2 1Q-8 -7 -2 -17L0 -25Q1 -19 3 -16Q7 -6 2 1Z'

          tint(c, d, -21, 1, '#d9bb57', '#83944b', '#3b5d3e')
          line(c, d, '#586138', 0.65)
          line(c, 'M0 -1L-.3 -16', '#e6c47b', 0.65)
        },
        1,
        angle,
      )
    }

    tint(
      c,
      'M-6 -3L-2 -2L0 -9L2 -3L6 -5Q4 5 0 5Q-5 5 -6 -3',
      -7,
      5,
      '#b2ac58',
      '#537345',
      '#435532',
    )
  })
  c.restore()
}

export function petals(c: Ink, s: number, heart = ease(s, 0.25, 1)) {
  const rim = '#ffcc9c'

  function petal(
    d: string,
    top: number,
    bottom: number,
    light: string,
    shadow: string,
  ) {
    tint(c, d, top, bottom, light, '#dc4544', shadow)
    line(c, d, '#9e2635b8', 0.81)
  }

  c.save()
  c.scale(0.32 + 0.68 * s, 0.83 + 0.17 * s)

  // 外轮廓先张开，内瓣仍包着花心。卷边的高度随展开降低。
  const curl = 14 * (1 - s)

  petal(
    'M-12 -5C-31 -9 -45 -22 -42 -38Q-46 -52 -34 -58' +
      'C-31 -60 -28 -66 -19 -64Q-5 -70 4 -62Q14 -67 24 -58' +
      'Q37 -57 36 -46Q49 -31 26 -11Q10 0 -12 -5Z',
    -65,
    -14,
    '#ffb18e',
    '#97202d',
  )
  petal(
    'M-28 -20C-41 -39 -23 -43 -19 -51Q-17 -62 -6 -60Q3 -64 10 -59' +
      'C26 -57 40 -34 21 -15Z',
    -58,
    -32,
    '#ff9e79',
    '#97162c',
  )
  place(c, 5, -42, () => {
    c.scale(0.48 + heart * 0.52, 0.36 + heart * 0.64)
    petal(
      'M-20 1C-22 -10 -8 -19 5 -17C26 -16 31 8 8 18L-15 13Z',
      -17,
      6,
      '#ffab83',
      '#8a162d',
    )
    petal(
      'M-12 -2C-9 -14 5 -16 12 -9C19 0 6 9 -5 8Q-7 2 -1 -4Q-9 -2 -12 4Z',
      -14,
      3,
      '#ff795e',
      '#82122c',
    )
    line(
      c,
      'M-12 -2C-8 -13 5 -15 12 -9Q17 -1 8 4M-4 6Q-7 -5 5 -6Q12 -3 6 1' +
        'Q2 2 2 -2',
      '#ffac83',
      0.91,
    )
    petal(
      'M-15 -10Q-9 -1 2 4Q10 9 16 6C10 19 -9 17 -13 10Q-17 4 -15 -10Z',
      -5,
      15,
      '#ff956c',
      '#a41b34',
    )
    line(c, 'M-15 -10Q-9 -1 2 4Q10 9 16 6', rim, 0.9)
  })
  petal(
    'M-27 -21C-35 -41 -20 -59 -9 -58Q-15 -54 -13 -47' +
      'C-12 -39 -3 -35 -7 -19Z',
    -46,
    -15,
    '#ffaf90',
    '#ae2336',
  )
  line(c, 'M-28 -39Q-23 -56 -9 -58Q-14 -53 -13 -47Q-12 -40 -9 -38', rim, 0.84)
  petal(
    'M10 -31C22 -35 35 -44 28 -52C47 -40 30 -15 8 -10L-10 -14Z',
    -41,
    -14,
    '#ff8a78',
    '#9f1530',
  )
  line(c, 'M13 -32Q34 -40 28 -52', rim, 0.9)
  petal(
    'M-26 -36C-17 -29 -11 -41 4 -33Q16 -30 20 -24' +
      'C18 -10 -4 -4 -16 -9Q-29 -15 -26 -36Z',
    -34,
    -6,
    '#ff846c',
    '#991227',
  )
  line(c, 'M-25 -36C-17 -29 -11 -41 4 -33L14 -29', rim, 0.8)

  place(c, 0, 0, () => {
    c.scale(1, 1 + curl / 34)
    petal(
      'M-2 0C-21 0 -37 -8 -42 -20C-47 -22 -52 -31 -47 -38' +
        'Q-45 -44 -37 -39Q-29 -22 -18 -19C-9 -15 -6 -4 -2 0Z',
      -39,
      1,
      '#ffa082',
      '#b42035',
    )
    petal(
      'M-29 -9C-21 -5 -18 -12 -7 -12Q9 -12 16 -21C25 -28 35 -23 40 -40' +
        'Q50 -47 48 -34Q53 -25 43 -18C40 -11 31 -14 27 -8' +
        'C18 -3 14 -6 8 -1C-2 5 -23 -1 -29 -9Z',
      -34,
      1,
      '#ffb595',
      '#ab1e34',
    )
    tint(
      c,
      'M-43 -40Q-36 -40 -33 -34C-21 -25 -10 -29 -5 -13Q-10 -18 -21 -17' +
        'Q-38 -21 -43 -40',
      -36,
      -14,
      '#ffd0a2',
      '#ff9173',
      '#dc4744',
    )
    line(
      c,
      'M-43 -40Q-36 -40 -33 -34C-21 -25 -10 -29 -5 -13M-21 -17' +
        'Q-28 -18 -30 -21',
      rim,
      0.96,
    )
    tint(
      c,
      'M-7 -12Q9 -12 16 -21C25 -28 35 -23 40 -40C38 -22 24 -15 14 -16' +
        'Q5 -9 -7 -12',
      -35,
      -12,
      '#ffd0aa',
      '#ff9478',
      '#ee6a56',
    )
    line(
      c,
      'M-16 -11Q6 -11 16 -21C25 -28 35 -23 40 -40Q43 -44 46 -42',
      rim,
      0.98,
    )
    line(
      c,
      'M-43 -28l2 4M33 -14l4 -2M-32 -13l4 1M20 -8l3 -2',
      '#ffb287ad',
      0.71,
    )
  })
  c.restore()
}
