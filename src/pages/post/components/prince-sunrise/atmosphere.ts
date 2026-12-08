import {
  factorySheet,
  type YardContext,
} from '@/components/terrain-landscape/factory-surface'

// Overlapping lobes share a faint veil of scattered light between the shafts.
export function sunbeams(ctx: YardContext, dark: boolean) {
  const w = 560,
    h = 225

  const stamp = factorySheet(w, h),
    ink = stamp.getContext('2d')!

  const field = ink.createImageData(w, h)

  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x - w * 0.65,
        a = Math.atan2(dx, y + 2)

      const range = Math.hypot(dx / (w * 0.59), y / (h * 0.96))
      const fade = Math.max(0, 1 - range) ** 1.6 * Math.min(1, y / 12)

      const ray = (axis: number, width: number) =>
        Math.exp(-(((a - axis) / width) ** 2))

      const beam =
        0.07 * ray(-0.15, 1.16) +
        0.23 * ray(-1.18, 0.17) +
        0.43 * ray(-0.87, 0.19) +
        0.26 * ray(-0.49, 0.17) +
        0.28 * ray(0.87, 0.21) +
        0.16 * ray(1.18, 0.16)

      const i = (y * w + x) * 4

      field.data[i] = 255
      field.data[i + 1] = dark ? 220 : 214
      field.data[i + 2] = dark ? 165 : 150
      field.data[i + 3] = Math.round(216 * beam * fade)
    }

  ink.putImageData(field, 0, 0)
  ctx.drawImage(stamp, 0, 0)
}
