// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import CommentFigure from '../comment-figure/index.vue'

it('重排后按引文与前后文定位，歧义时保留讨论直到重新关联', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-relocation', locale: 'zh' },
  })

  const press = async (text: string) => {
    const control = figure
      .findAll('button')
      .find((button) => button.text() === text)

    expect(control, text).toBeDefined()
    await control!.trigger('click')
  }

  expect(figure.find('mark').text()).toBe('首屏耗时')
  expect(figure.get('output').text()).toBe('[4, 8)')
  await press('补上结算页')
  expect(figure.get('output').text()).toBe('[7, 11)')
  await press('两处引文，上下文匹配')
  expect(figure.get('output').text()).toBe('[11, 15)')
  await press('两处引文，上下文不同')
  expect(figure.find('mark').exists()).toBe(false)
  expect(figure.get('output').text()).toBe('detached · ambiguous')
  await press('关联第二处')
  expect(figure.get('output').text()).toBe('[10, 14)')
  await press('删去引文')
  expect(figure.get('output').text()).toBe('detached · quote_missing')
  expect(figure.text()).toContain('计时到首屏内容出现，还是到页面可交互？')
})

it('收到 47 的通知仍保留游标 42，取得线程与事件后才推进，重复通知可忽略', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-recovery', locale: 'en' },
  })

  const cursor = () => figure.get('output').text()
  const next = () => figure.get('button').trigger('click')

  expect(cursor()).toBe('42')
  await next()
  expect(cursor()).toBe('42')
  expect(figure.get('[aria-current="step"]').text()).toContain('invalidate(47)')
  await next()
  expect(figure.get('[aria-current="step"]').text()).toContain('listEvents(42)')
  expect(cursor()).toBe('42')
  await next()
  expect(cursor()).toBe('47')
  await next()
  expect(figure.get('[aria-live]').text()).toContain('ignored')
  expect(cursor()).toBe('47')
  await next()
  expect(cursor()).toBe('42')
})
