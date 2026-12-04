// The animated WebGL layer shares the camera with this cached terrain drawing.
// Keep a margin around the visible area so following a walker can reuse it too.
function groundRaster(grounds) {
  const paper = document.createElement('canvas')
  const ctx = paper.getContext('2d')
  const margin = 72
  let previous

  return (target, { width, height, ratio, x, y, zoom }, ink) => {
    const fullWidth = Math.round((width + margin * 2) * ratio)
    const fullHeight = Math.round((height + margin * 2) * ratio)

    if (
      !previous ||
      previous.zoom !== zoom ||
      previous.ink !== ink ||
      previous.ratio !== ratio ||
      paper.width !== fullWidth ||
      paper.height !== fullHeight ||
      Math.abs(x - previous.x) > margin ||
      Math.abs(y - previous.y) > margin
    ) {
      paper.width = fullWidth
      paper.height = fullHeight
      previous = { x, y, zoom, ink, ratio }
      ctx.setTransform(
        ratio * zoom,
        0,
        0,
        ratio * zoom,
        (x + margin) * ratio,
        (y + margin) * ratio,
      )
      grounds.draw(ctx, zoom, ink)
    }

    target.drawImage(
      paper,
      x - previous.x - margin,
      y - previous.y - margin,
      paper.width / ratio,
      paper.height / ratio,
    )
  }
}

export function paperLayer(grounds, nightInk) {
  const daylight = groundRaster(grounds)
  const night = groundRaster(grounds)

  return {
    draw(target, view) {
      if (view.dusk < 1) daylight(target, view, view.ink)
      if (view.dusk <= 0) return

      const alpha = target.globalAlpha

      target.globalAlpha = alpha * view.dusk
      night(target, view, nightInk)
      target.globalAlpha = alpha
    },
  }
}
