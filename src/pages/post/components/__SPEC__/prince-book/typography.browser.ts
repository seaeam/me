// 在《小王子》实页运行，DOM 模拟环境无法测量字形和断行后的行宽。
export async function checkParagraphEdges() {
  const text = document.querySelector<HTMLElement>('.folio-reader .folio-text')
  const opening = text?.querySelector<HTMLElement>('h2 + p')

  if (!opening) throw new Error('请先进入手机阅读模式')

  await document.fonts.ready

  const range = document.createRange()

  range.selectNodeContents(opening)

  const bounds = opening.getBoundingClientRect()
  const height = parseFloat(getComputedStyle(opening).lineHeight)
  const lines: { left: number; right: number }[] = []

  // 跨行的彩色词会产生多个矩形，自动断词的连字符也可能独占一个。
  for (const { top, bottom, left, right } of range.getClientRects()) {
    if (left === right) continue

    const row = Math.floor(((top + bottom) / 2 - bounds.top) / height)
    const line = lines[row]

    if (line) {
      line.left = Math.min(line.left, left)
      line.right = Math.max(line.right, right)
    } else lines[row] = { left, right }
  }

  if (lines.length < 2) throw new Error('首段没有换行')

  for (const line of lines.slice(0, -1)) {
    if (
      Math.abs(line.left - bounds.left) > 1 ||
      Math.abs(line.right - bounds.right) > 1
    )
      throw new Error(
        '正文未对齐，右侧剩余 ' + (bounds.right - line.right).toFixed(1) + 'px',
      )
  }

  const last = lines.at(-1)!

  if (
    Math.abs(last.left - bounds.left) > 1 ||
    getComputedStyle(opening).textAlignLast === 'justify'
  )
    throw new Error('末行应自然靠左')
}

export async function checkReadingFace() {
  const p = document.querySelector<HTMLElement>(
    '.folio:not(.animated) .folio-text h2 + p',
  )

  if (!p) throw new Error('请先进入阅读模式')

  const face = p.matches(':lang(en)') ? 'Itim' : 'Xiaolai'
  const style = getComputedStyle(p)

  const loaded = await document.fonts.load(
    style.fontSize + ' ' + face,
    p.textContent ?? '',
  )

  if (!style.fontFamily.startsWith(face) || !loaded.length)
    throw new Error('正文未使用 ' + face)
}

export async function checkReadingInk() {
  const text = document.querySelector<HTMLElement>(
    '.folio:not(.animated) .folio-text',
  )

  const mark = text?.querySelector<HTMLElement>(
    '[data-vignette="sunset"] [data-brush="sunset"]',
  )

  const speech = mark?.closest<HTMLElement>('.folio-speech')
  const paragraph = mark?.closest('p')

  if (!text || !mark || !speech || !paragraph) throw new Error('未找到日落原句')

  const colors = [text, speech, mark].map((el) => getComputedStyle(el).color)

  if (new Set(colors).size !== 3)
    throw new Error('旁白、引语和日落应有不同的墨色')
  if (
    getComputedStyle(paragraph).textAlign !== 'center' ||
    getComputedStyle(paragraph, '::before').backgroundImage === 'none'
  )
    throw new Error('日落一段缺少居中的线描')

  paragraph.scrollIntoView({ block: 'center', behavior: 'instant' })
  for (let i = 0; i < 12 && !paragraph.hasAttribute('data-lit'); i++)
    await new Promise(requestAnimationFrame)

  const moving =
    getComputedStyle(paragraph, '::before').animationName !== 'none'

  if (moving === matchMedia('(prefers-reduced-motion: reduce)').matches)
    throw new Error('日落动效未遵循系统设置')
  if (document.documentElement.scrollWidth > window.innerWidth)
    throw new Error('正文横向溢出')
}

export async function checkChapterNumbers() {
  await document.fonts.ready
  for (const h of document.querySelectorAll('.folio-text h2')) {
    const line = parseFloat(getComputedStyle(h).lineHeight)

    if (h.getBoundingClientRect().height > line + 1)
      throw new Error(h.textContent + ' 的章号折行了')
  }
}

export async function checkVersePunctuation() {
  await document.fonts.ready

  const range = document.createRange()

  for (const p of document.querySelectorAll(
    '.folio-text p[data-vignette]:lang(zh)',
  )) {
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    let node: Node | null
    let previous = 0

    while ((node = walker.nextNode())) {
      const data = (node as Text).data

      for (let i = 0; i < data.length; i++) {
        range.setStart(node, i)
        range.setEnd(node, i + 1)

        const top = range.getBoundingClientRect().top

        if (/[，。？”]/.test(data[i]) && top - previous > 10)
          throw new Error(p.getAttribute('data-vignette') + ' 的标点落在行首')

        previous = top
      }
    }
  }
}

export async function checkReadingLoops() {
  const text = document.querySelector('.folio:not(.animated) .folio-text')

  if (!text) throw new Error('请先进入阅读模式')

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  async function check(el: Element, pseudo?: string) {
    el.scrollIntoView({ block: 'center', behavior: 'instant' })

    for (let i = 0; i < 12 && !el.hasAttribute('data-lit'); i++)
      await new Promise(requestAnimationFrame)

    const style = getComputedStyle(el, pseudo)

    if (
      reduced
        ? style.animationName !== 'none'
        : !style.animationIterationCount.includes('infinite')
    )
      throw new Error(
        (el.textContent ?? '').slice(0, 12) +
          (reduced ? ' 应保持静止' : ' 的动效没有持续播放'),
      )
  }

  for (const brush of [
    'leaves',
    'pencil',
    'star',
    'rose',
    'sunset',
    'water',
    'wheat',
  ]) {
    const mark = text.querySelector('[data-brush="' + brush + '"]')

    if (!mark) throw new Error('缺少笔触 ' + brush)

    if (getComputedStyle(mark).animationName !== 'none')
      throw new Error(brush + ' 的文字不应循环变色或加深阴影')
    if (brush === 'star') await check(mark, '::after')
  }

  for (const drawing of text.querySelectorAll(
    '[data-vignette],h2:first-of-type',
  ))
    await check(drawing, '::before')

  const echo = text.querySelector('[data-echo]')

  if (!echo) throw new Error('缺少山谷回声')

  echo.scrollIntoView({ behavior: 'instant', block: 'center' })
  for (let i = 0; i < 12 && !echo.hasAttribute('data-lit'); i++)
    await new Promise(requestAnimationFrame)

  for (const line of echo.querySelectorAll('.folio-phrase')) {
    const style = getComputedStyle(line)

    if (
      (style.animationName !== 'none') === reduced ||
      style.animationIterationCount !== '1'
    )
      throw new Error('回声应依次回应一次，减少动态效果时保持静止')
  }
}

export async function checkWordPictures() {
  const text = document.querySelector('.folio:not(.animated) .folio-text')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  for (const name of ['rose', 'globe', 'planet', 'fox']) {
    const el = text?.querySelector<SVGSVGElement>(
      '[data-emblem="' + name + '"]',
    )

    if (!el) throw new Error('缺少词旁装饰 ' + name)

    el.scrollIntoView({ behavior: 'instant', block: 'center' })
    for (
      let i = 0;
      i < 24 && (!el.hasAttribute('data-lit') || !el.getBBox().width);
      i++
    )
      await new Promise(requestAnimationFrame)

    if (!el.getBBox().width || getComputedStyle(el).position !== 'absolute')
      throw new Error('图案未显示或占用字宽 ' + name)

    const moving = getComputedStyle(
      el.lastElementChild!,
    ).animationIterationCount.includes('infinite')

    if (moving === reduced)
      throw new Error('词旁装饰没有按系统偏好播放 ' + name)
  }
}

export async function checkSayings() {
  const text = document.querySelector('.folio:not(.animated) .folio-text')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const effects = new Set<string>()

  for (const name of ['heart', 'hours', 'oasis', 'ties', 'laughter']) {
    const drawing = text?.querySelector<SVGSVGElement>(
      '[data-ending="' + name + '"]',
    )

    const phrase = drawing?.parentElement?.querySelector('[data-verse]')

    if (!drawing || !phrase) throw new Error('缺少名句或段尾画 ' + name)

    drawing.scrollIntoView({ behavior: 'instant', block: 'center' })
    for (
      let i = 0;
      i < 24 && (!drawing.hasAttribute('data-lit') || !drawing.getBBox().width);
      i++
    )
      await new Promise(requestAnimationFrame)

    if (!drawing.getBBox().width || drawing.getBoundingClientRect().width > 180)
      throw new Error('段尾画未正确显示 ' + name)

    if (getComputedStyle(phrase).animationName !== 'none')
      throw new Error('名句文字应保持稳定 ' + name)

    const style = getComputedStyle(drawing.lastElementChild!)

    if (
      reduced
        ? style.animationName !== 'none'
        : !style.animationIterationCount.includes('infinite')
    )
      throw new Error('段尾画未按系统偏好播放 ' + name)

    effects.add(style.animationName)
  }

  if (!reduced && effects.size < 5) throw new Error('不同情境的名句动效重复')
}

export async function checkPhoneOpening() {
  const reader = document.querySelector('.folio-reader')
  const cover = reader?.querySelector('.prince-opening')
  const dedication = reader?.querySelector('.folio-text p')

  if (!cover || !dedication) throw new Error('请先进入手机阅读模式')

  const bottom = cover.getBoundingClientRect().bottom + window.scrollY

  if (Math.abs(bottom - window.innerHeight) > 1)
    throw new Error('手机页头和导航没有刚好占满一屏')
  if (
    dedication.getBoundingClientRect().top + window.scrollY < bottom ||
    reader?.querySelector('select')
  )
    throw new Error('页头之后应直接进入献词')
}

export async function checkMoments() {
  const root = document.querySelector('.folio:not(.animated) .folio-text')

  if (!root) throw new Error('请先进入阅读模式')

  await document.fonts.ready

  const range = document.createRange()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  for (const svg of root.querySelectorAll('[data-emblem]')) {
    const box = svg.getBoundingClientRect()
    const subject = svg.previousSibling as Text

    range.selectNodeContents(subject)

    const word = range.getBoundingClientRect()

    if (box.left < 0 || box.right > innerWidth || box.bottom > word.top + 5)
      throw new Error(subject.data.slice(-16) + ' 的小画脱离了对应的词')
  }

  for (const mark of root.querySelectorAll('[data-moment]')) {
    const p = mark.closest('p')!
    const bounds = p.getBoundingClientRect()
    const box = mark.getBoundingClientRect()

    if (box.left < bounds.left - 1 || box.right > bounds.right + 1)
      throw new Error(mark.textContent + ' 超出正文')

    const svg = mark.querySelector('svg')

    if (svg && !svg.getBBox().width) throw new Error(mark.textContent + ' 缺图')
    if (!mark.matches(':lang(zh)')) continue

    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)

    walker.currentNode = mark

    let node: Node | null

    while ((node = walker.nextNode())) {
      if (mark.contains(node) || !node.textContent) continue
      if (/^[，。！？…”]/.test(node.textContent)) {
        range.setStart(node, 0)
        range.setEnd(node, 1)
        if (range.getBoundingClientRect().left <= bounds.left + 1)
          throw new Error(mark.textContent + ' 后的标点落在行首')
      }

      break
    }
  }

  for (const selector of [
    '[data-moment="jump"] .folio-glyph',
    '[data-frame="forest"] [data-part="kitten"]',
    '[data-moment="light"] use:last-child',
    '[data-moment="thirst"] use:last-child',
    '[data-moment="ink"] use:last-child',
  ]) {
    const el = root.querySelector(selector)

    if (!el) throw new Error('缺少动作或场景 ' + selector)

    const mark = el.closest('[data-moment]')!

    mark.scrollIntoView({ block: 'center', behavior: 'instant' })
    for (let i = 0; i < 20 && !mark.hasAttribute('data-lit'); i++)
      await new Promise(requestAnimationFrame)

    const style = getComputedStyle(el)

    if ((style.animationName !== 'none') === reduced)
      throw new Error('动效未遵循系统设置 ' + selector)
    if (!reduced && style.animationIterationCount !== 'infinite')
      throw new Error('动作不应在入场后停止 ' + selector)
  }
}

// 检查完整关键帧，避免在阴影刚好消失的一帧误判。
export async function checkInkStability() {
  const text = document.querySelector('.folio:not(.animated) .folio-text')

  if (!text) throw new Error('请先进入阅读模式')

  for (const selector of [
    '[data-verse="flight"]',
    '[data-moment="alone"]',
    '[data-moment="blush"]',
    '[data-moment="bloom"]',
    '[data-moment="light"]',
    '[data-echo]',
    '[data-ending="return"]',
  ]) {
    const mark = text.querySelector(selector)

    if (!mark) throw new Error('缺少阅读场景 ' + selector)

    mark.scrollIntoView({ block: 'center', behavior: 'instant' })
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)

    for (const animation of mark
      .closest('p')!
      .getAnimations({ subtree: true })) {
      if (!(animation.effect instanceof KeyframeEffect)) continue

      for (const frame of animation.effect.getKeyframes()) {
        if (
          'textShadow' in frame ||
          'boxShadow' in frame ||
          String(frame.filter).includes('drop-shadow')
        )
          throw new Error(selector + ' 仍在反复改变阴影')
      }
    }
  }
}

// 装饰的两端必须真正跨过字身。只在词上方叠一枚小图无法通过此检查。
export async function checkFrames() {
  const root = document.querySelector('.folio:not(.animated) .folio-text')

  if (!root) throw new Error('请先进入阅读模式')

  await document.fonts.ready

  const frames = root.querySelectorAll<SVGSVGElement>('svg.folio-frame')
  const range = document.createRange()

  if (!frames.length) throw new Error('未找到词语两侧的插画')

  for (const frame of frames) {
    const mark = frame.parentElement!
    const bounds = frame.getBoundingClientRect()

    for (const icon of mark.closest('p')!.querySelectorAll('[data-emblem]')) {
      const other = icon.getBoundingClientRect()

      const width =
        Math.min(bounds.right, other.right) - Math.max(bounds.left, other.left)

      const height =
        Math.min(bounds.bottom, other.bottom) - Math.max(bounds.top, other.top)

      if (width > 1 && height > 1)
        throw new Error(mark.textContent + ' 与邻行的小画重叠')
    }

    const word = document.createTreeWalker(mark, NodeFilter.SHOW_TEXT)
    const first = word.nextNode()!
    let last = first

    while (word.nextNode()) last = word.currentNode

    range.setStart(first, 0)
    range.setEnd(last, last.textContent!.length)

    const box = range.getBoundingClientRect()

    const parts = Array.from(frame.querySelectorAll('use'), (use) =>
      use.getBoundingClientRect(),
    )

    if (
      parts.some((rect) => !rect.width || !rect.height) ||
      !parts.some((rect) => rect.left < box.left) ||
      !parts.some((rect) => rect.right > box.right) ||
      !parts.some((rect) => rect.bottom > box.top + box.height / 2) ||
      bounds.top >= box.top
    )
      throw new Error(mark.textContent + ' 的场景没有围住文字')
  }
}

export async function checkFrameMotion() {
  const root = document.querySelector('.folio:not(.animated) .folio-text')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const motions = new Set<string>()

  if (!root?.querySelector('[data-frame]')) throw new Error('缺少随文场景')

  for (const mark of root.querySelectorAll('[data-frame]')) {
    mark.scrollIntoView({ block: 'center', behavior: 'instant' })
    for (let i = 0; i < 18 && !mark.hasAttribute('data-lit'); i++)
      await new Promise(requestAnimationFrame)

    const animations = mark.getAnimations({ subtree: true })

    if (reduced) {
      if (animations.length) throw new Error(mark.textContent + ' 应保持静止')

      continue
    }

    const parts = [...mark.querySelectorAll('[data-part]')]

    const active = parts.filter(
      (part) => getComputedStyle(part).animationIterationCount === 'infinite',
    )

    if (!active.length || active.length === parts.length)
      throw new Error(mark.textContent + ' 应只让局部持续运动')

    for (const part of active) motions.add(getComputedStyle(part).animationName)

    for (const { effect } of animations) {
      if (!(effect instanceof KeyframeEffect)) continue
      if (
        !effect.target?.closest('svg') ||
        effect.target.matches('.folio-frame, .folio-frame use:first-child')
      )
        throw new Error(mark.textContent + ' 不应带动字身或整片背景')
    }
  }

  if (!reduced && motions.size < 8) throw new Error('不同场景应有各自的动作')

  // 最后一处仍在视口内，开头的场景应该已经停了。
  const first = root.querySelector('[data-frame]')!

  if (first.getAnimations({ subtree: true }).length)
    throw new Error('屏幕外的场景仍在播放')
}

export async function checkEllipses() {
  await document.fonts.ready

  const range = document.createRange()

  for (const term of document.querySelectorAll(
    '.folio-text:lang(en) .folio-unit > [data-verse]',
  )) {
    const dots = term.nextSibling

    if (!(dots instanceof Text) || !/^ (?:\. \.|…)/u.test(dots.data)) continue

    const words = document.createTreeWalker(term, NodeFilter.SHOW_TEXT)
    let node: Node | null

    while ((node = words.nextNode())) {
      if (node.textContent) range.selectNodeContents(node)
    }

    const line = range.getBoundingClientRect()

    range.setStart(dots, 1)
    range.setEnd(dots, 2)
    if (range.getBoundingClientRect().top >= line.bottom)
      throw new Error(term.textContent + ' 后的省略号另起一行')
  }
}
