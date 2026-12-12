import * as T from 'three'
import { randomSource } from '@/components/terrain-landscape/scene'
import { print } from './prints'

export function profile(u: number, v: number, open: number, load: number) {
  const arch = 0.121 * (1 - Math.exp(-10 * u)) * (1 - 0.86 * u)

  return (
    open *
    (arch +
      u * (0.009 * load + 0.006 * Math.sin(v * 4.6 + u * 3) + 0.004 * v * v))
  )
}

export function fore(i: number, v: number) {
  return (
    0.006 * Math.sin(i * 17.37) +
    0.0041 * Math.sin(4 * v + i * 0.87) +
    0.002 * Math.cos(i * 2.1 + v * 8)
  )
}

// Folded signatures share the binding, but each has its own trimmed lip.
export function signatures(parent: T.Object3D, side: number, night: boolean) {
  const geometry = new T.BufferGeometry()
  const edges: number[][] = []
  const indices: number[] = []
  const uv: number[] = []
  const rand = randomSource(44)
  const sections = 11

  const edge = print(520, 480, (c) => {
    c.fillStyle = night ? '#d5cbd1' : '#fff8e8'
    c.fillRect(0, 0, 520, 480)
    for (let j = 0; j < 148; j++) {
      const y = 480 * rand()

      c.strokeStyle = j % 6 ? '#785a4635' : '#97785f66'
      c.lineWidth = 0.5 + rand() * 2
      c.beginPath()
      c.moveTo(0, y)
      c.quadraticCurveTo(280, y + rand() * 4 - 2, 520, y + rand() * 3 - 1)
      c.stroke()
    }
  })

  const stock = new T.MeshStandardMaterial({
    map: edge,
    vertexColors: true,
    roughness: 0.86,
    side: T.DoubleSide,
  })

  const colors: number[] = []

  function rows(
    n: number,
    m: number,
    sample: (x: number, y: number) => number[],
  ) {
    const base = edges.length

    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const [u, v, d, lip, tone] = sample(i / n, j / m)

        edges.push([u, v, d, lip])
        uv.push(i / n, d)
        colors.push(tone, tone * 0.994, tone * 0.982)

        const k = base + i * (m + 1) + j

        if (i < n && j < m)
          indices.push(k, k + 1, k + m + 2, k, k + m + 2, k + m + 1)
      }
  }

  const sides = [
    (t: number) => [t, -1],
    (t: number) => [1, 2 * t - 1],
    (t: number) => [1 - t, 1],
    (t: number) => [0, 1 - 2 * t],
  ]

  for (let i = 0; i < sections; i++) {
    for (const edge of sides)
      rows(26, 3, (t, f) => [
        ...edge(t),
        (i + f) / sections,
        i,
        f === 0 ? 0.67 : f === 1 ? 0.78 : 0.98,
      ])
  }

  rows(40, 8, (u, v) => [u, 2 * v - 1, 1, sections - 1, 1])

  const p = new T.BufferAttribute(new Float32Array(edges.length * 3), 3)

  geometry.setAttribute('position', p)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)

  const block = new T.Mesh(geometry, stock)

  block.castShadow = block.receiveShadow = true
  parent.add(block)

  // Only the arch and the stack load vary. Cache the trimmed paper
  // edges once, including the sinusoidal offsets of all 11 signatures.
  const rest = edges.map(([u, v, d, i], k) => {
    const lip =
      fore(i, v) -
      0.007 * Math.abs(2 * d - 1) +
      0.003 * Math.sin(d * sections * Math.PI)

    p.setY(k, v * (1.93 + 0.47 * fore(i, u)))

    return {
      x: u * (2.9 + lip),
      dx: -u * 0.02 * (1 - d),
      z: side * (-0.171 + d * 0.158),
      dz: side * d * profile(u, v, 1, 0),
      load: side * d * u * 0.009,
    }
  })

  let last = -1,
    weight = 0

  return (angle: number, load: number) => {
    if (angle === last && weight === load) return

    last = angle
    weight = load
    for (let k = 0; k < rest.length; k++) {
      const edge = rest[k]

      p.setX(k, edge.x + edge.dx * angle)
      p.setZ(k, edge.z + angle * (edge.dz + edge.load * load))
    }

    p.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
}
