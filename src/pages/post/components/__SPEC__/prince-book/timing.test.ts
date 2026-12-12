import { expect, it } from 'vitest'
import { journey } from '../../prince-book/timing'

it('从狐狸上方穿过书页，终章后先回到展开的书再落下封面', () => {
  expect(journey(11.8).travel).toBe(0)
  expect(journey(13).travel).toBeGreaterThan(0)
  expect(journey(14.4).travel).toBe(1)
  expect(journey(14.4).chapter).toBe(0)
  expect(journey(69).binding).toBeGreaterThan(2.95)
  expect(journey(80.5).binding).toBeLessThan(1.52)
  expect(journey(72).star).toBe(1)
})
it('靠近麦穗后镜头减速，在越过山脊前已经高于狐狸耳尖', async () => {
  const { cameraPath } = await import('../../prince-book/timing')

  expect(cameraPath(10, 0.5).distance).toBeGreaterThan(3)
  expect(cameraPath(10, 0.77).elevation).toBeGreaterThan(1.64)
  expect(cameraPath(10, 1).distance).toBeLessThan(-2)
})
it('越过纸山之前有候鸟接续，回到封面时不重放出发镜头', () => {
  expect(journey(12.2).flock).toBe(0)
  expect(journey(13.42).flock).toBeGreaterThan(0.4)
  expect(journey(14.4).flock).toBe(0)
  expect(journey(68.4).flock).toBe(0)
})
it('越过山脊，候鸟带来画纸，直到迫降才看见沙漠', () => {
  expect(journey(12).sand).toBe(0)
  expect(journey(13.75).paper).toBeGreaterThan(0.5)
  expect(journey(14).paper).toBe(1)
  expect(journey(15).sand).toBe(0)
  expect(journey(16.55).sand).toBe(1)
  expect(journey(69).sand).toBe(0)
})

it('先画轮廓后揭开肚皮，第二章才出现羊', async () => {
  const { sketch } = await import('../../prince-book/childhood')

  expect(sketch(0.46).inside).toBe(0)
  expect(sketch(0.33).line).toBe(1)
  expect(sketch(0.93).inside).toBe(1)
})
it('由童年过渡到迫降时，飞机先出现在上一幕的天空', async () => {
  const { landing } = await import('../../prince-book/encounter')

  expect(landing(-0.05).x).toBeGreaterThan(-400)
  expect(landing(0.21).y).toBeGreaterThan(0)
  expect(landing(0.3)).toEqual(landing(0.7))
})

it('画完羊只放下画纸，保留视线和画面比例', async () => {
  const { focus } = await import('../../prince-book/encounter')

  expect(focus(0.89).lower).toBe(0)
  expect(focus(0.96).lower).toBeGreaterThan(0.4)
  expect(focus(1).lower).toBe(1)
})
it('星空退回书籍时，最后一颗星从沙丘上方移到封面', () => {
  expect(journey(67.75).star).toBeGreaterThan(0)
  expect(journey(68).star).toBe(1)
  expect(journey(70.5).star).toBe(1)
})

it('从星球章节直接回顶，两层画布一起让出页头', () => {
  expect(journey(55).filmVisible).toBe(true)
  expect(journey(55)).not.toHaveProperty('companion')
  expect(journey(55).bookVisible).toBe(false)
  expect(journey(67.85).bookVisible).toBe(true)
  expect(journey(0).filmVisible).toBe(false)
  expect(journey(0).bookVisible).toBe(false)
  expect(journey(1.5).bookVisible).toBe(true)
})
it('竖屏上的脚底贴合沙丘，轨道镜头保留天空空间', async () => {
  const { framing } = await import('../../prince-book/timing')
  const { y, scale } = framing(390, 844, 0)

  expect(y + 150 * scale).toBeCloseTo(844 * 0.61)
  expect(framing(390, 844, 1).y).toBeLessThan(y)
  expect(framing(1200, 800, 1).y).toBeCloseTo(332)
})
it('只有滚动时才重绘静止分镜，飞鸟和转场里的下个角色保持活动', async () => {
  const { needsFrame } = await import('../../prince-book/timing')

  expect(needsFrame(14.1)).toBe(true)
  expect(needsFrame(15)).toBe(false)
  expect(needsFrame(15.9)).toBe(true)
  expect(needsFrame(25)).toBe(true)
  expect(needsFrame(54)).toBe(true)
})
it('手机横屏时，王冠和山峰上方有两行字的空间，脚底仍在沙丘上', async () => {
  const { framing } = await import('../../prince-book/timing')

  for (const [w, h] of [
    [844, 390],
    [568, 320],
  ]) {
    const orbit = framing(w, h, 1)
    const desert = framing(w, h, 0)

    expect(orbit.y - 236 * orbit.scale).toBeGreaterThan(45)
    expect(desert.y + 150 * desert.scale).toBeCloseTo(h * 0.61)
  }
})
it('离开荒漠之后仍然画山、花园、麦田和车站，夜行时才恢复沙丘', () => {
  for (const t of [50, 51, 53, 55, 57, 59.4]) {
    expect(journey(t).sand).toBe(0)
    expect(journey(t).filmVisible).toBe(true)
  }

  expect(journey(49).sand).toBe(1)
  expect(journey(60).sand).toBe(1)
})
it('竖屏在花坡和果园拉近镜头，仍能容下围巾，换景后恢复', async () => {
  const { framing } = await import('../../prince-book/timing')
  const distant = framing(390, 844, 0)

  for (const t of [27, 51, 52, 55]) {
    const scene = framing(390, 844, 0, t)

    expect(scene.scale).toBeGreaterThan(distant.scale * 1.18)
    expect(scene.scale * 317).toBeLessThan(195)
  }

  expect(framing(390, 844, 0, 57)).toEqual(distant)
})
it('终章让羊和玫瑰先退场，星尘画完轮廓才聚成封面上的实体星', async () => {
  expect(journey(67.24).star).toBe(0)

  const { constellation } = await import('../../prince-book/constellation')

  expect(constellation(0.51).outline).toBe(0)
  expect(constellation(0.79).outline).toBe(1)
  expect(constellation(0.79).gather).toBe(0)
  expect(constellation(0.99).gather).toBe(1)
  expect(constellation(0.99).outline).toBe(0)
})
it('序幕信纸与尾声小行星独立于封面，合书后封面隐入云海', () => {
  expect(journey(1.25).filmVisible).toBe(true)
  expect(journey(70.2).filmVisible).toBe(true)
  expect(journey(71.5).bookVisible).toBe(true)
  expect(journey(82).bookVisible).toBe(false)
  expect(journey(83).filmVisible).toBe(true)
})
it('尾声从星尘收拢的位置出发，绕开书沿，待合拢后再回到中央', async () => {
  const { returnPath } = await import('../../prince-book/keepsakes')

  expect(returnPath(68, 0).y).toBeCloseTo(0.34)
  expect(returnPath(70, 0).y).toBeLessThan(0.14)
  expect(returnPath(80.5, 0).home).toBe(0)
  expect(returnPath(83, 0).home).toBe(1)
  expect(returnPath(83, 0).y).toBeGreaterThan(0.35)
})
it('观测台和行星旅途有独立的天空，落地和玫瑰山坡不叠行星', async () => {
  const { heavens } = await import('../../prince-book/firmament')

  for (const t of [19, 27, 29, 47]) expect(heavens(t).alpha).toBe(0)

  for (const t of [21, 23, 33, 35, 37, 39, 41, 43, 45])
    expect(heavens(t).alpha).toBe(1)

  expect(heavens(34).drift).toBeGreaterThan(heavens(33).drift)
  expect(heavens(34)).toEqual(heavens(34))
})
