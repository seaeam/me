import { focalLength, footerBand, landscapeFov, landscapeNear } from './camera'
import { coastHeight, coastNoise, harbourIsland } from './coast'
import { groundHeight, riverCenter, smooth, type Land } from './height'

export type Scene = Land | 'tidal' | 'harbour' | 'factory'

const articleScenes = new Map<string, Scene>([
  ['factory-yard', 'factory'],
  ['gresume-collaboration', 'basin'],
  ['gresume-template-system', 'canyon'],
  ['gresume-templates', 'harbour'],
  ['resume-inline-comments', 'tidal'],
  ['tools-recommend', 'summit'],
])

export function isWater(scene: Scene): scene is 'tidal' | 'harbour' {
  return scene === 'tidal' || scene === 'harbour'
}

export function articleScene(slug: string) {
  return articleScenes.get(slug)
}

export function randomSource(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0

    let v = Math.imul(seed ^ (seed >>> 15), seed | 1)

    v ^= v + Math.imul(v ^ (v >>> 7), v | 61)

    return ((v ^ (v >>> 14)) >>> 0) / 4294967296
  }
}

type Tree = {
  x: number
  z: number
  ground: number
  height: number
  radius: number
  lean: number
  crown?: number[]
}

function forest(
  scene: Land,
  width: number,
  focal: number,
  compactRiver: boolean,
) {
  const trees: Tree[] = []
  const random = randomSource(scene === 'canyon' ? 20260812 : 20260731)

  if (scene === 'basin') return trees

  if (scene === 'summit') {
    const perGroup = Math.ceil(Math.min(220, Math.max(60, width * 0.13)) / 26)

    for (let cluster = 0; cluster < 26; cluster++) {
      const depth = 1.73 + 1.02 * random() ** 0.85
      const center = (((random() - 0.5) * width) / focal) * depth * 1.35

      for (let j = 0; j < perGroup; j++) {
        const z = Math.max(1.73, depth + (random() - 0.5) * 0.22)
        const x = center + (random() - 0.5) * 0.34 * z

        trees.push({
          x,
          z,
          ground: groundHeight(scene, x, z),
          height: 0.052 + 0.062 * random(),
          radius: 0.015 + 0.0115 * random(),
          lean: (random() - 0.5) * 0.09,
        })
      }
    }
  } else {
    const halfView = (width / focal) * (compactRiver ? 0.54 : 0.68)

    for (let i = 0; i < 150; i++) {
      const z = 1.74 + random() ** 0.7 * 3.8
      const side = random() < 0.5 ? -1 : 1

      const x =
        riverCenter(z) +
        side * (0.65 + 0.08 * (z - 1.7) + random() ** 1.5 * 3.2)

      if (Math.abs(x) > halfView * z) continue

      const crown =
        random() < 0.74
          ? undefined
          : Array.from({ length: 13 }, () => 0.8 + random() * 0.32)

      trees.push({
        x,
        z,
        ground: groundHeight(scene, x, z),
        height: crown ? 0.07 + random() * 0.07 : 0.1 + random() * 0.13,
        radius: crown ? 0.036 + random() * 0.03 : 0.019 + random() * 0.015,
        lean: (random() - 0.5) * (compactRiver && crown ? 0.11 : 0.09),
        crown,
      })
    }
  }

  return trees.sort((a, b) => b.z - a.z)
}

export function buildTerrain(
  scene: Exclude<Scene, 'factory'>,
  width: number,
  height: number,
  ratio = 2,
  footer = false,
) {
  const water = isWater(scene)
  const basin = scene === 'basin'
  const compactRiver = scene === 'canyon' && width < 768 && !footer

  // 教程页的手机镜头取 84% 屏宽作画幅，高度随标题变化时仍贴底取景。
  const riverBand = compactRiver
    ? Math.round(Math.max(250, Math.min(430, width * 0.84)))
    : Math.max(height, Math.min(width * 0.42, 620))

  // 官网页脚展示的是宽画布的下半幅。缩短整个相机画幅会改变山峰的位置。
  const band = footer
    ? footerBand(width, height)
    : scene === 'canyon'
      ? riverBand
      : scene === 'summit'
        ? Math.min(height, Math.max(170, width * 0.195))
        : height

  const fov = water ? 30 : basin ? 44 : landscapeFov
  const focal = focalLength(band, fov)

  const bottomCrop = water
    ? 0.47
    : basin
      ? 0.07
      : scene === 'canyon' && !compactRiver
        ? 0.32
        : 0.425

  const horizon = height - band * bottomCrop
  const eye = water ? 1.7 : basin ? 0.62 : scene === 'canyon' ? 0.72 : 0.74
  const near = water ? 46 : basin ? 1.9 : landscapeNear
  const far = water ? 235 : basin ? 13.5 : 12.5

  const count = water
    ? Math.min(90, Math.max(50, Math.round(height / 6.6)))
    : Math.max(
        58,
        Math.min(
          basin ? 112 : 160,
          Math.round(band * ratio * (basin ? 0.24 : 0.105)),
        ),
      )

  const columns = Math.round(
    Math.max(
      basin ? 160 : 140,
      Math.min(basin ? 320 : 340, (width * ratio) / (basin ? 7 : 9.6)),
    ),
  )

  const span = basin ? 1.18 : 1.26
  const step = (width * span) / (columns - 1)
  const left = width * (1 - span) * 0.5

  const relief =
    footer || compactRiver ? 1 : Math.min(1, (width * 0.54) / height)

  const random = randomSource(109)

  const rows = Array.from({ length: count }, (_, i) => {
    const z = i / (count - 1)

    const distance = water
      ? far * (near / far) ** z
      : 1 / (1 / near + (1 / far - 1 / near) * (1 - z) ** (basin ? 0.91 : 0.92))

    const scale = focal / distance
    const points = new Float32Array(columns)
    const sections = 6
    const padding = Math.ceil((0.42 * scale) / step) + 2

    const field = new Float32Array(
      water ? 0 : (columns + 2 * padding) * sections,
    )

    const jitter = new Float32Array(water ? columns : 0)
    const connected = new Uint8Array(water ? columns : 0)

    if (!isWater(scene)) {
      // 在同一条世界剖面上加密采样。移动相机时，每根视线会命中新的折点。
      for (let j = 0; j < field.length; j++) {
        const baseX = left + (j / sections - padding) * step
        const x = (baseX - width / 2) / scale

        field[j] =
          horizon + (eye - groundHeight(scene, x, distance) * relief) * scale
      }

      for (let j = 0; j < columns; j++)
        points[j] = field[(padding + j) * sections]
    } else {
      for (let j = 0; j < columns; j++) {
        jitter[j] = (random() - 0.5) * 0.85

        const x = (left + (j + jitter[j]) * step - width / 2) / scale
        const d = distance * (1 + (random() - 0.5) * 0.012)

        const altitude =
          scene !== 'tidal'
            ? (harbourIsland((left + (j + jitter[j]) * step) / width, d) *
                height *
                d) /
              focal
            : coastHeight(x, d)

        const cover = coastNoise(x * 0.048 + 3.1, -d * 0.048 - 7.4)

        connected[j] = Number(
          scene !== 'tidal'
            ? cover < 0.3 + 0.65 * smooth(0.4, 7, altitude)
            : cover < 0.1 + 0.78 * smooth(3.5, 24, altitude),
        )
        points[j] = horizon + ((eye - altitude * relief) * focal) / d
      }
    }

    return { distance, z, points, field, sections, padding, jitter, connected }
  })

  const trees = isWater(scene) ? [] : forest(scene, width, focal, compactRiver)

  const stars = Array.from(
    { length: water ? Math.round(width / 4) : 0 },
    () => ({
      x: random() * width,
      y: random() * horizon,
      phase: random() * 2 * Math.PI,
      size: 0.42 + random() ** 3 * 0.9,
    }),
  )

  return {
    scene,
    compactRiver,
    width,
    height,
    focal,
    horizon,
    pixelRatio: ratio,
    eye,
    step,
    left,
    rows,
    trees,
    stars,
  }
}

export type Terrain = ReturnType<typeof buildTerrain>
