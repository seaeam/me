import { courtAxes } from './court'
import { grid } from './model'
import { path, subdivide } from './projection'

function trace(ctx, shape, color, width) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke(shape)
}

function makeField(field, ground, elevated) {
  const commands = []
  const baskets = new Path2D()
  const { ab, bc, columns, rows, point } = courtAxes(field.frame)

  function strip(points, fill, stroke = false) {
    const coords = points.map(([u, v]) => point(u, v))

    const shape = path([subdivide(coords).map(ground)], !stroke)

    commands.push({ shape, color: fill, stroke })
  }

  const rect = (x, y, w, h, color, line = false) =>
    strip(
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
        [x, y],
      ],
      color,
      line,
    )

  const turf = field.use.includes('soccer')
  const pool = field.use === 'swimming'

  const outline = path([subdivide(field.rings[0]).map(ground)])

  rect(0, 0, 1, 1, pool ? 'sea' : 'road')

  const chalk = 'line'

  if (turf) {
    // Both major grounds include a track. Oval lanes frame a striped pitch.
    const ratio = Math.min(ab, bc) / Math.max(ab, bc)

    for (let lane = 0; lane < 7; lane++) {
      const r = 0.46 - lane * 0.011
      const points = []

      for (const [center, start] of [
        [1 - 0.48 * ratio, -Math.PI / 2],
        [0.48 * ratio, Math.PI / 2],
      ]) {
        for (let i = 0; i <= 24; i++) {
          const t = start + (i * Math.PI) / 24

          points.push([center + Math.cos(t) * r * ratio, 0.5 + Math.sin(t) * r])
        }
      }

      points.push(points[0])
      strip(points, chalk, true)
    }

    for (let i = 0; i < 10; i++)
      rect(0.17 + 0.066 * i, 0.22, 0.066, 0.56, i % 2 ? 'grass' : 'ground')

    rect(0.17, 0.22, 0.66, 0.56, chalk, true)
    strip(
      [
        [0.5, 0.22],
        [0.5, 0.78],
      ],
      chalk,
      true,
    )
    for (const x of [0.17, 0.74]) rect(x, 0.36, 0.09, 0.28, chalk, true)

    strip(
      Array.from({ length: 33 }, (_, i) => [
        0.5 + 0.085 * ratio * Math.cos((i * Math.PI) / 16),
        0.5 + 0.085 * Math.sin((i * Math.PI) / 16),
      ]),
      chalk,
      true,
    )
  } else if (pool) {
    for (let i = 1; i < 8; i++)
      strip(
        [
          [0.07, i / 8],
          [0.93, i / 8],
        ],
        chalk,
        true,
      )
  } else {
    const cols = columns

    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const x = (i + 0.05) / cols,
          y = (j + 0.08) / rows,
          w = 0.9 / cols,
          h = 0.84 / rows

        rect(x, y, w, h, 'ground')
        rect(x, y, w, h, chalk, true)
        strip(
          [
            [x + w / 2, y],
            [x + w / 2, y + h],
          ],
          chalk,
          true,
        )
        if (field.use === 'tennis') {
          rect(x + w * 0.21, y + h * 0.12, w * 0.58, h * 0.76, chalk, true)
          strip(
            [
              [x + w * 0.21, y + h * 0.5],
              [x + w * 0.79, y + h * 0.5],
            ],
            chalk,
            true,
          )
        } else {
          for (const [end, direction] of [
            [0.1, -1],
            [0.9, 1],
          ]) {
            const xy = (u, v) => point((i + u) / cols, (j + v) / rows)
            const pole = xy(end + direction * 0.035, 0.5)
            const rim = xy(end, 0.5)
            const up = elevated(pole, 3.4)

            baskets.moveTo(...ground(pole))
            baskets.lineTo(...up)

            const corners = [
              [-0.045, 2.9],
              [0.045, 2.9],
              [0.045, 3.9],
              [-0.045, 3.9],
            ]

            const board = corners.map(([v, h]) =>
              elevated(xy(end + direction * 0.012, 0.5 + v), h),
            )

            baskets.addPath(path([board]))

            const hoop = Array.from({ length: 17 }, (_, k) => {
              const angle = (k * Math.PI) / 8

              return elevated(
                [
                  rim[0] + 0.24 * Math.cos(angle),
                  rim[1] + 0.24 * Math.sin(angle),
                ],
                3.05,
              )
            })

            baskets.addPath(path([hoop]))
          }

          const circle = Array.from({ length: 25 }, (_, k) => [
            x + w * (0.5 + 0.07 * Math.cos((k * Math.PI) / 12)),
            y + h * (0.5 + 0.13 * Math.sin((k * Math.PI) / 12)),
          ])

          strip(circle, chalk, true)
          for (const dx of [0, 0.83])
            rect(x + w * dx, y + h * 0.34, w * 0.17, h * 0.32, chalk, true)
        }
      }
  }

  return (ctx, zoom, ink) => {
    ctx.save()
    ctx.clip(outline)
    for (const { shape, color, stroke } of commands) {
      if (stroke) trace(ctx, shape, ink[color], Math.min(1.25, 0.65 / zoom))
      else {
        ctx.fillStyle = ink[color]
        ctx.fill(shape)
      }
    }

    ctx.restore()
    trace(ctx, outline, ink.line, 0.85 / zoom)
    if (field.use === 'basketball') trace(ctx, baskets, ink.ink, 0.85 / zoom)
  }
}

export function makeGrounds(model, cover, { project }) {
  const { samples, elevation, boundary } = model
  const ground = (p) => project(p, elevation(...p))
  const rim = subdivide(boundary).map(ground)
  const outline = path([rim])
  const baseHeight = Math.min(...samples.flat()) - 10
  const edge = subdivide(boundary)

  const slopeWall = path(
    edge
      .slice(1)
      .map((p, i) => [
        rim[i],
        rim[i + 1],
        project(p, baseHeight),
        project(edge[i], baseHeight),
      ]),
  )

  const bottom = path([edge.map((p) => project(p, baseHeight))])
  const patches = new Map()
  const contour = new Path2D()

  function paintTriangle(vertices, color) {
    if (!patches.has(color)) patches.set(color, new Path2D())

    const xy = vertices.map(([x, y, z]) => project([x, y], z))

    patches.get(color).addPath(path([xy]))

    const zs = vertices.map((p) => p[2])

    for (
      let z = Math.ceil(Math.min(...zs) / 5) * 5;
      z < Math.max(...zs);
      z += 5
    ) {
      const points = []

      for (let i = 0; i < 3; i++) {
        const a = vertices[i],
          b = vertices[(i + 1) % 3]

        if (a[2] > z === b[2] > z) continue

        const t = (z - a[2]) / (b[2] - a[2])

        points.push(
          project([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], z),
        )
      }

      if (points.length === 2) {
        contour.moveTo(...points[0])
        contour.lineTo(...points[1])
      }
    }
  }

  for (let j = 0; j < samples.length - 1; j++)
    for (let i = 0; i < samples[0].length - 1; i++) {
      const x = grid.x + i * grid.step,
        y = grid.y + j * grid.step

      const a = [x, y, samples[j][i]],
        b = [x + 25, y, samples[j][i + 1]],
        c = [x + 25, y + 25, samples[j + 1][i + 1]],
        d = [x, y + 25, samples[j + 1][i]]

      const type =
        cover[Math.floor((y - grid.y + 12) / 10)]?.[
          Math.floor((x - grid.x + 12) / 10)
        ]

      const color =
        type === 'W' ? 'sea' : type === 'T' || type === 'G' ? 'grass' : 'ground'

      paintTriangle([a, b, c], color)
      paintTriangle([a, c, d], color)
    }

  const roads = model.roads.map((r) => ({
    shape: path([subdivide(r.points).map(ground)], false),
    width: ['footway', 'path', 'steps'].includes(r.use)
      ? 2.1
      : r.use === 'secondary'
        ? 9
        : 5,
  }))

  const elevated = (p, h) => project(p, elevation(...p) + h)

  const fields = model.fields
    .filter((field) => !field.basins)
    .map((f) => makeField(f, ground, elevated))

  return {
    rim,
    outline,
    ground,
    draw(ctx, zoom, ink) {
      ctx.fillStyle = ink.body
      trace(ctx, bottom, ink.line, 0.9 / zoom)
      ctx.fill(slopeWall)
      ctx.save()
      ctx.clip(outline)
      ctx.fillStyle = ink.ground
      ctx.fill(outline)
      for (const [color, shape] of patches) {
        ctx.fillStyle = ink[color]
        ctx.fill(shape)
        trace(ctx, shape, ink[color], 0.5 / zoom)
      }

      trace(ctx, contour, ink.detail, 0.65 / zoom)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      for (const road of roads)
        trace(ctx, road.shape, ink.line, road.width + 1.25 / zoom)

      for (const road of roads)
        trace(ctx, road.shape, road.width < 3 ? ink.sand : ink.road, road.width)

      for (const drawField of fields) drawField(ctx, zoom, ink)

      ctx.restore()
      trace(ctx, outline, ink.line, 0.9 / zoom)
    },
  }
}
