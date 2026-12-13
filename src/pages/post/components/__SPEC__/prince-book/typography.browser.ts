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
  for (let i = 0; i < 12 && !mark.hasAttribute('data-lit'); i++)
    await new Promise(requestAnimationFrame)

  const moving = getComputedStyle(mark).animationName !== 'none'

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

    const trigger = el.closest('[data-echo]') ?? el

    for (let i = 0; i < 12 && !trigger.hasAttribute('data-lit'); i++)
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

    await check(mark)
    if (brush === 'star') await check(mark, '::after')
  }

  for (const drawing of text.querySelectorAll(
    '[data-vignette],h2:first-of-type',
  ))
    await check(drawing, '::before')

  for (const line of text.querySelectorAll('[data-echo] .folio-phrase'))
    await check(line)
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
      i < 24 &&
      (!phrase.hasAttribute('data-lit') ||
        !drawing.hasAttribute('data-lit') ||
        !drawing.getBBox().width);
      i++
    )
      await new Promise(requestAnimationFrame)

    if (!drawing.getBBox().width || drawing.getBoundingClientRect().width > 180)
      throw new Error('段尾画未正确显示 ' + name)

    for (const el of [phrase, drawing.lastElementChild!]) {
      const style = getComputedStyle(el)

      if (
        reduced
          ? style.animationName !== 'none'
          : !style.animationIterationCount.includes('infinite')
      )
        throw new Error('名句动效未按系统偏好播放 ' + name)

      effects.add(style.animationName)
    }
  }

  if (!reduced && effects.size < 8) throw new Error('不同情境的名句动效重复')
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
