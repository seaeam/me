import sheet from './sketches/emblems.svg?no-inline'
import type { BlogLocale } from '@/features/posts/read-posts'

const subjects = {
  globe: ['玻璃罩子|花罩|罩子', 'glass globe'],
  fox: ['狐狸', 'fox'],
  rose: ['玫瑰花|玫瑰', 'roses|rose'],
  planet: ['小行星|星球|行星|地球', 'planets|planet|asteroid|earth'],
  sheep: ['小羊|一只羊', 'sheep'],
  plane: ['飞机', 'airplane|plane'],
  box: ['箱子|盒子', 'box'],
  tree: ['猴面包树', 'baobabs|baobab'],
  sunset: ['日落|夕阳', 'sunsets|sunset'],
  butterfly: ['蝴蝶', 'butterflies'],
  crown: ['国王', 'king'],
  lantern: ['路灯|灯焰', 'street lamp|lamp'],
  wheat: ['麦田|麦子', 'wheat fields|wheat'],
  well: ['水井|一口井|这口井', 'a well|the well'],
  drop: ['水泉|泪水|泪珠', 'tears|spring of fresh water'],
  train: ['快车|列车', 'express train|train'],
  bell: ['小铃铛|铃铛', 'bells'],
  mountain: ['火山|高山', 'volcanoes|volcano|mountain'],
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
      names.set(word, name)
  }

  const terms = [...names.keys()].sort((a, b) => b.length - a.length).join('|')

  const pattern =
    locale === 'zh'
      ? new RegExp(terms, 'gu')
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

    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    let node: Node | null
    const chosen = new Map<string, { text: Text; end: number }>()

    while ((node = walker.nextNode())) {
      const text = node as Text

      for (const match of text.data.matchAll(pattern)) {
        const name = names.get(match[0].toLowerCase())!

        // 第七章的罩子是给羊的。玻璃罩只用于保护花。
        if (name === 'globe' && chapter === 7) continue
        if (name === 'star' && text.parentElement?.dataset.brush === 'star')
          continue
        if (chosen.has(name) || row - (last.get(name) ?? -10) < 5) continue

        chosen.set(name, { text, end: match.index + match[0].length })
      }
    }

    // 同一段只点缀一两处。倒序切分，前面词语的位置不受后面插图影响。
    const limit = p.textContent.length > (locale === 'zh' ? 36 : 90) ? 2 : 1

    for (const [name, { text, end }] of [...chosen].slice(0, limit).reverse()) {
      const icon = illustration(name, 40, 28)

      icon.dataset.emblem = name
      text.splitText(end)
      text.after(icon)
      last.set(name, row)
    }
  }
}
