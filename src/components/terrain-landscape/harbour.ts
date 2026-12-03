import { randomSource, type Terrain } from './scene'
import type { waterCamera } from './water'

type Light = {
  x: number
  y: number
  z: number
  ink: number
  size: number
  dx?: number
  dy?: number
}

export function harbourSkyline({ width, height, focal, horizon }: Terrain) {
  const city: Light[] = []
  const bridge: Light[] = []
  const random = randomSource(407)
  const span = Math.min(width, height * 3.65)
  const unit = height / focal

  // 每枚窗点和缆索上的铆点都有固定的世界坐标。推进时楼侧和桥塔会错开。
  function point(u: number, altitude: number, z: number) {
    return { x: ((u - 0.5) * width * z) / focal, y: altitude * unit * z, z }
  }

  function edge(
    lights: Light[],
    a: ReturnType<typeof point>,
    b: ReturnType<typeof point>,
    spacing: number,
    ink: number,
  ) {
    const length =
      focal * Math.hypot(a.x / a.z - b.x / b.z, a.y / a.z - b.y / b.z)

    const steps = Math.max(1, Math.ceil(length / spacing))

    for (let i = 0; i < steps; i++) {
      const t = i / steps

      lights.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: a.z + (b.z - a.z) * t,
        ink: ink * (0.55 + 0.45 * random()),
        size: 0.58,
      })
    }
  }

  // 从左至右的楼顶高度、面宽、进深各异；屋顶的第三条棱伸向消失点。
  const buildings = [
    [0.016, 0.18, 0.037],
    [0.158, 0.2, 0.038],
    [0.281, 0.355, 0.036],
    [0.34, 0.24, 0.036],
    [0.398, 0.287, 0.044],
    [0.449, 0.23, 0.035],
    [0.508, 0.34, 0.055],
    [0.556, 0.21, 0.046],
    [0.626, 0.267, 0.04],
    [0.685, 0.245, 0.032],
    [0.761, 0.253, 0.049],
    [0.832, 0.2, 0.036],
    [0.908, 0.175, 0.051],
  ]

  for (const [center, top, breadth] of buildings) {
    const z = 168 + random() * 50
    const w = (breadth * span) / width
    const left = point(center - w * 0.5, top, z)
    const right = point(center + w * 0.5, top, z)
    const back = { ...right, z: z + 6 + random() * 6 }
    const rearLeft = { ...left, z: back.z }

    edge(city, left, right, 3.6, 0.47)
    edge(city, right, back, 2.1, 0.68)
    edge(city, left, rearLeft, 2.1, 0.55)
    edge(city, rearLeft, back, 4.1, 0.27)
    // 屋顶的斜棱在点阵里露出几小段连续的线。
    for (const corner of [left, right]) {
      const rear = corner === left ? rearLeft : back

      city.push({
        ...corner,
        ink: 0.63,
        size: 0.48,
        dx: corner.x * (z / rear.z - 1) * 0.52,
        dy: corner.y * (z / rear.z - 1) * 0.52,
      })
    }

    for (const corner of [left, right, back])
      edge(city, corner, { ...corner, y: 0 }, 3.7, 0.33)

    const columns = Math.max(3, Math.round((breadth * span) / 7))
    const floors = Math.max(5, Math.round((top * height) / 7))

    for (let floor = 1; floor < floors; floor++) {
      for (let col = 1; col <= columns; col++) {
        if (random() < 0.27) continue

        city.push({
          x: left.x + ((right.x - left.x) * col) / (columns + 1),
          y: (left.y * floor) / floors,
          z,
          size: 0.55,
          ink: 0.17 + random() * 0.34,
        })
      }

      for (let k = 1; k < 4; k++) {
        if (random() < 0.48) continue

        const side = center < 0.5 ? right : left

        city.push({
          x: side.x,
          y: (left.y * floor) / floors,
          z: z + ((back.z - z) * k) / 4,
          size: 0.5,
          ink: 0.18 + 0.24 * random(),
        })
      }
    }
  }

  for (const d of [110, 116]) {
    const pier = (u: number, h: number) => ({ ...point(u, h, 110), z: d })
    const towers = [0.12, 0.88]
    const crown = 0.44

    const sag = (u: number) => {
      const radius = Math.abs((u - 0.5) / 0.38)

      return radius <= 1
        ? 0.094 + (crown - 0.094) * radius ** 2
        : crown - 0.27 * (radius - 1) ** 0.8
    }

    const cable = (u: number) => pier(u, sag(u))

    for (let i = 0; i < 120; i++) {
      const u = -0.1 + i * 0.01

      edge(bridge, cable(u), cable(u + 0.01), 2.4, 0.66)
    }

    for (let i = 0; i <= 44; i++) {
      const u = -0.05 + i / 40

      edge(bridge, cable(u), pier(u, 0.025), 4, 0.26)
    }

    edge(bridge, pier(-0.1, 0.025), pier(1.1, 0.025), 2.4, 0.48)
    for (const u of towers) {
      const radius = (0.014 * span) / width

      for (const side of [-1, 1]) {
        const x = u + side * radius

        edge(bridge, pier(x, 0), pier(x, 0.53), 2.9, 0.61)
      }

      for (const h of [0.205, 0.348, crown, 0.473])
        edge(bridge, pier(u - radius, h), pier(u + radius, h), 2.35, 0.48)
    }
  }

  const reflections = city.filter((_, i) => i % 3 === 0)
  const layers = { city, bridge, reflection: reflections }

  return (
    ctx: CanvasRenderingContext2D,
    view: ReturnType<typeof waterCamera>,
    fade: number,
    layer: keyof typeof layers,
    time = 0,
  ) => {
    ctx.fillStyle = '#272a2a'
    ctx.strokeStyle = '#272a2a'
    for (const p of layers[layer]) {
      const scale = focal / (p.z + view.travel)
      const x = width / 2 + (p.x - view.side) * scale + view.heading
      const y = horizon + view.pitch + (view.eye - p.y) * scale

      if (layer === 'reflection') {
        const drift =
          Math.sin(p.y * 1.7 + time * 1.15) + 0.52 * Math.sin(p.x * 0.47 - time)

        const depth = p.y * scale

        ctx.globalAlpha = fade * p.ink * (0.21 + 0.08 * drift)
        ctx.fillRect(
          x + drift * depth * 0.12,
          y + depth * 1.85 + drift * 0.65,
          0.8,
          0.45,
        )
        continue
      }

      ctx.globalAlpha = fade * p.ink
      if (p.dx !== undefined && p.dy !== undefined) {
        ctx.lineWidth = p.size
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + p.dx * scale, y - p.dy * scale)
        ctx.stroke()
      } else ctx.fillRect(x, y, p.size, p.size)
    }
  }
}
