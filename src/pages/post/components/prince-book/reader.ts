import { paint } from './illustrator'
import type { BlogLocale } from '@/features/posts/read-posts'

// 章号和段号从 1 开始。两个底本分段不同，插画始终接在相应的文字之后。
type Plate = [
  chapter: number,
  zhParagraph: number,
  enParagraph: number,
  zh: string,
  en: string,
  start: number,
  end: number,
]

const plates: Plate[] = [
  [
    1,
    3,
    3,
    '第一号画，吞下大象的巨蟒',
    'Drawing Number One, a boa constrictor',
    0.04,
    0.41,
  ],
  [
    1,
    6,
    6,
    '第二号画，巨蟒肚里的大象',
    'Drawing Number Two, the elephant inside',
    0.47,
    0.7,
  ],
  [
    2,
    6,
    6,
    '飞行员在沙漠里遇见小王子',
    'The pilot meets the little prince in the desert',
    0.354,
    0.377,
  ],
  [
    2,
    16,
    16,
    '飞行员画的第一只羊',
    'The first drawing of a sheep',
    0.425,
    0.511,
  ],
  [
    2,
    25,
    27,
    '小王子端详装着羊的箱子',
    'The little prince looks at the box',
    0.749,
    0.874,
  ],
  [
    3,
    11,
    14,
    '小王子指着星球',
    'The prince points toward his planet',
    0.18,
    0.52,
  ],
  [
    4,
    5,
    7,
    '天文学家与小行星 B 612',
    'The astronomer and asteroid B 612',
    0.26,
    0.73,
  ],
  [
    5,
    15,
    15,
    '猴面包树的根须缠住了星球',
    'Baobabs overtaking the planet',
    0.613,
    0.82,
  ],
  [
    6,
    8,
    9,
    '小王子坐在椅子上看日落',
    'Watching the sunset from a chair',
    0.06,
    0.8,
  ],
  [
    7,
    6,
    6,
    '小王子俯身端详玫瑰的刺',
    'Looking at the thorns of the rose',
    0.14,
    0.62,
  ],
  [8, 10, 11, '小王子给玫瑰浇水', 'Watering the rose', 0.15, 0.49],
  [
    8,
    18,
    19,
    '玻璃罩轻轻落下',
    'The glass globe settles over the rose',
    0.62,
    0.81,
  ],
  [
    9,
    16,
    17,
    '候鸟带着小王子飞走',
    'The migrating birds carry the prince away',
    0.28,
    0.65,
  ],
  [10, 4, 3, '站在国王面前的小王子', 'The king greets his visitor', 0.21, 0.55],
  [
    11,
    8,
    8,
    '爱虚荣的人举帽致意',
    'The conceited man tips his hat',
    0.16,
    0.68,
  ],
  [12, 2, 2, '坐在酒瓶旁的酒鬼', 'The tippler among his bottles', 0.18, 0.65],
  [
    13,
    3,
    3,
    '商人在账本上数星星',
    'Counting the stars in a ledger',
    0.14,
    0.68,
  ],
  [14, 3, 3, '点灯人和他的路灯', 'The lamplighter and his lamp', 0.05, 0.3],
  [15, 3, 3, '地理学家摊开大书', 'The geographer with his book', 0.18, 0.63],
  [
    16,
    3,
    3,
    '地球上的路灯依次亮起',
    'Lamps lighting up around the Earth',
    0.08,
    0.71,
  ],
  [17, 7, 7, '沙漠中的金蛇', 'The golden snake in the sand', 0.12, 0.5],
  [18, 1, 1, '沙漠中一朵三瓣的小花', 'A flower with three petals', 0.2, 0.61],
  [
    19,
    3,
    4,
    '山顶上的小王子听着回声',
    'Listening to the echo on the summit',
    0.42,
    0.7,
  ],
  [20, 5, 5, '开满玫瑰的花园', 'A garden of roses', 0.17, 0.53],
  [21, 7, 7, '苹果树下的狐狸', 'The fox under the apple tree', 0.08, 0.28],
  [
    21,
    37,
    37,
    '小王子在麦田边慢慢靠近狐狸',
    'Growing closer in the wheat field',
    0.3,
    0.58,
  ],
  [21, 57, 56, '小王子与狐狸告别', 'Saying goodbye to the fox', 0.668, 0.818],
  [
    22,
    5,
    5,
    '列车从扳道工身边驶过',
    'The passing trains and the switchman',
    0.04,
    0.64,
  ],
  [
    23,
    5,
    5,
    '商人伸出手掌，掌心有一粒药丸',
    'A pill in the merchant’s palm',
    0.14,
    0.61,
  ],
  [
    24,
    27,
    27,
    '飞行员抱着睡着的小王子走过沙漠',
    'Carrying the sleeping prince across the sand',
    0.24,
    0.55,
  ],
  [25, 9, 10, '一桶水缓缓升到井口', 'Drawing water from the well', 0.07, 0.45],
  [26, 1, 1, '井边的石墙', 'The stone wall near the well', 0.06, 0.31],
  [
    26,
    84,
    85,
    '小王子在星光中轻轻倒下',
    'The little prince falls gently in the starlight',
    0.55,
    0.91,
  ],
  [
    27,
    3,
    3,
    '羊、嘴套和玫瑰',
    'The sheep, the muzzle and the rose',
    0.36,
    0.54,
  ],
  [27, 8, 8, '沙丘上方的一颗星', 'A star above the dunes', 0.82, 1],
]

export function illustrate(root: HTMLElement, locale: BlogLocale) {
  const chapters: Element[][] = []
  const pictures = new Map<HTMLCanvasElement, Scene>()

  for (const node of root.querySelectorAll('h2,p')) {
    if (node.tagName === 'H2') chapters.push([])
    else chapters.at(-1)?.push(node)
  }

  for (const spec of plates) {
    const [chapter, zhIndex, enIndex, zh, en, start, end] = spec

    const paragraph =
      chapters[chapter - 1]?.[(locale === 'en' ? enIndex : zhIndex) - 1]

    if (!paragraph) continue

    const canvas = document.createElement('canvas')

    canvas.className = 'folio-picture'
    canvas.dataset.chapter = String(chapter)
    canvas.width = canvas.height = 0
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', locale === 'en' ? en : zh)
    paragraph.after(canvas)
    pictures.set(canvas, { chapter, start, end, time: 0 })
  }

  if (!pictures.size) return () => {}

  return observePictures(root, pictures)
}

type Scene = {
  chapter: number
  start: number
  end: number
  time: number
}

function observePictures(
  root: HTMLElement,
  pictures: Map<HTMLCanvasElement, Scene>,
) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const theme = matchMedia('(prefers-color-scheme: dark)')
  const visible = new Set<HTMLCanvasElement>()
  const duration = 12
  let frame = 0
  let last: number | undefined
  let night = false
  let redrawAll = false

  function render() {
    frame = 0
    if (!visible.size || document.hidden) return

    const now = performance.now()
    const delta = Math.min(100, now - (last ?? now))

    last = now

    let moving = false

    for (const canvas of visible) {
      const scene = pictures.get(canvas)!

      if (!redrawAll && scene.time >= duration) continue

      const { chapter, start, end } = scene

      // 三秒内完成主要动作，围巾、麦浪等细节以较慢的节奏继续。
      scene.time = Math.min(duration, scene.time + delta / 1000)

      const t = reduce.matches ? 1 : Math.min(scene.time / 3, 1)

      paint(
        canvas,
        chapter,
        start + (end - start) * t,
        scene.time * 1.25,
        night,
      )
      if (scene.time < duration) moving = true
    }

    redrawAll = false
    if (!reduce.matches && moving) frame = requestAnimationFrame(render)
  }

  function sync() {
    cancelAnimationFrame(frame)
    night = getComputedStyle(root).colorScheme === 'dark'
    last = undefined
    redrawAll = true
    render()
  }

  function resize() {
    // 播放中下一帧会按新尺寸绘制，无须因地址栏伸缩而重置计时。
    if (frame) redrawAll = true
    else sync()
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const canvas = entry.target as HTMLCanvasElement

      if (entry.isIntersecting) visible.add(canvas)
      else {
        visible.delete(canvas)
        canvas.width = canvas.height = 0
      }
    }

    sync()
  })

  const preferences = new MutationObserver(sync)

  preferences.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
  for (const canvas of pictures.keys()) observer.observe(canvas)

  document.addEventListener('visibilitychange', sync)
  reduce.addEventListener('change', sync)
  theme.addEventListener('change', sync)
  window.addEventListener('resize', resize)

  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    preferences.disconnect()
    visible.clear()
    window.removeEventListener('resize', resize)
    document.removeEventListener('visibilitychange', sync)
    reduce.removeEventListener('change', sync)
    theme.removeEventListener('change', sync)
    for (const canvas of pictures.keys()) canvas.remove()
  }
}
