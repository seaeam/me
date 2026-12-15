import sheet from './sketches/emblems.svg?no-inline'
import type { BlogLocale } from '@/features/posts/read-posts'

// 小画跟随情节。比如国王在第十章登场，此后提起他时不再重复王冠。
type Subject = [chapters: number[], zh: string, en: string]

const subjects: Record<string, Subject> = {
  snake: [
    [1, 17, 26],
    '蟒蛇|巨蟒|蛇',
    'boa constrictors|boa constrictor|snake',
  ],
  hat: [[1, 11], '帽子', 'hat'],
  elephant: [[1], '大象', 'elephant|elephants'],
  sheep: [[2, 27], '小羊|一只羊', 'sheep'],
  ram: [[2], '公羊', 'ram'],
  box: [[2], '箱子|盒子', 'box'],
  prince: [[2], '小王子', 'little prince'],
  plane: [[3], '飞机', 'airplanes|airplane|plane'],
  planet: [[3, 26], '星球|行星', 'planet|my star'],
  telescope: [[4], '望远镜', 'telescope'],
  chair: [[6], '椅子', 'chair'],
  can: [[8], '喷壶', 'sprinkling-can'],
  extinct: [[9], '死火山', 'extinct volcano'],
  globe: [[9, 21], '玻璃罩子|花罩|罩子', 'glass globe'],
  crown: [[10], '国王', 'king'],
  bottle: [[12], '酒瓶', 'bottles'],
  map: [[15], '地理学家', 'geographer'],
  volcano: [[15], '火山', 'volcanoes|volcano'],
  earth: [[16], '地球', 'earth'],
  mountain: [[19], '高山|山峰', 'mountain|peaks'],
  rose: [[21, 25], '玫瑰花|玫瑰', 'roses|rose'],
  doll: [[22], '布娃娃', 'rag doll'],
  fox: [[24, 25], '狐狸', 'fox'],
  bucket: [[25], '水桶', 'bucket'],
  muzzle: [[25], '嘴套子|嘴套', 'muzzle'],
  wall: [[26], '石墙', 'wall'],
  scarf: [[26], '围脖', 'muffler'],
  bell: [[26], '小铃铛|铃铛', 'bells'],
}

const svgNS = 'http://www.w3.org/2000/svg'

// 图形只引用本地线稿，不把图标字符混进朗读或复制的原文。
export function illustration(name: string, width: number, height: number) {
  const svg = document.createElementNS(svgNS, 'svg')

  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height)
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  for (const id of [name, name + '-motion']) {
    const use = document.createElementNS(svgNS, 'use')

    use.setAttribute('href', sheet + '#' + id)
    svg.append(use)
  }

  return svg
}

export function createEmblems(locale: BlogLocale) {
  const names = new Map<string, string>()
  const seen = new Set<string>()

  for (const [name, [, zh, en]] of Object.entries(subjects)) {
    for (const word of (locale === 'zh' ? zh : en).split('|'))
      names.set(word, name)
  }

  const terms = [...names.keys()].sort((a, b) => b.length - a.length).join('|')

  const pattern =
    locale === 'zh'
      ? new RegExp(terms, 'gu')
      : new RegExp('\\b(?:' + terms + ')\\b', 'gi')

  return (p: HTMLElement, chapter: number) => {
    if (
      p.matches('[data-vignette],[data-echo]') ||
      p.querySelector('[data-frame],[data-ending]')
    )
      return

    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    let node: Node | null

    while ((node = walker.nextNode())) {
      const text = node as Text

      if (text.parentElement?.closest('[data-moment]')) continue

      for (const match of text.data.matchAll(pattern)) {
        const name = names.get(match[0].toLowerCase())!
        const key = chapter + '/' + name

        if (seen.has(key) || !subjects[name][0].includes(chapter)) continue

        // 小画以整个词为锚点，行末不会单独换行。
        const word = text.splitText(match.index)
        const anchor = document.createElement('span')
        const icon = illustration(name, 40, 28)

        anchor.className = 'folio-subject'
        icon.dataset.emblem = name
        word.splitText(match[0].length)
        word.replaceWith(anchor)
        anchor.append(word, icon)
        seen.add(key)

        return
      }
    }
  }
}
