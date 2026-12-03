import { noise, riverBank, riverCenter, smooth } from './height'
import { randomSource, type Terrain } from './scene'

type Row = Terrain['rows'][number]

export function sampleRidge(row: Row, column: number, cameraOffset: number) {
  const sample = (column + row.padding + cameraOffset) * row.sections
  const index = Math.floor(sample)
  const fraction = sample - index

  return row.field[index] + fraction * (row.field[index + 1] - row.field[index])
}

export function engravedPainter(
  ctx: CanvasRenderingContext2D,
  terrain: Terrain,
) {
  const { scene, width, height, focal, horizon, eye, rows, left, step, trees } =
    terrain

  const river = scene === 'canyon'
  const basin = scene === 'basin'
  const columns = rows[0].points.length
  const skyline = new Float32Array(columns)
  const outlineDepth = new Uint8Array(columns)
  const random = randomSource(20260812)

  const glints = Array.from({ length: river ? 130 : 0 }, () => {
    const z = 1.72 + random() ** 0.55 * 5.4

    return {
      z,
      x: riverCenter(z) + (random() * 2 - 1) * (0.55 + 0.08 * (z - 1.7)) * 0.92,
      length: 0.05 + 0.26 * random() ** 1.6,
      phase: random() * 2 * Math.PI,
    }
  })

  return (time: number, panX: number, panY: number) => {
    const cameraX = panX * (basin ? 0.18 : 0.34)
    const cameraY = basin ? 0 : panY * 0.052

    skyline.fill(height + 2)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = river ? '#211710' : '#13151b'
    ctx.lineWidth = basin ? 0.82 : 0.8

    for (let r = rows.length - 1; r >= 0; r--) {
      const row = rows[r]
      const scale = focal / row.distance
      const offset = (cameraX * scale) / step

      const depth =
        ((rows[0].distance - row.distance) /
          (rows[0].distance - rows[rows.length - 1].distance)) **
        0.9

      ctx.globalAlpha = (basin ? 0.04 : 0.05) + depth * (basin ? 0.48 : 0.5)
      ctx.beginPath()

      let previousY = 0
      let previousGap = NaN
      const waterRow = (rows.length - 1 - r) % 4 === 0

      for (let i = 0; i < columns; i++) {
        const x = left + i * step
        let y = sampleRidge(row, i, offset) + cameraY * scale

        let drawable = true

        if (river) {
          const wx = cameraX + (x - width / 2) / scale
          const water = 1 - riverBank(wx, row.distance)

          drawable = waterRow || water <= 0.88
          if (water > 0) {
            const long =
              noise(wx * 4.4 + time * 0.35, row.distance * 1.35 + time + 2.1) -
              0.5

            const short =
              noise(
                wx * 9.1 + time * 0.6,
                row.distance * 2.6 + time * 1.7 + 8.7,
              ) - 0.5

            y -=
              water *
              scale *
              (1 - smooth(1.7, 6.4, row.distance)) *
              (0.0034 * long + 0.0014 * short)
          }
        }

        const gap = drawable ? skyline[i] - y - 0.25 : NaN

        // 求本段与前坡的交点，让逐渐露出的线段沿坡面滑出。
        if (
          Number.isFinite(gap) &&
          Number.isFinite(previousGap) &&
          gap > 0 !== previousGap > 0
        ) {
          const t = previousGap / (previousGap - gap)
          const crossX = x - step + step * t
          const crossY = previousY + (y - previousY) * t

          if (gap > 0) ctx.moveTo(crossX, crossY)
          else ctx.lineTo(crossX, crossY)
        }
        if (gap > 0) {
          if (!Number.isFinite(previousGap)) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        if (y < skyline[i]) {
          skyline[i] = y
          outlineDepth[i] = Math.min(6, Math.floor((1 - depth) * 7))
        }

        previousY = y
        previousGap = gap
      }

      ctx.stroke()
    }

    // 山体外沿只补一条线，亮度跟随形成该段天际线的深度。
    for (let layer = 0; layer < 7; layer++) {
      ctx.beginPath()

      let active = false

      for (let i = 0; i < columns; i++) {
        if (outlineDepth[i] !== layer || skyline[i] > height) {
          active = false
          continue
        }
        if (active) ctx.lineTo(left + i * step, skyline[i])
        else ctx.moveTo(left + i * step, skyline[i])

        active = true
      }

      ctx.globalAlpha = 0.045 + 0.5 * (1 - layer / 6) ** 1.35
      ctx.stroke()
    }

    for (const tree of trees) {
      const scale = focal / tree.z
      const x = width / 2 + (tree.x - cameraX) * scale

      if (x < -12 || x > width + 12) continue

      const y = horizon + (eye + cameraY - tree.ground) * scale
      const h = tree.height * scale

      if (y - h > height) continue

      const w = tree.radius * scale

      ctx.beginPath()
      if (tree.crown) {
        const top = x + tree.lean * h

        ctx.moveTo(x - w * 0.14, y)
        ctx.lineTo(top - w * 0.14, y - h)
        ctx.lineTo(top + w * 0.14, y - h)
        ctx.lineTo(x + w * 0.14, y)
        ctx.closePath()
        ctx.moveTo(top + w, y - h)
        for (let j = 1; j <= 13; j++) {
          const a = (2 * Math.PI * j) / 13
          const r = w * tree.crown[j % tree.crown.length]

          ctx.lineTo(top + Math.cos(a) * r, y - h + Math.sin(a) * r * 0.86)
        }
      } else {
        const crown = (
          sign: number,
          level: number,
          widthFactor: number,
          elevation: number,
        ) => {
          ctx.lineTo(
            x +
              sign * w * (1.12 - level / 5) * widthFactor -
              h * elevation * tree.lean,
            y - h * elevation,
          )
        }

        ctx.moveTo(x, y)
        for (let j = 0; j < 5; j++) {
          crown(1, j, 1, j / 5)
          crown(1, j + 1, 1.42, (j + (j + 1) / 5) / 10)
          crown(1, j + 1, 1, (j + 1) / 25)
        }

        ctx.lineTo(x - tree.lean * h, y - h)
        for (let j = 4; j >= 0; j--) {
          crown(-1, j + 1, 1, (j + 1) / 25)
          crown(-1, j + 1, 1.42, (j + (j + 1) / 5) / 10)
          crown(-1, j, 1, j / 5)
        }
      }

      ctx.closePath()
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
      ctx.lineWidth = 0.55
      ctx.globalAlpha = 0.3 + 0.22 * Math.min(1, h / 55)
      ctx.stroke()
    }

    for (const glint of glints) {
      const scale = focal / glint.z
      const x = width / 2 + (glint.x - cameraX) * scale
      const y = horizon + (eye + cameraY) * scale
      const alpha = Math.sin(time * 0.85 + glint.phase)

      if (alpha < 0.45 || y > height) continue

      ctx.globalAlpha = (alpha - 0.45) * 0.58
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + glint.length * scale, y)
      ctx.stroke()
    }

    ctx.globalAlpha = 1
  }
}
