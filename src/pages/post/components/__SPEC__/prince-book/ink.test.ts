// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import MarkdownIt from 'markdown-it'
import { afterEach, expect, it, vi } from 'vitest'
import { illuminate } from '../../prince-book/ink'

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['zh', '“你好。”狐狸说，“再见。”', ['“你好。”', '“再见。”']],
  ['en', '"Hello," said the fox. "Goodbye."', ['"Hello,"', '"Goodbye."']],
] as const)('%s 只给引号里的话着色，保留中间的旁白', (locale, line, words) => {
  const root = document.createElement('div')
  const p = document.createElement('p')

  p.textContent = line
  root.append(p)
  illuminate(root, locale)

  expect(p.textContent).toBe(line)
  expect(
    [...p.querySelectorAll('.folio-speech')].map((s) => s.textContent),
  ).toEqual(words)
})

function book(locale: 'zh' | 'en') {
  const root = document.createElement('div')

  const source = readFileSync(
    'content/posts/le-petit-prince/' + locale + '.md',
    'utf8',
  )

  root.innerHTML = new MarkdownIt().render(source.split('---\n').at(-1)!)

  return root
}

it('只观察有动效的小画和动作，离开视口即复位，退出阅读断开观察', () => {
  const root = document.createElement('div')
  const observe = vi.fn()
  const disconnect = vi.fn()
  let enter: (changes: { target: Element; isIntersecting: boolean }[]) => void

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: typeof enter) {
        enter = cb
      }
      observe = observe
      disconnect = disconnect
    },
  )
  root.innerHTML =
    '<h2>I</h2><p>彩色铅笔</p><p>星星</p><p>靠他们自己什么也弄不懂</p><p>原文</p>'

  const dispose = illuminate(root, 'zh')
  const mark = root.querySelector('[data-moment]')!

  expect(observe).toHaveBeenCalledWith(mark)
  expect(observe).toHaveBeenCalledWith(
    root.querySelector('[data-brush="star"]'),
  )
  expect(observe).not.toHaveBeenCalledWith(
    root.querySelector('[data-brush="pencil"]'),
  )
  expect(observe).not.toHaveBeenCalledWith(root.querySelector('[data-verse]'))
  expect(observe).not.toHaveBeenCalledWith(root.lastElementChild)
  expect(mark.hasAttribute('data-lit')).toBe(false)
  enter!([{ target: mark, isIntersecting: true }])
  expect(mark.hasAttribute('data-lit')).toBe(true)
  enter!([{ target: mark, isIntersecting: false }])
  expect(mark.hasAttribute('data-lit')).toBe(false)
  dispose?.()
  expect(disconnect).toHaveBeenCalledOnce()
})

it('英文的分隔式省略号保留空格，和前面的词一起断行', () => {
  const root = document.createElement('div')
  const line = 'The stars . . . they laugh . . .'

  root.innerHTML = '<p>' + line + '</p>'
  illuminate(root, 'en')

  expect(root.textContent).toBe(line)
  expect(
    Array.from(root.querySelectorAll('.folio-unit'), (el) => el.textContent),
  ).toEqual(['stars . . .', 'laugh . . .'])
})

it('英文名句能在中间换行，最后一个词和省略号仍排在一起', () => {
  const root = book('en')

  illuminate(root, 'en')

  const unit = [...root.querySelectorAll('.folio-unit')].find(
    (el) => el.textContent === 'she has tamed me . . ."',
  )!

  expect(unit).toBeTruthy()
  expect(unit.querySelector('.folio-lead')?.textContent).toBe('she has tamed ')
  expect(unit.querySelector('[data-verse]')?.lastChild?.textContent).toBe('me')
})
