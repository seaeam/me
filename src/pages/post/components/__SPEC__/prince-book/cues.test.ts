import { it, expect } from 'vitest'
import { cue } from '../../prince-book/cues'

it('每一章中英文对白分步出现，数字和顺序都能在反向滚动时复现', () => {
  for (let chapter = 0; chapter < 27; chapter++) {
    const lines = new Map<string, string>()

    for (let j = 100; j >= 0; j--) {
      const en = cue(chapter, j / 100, 'en')
      const zh = cue(chapter, j / 100, 'zh')

      expect(en?.text).toBeTruthy()
      expect(zh?.alpha).toBe(en?.alpha)
      lines.set(zh!.text, en!.text)
    }

    expect(lines.size).toBeGreaterThanOrEqual(3)
  }
})

it('衔接的终点与下一场开头一致，画面在停顿时不重置', async () => {
  const { tracking } = await import('../../prince-book/direction')

  expect(tracking(3, 0.36).next).toBe(0)
  expect(tracking(9, 1).next).toBe(1)
  expect(tracking(9, 0.94).next).toBeGreaterThan(0.1)
  expect(tracking(26, 0.95).next).toBe(0)
})
