import { panorama, view } from './landscape'
import { portrait, silk, traveller, fingers } from './actors'
import { flight } from './encounter'
import {
  place,
  trace,
  shadow,
  line,
  wash,
  oval,
  tooth,
  type Shot,
} from './studio'
import type { Ink } from './prints'
import { ease } from './timing'
import { sunrise } from '../prince-sunrise/sky'

export function rock(c: Ink, r: number) {
  place(
    c,
    0,
    0,
    () => {
      wash(
        c,
        'M-98 -7 Q-98 -58 -59 -79 Q-29 -104 -2 -97 Q41 -102 72 -71 Q96 -47 99 -6 Q103 31 77 58 Q66 78 48 83 Q7 108 -38 90 Q-74 80 -87 48 Q-104 23 -98 -7Z',
        '#fff2c1',
        '#a3b7c9',
        -75,
        139,
      )
      line(
        c,
        'M-85 -36Q-61 -62 -19 -58 M48 -29q20 3 27 13M-85 12Q-69 27 -49 29 M-32 72q31 10 62 -2',
        '#8f755d',
        1.4,
      )
      line(
        c,
        'M-35 -24q4 -12 17 -8t-3 14q-15 4 -14 -6 M52 38q2 -11 13 -13t-8 17q-7 1 -5 -4 M19 2l5 1m-84 49l9 4',
        '#88674b',
        1.22,
      )
      line(
        c,
        'M-33 -23q6 -9 14 -6 M55 37q4 -7 8 -8M-83 26q18 13 37 14m-25 -2q18 9 30 9M-2 78q23 2 48 -10M47 66q7 -2 16 -11M36 -23q29 5 34 15',
        '#7463598a',
        0.75,
      )
      for (const [x, y] of [
        [-57, -73],
        [-39, -81],
        [47, -78],
        [67, -63],
        [7, -69],
      ]) {
        place(
          c,
          x,
          y,
          () => {
            line(
              c,
              'M-6 0l-2 -4m4 4q1 -6 -2 -9M0 0q0 -5 3 -7M2 0l4 -3M5 -1l4 -1',
              '#937144',
              0.78,
            )
            oval(c, -3, 1, 2.3, 1, '#b48b58')
          },
          0.87,
          x / 120,
        )
      }
    },
    r / 100,
  )
}

function memory(c: Ink, r: number) {
  rock(c, r)
  place(c, 0, -r * 0.96, () => flower(c, 0.96), r / 255)
}

export function originMarks(p: number) {
  const gaze = ease(p, 0.12, 0.51)

  return { worldX: -130, worldY: -108, gaze }
}

export function origin(shot: Shot) {
  const { c, p } = shot
  const { worldX, worldY, gaze } = originMarks(p)

  runway(shot)
  place(c, worldX, worldY, () => {
    c.globalAlpha *= gaze
    memory(c, 54)
  })
}

export function runway(shot: Shot) {
  const { c, p } = shot
  const { gaze } = originMarks(p)

  shadow(c, 172, 152, 74)
  place(c, -69, 0, () => flight({ ...shot, p: 1 }))
  traveller(shot, 172, 151, 0.92, {
    left: true,
    look: 0.62 - gaze * 0.92,
    reach: 0.14 + 0.64 * gaze,
  })
}

export function astronomer(shot: Shot) {
  observatory(shot)
  place(shot.c, 222, -152, () => memory(shot.c, 48))
}

export function wardrobe(p: number) {
  const fez = 1 - ease(p, 0.406, 0.484),
    hat = ease(p, 0.5, 0.59)

  const coat = ease(p, 0.433, 0.552)
  const reach = ease(p, 0.33, 0.405) * (1 - ease(p, 0.59, 0.652))
  const lift = 1 - fez - hat

  return { fez, hat, coat, reach, lift }
}

export function observatory({ c, p, night }: Shot) {
  const adjust = ease(p, 0.05, 0.32)
  const { fez, hat, coat, reach, lift } = wardrobe(p)
  const label = ease(p, 0.47, 0.73)
  const sky = night ? '#ffe3ac' : '#64493d'

  shadow(c, -119, 151, 195)
  place(c, -169, 149, () => {
    wash(
      c,
      'M-64 -71L-8 -71L-18 -11L6 -7Q12 4 -13 1L-36 -2L-40 -46L-58 -11Q-31 -8 -36 1H-84Z',
      '#86809a',
      '#505a71',
      -71,
      2,
    )

    const hem = -33 - 39 * coat

    const cut =
      'M-81 -111Q-65 -150 -30 -156Q-9 -153 -2 -134L-19 -96L-8 ' +
      hem +
      ' Q-46 ' +
      (hem + 12) +
      ' ' +
      (-98 + 17 * coat) +
      ' ' +
      (hem - 10) +
      'Z'

    wash(c, cut, '#849bbf', '#414872', -147, -30)
    c.save()
    c.globalAlpha *= 1 - coat
    line(
      c,
      `M-33 -149Q-38 -132 -18 -118M-81 -85L-19 -80 M-91 ${hem - 20}Q-66 ${hem - 10} -12 ${hem - 12}M-93 ${hem - 16}Q-67 ${hem - 6} -12 ${hem - 8}`,
      '#ffda8a',
      1.7,
    )
    for (let j = 0; j < 5; j++)
      line(c, `M${-84 + j * 14} ${hem - 24 + j}l4 -6 4 7 -4 4Z`, '#ffe3a8', 1.4)

    c.restore()
    c.save()
    c.globalAlpha *= coat
    wash(c, cut, '#93959a', '#434654', -145, -54)
    wash(c, 'M-50 -142L-18 -98L-10 -135Z', '#fffae6', '#dad7c7', -136, -111)
    wash(
      c,
      'M-62 -129l19 -19 22 48 -32 -16 10 -3Z',
      '#838894',
      '#575867',
      -132,
      -100,
    )
    line(c, 'M-32 -134L-20 -112M-22 -102l5 28 M-69 -94l20 5', '#4a3541', 2)
    for (const y of [-94, -84]) oval(c, -24, y, 2, 2, '#ffda91')

    c.restore()
    place(
      c,
      -21,
      -147,
      () => {
        wash(
          c,
          'M-32 -47Q-10 -67 19 -45L23 -26L33 -20L23 -16Q22 5 12 13L-13 4 L-26 -15Z',
          '#ffddac',
          '#edac7a',
          -42,
          0,
        )
        wash(
          c,
          'M-23 -30Q-15 -4 15 -13L26 -9Q26 16 -4 24Q2 19 -3 16Q-35 15 -31 -29Z',
          '#fffbe9',
          '#d5ccc0',
          -22,
          15,
        )
        line(
          c,
          'M-20 -7q4 16 18 17M-30 -18L-24 -30 M3 -2L16 -4',
          '#9f8673',
          1.3,
        )
        oval(c, 17, -28, 3, 3.6, '#493122')
        line(c, 'M9 -34q3 -4 10 -3')
        wash(
          c,
          'M-30 -29Q-40 -52 -17 -57Q-5 -61 8 -53Q13 -49 -4 -47Q-15 -43 -16 -31L-20 -25Z',
          '#fff9e3',
          '#cebdab',
          -55,
          -25,
        )
        place(
          c,
          -20 * lift,
          -23 * lift,
          () => {
            c.globalAlpha *= fez + hat
            if (fez > 0) {
              wash(
                c,
                'M-36 -36Q-36 -48 -31 -65Q-11 -73 12 -66Q18 -55 23 -39Q-5 -35 -36 -36Z',
                '#f08b58',
                '#ba413b',
                -64,
                -41,
              )
              line(
                c,
                'M-34 -40Q-8 -40 20 -43 M-26 -63Q-14 -66 6 -64',
                '#ffbb6e',
                1.4,
              )
              line(c, 'M-7 -67Q-42 -72 -44 -52', '#845226', 2)
              wash(
                c,
                'M-45 -53Q-46 -44 -54 -38Q-49 -34 -42 -36L-42 -53Z',
                '#ffce6f',
                '#bc7633',
                -53,
                -36,
              )
              oval(c, -43, -52, 2.5, 2.5, '#d59a43')
            } else {
              wash(
                c,
                'M-39 -39l6 -23 Q-14 -53 4 -65L11 -43L24 -44Q19 -32 -43 -34Z',
                '#8a8c8d',
                '#524c55',
                -66,
                -34,
              )
              line(c, 'M-36 -42Q-14 -40 10 -46', '#2a2a39', 4)
            }
          },
          1,
          -0.24 * lift,
        )
      },
      1,
      0.15 * (1 - adjust),
    )

    const wx = -6 - 48 * reach - 20 * lift
    const wy = -127 - 59 * reach - 18 * lift
    const ex = -56 - 40 * reach
    const ey = -88 - 59 * reach - 12 * lift
    const sleeve = `M-66 -115Q${ex - 7} ${ey + 7} ${ex} ${ey}L${wx} ${wy}`

    c.save()
    c.lineCap = c.lineJoin = 'round'
    line(c, sleeve, '#574a45', 23)

    const sleeveInk = c.createLinearGradient(wx, wy, ex, ey)

    sleeveInk.addColorStop(0, coat > 0.5 ? '#9e9d9f' : '#8295bd')
    sleeveInk.addColorStop(1, coat > 0.5 ? '#525362' : '#414674')
    c.strokeStyle = sleeveInk
    c.lineWidth = 20
    c.stroke(new Path2D(sleeve))
    c.globalAlpha *= 0.33
    c.strokeStyle = tooth(c)
    c.stroke(new Path2D(sleeve))
    c.restore()
    place(
      c,
      wx,
      wy,
      () => {
        line(c, 'M-11 -5l12 15', '#ffe6a3', 3)
        wash(
          c,
          'M-7 -8L-1 -17Q1 -23 4 -19L4 -14Q17 -19 14 -11L11 -4L4 6Z',
          '#ffdbad',
          '#efb47c',
          -17,
          4,
        )
        line(c, 'M6 -10l6 -4M5 -6l7 -4', '#ac7755', 1)
      },
      1,
      -0.16 * reach,
    )
  })
  wash(
    c,
    'M-64 -68L-53 -61L-102 151H-110Z M-52 -67L-41 -71L31 151H22Z M-57 -62L-49 -65L-42 119H-50Z',
    '#ffce81',
    '#ad6842',
    -30,
    149,
  )
  place(
    c,
    -53,
    -67,
    () => {
      wash(
        c,
        'M-124 -6L-90 -7L-90 -12L97 -23L98 22L-90 12L-90 6L-124 6Z',
        '#f9d59a',
        '#cd8c4a',
        -16,
        23,
      )
      wash(c, 'M-53 -14L54 -20L54 19L-53 14Z', '#8ba8b5', '#526c85', -17, 19)
      line(c, 'M-79 -11L-79 11 M88 -23V20 M-46 -7H47', '#ffe79a', 3)
    },
    1,
    -0.3 - 0.018 * adjust,
  )
  oval(c, -53, -67, 10, 10, '#764938')
  oval(c, -53, -67, 6, 6, '#ffd573')
  place(c, 222, -152, () => {
    c.globalAlpha *= label
    c.fillStyle = sky
    c.font = 'italic 25px Georgia,serif'
    c.fillText('B 612', -28, 86)
  })
}

export function baobabs(shot: Shot) {
  place(shot.c, 0, 66, () => rock(shot.c, 139))
  canopy(shot)
}

export function canopy(shot: Shot) {
  const { c, night, p } = shot

  place(c, 0, 66, () => {
    if (p < 0.612) {
      const pull = ease(p, 0.32, 0.475)
      const bend = ease(p, 0.07, 0.31) * (1 - pull)

      const pose = {
        bend,
        reach: 0.74 - 0.26 * bend + 0.31 * pull,
        look: 0.5 - 0.42 * pull,
      }

      const wrist = fingers(pose)
      const grasp = ease(p, 0.2, 0.32)
      const contact = -64 + 0.57 * wrist.x

      place(c, -64, -109, () => {
        c.globalAlpha *= 1 - ease(p, 0.48, 0.612)
        traveller(shot, 0, 0, 0.57, pose)
      })
      place(
        c,
        -22 * (1 - grasp) + contact * grasp,
        -119 * (1 - grasp) + (-109 + 0.57 * wrist.y + 23) * grasp,
        () => {
          line(c, 'M0 0q11 -27 5 -55', '#537037', 4)
          wash(
            c,
            'M9 -43Q-16 -45 -23 -65 Q0 -64 9 -43 M7 -51Q15 -74 29 -67 Q21 -50 7 -51',
            '#b6bd68',
            '#446944',
            -72,
            -40,
          )
          trace(c, 'M0 0L-1 13L-12 21M-1 8L6 28', pull, 27, '#885536', 2)
          for (let j = 0; j < 13; j++) {
            const u = ease(p, 0.31 + j * 0.005, 0.51 + j * 0.004)

            c.save()
            c.globalAlpha *= Math.sin(u * Math.PI)
            oval(
              c,
              (j - 6) * 9 * u,
              17 + u * u * 103 - 16 * Math.sin(Math.PI * u),
              2 + (j % 2),
              2,
              '#a36b32',
            )
            c.restore()
          }
        },
        (0.45 + 0.16 * ease(p, 0.03, 0.3)) * (1 - ease(p, 0.51, 0.612)),
      )
    }

    for (const [i, angle] of [-0.98, 1.17, 0.14].entries()) {
      const size =
        (0.72 + 0.11 * Math.sin(i + 2)) *
        ease(p, 0.5 + 0.044 * i, 0.72 + i * 0.05)

      if (!size) continue

      place(
        c,
        0,
        0,
        () => {
          place(
            c,
            0,
            -112,
            () => {
              wash(
                c,
                'M-62 13Q-32 -1 -33 -48Q-38 -95 -25 -124Q-38 -138 -74 -137L-80 -150Q-43 -151 -26 -142Q-37 -156 -52 -169L-41 -173Q-15 -152 -13 -143L-5 -169L5 -166L1 -139Q25 -156 51 -164L53 -155Q28 -141 22 -123Q54 -137 82 -134L77 -125Q31 -124 28 -92Q25 -23 49 -6L74 12Q28 1 8 -5L19 14L-8 4L-29 20L-28 4Z',
                '#f8e7b4',
                '#d2a16e',
                -153,
                16,
              )
              line(
                c,
                'M-22 -104Q-32 -50 -16 -10 M15 -77Q10 -41 24 -21 M-10 -44L-3 -21M-44 -142l-7 -12',
                '#96623b',
                1.55,
              )
              wash(
                c,
                'M-107 -142 Q-105 -164 -70 -163Q-75 -183 -44 -180Q-34 -201 -6 -190 Q19 -206 39 -185Q75 -187 82 -153Q109 -150 111 -127 Q91 -117 63 -126Q52 -141 76 -146Q53 -154 30 -148Q6 -144 10 -160Q-4 -169 -28 -161 Q-28 -141 -49 -145Q-72 -133 -107 -142Z',
                '#d8d569',
                '#80aa86',
                -190,
                -135,
              )
              line(
                c,
                'M-90 -152q15 -6 26 -4M-48 -168q7 -7 16 -4M-8 -182q18 -8 23 2M55 -164q15 -2 18 7M84 -137l12 2',
                '#638666',
                2,
              )
            },
            size,
          )
          trace(
            c,
            'M7 -111 Q8 -60 -18 -51 T-45 -9 M2 -109 Q58 -82 46 -37 Q42 -3 31 9',
            size,
            161,
            night ? '#efc291d1' : '#82553e94',
            2.3,
          )
          for (let k = 0; k < 6; k++) {
            const a = 0.8 + k * 0.92
            const x = k % 2 ? 27 : -23
            const y = -85 + k * 12

            trace(
              c,
              `M${x} ${y}q${x * 1.1} 4 ${x * 0.74} 17t${x * 0.57} ${19 + 5 * Math.sin(a)}`,
              ease(size, 0.28, 0.79),
              69,
              '#9a623cb0',
              1.1,
            )
            place(
              c,
              Math.cos(a) * 66,
              -112 - size * (144 + 33 * Math.sin(a)),
              () => {
                oval(c, 0, 0, 8, 3, k % 2 ? '#96ad56' : '#f7db69')
                line(c, 'M-6 0L11 0', '#687939', 0.9)
              },
              size,
              a + 0.27 * Math.sin(shot.time * 2 + k),
            )
          }
        },
        1,
        angle,
      )
    }
  })
}

export function seated(c: Ink, time: number, look: number) {
  wash(
    c,
    'M-25 -50L-16 -53L-9 0H-17Z M5 -28L12 -28L16 0H10Z M-17 -32L13 -33L14 -27L-19 -26Z',
    '#e1a774',
    '#b27a4b',
    -40,
    1,
  )
  place(c, -2, -29, () => silk(c, time, 0), 0.5)
  line(c, 'M-13 -13L9 -14M-20 -43L0 -45', '#9f673d', 1.5)
  wash(
    c,
    'M0 -37Q23 -53 31 -41L39 -20L29 -19L19 -33L4 -29Z',
    '#84b7a4',
    '#548f83',
    -43,
    -21,
  )
  wash(
    c,
    'M28 -22L40 -23Q40 -15 49 -13Q53 -8 32 -7Z',
    '#a57350',
    '#704937',
    -20,
    -8,
  )
  wash(
    c,
    'M-13 -37Q10 -54 27 -40L33 -13L20 -12L14 -29Q-8 -18 -13 -37Z',
    '#a2cfba',
    '#63a196',
    -44,
    -11,
  )
  wash(
    c,
    'M19 -17L33 -18Q34 -10 43 -8Q50 0 21 -3Z',
    '#bb8157',
    '#864c36',
    -17,
    -1,
  )
  wash(
    c,
    'M-13 -65Q4 -71 10 -60L7 -50L14 -40L-19 -34Z',
    '#d1d990',
    '#8ea773',
    -66,
    -34,
  )
  place(c, -2, -65, () => portrait(c, 0, look), 0.52)

  wash(
    c,
    'M-16 -68Q0 -63 13 -68L14 -59Q-5 -55 -16 -60Z',
    '#ffe18b',
    '#eaaa3f',
    -68,
    -60,
  )
  wash(
    c,
    'M-9 -54Q-6 -40 8 -45L18 -56L12 -61L4 -54Q-1 -65 -9 -54Z',
    '#cdd398',
    '#92ac82',
    -60,
    -43,
  )
  wash(
    c,
    'M12 -60Q10 -68 17 -66Q24 -66 19 -59L16 -57Z',
    '#ffe0af',
    '#f3bc8b',
    -67,
    -57,
  )
  line(c, 'M22 -13l10 -1 M23 -6l18 1 M10 -55l4 3', '#f9d59e', 1.2)
}

export function sunsets(shot: Shot) {
  const { c } = shot

  evening(shot)
  place(c, -104, 96, () => rock(c, 157))
  chair(shot)
}

export function evening({ c, night, p }: Shot) {
  const dusk = ease(p, 0.03, 0.81)
  const x = 164 + 60 * dusk
  const y = -113 + 225 * dusk

  sunrise(c, x, y, 60, night)

  place(c, x, y, () =>
    wash(
      c,
      'M-48 0C-51 -65 47 -67 49 -1C50 62 -46 64 -48 0Z',
      '#ffeda6',
      '#ffb361',
      -45,
      49,
      '#e1a364',
    ),
  )
}

export function chair({ c, time, p, separateRose }: Shot) {
  const dusk = ease(p, 0.03, 0.81)

  place(c, -104, 96, () => {
    place(c, 5, -151, () => seated(c, time, 0.08 + 0.39 * dusk), 1.21)
    if (!separateRose) place(c, -89, -117, () => flower(c, 1), 0.37)
  })
}

export function hillside(x: number) {
  return 140 + 0.053 * x + 0.00032 * x * x
}

export const slopes = panorama(({ c, night, random }) => {
  const hue = night ? '#ffce88' : '#966844'
  const ground = new Path2D()

  for (let x = -1030; x <= 1030; x += 2) {
    ground.lineTo(
      x,
      hillside(x) + 1.36 * Math.sin(x * 0.032) + 0.56 * Math.sin(x * 0.14),
    )
  }

  ground.lineTo(1030, 650)
  ground.lineTo(-1030, 650)
  ground.closePath()

  const shade = c.createLinearGradient(0, 135, 0, 383)

  shade.addColorStop(0, night ? '#e6b979' : '#ffecba')
  shade.addColorStop(0.42, night ? '#9d7272' : '#e7b28e')
  shade.addColorStop(0.8, night ? '#494963' : '#adadbf')
  shade.addColorStop(1, night ? '#283153' : '#abbdd2')
  c.fillStyle = shade
  c.fill(ground)
  c.strokeStyle = hue + 'b8'
  c.lineWidth = 1.8
  c.stroke(ground)
  for (let j = 0; j < 12000; j++) {
    const x = random() * 1900 - 950
    const depth = random() ** 2 * 265
    const y = hillside(x) + depth

    c.fillStyle = j % 3 ? hue + '77' : '#fff5d8'
    c.fillRect(x, y, 1 + random() * 2, random() * 1.5)
  }

  for (let j = 0; j < 128; j++) {
    const x = random() * 1440 - 720

    if (Math.abs(x) < 168) continue

    const y = hillside(x) + random() ** 3 * 126

    place(
      c,
      x,
      y,
      () => {
        if (j % 3 === 0) {
          wash(
            c,
            'M-9 0Q-8 -10 -2 -9Q8 -8 10 -1Q4 3 -9 0Z',
            '#ffe4ae',
            '#ab7c64',
            -10,
            2,
            hue,
          )
          line(c, 'M-6 -4l4 -2', '#fff3be', 1.5)

          return
        }

        line(
          c,
          'M0 0Q1 -14 -9 -22M3 0Q4 -15 11 -18M-2 1Q-7 -9 -14 -11M0 -1Q0 -19 4 -26',
          j % 4 ? '#947444' : '#856843',
          1.2,
        )
        if (j % 4 === 0) {
          for (let n = 0; n < 5; n++)
            place(
              c,
              4,
              -26,
              () => oval(c, 0, -3, 1.85, 3.4, '#fffceb'),
              1,
              n * 1.257,
            )

          oval(c, 4, -26, 2.45, 2.54, '#da8928')
        }
      },
      0.35 + random() ** 2 * 1.4,
      x * 0.0004,
    )
  }

  for (const [x, y] of [
    [-295, 201],
    [294, 251],
    [-433, 309],
  ]) {
    place(
      c,
      x,
      y,
      () => {
        line(
          c,
          'M-60 5q46 11 99 3q39 -6 16 -12Q24 -14 -21 -8Q-69 -4 -60 5M-49 2q21 -7 57 -7',
          hue + 'a1',
          1.75,
        )
        line(c, 'M-33 7q27 4 76 -2', '#fff6ce', 2.4)
      },
      0.65 + x * x * 0.000003,
      x * 0.0004,
    )
  }

  place(c, -390, hillside(-390) + 5, () => volcano(c, 65, false, 0), 1, -0.18)
  place(c, -485, hillside(-485) + 6, () => volcano(c, 41, false, 0), 1, -0.25)
  place(c, 422, hillside(422) + 6, () => volcano(c, 47, false, 0), 1, 0.24)
})

export function ground(c: Ink, night: boolean, span?: number) {
  view(c, slopes(night), span)
}

export function flowerPose(open: number) {
  return {
    joint: -112,
    bud: ease(open, 0.15, 0.33),
    span: 32 + 68 * ease(open, 0.38, 0.98),
    growth: 0.24 + 0.76 * ease(open, 0, 0.38),
  }
}

export function flower(c: Ink, open: number) {
  const { joint, span, bud, growth } = flowerPose(open)

  c.save()
  c.scale(growth, growth)
  line(c, 'M0 0C26 -65 -17 -68 9 -119', '#567248', 4.2)
  line(c, 'M2 -7Q14 -45 6 -65', '#b4be69', 1.35)
  line(c, 'M8 -39l8 -7 -8 2 M4 -79l-8 -9 8 4', '#85573e', 1.7)
  for (const [x, y, side, size] of [
    [6, -23, 1, 0.86],
    [8, -53, -1, 1],
    [4, -78, 1, 0.62],
  ]) {
    place(
      c,
      x,
      y,
      () => {
        c.scale(side, 1)
        wash(
          c,
          'M0 0Q7 -23 25 -24L23 -27Q39 -27 47 -33Q44 -15 34 -11L37 -10Q20 -1 12 -4Z',
          '#cfdc82',
          '#649066',
          -33,
          0,
          '#536641',
        )
        line(
          c,
          'M0 0Q26 -14 42 -28M14 -8l6 -12M24 -15l11 -2M25 -16l5 -7',
          '#536945',
          1.1,
        )
      },
      size,
      0.12 * side,
    )
  }

  place(c, 9, joint, () => {
    const s = (span - 32) / 68

    if (bud > 0) place(c, 0, 0, () => petals(c, s), bud, -0.08)

    for (const side of [-1, 1]) {
      place(
        c,
        0,
        3,
        () => {
          c.scale(side, 1)
          wash(
            c,
            'M-2 3Q-14 -11 -8 -27Q-3 -15 4 -13L3 1Z',
            '#9bb863',
            '#4b784d',
            -21,
            1,
            '#557347',
          )
        },
        1,
        -1.5 * s,
      )
    }

    line(c, 'M-3 4Q0 1 1 -10', '#648149', 3)
  })
  c.restore()
}

export function petals(c: Ink, s: number) {
  const edge = '#a33747'
  const width = 16 + 29 * s
  const rim = 37 - 14 * s

  const petal = (path: string, light = '#ff9a80', shade = '#c33250') =>
    wash(c, path, light, shade, -53, -2, edge)

  petal(
    `M-5 -3C${-width} -13 ${-width} -43 ${-12 - 18 * s} ${-42 - 8 * s} Q-20 ${-52 - 7 * s} -6 -49Q6 ${-57 - 9 * s} 15 -43Q${width} ${-49 - 8 * s} ${width - 6} -26Q28 -7 4 -2Z`,
    '#ffad8c',
    '#cf3d4d',
  )
  place(
    c,
    0,
    -7,
    () => {
      petal(
        'M-19 -18Q-21 -36 -8 -42Q4 -49 13 -40Q29 -27 18 -8L0 -1Z',
        '#fa7978',
        '#a51d42',
      )
      petal(
        'M-11 -30Q-6 -43 10 -37Q17 -31 6 -26Q-4 -21 -6 -30Q-1 -36 5 -32Q1 -28 4 -29Q-4 -25 -11 -30Z',
        '#ffb192',
        '#bc2b48',
      )
      petal('M-18 -35Q-4 -17 14 -25Q9 -9 -7 -9Q-23 -12 -18 -35Z')
      petal(
        'M19 -34Q28 -24 15 -10L-7 -5Q-4 -14 6 -20Q22 -27 19 -34Z',
        '#ff947d',
        '#b7243f',
      )
      line(c, 'M-13 -28q8 7 16 6M-8 -38q4 -4 11 -2', '#ffd2ac', 1.45)
    },
    0.59 + 0.41 * s,
  )
  petal(
    `M3 1Q${-width + 1} -6 ${-width} ${-rim}Q${-width - 3} ${-rim - 14} ${-width + 9} ${-rim - 10}C-17 -23 9 -28 14 -9L14 -5Q6 0 3 1Z`,
    '#ffa482',
    '#d34351',
  )
  petal(
    `M-12 -1Q-8 -17 11 -18Q${width - 4} ${-rim - 7} ${width} ${-rim - 13}Q${width + 5} ${-rim - 4} ${width - 1} ${-rim + 3}Q${width - 4} -3 -1 1Z`,
    '#ffac92',
    '#de4353',
  )
  line(
    c,
    `M${-width + 5} ${-rim - 6}Q-19 -24 -8 -23M4 -10Q${width - 7} -18 ${width - 3} ${-rim - 8}`,
    '#ffbd95',
    1.45,
  )
}

export function thorns(shot: Shot) {
  const { c, p, night } = shot
  const attention = ease(p, 0.13, 0.42)
  const sink = ease(p, 0.37, 0.65)

  if (!shot.separateRose) ground(c, night, shot.span)

  shadow(c, 105, hillside(105), 87)
  if (!shot.separateRose)
    place(c, -104, hillside(-104), () => flower(c, 1), 1.22)

  traveller(shot, 105, hillside(105), 1.17, {
    left: true,
    bend: 0.38 * sink,
    look: 0.05 + 0.49 * sink,
    reach: 0.17 + 0.56 * attention - 0.52 * sink,
  })
}

export function bell(c: Ink) {
  wash(
    c,
    'M-61 0 L-57 -119 Q-56 -175 -5 -181 Q-16 -199 1 -202 Q18 -197 7 -181 Q57 -171 58 -117L61 0Z',
    '#cbe8f54d',
    '#87afd82c',
    -183,
    0,
    '#978467',
  )
  line(c, 'M39 -66L38 -121Q38 -144 21 -152 M-48 -80L-46 -121', '#fffcdf', 4)
  line(c, 'M-66 0Q0 9 67 0', '#a08255', 5)
}

export function stream(x: number, y: number, t: number) {
  return { x: x + (-86 - x) * t, y: y + (138 - y) * t * t }
}

function pour({ c, time, p }: Shot, x: number, y: number) {
  const head = ease(p, 0.265, 0.338),
    tail = ease(p, 0.555, 0.64)

  if (head === 0 || tail === 1) return

  const wet = ease(p, 0.325, 0.36) * (1 - ease(p, 0.608, 0.7))
  const at = (t: number) => stream(x, y, t)

  place(c, -86, 138, () => {
    c.globalAlpha *= wet
    oval(c, 0, 0, 23, 3.7, '#66484344')
    for (let i = 0; i < 10; i++) {
      const t = (time * 1.9 + i * 0.32) % 1
      const spread = (i % 2 ? 1 : -1) * (7 + i) * t
      const h = (7 + (i % 4) * 2) * 4 * t * (1 - t)

      oval(c, spread, -h, 0.85, 1.22, '#67b7d2')
      oval(c, spread - 0.33, -h - 0.4, 0.46, 0.78, '#fffce8')
    }

    line(c, 'M-17 -1q12 5 31 1M-9 -2l8 1', '#fffbdd', 1.1)
  })

  const a = at(tail),
    b = at(head)

  const curve = `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${y + (138 - y) * tail * head} ${b.x} ${b.y}`
  const width = 4.2 * Math.sin(((head - tail) * Math.PI) / 2)

  line(c, curve, '#419bc677', width)
  line(c, curve, '#a9ebf6', width * 0.58)
  for (let i = 0; i < 22; i++) {
    const t = (time * 1.36 + i * 0.618) % 1

    if (t < tail || t > head) continue

    const from = at(t),
      to = at(Math.min(head, t + 0.014 + (i % 3) * 0.009))

    const dx = Math.sin(32 * i) * (1.1 + 5 * t * t)
    const d = `M${from.x + dx} ${from.y}L${to.x + dx} ${to.y}`

    line(c, d, '#459cbec9', 1.85)
    line(c, d, '#edffff', 0.98)
    if (i % 4 === 0) oval(c, to.x + dx, to.y, 1.35, 1.78, '#84d6ed')
  }
}

export function watering(shot: Shot) {
  const { c, night, p } = shot

  const step = ease(p, 0, 0.33),
    tilt = ease(p, 0.19, 0.42) * (1 - ease(p, 0.51, 0.7))

  const cover = ease(p, 0.62, 0.81)

  const x = 217 - 119 * step

  if (!shot.separateRose) ground(c, night, shot.span)

  const breeze = ease(p, 0.39, 0.64) * (1 - ease(p, 0.66, 0.79))

  shadow(c, -101, hillside(-101), 121)
  shadow(c, x, hillside(x), 100)
  if (!shot.separateRose)
    place(
      c,
      -101,
      138,
      () => {
        flower(c, ease(p, 0, 0.405))
      },
      0.9,
      -0.092 * breeze,
    )

  const pose = {
    left: true,
    walk: step,
    distance: 119 / 1.11,
    bend: 0.27 * tilt,
    look: 0.37,
    reach: 0.72 + 0.33 * tilt,
  }

  const wrist = fingers(pose)

  const gripX = x + 1.11 * wrist.x,
    gripY = hillside(x) + 1.11 * wrist.y

  const a = 0.65 * tilt

  place(
    c,
    gripX,
    gripY,
    () => {
      line(c, 'M-38 37Q-31 -24 4 6Q18 19 12 41', '#4f6260', 6)
      wash(
        c,
        'M-38 29L9 24L12 72Q-6 80 -39 75L-38 61L-79 26L-88 30L-79 12L-75 19L-37 42Z',
        '#bcd6cd',
        '#679695',
        22,
        77,
      )
      line(c, 'M-37 37L6 32 M-34 69L9 66', '#f9e7ab')
    },
    1,
    a,
  )
  traveller(shot, x, hillside(x), 1.11, pose)

  const spoutX = gripX - 84 * Math.cos(a) - 25 * Math.sin(a)
  const spoutY = gripY - 84 * Math.sin(a) + 25 * Math.cos(a)

  pour(shot, spoutX, spoutY)

  if (cover > 0 && !shot.separateRose)
    place(c, -99, 95 + 43 * cover, () => {
      c.globalAlpha *= cover
      bell(c)
    })
}

export function volcano(c: Ink, height: number, live: boolean, time: number) {
  place(
    c,
    0,
    0,
    () => {
      oval(c, 0, 0, 49, 7, '#9b673427')
      wash(
        c,
        'M-48 0L-37 -12Q-22 -20 -17 -52Q-9 -59 13 -55L24 -31L35 -17L41 -6L51 -1Q21 10 5 4Q-14 11 -48 0Z',
        '#eec387',
        '#ad6446',
        -52,
        5,
        '#825b46',
      )
      wash(
        c,
        'M-47 0L-28 -21L-16 -51L-3 -46L-13 -12L-5 -17L-18 4Z',
        '#edcc93',
        '#c58359',
        -48,
        5,
        '#986446',
      )
      wash(
        c,
        'M-17 -52Q-4 -59 14 -55Q19 -49 2 -48Q-12 -48 -17 -52Z',
        '#80422e',
        '#603f36',
        -56,
        -47,
      )
      line(
        c,
        'M-9 -50q9 -4 18 -2M-30 -9l13 -17M6 -42l12 26M-11 -8l-5 6M24 -14l7 9',
        '#f5ca8c',
        1.7,
      )
      line(c, 'M1 -31l5 18M15 -36l6 13M-30 0l-8 1M21 3l11 -2', '#855139', 1.5)
      if (live) {
        const drift = 9 * Math.cos(time * 0.98 + height)

        line(
          c,
          `M-3 -60C-19 -73 13 -78 1 -90Q${-8 + drift} -105 ${12 + drift} -116`,
          '#b3815942',
          8,
        )
        line(
          c,
          `M-2 -60C-14 -73 12 -78 1 -90Q${-8 + drift} -105 ${12 + drift} -116`,
          '#b381599b',
          1.8,
        )
      }
    },
    height / 55,
  )
}

export function departure(lift: number) {
  return {
    x: 1 + 187 * lift,
    y: 34 - 104 * lift,
    roseX: -184,
    roseY: 27,
    roseSize: 0.46,
    peaks: [
      { x: -28, y: -141, height: 33, live: true },
      { x: 14, y: -129, height: 26, live: true },
      { x: 46, y: -117, height: 19, live: false },
    ],
  }
}

function goose(c: Ink, wing: number) {
  const rise = wing * 30

  wash(
    c,
    `M-5 -1Q-10 ${-rise} 20 ${-rise - 5} Q5 ${-rise + 4} 9 1`,
    '#e7ddc5',
    '#8d918b',
    -20,
    0,
  )
  wash(
    c,
    'M-18 0Q-11 -7 1 -5Q9 -2 19 -9Q25 -15 28 -10L31 -8L23 -7Q11 2 4 4Q-6 8 -18 3L-28 4L-23 0Z',
    '#fffbda',
    '#dac9b0',
    -8,
    6,
  )
  line(c, 'M29 -9l5 2', '#cc8039', 2)
  oval(c, 25, -10, 1, 1, '#4b3930')
  wash(
    c,
    `M6 0Q-4 ${-rise - 10} -17 ${-rise - 8}L-40 ${-rise}L-32 ${-rise + 2}L-35 ${-rise + 6}Q-21 ${-rise + 4} -16 ${-rise + 9}Q-15 3 -7 3`,
    '#fcf1d7',
    '#999a97',
    -29,
    4,
  )
  line(
    c,
    `M-28 ${-rise + 2}l10 -3M-31 ${-rise}l9 -3M-7 1L-15 ${-rise + 4}`,
    '#705945',
    1.2,
  )
}

export function leaving(shot: Shot) {
  const { p, c, time } = shot

  const lift = ease(p, 0.385, 0.72)

  const { peaks, roseX, roseY, roseSize } = departure(lift)

  place(
    c,
    -94 - 124 * lift,
    141 + 18 * lift,
    () => {
      rock(c, 159)
      for (const peak of peaks)
        place(c, peak.x, peak.y, () => volcano(c, peak.height, peak.live, time))

      if (!shot.separateRose)
        place(c, roseX + 94, roseY - 141, () => flower(c, 1), roseSize)
    },
    1 - 0.64 * lift,
  )

  if (!shot.scenery) migration(shot, 0)
}

export function arrival(u: number) {
  const across = ease(u, 0, 0.66)
  const land = ease(u, 0.26, 0.77)
  const release = ease(u, 0.77, 0.985)

  return {
    x: 188 - 340 * across,
    y: -70 + 126 * land - 21 * Math.sin(Math.PI * across),
    size: u >= 0.77 ? 0.86 : 0.45 + 0.41 * ease(u, 0.08, 0.77),
    release,
    land,
    bend: 0.31 * ease(u, 0.68, 0.81) * (1 - ease(u, 0.81, 0.98)),
  }
}

export function migration(shot: Shot, u: number) {
  const { c, night, time, p } = shot
  const away = ease(p, 0.27, 0.5)
  const lift = ease(p, 0.385, 0.72)
  const start = departure(lift)
  const { x, y, size, release, land, bend } = arrival(u)

  const pose = {
    holdingLines: true,
    turn: 1 - away,
    look: 0.67 - 1.03 * away + 0.46 * land - 0.18 * release,
    reach: 1 - 0.86 * release,
    fall: -0.18 * lift * (1 - land),
    bend,
  }

  const hand = fingers(pose)
  const ink = night ? '#ffda8a' : '#8e6644'

  if (land > 0) shadow(c, x, 57, 54 * land)

  place(
    c,
    u ? x : start.x,
    u ? y : start.y,
    () => {
      if (release < 1)
        for (const [i, [dx, dy, s]] of [
          [86, -267, 0.84],
          [181, -305, 1],
          [283, -253, 0.91],
        ].entries()) {
          const top = dy + 5 * Math.cos(time * 3 + i) - release * (210 + 22 * i)
          const beak = dx * (1 - 0.29 * land) + 132 * release
          const slack = ease(release, 0, 0.63)
          const tx = hand.x + (beak - hand.x) * slack
          const ty = hand.y + (top - hand.y) * slack

          if (slack < 1)
            line(
              c,
              `M${tx} ${ty}Q${(tx + beak) * 0.5 + 8} ${(ty + top) * 0.5 + 9} ${beak} ${top}`,
              ink,
              1,
            )

          place(
            c,
            beak,
            top,
            () => {
              c.globalAlpha *= 1 - ease(release, 0.22, 0.8)
              goose(c, 0.38 + 0.6 * Math.sin(time * 3 + i))
            },
            s,
          )
        }

      traveller(shot, 0, 0, 1, pose)
    },
    u ? size : 0.72 - 0.27 * lift,
  )
}
