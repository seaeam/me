// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, expect, it, vi } from 'vitest'
import GitHubProject from '../../github-project/index.vue'

const props = { repo: 'example/project', showIssues: true, source: 'home.md' }
const issue = { number: 7, title: '修复分页', status: 'Open' }

enableAutoUnmount(afterEach)

it('没有构建快照时，静态页面说明尚未获取列表并提供仓库链接', async () => {
  const html = await renderToString(h(GitHubProject, props))

  expect(html).toContain('尚未获取 issue 列表')
  expect(html).toContain('https://github.com/example/project/issues')
  expect(html).not.toContain('正在加载')
})

it('构建快照确认列表为空时，静态页面隐藏 issue 区块', async () => {
  const html = await renderToString(
    h(GitHubProject, { ...props, snapshot: { issues: [], nextPage: null } }),
  )

  expect(html).not.toContain('role="group"')
})

it('首次请求静默加载，收到末页空列表后隐藏 issue 区块', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ issues: [], nextPage: null })),
  )

  const wrapper = mount(GitHubProject, { props })

  await wrapper.vm.$nextTick()
  expect(wrapper.text()).not.toContain('正在加载')
  expect(wrapper.get('[role="group"]').attributes('aria-busy')).toBe('true')

  await flushPromises()
  expect(wrapper.find('[role="group"]').exists()).toBe(false)
  expect(wrapper.get('a').attributes('href')).toBe(
    'https://github.com/example/project',
  )
})

it.each([null, 2])(
  '后台刷新时保留快照和翻页文案（下一页 %s）',
  async (nextPage) => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(Response.json({ issues: [issue], nextPage: null })),
    )

    const wrapper = mount(GitHubProject, {
      props: { ...props, snapshot: { issues: [issue], nextPage } },
    })

    await wrapper.vm.$nextTick()
    expect(wrapper.get('li').text()).toContain('修复分页')
    expect(wrapper.get('.issue-controls').text()).toBe(
      nextPage ? '显示更多 issue' : '',
    )

    await flushPromises()
    expect(wrapper.text()).not.toContain('正在更新')
  },
)

it('空快照刷新失败时提供重试，重试成功且列表为空时隐藏区块', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json({ issues: [], nextPage: null })),
  )

  const wrapper = mount(GitHubProject, {
    props: { ...props, snapshot: { issues: [], nextPage: null } },
  })

  await flushPromises()
  expect(wrapper.get('[role="group"]').text()).toContain('暂时无法加载 issue')

  await wrapper.get('button').trigger('click')
  await flushPromises()

  expect(wrapper.find('[role="group"]').exists()).toBe(false)
})

it('刷新失败保留快照，重试成功后用新列表替换快照', async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(
      Response.json({
        issues: [{ ...issue, number: 8, title: '新标题' }],
        nextPage: null,
      }),
    )

  vi.stubGlobal('fetch', request)

  const wrapper = mount(GitHubProject, {
    props: { ...props, snapshot: { issues: [issue], nextPage: null } },
  })

  await flushPromises()
  expect(wrapper.text()).toContain('更新失败')
  expect(wrapper.text()).toContain('修复分页')
  expect(wrapper.get('.issue-controls a').attributes('href')).toBe(
    'https://github.com/example/project/issues',
  )

  await wrapper.get('button').trigger('click')
  await flushPromises()

  expect(wrapper.findAll('li')).toHaveLength(1)
  expect(wrapper.get('li a').attributes('href')).toBe(
    'https://github.com/example/project/issues/8',
  )
  expect(wrapper.text()).toContain('新标题')
})
