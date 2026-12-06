import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'

export function slattedBench(name: string) {
  const p = new Part()

  for (const x of [-1.08, 0.91]) {
    p.box(x, -0.3, 0, 0.17, 0.61, 0.42)
    p.box(x, 0.19, 0.42, 0.12, 0.09, 0.51, 'k')
  }

  for (const y of [-0.31, -0.12, 0.07]) p.box(-1.36, y, 0.42, 2.72, 0.16, 0.07)

  for (const z of [0.65, 0.83]) p.box(-1.36, 0.19, z, 2.72, 0.07, 0.12)

  return p.build(name)
}

export function arrivalMap() {
  const p = new Part()

  for (const x of [-1.15, 1.04]) p.box(x, -0.07, 0, 0.11, 0.14, 2.07, 'k')

  p.box(-1.32, -0.1, 0.86, 2.64, 0.18, 1.3)
  p.box(-1.23, 0.082, 0.94, 2.46, 0.022, 1.12, 'g')
  for (const [x, z, w, h] of [
    [-1.02, 1.7, 0.44, 0.17],
    [-0.56, 1.41, 0.23, 0.42],
    [-0.18, 1.61, 0.55, 0.19],
    [0.49, 1.28, 0.38, 0.35],
    [-0.84, 1.15, 0.43, 0.12],
  ]) {
    p.box(x, 0.107, z, w, 0.024, h)
  }

  p.box(-1.02, 0.105, 1.34, 1.42, 0.023, 0.038, 'k')
  p.box(0.36, 0.105, 1.34, 0.04, 0.023, 0.54, 'k')
  p.box(-1.39, -0.18, 2.14, 2.78, 0.39, 0.1)

  return p.build('arrival-map')
}
