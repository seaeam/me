import { ease, release } from './timing'
import { passages } from './passages'

export function cue(chapter: number, p: number, locale: 'zh' | 'en') {
  const lines = passages[chapter]

  if (!lines) return

  let i = 0

  while (i + 1 < lines.length && p >= lines[i + 1][0]) i++

  const [, zh, en] = lines[i]
  const end = release[chapter] ?? 1
  const fade = Math.min(0.025, (end - lines[lines.length - 1][0]) / 4)

  // 同一场对话连续排在同一位置，只在场景切换时淡入淡出。
  return {
    place: chapter < 2 ? 'sky' : 'foot',
    text: locale === 'zh' ? zh : en,
    alpha:
      ease(p, 0, Math.min(0.025, lines[1][0] / 4)) *
      (1 - ease(p, end - fade, end)),
  }
}
