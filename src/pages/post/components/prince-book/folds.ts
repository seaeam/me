import { bindingPose } from './binding'

export function hingeRise(turn: number) {
  return Math.sin(Math.PI * turn * 0.5) ** 2
}

export function lift(t: number, index: number) {
  const { turns } = bindingPose(t)

  return hingeRise(turns[index + 1] - (turns[index + 2] ?? 0))
}

// In the bisector frame the glued edges are (±span,0,run). Their
// component along the centre rib is cancelled by the offset along the gutter.
export function linkage(left: number, right: number, rake: number) {
  const half = ((left - right) * Math.PI) / 2
  const run = Math.cos(half)
  const beta = Math.atan(rake * run)

  return {
    yaw: ((1 - left - right) * Math.PI) / 2,
    span: Math.sin(half),
    run,
    rise: Math.cos(beta),
    slant: Math.sin(beta),
  }
}
