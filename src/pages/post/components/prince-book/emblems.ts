import sheet from './sketches/emblems.svg?no-inline'
import type { BlogLocale } from '@/features/posts/read-posts'

const subjects = {
  globe: ['玻璃罩子|花罩|罩子', 'glass globe'],
  fox: ['狐狸', 'fox'],
  rose: ['玫瑰花|玫瑰', 'roses|rose'],
  prince: ['小王子', 'little prince'],
  elephant: ['大象', 'elephant|elephants'],
  hat: ['帽子', 'hat'],
  telescope: ['望远镜', 'telescope'],
  planet: ['小行星|星球|行星|B612', 'planets|planet|asteroid|b-612'],
  earth: ['地球', 'earth'],
  extinct: ['死火山', 'extinct volcano'],
  ram: ['公羊', 'ram'],
  volcano: ['火山', 'volcanoes|volcano'],
  chair: ['椅子', 'chair'],
  can: ['水壶|凉水', 'watering-can'],
  tiger: ['老虎', 'tigers|tiger'],
  caterpillar: ['尺蠖', 'caterpillars'],
  mouse: ['耗子', 'rat'],
  bottle: ['酒瓶', 'bottles'],
  map: ['地理学家', 'geographer'],
  doll: ['布娃娃', 'rag doll'],
  pills: ['药丸', 'pills'],
  bucket: ['水桶', 'bucket'],
  muzzle: ['嘴套子|嘴套', 'muzzle'],
  wall: ['石墙', 'wall'],
  scarf: ['围巾', 'scarf'],
  sheep: ['小羊|一只羊', 'sheep'],
  plane: ['飞机', 'airplanes|airplane|plane'],
  box: ['箱子|盒子', 'box'],
  tree: ['猴面包树', 'baobabs|baobab'],
  sunset: ['日落|夕阳', 'sunsets|sunset'],
  butterfly: ['蝴蝶', 'butterflies'],
  crown: ['国王', 'king'],
  lantern: ['路灯|灯焰|点灯人', 'street lamp|lamp|lamplighters'],
  wheat: ['麦田|麦子', 'wheat fields|wheat'],
  well: ['水井|一口井|这口井', 'a well|the well'],
  drop: ['水泉|泪水|泪珠', 'tears|spring of fresh water'],
  train: ['快车|列车', 'express train|train'],
  bell: ['小铃铛|铃铛', 'bells'],
  mountain: ['高山|山峰', 'mountain|peaks'],
  snake: ['蟒蛇|巨蟒|蛇', 'boa constrictor|snake'],
  bloom: ['一朵花|花儿|我的花|花瓣', 'flower|petals'],
  star: ['星星', 'stars'],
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

  for (const [name, terms] of Object.entries(subjects)) {
    for (const word of terms[locale === 'zh' ? 0 : 1].split('|'))
      names.set(word.toLowerCase(), name)
  }

  const terms = [...names.keys()].sort((a, b) => b.length - a.length).join('|')

  const pattern =
    locale === 'zh'
      ? new RegExp(terms, 'giu')
      : new RegExp('\\b(?:' + terms + ')\\b', 'gi')

  const last = new Map<string, number>()
  let previous = -1
  let row = 0

  return (p: HTMLElement, chapter: number) => {
    if (previous !== chapter) {
      last.clear()
      previous = chapter
    }

    row++
    if (p.dataset.vignette || p.hasAttribute('data-echo')) return

    // 同一物件已经画进词语两侧时，邻近的复述不再另挂一幅小画。
    for (const mark of p.querySelectorAll<HTMLElement>(
      '[data-frame][data-subject]',
    )) {
      last.set(mark.dataset.subject!, row)
    }

    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    let node: Node | null

    const chosen = new Map<
      string,
      { text: Text; start: number; length: number }
    >()

    while ((node = walker.nextNode())) {
      const text = node as Text

      if (text.parentElement?.closest('[data-moment]')) continue

      for (const match of text.data.matchAll(pattern)) {
        let name = names.get(match[0].toLowerCase())!

        // 第七章的罩子是给羊的。玻璃罩只用于保护花。
        if (name === 'globe' && chapter === 7) name = 'muzzle'
        if (name === 'star' && text.parentElement?.dataset.brush === 'star')
          continue
        if (name === 'prince' && last.has(name)) continue
        if (chosen.has(name) || row - (last.get(name) ?? -10) < 5) continue

        chosen.set(name, { text, start: match.index, length: match[0].length })
      }
    }

    // 同一段只点缀一两处。倒序切分，前面词语的位置不受后面插图影响。
    const limit = p.textContent.length > (locale === 'zh' ? 36 : 90) ? 2 : 1

    // 优先照顾本段的关键词，常出现的“小王子”让位给本章的新物件。
    const entries = [...chosen]

    const priority = ([name, { text }]: (typeof entries)[number]) => {
      if (name === 'ram' || name === 'extinct') return 3
      if (text.parentElement?.dataset.brush) return 2
      if (name === 'prince' || name === 'planet') return 0

      return 1
    }

    const selected = new Set(
      [...entries].sort((a, b) => priority(b) - priority(a)).slice(0, limit),
    )

    for (const entry of entries.reverse()) {
      if (!selected.has(entry)) continue

      const [name, { text, start, length }] = entry
      const word = text.splitText(start)
      const anchor = document.createElement('span')
      const icon = illustration(name, 40, 28)

      // 小画以整个词为锚点。行末的绝对定位 SVG 否则会独自换行。
      anchor.className = 'folio-subject'
      icon.dataset.emblem = name
      word.splitText(length)
      word.replaceWith(anchor)
      anchor.append(word, icon)
      last.set(name, row)
    }
  }
}
