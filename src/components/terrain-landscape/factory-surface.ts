export type YardContext =
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export function factorySheet(width: number, height: number) {
  if (typeof document === 'undefined') return new OffscreenCanvas(width, height)

  const sheet = document.createElement('canvas')

  sheet.width = width
  sheet.height = height

  return sheet
}
