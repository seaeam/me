import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'
import { createNoise3D } from 'simplex-noise'
import { randomSource } from '@/components/terrain-landscape/scene'

const random = randomSource(612)
const noise = createNoise3D(random)
const tau = Math.PI * 2
const tilt = 0.43
const tiltCos = Math.cos(tilt)
const tiltSin = Math.sin(tilt)

const craters = [
  [0.52, -0.28, 0.81, 0.24],
  [-0.37, -0.55, 0.75, 0.18],
  [0.13, 0.57, 0.81, 0.16],
  [-0.63, 0.09, 0.77, 0.29],
  [0.74, 0.42, 0.52, 0.13],
]

function relief(x: number, y: number, z: number) {
  let height =
    1 +
    0.079 * noise(x * 1.9, y * 1.9, z * 1.9) +
    0.019 * noise(x * 5, y * 5, z * 5)

  for (const [cx, cy, cz, radius] of craters) {
    const d = Math.hypot(x - cx, y - cy, z - cz) / radius

    if (d < 1.5) {
      height += 0.047 * Math.exp(-((d - 1) ** 2) * 27)
      height -= 0.085 * Math.exp(-d * d * 2)
    }
  }

  return height
}

function surface(lat: number, lon: number) {
  const x = Math.cos(lat) * Math.sin(lon)
  const y = Math.sin(lat)
  const z = Math.cos(lat) * Math.cos(lon)
  const height = relief(x, y, z)
  const shade = 0.55 - x * 0.36 + y * 0.25 - z * 0.05

  return { x: x * height, y: y * height, z: z * height, height, shade }
}

// Latitude strokes share the very same relief as the scattered grains.
const rows = Array.from({ length: 93 }, (_, row) => {
  const lat = Math.PI * ((row + 0.5) / 93 - 0.5)
  const count = Math.round(245 * Math.cos(lat)) + 8

  return Array.from({ length: count + 1 }, (_, column) => {
    const lon = (tau * column) / count - Math.PI
    const warp = 0.17 * Math.sin(2 * lon + lat) * Math.cos(lat)
    const point = surface(lat + warp, lon)
    const shadow = point.shade + 1.8 * (1 - point.height)

    const stroke =
      row % 3 === 0 && Math.sin(lon * 5 + row * 0.19) + shadow * 2 > 0.37

    const grain = random() < 0.5 + 0.37 * (1 - shadow)

    return {
      ...point,
      jitterX: random() - 0.5,
      jitterY: random() - 0.5,
      stroke,
      grain,
      strength: Math.min(3, Math.max(0, Math.floor(shadow * 4))),
    }
  })
})

// Project a broken contour along each crater lip and inner wall.
const craterRims = craters.flatMap(([cx, cy, cz, radius]) => {
  const norm = Math.hypot(cx, cy, cz)
  const nx = cx / norm
  const ny = cy / norm
  const nz = cz / norm
  const horiz = Math.hypot(nx, nz)
  const ux = nz / horiz
  const uz = -nx / horiz

  return [0.72, 1, 1.12].map((rim) =>
    Array.from({ length: 85 }, (_, i) => {
      const a = (tau * i) / 84
      const d = radius * rim * (1 + 0.07 * Math.sin(3 * a + cx))
      const u = Math.cos(a) * d
      const v = Math.sin(a) * d
      const x = nx + ux * u + ny * uz * v
      const y = ny + horiz * v
      const z = nz + uz * u - ny * ux * v
      const length = Math.hypot(x, y, z)
      const scale = relief(x / length, y / length, z / length) / length

      return { x: x * scale, y: y * scale, z: z * scale }
    }),
  )
})

const meadows = Array.from({ length: 51 }, (_, i) => {
  const lat = -0.32 - random() * 1.08
  const lon = i % 5 ? (random() - 0.5) * 3.4 : -1.43 + random() * 0.28
  const root = surface(lat, lon)

  const blades = Array.from({ length: 5 + Math.floor(random() * 8) }, () => ({
    spacing: (random() - 0.5) * 0.13,
    lean: (random() - 0.46) * 0.14,
    height: 0.029 + random() ** 1.2 * 0.099,
    seed: random() < 0.18,
  }))

  return { root, blades }
})

function paintGrass(ctx: InkContext, r: number, yaw: number, night: boolean) {
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)

  ctx.save()
  ctx.rotate(-0.15)
  ctx.lineCap = 'round'
  for (const { root, blades } of meadows) {
    const z = root.z * cos - root.x * sin

    if (z * tiltCos - root.y * tiltSin < 0) continue

    const x = (root.x * cos + root.z * sin) * r
    const y = (root.y * tiltCos + z * tiltSin) * r * 0.91

    ctx.strokeStyle = night
      ? x > 0
        ? '#dbbc7d'
        : '#b1a37b'
      : x > 0
        ? '#a38c51'
        : '#847b54'
    ctx.fillStyle = night ? '#f9db9a' : '#a6864b'
    ctx.lineWidth = Math.max(0.52, r * 0.0063)
    ctx.globalAlpha = 0.83
    ctx.beginPath()
    for (const blade of blades) {
      const bx = x + blade.spacing * r
      const by = y + blade.spacing * x * 0.33
      const tx = bx + blade.lean * r + blade.height * x * 0.59
      const ty = by - blade.height * r

      ctx.moveTo(bx, by)
      ctx.quadraticCurveTo(
        bx + blade.height * x * 0.14,
        by - blade.height * r * 0.7,
        tx,
        ty,
      )
      if (blade.seed)
        ctx.fillRect(tx, ty, Math.max(0.7, r * 0.009), Math.max(0.9, r * 0.018))
    }

    ctx.stroke()
  }

  ctx.restore()
}

export function paintGlobe(
  ctx: InkContext,
  radius: number,
  yaw: number,
  paper: string,
  gold: string,
  shade: string,
  night: boolean,
) {
  ctx.save()
  ctx.rotate(-0.15)

  const rim = new Path2D()

  for (let i = 0; i <= 240; i++) {
    const a = (tau * i) / 240
    const x = Math.cos(a)
    const y = Math.sin(a)

    const r =
      radius *
      relief(
        x * Math.cos(yaw) - y * tiltSin * Math.sin(yaw),
        y * tiltCos,
        x * Math.sin(yaw) + y * tiltSin * Math.cos(yaw),
      )

    if (!i) rim.moveTo(x * r, y * r * 0.91)
    else rim.lineTo(x * r, y * r * 0.91)
  }

  rim.closePath()

  const light = ctx.createRadialGradient(
    radius * 0.72,
    -radius * 0.84,
    radius * 0.02,
    radius * 0.57,
    -radius * 0.7,
    radius * 1.81,
  )

  light.addColorStop(0, night ? '#ffdea1' : '#fffce1')
  light.addColorStop(0.19, night ? '#e7b978' : '#fff3cf')
  light.addColorStop(0.43, night ? '#aa8776' : '#fce4c4')
  light.addColorStop(0.54, night ? '#73718c' : '#f0dece')
  light.addColorStop(0.67, night ? '#4d617f' : '#e0dee1')
  light.addColorStop(0.83, night ? '#3e5670' : '#cddae1')
  light.addColorStop(1, night ? paper : '#bfccd6')
  ctx.fillStyle = light
  ctx.fill(rim)
  ctx.clip(rim)

  const dots = Array.from({ length: 4 }, () => new Path2D())
  const contours = new Path2D()
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)

  for (const row of rows) {
    let previousX = 0
    let previousY = 0
    let connected = false

    for (const p of row) {
      const z = p.z * cos - p.x * sin

      if (z * tiltCos - p.y * tiltSin <= 0) {
        connected = false
        continue
      }

      const x = radius * (p.x * cos + p.z * sin)
      const y = radius * (p.y * tiltCos + z * tiltSin) * 0.91

      if (p.grain) {
        const path = dots[p.strength]

        const px = x + p.jitterX * radius * 0.024
        const py = y + p.jitterY * radius * 0.019

        path.moveTo(px, py)
        path.lineTo(px + 0.19, py + 0.05)
      }

      if (p.stroke && connected) {
        contours.moveTo(previousX, previousY)
        contours.lineTo(x, y)
      }

      connected = p.stroke
      previousX = x
      previousY = y
    }
  }

  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(0.45, radius * 0.0063)
  ctx.strokeStyle = gold
  ctx.globalAlpha = 0.28
  ctx.stroke(contours)
  dots.forEach((path, strength) => {
    ctx.strokeStyle = strength > 1 ? shade : gold
    ctx.globalAlpha = 0.64 - strength * 0.1
    ctx.lineWidth = Math.max(0.65, radius * (0.0064 + 0.0019 * strength))
    ctx.stroke(path)
  })
  ctx.strokeStyle = shade
  ctx.lineWidth = Math.max(0.56, radius * 0.005)
  craterRims.forEach((rim, index) => {
    ctx.globalAlpha = index % 3 === 1 ? 0.38 : 0.18
    ctx.setLineDash(index % 3 === 1 ? [3, 1.4] : [0.6, 1.9])
    ctx.beginPath()
    for (const p of rim) {
      const x = radius * (p.x * cos + p.z * sin)

      const y =
        radius * (p.y * tiltCos + (p.z * cos - p.x * sin) * tiltSin) * 0.91

      ctx.lineTo(x, y)
    }

    ctx.stroke()
  })

  // Dawn grazes the upper-right slope, then breaks into the engraved rim.
  const sunlight = ctx.createLinearGradient(
    -radius * 0.3,
    radius * 0.35,
    radius * 0.9,
    -radius * 0.72,
  )

  sunlight.addColorStop(0, '#ffda9200')
  sunlight.addColorStop(0.6, '#ffda9200')
  sunlight.addColorStop(0.83, night ? '#ffe3a67d' : '#ffd18f8a')
  sunlight.addColorStop(1, night ? '#fff1cf' : '#fff8de')
  ctx.globalAlpha = 0.96
  ctx.setLineDash([])
  ctx.strokeStyle = sunlight
  ctx.lineWidth = radius * 0.039
  ctx.stroke(rim)

  ctx.globalAlpha = 0.77
  ctx.strokeStyle = gold
  ctx.lineWidth = 1
  ctx.setLineDash([2.5, 1.4, 0.7, 1.8])
  ctx.stroke(rim)
  ctx.restore()
  paintGrass(ctx, radius, yaw, night)
}
