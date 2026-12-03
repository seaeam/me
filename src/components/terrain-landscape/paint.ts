import { harbourSkyline } from './harbour'
import { engravedPainter } from './engraved'
import { noise, smooth } from './height'
import { isWater, type Terrain } from './scene'
import { waterCamera, waterSurface } from './water'

function coastPainter(ctx: CanvasRenderingContext2D, terrain: Terrain) {
  const { scene, width, height, step, left, focal, horizon, rows, stars } =
    terrain

  const blue = scene === 'tidal'
  const sea = waterSurface(terrain)
  const skyline = blue ? undefined : harbourSkyline(terrain)
  const bridgeRow = rows.findIndex((row) => row.distance < 110)
  const screenY = new Float32Array(rows[0].points.length)

  return (time: number, panX: number, panY: number, arrival: number) => {
    const view = waterCamera(focal, time, panX, panY, arrival, scene)
    const { travel, eye, side, heading, pitch } = view
    const fade = arrival === 1 ? 1 : smooth(0.26, 1, time)

    ctx.fillStyle = blue ? '#318eaf' : '#799199'
    for (const star of stars) {
      const x = star.x + heading
      const y = star.y + pitch + Math.sin(time * 0.18 + star.phase) * 0.9

      ctx.globalAlpha =
        (blue ? 0.28 : 0.13) * (0.7 + 0.3 * Math.sin(time * 0.48 + star.phase))
      ctx.fillRect(x, y, star.size, star.size)
      if (arrival < 1 && time < 1.05 && star.size > 0.8) {
        const warp = view.speed * (1 - smooth(0.55, 1.05, time)) * 0.19

        ctx.strokeStyle = blue ? '#409ec9' : '#879298'
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + (x - width / 2) * warp, y + (y - horizon) * warp)
        ctx.stroke()
      }
    }

    ctx.globalAlpha = fade
    skyline?.(ctx, view, fade, 'city')

    for (let r = 0; r < rows.length; r++) {
      if (r === bridgeRow) skyline?.(ctx, view, fade, 'bridge')

      const { distance, points, jitter, connected, z } = rows[r]
      const scale = focal / (distance + travel)
      const zoom = distance / (distance + travel)
      const x = width / 2 + (left - width / 2) * zoom - side * scale + heading
      const dx = step * zoom
      const shore = horizon + pitch + eye * scale
      const yOffset = horizon * (1 - zoom) + (eye - 1.7) * scale + pitch

      for (let i = 0; i < points.length; i++)
        screenY[i] = points[i] * zoom + yOffset

      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.moveTo(x + jitter[0] * dx, screenY[0])
      for (let i = 1; i < points.length; i++)
        ctx.lineTo(x + (i + jitter[i]) * dx, screenY[i])

      ctx.lineTo(x + (points.length - 1) * dx, height + 2)
      ctx.lineTo(x, height + 2)
      ctx.closePath()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'

      const color = blue ? (r % 5 < 3 ? '#376bc8' : '#189ebf') : '#313635'

      ctx.strokeStyle = color
      ctx.fillStyle = color
      ctx.globalAlpha =
        fade *
        (blue
          ? 0.37 + 0.38 * z
          : 0.18 +
            0.64 * smooth(0, height * 0.15, shore - Math.min(...screenY)))
      ctx.lineWidth = 0.65
      ctx.beginPath()
      for (let i = 1; i < points.length; i++) {
        const px = x + (i + jitter[i]) * dx

        if (shore - screenY[i] < 0.9) continue
        if (connected[i - 1]) {
          ctx.moveTo(x + (i - 1 + jitter[i - 1]) * dx, screenY[i - 1])
          ctx.lineTo(px, screenY[i])
        }

        ctx.fillRect(px, screenY[i], 0.62, 0.62)
      }

      ctx.stroke()
    }

    ctx.globalAlpha = fade
    ctx.fillStyle = blue ? 'rgba(35,139,196,.32)' : 'rgba(104,120,125,.25)'
    for (let r = 0; r < rows.length; r += 2) {
      const { distance, points, jitter } = rows[r]
      const scale = focal / (distance + travel)
      const zoom = distance / (distance + travel)
      const shore = horizon + pitch + eye * scale

      for (let i = r % 3; i < points.length; i += 2) {
        const relief = (horizon + (1.7 * focal) / distance - points[i]) * zoom

        if (relief < 2) continue

        const wave =
          Math.sin(distance * 0.35 + time * 1.15) * 0.22 +
          Math.sin(i * 0.62 - time * 0.8) * 0.14

        const x =
          width / 2 +
          (left + (i + jitter[i]) * step - width / 2) * zoom -
          side * scale +
          heading

        ctx.fillRect(
          x + wave * scale * 0.55,
          shore + relief * 0.92 + wave * scale * 0.1,
          0.85,
          0.65,
        )
      }
    }

    skyline?.(ctx, view, fade, 'reflection', time)
    sea(ctx, time, view, arrival)
  }
}

export function terrainPainter(
  ctx: CanvasRenderingContext2D,
  terrain: Terrain,
) {
  const { scene, width, height } = terrain

  const draw = isWater(scene)
    ? coastPainter(ctx, terrain)
    : engravedPainter(ctx, terrain)

  const tile = 7
  const columns = Math.ceil(width / tile)
  const rows = Math.ceil(height / tile)

  const grain = Float32Array.from({ length: rows * columns }, (_, i) => {
    const x = i % columns,
      y = Math.floor(i / columns)

    return (
      0.42 * noise(x * 0.115, y * 0.115) +
      0.24 * noise(x * 0.46 + 31.5, y * 0.46 + 9.1) +
      0.34 * noise(x + 977, y + 311)
    )
  })

  return (
    time: number,
    panX: number,
    panY: number,
    reveal: number,
    arrival = 1,
  ) => {
    ctx.clearRect(0, 0, width, height)
    if (reveal === 0) return

    ctx.save()
    draw(time, panX, panY, arrival)
    if (reveal < 1) {
      const front = reveal * 1.255
      const start = Math.max(0, Math.floor(((front - 0.255) * width) / tile))
      const end = Math.min(columns, Math.ceil((front * width) / tile))

      ctx.clearRect(end * tile, 0, width - end * tile, height)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = '#000'
      for (let y = 0; y < rows; y++) {
        for (let x = start; x < end; x++) {
          const distance =
            front - grain[y * columns + x] * 0.2 - ((x + 0.5) * tile) / width

          const visible = Math.max(
            0,
            Math.min(1, Math.ceil((distance / 0.055) * 3) / 3),
          )

          if (visible === 1) continue

          ctx.globalAlpha = 1 - visible
          ctx.fillRect(x * tile, y * tile, tile, tile)
        }
      }
    }

    ctx.restore()
  }
}
