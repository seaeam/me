export type Land = 'summit' | 'basin' | 'canyon'

export function smooth(lo: number, hi: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - lo) / (hi - lo)))

  return t * t * (3 - 2 * t)
}

function lattice(x: number, z: number) {
  const key = Math.imul(x, 374761393) ^ Math.imul(z, 668265263)
  const mixed = Math.imul(key ^ (key >>> 13), 1274126177)

  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296
}

export function noise(x: number, z: number) {
  const i = Math.floor(x)
  const j = Math.floor(z)
  const u = smooth(0, 1, x - i)
  const v = smooth(0, 1, z - j)
  const north = (1 - u) * lattice(i, j) + u * lattice(i + 1, j)
  const south = (1 - u) * lattice(i, j + 1) + u * lattice(i + 1, j + 1)

  return north + v * (south - north)
}

const ranges: Record<Land, number[][]> = {
  summit: [
    [1.15, 4.3, 1.7, 2.15, 1.1, 1],
    [-1.95, 4.7, 1.85, 2.25, 0.8, 1.1],
    [-0.3, 5.55, 1.4, 1.9, 0.71, 1.15],
    [3.45, 5.05, 1.7, 2.1, 0.78, 1.1],
    [-4.15, 5.3, 1.75, 2.15, 0.68, 1.15],
    [6.1, 6.05, 2.05, 2.35, 0.66, 1.2],
    [-6.9, 6.25, 2.1, 2.35, 0.63, 1.2],
    [2.3, 7.55, 2.25, 2.65, 0.55, 1.3],
    [-2.7, 8.05, 2.35, 2.75, 0.5, 1.3],
    [8.8, 7.85, 2.55, 2.85, 0.51, 1.3],
    [-9.4, 8.4, 2.6, 2.9, 0.46, 1.35],
    [0.9, 10.1, 2.9, 3.1, 0.4, 1.4],
    [-6.2, 10.6, 3, 3.2, 0.36, 1.4],
    [7.4, 11, 3.1, 3.2, 0.34, 1.4],
  ],
  basin: [
    [-3.25, 3.75, 2.55, 2.25, 2.05, 1.05],
    [3.35, 3.9, 2.65, 2.35, 2.12, 1.05],
    [-6.7, 5.75, 3.4, 2.9, 1.58, 1.12],
    [6.85, 5.95, 3.45, 2.95, 1.62, 1.12],
    [-10.2, 8.4, 4.4, 3.55, 1.32, 1.2],
    [10.4, 8.65, 4.5, 3.6, 1.36, 1.2],
    [-14.6, 11.35, 5.4, 3.9, 1.05, 1.3],
    [14.9, 11.45, 5.4, 3.9, 1.08, 1.3],
  ],
  canyon: [
    [4.5, 5.4, 2, 2.2, 1.26, 1.05],
    [-4.6, 5.9, 2.1, 2.3, 1.12, 1.05],
    [8.6, 7, 2.5, 2.6, 0.96, 1.15],
    [-9.2, 7.4, 2.6, 2.7, 0.9, 1.15],
    [1.5, 9, 3, 3, 0.74, 1.25],
    [-2.4, 10.6, 3.2, 3.2, 0.64, 1.3],
    [12.6, 9.8, 3.2, 3.1, 0.68, 1.25],
    [-13.6, 10.2, 3.2, 3.1, 0.64, 1.25],
  ],
}

export function riverCenter(z: number) {
  const d = z - 1.7

  return (
    0.9 * Math.sin(d * 0.62) +
    1.3 * (Math.sin(d * 0.26 + 0.35) - Math.sin(0.35))
  )
}

export function riverBank(x: number, z: number) {
  const width = 0.55 + 0.08 * (z - 1.7)

  return smooth(width, width + 0.6, Math.abs(x - riverCenter(z)))
}

export function groundHeight(scene: Land, x: number, z: number) {
  const basin = scene === 'basin'
  const bank = scene === 'canyon' ? riverBank(x, z) : 1

  if (bank === 0) return 0

  let mass = 0

  for (const peak of ranges[scene]) {
    const u = (x - peak[0]) / peak[2]
    const v = (z - peak[1]) / peak[3]
    const r = 1 - u * u - v * v

    if (r > 0) mass += peak[4] * r ** peak[5]
  }

  let ridge = 0
  let weight = 1
  let frequency = 1
  let sum = 0

  for (let octave = 0; octave < 5; octave++) {
    const sample = noise(
      x * (basin ? 0.92 : 0.94) * frequency + 13.7,
      z * (basin ? 0.62 : 0.64) * frequency + 4.3,
    )

    ridge += weight * (1 - Math.abs(2 * sample - 1)) ** (basin ? 1.28 : 1.25)
    sum += weight
    weight *= 0.52
    frequency *= 2.03
  }

  ridge /= sum

  if (basin) {
    const edge = smooth(0.6 + z * 0.035, 2.75 + z * 0.12, Math.abs(x))
    const rise = smooth(1.9, 4.1, z)

    const slopes =
      mass * (0.42 + 0.88 * ridge ** 1.68) +
      0.3 * ridge * ridge * rise +
      edge ** 1.45 * (0.12 + 0.16 * rise)

    return slopes * (0.08 + 0.92 * edge) * (1 - 0.2 * smooth(8.5, 14, z))
  }

  if (scene === 'canyon') {
    const ripple =
      0.019 * noise(x * 6.8 + 21.7, z * 4.2 + 33.1) ** 2 +
      0.007 * noise(x * 15 + 8.9, z * 9.4 + 12.2) ** 2

    const slopes =
      mass * (0.32 + 0.86 * ridge ** 1.35) * smooth(2.5, 4.6, z) +
      ridge ** 2 * 0.22 * (0.1 + 0.9 * smooth(2.2, 5.2, z)) +
      ripple * (1 - smooth(1.9, 4.4, z))

    return (
      bank *
      (slopes * (1 - 0.15 * smooth(8, 13.5, z)) +
        0.13 * (1 - smooth(1.7, 5.6, z)))
    )
  }

  const lowland =
    0.03 * noise(x * 7.4 + 71.3, z * 4.6 + 17.1) ** 2 +
    0.011 * noise(x * 17 + 5.9, z * 11 + 44.2) ** 2

  const slopes =
    mass * (0.34 + 0.92 * ridge ** 1.62) * smooth(1.95, 3.9, z) +
    ridge ** 2 * 0.26 * (0.11 + 0.89 * smooth(1.8, 4.4, z)) +
    lowland * (1 - smooth(1.75, 4.1, z))

  return slopes * (1 - 0.16 * smooth(7.5, 13.5, z))
}
