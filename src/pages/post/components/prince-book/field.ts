import * as T from 'three'
import { randomSource } from '@/components/terrain-landscape/scene'
import { fox } from './fox'
import { cutout } from './cutout'
import { contact } from './paper-craft'

export function patch() {
  const rand = randomSource(4815)
  const seeds = []

  for (let i = 0; i < 750; i++) {
    const x = rand() * 5.34 - 2.67
    const y = rand() * 1.97 - 1.66

    if (y < -1.23 && Math.abs(x) > 1.69) continue
    if (y < -0.72 && Math.abs(x) < 0.59 + 0.38 * rand()) continue
    if (y < 0 && Math.abs(x) < 0.96) continue

    const crop = Math.sin(x * 7 + 5 * y) * Math.cos(y * 4 - x)

    if (rand() > 0.69 + 0.39 * crop) continue

    const height =
      (0.57 + 0.51 * rand() + 0.26 * crop + 0.22 * y) *
      Math.min(1, 0.46 + Math.abs(x) * 0.35)

    seeds.push({ x, y, height, hue: rand(), tilt: rand() - 0.5 })
  }

  return seeds
}

function wheat(parent: T.Group, night: boolean, side: number) {
  const crop = new T.Group()

  parent.add(crop)

  crop.rotation.x = Math.PI / 2

  const grains = patch().filter(
    (s, i) =>
      side * s.x > 0 &&
      i % 3 === 0 &&
      Math.abs(s.x) > 0.81 &&
      Math.abs(s.x) < 2.42 &&
      s.y > -1.24,
  )

  const p: number[] = [],
    idx: number[] = [],
    colors: number[] = []

  const blade = (
    x: number,
    y: number,
    w: number,
    h: number,
    s: number,
    g: number,
  ) => {
    const n = p.length / 3

    p.push(
      x,
      y,
      0,
      x - w + s * 0.4,
      y + h * 0.45,
      0.007,
      x + s,
      y + h,
      0,
      x + w + s * 0.4,
      y + h * 0.45,
      -0.002,
    )
    idx.push(n, n + 1, n + 2, n + 2, n + 3, n)
    for (const m of [0.47, 0.84, 1.08, 1]) colors.push(m * g, m * g, m * g)
  }

  blade(0, -0.02, 0.01, 0.83, 0, 0.65)
  for (const s of [-1, 1]) {
    blade(0, 0.25 + 0.09 * s, 0.019, 0.33, 0.115 * s, 0.68)
    for (let i = 0; i < 7; i++) {
      const y = 0.7 + i * 0.036

      blade(0, y, 0.016, 0.065, (0.048 - 0.004 * i) * s, 1)
      blade(0.025 * s, y + 0.034, 0.002, 0.108, 0.041 * s, 0.9)
    }
  }

  const geo = new T.BufferGeometry()

  geo.setIndex(idx)
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()

  const clock = { value: 0 },
    foxX = { value: 0 }

  const mat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.95,
    emissive: night ? 0x382510 : 0x39220b,
  })

  const stalks = new T.InstancedMesh(geo, mat, grains.length)
  const matrix = new T.Object3D()

  grains.forEach(({ x, y, height, hue, tilt }, i) => {
    matrix.position.set(x, 0, -y)
    matrix.rotation.set(tilt * 0.25, hue * 1.37, 0.46 * tilt)
    matrix.scale.set(0.51 + 0.21 * hue, height * 0.74, 1)
    matrix.updateMatrix()
    stalks.setMatrixAt(i, matrix.matrix)
    stalks.setColorAt(
      i,
      new T.Color('#c48938').lerp(new T.Color('#ffe09a'), hue),
    )
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock
    shader.uniforms.foxX = foxX
    shader.vertexShader =
      'uniform float clock,foxX;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    float x=instanceMatrix[3].x;
    float z=instanceMatrix[3].z;
    float wake=(x-foxX)*exp(-3.*(x-foxX)*(x-foxX)-5.*(z-.53)*(z-.53));
    transformed.x+=position.y*position.y*(.13*sin(x*2.-z*3.+clock)+.053*sin(z*6.+clock*1.7)+.92*wake);
   `,
      )
  }
  stalks.receiveShadow = true
  crop.add(stalks)

  return (p: number, t: number) => {
    clock.value = t * 1.36
    foxX.value = -0.15 + 0.12 * Math.sin(p * Math.PI)
    crop.rotation.x = Math.PI / 2
  }
}

export function field(parent: T.Group, night: boolean) {
  const rightBank = cutout(parent, 'verge', 1.62, -1.34, 1.71, 0.38, -0.39)

  rightBank.part.scale.setX(-1)

  const walls = [
    cutout(parent, 'sun', -0.38, 0.93, 4.37, 1.64, 0.016),
    cutout(parent, 'hills', 0, 0.32, 5.48, 1.29, -0.021),
    cutout(parent, 'wheat', -1.97, -0.21, 1.25, 1.4, -0.18),
    cutout(parent, 'poppies', 1.81, -0.27, 1.74, 1.19, 0.31),
    cutout(parent, 'verge', -1.13, -1.44, 2.68, 0.67, -0.31),
    rightBank,
    cutout(parent, 'wheat', 1.65, -1.21, 1.01, 0.96, 0.55),
    cutout(parent, 'poppies', -1.25, -1.04, 1.53, 0.91, -0.38),
  ]

  for (const side of [-1, 1])
    contact(parent, side * 1.54, -0.58, 2.14, 1.87).opacity = 0.56

  const left = wheat(parent, night, -1),
    right = wheat(parent, night, 1)

  const fold = new T.Group()

  fold.position.set(-0.2, -0.76, 0.016)
  parent.add(fold)
  fold.rotation.x = Math.PI / 2

  const move = fox(fold)
  const shadow = contact(parent, 0.08, -0.66, 2.32, 1.09)
  let last = -1

  return (q: number, time: number, life = 0) => {
    if (q !== last) {
      walls.forEach((sheet, i) => sheet.fold(i < 2 ? Math.sqrt(q) : q * q))
      last = q
    }

    left(life, time)
    right(life, time)
    shadow.opacity = 0.86 * q
    move(life, time)
  }
}
