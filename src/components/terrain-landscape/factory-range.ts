import { factorySheet, type YardContext } from './factory-surface'
import { sampleRidge } from './engraved'
import { groundHeight, smooth } from './height'

// The yard's vanishing point meets the foot of the range at this camera depth.
export const yardHorizonDepth = 4

export function* prepareYardRange(
  canvas: YardContext,
  width: number,
  height: number,
  horizon: number,
  visibleWidth: number,
  focal: number,
  ratio: number,
  inkScale: number,
) {
  const step = 6
  const left = (width - visibleWidth) / 2
  const columns = Math.ceil(visibleWidth / step) + 1
  const rim = new Float32Array(columns)

  const rowCount = 176

  const rows: Array<{
    field: Float32Array<ArrayBuffer>
    sections: number
    padding: number
    depth: number
    foot: number
    alpha: number
  }> = []

  for (let i = 0; i < rowCount; i++) {
    const t = i / (rowCount - 1)
    const z = 1.68 + 6.25 * t
    const depth = yardHorizonDepth + 6.25 * t
    const sections = 3
    const padding = Math.ceil((0.42 * focal) / (depth * step)) + 2

    const field = Float32Array.from(
      { length: (columns + 2 * padding) * sections },
      (_, j) => {
        const px = left + (j / sections - padding) * step
        const x = (px / width - 0.605) * z * 2.8 + 0.21 * (z - 4)
        const rock = groundHeight('basin', x + 0.41, z)
        const altitude = rock * (x < 0 ? 1.09 : 0.84) * smooth(1.65, 3.68, z)

        return horizon + height * (0.056 + ((0.2 - altitude) * 0.61) / z)
      },
    )

    const foot = horizon + height * (0.056 + ((0.2 - 0.11) * 0.61) / z)

    rows.push({ field, sections, padding, depth, foot, alpha: 0.51 - 0.23 * t })
    yield
  }

  const sheet = factorySheet(
    Math.ceil(visibleWidth * ratio),
    Math.ceil(height * ratio),
  )

  const ctx = sheet.getContext('2d')!

  ctx.setTransform(ratio, 0, 0, ratio, -left * ratio, 0)
  ctx.strokeStyle = '#34393a'
  ctx.lineWidth = 0.63 * Math.sqrt(inkScale)
  ctx.lineJoin = ctx.lineCap = 'round'

  let lastCameraX = Infinity,
    lastCameraY = Infinity

  function redraw(cameraX: number, cameraY: number) {
    ctx.clearRect(left, 0, visibleWidth, height)
    rim.fill(height * 2)
    for (const row of rows) {
      const offset = cameraX / (row.depth * step)
      const lift = cameraY / row.depth
      const foot = row.foot + lift

      ctx.globalAlpha = row.alpha
      ctx.beginPath()

      let lastY = 0,
        lastGap = 0

      for (let i = 0; i < columns; i++) {
        const x = left + i * step
        const y = sampleRidge(row, i, offset) + lift
        const gap = rim[i] - y - 0.26

        if (i > 0 && y < foot) {
          if (lastGap > 0 && gap > 0) {
            ctx.moveTo(x - step, lastY)
            ctx.lineTo(x, y)
          } else if (lastGap > 0 !== gap > 0) {
            const k = lastGap / (lastGap - gap)

            const crossX = x - step + k * step,
              crossY = lastY + (y - lastY) * k

            ctx.moveTo(
              lastGap > 0 ? x - step : crossX,
              lastGap > 0 ? lastY : crossY,
            )
            ctx.lineTo(gap > 0 ? x : crossX, gap > 0 ? y : crossY)
          }
        }

        rim[i] = Math.min(rim[i], y)
        lastY = y
        lastGap = gap
      }

      ctx.stroke()
    }
  }

  return (cameraX: number, cameraY: number) => {
    // Reuse the contours while only the train and sails are moving.
    if (
      Math.abs(cameraX - lastCameraX) + Math.abs(cameraY - lastCameraY) >
      (0.2 * yardHorizonDepth) / ratio
    ) {
      redraw(cameraX, cameraY)
      lastCameraX = cameraX
      lastCameraY = cameraY
    }

    canvas.globalAlpha = 1
    canvas.drawImage(sheet, left, 0, visibleWidth, height)
  }
}
