import { smooth } from './height'

// 远岸的噪声在三维值噪声的固定截面上取样。
function hash(x: number, y: number, z: number) {
  const n = Math.sin(127.1 * x + 311.7 * y + 74.7 * z) * 43758.5453

  return n - Math.floor(n)
}

// 海面索引取三维噪声的 y=0 切面；格点坐标固定，浪高变化时断口不会平移。
function waterNoise(x: number, z: number) {
  const col = Math.floor(x)
  const row = Math.floor(z)
  const u = smooth(0, 1, x - col)
  const v = smooth(0, 1, z - row)
  const near = (1 - u) * hash(col, 0, row) + u * hash(col + 1, 0, row)
  const far = (1 - u) * hash(col, 0, row + 1) + u * hash(col + 1, 0, row + 1)

  return near + v * (far - near)
}

export function harbourLineAt(worldX: number, depth: number) {
  const x = worldX * 0.085 + 11.3
  const z = 5.7 - depth * 0.085

  return (
    0.55 * waterNoise(x, z) +
      0.28 * waterNoise(x * 2.1, z * 2.1) +
      0.17 * waterNoise(x * 4.3, z * 4.3) <
    0.42
  )
}

export function coastNoise(x: number, y: number) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const a = smooth(0, 1, x - ix)
  const b = smooth(0, 1, y - iy)
  const c = 0.37 ** 2 * (3 - 2 * 0.37)
  let sum = 0

  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) {
      const weight = (dx ? a : 1 - a) * (dy ? b : 1 - b)

      sum +=
        weight *
        ((1 - c) * hash(ix + dx, iy + dy, 0) + c * hash(ix + dx, iy + dy, 1))
    }
  }

  return sum
}

export function coastHeight(x: number, depth: number) {
  const rise = smooth(50, 92, depth)

  if (!rise) return 0

  const z = -depth
  const warp = 22
  const u = x + warp * (coastNoise(x * 0.006 + 3.1, z * 0.006 - 1.7) - 0.5)
  const v = z + warp * (coastNoise(x * 0.006 - 2.3, z * 0.006 + 5.9) - 0.5)
  let frequency = 0.0062
  let weight = 1
  let total = 0
  let ridge = 0

  for (let i = 0; i < 5; i++) {
    ridge +=
      weight *
      (1 - Math.abs(2 * coastNoise(u * frequency, v * frequency) - 1)) ** 2
    total += weight
    weight *= 0.52
    frequency *= 2.03
  }

  const range = 0.22 + 1.25 * coastNoise(x * 0.0029 + 11, z * 0.0029 - 4)

  return (
    72 *
    (ridge / total) ** 1.5 *
    range *
    rise *
    (0.72 + 0.55 * smooth(60, 210, depth))
  )
}

// 岸线的横向位置按全景构图取样，纵深决定哪些剖面露出水面。
const shore = [
  [0.075, 0.208, 0.222, 86, 39],
  [0.69, 0.062, 0.048, 112, 28],
  [0.916, 0.066, 0.079, 104, 36],
]

export function harbourIsland(u: number, depth: number) {
  let relief = 0

  for (const [center, radius, height, distance, length] of shore) {
    const z = (depth - distance) / length
    const x = (u - center) / radius + 0.13 * z
    const footprint = Math.max(0, 1 - z * z)
    const flank = x < 0 ? -x * 1.3 : x
    const profile = 1 - smooth(0.05, 1, flank)

    relief += height * profile * footprint
  }

  if (!relief) return 0

  const crags = coastNoise(u * 72, depth * 0.075) - 0.5
  const steps = coastNoise(u * 183, depth * 0.16) - 0.5

  // 窄岩阶在相邻剖面上错开，突出左岸沿海伸出的台地。
  const ledges = Math.floor(
    4 * coastNoise(u * 49 + depth * 0.007, depth * 0.029),
  )

  return relief * (0.94 + 0.22 * crags + 0.09 * steps + 0.035 * ledges)
}
