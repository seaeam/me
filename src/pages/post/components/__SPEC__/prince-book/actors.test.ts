import { expect, it } from 'vitest'
import { stride } from '../../prince-book/actors'

it('行走时两脚轮流支撑，停步时双脚着地，逆向还原', () => {
  const l = stride(0.25, 1),
    r = stride(0.75, 1)

  expect(l.near).toBeGreaterThan(0)
  expect(r.near).toBe(0)
  expect(r.far).toBeCloseTo(l.near)
  expect(stride(0.25, 0).near).toBe(0)
  expect(stride(0.25, 1)).toEqual(l)
})
it('三次尝试画羊，再画箱子，不在拒绝之前泄露下一幅', async () => {
  const { sheep } = await import('../../prince-book/encounter')

  expect([0.47, 0.59, 0.69, 0.84].map((t) => sheep(t).attempt)).toEqual([
    0, 1, 2, 3,
  ])
  expect(sheep(0.95).drawn).toBe(1)
})

it('落地时围巾贴向肩侧，末端保持在地面上方', async () => {
  const { scarfTilt } = await import('../../prince-book/actors')

  expect(scarfTilt(0)).toBe(0)
  expect(scarfTilt(1.38)).toBeGreaterThan(1.16)
})
it('起飞前先回望玫瑰，转身时肩膀和鞋底保持宽度', async () => {
  const { glance } = await import('../../prince-book/actors')

  expect(glance(1).face).toBe(-1)
  expect(glance(0).face).toBe(1)
  expect(glance(0.5).face).toBeCloseTo(0)
  expect(glance(0.5).shoulders).toBeGreaterThan(0.9)
  expect(glance(0.5).stance).toBeGreaterThan(10)
})
it('离开星球时，牵引线根部跟着举起的手转动', async () => {
  const { tether } = await import('../../prince-book/actors')
  const before = tether(1, 0)
  const middle = tether(0.5, 0)
  const away = tether(0, 1)

  expect(middle.x).toBeGreaterThan(before.x + 32)
  expect(away.x).toBeLessThan(before.x - 23)
  expect(away.y).toBeLessThan(before.y)
})
it('画笔落下后，飞机退到远处，画羊时小王子在换稿前收回手', async () => {
  const { hangar, sheep } = await import('../../prince-book/encounter')

  expect(hangar(0.2)).toBe(0)
  expect(hangar(0.36)).toBeGreaterThan(0.5)
  expect(hangar(0.44)).toBe(1)
  expect(sheep(0.508).ink).toBeGreaterThan(0)
  expect(sheep(0.532999).interest).toBeCloseTo(sheep(0.533).interest, 3)
  expect(sheep(0.54).ink).toBe(1)
  expect(sheep(0.98).interest).toBe(1)
})
it('蹲下时膝盖先向前，髋和脚踝间两段各自保持长度，起立后可逆', async () => {
  const { knee } = await import('../../prince-book/actors')

  for (const height of [73, 59, 41, 59, 73]) {
    const { x, y } = knee(13, height)

    expect(x).toBeGreaterThan(0)
    expect(Math.hypot(x, y)).toBeCloseTo(40)
    expect(Math.hypot(13 - x, height - y)).toBeCloseTo(39)
  }
})
it('握笔手绕笔尖转动时，笔尖仍然落在画线前沿', async () => {
  const { pencilGrip } = await import('../../prince-book/studio')

  for (const width of [145, 225, 298]) {
    const { x, y, scale } = pencilGrip(width)

    expect(x + 12 * scale).toBeCloseTo(0)
    expect(y + 247 * scale).toBeCloseTo(0)
  }
})
it('飞行员低下头后再把纸举到眼前，画稿接近时飞机从侧面退出', async () => {
  const { focus } = await import('../../prince-book/encounter')

  expect(focus(0.36).draw).toBe(0)
  expect(focus(0.42).draw).toBeGreaterThan(0.8)
  expect(focus(0.86).plane).toBeLessThan(-600)
})
it('同一只手控制提壶和放壶，站着和前倾时都以肩肘求手腕位置', async () => {
  const { fingers } = await import('../../prince-book/actors')

  expect(fingers({ left: true, reach: 0.92 }).x).toBeLessThan(-28)
  expect(fingers({ left: true, reach: 0.92, bend: 0.24 }).y).toBeGreaterThan(
    fingers({ left: true, reach: 0.92 }).y,
  )
})
it('穿过沙丘时，支撑脚始终落在同一个脚印上，下一步换脚', async () => {
  const { duneStep } = await import('../../prince-book/desert')

  const toe = (p: number, side: 'left' | 'right') =>
    duneStep(p).hip + duneStep(p)[side].x

  expect(toe(0.26, 'right')).toBeCloseTo(toe(0.36, 'right'))
  expect(toe(0.51, 'left')).toBeCloseTo(toe(0.61, 'left'))
  expect(duneStep(0.33).left.lift).toBeGreaterThan(0)
  expect(duneStep(0.55).left.lift).toBe(0)
})
it('抬头和转身连续改变眼睛位置，不在俯视和仰视画稿间跳切', async () => {
  const { expression } = await import('../../prince-book/actors')
  const side = expression(0, -0.15)

  expect(expression(1, -0.15).nose).toBeCloseTo(-side.nose)
  expect(expression(0.5, -0.15).nose).toBeCloseTo(0)
  expect(
    Math.abs(expression(0, -0.149).tilt - expression(0, -0.151).tilt),
  ).toBeLessThan(0.01)
  expect(expression(0, 0.3).tilt).toBeGreaterThan(side.tilt)
})
it('正面转身时鞋口仍然包住裤脚，前后脚尖连续过渡', async () => {
  const { boot } = await import('../../prince-book/actors')

  for (const face of [-1, -0.1, 0, 0.1, 1]) {
    const { right, left } = boot(face)

    expect(left).toBeLessThanOrEqual(-11)
    expect(right).toBeGreaterThanOrEqual(11)
    expect(right).toBeCloseTo(-boot(-face).left)
  }

  expect(boot(0).right).toBeGreaterThan(12)
})
it('在嘴边停住时才转身，手收回后才迈步', async () => {
  const { greeting } = await import('../../prince-book/earth')

  expect(greeting(0.63).turn).toBe(0)
  expect(greeting(0.62).meet).toBe(1)
  expect(greeting(0.78).meet).toBe(0)
  expect(greeting(0.78).part).toBe(0)
  expect(greeting(0.87).turn).toBe(1)
})
it('转身经过四分之三侧面时远侧耳朵始终贴着颊边', async () => {
  const { earAt } = await import('../../prince-book/actors')

  expect(earAt(16, 1)).toBeLessThanOrEqual(29)
  expect(earAt(-16, -1)).toBeGreaterThanOrEqual(-29)
  expect(earAt(-32, 1)).toBeCloseTo(-earAt(32, -1))
})
it('举纸从屏幕外开始，画第一笔前纸已经稳住，放下时纸和袖子一起离开', async () => {
  const { paperHeight, focus } = await import('../../prince-book/encounter')

  expect(focus(0.403).plane).toBeGreaterThan(-220)
  for (const bottom of [390, 960]) {
    expect(paperHeight(0.36, bottom)).toBeGreaterThan(bottom + 130)
    expect(paperHeight(0.425, bottom)).toBe(21)
    expect(paperHeight(0.89, bottom)).toBe(21)
    expect(paperHeight(1, bottom)).toBeGreaterThan(bottom + 130)
  }
})
it('箱子落下时飞机已经停在第三章的沙丘上，不从画面边缘再次飞进来', async () => {
  const { focus } = await import('../../prince-book/encounter')

  for (const p of [0.91, 0.95, 0.99, 1]) {
    expect(focus(p).plane).toBe(-69)
  }
})
it('落笔前从纸面下方抬手，笔尖停稳再画', async () => {
  const { sketch } = await import('../../prince-book/childhood')

  expect(sketch(0).entry).toBe(0)
  expect(sketch(0.05).entry).toBeGreaterThan(0)
  expect(sketch(0.08).line).toBe(0)
  expect(sketch(0.11).entry).toBe(1)
})
it('木桨绕轴连续旋转，着陆后不再随时钟转动', async () => {
  const { propeller } = await import('../../prince-book/encounter')

  expect(propeller(0, 0.08) - propeller(0, 0)).toBeGreaterThan(0.8)
  expect(propeller(0.22, 2)).toBe(propeller(0.22, 4))
})
it('按真实路程换脚，向右走和转身走时支撑脚都不滑行', async () => {
  const { footwork } = await import('../../prince-book/actors')

  for (const d of [71, -72, 143, -119]) {
    const stance = d > 0 ? 'far' : 'near'
    const foot = (p: number) => d * p + footwork(p, d)[stance].x

    expect(foot(0.05)).toBeCloseTo(foot(0.18))
    expect(footwork(0, d).near.x).toBe(footwork(1, d).near.x)
    expect(footwork(0.125, d)[stance].lift).toBe(0)
    expect(footwork(0.125, d)[d > 0 ? 'near' : 'far'].lift).toBeGreaterThan(0)
  }
})
it('不同朝向都能看到耳后卷发，鬓发在脸颊前，转身时围巾贴着后肩', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { portrait, scarfDrape } = await import('../../prince-book/actors')

  for (const turn of [0, 0.5, 1]) {
    const { c, paths } = inkRecorder()

    portrait(c, turn, 0.2)
    expect(paths[0]).toMatch(/^M-36 -42/)
    expect(paths.some((d) => d.startsWith('M-35 -31'))).toBe(true)
  }

  expect(scarfDrape(0)).toBe(1)
  expect(scarfDrape(1)).toBe(-1)
})
it('天文学家摘帽、收起袍摆、再戴上礼帽，换装中间能看到头发', async () => {
  const { wardrobe } = await import('../../prince-book/home')

  expect(wardrobe(0.33).fez).toBe(1)
  expect(wardrobe(0.49).fez + wardrobe(0.49).hat).toBe(0)
  expect(wardrobe(0.49).coat).toBeGreaterThan(0)
  expect(wardrobe(0.49).coat).toBeLessThan(1)
  expect(wardrobe(0.645).hat).toBe(1)
})
it('坐在椅子上的围巾从衣领下穿出，先画飘带再画头和领口', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { seated } = await import('../../prince-book/home')
  const { c, paths } = inkRecorder()

  seated(c, 0, 0.1)

  const tail = paths.findIndex((d) => d.startsWith('M4 1 C-40'))

  expect(tail).toBeGreaterThanOrEqual(0)
  expect(tail).toBeLessThan(paths.findIndex((d) => d.startsWith('M-36 -42')))
})
it('金蛇抬颈时头部保持原有比例，贴近鞋面时口鼻与脚踝同高', async () => {
  const { serpentHead } = await import('../../prince-book/earth')

  expect(serpentHead(0).y).toBeCloseTo(-25)
  expect(serpentHead(1).y).toBeLessThan(-85)
  expect(serpentHead(0.5).y).toBeCloseTo(-61)
})
it('驯养后掌心和狐狸鼻尖相触，手收回时鼻尖不跟着人走', async () => {
  const { foxPose } = await import('../../prince-book/earth')
  const { nose, wrist } = foxPose(0.6)

  expect(Math.hypot(nose.x - wrist.x, nose.y - wrist.y)).toBeLessThan(9)
  expect(foxPose(0.82).nose.x).toBeGreaterThan(nose.x)
})
it('狐狸鼻尖贴在手指下沿，手掌不盖住鼻梁', async () => {
  const { foxPose } = await import('../../prince-book/earth')
  const { nose, wrist } = foxPose(0.6)

  expect(nose.x - wrist.x).toBeGreaterThan(6)
  expect(nose.y).toBeGreaterThan(wrist.y)
})
it('狐狸在鼻尖碰到掌心时轻轻闭眼，分开后重新看向孩子', async () => {
  const { foxPose } = await import('../../prince-book/earth')

  expect(foxPose(0.35).blink).toBe(0)
  expect(foxPose(0.55).blink).toBeGreaterThan(0)
  expect(foxPose(0.55).blink).toBeLessThan(1)
  expect(foxPose(0.6).blink).toBe(1)
  expect(foxPose(0.71).blink).toBe(0)
})
it('插页和果园共用修长的侧脸，只露一只眼睛，合眼时收起瞳孔和反光', async () => {
  const { friendship } = await import('../../prince-book/earth')
  const { seatedFox } = await import('../../prince-sunrise/seated-fox')
  const { inkRecorder } = await import('./ink-recorder')

  function face(p?: number) {
    const { c } = inkRecorder()
    const eye: number[][] = []

    c.ellipse = (x, y, rx, ry) => {
      if (x > -25 && x < -5 && y < -5 && y > -18) eye.push([x, y, rx, ry])
    }

    if (p === undefined) seatedFox(c, false)
    else friendship({ c, p, night: false, time: 0, scenery: true })

    return eye
  }

  const print = face()

  expect(print).toHaveLength(2)

  const [[x, y, rx, ry], [glintX, glintY, glint]] = print

  expect(rx).toBeLessThan(2.5)
  expect(ry).toBeGreaterThan(rx)
  expect(Math.hypot(glintX - x, glintY - y) + glint).toBeLessThan(ry)
  expect(face(0.25)).toEqual(print)
  expect(face(0.6)).toEqual([])
})
it('夜里被抱起后，两条裤腿、两只靴子和放在胸前的袖子仍然分开', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { nightPortage } = await import('../../prince-book/desert')
  const { c, paths } = inkRecorder()

  nightPortage({ c, night: false, p: 0.41, time: 1 })
  expect(paths.filter((d) => d.startsWith('M-8 -3Q0 0'))).toHaveLength(2)
  expect(paths.filter((d) => d.startsWith('M-14 -9Q3 -24'))).toHaveLength(2)
  expect(paths.some((d) => d.startsWith('M14 -76Q7 -68'))).toBe(true)
})
it('机轮停稳、沙尘散开、飞机退到远景后，飞行员才出现', async () => {
  const { meeting, hangar } = await import('../../prince-book/encounter')

  expect(meeting(0.21).pilot).toBe(0)
  expect(meeting(0.245).dust).toBeGreaterThan(0)
  for (let i = 0; i <= 40; i++)
    if (meeting(i / 100).pilot > 0) {
      expect(hangar(i / 100)).toBe(1)
      expect(meeting(i / 100).dust).toBe(0)
    }

  expect(meeting(0.327).pilot).toBe(1)
})
it('两幅画的蟒蛇头都在右端，眼睛是一点扁墨，嘴沿下颌收笔', async () => {
  const { childhood } = await import('../../prince-book/childhood')
  const { inkRecorder } = await import('./ink-recorder')

  for (const p of [0.42, 0.74]) {
    const { c, paths } = inkRecorder()
    const eye: number[][] = []

    c.ellipse = (x, y, rx, ry) => {
      if (Math.abs(x) > 270) eye.push([x, y, rx, ry])
    }

    childhood({ c, p, time: 0, night: false })

    expect(eye).toHaveLength(1)

    const [x, y, rx, ry] = eye[0]

    expect(x).toBeGreaterThan(298)
    expect(y).toBeGreaterThan(53)
    expect(rx).toBeGreaterThan(ry)
    expect(rx).toBeLessThan(4)

    const mouth = paths.find((d) => /^M3\d\d \d+Q/.test(d))
    const [start, top, , , end] = mouth?.match(/-?\d+/g)?.map(Number) ?? []

    expect(top).toBeGreaterThan(y)
    expect(end).toBeGreaterThan(x)
    expect(start - end).toBeLessThan(10)
  }
})
it('剖开蟒蛇时，大象前后两对脚各有趾甲，象耳轮廓闭合', async () => {
  const { childhood } = await import('../../prince-book/childhood')
  const { inkRecorder } = await import('./ink-recorder')
  const { c, paths } = inkRecorder()
  const eyes: number[] = []

  c.ellipse = (x, _y, rx) => {
    if (rx > 2) eyes.push(x)
  }
  childhood({ c, p: 0.74, time: 0, night: false })

  const [boa, elephant] = eyes

  expect(boa).toBeGreaterThan(0)
  expect(elephant).toBeLessThan(0)
  expect(paths.filter((d) => d.startsWith('M0 0q2 -7'))).toHaveLength(4)
  expect(paths.find((d) => d.startsWith('M-89 -34'))).toMatch(/Z$/)
})
it('左右侧脸的耳后有一层盖住脸部轮廓的卷发，露出耳廓', async () => {
  const { portrait } = await import('../../prince-book/actors')
  const { inkRecorder } = await import('./ink-recorder')

  for (const turn of [0, 1]) {
    const { c, paths } = inkRecorder()

    portrait(c, turn, 0)

    const lock = paths.findIndex((d) => d.startsWith('M-37 -48'))

    expect(lock).toBeGreaterThan(
      paths.findIndex((d) => d.startsWith('M-29 -51')),
    )
    expect(lock).toBeLessThan(paths.findIndex((d) => d.startsWith('M1 -5C-9')))
  }
})
it('水线从壶嘴下缘起，以抛物线落到玫瑰根旁', async () => {
  const { stream } = await import('../../prince-book/home')

  expect(stream(-38, -26, 0)).toEqual({ x: -38, y: -26 })

  const midway = stream(-38, -26, 0.5)

  expect(midway.x).toBeLessThan(-58)
  expect(midway.y).toBeLessThan(30)
  expect(stream(-38, -26, 1)).toEqual({ x: -86, y: 138 })
})
it('蛇身从盘绕处接上颈部，昂首和伏地时前圈都遮住颈根', async () => {
  const { snake } = await import('../../prince-book/earth')
  const { inkRecorder } = await import('./ink-recorder')

  for (const p of [0, 0.4, 1]) {
    const { c, paths } = inkRecorder()

    snake(c, p)

    const neck = paths.findIndex((d) => d.startsWith('M-91 4'))

    expect(neck).toBeGreaterThan(0)
    expect(paths[neck]).toMatch(/Z$/)
    expect(paths.findIndex((d) => d.startsWith('M-139 -6'))).toBeGreaterThan(
      neck,
    )
  }
})
it('告别时走到脚踝闪光处，先屈膝再侧卧，落地后有一段静止', async () => {
  const { farewellPose } = await import('../../prince-book/desert')

  expect(farewellPose(0.6).walk).toBe(1)
  expect(farewellPose(0.65).fold).toBe(0)
  expect(farewellPose(0.74).fold).toBeGreaterThan(0.42)
  expect(farewellPose(0.74).rest).toBeLessThan(0.18)
  expect(farewellPose(0.82).rest).toBeGreaterThan(0.4)
  expect(farewellPose(0.91).rest).toBe(1)
  expect(farewellPose(1)).toEqual(farewellPose(0.91))
})
it('夹纸时纸边在四指前、拇指后', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { encounter } = await import('../../prince-book/encounter')
  const { c, paths } = inkRecorder()

  encounter({ c, night: false, p: 0.49, time: 0 })

  const paper = paths.findIndex((d) => d.startsWith('M-128 -114'))
  const fingers = paths.findIndex((d) => d.startsWith('M-163 145'))

  expect(fingers).toBeGreaterThan(-1)
  expect(fingers).toBeLessThan(paper)
  expect(paths.findIndex((d) => d.startsWith('M-142 62'))).toBeGreaterThan(
    paper,
  )
})
it('天文学家帽前沿盖住右侧发际，帽穗在后方', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { observatory } = await import('../../prince-book/home')
  const { c, paths } = inkRecorder()

  observatory({ c, p: 0.25, time: 0, night: false })
  expect(
    paths.some((d) => d.startsWith('M-36 -36') && d.includes('23 -39')),
  ).toBe(true)
})
it('素描只画到笔尖，换笔前下一条轮廓保持空白', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { pencil } = await import('../../prince-book/studio')
  const { c, paths } = inkRecorder()
  const strokes = ['M3 9L5 14', 'M19 5L9 4', 'M74 3L18 2']

  for (const [i, p] of [0.15, 0.52, 0.85].entries()) {
    paths.length = 0
    pencil(c, strokes.join(''), p, '#321')
    expect(paths.filter((d) => strokes.includes(d))).toEqual(
      strokes.slice(0, i + 1),
    )
  }
})
it('举起画纸时只有一根拇指压在纸面，指尖不进素描区', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { encounter } = await import('../../prince-book/encounter')
  const { c, paths } = inkRecorder()
  const shapes: string[] = []

  // 纸张铺好、铅笔尚未落下时，检查纸面上的水彩轮廓。
  c.createLinearGradient = () => {
    if (paths.some((d) => d.startsWith('M-128 -114'))) {
      shapes.push(paths.at(-1)!)
    }

    return { addColorStop() {} }
  }
  encounter({ c, p: 0.424, time: 1, night: false })
  expect(shapes).toHaveLength(1)

  const points = Array.from(shapes[0].matchAll(/(-?\d+) (-?\d+)/g), (m) => [
    Number(m[1]),
    Number(m[2]),
  ])

  const onPaper = points.filter(([x, y]) => x >= -130 && y < 74)

  expect(onPaper.length).toBeGreaterThan(0)
  expect(Math.max(...onPaper.map(([x]) => x))).toBeLessThan(-96)
})
it('飞行员两手分工，远臂在膝后、手掌托膝，近臂从孩子肩背下穿过', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { nightPortage } = await import('../../prince-book/desert')
  const { c, paths } = inkRecorder()

  nightPortage({ c, p: 0.41, time: 1, night: false })

  const leg = paths.findIndex((d) => d.startsWith('M-14 -9Q3 -24'))
  const arm = paths.findIndex((d) => d.startsWith('M23 -99'))

  expect(arm).toBeGreaterThan(-1)
  expect(arm).toBeLessThan(leg)
  for (const start of ['M68 -39', 'M-44 -102'])
    expect(paths.findIndex((d) => d.startsWith(start))).toBeGreaterThan(leg)
})
it('提桶的绳端系在提梁顶，辘轳转到尽头后吊桶才移向孩子', async () => {
  const { pail } = await import('../../prince-book/desert')

  for (const p of [0, 0.2, 0.43, 0.53, 0.63, 0.79]) {
    const b = pail(p)

    expect(b.knot.x).toBeCloseTo(b.x)
    expect(b.knot.y).toBeCloseTo(b.y + 0.5)
  }
})
it('麦穗在两边收低，麦秆根部前后错开', async () => {
  const { wheatBase } = await import('../../prince-book/wheat')

  expect(wheatBase(0, 390, 0.5)).toBeLessThan(wheatBase(0.5, 390, 0.5))
  expect(wheatBase(0.5, 390, 0.1)).not.toBe(wheatBase(0.5, 390, 0.9))
})
it('转身先回头，肩髋依次跟上，两脚轮流抬起换向，离开时腕部随胸口换侧', async () => {
  const { turnPose, fingers } = await import('../../prince-book/actors')
  const mid = turnPose(0.35)

  expect(mid.head).toBeGreaterThan(mid.chest)
  expect(mid.chest).toBeGreaterThan(mid.hips)

  let last = turnPose(0)

  for (let i = 1; i <= 100; i++) {
    const now = turnPose(i / 100)

    expect(now.near.lift * now.far.lift).toBe(0)
    for (const side of ['near', 'far'] as const) {
      if (!now[side].lift && !last[side].lift)
        expect(now[side]).toEqual(last[side])
    }

    last = now
  }

  expect(last.far.face).toBe(-1)
  expect(last.near.face).toBe(-1)
  expect(fingers({ turn: 1, reach: 0.15 }).x).toBeCloseTo(
    -fingers({ turn: 0, reach: 0.15 }).x,
  )
})

it('画蟒蛇前手从画外滑入，空纸上不留线，画完后提笔离场', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { childhood } = await import('../../prince-book/childhood')

  function frame(p: number) {
    const { c, paths } = inkRecorder()
    const moves: number[][] = []
    let traced = false

    c.translate = (x, y) => moves.push([x, y])
    c.setLineDash = (dash) => {
      const [first, second, third] = dash

      if (first > 0 && second > 0 && third === undefined) traced = true
    }
    childhood({ c, p, time: 0, night: false })

    return {
      hand: paths.some((d) => d.startsWith('M12 247 L39')),
      traced,
      y: moves.reduce((sum, [, y]) => sum + y, 0),
    }
  }

  expect(frame(0).hand).toBe(false)
  expect(frame(0.065)).toMatchObject({ hand: true, traced: false })
  expect(frame(0.065).y).toBeGreaterThan(frame(0.1).y)
  expect(frame(0.11)).toMatchObject({ hand: true, traced: true })
  expect(frame(0.33)).toMatchObject({ hand: true, traced: false })
  expect(frame(0.4).hand).toBe(false)
})

it('连续画三只羊和箱子时，换稿只擦掉笔迹，握笔的手悬停在纸边', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { encounter } = await import('../../prince-book/encounter')

  function tip(p: number) {
    const { c, paths } = inkRecorder()
    const moves: number[][] = []

    c.translate = (x, y) => moves.push([x, y])
    encounter({ c, p, time: 0, night: false })

    return paths.some((d) => d.startsWith('M12 247 L39'))
      ? moves.at(-2)
      : undefined
  }

  expect(tip(0.426)?.[1]).toBeGreaterThan(400)
  for (const at of [0.533, 0.641, 0.749]) {
    const before = tip(at - 0.00001)
    const after = tip(at + 0.00001)

    expect(before?.[1]).toBeGreaterThan(74)
    expect(after?.[0]).toBeCloseTo(before![0], 2)
    expect(after?.[1]).toBeCloseTo(before![1], 2)
  }

  expect(tip(0.83)?.[1]).toBeGreaterThan(74)
  expect(tip(0.88)).toBeUndefined()
})
