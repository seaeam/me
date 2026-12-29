import { it, expect, vi } from 'vitest'

it('图版解码前共用同一请求，按需读入，失败的版画能重试', async () => {
  const { gallery } = await import('../../prince-book/artwork')

  const open = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ width: 20 })

  const prints = gallery(open)

  expect(open).toHaveBeenCalledTimes(0)
  await expect(prints.read('planet')).rejects.toThrow('offline')

  const a = prints.read('planet')
  const b = prints.read('planet')

  expect(await a).toEqual(await b)
  expect(open).toHaveBeenCalledTimes(2)
})
