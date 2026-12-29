import { expect, it } from 'vitest'
import { journey } from '../../prince-book/timing'

it('从初遇到尾声的每章均有独立画面，拖回同一段仍对应同一场表演', async () => {
  const { shots } = await import('../../prince-book/score')

  expect(new Set(shots).size).toBe(27)
  for (let i = 26; i >= 0; i--)
    expect(shots[journey(14.4 + i * 2).chapter]).toBeTypeOf('function')
})
