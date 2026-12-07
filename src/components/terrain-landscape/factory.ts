import { factorySheet, type YardContext } from './factory-surface'
import {
  focalLength,
  footerBand,
  landscapeCamera,
  landscapeFov,
  landscapeNear,
} from './camera'
import { noise } from './height'
import { drawLocomotive, type YardPoint as Point } from './factory-locomotive'
import { prepareYardRange, yardHorizonDepth } from './factory-range'
import { revealedPainter } from './reveal'
import { randomSource } from './scene'

type Pixel = [number, number]

// A low viewpoint beside the points. All track, sleepers, buildings and
// rolling stock share the same perspective, including the stippled shadows.
export function* prepareFactory(
  canvas: YardContext,
  viewportWidth: number,
  viewportHeight: number,
  pixelRatio: number,
) {
  // Project the yard once in panorama coordinates, including on narrow screens.
  const width = 1360
  const height = 328
  // Anchor the highest ridge to the top, keeping the entire yard in view.
  // Taller windows reveal more of the near track bed.
  const scale = viewportWidth / width
  const ridgeTop = Math.max(79, height - viewportHeight / scale)
  const groundBottom = ridgeTop + viewportHeight / scale
  const trackBed = height * 2.45
  const ratio = Math.max(1, pixelRatio * scale)
  // A reduced print needs slightly heavier ink to keep the same marks legible.
  const inkScale = Math.max(1, 1 / Math.sqrt(scale))
  const focus = height * 2.05
  const skyline = height * 0.56
  const vanishing = width * 0.65
  const eye = 7.4
  const focal = focalLength(footerBand(viewportWidth), landscapeFov) / scale
  // Match the footer at the near edge and meet the mountains at the horizon.
  // Ground parallax interpolates between those two inverse depths.
  const nearDepth = (eye * focus) / (groundBottom - skyline)

  const depthScale =
    (nearDepth / focus) * (1 / landscapeNear - 1 / yardHorizonDepth)

  const ink = '#34393a'
  const pad = Math.ceil(width * 0.39)
  let pen = canvas
  let random = randomSource(2711)
  let cover: Path2D | undefined
  let side = 0
  let lift = 0
  let lookX = 0
  let lookY = 0

  function project([x, z, h]: Point): Pixel {
    const depth = z + x * 0.18

    return [
      vanishing + lookX + ((x + side) * focus) / depth,
      skyline + lookY + ((eye + lift - h) * focus) / depth,
    ]
  }

  // Cache the static ink per depth. A silhouette cuts away the marks behind a
  // building when the camera moves, on light and dark paper alike.
  function print(
    bounds: number[],
    depth: number,
    draw: () => void,
    ground = false,
  ) {
    const [left, top, w, h] = bounds
    const sheet = factorySheet(Math.ceil(w * ratio), Math.ceil(h * ratio))

    pen = sheet.getContext('2d')!
    pen.setTransform(ratio, 0, 0, ratio, -left * ratio, -top * ratio)
    pen.strokeStyle = pen.fillStyle = ink

    const mask = new Path2D()

    cover = mask
    draw()
    cover = undefined

    return () => {
      canvas.save()

      // For the ground plane 1/depth = (y - skyline)/(eye * focus).
      // The shear reproduces perspective at every sleeper, even near the lens.
      const shear = ground ? side / eye : 0
      const stretch = ground ? 1 + lift / eye : 1

      canvas.transform(
        1,
        0,
        shear,
        stretch,
        lookX + (ground ? -shear * skyline : (side * focus) / depth),
        skyline * (1 - stretch) + lookY + (ground ? 0 : (lift * focus) / depth),
      )
      canvas.globalAlpha = 1
      canvas.globalCompositeOperation = 'destination-out'
      canvas.fill(mask)
      canvas.globalCompositeOperation = 'source-over'
      canvas.drawImage(sheet, left, top, w, h)
      canvas.restore()
    }
  }

  function building(
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    draw: () => void,
  ) {
    const corners: Pixel[] = []

    for (const dx of [0, w])
      for (const dz of [0, d])
        for (const up of [0, h]) corners.push(project([x + dx, z + dz, up]))

    const xs = corners.map(([u]) => u),
      ys = corners.map(([, v]) => v)

    const left = Math.floor(Math.min(...xs)) - 3,
      top = Math.floor(Math.min(...ys)) - 3

    return print(
      [
        left,
        top,
        Math.ceil(Math.max(...xs)) - left + 3,
        Math.ceil(Math.max(...ys)) - top + 3,
      ],
      z + d * 0.35 + (x + w * 0.5) * 0.18,
      draw,
    )
  }

  function dot(x: number, y: number, size: number, strength: number) {
    pen.globalAlpha = strength
    pen.fillRect(x, y, size * inkScale, size * 0.82 * inkScale)
  }

  function stroke(a: Pixel, b: Pixel, weight = 0.62, strength = 0.65) {
    pen.lineWidth = weight * inkScale
    pen.globalAlpha = strength
    pen.beginPath()
    pen.moveTo(...a)
    pen.lineTo(...b)
    pen.stroke()
  }

  function edge(a: Point, b: Point, strength = 0.64, weight = 0.7) {
    const start = project(a),
      end = project(b)

    const length = Math.hypot(end[0] - start[0], end[1] - start[1])

    if (length < 2) {
      dot(start[0], start[1], weight * 0.92, strength * 0.8)

      return
    }
    // A scored edge gradually breaks into grains in the distance.
    if (strength >= 0.6 && length > 6)
      stroke(start, end, weight * 0.74, strength * 0.49)

    const grain = 1.55 + Math.min(1.8, (a[1] + b[1]) / 110)
    const steps = Math.ceil(length / grain)

    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        endT = Math.min(1, (j + 0.25 + 0.65 * random()) / steps)

      const x = start[0] + (end[0] - start[0]) * t
      const y = start[1] + (end[1] - start[1]) * t

      if (random() < 0.32)
        dot(x, y, weight + 0.08, strength * (0.62 + 0.34 * random()))
      else
        stroke(
          [x, y],
          [
            start[0] + (end[0] - start[0]) * endT,
            start[1] + (end[1] - start[1]) * endT,
          ],
          weight,
          strength,
        )
    }
  }

  // Wipe the ink behind opaque faces; the unprinted paper stays transparent in either theme.
  function face(corners: Point[], shade = 0) {
    pen.save()
    pen.globalAlpha = 1
    pen.globalCompositeOperation = 'destination-out'
    pen.beginPath()

    const polygon = corners.map(project)

    polygon.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)))
    if (cover) {
      // The nonzero fill must unite overlapping walls regardless of face winding.
      const area = polygon.reduce((sum, [x, y], i) => {
        const [u, v] = polygon[(i + 1) % polygon.length]

        return sum + x * v - u * y
      }, 0)

      const boundary = area < 0 ? [...polygon].reverse() : polygon

      boundary.forEach(([x, y], i) =>
        i ? cover!.lineTo(x, y) : cover!.moveTo(x, y),
      )
      cover.closePath()
    }

    pen.closePath()
    pen.fill()
    pen.restore()
    if (shade) {
      pen.globalAlpha = shade
      pen.fill()
    }
    if (corners.length === 4) {
      const [a, b, c, d] = corners.map(project)

      const area = Math.abs(
        (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]),
      )

      const count = Math.min(4200, Math.ceil(area * 0.185))

      for (let i = 0; i < count; i++) {
        const u = random(),
          v = random()

        if (random() > 0.27 + 0.44 * (1 - v) ** 2 + 0.18 * u) continue

        dot(
          (1 - v) * (a[0] + u * (b[0] - a[0])) + v * (d[0] + u * (c[0] - d[0])),
          (1 - v) * (a[1] + u * (b[1] - a[1])) + v * (d[1] + u * (c[1] - d[1])),
          0.49 + random() * 0.43,
          0.34 + random() * 0.35,
        )
      }
    }

    corners.forEach((point, i) =>
      edge(point, corners[(i + 1) % corners.length], 0.81, 0.76),
    )
  }

  function box(
    x: number,
    z: number,
    w: number,
    d: number,
    base: number,
    top: number,
  ) {
    const side = x < 0 ? x + w : x

    face([
      [side, z, base],
      [side, z + d, base],
      [side, z + d, top],
      [side, z, top],
    ])
    face([
      [x, z, base],
      [x + w, z, base],
      [x + w, z, top],
      [x, z, top],
    ])
    face([
      [x, z, top],
      [x + w, z, top],
      [x + w, z + d, top],
      [x, z + d, top],
    ])
  }

  function ballast() {
    const count = Math.round((width + 2 * pad) * height * 0.059)

    for (let i = 0; i < count; i++) {
      const x = random() * (width + 2 * pad) - pad,
        v = random() * 1.4,
        y = skyline + (trackBed - skyline) * (v / 1.4)

      const patch =
        noise(x * 0.014, y * 0.085) * 0.72 + noise(x * 0.047, y * 0.035) * 0.28

      if (random() > 0.17 + 0.66 * patch) continue

      const size = 0.28 + v * (0.25 + random() * 0.72)

      dot(x, y, size, (0.12 + 0.58 * patch) * (0.44 + 0.56 * v))
      if (v > 0.48 && patch > 0.54 && random() < 0.23)
        stroke([x, y], [x + size * 2, y - size * 0.34], 0.52, 0.33)
    }
  }

  function treeLine() {
    // Pines behind the works give the factory a scale against the distant hills.
    for (let i = 0; i < 410; i++) {
      const z = 182 - i * 0.12,
        x = (random() - 0.6) * 420

      if (noise(x * 0.03, z * 0.044) < 0.34 || Math.abs(x) < 11) continue

      const h = 1.1 + 2.5 * noise(x * 0.043, z * 0.16) + random() * 2.2
      const [px, py] = project([x, z, h])
      const tall = (focus * h) / z

      for (let j = 0; j < tall * 4; j++) {
        const level = random() ** 0.7

        dot(
          px + (random() - 0.5) * tall * 0.48 * level,
          py + tall * level,
          0.45 + random() * 0.46,
          0.17 + level * 0.41,
        )
      }
    }
  }

  function track(center: number, branch = false) {
    const at = (z: number) =>
      center + (branch ? 11 * Math.max(0, 1 - (z - 28) / 81) ** 1.6 : 0)

    let prior = 225

    for (let z = 224; z > 11; z -= 1.45) {
      const x = at(z),
        prev = at(prior)

      edge([x - 1.32, z, 0], [x + 1.32, z, 0], 0.44, Math.min(1.4, 43 / z))
      for (const rail of [-0.85, 0.85]) {
        edge([x + rail, z, 0.16], [prev + rail, prior, 0.16], 0.81, 0.72)
        if (z < 105) {
          for (let i = 0; i < 5; i++) {
            const [px, py] = project([
              x + rail + (random() - 0.5) * 1.4,
              z + random() * 1.45,
              0.01,
            ])

            dot(px, py, 0.46 + random() * 0.63, 0.25 + random() * 0.46)
          }
        }
        if (z < 85)
          edge(
            [x + rail + 0.085, z, 0.06],
            [prev + rail + 0.085, prior, 0.06],
            0.45,
            0.5,
          )
      }

      prior = z
    }
  }

  function shed(x: number, z: number, bays: number) {
    const bay = 4.8,
      d = 18,
      w = bay * bays

    const doorWidth = 3.8
    const doorTrim = 0.25
    const doors = [x + w * 0.17, x + w * 0.61]

    const eave = 4.4
    const ridge = 6.8
    const mid = z + d / 2
    const right = x + w
    const rear = z + d
    const nearEave: Point = [right, z, eave]
    const farEave: Point = [right, rear, eave]
    const ridgeEnd: Point = [right, mid, ridge]
    const ridgeStart: Point = [x, mid, ridge]

    box(x, z, w, d, 0, eave)
    face([ridgeStart, ridgeEnd, farEave, [x, rear, eave]])
    face([[x, z, eave], nearEave, ridgeEnd, ridgeStart])
    face([nearEave, farEave, ridgeEnd], 0.05)

    for (let i = 0; i < bays; i++) {
      const a = x + i * bay

      if (i > 0) edge([a, z, eave], [a, mid, ridge], 0.81, 0.72)

      for (let j = 0.6; j < bay; j += 0.68)
        edge([a + j, z, eave], [a + j, mid, ridge], 0.29, 0.5)

      for (let j = 0.4; j < bay - 0.6; j += 1.13) {
        const l = a + j
        const r = l + 0.76

        if (
          doors.some(
            (door) => r >= door - doorTrim && l <= door + doorWidth + doorTrim,
          )
        )
          continue

        face([
          [l, z, 1.9],
          [r, z, 1.9],
          [r, z, 3.4],
          [l, z, 3.4],
        ])
        edge([l, z, 2.65], [r, z, 2.65], 0.4)
      }
    }

    // Loading doors, corrugated cladding and a low apron under the windows.
    for (let j = 0.2; j < w; j += 0.36)
      edge([x + j, z, 0.18], [x + j, z, 1.64], 0.36, 0.48)

    for (const door of doors) {
      face([
        [door, z, 0],
        [door + doorWidth, z, 0],
        [door + doorWidth, z, 2.95],
        [door, z, 2.95],
      ])
      for (let y = 0.24; y < 2.9; y += 0.26)
        edge([door, z, y], [door + doorWidth, z, y], 0.55, 0.52)

      edge(
        [door - doorTrim, z - 0.25, 3.01],
        [door + doorWidth + doorTrim, z - 0.25, 3.01],
        0.84,
        0.8,
      )
    }

    edge([x - 1, z - 1, 0.15], [x + w + 0.4, z - 1, 0.15], 0.71)
    for (let j = 1; j < d; j += 1.15) {
      const top = eave + (ridge - eave) * (1 - Math.abs((2 * j) / d - 1))

      edge([right, z + j, 0.18], [right, z + j, top - 0.16], 0.42, 0.58)
    }
  }

  function stack(x: number, z: number, h: number) {
    const rings = [0, h * 0.67, h * 0.91, h - 0.4, h]

    for (const sign of [-1, 1])
      edge([x + sign * 0.58, z, 0], [x + sign * 0.36, z, h], 0.75)

    for (const y of rings) edge([x - 0.4, z, y], [x + 0.4, z, y], 0.65)

    for (let y = 0.3; y < h; y += 0.52)
      edge([x - 0.46, z, y], [x - 0.2, z, y + 0.07], 0.44, 0.55)
  }

  function tank(x: number, z: number) {
    const ring = (h: number, r: number): Point[] =>
      Array.from({ length: 36 }, (_, i) => [
        x + r * Math.cos((i * Math.PI) / 18),
        z + r * Math.sin((i * Math.PI) / 18),
        h,
      ])

    const rims = [
      ring(9.6, 2.6),
      ring(10.3, 3.4),
      ring(14.1, 3.4),
      ring(14.45, 3.6),
    ]

    for (const dx of [-1.8, 1.8])
      for (const dz of [-1.3, 1.3]) {
        edge([x + dx * 1.45, z + dz, 0], [x + dx, z + dz, 10], 0.88, 0.83)
        edge([x + dx * 1.3, z + dz, 1], [x - dx, z + dz, 8.9], 0.58)
        edge([x + dx * 1.1, z + dz, 4.5], [x - dx * 1.1, z + dz, 4.5], 0.56)
      }

    for (let i = 18; i < 36; i++) {
      const j = (i + 1) % 36

      face([rims[0][i], rims[0][j], rims[1][j], rims[1][i]])
      face([rims[1][i], rims[1][j], rims[2][j], rims[2][i]])
      edge(rims[2][i], rims[3][i], 0.36)
    }

    // Stipple the cylindrical face along its curvature, leaving a vertical highlight.
    for (let i = 0; i < 1350; i++) {
      const angle = Math.PI * (1 + random()),
        y = 10.3 + random() * 3.8

      if (random() > 0.14 + 0.74 * Math.sin(angle * 2.1) ** 2) continue

      const [px, py] = project([
        x + 3.4 * Math.cos(angle),
        z + 3.4 * Math.sin(angle),
        y,
      ])

      dot(px, py, 0.56, 0.4)
    }

    face(rims[3])
    for (let i = 0; i < 36; i++) {
      edge(rims[3][i], [x, z, 16.1], i % 3 === 0 ? 0.57 : 0.17, 0.6)
    }

    for (const y of [10.65, 12.8, 13.75]) {
      const r = ring(y, 3.42)

      for (let i = 18; i < 36; i++) edge(r[i], r[(i + 1) % 36], 0.65)
    }

    for (const dx of [2.35, 2.85])
      edge([x + dx, z - 1.8, 0], [x + dx, z - 1.8, 10.2], 0.64)

    for (let y = 0.3; y < 10; y += 0.46)
      edge([x + 2.35, z - 1.8, y], [x + 2.85, z - 1.8, y], 0.54)
  }

  function railcar(x: number, z: number, engine: boolean) {
    const len = engine ? 7.8 : 7

    box(x - 1.15, z, 2.3, len, 0.48, 0.78)
    if (engine) {
      drawLocomotive(x, z, face, edge, box)
    } else {
      box(x - 1.04, z + 0.25, 2.08, len - 0.5, 0.8, 2.48)
      for (let j = 0.5; j < len - 0.3; j += 0.43)
        edge([x - 1.05, z + j, 0.87], [x - 1.05, z + j, 2.4], 0.55, 0.6)
    }

    for (const j of [0.83, 1.57, len - 1.57, len - 0.83]) {
      const [px, py] = project([x - 1.1, z + j, 0.38])

      pen.globalAlpha = 0.57
      pen.beginPath()
      pen.ellipse(
        px,
        py,
        Math.max(0.4, (focus / (z + j)) * 0.12),
        (focus / (z + j)) * 0.31,
        0,
        0,
        Math.PI * 2,
      )
      pen.fill()
    }
  }

  // Knoll Mill's four shuttered sails turn on a common axle above its tapered tower.
  const millDepth = 255
  const millOffset = width * 0.28
  const millX = (millOffset * millDepth) / (focus - millOffset * 0.18)

  function millTower() {
    face([
      [millX - 4.4, millDepth, 0],
      [millX + 4.4, millDepth, 0],
      [millX + 2.6, millDepth, 12],
      [millX - 2.6, millDepth, 12],
    ])
    edge([millX + 1.6, millDepth, 0], [millX + 1, millDepth, 12], 0.55)
    face([
      [millX - 3.1, millDepth, 12],
      [millX + 3.1, millDepth, 12],
      [millX + 1.4, millDepth, 14],
      [millX - 1.6, millDepth, 14],
    ])
    for (const y of [3.2, 7.6])
      edge([millX - 0.6, millDepth, y], [millX + 0.3, millDepth, y], 0.74, 1)
  }

  function sails(time: number) {
    for (let i = 0; i < 4; i++) {
      const angle = 0.6 + time * 0.14 + (i * Math.PI) / 2

      const blade = (r: number, slat: number): Point => [
        millX + 0.92 * (r * Math.cos(angle) - slat * Math.sin(angle)),
        millDepth - 3,
        12.5 + r * Math.sin(angle) + slat * Math.cos(angle),
      ]

      edge(blade(0, 0), blade(10.5, 0), 0.91, 0.82)
      edge(blade(3, 1.15), blade(10.5, 1.15), 0.74)
      for (let r = 3; r <= 10.5; r += 1.05)
        edge(blade(r, 0), blade(r, 1.15), 0.78, 0.62)
    }
  }

  const wide = [-pad, -height * 0.08, width + pad * 2, height * 1.48]

  const mountains = yield* prepareYardRange(
    canvas,
    width,
    height,
    skyline,
    Math.round(viewportWidth / scale),
    focal,
    ratio,
    inkScale,
  )

  const trees = print(wide, 182, treeLine)

  yield

  const lines = [-18, -12.6, -6.4, 8.8, 14.7]

  const rails = print(
    [
      wide[0],
      skyline - 1,
      wide[2],
      Math.min(trackBed, groundBottom + height * 0.18) - skyline + 1,
    ],
    0,
    () => {
      ballast()
      for (const center of lines) track(center)

      track(lines[0], true)
    },
    true,
  )

  yield

  const mill = building(millX - 5, millDepth - 1, 10, 2, 15, millTower)

  const works = [
    building(-70, 91, 5, 2, 15, () => {
      stack(-69, 92, 14.6)
      stack(-66.7, 92, 12.9)
    }),
    building(-61, 77, 27, 30, 8, () => shed(-60, 79, 5)),
    building(-49, 57, 27, 30, 8, () => shed(-48, 59, 5)),
    building(17, 66, 8, 8, 17, () => tank(21, 70)),
  ]

  for (const x of [-10, 13])
    for (let z = 111; z > 45; z -= 26) {
      works.push(
        building(x - 1.4, z - 0.2, 1.6, 0.4, 6.1, () => {
          edge([x, z, 0], [x, z, 5.6], 0.64, 0.85)
          edge([x, z, 5.6], [x - 0.72, z, 5.97], 0.58)
          edge([x - 0.72, z, 5.97], [x - 1.25, z, 5.88], 0.72)
        }),
      )
    }

  function draw(time: number, panX: number, panY: number) {
    canvas.save()
    canvas.translate(0, -ridgeTop * scale)
    canvas.scale(scale, scale)

    const camera = landscapeCamera(panX, panY)
    const cameraX = camera.x * focal
    const cameraY = camera.y * focal

    side = -cameraX * depthScale
    lift = cameraY * depthScale
    lookX = -cameraX / yardHorizonDepth
    lookY = cameraY / yardHorizonDepth

    mountains(cameraX, cameraY)
    trees()
    mill()
    pen = canvas
    pen.strokeStyle = pen.fillStyle = ink
    random = randomSource(1814)
    sails(time)
    rails()
    for (const layer of works) layer()

    // A freight consist rolls from the vanishing point past the near edge.
    random = randomSource(95)

    const nose = 220 * Math.exp(-0.038 * ((time + 26) % 125)) - 41

    for (let i = 5; i >= 0; i--) {
      const z = nose + i * 8.25

      if (z > 9 && project([10, z + 8, 3])[1] < groundBottom + 3)
        railcar(8.8, z, i === 0)
    }

    random = randomSource(612)
    for (let i = 0; i < 165; i++) {
      const t = (random() + time * 0.045) % 1
      const [x, y] = project([-69 - 8 * t, 92, 14.6 + 4 * t])
      const spread = (t * (1 + 2 * t) * focus) / 89

      dot(
        x + (random() - 0.5) * spread * 2,
        y + (random() - 0.5) * spread,
        0.68,
        0.44 * Math.sin(Math.PI * t),
      )
    }

    canvas.restore()
  }

  return revealedPainter(canvas, viewportWidth, viewportHeight, draw)
}

export function factoryPainter(...args: Parameters<typeof prepareFactory>) {
  const preparation = prepareFactory(...args)
  let step = preparation.next()

  while (!step.done) step = preparation.next()

  return step.value
}
