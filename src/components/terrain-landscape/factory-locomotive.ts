export type YardPoint = [number, number, number]

export function drawLocomotive(
  x: number,
  z: number,
  face: (corners: YardPoint[], shade?: number) => void,
  edge: (
    a: YardPoint,
    b: YardPoint,
    strength?: number,
    weight?: number,
  ) => void,
  box: (
    x: number,
    z: number,
    w: number,
    d: number,
    base: number,
    top: number,
  ) => void,
) {
  const p = (side: number, along: number, up: number): YardPoint => [
    x + side,
    z + along,
    up,
  ]

  // Work from the long hood toward the pilot so the short nose hides the cab sill.
  box(x - 0.79, z + 4.1, 1.58, 3.44, 0.78, 2.44)
  for (let along = 4.45; along < 7.4; along += 0.24)
    edge(p(-0.8, along, 1.35), p(-0.8, along, 2.22), 0.76, 0.82)

  box(x - 0.23, z + 4.65, 0.46, 0.5, 2.44, 3.65)

  box(x - 1.18, z + 2.18, 2.36, 2.14, 0.78, 3.35)
  face(
    [
      p(-1.18, 2.52, 2.25),
      p(-1.18, 3.96, 2.25),
      p(-1.18, 3.96, 3.09),
      p(-1.18, 2.52, 3.09),
    ],
    0.68,
  )
  for (const side of [-1, 1]) {
    face(
      [
        p(side * 0.1, 2.18, 2.23),
        p(side * 1.01, 2.18, 2.23),
        p(side * 0.94, 2.18, 3.1),
        p(side * 0.1, 2.18, 3.1),
      ],
      0.76,
    )
  }

  box(x - 1.3, z + 1.98, 2.6, 2.55, 3.35, 3.52)

  const hood: YardPoint[] = [
    p(-0.48, 0.22, 1.76),
    p(0.48, 0.22, 1.76),
    p(0.9, 0.86, 2.03),
    p(0.9, 2.18, 2.03),
    p(-0.9, 2.18, 2.03),
    p(-0.9, 0.86, 2.03),
  ]

  for (const [from, to, shade] of [
    [4, 5, 0.26],
    [5, 0, 0.19],
    [1, 2, 0.1],
    [0, 1, 0.22],
  ]) {
    const a = hood[from],
      b = hood[to]

    face([[a[0], a[1], 0.78], [b[0], b[1], 0.78], b, a], shade)
  }

  face(hood)

  // The pilot spans both rails, with a coupling below the striped beam.
  const pilot = [
    p(-1.26, 0, 0.33),
    p(1.26, 0, 0.33),
    p(1.13, 0.15, 0.87),
    p(-1.13, 0.15, 0.87),
  ]

  face(pilot, 0.38)
  box(x - 0.22, z - 0.32, 0.44, 0.35, 0.35, 0.58)
  for (const side of [-1, 1]) {
    face(
      [
        p(side * 0.22, 0.015, 0.39),
        p(side * 0.51, 0.015, 0.39),
        p(side * 1.06, 0.13, 0.81),
        p(side * 0.77, 0.13, 0.81),
      ],
      0.75,
    )
    edge(p(side * 1.08, 0.36, 0.78), p(side * 1.08, 0.36, 1.54), 0.9)
    edge(p(side * 1.08, 0.36, 1.54), p(side * 1.08, 2.2, 1.54), 0.9)
  }

  // Paired sealed-beam lamps sit in a dark housing on the short hood.
  face(
    [
      p(-0.41, 0.21, 1.32),
      p(0.41, 0.21, 1.32),
      p(0.41, 0.21, 1.74),
      p(-0.41, 0.21, 1.74),
    ],
    0.78,
  )
  for (const side of [-1, 1]) {
    const lamp = p(side * 0.19, 0.2, 1.53)
    const radius = 0.14

    face(
      Array.from({ length: 12 }, (_, i) => {
        const angle = (i * Math.PI) / 6

        return [
          lamp[0] + radius * Math.cos(angle),
          lamp[1],
          lamp[2] + radius * Math.sin(angle),
        ]
      }),
    )
  }
}
