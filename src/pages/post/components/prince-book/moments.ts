import { illustration } from './emblems'

// 与整句的墨色分开定位。每个短镜头在本章只出现一次。
export const moments = [
  [0, 'frost', '受冻', 'cold'],
  [0, 'child', '都曾经是孩子', 'were once children'],
  [1, 'forest', '原始森林', 'primeval forest'],
  [1, 'gulp', '吞食', 'swallowing'],
  [1, 'sleep', '睡眠', 'sleep'],
  [1, 'pencils', '彩色铅笔', 'colored pencil'],
  [1, 'tremble', '害怕', 'frightened'],
  [1, 'fly', '飞到', 'flown'],
  [2, 'alone', '孤独', 'alone'],
  [2, 'dunes', '撒哈拉沙漠', 'Sahara'],
  [2, 'thunder', '惊雷', 'thunderstruck'],
  [2, 'jump', '站立起来', 'jumped'],
  [2, 'smile', '喜笑颜开', 'a light break'],
  [2, 'sleep', '睡着了', 'gone to sleep'],
  [3, 'fly', '能飞', 'flies'],
  [3, 'fall', '掉下来', 'dropped down'],
  [3, 'laugh', '笑声', 'laughter'],
  [3, 'tiny', '很小很小', 'so small'],
  [4, 'window', '天竺葵', 'geraniums'],
  [4, 'fade', '忘记', 'forget'],
  [5, 'sprout', '种子', 'seeds'],
  [5, 'grow', '长大', 'grow'],
  [5, 'pull', '拔掉', 'pull up'],
  [5, 'crack', '支离破碎', 'split'],
  [6, 'clock', '等着', 'wait'],
  [6, 'steps', '几步', 'steps'],
  [6, 'sad', '苦闷', 'so sad'],
  [7, 'tremble', '着急', 'worried'],
  [7, 'thorns', '刺', 'thorns'],
  [7, 'sway', '颤动着', 'curls'],
  [7, 'blush', '发红', 'to red'],
  [7, 'rain', '泪水', 'tears'],
  [8, 'petals', '花瓣', 'petals'],
  [8, 'sunrise', '太阳', 'sunrise'],
  [8, 'bloom', '开放了', 'showed'],
  [8, 'yawn', '哈欠', 'yawned'],
  [8, 'wind', '穿堂风', 'drafts'],
  [8, 'cough', '咳嗽', 'coughed'],
  [8, 'love', '爱她', 'love her'],
  [9, 'flock', '候鸟', 'wild birds'],
  [9, 'rain', '哭出来', 'tears'],
  [9, 'smile', '幸福', 'happy'],
  [10, 'yawn', '哈欠', 'yawned'],
  [10, 'blush', '羞愧', 'embarrassed'],
  [10, 'command', '命令', 'order'],
  [11, 'clap', '拍起巴掌', 'clapped his hands'],
  [11, 'lift', '举起', 'raised'],
  [12, 'sway', '喝酒', 'drinking'],
  [12, 'fade', '忘却', 'forget'],
  [12, 'blush', '羞愧', 'ashamed'],
  [12, 'quiet', '再也不开口', 'silence'],
  [13, 'count', '五亿', 'Five hundred'],
  [13, 'count', '计算', 'count'],
  [14, 'light', '点着了', 'lights'],
  [14, 'dim', '熄灭', 'put out'],
  [14, 'turn', '转一圈', 'turn'],
  [15, 'waves', '海洋', 'oceans'],
  [15, 'ink', '墨水', 'ink'],
  [15, 'fade', '短暂', 'ephemeral'],
  [16, 'dance', '芭蕾舞', 'ballet'],
  [17, 'dunes', '沙漠', 'desert'],
  [17, 'quiet', '沉默', 'silent'],
  [17, 'alone', '孤独', 'lonely'],
  [17, 'smile', '微笑', 'smiled'],
  [18, 'three', '三枚花瓣', 'three petals'],
  [18, 'wind', '风', 'wind'],
  [18, 'roots', '根', 'roots'],
  [19, 'alone', '孤独', 'alone'],
  [20, 'meadow', '草丛', 'grass'],
  [20, 'rain', '哭泣', 'cried'],
  [21, 'bond', '驯服', 'tamed'],
  [21, 'steps', '脚步声', 'step'],
  [21, 'sunlit', '金黄色', 'golden'],
  [21, 'wheat', '麦浪', 'wind in the wheat'],
  [21, 'closer', '更近些', 'closer'],
  [21, 'clock', '四点钟', "four o'clock"],
  [21, 'dance', '跳舞', 'dance'],
  [21, 'quiet', '秘密', 'secret'],
  [21, 'love', '用心', 'the heart'],
  [22, 'thunder', '雷鸣', 'thunder'],
  [22, 'yawn', '哈欠', 'yawning'],
  [23, 'thirst', '口渴', 'thirst'],
  [23, 'clock', '五十三分钟', 'fifty-three minutes'],
  [23, 'stroll', '悠哉游哉', 'leisure'],
  [24, 'quiet', '沉默', 'silence'],
  [24, 'sleep', '睡着了', 'asleep'],
  [24, 'light', '灯焰', 'flame'],
  [25, 'turn', '转动', 'working'],
  [25, 'song', '唱起歌来', 'singing'],
  [25, 'honey', '蜂蜜', 'honey'],
  [26, 'steps', '脚印', 'track'],
  [26, 'jump', '一跳', 'leaped'],
  [26, 'run', '跑过去', 'running'],
  [26, 'laugh', '笑声', 'laughter'],
  [26, 'settle', '倒在', 'fell'],
  [27, 'listen', '倾听', 'listen'],
  [27, 'rain', '泪珠', 'tears'],
  [27, 'sad', '凄凉', 'saddest'],
  [27, 'clock', '等一等', 'Wait'],
  [27, 'home', '他又回来了', 'he has come back'],
] as const

export type Moment = (typeof moments)[number]

type Effect = Moment[1]

const scenes = new Set<Effect>([
  'light',
  'dim',
  'thirst',
  'ink',
  'smile',
  'sad',
  'blush',
  'window',
  'petals',
  'sunrise',
  'three',
  'forest',
  'pencils',
  'frost',
  'child',
  'sleep',
  'alone',
  'dunes',
  'thunder',
  'sprout',
  'clock',
  'steps',
  'thorns',
  'rain',
  'wind',
  'flock',
  'clap',
  'waves',
  'roots',
  'meadow',
  'bond',
  'wheat',
  'song',
  'honey',
  'love',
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
  'run',
  'stroll',
  'sway',
  'closer',
  'settle',
  'bloom',
  'tiny',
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

  if (!scenes.has(effect)) return

  const drawing = illustration(
    'scene-' + effect,
    100,
    effect === 'forest' ? 50 : 26,
  )

  drawing.setAttribute(
    'preserveAspectRatio',
    ['forest', 'dunes', 'pencils'].includes(effect) ? 'none' : 'xMidYMid slice',
  )
  mark.append(drawing)
}
