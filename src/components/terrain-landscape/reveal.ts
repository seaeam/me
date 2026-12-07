import { noise } from './height'

export function revealedPainter(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  draw: (time: number, panX: number, panY: number, arrival: number) => void,
) {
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
