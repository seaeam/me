import { landscapeCamera } from './camera'
import { noise, riverBank, riverCenter, smooth } from './height'
import { randomSource, type Terrain } from './scene'

type Row = Terrain['rows'][number]

function traceCrown(
  ctx: CanvasRenderingContext2D,
  rim: number[],
  x: number,
  y: number,
  rx: number,
  ry: number,
  start = 0,
  end = rim.length,
) {
  for (let i = start; i <= end; i++) {
    const angle = (2 * Math.PI * i) / rim.length
    const r = rim[i % rim.length]
    const px = x + Math.cos(angle) * rx * r
    const py = y + Math.sin(angle) * ry * r

    if (i === start) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
}

export function sampleRidge(
  row: Pick<Row, 'field' | 'sections' | 'padding'>,
  column: number,
  cameraOffset: number,
) {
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
  const { compactRiver, pixelRatio } = terrain
  const pixel = 1 / pixelRatio
  const waterRim = compactRiver ? new Uint8Array(columns) : undefined
  const banks = new Map<number, Float32Array>()

  const treeBanks = compactRiver
    ? trees.map((tree) => {
        const index = rows.findIndex((row) => row.distance < tree.z)

        if (index < 0) return
        if (!banks.has(index)) banks.set(index, new Float32Array(columns))

        return banks.get(index)!
      })
    : []

  const random = randomSource(compactRiver ? 20260819 : 20260812)

  const glints: { x: number; z: number; length: number; variation: number }[] =
    []

  for (let i = 0; river && i < 130; i++) {
    const z = 1.72 + random() ** 0.55 * 5.4

    const x =
      riverCenter(z) + (random() * 2 - 1) * (0.55 + 0.08 * (z - 1.7)) * 0.92

    if (compactRiver && Math.abs((x * focal) / z) > width * 0.51) continue

    glints.push({
      x,
      z,
      length: 0.05 + 0.26 * random() ** 1.6,
      variation: random(),
    })
  }

  return (time: number, panX: number, panY: number) => {
    const { x: cameraX, y: cameraY } = landscapeCamera(panX, panY, basin)

    skyline.fill(height + 2)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = river ? '#211710' : '#13151b'
    ctx.lineWidth = compactRiver ? Math.max(pixel, 0.8) : basin ? 0.82 : 0.8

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
        let inChannel = false

        if (river) {
          const wx = cameraX + (x - width / 2) / scale
          const water = 1 - riverBank(wx, row.distance)

          inChannel = water > 0.88
          drawable = waterRow || !inChannel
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
          if (waterRim) waterRim[i] = Number(inChannel)
        }

        previousY = y
        previousGap = gap
      }

      ctx.stroke()
      banks.get(r)?.set(skyline)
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

    for (const [index, tree] of trees.entries()) {
      const scale = focal / tree.z
      const x = width / 2 + (tree.x - cameraX) * scale

      if (x < -12 || x > width + 12) continue

      const y = horizon + (eye + cameraY - tree.ground) * scale
      const h = tree.height * scale

      const w = tree.radius * scale
      const topY = y - h - (tree.crown ? w : 0)

      if (topY > height) continue

      if (compactRiver && (tree.crown ? w < 1.6 * pixel : h < 2 * pixel))
        continue

      // 只裁切树冠宽度内的近岸轮廓；镜头移动时使用这一帧的坡面。
      const bank = treeBanks[index]
      let clipped = false

      if (bank) {
        const reach = w * 1.6 + h * Math.abs(tree.lean) + 1
        const start = Math.max(0, Math.floor((x - reach - left) / step))
        const end = Math.min(columns - 1, Math.ceil((x + reach - left) / step))
        const rim = bank.subarray(start, end + 1)

        if (topY > Math.max(...rim) + pixel) continue
        if (y > Math.min(...rim)) {
          clipped = true
          ctx.save()
          ctx.beginPath()
          ctx.moveTo(left + start * step, 0)
          ctx.lineTo(left + end * step, 0)
          for (let j = end; j >= start; j--)
            ctx.lineTo(left + j * step, bank[j])

          ctx.closePath()
          ctx.clip()
        }
      }

      ctx.beginPath()
      if (tree.crown) {
        const top = x + tree.lean * h
        const trunkTop = y - h + (compactRiver ? w * 0.85 * tree.crown[3] : 0)

        ctx.moveTo(x - w * 0.14, y)
        ctx.lineTo(top - w * 0.14, trunkTop)
        ctx.lineTo(top + w * 0.14, trunkTop)
        ctx.lineTo(x + w * 0.14, y)
        ctx.closePath()
        traceCrown(ctx, tree.crown, top, y - h, w, w * 0.86)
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
      ctx.lineWidth = compactRiver
        ? Math.max(pixel, tree.crown ? 0.5 : 0.55)
        : 0.55
      ctx.globalAlpha = compactRiver
        ? (tree.crown ? 0.38 : 0.36) +
          0.26 * Math.min(1, tree.crown ? w / (40 * pixel) : h / (110 * pixel))
        : 0.3 + 0.22 * Math.min(1, h / 55)
      ctx.stroke()
      if (compactRiver && tree.crown && w > 7 * pixel) {
        const top = x + tree.lean * h

        ctx.lineWidth = Math.max(pixel, 0.4)
        ctx.beginPath()
        traceCrown(
          ctx,
          tree.crown,
          top,
          y - h + w * 0.16,
          w * 0.6,
          w * 0.42,
          1,
          6,
        )
        ctx.globalAlpha = 0.2
        ctx.stroke()
        ctx.beginPath()
        traceCrown(
          ctx,
          tree.crown,
          top,
          y - h - w * 0.2,
          w * 0.44,
          w * 0.3,
          1,
          6,
        )
        ctx.globalAlpha = 0.16
        ctx.stroke()
      }
      if (clipped) ctx.restore()
    }

    for (const glint of glints) {
      const scale = focal / glint.z
      const x = width / 2 + (glint.x - cameraX) * scale
      const y = horizon + (eye + cameraY) * scale

      if (y > height) continue

      let start = x

      if (waterRim) {
        const column = Math.round((x - left) / step)

        if (!waterRim[column] || y > skyline[column] + 3 * pixel) continue

        start -= (glint.length * scale) / 2
        ctx.lineWidth = Math.max(pixel, 0.85)
        ctx.globalAlpha = 0.4 + 0.5 * glint.variation
      } else {
        const alpha = Math.sin(time * 0.85 + glint.variation * 2 * Math.PI)

        if (alpha < 0.45) continue

        ctx.globalAlpha = (alpha - 0.45) * 0.58
      }

      ctx.beginPath()
      ctx.moveTo(start, y)
      ctx.lineTo(start + glint.length * scale, y)
      ctx.stroke()
    }

    ctx.globalAlpha = 1
  }
}
