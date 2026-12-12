import { composite, line, oval, place, wash, shadow, type Shot } from './studio'
import { ease } from './timing'
import { face, trousers } from './visitors'
import { portrait, traveller } from './actors'
import { star } from './prints'
import { flower } from './home'
import { pilotHead } from './encounter'
import { snake } from './earth'
import { randomSource } from '@/components/terrain-landscape/scene'

export function trains(p: number) {
  return {
    far: 905 - 1900 * ease(p, -0.021, 0.786),
    near: -1034 + 2175 * ease(p, 0.124, 0.964),
  }
}

function train(c: Shot['c'], time: number) {
  wash(
    c,
    'M-251 -26Q-241 -63 -212 -63L-204 -90L-213 -114L-174 -116L-182 -92L-177 -63L-122 -64L-123 -129L-44 -132L-46 -19L-255 -18Z',
    '#97b2ac',
    '#4e6777',
    -121,
    -21,
  )
  wash(
    c,
    'M-26 -118L267 -115L265 -20L-25 -19Z',
    '#f0b57d',
    '#c96549',
    -117,
    -14,
  )
  line(
    c,
    'M-265 -19L271 -20 M-132 -128L-37 -130 M-28 -117L271 -117',
    '#624d44',
    8,
  )
  for (let i = 0; i < 7; i++) {
    const x = i === 0 ? -84 : -28 + i * 45

    place(c, x, -92, () => {
      wash(c, 'M-16 0L16 -1L16 38L-16 37Z', '#fff6bc', '#a0c5cb', -2, 36)
      if (i === 2) {
        oval(c, 2, 24, 10, 12, '#ffc989')
        line(c, 'M-7 20Q1 7 10 22', '#7b4a2e', 6)
        oval(c, -2, 23, 1.5, 2, '#624d44')
      }
    })
  }

  for (const x of [-204, -144, -79, 17, 70, 189, 238]) {
    oval(c, x, -21, 21, 21, '#574643')
    oval(c, x, -21, 14, 14, '#d39865')
    oval(c, x, -21, 7, 7, '#584848')
  }

  place(c, 7 * Math.cos(time * 5), 7 * Math.sin(time * 5), () =>
    line(c, 'M-204 -19L-79 -22', '#fae0a7', 4),
  )
  line(
    c,
    'M-223 -43H-127M-211 -109H-175M-201 -89L-187 -89M-124 -123H-50M-22 -106H261M-17 -44H246',
    '#f8de99',
    2.4,
  )
  oval(c, -242, -52, 8, 8, '#805b42')
  oval(c, -244, -52, 6, 6, '#ffe696')
  for (let i = 0; i < 12; i++) {
    const f = (time * 0.47 + i / 12) % 1

    c.save()
    c.globalAlpha *= (1 - f) * 0.59
    oval(
      c,
      -193 + f * f * 229,
      -126 - f * 93 + 3 * Math.sin(i + time),
      9 + f * 36,
      9 + f * 18,
      '#fff4df',
    )
    c.restore()
  }
}

export function railway(shot: Shot) {
  tracks(shot)
  switchman(shot)
}

export function station({ c, night, time }: Shot) {
  place(c, 0, 0, () => {
    const rail = night ? '#aa9c90' : '#83664f'
    const roof = night ? '#415169' : '#769496'
    const floor = c.createLinearGradient(0, 100, 0, 211)

    floor.addColorStop(0, night ? '#645653' : '#dfbf92')
    floor.addColorStop(1, night ? '#75605500' : '#dfbd8600')
    c.fillStyle = floor
    c.fill(new Path2D('M-419 122L-305 86L294 92L416 123L343 209H-374Z'))
    wash(
      c,
      'M-374 84L-369 -43L-280 -98L-175 -35V82Z',
      '#ffe6bd',
      '#c89467',
      -53,
      85,
      rail,
    )
    wash(
      c,
      'M-396 -34L-288 -120L-161 -42L-174 -34L-286 -96L-386 -26Z',
      '#9bb9ae',
      roof,
      -93,
      -42,
      rail,
    )
    wash(
      c,
      'M-331 81V-2Q-330 -52 -286 -54Q-245 -53 -246 -1V82Z',
      '#dbede3',
      '#718790',
      -43,
      85,
      rail,
    )
    line(c, 'M-289 -52V80M-331 -5H-247M-327 20H-246M-362 72H-182', rail, 3)
    for (const x of [205, 324]) {
      line(c, `M${x} 98V-110m-22 0l22 32 22 -32`, rail, 5)
      line(c, `M${x - 4} -71V93`, '#ffe7b9', 1.8)
    }

    wash(
      c,
      'M163 -105L177 -123L374 -126L397 -107Z',
      '#c6d7c0',
      roof,
      -126,
      -107,
      rail,
    )
    line(c, 'M176 -104H380M276 -105V-84', rail, 3)
    place(c, 276, -63, () => {
      oval(c, 0, 0, 23, 23, rail)
      oval(c, 0, 0, 20, 20, '#fff2d1')
      for (let j = 0; j < 12; j++)
        place(
          c,
          0,
          0,
          () => line(c, 'M0 -15V-18', rail, 1.5),
          1,
          (j * Math.PI) / 6,
        )

      line(c, 'M0 -12V0L8 4', '#644f44', 2.3)
      place(
        c,
        0,
        0,
        () => line(c, 'M0 -17V4', '#c64a2e', 1),
        1,
        (time * Math.PI) / 30,
      )
      oval(c, 0, 0, 2.2, 2.2, '#b35a38')
    })
    line(
      c,
      'M-403 118H409M-376 123H381M-324 156L-347 177M-70 141L-73 157M239 131l17 22M-285 163H-197M211 174H302',
      rail,
      1.2,
    )
  })
}

export function tracks(shot: Shot) {
  station(shot)
  trainLines(shot)
}

export function trainLines({ c, p, night, time }: Shot) {
  const { far, near } = trains(p)
  const rail = night ? '#c7b8a4' : '#655346'

  const bank = c.createLinearGradient(0, 6, 0, 112)

  bank.addColorStop(0, night ? '#504b52' : '#c0b291')
  bank.addColorStop(0.52, night ? '#444450' : '#ddd5b1')
  bank.addColorStop(1, night ? '#686058' : '#efe5c6')
  c.fillStyle = bank
  c.fillRect(-800, 8, 1600, 103)
  for (let i = 0; i < 42; i++) {
    place(c, -603 + i * 29, 28 + 42 * Math.sin(i * 3.3) ** 2, () => {
      line(c, 'M-16 2l8 -3m-2 5l12 -3M6 6h9', '#7e796057', 1.25)
    })
  }

  line(c, 'M-800 76Q-432 82 10 77T800 81', '#95856470', 1.8)
  for (const y of [5, 103]) {
    c.fillStyle = night ? '#756d71' : '#c5b49c88'
    c.fillRect(-800, y - 2, 1600, 13)
    place(c, 0, y, () => {
      line(c, 'M-800 1H800 M-800 6H800', rail, 1.4)
      for (let j = -24; j <= 24; j++)
        place(c, j * 30, 1, () => line(c, 'M-4 7L5 -1', rail, 2.4))
    })
  }

  place(c, far, 5, () => train(c, time), 0.64)
  place(
    c,
    near,
    103,
    () => {
      c.scale(-1, 1)
      train(c, time)
    },
    0.87,
  )
}

export function switchman({ c, p }: Shot) {
  shadow(c, -161, 174, 99)

  const pull = ease(p, 0.36, 0.56)

  place(c, -162, 173, () => {
    c.scale(-1, 1)
    trousers(c)
    wash(
      c,
      'M-25 -137Q5 -157 25 -125L41 -52Q0 -40 -43 -53Z',
      '#89a8b8',
      '#465a78',
      -127,
      -61,
    )
    place(
      c,
      0,
      -131,
      () => {
        face(c)
        wash(
          c,
          'M-36 -49L-39 -73L34 -72L30 -47L-46 -41Z',
          '#77748e',
          '#354959',
          -73,
          -42,
        )
        line(c, 'M-34 -54H31', '#fdbc5c', 4)
      },
      0.87,
      -0.14 * pull,
    )
    place(
      c,
      -104,
      0,
      () => {
        line(c, 'M0 0V-78', '#643f39', 6)
        oval(c, 0, -78, 12, 12, '#b84634')
        line(c, 'M-8 -78H7', '#ffebba', 3)
      },
      1,
      0.35 + 0.44 * pull,
    )

    const x = -104 + 78 * Math.sin(0.35 + 0.44 * pull),
      y = -78 * Math.cos(0.35 + 0.44 * pull)

    wash(
      c,
      `M-14 -129Q-36 -130 -42 -95L${x - 5} ${y - 8} L${x + 6} ${y + 8}Q-9 -72 -6 -102Q-2 -114 -14 -129Z`,
      '#829bb3',
      '#435476',
      -130,
      -67,
    )
    oval(c, x, y, 9, 10, '#f5c082')
  })
}

export function minutes(shot: Shot) {
  station(shot)
  vendor(shot)
}

export function vendor(shot: Shot) {
  const { c, p } = shot
  const sell = ease(p, 0.09, 0.32)

  place(c, 269, 127, () => {
    line(c, 'M-42 0L-46 -61M36 -1L39 -61M-53 -29H52', '#5c5751', 5)
    for (const y of [-56, -44, -30])
      wash(c, `M-54 ${y}l108 -2 -1 9 -107 2Z`, '#deb279', '#9f6545', y, y + 12)
  })
  place(
    c,
    252,
    141,
    () => {
      shadow(c, 4, 1, 65)
      line(c, 'M-12 -27Q-15 -46 12 -42L15 -29', '#754433', 4)
      wash(
        c,
        'M-43 -31Q-43 -37 -35 -36H33Q39 -36 39 -28V-3Q38 1 31 1H-39Z',
        '#e4ac66',
        '#a45939',
        -34,
        4,
      )
      line(c, 'M-26 -35V0M24 -35V0', '#78462c', 5)
      line(c, 'M-43 -21H39M-29 -20h6M21 -20h6', '#ffe1a1', 1.5)
    },
    1,
    -0.06,
  )
  line(c, 'M-248 127h-42M-230 133l-5 8', '#95614a', 1.5)
  shadow(c, -127, 155, 89)
  place(
    c,
    -127,
    154,
    () => {
      c.scale(-1, 1)
      trousers(c)
      wash(
        c,
        'M-52 -59Q-56 -162 7 -148 Q48 -148 39 -53Q-11 -38 -52 -59Z',
        '#edb85d',
        '#ad683c',
        -147,
        -56,
      )
      line(
        c,
        'M-9 -142L-19 -96L-10 -61M-25 -58L-27 -84L-45 -86',
        '#854535',
        2.4,
      )
      place(c, -3, -132, () => face(c, true), 1, 0.08 - 0.31 * sell)
      place(
        c,
        -25,
        -123,
        () => {
          wash(
            c,
            'M-84 -6L-83 17Q-43 39 -5 12Q22 -9 1 -16Q-43 -3 -84 -6Z',
            '#f7ca73',
            '#bf7a49',
            -13,
            26,
          )
          wash(
            c,
            'M-82 -5L-97 -5Q-110 -12 -111 -9Q-113 -6 -107 -2L-121 -4Q-130 -4 -124 2L-115 8Q-103 13 -82 13Z',
            '#fff0c7',
            '#f6b679',
            -7,
            14,
          )
          line(c, 'M-121 2l12 3m-7 1l7 2M-95 3l-3 4', '#95694c', 1.1)
          oval(c, -105, -10, 6, 6, '#a54a3d')
          oval(c, -104, -12, 4, 4, '#fc976a')
        },
        1,
        -0.37 + 0.44 * sell,
      )
    },
    1.26,
  )
  if (!shot.scenery) shopper(shot)
}

export function shopper(shot: Shot) {
  const { c, p } = shot
  const sell = ease(p, 0.09, 0.32)
  const consider = ease(p, 0.35, 0.72)

  shadow(c, 136, 154, 79)
  traveller(shot, 136, 151, 1, {
    left: true,
    look: 0.27 + 0.19 * sell - 0.63 * consider,
    bend: 0.29 * sell * (1 - consider),
    reach: 0.18 + 0.49 * sell * (1 - consider),
  })
}

export function duneStep(p: number) {
  const phase = Math.max(0, Math.min(3, (p - 0.21) / 0.205))

  const u = phase % 1,
    arc = Math.sin(u * Math.PI)

  const planted = { x: 47 - 94 * u, lift: 0 }
  const moving = { x: -47 + 94 * ease(u), lift: 17 * arc * arc }
  const right = Math.floor(phase) % 2 === 0

  return {
    hip: -142 + 94 * phase,
    rise: 5 * arc * arc,
    left: right ? moving : planted,
    right: right ? planted : moving,
  }
}

function sleepingChild(c: Shot['c'], rise: number) {
  // 两膝由飞行员的手托住，只有悬空的鞋尖随步子轻轻摆动。
  for (const far of [true, false]) {
    place(
      c,
      far ? 77 : 62,
      far ? -57 : -50,
      () => {
        wash(
          c,
          'M-14 -9Q3 -24 24 -21Q37 -20 37 -9L37 21L22 21L18 -2Q-7 8 -16 3Z',
          far ? '#85b49a' : '#a5c99c',
          far ? '#4d887d' : '#69a594',
          -18,
          22,
        )
        line(c, 'M20 -6l8 -5m-5 9l6 -4M24 14l7 3', '#417873', 1.1)
        place(
          c,
          29,
          17,
          () => {
            wash(
              c,
              'M-8 -3Q0 0 9 -4Q9 6 16 7Q25 8 21 13Q18 17 -8 14Z',
              '#cb8d54',
              '#845539',
              -3,
              14,
            )
            line(c, 'M-6 1Q2 3 8 0M-6 11Q7 14 20 11', '#f8cc83', 1.3)
          },
          1,
          -0.13 + 0.022 * rise,
        )
      },
      1,
      far ? -0.17 : 0.06,
    )
  }

  wash(
    c,
    'M-10 -73Q-7 -97 15 -91L44 -75L66 -69L58 -34Q32 -39 17 -46L-5 -50Z',
    '#c7d391',
    '#799663',
    -84,
    -39,
  )
  line(c, 'M48 -72L36 -43', '#a44e36', 7)
  line(c, 'M49 -72L39 -47M54 -40l7 -24', '#f6c188', 1.3)
  oval(c, 33, -76, 2, 2, '#ffd46c')
  place(c, 4, -82, () => portrait(c, 0, 0, true), 0.735, -0.86)
  wash(
    c,
    'M-17 -75Q3 -71 12 -91L23 -84Q10 -63 -11 -64Z',
    '#ffe588',
    '#eca634',
    -91,
    -66,
  )
  wash(
    c,
    'M-12 -68Q-25 -52 -14 -29L-7 -37L0 -31Q-5 -53 1 -67Z',
    '#ffe588',
    '#eba538',
    -69,
    -33,
  )
  wash(
    c,
    'M22 -65Q31 -78 39 -69L35 -63L32 -59Z',
    '#ffe6b7',
    '#ffc18d',
    -72,
    -59,
  )
  wash(
    c,
    'M14 -76Q7 -68 16 -64L28 -70L36 -59Q16 -41 2 -58Q-3 -69 7 -75Z',
    '#cad798',
    '#82a472',
    -76,
    -49,
  )
  line(c, 'M24 -67l7 10M15 -62l-5 -2', '#536745', 1.2)
}

function nightWalk(c: Shot['c'], p: number) {
  const { hip, rise, left, right } = duneStep(p)

  shadow(c, hip, 168, 119)
  place(c, hip, 56 - rise, () => {
    for (const [i, foot] of [left, right].entries()) {
      const { x, lift } = foot
      const y = 93 + rise - lift

      const angle =
        Math.atan2(x, y) + Math.acos(Math.min(1, Math.hypot(x, y) / 110))

      const a = 55 * Math.sin(angle),
        b = 55 * Math.cos(angle)

      wash(
        c,
        `M-17 -2L${a - 17} ${b + 3}L${x - 10} ${y - 10}L${x + 10} ${y - 10}L${a + 17} ${b + 5}L${a + 13} ${b - 8}L18 -5Z`,
        '#dcca9f',
        i ? '#ab9370' : '#84745d',
        0,
        99,
      )
      place(c, x, y, () => {
        wash(
          c,
          'M-16 -23Q0 -19 16 -23Q10 5 30 8Q42 18 22 19L-13 19Z',
          '#b47e58',
          '#724938',
          -22,
          19,
        )
        line(c, 'M-10 -21L10 -17 M-8 14L29 14', '#ffc278', 2)
      })
    }

    wash(
      c,
      'M-51 4L-41 -45Q-61 -111 -14 -120Q42 -138 41 -85L53 3Q17 24 -51 4Z',
      '#d19a59',
      '#9a583c',
      -117,
      13,
    )
    line(c, 'M-48 -11Q-10 1 47 -8', '#ffcc8c', 5)
    place(c, -2, -113, () => pilotHead(c), 1.23, 0.35 - rise * 0.012)
    // 后臂从背后兜住两膝，前臂环住肩背。孩子的头随肩膀起伏。
    wash(
      c,
      'M23 -99Q51 -113 61 -86L87 -53L85 -27Q62 -9 44 -34L27 -62',
      '#cb8953',
      '#955536',
      -99,
      -23,
    )
    place(c, 0, -3, () => sleepingChild(c, rise), 1, -0.046)
    wash(
      c,
      'M68 -39Q76 -36 81 -45Q86 -50 87 -44L91 -49Q96 -50 95 -43Q99 -43 96 -38Q99 -37 94 -32Q88 -21 73 -24L65 -29Z',
      '#ffdeac',
      '#efa876',
      -55,
      -24,
    )
    line(c, 'M89 -36l6 -7M91 -33l5 -5', '#ac6c49', 1)
    line(c, 'M62 -41L68 -22', '#ffd394', 5)
    wash(
      c,
      'M-44 -102Q-68 -92 -48 -50Q-32 -19 -9 -18Q10 -14 41 -25L36 -51Q7 -45 -11 -58Q-22 -70 -26 -93Q-30 -105 -44 -102Z',
      '#d29354',
      '#ab6441',
      -83,
      -21,
    )
    wash(
      c,
      'M35 -50L42 -53Q46 -65 50 -60L50 -54L60 -57Q68 -58 66 -53Q73 -52 69 -47Q75 -46 68 -41Q71 -38 63 -35L54 -31L40 -29Z',
      '#ffdba1',
      '#edaa77',
      -62,
      -34,
    )
    line(c, 'M32 -51L38 -24', '#ffe5b4', 6)
    line(
      c,
      'M54 -49l12 -4M56 -44l13 -4M55 -39l13 -3M44 -46l4 11',
      '#aa714e',
      1.35,
    )
  })
}

export function starrySky({ c, time }: Shot, dusk: number) {
  if (dusk > 0) {
    c.save()

    const evening = c.createLinearGradient(0, -433, 0, 291)

    evening.addColorStop(0, '#131a3d')
    evening.addColorStop(0.6, '#49446a')
    evening.addColorStop(1, '#b28878')
    c.globalAlpha *= 0.87 * dusk
    c.fillStyle = evening
    c.fillRect(-2200, -1800, 4400, 3600)
    c.fillStyle = '#ffdfa4'

    const random = randomSource(5933)

    for (let i = 0; i < 112; i++)
      star(
        c,
        random() * 1800 - 892,
        131 - random() * 664,
        0.69 + 2 * random() ** 5,
      )

    c.restore()
  }

  c.fillStyle = '#d69e40'
  star(c, 165, -198, 10 + 2 * Math.sin(time))
}

export function nightPortage({ c, p }: Shot) {
  const { hip } = duneStep(p)

  for (let i = 0; i < 5; i++) {
    const x = -189 + 94 * i

    if (x < hip - 36) oval(c, x + 8, 170 + (i % 2) * 4, 17, 3, '#835c4066')
  }

  nightWalk(c, p)
}

export function desertNight(shot: Shot) {
  const { p } = shot

  starrySky(shot, (0.19 + 0.81 * ease(p, 0, 0.263)) * (1 - ease(p, 0.6, 0.87)))
}

export function carry(shot: Shot) {
  desertNight(shot)
  nightPortage(shot)
}

export function pail(p: number) {
  const rise = ease(p, 0.049, 0.409)
  const bring = ease(p, 0.46, 0.575) * (1 - ease(p, 0.69, 0.826))
  const pour = ease(bring, 0.69, 1)

  const x = -115 + bring * 206,
    y = 59 - 141 * rise + pour * 67

  return { rise, bring, x, y, knot: { x, y: y + 0.5 } }
}

export function well(shot: Shot) {
  const { p, c, time } = shot
  const { rise, bring, x, y, knot } = pail(p)
  const wood = '#805738'

  shadow(c, -111, 153, 163)
  wash(
    c,
    'M-217 27L-213 -121L-193 -120L-197 35 M-31 36 L-34 -120L-20 -120 L-14 32',
    '#d7b479',
    '#955733',
    -111,
    20,
  )
  wash(
    c,
    'M-235 -106L-235 -124Q-114 -121 2 -126L3 -107Z',
    '#f4c377',
    '#ac6739',
    -124,
    -106,
  )
  wash(
    c,
    'M-223 21 Q-193 -7 -126 -3Q-61 -5 -11 11L-21 136Q-94 172 -215 136Z',
    '#f6e6b6',
    '#bf9265',
    12,
    153,
  )
  oval(c, -116, 23, 104, 22, '#53463e')
  oval(c, -114, -88, 20, 20, '#664634')
  oval(c, -114, -88, 16, 16, '#a76536')
  place(
    c,
    -114,
    -88,
    () => {
      line(c, 'M-14 0H14M0 -14V14', '#d6ac64', 2)
      oval(c, 0, 0, 4, 4, wood)
    },
    1,
    rise * 13,
  )
  line(c, `M-132 -88V16 M-96 -88L${knot.x} ${knot.y}`, wood, 2.4)
  oval(c, knot.x, knot.y, 3.2, 3.2, '#714732')
  for (let i = 0; i < 9; i++) {
    const f = (i * 0.117 + time * 0.82) % 1

    c.save()
    c.globalAlpha *= Math.sin(f * Math.PI) * ease(rise, 0.48, 1) * (1 - bring)
    oval(
      c,
      x + 26 * Math.cos(i * 3.66),
      y + 73 + 71 * f * f,
      1.4,
      3.4,
      '#afebf4',
    )
    c.restore()
  }

  place(
    c,
    x,
    y,
    () => {
      line(c, 'M-33 29C-22 -9 22 -9 33 29', '#6a5241', 3)
      wash(
        c,
        'M-34 27Q0 13 33 27L25 74Q4 82 -27 74Z',
        '#d8c198',
        '#af6b46',
        22,
        76,
      )
      line(c, 'M-31 38Q3 50 30 38 M-28 64Q2 75 25 65', '#645033', 3)
      oval(c, -5, 27, 23, 2, '#83afb7')
      oval(c, -4 + 4 * Math.cos(time), 26, 14, 1.4, '#fffbe1')
    },
    1,
    -0.1 * bring,
  )
  wash(
    c,
    'M-227 20Q-114 51 -7 17L-18 141Q-98 173 -219 143Z',
    '#fbe7b7',
    '#c89469',
    26,
    162,
  )
  line(
    c,
    'M-226 47Q-120 76 -11 45 M-220 91Q-119 118 -14 88 M-165 33L-166 56M-87 35L-87 59M-119 61L-119 104 M-193 54L-194 96 M-46 55L-46 96 M-158 104L-157 153 M-76 105L-75 151',
    '#926444',
    2.2,
  )
  if (shot.scenery) return

  shadow(c, 161, 162, 78)
  traveller(shot, 161, 158, 1.04, {
    left: true,
    bend: 0.37 * bring,
    look: 0.64,
    reach: 0.86 * bring,
  })
}

// 石块不共用贯穿墙面的砖缝。顶层露出迎光面，靠沙面的石头陷入沙丘。
const courses = [
  [-367, 124, 48, 32],
  [-319, 119, 66, 37],
  [-253, 122, 39, 33],
  [-214, 123, 59, 30],
  [-155, 130, 38, 25],
  [-351, 100, 59, 23],
  [-293, 95, 42, 26],
  [-251, 93, 65, 31],
  [-186, 100, 34, 27],
  [-334, 77, 54, 22],
  [-281, 66, 69, 29],
  [-212, 78, 34, 21],
  [-311, 55, 44, 20],
  [-267, 48, 39, 20],
]

export function lastRidge({ c, night }: Shot) {
  const clay = night ? '#796071' : '#a27051'
  const light = night ? '#ffe0bc' : '#fff0c6'
  const sand = night ? '#c8987d' : '#e6b47f'
  const rand = randomSource(805)

  shadow(c, -244, 154, 147)
  wash(
    c,
    'M-369 155L-341 109L-300 93L-279 63L-208 85L-172 114L-120 149Q-223 158 -369 155Z',
    sand,
    clay,
    80,
    161,
    clay,
  )

  for (const [i, [x, y, w, h]] of courses.entries()) {
    place(
      c,
      x,
      y,
      () => {
        const chip = 2 + rand() * 5
        const slope = rand() * 6 - 3
        const depth = 4 + rand() * 3
        const lip = `M2 4L${chip} 1Q${w / 2} 2 ${w - 5} ${slope}L${w - 1} ${3 + slope}`

        wash(
          c,
          lip +
            `L${w + 6} ${3 - depth}L${w - 2} ${slope - depth}L10 ${-depth}Z`,
          light,
          night ? '#dfb799' : '#ffda95',
          -8,
          6,
          clay,
        )
        wash(
          c,
          `M${w - 1} ${slope + 3}L${w + 6} ${3 - depth}L${w + 5} ${h - 7}L${w - 2} ${h - 1}Z`,
          sand,
          clay,
          2,
          h,
          clay,
        )
        wash(
          c,
          lip +
            `L${w + 1} ${h * 0.6}L${w - 2} ${h - 1}Q${w * 0.56} ${h + 2} 3 ${h}L-1 ${h - chip}Z`,
          i % 3 === 0 ? sand : light,
          night ? '#b28377' : i % 2 ? '#d4a477' : '#e4b883',
          0,
          h * 1.61,
          clay,
        )
        line(c, `M${chip + 2} 4l${w * 0.35} -.6`, light, 1.45)
        if (i === 2 || i === 7 || i === 11)
          line(c, `M${w * 0.64} 1l-4 6 3 2 -5 6m5 -6 5 3`, clay, 0.9)

        for (let j = 0; j < 6; j++)
          oval(
            c,
            5 + (w - 10) * rand(),
            6 + (h - 10) * rand(),
            0.4 + rand(),
            0.65,
            clay + '77',
          )
      },
      1,
      (rand() - 0.5) * 0.09,
    )
  }

  wash(
    c,
    'M-382 157Q-344 145 -310 150T-217 149Q-175 142 -145 151Q-117 147 -99 156',
    light,
    sand,
    145,
    188,
    sand,
  )
  line(
    c,
    'M-376 154q-3 -10 -13 -13 M-373 153q-4 -14 -2 -23 M-371 154q1 -10 6 -15 M-149 154q5 -11 12 -15 M-153 152l-1 -9',
    '#ac844c',
    1.3,
  )
  for (const [x, y, size] of [
    [-353, 155, 0.7],
    [-336, 160, 0.36],
    [-191, 154, 0.48],
    [-131, 157, 0.88],
    [-107, 156, 0.43],
    [-165, 161, 0.32],
  ]) {
    shadow(c, x, y, 13 * size)
    place(
      c,
      x,
      y,
      () =>
        wash(
          c,
          'M-9 -3L-5 -9L4 -8Q11 -5 10 -1Q1 2 -9 -1Z',
          light,
          sand,
          -8,
          1,
          clay,
        ),
      size,
    )
  }
}

export function farewell(shot: Shot) {
  lastRidge(shot)
  fallAway(shot)
}

export function farewellPose(p: number) {
  const walk = ease(p, 0.49, 0.6)
  const fold = ease(p, 0.668, 0.797)
  const rest = ease(p, 0.732, 0.9)

  return {
    walk,
    distance: -123 / 1.03,
    turn: ease(p, 0.388, 0.49),
    left: true,
    look: -0.24 + 0.49 * ease(p, 0.61, 0.735) - 0.29 * rest,
    fold,
    rest,
    asleep: p > 0.69,
    reach: 0.59 * (1 - ease(p, 0.36, 0.49)) + 0.19 * fold - 0.14 * rest,
  }
}

export function fallAway(shot: Shot) {
  const { c, p } = shot
  const pose = farewellPose(p)
  const x = -45 + 123 * pose.walk

  for (let i = 0; i < 48; i++) {
    const y = 61 - Math.abs(Math.cos(14 * i)) * 340
    const light = ease(p, 0.24 + i * 0.003, 0.43 + i * 0.004)
    const n = 1 + 2 * Math.cos(shot.time * 2 + i) ** 2

    c.fillStyle = shot.night ? '#ffdb93' : '#b48132'
    star(c, 451 * Math.cos(i * 3), y, n * light)
  }

  shadow(c, x + 21 * pose.fold + 111 * pose.rest, 155, 88 + 59 * pose.rest)
  traveller(shot, x, 151, 1.03, pose)
  c.save()
  c.globalAlpha *= ease(p, 0.37, 0.57) * (1 - ease(p, 0.665, 0.731))
  place(
    c,
    300 - 194 * ease(p, 0.39, 0.637) + 214 * ease(p, 0.65, 0.75),
    151,
    () => {
      c.scale(-1, 1)
      snake(c, 0.26 * (1 - ease(p, 0.52, 0.636)))
    },
    0.83,
  )
  c.restore()
  c.fillStyle = '#ffcb53'
  star(
    c,
    103,
    133,
    Math.max(0.001, Math.sin(Math.PI * ease(p, 0.614, 0.711)) * 16),
  )
}

function lamb({ c, p }: Shot) {
  const wool = (d: string) =>
    wash(c, d, '#fffce6', '#e6cfae', -93, 3, '#7d5a46')

  for (const [x, far] of [
    [-48, 1],
    [35, 1],
    [-66, 0],
    [13, 0],
  ]) {
    place(c, x, -44, () => {
      wash(
        c,
        'M-8 -16L-5 38Q1 43 7 38L10 -16Z',
        '#faf0cf',
        far ? '#b99677' : '#e6bf8a',
        0,
        42,
      )
      wash(c, 'M-6 35L6 36Q13 38 13 44L-7 44Z', '#997568', '#634438', 35, 45)
      line(c, 'M3 37l3 6', '#edc798', 1.2)
    })
  }

  wool('M-91 -62Q-124 -81 -101 -91Q-96 -101 -88 -91Q-79 -90 -81 -74Z')
  wool(
    'M-81 -43Q-103 -54 -88 -74Q-95 -91 -76 -99Q-68 -119 -46 -112Q-35 -127 -16 -117Q-1 -127 10 -115Q29 -121 41 -105Q61 -99 53 -81Q70 -64 51 -52Q52 -32 29 -32Q14 -19 1 -29Q-11 -16 -30 -28Q-47 -18 -58 -32Q-79 -23 -81 -43Z',
  )
  line(
    c,
    'M-75 -69q-1 -13 12 -11q-3 -12 9 -11M-29 -80q7 -10 14 -3t10 -5M-61 -54q9 7 16 -1M-19 -40q8 5 12 -3M-42 -104q8 -6 13 2',
    '#ae916d',
    1.5,
  )
  place(
    c,
    49,
    -91,
    () => {
      wool('M-10 -16Q-47 -34 -42 -10Q-35 1 -14 -1Z')
      wash(
        c,
        'M-17 -18Q2 -43 23 -19L46 7Q53 20 36 23Q15 31 -6 15Q-18 15 -19 -2Z',
        '#fff2cf',
        '#f3c696',
        -18,
        25,
      )
      line(c, 'M39 18q-10 -1 -9 -8M33 11q3 -4 9 -3', '#815042', 1.4)
      oval(c, 42, 8, 5, 3.3, '#67463d')
      oval(c, 16, -3, 3.7, 4.7, '#463128')
      oval(c, 17, -4, 1.35, 1.6, '#fff6dc')
      oval(c, 11, 7, 7, 3, '#f484646a')
      wool(
        'M-25 -9Q-36 -22 -22 -28Q-17 -42 -5 -36Q6 -47 15 -35Q31 -36 29 -21Q32 -9 18 -13Q8 -7 3 -15Q-4 -10 -8 -12Z',
      )
      wash(
        c,
        'M-12 -9C-33 -7 -48 26 -23 20Q-7 14 -5 -7Z',
        '#fdf1d4',
        '#dfa778',
        -12,
        22,
      )
      line(c, 'M-15 -2q-11 4 -13 15', '#ab7455', 1.45)
    },
    1,
    0.48 * ease(p, 0.43, 0.61),
  )
}

// 张开的皮革篮口、两侧铆钉与空扣。扣子的另一端没有系带。
function muzzle(c: Shot['c']) {
  const leather = '#8a5132'

  const strap = (d: string) => {
    line(c, d, leather, 8)
    line(c, d, '#d69053', 5)
    line(c, d, '#ffe09a', 1)
  }

  strap('M-36 -25Q-14 -47 29 -26')
  strap('M-36 -25Q-34 18 -5 20Q19 23 34 -22')
  strap('M-14 -17Q-14 8 -5 19M11 -17Q11 1 4 18')
  strap('M-28 1Q-2 11 24 1')
  strap('M-36 -25Q-11 -8 34 -22')
  for (const x of [-35, 33]) {
    oval(c, x, -23, 4.3, 4.3, '#8e572d')
    oval(c, x, -24, 2.6, 2.6, '#ffd87a')
  }

  place(
    c,
    42,
    -26,
    () => {
      const buckle = 'M-8 -6L7 -6Q11 -6 11 -2V5Q11 7 8 7H-8Z'

      line(c, buckle, '#98571c', 4.5)
      line(c, buckle, '#ffde81', 2.5)
      line(c, 'M-7 1L5 1', '#af681d', 2.6)
    },
    1,
    -0.17,
  )
}

export function silence(shot: Shot) {
  const { c, p, night, time } = shot
  const random = randomSource(1943)
  const wait = ease(p, 0, 0.424)
  const memory = ease(p, 0.238, 0.356) * (1 - ease(p, 0.552, 0.659))

  composite(shot, 1 - ease(p, 0.089, 0.32), (s) => {
    lastRidge(s)
    footprints(s)
  })
  composite(shot, memory, (s) => {
    place(
      s.c,
      -112,
      147,
      () => {
        shadow(s.c, 0, 3, 102)
        lamb(s)
      },
      1.48,
    )
    place(
      s.c,
      54,
      136,
      () => {
        shadow(s.c, 0, 24, 53)
        muzzle(s.c)
      },
      1.26,
      -0.21,
    )
  })
  composite(shot, memory * ease(p, 0.432, 0.51), (s) => {
    place(
      s.c,
      194,
      148,
      () => {
        shadow(s.c, 0, 0, 62)
        flower(s.c, 1)
      },
      1.25,
      -0.08,
    )
  })

  c.fillStyle = night ? '#ffdc8e' : '#b67c28'
  for (let i = 0; i < 87; i++) {
    const x = (random() - 0.5) * 1210
    const y = (random() - 0.54) * 510
    const radius = random() ** 4 * 4 + 0.36

    c.globalAlpha =
      wait *
      (0.55 + 0.42 * Math.sin(time * 1.44 + i)) *
      (1 - ease(p, 0.53, 0.93))
    star(c, x, y, radius)
  }
}

export function footprints({ c }: Shot) {
  for (let n = 0; n < 4; n++)
    oval(c, -45 + n * 38, 151 + (n % 2) * 5, 10, 2.5, '#a0714957')
}
