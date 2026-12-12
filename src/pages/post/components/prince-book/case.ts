import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { board, coverPose } from './binding'
import { signatures } from './sections'
import { coverArt, coverLayers } from './prints'

export function mesh<
  G extends T.BufferGeometry,
  M extends T.Material | T.Material[],
>(parent: T.Object3D, geometry: G, material: M, x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, material)

  part.position.set(x, y, z)
  part.receiveShadow = part.castShadow = true
  parent.add(part)

  return part
}

function wiring() {
  const wires: T.BufferGeometry[] = []

  for (const [i, r] of [0.015, 0.006, 0.009, 0.004].entries()) {
    const d = [0.022, 0.056, 0.105, 0.131][i]
    const path = new T.CurvePath<T.Vector3>()
    const pts = new T.Path()

    pts.moveTo(d, 0.8)
    pts.lineTo(d, 1.67 - d)
    pts.quadraticCurveTo(d, 2 - d, 0.33 + d, 2 - d)
    pts.lineTo(2.67 - d, 2 - d)
    pts.quadraticCurveTo(3 - d, 2 - d, 3 - d, 1.67 - d)
    pts.lineTo(3 - d, -1.67 + d)
    pts.quadraticCurveTo(3 - d, -2 + d, 2.67 - d, -2 + d)
    pts.lineTo(0.33 + d, -2 + d)
    pts.quadraticCurveTo(d, -2 + d, d, -1.67 + d)
    pts.lineTo(d, 0.8)

    const points = pts.getPoints(12).map((p) => new T.Vector3(p.x, p.y, 0))

    points.slice(1).forEach((p, j) => path.add(new T.LineCurve3(points[j], p)))
    wires.push(new T.TubeGeometry(path, 300, r, 6, true))
  }

  const result = mergeGeometries(wires)

  wires.forEach((g) => g.dispose())

  return result
}

function animateCover(front: T.Group, night: boolean) {
  const layers = coverLayers(night)
  const art = new T.Group()

  art.position.set(1.5, -74 / 250, 0.251)
  art.scale.setScalar(1 / 250)
  front.add(art)

  function paper(
    map: typeof layers.planet,
    w: number,
    h: number,
    z: number,
    segments = 1,
  ) {
    const material = new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })

    const card = new T.Mesh(new T.PlaneGeometry(w, h, segments), material)

    card.position.z = z
    card.renderOrder = z
    art.add(card)

    return card
  }

  const world = paper(layers.planet, 480, 480, 2)
  const cloth = paper(layers.silk, 88, 60, 16, 16)
  const pos = cloth.geometry.attributes.position

  paper(layers.ring, 680, 300, 18)

  const sparks = Array.from({ length: 13 }, (_, i) =>
    paper(layers.light, 96, 96, 20 + i),
  )

  return (time: number, open: number) => {
    art.visible = open < 0.6
    if (!art.visible) return

    const { lift, motion } = coverPose(time, open)

    world.position.y = lift
    cloth.position.set(-27, 138 + lift, 16)
    // 右端缝在领口，左端的波峰随时间向外走。
    for (let j = 0; j < pos.count; j++) {
      const u = Math.max(0, 1 - (j % 17) / 14)
      const phase = time * 2.5 - 5 * u

      pos.setY(j, (j < 17 ? 30 : -30) + motion * u * 7 * Math.sin(phase))
      pos.setZ(j, 3 * u * Math.cos(phase))
    }

    pos.needsUpdate = true
    sparks.forEach((spark, i) => {
      const { x, y, near } = coverPose(time - i * 0.051, open)

      spark.position.x = x
      spark.position.y = -y
      spark.renderOrder = near ? 20 + i : 1
      spark.scale.setScalar(
        i === 0 ? 0.96 + Math.sin(time * 2.8) * 0.16 : 0.24 * (1 - i / 14),
      )
      spark.material.opacity = motion * (1 - i / 14)
    })
  }
}

export function makeCase(root: T.Object3D, night: boolean) {
  const silver = new T.MeshStandardMaterial({
    color: 0xd9e3f2,
    metalness: 0.81,
    roughness: 0.23,
  })

  const brass = new T.MeshStandardMaterial({
    color: 0xe1af67,
    metalness: 0.72,
    roughness: 0.33,
  })

  const pearl = new T.MeshPhysicalMaterial({
    color: 0xcbd8ea,
    metalness: 0.28,
    roughness: 0.34,
    clearcoat: 0.42,
  })

  const map = coverArt(night)

  const vellum = new T.MeshPhysicalMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.012,
    roughness: 0.59,
    metalness: 0.04,
    clearcoat: 0.07,
    clearcoatRoughness: 0.39,
  })

  const front = new T.Group()

  root.add(front)

  const outline = board()

  const panel = new T.ExtrudeGeometry(outline, {
    depth: 0.065,
    bevelSize: 0.008,
    bevelThickness: 0.009,
    bevelSegments: 3,
  })

  const face = new T.ShapeGeometry(outline)
  const uv = face.attributes.uv

  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 4 + 0.5)

  const wire = wiring()
  const left = signatures(front, -1, night)
  const right = signatures(root, 1, night)

  for (const side of [1, -1]) {
    const group = side === 1 ? front : root

    mesh(group, panel, [pearl, silver], 0, 0, side * 0.207 - 0.0325)
    mesh(group, wire, silver, 0, 0, side * 0.25).castShadow = false
  }

  mesh(front, face, vellum, 0, 0, 0.2495)

  const stones = new T.IcosahedronGeometry(0.043, 0)

  const opal = new T.MeshPhysicalMaterial({
    color: 0xb8d8ea,
    metalness: 0.17,
    roughness: 0.12,
    clearcoat: 1,
    iridescence: 0.67,
  })

  for (const x of [0.233, 2.767])
    for (const y of [-1.767, 1.767]) {
      mesh(front, stones, opal, x, y, 0.264)
      mesh(front, new T.TorusGeometry(0.047, 0.009, 6, 24), brass, x, y, 0.26)
    }

  const spine = new T.Group()

  root.add(spine)

  const barrel = new T.CylinderGeometry(
    0.249,
    0.249,
    4,
    40,
    1,
    false,
    Math.PI,
    Math.PI,
  )

  mesh(spine, barrel, pearl)
  // Silk headbands cap the folded sections at both ends of the text block.
  for (const end of [-1, 1]) {
    const thread = new T.CatmullRomCurve3(
      Array.from({ length: 61 }, (_, i) => {
        const a = (Math.PI * i) / 60

        return new T.Vector3(
          -0.151 * Math.sin(a),
          end * (1.939 + 0.0045 * Math.sin(21 * a)),
          0.17 * Math.cos(a),
        )
      }),
    )

    mesh(spine, new T.TubeGeometry(thread, 68, 0.019, 7, false), brass)
  }

  for (const y of [-1.91, -1.8, -1.28, 1.28, 1.8, 1.91]) {
    const band = mesh(
      spine,
      new T.TorusGeometry(
        0.248,
        Math.abs(y) > 1.85 ? 0.023 : 0.012,
        8,
        36,
        Math.PI,
      ),
      Math.abs(y) === 1.8 ? brass : silver,
      0,
      y,
    )

    band.rotation.set(Math.PI / 2, 0, Math.PI / 2)
  }

  return { front, spine, left, right, animate: animateCover(front, night) }
}

export function release(root: T.Object3D) {
  const dispose = new Set<{ dispose: () => void }>()

  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh || obj instanceof T.Points)) return

    if (obj instanceof T.InstancedMesh) dispose.add(obj)

    if (obj.customDepthMaterial) dispose.add(obj.customDepthMaterial)

    dispose.add(obj.geometry)
    for (const m of [obj.material].flat()) {
      dispose.add(m)
      if (m.userData.layer) dispose.add(m.userData.layer)

      for (const value of Object.values(m))
        if (value instanceof T.Texture) dispose.add(value)
    }
  })
  dispose.forEach((v) => v.dispose())
  root.clear()
}
