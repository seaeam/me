import { expect, it } from 'vitest'
import { frameQueue } from '../../prince-book/render'

it('渲染繁忙时只保留最后一个滚动位置，倒滚不会积压旧指令', () => {
  const received: number[] = []
  const queue = frameQueue<number>((v) => received.push(v))

  queue.offer(4)
  queue.offer(5)
  queue.offer(1)
  expect(received).toEqual([4])
  queue.done()
  expect(received).toEqual([4, 1])
  queue.done()
  queue.offer(0)
  expect(received).toEqual([4, 1, 0])
})
