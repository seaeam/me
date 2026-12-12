import { ease } from './timing'

// 章节从零计数。第一、二章分别由画纸和落地的飞机直接衔接。
function pickup(chapter: number) {
  switch (chapter) {
    case 2:
      return 0.78
    case 3:
      return 0.79
    case 4:
    case 5:
    case 7:
      return 0.82
    case 6:
      return 0.8
    case 8:
      return 0.72
    case 14:
      return 0.78
    case 15:
      return 0.76
    case 16:
    case 17:
      return 0.82
    case 18:
      return 0.77
    case 19:
      return 0.81
    case 20:
      return 0.91
    case 21:
      return 0.83
    case 22:
      return 0.8
    case 23:
      return 0.79
    case 24:
      return 0.835
    case 25:
      return 0.921
    default:
      return 0.82
  }
}

export function tracking(chapter: number, p: number) {
  const sameStage = chapter === 6 || (chapter >= 9 && chapter < 14)

  return {
    sameStage,
    next: chapter < 2 || chapter >= 26 ? 0 : ease(p, pickup(chapter), 1),
  }
}

export function exposure(next: number) {
  return { outgoing: 1 - ease(next, 0, 0.5), incoming: ease(next, 0.5, 1) }
}

export function railEdge(u: number) {
  return -410 + 469 * ease(u, 0, 0.65) + 940 * ease(u, 0.77, 1)
}
