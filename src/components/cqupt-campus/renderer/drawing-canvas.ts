export type CampusCanvas = HTMLCanvasElement | OffscreenCanvas

export type GroundContext =
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export function drawingCanvas() {
  return typeof document === 'undefined'
    ? new OffscreenCanvas(1, 1)
    : document.createElement('canvas')
}
