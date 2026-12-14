import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { rehearsal, type View } from './render'
import { field } from './field'
import { rose } from './rose'
import { asteroid } from './asteroid'
import { hingeRise } from './folds'
import { carriage } from './carriage'
import { makeLeaves, pageMaps } from './pages'
import { cameraPath, ease, journey } from './timing'
import { bindingPose } from './binding'
import { makeCase, release } from './case'

export function createStage(canvas: HTMLCanvasElement | OffscreenCanvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })

  renderer.toneMapping = T.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap

  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(31, 1, 0.08, 60)
  const studio = new RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  const env = pmrem.fromScene(studio, 0.04, 0.1, 100, { size: 64 })

  studio.dispose()
  pmrem.dispose()
  scene.environment = env.texture

  const light = new T.DirectionalLight('#fff0d9', 2)

  light.position.set(7, 4, 7)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.normalBias = 0.008
  light.shadow.bias = -0.00025
  light.shadow.radius = 3

  const fill = new T.HemisphereLight('#ebf3ff', '#f2d2ba', 1)

  const pivot = new T.Group(),
    root = new T.Group()

  scene.add(light, fill, pivot)
  pivot.add(root)

  let binding: ReturnType<typeof makeCase>
  let leaves: ReturnType<typeof makeLeaves>

  const cache = new Map<
    number,
    {
      node: T.Group
      move: ReturnType<typeof asteroid>
      fold: ReturnType<typeof carriage>
    }
  >()

  let dark: boolean | undefined

  function resize({ width: w, height: h, ratio }: View) {
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setDrawingBufferSize(w, h, ratio)
  }

  function prepare(key: number) {
    const cached = cache.get(key)

    if (cached) return cached

    const node = new T.Group()
    const move = [asteroid, rose, field][key](node, dark!)
    const entry = { node, move, fold: carriage(node, leaves.surface, key) }

    cache.set(key, entry)
    root.add(node)
    node.visible = false

    return entry
  }

  const sheets: T.Texture[] = []

  function preload(t: number) {
    const keys = rehearsal(t)

    if (!keys.length) return
    if (sheets.length) renderer.initTexture(sheets.pop()!)

    for (const key of keys) {
      if (cache.has(key)) continue

      const { node, move } = prepare(key)

      node.visible = true
      move(0.6, 0)

      const maps = new Set<T.Texture>()

      node.traverse((o) => {
        if (!(o instanceof T.Mesh)) return

        for (const mat of [o.material].flat()) if (mat.map) maps.add(mat.map)
      })
      maps.forEach((map) => renderer.initTexture(map))
      void renderer.compileAsync(node, camera, scene)
      node.visible = false
      break
    }
  }

  function paint(scroll: number, time: number, night: boolean) {
    const { travel, binding: t } = journey(scroll)

    if (travel === 1) {
      renderer.clear()

      return
    }

    if (night !== dark) {
      leaves?.surface.dispose()
      release(root)
      cache.clear()
      binding = makeCase(root, night)
      leaves = makeLeaves(root, binding.front, night)
      sheets.length = 0
      root.traverse((item) => {
        if (item instanceof T.Mesh) sheets.push(...pageMaps(item.material))
      })
      sheets.reverse()
      dark = night
      scene.environmentIntensity = night ? 0.205 : 0.31
      light.intensity = night ? 1.18 : 1.32
      fill.intensity = night ? 0.47 : 0.63

      // 初始画面中封面还在视口外，单靠首帧渲染会漏掉被裁掉的材质。
      void renderer.compileAsync(scene, camera)
    }

    const { arrival: a, open, turns, inserts, framing } = bindingPose(t)

    const angle = open * Math.PI

    binding.front.rotation.y = -angle
    binding.animate(time, open)

    const back = binding.spine

    back.rotation.y = -angle * 0.5
    back.scale.set(1 - open * 0.8, 1, Math.max(0.04, Math.cos(angle * 0.5)))
    back.position.set(
      -0.1245 * Math.sin(angle),
      0,
      0.1245 * (Math.cos(angle) - 1),
    )

    const bend = ease(open, 0.48, 1)
    const weight = turns.reduce((a, b) => a + b, 0) - 2

    binding.left(bend, weight)
    binding.right(bend, -weight)

    leaves.bendPages(turns, bend, weight, inserts)

    const rise = hingeRise(turns[1])
    const wide = ease(t, 1.56, 2.85)
    const clearance = framing

    const reach =
      ease(t, 6.25, 6.87) * (1 - ease(t, 7.06, 7.77)) +
      ease(t, 9.38, 9.94) * (1 - ease(t, 10.23, 10.94))

    camera.position.z =
      Math.max(
        9.85 + wide * 0.5 - rise * 0.69 + clearance * 2.87 + reach * 1.55,
        (8.3 + wide * 5.37) / camera.aspect,
      ) +
      3 * (1 - a)
    pivot.rotation.set(
      -0.58 - 0.27 * (1 - a) - 0.14 * wide - 0.177 * rise + 0.13 * clearance,
      0.33 * (1 - wide) -
        0.075 * rise +
        0.168 * rise * (1 - ease(t, 5.1, 6.25)),
      0.205 * (1 - wide) + 0.036 * rise,
      'ZXY',
    )
    pivot.position.y =
      -5.4 * (1 - a) +
      0.1 -
      0.45 * rise -
      clearance * 0.77 -
      reach * 0.82 +
      Math.sin(time * 0.65) * 0.026
    root.position.x = -1.42 * (1 - wide)

    const path = cameraPath(camera.position.z, travel)

    camera.position.z = path.distance
    pivot.rotation.x = T.MathUtils.lerp(pivot.rotation.x, -1.49, travel)
    pivot.position.y = pivot.position.y * (1 - travel) - path.elevation
    pivot.position.x = travel * 1.26

    for (let i = 0; i < 3; i++) {
      const left = turns[i + 1],
        right = turns[i + 2] ?? 0

      // Only cull a completely sandwiched insert. Both faces of the
      // turning leaf carry their own pop-up for the entire turn.
      if (left === right) {
        const old = cache.get(i)

        if (old) old.node.visible = false

        continue
      }

      const { node, move, fold } = prepare(i)

      node.visible = true
      move(
        hingeRise(left - right),
        time,
        ease(t, [4.78, 7.84, 10.97][i], [5.65, 8.78, 11.87][i]),
      )
      fold(left, right)
    }

    renderer.render(scene, camera)
  }

  // Exercise the actual shadow and texture passes, including
  // secondary samplers that compileAsync cannot upload. Never publish a sample.
  const proof = new T.WebGLRenderTarget(32, 32)

  function proofread(t: number, night: boolean) {
    renderer.setRenderTarget(proof)
    try {
      paint(t, 0, night)
    } finally {
      renderer.setRenderTarget(null)
    }

    void renderer.compileAsync(scene, camera)
  }

  return {
    proofread,
    paint,
    preload,
    stats: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      ...renderer.info.memory,
    }),
    resize,
    dispose() {
      proof.dispose()
      leaves?.surface.dispose()
      release(scene)
      env.dispose()
      light.shadow.dispose()
      renderer.dispose()
    },
  }
}
