import { wash, oval, line, place, type Shot } from './studio'
import type { Ink } from './prints'
import { ease } from './timing'

export function stride(cycle: number, moving: number) {
  const lift = Math.sin(cycle * Math.PI * 2)

  return {
    near: 11 * moving * Math.max(0, lift) ** 2,
    far: 11 * moving * Math.min(0, lift) ** 2,
  }
}

// 脚印在地面坐标里固定。只有摆动腿从上一个脚印移到下一个脚印。
export function footwork(walk: number, distance: number, stance = 12) {
  const steps = 2 * Math.max(1, Math.ceil(Math.abs(distance) / 88))
  const phase = walk * steps
  const i = Math.min(steps - 1, Math.floor(phase))
  const first = distance >= 0 ? -1 : 1
  const moving = i % 2 === 0 ? first : -first
  const lift = stride(phase / 2, distance === 0 ? 0 : 1)

  function foot(side: number) {
    const rest = side * stance

    const mark = (j: number) =>
      j < 0
        ? rest
        : j >= steps - 2
          ? distance + rest
          : (distance * (j + 1.5)) / steps

    if (walk === 0 || walk === 1 || distance === 0) return { x: rest, lift: 0 }

    const at =
      side === moving
        ? mark(i - 2) + (mark(i) - mark(i - 2)) * ease(phase - i)
        : mark(i - 1)

    return {
      x: at - walk * distance,
      lift: side === first ? lift.near : lift.far,
    }
  }

  return { near: foot(-1), far: foot(1) }
}

type Pose = {
  holdingLines?: boolean
  clap?: number
  walk?: number
  distance?: number
  look?: number
  bend?: number
  reach?: number
  left?: boolean
  turn?: number
  fall?: number
  fold?: number
  rest?: number
  asleep?: boolean
}

export function glance(turn: number) {
  const face = Math.cos(Math.PI * turn)
  const front = Math.sin(Math.PI * turn)

  return { face, front, shoulders: 1 + front * 0.17, stance: 12 + front * 4 }
}

// 目光先转，肩线和骨盆跟上。每只脚只在离地时换落点和鞋尖朝向。
export function turnPose(turn: number) {
  const head = ease(turn, 0, 0.79)
  const chest = ease(turn, 0.07, 0.91)
  const hips = ease(turn, 0.15, 0.98)

  function pivot(start: number) {
    const first = ease(turn, start, start + 0.2)
    const second = ease(turn, start + 0.42, start + 0.62)

    return {
      face: Math.cos((Math.PI * (first + second)) / 2),
      lift: 28 * (first * (1 - first) + second * (1 - second)),
      spread: 6 * (first - second),
    }
  }

  return { head, chest, hips, near: pivot(0.16), far: pivot(0.37) }
}

function rotate(x: number, y: number, a: number) {
  return {
    x: x * Math.cos(a) - y * Math.sin(a),
    y: y * Math.cos(a) + x * Math.sin(a),
  }
}

function body(pose: Pose) {
  const { walk = 0, distance = 0, bend = 0 } = pose
  const turn = turnPose(pose.turn ?? 0)
  const { face, front, shoulders } = glance(turn.chest)
  const { near, far } = footwork(walk, distance)
  const step = (near.x - far.x + 24) * 0.5

  near.x -= turn.near.spread
  far.x += turn.far.spread
  near.lift += turn.near.lift
  far.lift += turn.far.lift

  const shift =
    bend * 18 * face + 0.52 * (far.lift - near.lift) * glance(turn.hips).front

  function extension(foot: typeof near) {
    foot.x += shift

    return 21 + foot.lift + Math.sqrt(Math.max(0, 79 ** 2 - foot.x ** 2))
  }

  const hip = Math.min(extension(near), extension(far), 98.7 - 35 * bend)

  return {
    turn,
    face,
    front,
    shoulders,
    near,
    far,
    step,
    hip,
    shift,
    lean:
      0.42 * bend * face +
      0.04 * Math.sign(distance) * Math.sin(Math.PI * walk),
  }
}

function arm(reach: number, swing: number) {
  const elbow = 0.41 * Math.sin(Math.PI * reach)

  return { elbow, angle: -1.68 * reach + swing + elbow * 0.43 }
}

// 牵鸟时手始终伸向鸟群，其他动作则随胸口换向。
function sleeves(pose: Pose, { face, front, step }: ReturnType<typeof body>) {
  const sign = face < 0 ? -1 : 1
  const reach = pose.reach ?? 0

  if (pose.holdingLines)
    return { sign: 1, x: -17 + 37 * front, reach, swing: 0 }

  return {
    sign,
    x: -17 - 9 * front,
    reach: reach * Math.abs(face),
    swing: step * 0.012,
  }
}

export function fingers(pose: Pose) {
  const { fall = 0 } = pose
  const motion = body(pose)
  const { shoulders, hip, lean, shift } = motion
  const { x, sign, reach, swing } = sleeves(pose, motion)
  const { angle, elbow } = arm(reach, swing)
  const wrist = rotate(-2, 28, elbow - 0.093)
  const hand = rotate(-wrist.x, 22 + wrist.y, angle)
  const point = rotate(sign * (x + hand.x), hand.y - 53, lean)

  return rotate(
    (point.x * shoulders - shift) * (pose.left ? -1 : 1),
    point.y - hip,
    fall,
  )
}

export function tether(turn: number, lift: number) {
  return fingers({ holdingLines: true, turn, reach: 1, fall: -0.18 * lift })
}

export function knee(x: number, y: number, face = 1) {
  const leg = Math.max(0.01, Math.hypot(x, y))
  const run = (40 ** 2 - 39 ** 2 + leg * leg) / (2 * leg)
  const height = face * Math.sqrt(Math.max(0, 40 ** 2 - run ** 2))

  return { x: (run * x + height * y) / leg, y: (run * y - height * x) / leg }
}

export function boot(face: number) {
  return {
    left: -13 - 16 * Math.max(0, -face),
    right: 13 + 16 * Math.max(0, face),
  }
}

function leg(
  c: Ink,
  x: number,
  y: number,
  side: number,
  face: number,
  fold = 0,
  rest = 0,
  toe = face,
) {
  const joint = knee(x, y, face)
  const k = joint.x * (1 - fold) + (-32 + 63 * rest + side * 4) * fold
  const h = joint.y * (1 - fold) + (19 + 34 * Math.sin(rest * Math.PI)) * fold

  const path =
    fold > 0.1
      ? `M0 0L${k} ${h}L${x} ${y}`
      : `M-13 -7 Q${k - 12} ${h - 9} ${k - 13} ${h + 1} L${k - 9} ${h + 6} Q${x - 13} ${y - 6} ${x - 10} ${y + 3} L${x + 11} ${y + 4} Q${x + 5} ${y - 5} ${k + 10} ${h + 7} L${k + 13} ${h} Q${k + 10} ${h - 14} 15 -9Z`

  if (fold > 0.1) {
    // 当小腿接近水平时沿骨轴描边，平行于地面的裤管仍能包住膝关节。
    line(c, path, '#6a5041', 24)
    line(c, path, side > 0 ? '#7eb8af' : '#639691', 20.9)
    line(
      c,
      `M${k} ${h - 5}L${x} ${y - 5}`,
      side > 0 ? '#a7d5c4' : '#82ac9c',
      2.4,
    )
  } else
    wash(
      c,
      path,
      side > 0 ? '#b0d6ba' : '#84ae9f',
      side > 0 ? '#73b3ac' : '#568b87',
      0,
      y,
    )

  line(
    c,
    `M${k - 8} ${h + 3}l8 -5m-6 6l7 -2 M${x + 6} ${y - 5}l-7 -4`,
    '#4c797a',
    1.3,
  )
  place(
    c,
    x,
    y,
    () => {
      const { left, right } = boot(toe)

      wash(
        c,
        `M-11 -4Q-1 -2 11 -6L12 5C13 11 ${right} 7 ${right} 15Q${right} 20 ${right - 3} 20Q0 22 ${left + 3} 20Q${left} 20 ${left} 15C${left} 7 -13 11 -12 5Z`,
        '#c99156',
        '#885638',
        -6,
        21,
      )
      line(
        c,
        `M-10 0Q-1 3 10 -1M${left + 2} 16Q0 20 ${right - 2} 16`,
        '#ffdda0',
        1.6,
      )
    },
    1,
    -1.27 * fold,
  )
}

function sleeve(c: Ink, x: number, reach: number, swing: number) {
  const { angle, elbow } = arm(reach, swing)
  const end = rotate(2, 28, 0.093 - elbow)

  place(
    c,
    x,
    -53,
    () => {
      const u = end.x,
        v = end.y + 22

      place(
        c,
        u,
        v,
        () => {
          wash(
            c,
            'M-6 -9Q-9 -3 -6 5Q-5 10 -3 6Q-2 11 1 7Q5 9 5 4L6 0Q11 4 9 -3L5 -9Z',
            '#ffedc8',
            '#f6b285',
            -7,
            9,
          )
        },
        1,
        0.093 - elbow,
      )
      wash(
        c,
        `M-9 0C-9 -13 7 -15 10 -2 Q11 14 9 21L${u + 8} ${v - 6}Q${u + 1} ${v - 3} ${u - 9} ${v - 5} L-10 24Q-12 18 -9 0`,
        '#d0d898',
        '#8da57a',
        -9,
        43,
      )
      line(c, `M${u - 8} ${v - 11}l16 -1 M-9 23l7 -4`)
    },
    1,
    angle,
  )
}

export function scarfTilt(fall: number) {
  return Math.max(0, fall * 0.94)
}

export function silk(
  c: Ink,
  time: number,
  fall: number,
  tilt = scarfTilt(fall),
) {
  const a = 6 * Math.sin(time * 1.18),
    b = 10 * Math.cos(time * 1.18 - 0.9)

  place(
    c,
    -9,
    -71,
    () => {
      wash(
        c,
        `M4 1 C-40 -16 -35 ${-23 + a} -82 ${-9 + a} Q-111 ${b + 5} -149 ${-6 + b} L-132 ${10 + b} L-143 ${20 + b} C-95 ${25 + b} -65 ${-10 + a} -37 ${2 + a} Q-16 11 4 9Z`,
        '#ffe593',
        '#f5b441',
        -25,
        30,
        '#98672d',
      )
      line(
        c,
        `M-123 ${10 + b}Q-104 ${13 + b} -79 ${a + 3}T-28 0`,
        '#fff0a6',
        2.6,
      )
    },
    1,
    tilt,
  )
}

export function expression(turn: number, look: number) {
  const { face, front } = glance(turn)

  return { face, front, nose: face * 32, tilt: face * (look * 0.85 - 0.08) }
}

export function earAt(nose: number, side: number) {
  return side * 28 + (nose * side > 0 ? 0 : nose * 0.8)
}

export function scarfDrape(turn: number) {
  return Math.cos(Math.PI * ease(turn, 0.18, 0.82))
}

export function portrait(c: Ink, turn: number, look: number, asleep = false) {
  const { nose, tilt, front } = expression(turn, look)
  const offset = Math.abs(nose)
  const far = Math.max(0, offset - 21) * 0.45

  place(
    c,
    0,
    0,
    () => {
      const hair = '#a76a2c'
      const back = -nose * 0.22

      place(c, back, 0, () => {
        wash(
          c,
          'M-36 -42C-44 -56 -30 -74 -13 -71Q5 -83 23 -67C38 -61 38 -45 34 -35Q31 -27 39 -30Q36 -21 29 -24Q26 -11 16 -15Q20 -11 23 -12Q16 -6 9 -12L-11 -7Q-29 -5 -28 -16Q-39 -13 -40 -24Q-36 -21 -32 -24Q-43 -28 -36 -42Z',
          '#ffe189',
          '#ecaa3f',
          -64,
          -8,
          hair,
        )
        line(
          c,
          'M-34 -37q-3 10 6 13M-32 -17q6 1 9 -5M29 -35q-2 7 4 8M-21 -15q1 5 7 4',
          hair,
          1.15,
        )
      })
      wash(
        c,
        `M-29 -51Q-32 -40 -29 -31Q-29 -27 ${-29 - (nose < 0 ? far : 0)} -25Q-31 -22 -29 -22Q-24 -8 -10 -8L-10 4L9 4L10 -8Q24 -7 29 -22Q31 -22 ${29 + (nose > 0 ? far : 0)} -25Q29 -27 29 -33L28 -51Q4 -73 -29 -51Z`,
        '#fff0d5',
        '#ffd6ac',
        -53,
        0,
        '#85533a',
      )
      for (const side of [-1, 1]) {
        const near = side * nose <= 0
        const alpha = near ? 1 : front * front

        place(c, (near ? nose : nose * 0.45) + side * 12, -32, () => {
          c.globalAlpha *= alpha
          oval(c, side * (near ? offset * 0.28 : 0), 7, 7, 4, '#f58e7069')
          if (asleep) line(c, 'M-4 0Q-1 3 4 0')
          else oval(c, 0, 0, 1.82, 3.16, '#462c23')

          line(c, 'M-5 -7q4 -4 8 -1', '#92552a', 1.6)
        })
      }

      if (front > 0.01)
        place(c, nose, -26, () => {
          c.globalAlpha *= front
          line(c, 'M0 0l2 3l-2 1', '#a86b44', 1.1)
        })

      place(c, nose * 0.69, -16, () =>
        line(c, `M-4 -1Q-1 ${2 - 6 * look} 3 0`, '#794633', 1.55),
      )

      // 鬓角跟随耳朵滑向后脑，正面只保留太阳穴边缘的两绺。
      for (const side of [-1, 1]) {
        if (side * nose >= 0) continue

        const depth = (-side * nose) / 32

        place(c, side * (23 - 23 * depth), 0, () => {
          c.scale(-side * depth, 1)
          wash(
            c,
            'M-37 -48Q-43 -35 -36 -32C-46 -27 -37 -17 -29 -20C-37 -12 -22 -4 -16 -10Q-14 -6 -7 -8Q-14 -13 -7 -18Q-1 -22 -4 -28Q4 -31 -1 -37Q7 -35 10 -49Z',
            '#ffe57e',
            '#f5b637',
            -43,
            -8,
            hair,
          )
          line(
            c,
            'M-34 -35Q-36 -27 -26 -26Q-19 -25 -18 -31M-33 -20Q-25 -17 -21 -22M-16 -12Q-21 -18 -13 -21M-7 -36q-5 4 -11 0',
            '#bd7628',
            1.28,
          )
          line(c, 'M-30 -32q1 4 7 3M-26 -16q2 3 6 2', '#fff6ad', 1.9)
        })
      }

      const part = nose * 0.56

      // 额前的碎发随分缝移向远侧，露出眉眼，两鬓仍覆盖到耳根。
      place(c, back * 0.6, 0, () => {
        wash(
          c,
          `M-35 -31Q-43 -32 -42 -41Q-39 -37 -35 -40C-48 -41 -46 -52 -40 -55Q-43 -49 -36 -49Q-42 -64 -26 -66C-37 -76 -22 -80 -17 -76Q-26 -76 -20 -71Q-10 -79 -1 -75Q-11 -84 -2 -87Q-4 -80 6 -80Q22 -82 25 -71Q34 -77 38 -68Q34 -71 30 -65Q43 -64 40 -53Q46 -53 46 -59Q49 -45 33 -46Q29 -43 31 -37Q${28 + part * 0.27} -41 ${24 + part * 0.25} -51Q${18 + part * 0.43} -43 ${9 + part * 0.6} -42Q${15 + part * 0.52} -47 ${10 + part * 0.65} -54Q${3 + part} -39 ${-10 + part} -42Q${-4 + part} -46 ${-7 + part} -54Q${-15 + part} -42 ${-22 + part * 0.68} -43C${-15 + part * 0.6} -32 ${-19 + part * 0.72} -27 ${-25 + part * 0.7} -30Q${-20 + part * 0.5} -33 ${-24 + part * 0.5} -38Q-25 -33 -30 -31Q-34 -24 -39 -26Q-35 -27 -35 -31Z`,
          '#fff09b',
          '#ffca42',
          -78,
          -32,
          hair,
        )
        line(
          c,
          'M-30 -60Q-11 -62 -6 -73M-18 -50Q-13 -58 -5 -59M14 -71Q26 -64 32 -67M17 -56Q22 -59 19 -64M-32 -50Q-34 -44 -27 -42',
          '#fff0a9',
          2.15,
        )
        line(
          c,
          'M-38 -57C-50 -59 -46 -68 -39 -65M-33 -49Q-33 -54 -29 -55Q-16 -55 -14 -63M-24 -72Q-20 -64 -12 -68M-7 -48Q-1 -49 2 -58M-3 -67Q8 -72 13 -79Q17 -86 24 -81M7 -77Q8 -66 24 -60Q38 -56 33 -51M34 -63Q44 -60 44 -53M-26 -40Q-26 -45 -20 -48M12 -54Q17 -52 16 -49',
          '#bc7731',
          1.12,
        )
      })
      for (const side of [-1, 1])
        place(c, earAt(nose, side), -25, () => {
          if (nose * side > 0) c.globalAlpha *= front * front

          c.scale(-side, 1)
          wash(c, 'M1 -5C-9 -13 -12 4 1 4', '#ffdfaf', '#ffc08c', -7, 5)
          line(c, 'M-4 -3l3 3', '#bf7a50', 1.1)
        })
    },
    1,
    tilt,
  )
}

export function traveller(
  { c, time }: Shot,
  x: number,
  y: number,
  size: number,
  pose: Pose = {},
) {
  const { look = 0, fall = 0, fold = 0, rest = 0 } = pose

  const motion = body(pose)

  const { near, far, step, hip, lean, face, front, shift, shoulders, turn } =
    motion

  const armPose = sleeves(pose, motion)
  const pelvisFace = glance(turn.hips).face

  place(
    c,
    x,
    y,
    () => {
      c.scale(pose.left ? -1 : 1, 1)

      const pelvis = hip - (hip - 34) * fold + 34 * Math.sin(rest * Math.PI)

      c.translate(-shift - 14 * fold - 61 * rest, -pelvis)

      const feet = pelvisFace < 0 ? [near, far] : [far, near]

      for (const foot of feet) {
        const x =
          foot.x * (1 - fold) + (foot === far ? 10 : 1) * fold + 61 * rest

        const ankle =
          pelvis - 21 - foot.lift - 13 * fold - 6 * Math.sin(fold * Math.PI)

        const toe = foot === far ? turn.far.face : turn.near.face

        leg(c, x, ankle, foot === feet[0] ? -1 : 1, pelvisFace, fold, rest, toe)
      }

      c.scale(shoulders, 1)

      const angle = lean - 0.38 * fold - 1.21 * rest

      c.rotate(angle)

      const drape = scarfDrape(turn.hips)

      if (Math.abs(drape) > 0.01)
        place(c, 0, 0, () => {
          c.scale(drape, 1)
          silk(c, time, fall, fold ? angle - 0.12 * fold : undefined)
        })
      if (pose.clap !== undefined)
        sleeve(c, 10 - 24 * pose.clap, 0.8 + 0.18 * pose.clap, 0)
      else
        place(c, 0, 0, () => {
          c.scale(armPose.sign, 1)
          sleeve(
            c,
            pose.holdingLines ? 17 - 34 * front : 17 + 9 * front,
            0.08 * Math.abs(face),
            -step * 0.01,
          )
        })

      place(c, 0, -71, () =>
        portrait(c, turn.head, look, pose.asleep ?? fall > 1.19),
      )
      wash(
        c,
        'M-27 -53Q-26 -68 -7 -71L11 -69Q26 -64 26 -47 L23 -19L33 11Q9 21 -34 11L-24 -20Z',
        '#d7de9b',
        '#91ab77',
        -68,
        14,
      )
      place(c, face * 13, 0, () => {
        c.scale(face < 0 ? -1 : 1, 1)
        line(c, 'M0 -58L0 -23L5 10 M-3 -53L-12 -45L-3 -34', '#6e7147', 1.4)
        for (const y of [-48, -37]) {
          oval(c, 5, y, 2.9, 3, '#855331')
          oval(c, 5, y - 1, 2, 2, '#ffdf76')
        }
      })
      wash(
        c,
        'M-25 -26Q-2 -21 24 -27 L25 -19 Q0 -12 -26 -18Z',
        '#e99058',
        '#b45f40',
        -26,
        -15,
      )
      wash(
        c,
        'M-26 -77Q-1 -66 25 -76L26 -61Q0 -54 -26 -62Z',
        '#ffdf83',
        '#efaf3e',
        -76,
        -58,
      )
      line(c, 'M-21 -71Q-8 -65 8 -67', '#fff4ac', 1.6)
      line(c, 'M-20 -58q9 5 26 1M-24 10q22 5 51 -2M-17 -16l-7 21', '#827847', 1)
      line(c, 'M-18 -22q16 2 28 0', '#fbb074', 1.25)
      c.scale(armPose.sign, 1)
      sleeve(c, armPose.x, armPose.reach, armPose.swing)
    },
    size,
    fall,
  )
}
