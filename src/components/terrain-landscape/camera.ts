export const landscapeNear = 1.7

export const landscapeFov = 50

export function footerBand(width: number, height = 0) {
  return Math.max(height, Math.min(820, Math.max(260, width * 0.52)))
}

export function focalLength(band: number, fov: number) {
  return band / (2 * Math.tan((fov * Math.PI) / 360))
}

export function landscapeCamera(panX: number, panY: number, basin = false) {
  return { x: panX * (basin ? 0.18 : 0.34), y: basin ? 0 : panY * 0.052 }
}
