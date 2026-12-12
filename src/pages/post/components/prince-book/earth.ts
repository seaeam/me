import { lamp } from './visitors'
import { ease } from './timing'
import {
  place,
  cacheByTheme,
  line,
  oval,
  shadow,
  wash,
  type Shot,
} from './studio'
import { traveller, fingers } from './actors'
import type { Ink } from './prints'
import { flower, volcano, rock } from './home'
import { roseWalk, orchard, panorama, view } from './landscape'
import { wheat } from './wheat'

export function rotation(p: number) {
  const u = ease(p, 0, 0.83)

  return { land: -48 * u, cloud: -104 * u }
}

export function earth({ c, p, night, time }: Shot) {
  place(c, 0, 42, () => {
    const nightfall = ease(p, 0.03, 0.71)
    const r = 171
    const aura = c.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.9)

    aura.addColorStop(0, night ? '#6c7bb255' : '#5878995e')
    aura.addColorStop(1, '#5b82b800')
    c.fillStyle = aura
    c.fillRect(-2 * r, -2 * r, 4 * r, 4 * r)
    wash(
      c,
      'M-171 0C-175 -97 -92 -170 0 -171C94 -172 169 -98 171 0C173 96 93 172 0 171C-85 174 -169 102 -171 0Z',
      '#cfede4',
      '#659abb',
      -152,
      227,
    )
    c.save()
    c.beginPath()
    c.arc(0, 0, 170, 0, Math.PI * 2)
    c.clip()

    const { land, cloud } = rotation(p)

    c.save()
    c.translate(land, 0)
    wash(
      c,
      'M-128 -111Q-114 -93 -105 -109Q-86 -112 -77 -101L-64 -94L-74 -86Q-60 -71 -48 -68L-33 -53Q-50 -44 -58 -29L-66 -20L-82 -20Q-98 -7 -96 4L-84 14L-66 20Q-47 9 -35 22L-7 41Q-18 72 -32 76Q-53 92 -68 133Q-85 116 -79 87L-82 68Q-105 54 -102 32L-104 16Q-131 -2 -134 -26L-156 -49Z M-63 -124Q-38 -149 -1 -131L-31 -99L-47 -100Z',
      '#dfdc8c',
      '#93b378',
      -114,
      134,
    )
    wash(
      c,
      'M-5 -44Q-2 -65 16 -65L26 -79L37 -67Q46 -79 34 -88L47 -105L60 -95Q71 -121 107 -105Q153 -125 188 -87L218 -77L202 -60L178 -65L160 -45L140 -44Q138 -18 118 -28L121 -8L106 -12L92 9L82 -16Q68 -22 57 -14L68 0L83 3L64 27Q68 71 38 94L29 58L20 33Q-34 38 -21 -5L-4 -25L21 -23L27 -33L18 -41L8 -37Z M105 58Q113 46 129 49L140 38L151 63L136 85L122 77L99 85Z M82 50L88 37L90 51L83 60Z',
      '#d5da88',
      '#9cb380',
      -108,
      79,
    )
    line(
      c,
      'M-134 32q9 5 24 4M-134 46l21 2 M-16 120q37 4 48 -3 M-16 133q15 3 24 0M78 56l-5 17',
      '#fffbd6',
      2.3,
    )
    c.restore()
    for (const [x, y, s] of [
      [-125, -81, 0.7],
      [-79, 50, 0.6],
      [52, -113, 0.8],
      [140, 42, 0.58],
      [204, -49, 0.8],
      [32, 110, 0.53],
    ]) {
      place(
        c,
        x + cloud + 3 * Math.sin(time * 0.44),
        y,
        () => {
          c.fillStyle = '#fffde6bc'
          c.fill(
            new Path2D(
              'M-61 1Q-44 -6 -35 -5Q-27 -18 -7 -11Q4 -29 22 -13Q37 -16 43 -5L65 1Q14 7 -61 1',
            ),
          )
          line(c, 'M-39 9Q-4 12 28 9', '#fff5d6', 1.8)
        },
        s,
        -0.084,
      )
    }

    const shade = c.createLinearGradient(
      -405 + nightfall * 550,
      0,
      -241 + nightfall * 550,
      0,
    )

    shade.addColorStop(0, '#1b2b53a6')
    shade.addColorStop(1, '#1e325000')
    c.fillStyle = shade
    c.fillRect(-r, -r, 2 * r, 2 * r)
    for (const [x, y] of [
      [-89, -51],
      [-57, -37],
      [-64, 53],
      [16, -51],
      [34, -56],
      [63, -68],
      [83, -56],
      [91, -28],
      [126, -50],
      [39, 1],
      [129, 67],
    ]) {
      c.globalAlpha = ease(nightfall, (x + 165) / 427, (x + 230) / 427)
      for (let j = 0; j < 12; j++)
        oval(
          c,
          x + land + Math.sin(j * 12.2) * j,
          y + Math.cos(j * 4.5) * j,
          1,
          0.85,
          '#ffe998',
        )
    }

    c.restore()
    for (let i = 0; i < 13; i++) {
      const a = (i / 12 - 0.5) * Math.PI * 1.25
      const r = 171

      place(
        c,
        Math.sin(a) * r,
        -Math.cos(a) * r,
        () => lamp(c, ease(p, 0.049 * i, 0.049 * i + 0.129)),
        0.25,
        a,
      )
    }
  })
}

export function serpentHead(p: number) {
  return { x: -21 - 17 * p, y: -25 - 72 * p }
}

export function snake(c: Ink, p: number, time = 0) {
  const { x, y } = serpentHead(p)
  const ink = '#88512f'

  oval(c, -93, 4, 81, 8, '#95522c28')
  wash(
    c,
    'M-185 7 Q-150 15 -132 0C-116 -13 -83 -21 -45 -17C-10 -12 -16 -1 -29 1C-61 -14 -98 -10 -126 3Q-151 19 -185 7Z',
    '#f8c257',
    '#c48030',
    -16,
    10,
    ink,
  )

  const rise = 14 + 43 * p
  const right = `M${x + 3} ${y + 4}C${x - 13} ${y + 8} -67 ${y + 9} -49 ${-rise + 2}C${-39 + 12 * p} ${-11 - 10 * p} -41 6 -74 7`

  wash(
    c,
    `M-91 4C-62 -3 -48 -9 -64 ${-rise}C-91 ${y - 5} ${x - 20} ${y + 2} ${x + 1} ${y - 5}L` +
      right.slice(1) +
      'Z',
    '#ffdf75',
    '#d48a36',
    y,
    6,
    ink,
  )
  c.save()
  c.translate(-3.6, -1.4)
  line(c, right, '#fff2ac', 2.9)
  c.restore()
  if (p > 0.3)
    place(c, -56, -rise, () => {
      c.globalAlpha *= ease(p, 0.3, 0.8)
      line(
        c,
        'M-8 -7l6 1M-6 -2l6 1M-4 3l6 1M-2 8l6 1M0 13l6 1',
        '#b76832',
        1.14,
      )
    })

  // 盘在最前的一圈盖在蛇颈下端，侧面只留一条回折的外轮廓。
  wash(
    c,
    'M-139 -6C-116 -23 -87 -20 -71 -11Q-65 -7 -75 -5Q-98 -12 -122 -3C-109 2 -50 4 -28 -7Q-23 -11 -38 -16C-11 -16 -6 1 -26 7C-57 17 -122 15 -139 7Q-149 2 -139 -6Z',
    '#ffe681',
    '#e99e34',
    -16,
    13,
    ink,
  )
  line(
    c,
    'M-135 4C-111 13 -49 13 -25 3Q-21 1 -21 -2M-128 -8q10 -5 27 -6',
    '#fff3b3',
    2.1,
  )
  for (let i = 0; i < 11; i++) {
    const dx = (i - 5) * 9

    place(
      c,
      -81 + dx,
      5 - dx * dx * 0.0014,
      () => line(c, 'M-2 -1q1 4 4 0', '#b16d2e', 1.25),
      1,
      -dx * 0.004,
    )
  }

  place(
    c,
    x,
    y,
    () => {
      wash(
        c,
        'M-5 -3Q-1 -13 12 -10Q23 -8 27 -3Q29 0 23 2L6 5Q-3 6 -5 2',
        '#ffdf86',
        '#dca13c',
        -11,
        6,
        ink,
      )
      line(c, 'M4 2Q11 3 24 -1', '#fff0b2', 2.8)
      line(c, 'M6 0Q10 2 26 -2M1 -7l6 -2', ink, 1.1)
      oval(c, 10, -5, 3.1, 3.1, '#955226')
      oval(c, 10, -5, 1.7, 2.35, '#382821')
      oval(c, 11, -6, 0.73, 0.73, '#fff8d0')
      oval(c, 22, -4, 0.8, 0.6, ink)
      place(c, 26, -1, () => {
        c.scale(0.18 + 0.82 * Math.sin(time * 3.7) ** 2, 1)
        line(c, 'M0 0l8 1 5 -2M8 1l4 2', '#ba5851', 1)
      })
    },
    1,
    -0.07 - 0.12 * p,
  )
}

export function serpent(shot: Shot) {
  const { c, p } = shot
  const search = ease(p, 0.21, 0.42) * (1 - ease(p, 0.49, 0.71))
  const listen = ease(p, 0.4, 0.76)
  const ink = shot.night ? '#ffdf92' : '#b47a32'

  place(
    c,
    -104,
    -163,
    () => {
      line(c, 'M0 -11V11M-9 0H9', ink, 1.6)
      oval(c, 0, 0, 4, 4, ink)
    },
    0.63 + search * 0.37,
  )
  place(c, -53, 150, () => snake(c, ease(p, 0.04, 0.29), shot.time), 1.21)
  if (shot.scenery) return

  shadow(c, 92, 155, 94)
  traveller(shot, 92, 153, 1.05, {
    left: true,
    look: 0.54 - 0.95 * search,
    bend: 0.55 * listen,
  })
}

export function wildflower(shot: Shot) {
  const { c, p, time } = shot
  const lean = 0.04 * Math.sin(time) + 0.18 * ease(p, 0.29, 0.67)

  shadow(c, -104, 153, 151)
  place(
    c,
    -93,
    153,
    () => {
      line(c, 'M1 0Q11 -51 -10 -70Q-21 -86 -18 -112', '#707c4c', 4)
      wash(
        c,
        'M5 -29Q-29 -28 -39 -51Q-13 -53 5 -29 M-5 -60Q5 -86 29 -83Q16 -58 -5 -60Z',
        '#c4d789',
        '#7fa377',
        -76,
        -30,
      )
      for (let i = 0; i < 3; i++) {
        place(
          c,
          -18,
          -112,
          () => {
            wash(
              c,
              'M0 0C-63 -46 22 -76 20 -41Q24 -21 0 0Z',
              '#fffce2',
              '#e8b799',
              -32,
              0,
            )
          },
          0.73,
          i * 2.09 + p * 0.27,
        )
      }

      oval(c, -18, -112, 9, 8, '#d99136')
      for (let k = 0; k < 13; k++) {
        const a = 2.4 * k

        oval(
          c,
          -18 + Math.cos(a) * Math.sqrt(k) * 2,
          -112 + Math.sin(a) * Math.sqrt(k) * 1.75,
          1.05,
          1.05,
          '#ffe697',
        )
      }

      for (let i = 0; i < 24; i++) {
        const f = (time * 0.21 + i * 0.147 + p) % 1

        c.save()
        c.globalAlpha *= 0.77 * Math.sin(Math.PI * f)
        oval(
          c,
          -18 + f * 96,
          -112 - (17 + i * 3) * f + 7 * Math.sin(time + i),
          1.24,
          0.96,
          '#c87835',
        )
        c.restore()
      }
    },
    1.17,
    lean,
  )

  if (shot.scenery) return

  const past = ease(p, 0.625, 0.9)
  const rise = ease(p, 0.39, 0.56)

  traveller(shot, 125 + 66 * past, 150, 0.91, {
    walk: past,
    distance: -66 / 0.91,
    turn: ease(p, 0.49, 0.624),
    left: true,
    bend: 0.53 * (1 - rise),
    look: 0.43 - 0.31 * rise,
    reach: 0.56 * (1 - rise),
  })
}

export function ascent(p: number) {
  const climb = ease(p, 0.18, 0.32)

  return {
    climb,
    x: -67 - 94 * climb,
    y: -44 - 58 * climb,
    size: 0.71 - 0.23 * climb,
    crater: 60 * 0.71,
  }
}

export function homeWorld({ c, time, night }: Shot, crater: number) {
  const ink = night ? '#f7cd88' : '#aa723e'
  const glow = c.createRadialGradient(0, 0, 136, 0, 0, 310)

  glow.addColorStop(0, night ? '#ffbc5566' : '#f4b34c75')
  glow.addColorStop(1, '#ffdd9b00')
  c.fillStyle = glow
  c.fillRect(-315, -315, 630, 630)

  place(
    c,
    0,
    0,
    () => {
      line(c, 'M-274 0C-274 -65 274 -65 274 0', ink + 'c0', 1.24)
    },
    1,
    -0.32,
  )
  rock(c, 172)
  place(c, -129, -92, () => flower(c, 1), 0.34, -0.38)
  shadow(c, -67, -138, 39)
  for (const [x, y, h] of [
    [100, -120, 23],
    [55, -135, 32],
    [0, -138, crater],
  ]) {
    place(c, x, y, () => volcano(c, h, x !== 100, time))
  }

  line(
    c,
    'M-105 -98q21 -11 52 -13m46 8q52 0 84 9M85 -90q17 4 33 15M-62 -102l3 -9m-5 9l-7 -6M75 -108l5 -10m-6 11l-2 -8',
    '#9d7b4b',
    1.3,
  )
  place(
    c,
    0,
    0,
    () => {
      line(c, 'M-274 0C-274 65 274 65 274 0', ink, 1.35)
      line(c, 'M-268 7C-236 60 200 67 266 12', ink + '79', 0.87)
      for (const x of [-240, 202, 267]) {
        const y = 48 * Math.sqrt(1 - (x / 274) ** 2)

        place(
          c,
          x,
          y,
          () => {
            line(c, 'M-6 0H6M0 -9V9', ink, 1.45)
            oval(c, 0, 0, 2.8, 3, '#ffbf48')
          },
          1 + 0.16 * Math.sin(x + 2 * time),
        )
      }
    },
    1,
    -0.32,
  )
}

export function echo(shot: Shot) {
  const { c, p } = shot
  const { climb, y, crater } = ascent(p)

  if (climb < 1)
    place(
      c,
      -94 * climb,
      y + 138 * (1 - climb * 0.58),
      () => {
        c.globalAlpha *= 1 - ease(climb, 0, 0.84)
        homeWorld(shot, crater)
      },
      1 - 0.58 * climb,
    )
  if (climb > 0)
    place(c, 0, y + 129, () => {
      c.globalAlpha *= ease(climb, 0.17, 0.9)
      view(c, mountains(shot.night), shot.span)
    })
  if (!shot.scenery) summit(shot)
}

export const mountains = panorama(({ c, random, night }) => {
  for (let k = 0; k < 3; k++) {
    const snow = night
      ? ['#666984', '#495977', '#364261']
      : ['#d2dfeb', '#b3cadd', '#86a6bc']

    let ridge = 'M-1060 448'

    for (let i = 0; i < 94; i++) {
      const x = i * 23 - 1060

      const y =
        -25 +
        k * 70 +
        Math.sin(x / 59 + k) * 57 +
        Math.sin(x / 91) * 43 -
        random() * 42

      ridge += 'L' + x + ' ' + y
    }

    c.fillStyle = snow[k]
    c.fill(new Path2D(ridge + 'V448Z'))
  }

  place(c, 0, 0, () => {
    c.globalAlpha *= 0.76
    wash(
      c,
      'M-328 124L-76 -28L-39 -58L-12 -24L2 -18L41 24L93 -27L114 -55L165 -115L188 -94L220 -112L253 -148L272 -131L290 -88L339 -33L353 -2L401 72L525 108L607 209L1060 305V447H-1040V247Z',
      '#fbf9e6',
      '#aec6d6',
      -104,
      132,
      '#877c72',
    )
    line(
      c,
      'M114 -55l34 -20 8 12 22 -20 10 -11 9 25 51 -36 32 21 2 -16M259 -83l2 71 40 56',
      '#7c8a95',
      1.5,
    )
  })
  wash(
    c,
    'M-412 109L-337 63L-311 24L-292 7L-264 -62L-228 -76L-208 -107L-185 -122L-174 -131L-146 -128L-132 -111L-109 -98L-87 -69L-71 -30L-8 14L10 53L42 78L147 135L212 164L289 253L533 387V460H-1040V109L-591 36L-490 125Z',
    '#ffefd1',
    '#7f9eb9',
    -135,
    189,
  )
  wash(
    c,
    'M-292 7L-264 -62L-228 -76L-208 -107L-185 -122L-174 -131L-146 -128L-132 -111L-109 -98L-87 -69L-71 -30L-128 -66L-132 -47L-154 -71L-177 -42L-188 -70L-221 -46L-211 -65Z',
    '#fffff1',
    '#e5edf1',
    -123,
    -31,
    '#7f705f',
  )
  line(
    c,
    'M-183 -39L-229 51L-243 98M-153 -54L-147 -15L-122 18L-64 92 M-132 -27l26 39 M-287 33l-35 43M-244 53l-15 26',
    '#61667a',
    1.5,
  )
  line(
    c,
    'M-228 -76l-22 22 -23 51M-206 -88l22 -21m11 2l-14 27m32 -25l9 13 8 17M-248 -8l-22 42 -22 10 -34 38M-239 80l-21 34M-155 -34l-7 44 9 7 -15 23 4 39M-132 8l12 41 21 27M-63 -15l24 52 16 14M169 -65l-18 48 -38 32M226 -66l-6 30 17 48M278 -68l19 45 20 15',
    '#6569888c',
    1.25,
  )
  for (let i = 0; i < 24; i++) {
    place(c, -229 + 5 * i, 15 + Math.sin(i * 3) * 36, () =>
      line(c, 'M0 0l-15 42 -8 19', '#5163864a', 1),
    )
  }

  for (const side of [-1, 1])
    place(
      c,
      0,
      0,
      () => {
        c.scale(side, 1)
        wash(
          c,
          'M-213 482L-16 344L78 324L103 287L153 281L231 215L320 199L352 158L401 120L462 5L490 -9L545 -87L596 -12L647 36L716 138L1070 203V540H-213Z',
          night ? '#718299' : '#a0b8c7',
          night ? '#314569' : '#617d95',
          0,
          365,
          '#666e72',
        )
        c.fillStyle = night ? '#b1bfd3' : '#fff4d9'
        c.fill(
          new Path2D(
            'M435 62L462 5L490 -9L545 -87L596 -12L641 32L596 8L593 35L545 -39L489 41L499 2Z',
          ),
        )
        line(
          c,
          'M532 -19l-36 94 -29 25 -48 112M563 4l34 97 37 50M460 74l-11 23 -32 17',
          '#48547496',
        )
      },
      1,
      side > 0 ? 0 : 0.087,
    )

  for (const x of [-320, -30, 258])
    place(c, x, 91 + 16 * Math.cos(x), () => {
      line(c, 'M-77 9Q-21 1 62 3 M-28 14Q5 11 94 11M8 -5H69', '#fcf8ebbb', 3)
    })

  for (let k = 0; k < 3; k++) {
    let ridge = 'M-1080 480'

    for (let j = 0; j < 140; j++) {
      const x = j * 16 - 1080

      const y =
        226 +
        45 * k +
        38 * Math.cos(x * 0.015 + k * 6.91) -
        random() * 9 +
        Math.sin(x * 0.006 + 1) * 24

      ridge += 'L' + x + ' ' + y
    }

    c.fillStyle = (night ? '#212841' : '#637c9a') + ['91', '77', 'a9'][k]
    c.fill(new Path2D(ridge + 'V480Z'))
  }

  for (let j = 0; j < 52; j++) {
    const x = random() * 2060 - 1030
    const y = random() * 191 + 73

    place(c, x, y, () => {
      const mist = c.createRadialGradient(0, 0, 0, 0, 0, 113)

      mist.addColorStop(0, night ? '#afb7e241' : '#fffaf0aa')
      mist.addColorStop(1, '#ffffff00')
      c.scale(1.53, 0.24 + random() * 0.29)
      c.fillStyle = mist
      c.fillRect(-115, -115, 230, 230)
    })
  }
})

export function summit(shot: Shot) {
  const { p } = shot
  const { x, y, size, climb } = ascent(p)
  const call = ease(p, 0.26, 0.36) * (1 - ease(p, 0.38, 0.56))
  const listen = ease(p, 0.43, 0.72)

  traveller(shot, x, y, size, {
    reach: 0.08 + 0.97 * call,
    look: 0.5 * (1 - climb) - 0.21 * call + 0.41 * listen,
    bend: 0.18 * call,
  })
}

const thicket = [
  [-325, 127, 0.52, -0.21],
  [-258, 153, 0.63, 0.24],
  [-217, 157, 0.43, -0.15],
  [-155, 176, 0.55, -0.18],
  [-48, 156, 0.67, 0.14],
  [251, 169, 0.51, -0.21],
  [331, 143, 0.68, 0.13],
  [297, 181, 0.38, 0.28],
  [-321, 187, 0.78, 0.1],
  [-467, 277, 1.41, 0.26],
  [-575, 199, 1.15, -0.14],
  [-398, 243, 0.75, -0.17],
  [450, 252, 1.21, -0.3],
  [571, 244, 1.44, 0.18],
  [369, 235, 0.83, 0.12],
]

export function garden(shot: Shot) {
  const { c, p } = shot

  view(c, roseWalk(shot.night), shot.span)

  const reveal = ease(p, 0, 0.34)
  const kneel = ease(p, 0.49, 0.81)

  for (const [i, [x, y, scale, lean]] of thicket.entries()) {
    place(
      c,
      x,
      y,
      () => {
        if (i !== 4) c.globalAlpha *= ease(reveal, Math.abs(x) / 910, 1)

        shadow(c, 0, 0, 73)
        flower(c, 0.95)
      },
      scale,
      lean,
    )
  }

  if (shot.scenery) return

  shadow(c, 77, 156, 119)
  traveller(shot, 77, 152, 1.03, {
    left: true,
    reach: 0.68 - 0.57 * kneel,
    bend: kneel,
    look: 0.21 + 0.65 * kneel,
  })
}

const harvest = cacheByTheme((night) => {
  const layer = document.createElement('canvas')

  layer.width = 1000
  layer.height = 390

  const pen = layer.getContext('2d')!

  wheat(pen, 1000, 390, 21, night)

  const veil = pen.createLinearGradient(0, 260, 0, 390)

  veil.addColorStop(0, 'black')
  veil.addColorStop(1, 'transparent')
  pen.globalCompositeOperation = 'destination-in'
  pen.fillStyle = veil
  pen.fillRect(0, 0, 1000, 390)

  return layer
})

export function foxPose(p: number) {
  const { step, meet, turn, part } = greeting(p)
  const x = -198 + 147 * step - 85 * part

  const pose = {
    walk: part > 0 ? part : step,
    distance: (part > 0 ? -85 : 147) / 1.03,
    turn,
    look: 0.48 - 0.2 * meet,
    bend: 0.92 * meet,
    reach: 0.16 + 0.83 * meet,
  }

  const point = fingers(pose)
  const wrist = { x: x + 1.03 * point.x, y: 151 + 1.03 * point.y }
  const tilt = 0.38 - 0.29 * meet
  const head = { x: -15 - 19 * meet, y: -92 - 8 * meet }

  const nose = {
    x: 72 + head.x - 51 * Math.cos(tilt),
    y: 149 + head.y - 51 * Math.sin(tilt),
  }

  return { nose, wrist, tilt, head, x, pose }
}

function vixen(c: Ink, p: number, time: number) {
  const { head, tilt } = foxPose(p)
  const ear = ease(p, 0.03, 0.21)
  const rust = '#834331'

  place(
    c,
    32,
    -12,
    () => {
      wash(
        c,
        'M-7 6Q7 -33 40 -39C88 -47 111 -10 157 -40Q153 -24 139 -18L145 -17Q117 11 80 13Q12 15 -7 6Z',
        '#f9b255',
        '#cd552d',
        -39,
        11,
        rust,
      )
      wash(
        c,
        'M89 -33Q125 -18 157 -40L148 -27L153 -28Q144 -19 136 -16L144 -17Q124 3 97 10Q105 3 105 -4L94 -1L100 -13L92 -12L96 -22Z',
        '#fff6d3',
        '#efc58f',
        -36,
        10,
        '#a86033',
      )
      line(
        c,
        'M45 -33q16 -1 27 4M68 4l23 -5M74 -23l12 3M115 -7l14 -6',
        '#ffdaa2',
        1.5,
      )
    },
    1,
    0.033 * Math.cos(time * 1.2),
  )
  wash(
    c,
    'M-29 -61L-35 -14Q-53 -8 -44 -2L-24 -3L-12 -51Z',
    '#9b553b',
    '#583b37',
    -52,
    1,
  )
  wash(
    c,
    `M${head.x - 9} -92Q9 -94 27 -58C50 -44 66 -6 32 -2L-7 -2Q-14 -7 -18 -36L-33 -55Z`,
    '#ffb55d',
    '#ce5129',
    -90,
    3,
    rust,
  )
  wash(
    c,
    `M${head.x - 16} -85Q-49 -66 -36 -44L-40 -43L-29 -31L-22 -20Q-3 -44 -7 -57L-2 -54Q-2 -73 ${head.x + 9} -83Z`,
    '#fff7de',
    '#f4ce99',
    -79,
    -24,
    '#a46a42',
  )
  wash(
    c,
    'M-20 -44L-19 -16Q-19 -9 -27 -8Q-34 2 -20 1L-8 0L-5 -38',
    '#a75434',
    '#5d3930',
    -36,
    1,
    rust,
  )
  wash(
    c,
    'M36 -42C11 -56 -4 -34 9 -13Q-7 -12 -9 -1Q4 4 39 -1',
    '#e98c47',
    '#c95227',
    -46,
    -1,
    rust,
  )
  line(
    c,
    'M-25 -4l-2 4M-21 -3l-1 3M-2 -5l-2 3M4 -5l-2 4M-28 -65l-1 10m4 -8l3 9M18 -60l7 12',
    '#af744a',
    1.3,
  )
  place(
    c,
    head.x,
    head.y,
    () => {
      wash(
        c,
        'M-18 -17Q-32 -36 -24 -57Q-10 -51 0 -20Z',
        '#8a4234',
        '#cf5b2c',
        -50,
        -13,
        rust,
      )
      wash(
        c,
        'M-50 -3L-31 -10Q-20 -32 4 -25Q22 -24 26 -7L34 0L28 1L33 8Q22 8 17 15Q5 26 -16 18Q-39 16 -50 3Z',
        '#ffb665',
        '#df632a',
        -28,
        10,
        rust,
      )
      wash(
        c,
        'M-49 2Q-31 -4 -19 5Q-4 9 13 0L10 6L24 4L18 13L21 14Q2 33 -20 17Q-36 15 -49 2Z',
        '#fff8dd',
        '#f6d5a8',
        1,
        21,
        '#a85f37',
      )
      line(c, 'M-48 4q10 6 19 2M-26 -14q5 -4 10 -2', '#713a2c', 1.35)
      oval(c, -51, 0, 4.5, 3.7, '#372f2c')
      oval(c, -52, -1, 1, 0.75, '#fbeabd')
      oval(c, -20, -7, 2.9, 3.65, '#352327')
      oval(c, -21, -8, 1, 1, '#ffeab6')
      line(c, 'M-34 4l-12 4M-32 6l-10 6M3 11l6 -3M1 14l8 -2', '#a1684f', 0.95)
      place(
        c,
        7,
        -17,
        () => {
          wash(
            c,
            'M-10 -3Q-3 -23 19 -39Q29 -15 15 6',
            '#9d472e',
            '#ed7c31',
            -33,
            2,
            rust,
          )
          wash(
            c,
            'M-4 -4Q1 -19 16 -29Q19 -14 10 -4L10 -9L6 -4L6 -8Z',
            '#663c36',
            '#d49772',
            -23,
            -5,
            rust,
          )
        },
        1,
        0.35 * (1 - ear) + 0.035 * Math.sin(time * 1.8),
      )
    },
    1,
    tilt,
  )
}

export function greeting(p: number) {
  const step = ease(p, 0.18, 0.49)
  const meet = ease(p, 0.4, 0.56) * (1 - ease(p, 0.63, 0.709))
  const turn = ease(p, 0.705, 0.826)
  const part = ease(p, 0.826, 0.946)

  return { step, meet, turn, part }
}

export function friendship(shot: Shot) {
  const { c, night, p, time } = shot
  const layer = harvest(night)

  c.scale(-1, 1)

  view(c, orchard(night), shot.span)
  place(c, -355, 149, () => {
    c.globalAlpha *= 0.72
    c.transform(1, 0, 0.025 * Math.sin(time * 1.55), 1, 0, 0)
    c.drawImage(layer, 0, -117, 205, 117)
    c.drawImage(layer, 540, -97, 222, 97)
    for (const side of [-1, 1])
      place(c, 355, 97, () => {
        c.scale(side, 1)
        c.drawImage(layer, 314, -217, 316, 217)
        c.drawImage(layer, 535, -252, 390, 252)
      })
  })
  shadow(c, 119, 151, 158)
  place(c, 72, 149, () => vixen(c, p, time))
  if (!shot.scenery) departingChild(shot)
}

export function depart(shot: Shot) {
  shot.c.scale(-1, 1)
  departingChild(shot)
}

function departingChild(shot: Shot) {
  const { c, p } = shot
  const { x, pose } = foxPose(p)

  shadow(c, x, 153, 80)
  traveller(shot, x, 151, 1.03, pose)
}
