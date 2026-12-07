import type { GroundContext } from '../renderer/drawing-canvas'
import type { Coordinate } from '../kernel/geo-types'
import type {
  CampusModel,
  CampusField,
  TerrainVertex,
} from '../kernel/model-types'
import type { makeProjection } from '../kernel/projection'
import { markStadium } from './sports/athletics'
import { courtAxes } from './sports/court'
import { grid } from '../kernel/terrain'
import { terrainPatches } from './terrain-patches'
import { roadWidth } from '../kernel/footprint'
import { roadMarkings } from './road-markings'
import { path, subdivide } from '../kernel/projection'

type Ground = (p: Coordinate) => Coordinate
type Project = (p: Coordinate, height: number) => Coordinate
type Ink = Record<string, string>

function trace(
  ctx: GroundContext,
  shape: Path2D,
  color: string,
  width: number,
) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke(shape)
}

function makeField(field: CampusField, ground: Ground, elevated: Project) {
  const commands: { shape: Path2D; color: string; stroke: boolean }[] = []
  const baskets = new Path2D()
  const { columns, rows, point } = courtAxes(field.frame)

  function draw(coords: Coordinate[], fill: string, stroke = false) {
    const shape = path([subdivide(coords).map(ground)], !stroke)

    commands.push({ shape, color: fill, stroke })
  }

  const strip = (points: Coordinate[], fill: string, stroke: boolean) =>
    draw(
      points.map(([u, v]) => point(u, v)),
      fill,
      stroke,
    )

  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    line = false,
  ) =>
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

  const turf = field.use?.includes('soccer')
  const pool = field.use === 'swimming'

  const outline = path([subdivide(field.rings[0]).map(ground)])

  rect(0, 0, 1, 1, pool ? 'sea' : 'road')

  const chalk = 'line'

  if (turf) {
    markStadium(field, draw)
  } else if (field.courts) {
    for (const court of field.courts)
      draw([...court.frame, court.frame[0]], 'ground')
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
  } else if (field.use === 'basketball') {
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
        for (const [end, direction] of [
          [0.1, -1],
          [0.9, 1],
        ]) {
          const xy = (u: number, v: number) =>
            point((i + u) / cols, (j + v) / rows)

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

        const circle = Array.from({ length: 25 }, (_, k): Coordinate => [
          x + w * (0.5 + 0.07 * Math.cos((k * Math.PI) / 12)),
          y + h * (0.5 + 0.13 * Math.sin((k * Math.PI) / 12)),
        ])

        strip(circle, chalk, true)
        for (const dx of [0, 0.83])
          rect(x + w * dx, y + h * 0.34, w * 0.17, h * 0.32, chalk, true)
      }
  }

  return (ctx: GroundContext, zoom: number, ink: Ink) => {
    ctx.save()
    ctx.clip(outline)
    for (const { shape, color, stroke } of commands) {
      if (stroke) trace(ctx, shape, ink[color], 0.65 / zoom)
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

export function makeGrounds(
  model: CampusModel,
  cover: readonly string[],
  { project }: Pick<ReturnType<typeof makeProjection>, 'project'>,
) {
  const { samples, elevation, boundary } = model
  const ground = (p: Coordinate) => project(p, elevation(...p))
  const edge = subdivide(boundary)
  const rim = edge.map(ground)
  const outline = path([rim])
  const baseHeight = Math.min(...samples.flat()) - 10
  const baseRim = edge.map((p) => project(p, baseHeight))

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

  const bottom = path([baseRim])
  const terrain = terrainPatches()
  const contour = new Path2D()

  function traceContour(vertices: TerrainVertex[]) {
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

  for (const [a, b, c, d] of model.terrainCells()) {
    const type =
      cover[Math.floor(((a[1] + c[1]) / 2 - grid.y) / 10)]?.[
        Math.floor(((a[0] + c[0]) / 2 - grid.x) / 10)
      ]

    const color =
      type === 'W' ? 'sea' : type === 'T' || type === 'G' ? 'grass' : 'ground'

    terrain.add(color, [a, b, c, d])
    traceContour([a, b, c])
    traceContour([a, c, d])
  }

  const patches = Array.from(terrain.finish(), ([color, rings]) => ({
    color,
    shape: path(
      rings.map((ring) => ring.map(([x, y, z]) => project([x, y], z))),
    ),
  }))

  const roads = model.roads.map((r) => {
    const width = roadWidth(r.use)
    const points = subdivide(r.points, width < 3 ? 12 : 2)

    return { shape: path([points.map(ground)], false), width }
  })

  const markings = roadMarkings(model.roads, ground)

  const plazas = (model.plazas ?? []).map((place) => ({
    paving: path([subdivide(place.rings[0]).map(ground)]),
    lawns: (place.lawns ?? []).map((ring) =>
      path([subdivide(ring).map(ground)]),
    ),
  }))

  const elevated = (p: Coordinate, h: number) => project(p, elevation(...p) + h)

  const fields = model.fields
    .filter((field) => !field.basins)
    .map((f) => makeField(f, ground, elevated))

  return {
    rim,
    baseRim,
    outline,
    ground,
    draw(ctx: GroundContext, zoom: number, ink: Ink) {
      ctx.fillStyle = ink.body
      trace(ctx, bottom, ink.line, 0.9 / zoom)
      ctx.fill(slopeWall)
      ctx.save()
      ctx.clip(outline)
      ctx.fillStyle = ink.ground
      ctx.fill(outline)
      for (const { color, shape } of patches) {
        ctx.fillStyle = ink[color]
        ctx.fill(shape)
        trace(ctx, shape, ink[color], 0.5 / zoom)
      }

      trace(ctx, contour, ink.detail, 0.65 / zoom)
      for (const { paving, lawns } of plazas) {
        ctx.fillStyle = ink.sand
        ctx.fill(paving)
        trace(ctx, paving, ink.detail, 0.65 / zoom)
        ctx.fillStyle = ink.grass
        for (const lawn of lawns) {
          ctx.fill(lawn)
          trace(ctx, lawn, ink.detail, 0.65 / zoom)
        }
      }

      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      for (const road of roads)
        trace(ctx, road.shape, ink.line, road.width + 1.25 / zoom)

      for (const road of roads)
        trace(ctx, road.shape, road.width < 3 ? ink.sand : ink.road, road.width)

      if (markings.stripes) {
        ctx.fillStyle = ink.ink
        ctx.fill(markings.stripes)
      }
      if (markings.lines) {
        ctx.lineCap = 'butt'
        trace(ctx, markings.lines, ink.line, Math.min(0.22, 0.85 / zoom))
      }

      for (const drawField of fields) drawField(ctx, zoom, ink)

      ctx.restore()
      trace(ctx, outline, ink.line, 0.9 / zoom)
    },
  }
}
