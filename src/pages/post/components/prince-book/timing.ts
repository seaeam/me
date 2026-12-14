import { passages } from './passages'

const openingScreens = 17
const storyEnd = 68
const returnEnd = storyEnd + 14

export const coverSettled = 1.18

// 个别换景中星球或人物会经过字幕区，先让末句完整停留，再空出四分之一屏。
export const release: Partial<Record<number, number>> = {
  3: 0.91,
  5: 0.86,
  7: 0.9,
  8: 0.9,
  15: 0.835,
  17: 0.888,
}

// 按两种底本中需要较多阅读空间的一方安排滚动距离，切换语言时画面不变。
const spans = passages.map((chapter, index) => {
  const widths = chapter.map(
    ([, zh, en, screens = 0]) =>
      Math.max(
        3,
        screens * 8,
        2 + Math.floor(zh.length / 12),
        2 + Math.floor(en.length / 30),
      ) / 8,
  )

  const end = release[index] ?? 1
  const length = widths.reduce((a, b) => a + b, 0) + (end < 1 ? 0.25 : 0)

  return { widths, length, end }
})

// 开场和回程各占 17 屏，最后一屏留给回到云海的 B 612。
export const duration =
  2 * openingScreens + spans.reduce((a, b) => a + b.length, 0) + 1

function opening(distance: number) {
  if (distance <= 1.5) return distance
  if (distance <= 7.5) return 1.5 + (distance - 1.5) / 2

  return distance - 3
}

export function playhead(distance: number) {
  let rest = distance - openingScreens

  if (rest <= 0) return opening(distance)

  for (const [chapter, span] of spans.entries()) {
    if (rest >= span.length) {
      rest -= span.length
      continue
    }

    const lines = passages[chapter]

    for (const [i, width] of span.widths.entries()) {
      if (rest < width) {
        const at = lines[i][0]
        const end = lines[i + 1]?.[0] ?? span.end

        return 14 + 2 * (chapter + at + ((end - at) * rest) / width)
      }

      rest -= width
    }

    return 14 + 2 * (chapter + span.end + ((1 - span.end) * rest) / 0.25)
  }

  // 反向取同一条曲线，连翻插页时也保持开场的滚动速度。
  return returnEnd - opening(openingScreens - rest)
}

// These shots have no wind or breathing of their own. The sky is independent.
const still = new Set([0])

export function needsFrame(t: number) {
  const { chapter, progress } = journey(t)

  return (
    t < 14.31 ||
    !still.has(chapter) ||
    (progress > 0.84 && !still.has(chapter + 1))
  )
}

export function framing(width: number, height: number, orbit: number, t = 0) {
  const compact = width >= height ? 1 - ease(height, 400, 680) : 0

  const focus =
    ease(t, 25.65, 26.25) * (1 - ease(t, 27.55, 28)) +
    ease(t, 28.28, 28.7) * (1 - ease(t, 29.54, 30)) +
    ease(t, 49.7, 50) * (1 - ease(t, 55.6, 56))

  const scale = Math.min(
    width / (823 - 155 * focus),
    height / (725 + 83 * compact),
  )

  const sky = height * (0.415 + 0.033 * compact)
  const ground = height * 0.61 - 150 * scale

  return { y: ground + (sky - ground) * orbit, scale }
}

export function cameraPath(start: number, u: number) {
  const distance = start * Math.pow(1 / start, u) - 4 * ease(u, 0.8, 1)
  const elevation = 2.07 * ease(u, 0.075, 0.69)

  return { distance, elevation }
}

export function journey(t: number) {
  const story = (t - 14) / 2
  const binding = t >= storyEnd ? Math.max(0, returnEnd - t) : t
  const travel = ease(binding, 11.92, 14)
  const chapter = Math.min(26, Math.max(0, Math.floor(story)))
  const flock = ease(t, 12.52, 13.26) * (1 - ease(t, 13.91, 14.31))
  const paper = ease(t, 12.94, 14) * (1 - ease(t, 15.65, 16))
  const desert = 1 - ease(t, 49.64, 50) + ease(t, 59.6, 60)
  const sand = desert * ease(t, 16.09, 16.42) * (1 - ease(t, 67.84, 68.53))
  const orbit = ease(t, 19.52, 20) * (1 - ease(t, 45, 46.27))

  const star = ease(t, 67.72, 67.99)

  return {
    bookVisible: binding > 0.12 && (travel < 1 || star > 0),
    paper,
    filmVisible: (t > 0.31 && t < 6.4) || flock > 0 || t >= 13,
    orbit,
    sand,
    flock,
    travel,
    chapter,
    progress: Math.min(1, Math.max(0, story - chapter)),
    binding,
    star,
  }
}

export function ease(value: number, start = 0, end = 1) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)))

  return t * t * (3 - 2 * t)
}
