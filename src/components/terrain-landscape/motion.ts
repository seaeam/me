import { isWater, type Scene } from './scene'

const flyIn = [
  [0, 0],
  [0.125, 0.01],
  [0.25, 0.105],
  [0.33, 0.215],
  [0.385, 0.285],
  [0.47, 0.465],
  [0.585, 0.7],
  [0.7, 0.884],
  [0.805, 0.968],
  [0.9, 0.994],
  [1, 1],
]

function dollyPosition(t: number) {
  if (t <= 0 || t >= 1) return t

  const i = flyIn.findIndex(([time]) => time >= t) - 1
  const [start, a] = flyIn[i]
  const [end, b] = flyIn[i + 1]
  const u = (t - start) / (end - start)
  const before = flyIn[Math.max(0, i - 1)][1]
  const after = flyIn[Math.min(flyIn.length - 1, i + 2)][1]
  const m = (b - before) / 2
  const n = (after - a) / 2

  return Math.max(
    a,
    Math.min(
      b,
      a + u * (m + u * (3 * (b - a) - 2 * m - n + u * (2 * (a - b) + m + n))),
    ),
  )
}

export function terrainMotion() {
  let revealAge = 0
  let age = 0
  let idle = 0
  let drift = 1
  let phase = 0
  let aimX = 0
  let aimY = 0
  let panX = 0
  let panY = 0

  return {
    enter() {
      revealAge = 0
      idle = 0
    },
    point(x: number, y: number) {
      aimX = -x
      aimY = y
      idle = 0
    },
    advance(ms: number, scene: Scene = 'summit') {
      revealAge += ms
      age += ms
      idle += ms

      const frames = ms / (1000 / 60)
      const basin = scene === 'basin'
      const water = isWater(scene)
      const etched = !basin && !water

      drift += ((idle > 6000 && etched ? 0 : 1) - drift) * (1 - 0.98 ** frames)
      if (drift > 0.002) phase += ms * (basin ? 0.00008 : 0.00016)

      const follow = 1 - (basin ? 0.967 : 0.945) ** frames

      const sway = scene === 'harbour' ? 0 : drift

      panX += (aimX + Math.sin(phase) * 0.16 * sway - panX) * follow
      panY = basin
        ? 0
        : panY + (aimY + Math.cos(phase * 0.73) * 0.27 * sway - panY) * follow

      const t = Math.min(1, age / 2100)
      const arrival = water ? dollyPosition(t) : 1

      return {
        panX,
        panY,
        phase,
        arrival,
        reveal: water ? 1 : 1 - (1 - Math.min(1, revealAge / 2050)) ** 2.6,
      }
    },
  }
}
