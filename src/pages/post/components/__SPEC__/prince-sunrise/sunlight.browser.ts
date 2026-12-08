// Measure the painted light before CSS animation changes its apparent strength.
export function checkDiffuseSunlight() {
  for (const palette of document.querySelectorAll('.prince-palette')) {
    const sheet = palette.querySelector<HTMLCanvasElement>(
      '[data-layer="sunbeams"]',
    )!

    // A worker-owned canvas can be sampled through a local copy.
    const sample = document.createElement('canvas')

    sample.width = sheet.width
    sample.height = sheet.height

    const ctx = sample.getContext('2d')!

    ctx.drawImage(sheet, 0, 0)

    const { data } = ctx.getImageData(0, 0, sheet.width, sheet.height)

    const arc = Array.from({ length: 141 }, (_, i) => {
      const angle = -1.4 + i * 0.02
      const x = Math.round(sheet.width * (0.65 + (80 / 560) * Math.sin(angle)))
      const y = Math.round(((sheet.height * 80) / 225) * Math.cos(angle))

      return data[(y * sheet.width + x) * 4 + 3]
    })

    const peak = Math.max(...arc)
    const center = arc.indexOf(peak)

    if (
      peak < 24 ||
      peak > 75 ||
      Math.min(arc[center - 5], arc[center + 5]) < peak * 0.6
    )
      throw new Error(
        'Light on the cloud tops must have a visible, soft shoulder',
      )
  }
}
