import { illustration } from './emblems'
import { frameWord } from './frames'

// 只在指定章节的原句上配图或动作。其余提及沿用正文的排版。
export const moments = [
  [0, 'child', '都曾经是孩子', 'were once children'],
  [1, 'forest', '原始森林', 'primeval forest'],
  [1, 'pencils', '彩色铅笔', 'colored pencil'],
  [2, 'dunes', '撒哈拉沙漠', 'Sahara'],
  [2, 'jump', '站立起来', 'jumped'],
  [2, 'sleep', '睡着了', 'gone to sleep'],
  [3, 'fall', '掉下来', 'dropped down'],
  [3, 'laugh', '笑声', 'laughter'],
  [4, 'window', '天竺葵', 'geraniums'],
  [4, 'asteroid', 'B612', 'B-612'],
  [5, 'grow', '长大', 'grow'],
  [5, 'crack', '支离破碎', 'split'],
  [5, 'baobab', '猴面包树', 'baobabs'],
  [6, 'sad', '苦闷', 'so sad'],
  [7, 'thorns', '刺', 'thorns'],
  [7, 'rain', '泪水', 'tears'],
  [8, 'petals', '花瓣', 'petals'],
  [8, 'sunrise', '太阳', 'sunrise'],
  [8, 'bloom', '开放了', 'showed'],
  [9, 'flock', '候鸟', 'wild birds'],
  [10, 'yawn', '哈欠', 'yawned'],
  [10, 'command', '命令', 'order'],
  [11, 'clap', '拍起巴掌', 'clapped his hands'],
  [12, 'blush', '羞愧', 'ashamed'],
  [13, 'count', '五亿', 'Five hundred'],
  [14, 'turn', '转一圈', 'turn'],
  [14, 'lamp', '路灯', 'street lamp'],
  [15, 'ink', '墨水', 'ink'],
  [15, 'brief', '短暂', 'ephemeral'],
  [16, 'dance', '芭蕾舞', 'ballet'],
  [17, 'alone', '孤独', 'lonely'],
  [18, 'three', '三枚花瓣', 'three petals'],
  [18, 'wind', '风', 'wind'],
  [19, 'alone', '孤独', 'alone'],
  [20, 'roses', '花园', 'garden'],
  [21, 'bond', '驯服', 'tamed'],
  [21, 'closer', '更近些', 'closer'],
  [21, 'orchard', '苹果树下', 'apple tree'],
  [21, 'grain', '麦田', 'wheat fields'],
  [22, 'railway', '快车', 'express train'],
  [23, 'thirst', '口渴', 'thirst'],
  [23, 'stroll', '悠哉游哉', 'leisure'],
  [24, 'light', '灯焰', 'flame'],
  [24, 'moonlight', '月光', 'moonlight'],
  [25, 'song', '唱起歌来', 'singing'],
  [25, 'well', '这口井', 'well'],
  [26, 'steps', '脚印', 'track'],
  [26, 'laugh', '笑声', 'laughter'],
  [26, 'settle', '倒在', 'fell'],
  [27, 'listen', '倾听', 'listen'],
  [27, 'bellJar', '玻璃罩子', 'glass globe'],
] as const

export type Moment = (typeof moments)[number]

type Effect = Moment[1]

const scenes = new Set<Effect>([
  'light',
  'thirst',
  'ink',
  'sad',
  'blush',
  'window',
  'petals',
  'sunrise',
  'three',
  'pencils',
  'child',
  'sleep',
  'alone',
  'steps',
  'thorns',
  'rain',
  'wind',
  'flock',
  'clap',
  'bond',
  'song',
  'listen',
  'turn',
])

const stagger = new Set<Effect>([
  'pencils',
  'jump',
  'fall',
  'laugh',
  'grow',
  'crack',
  'count',
  'dance',
  'stroll',
  'closer',
  'settle',
  'bloom',
])

export function paintMoment(mark: HTMLElement, effect: Effect) {
  if (stagger.has(effect)) {
    mark.replaceChildren(
      ...Array.from(mark.textContent, (char, i) => {
        if (char === ' ') return char

        const glyph = document.createElement('span')

        glyph.className = 'folio-glyph'
        glyph.style.setProperty('--i', String(i))
        glyph.textContent = char

        return glyph
      }),
    )
  }

  frameWord(mark, effect)
  if (!scenes.has(effect)) return

  const drawing = illustration('scene-' + effect, 100, 26)

  drawing.setAttribute(
    'preserveAspectRatio',
    effect === 'pencils' ? 'none' : 'xMidYMid slice',
  )
  mark.append(drawing)
}
