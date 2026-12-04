// The animated WebGL layer shares the camera with this cached terrain drawing.
// Keep a margin around the visible area so following a walker can reuse it too.
export function paperLayer(grounds) {
  const paper = document.createElement('canvas')
  const ctx = paper.getContext('2d')
  const margin = 72
  let previous

  function draw(target, { width, height, ratio, x, y, zoom, ink }) {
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

  return { draw }
}
