import * as T from 'three'
import { frontispiece, vignettes } from './frontispiece'
import { insertCount } from './binding'
import { atlas, engrave, fibers } from './plates'
import { profile } from './sections'
import { mesh } from './case'
import { print, handwriting, star } from './prints'
import { airframe } from '../prince-sunrise/aircraft'

const strips = 56
const rows = 14

// Integrate the tangent, not the height. A curled leaf keeps its width.
export function leafStrip(
  turn: number,
  v: number,
  layer: number,
  open = 0,
  load = 0,
) {
  const free = Math.sin(Math.PI * turn)

  let x = 0,
    z = (0.0015 + 0.0021 * open) * layer

  const strip = [{ x, z }]

  for (let j = 0; j < strips; j++) {
    const u = (j + 0.5) / strips

    const settling =
      0.021 *
      Math.sin(Math.PI * u * 1.5) *
      Math.sin(turn * 32) *
      Math.pow(turn, 8) *
      (1 - turn)

    const tilt = settling + (1 - 2 * turn) * (0.013 * Math.exp(-u * 7) - 0.0017)

    const curl =
      free *
      (0.65 * (2 * turn - 1) * (1 - 2 * u) +
        0.37 * Math.sin(5 * u) * free +
        0.23 * u * v)

    const delta =
      profile((j + 1) / strips, v, open, load) -
      profile(j / strips, v, open, load)

    const arch = Math.asin((delta * strips) / 2.91) * (1 - 2 * turn)
    const angle = Math.PI * turn + tilt * (1 - open) + curl + arch

    x += (Math.cos(angle) * 2.91) / strips
    z += (Math.sin(angle) * 2.91) / strips
    strip.push({ x, z })
  }

  return strip
}

function paper(number: number, night: boolean) {
  const map = print(600, 800, (c) => {
    const even = number % 2 === 0
    const ink = night ? '#403754' : '#5e4a38'
    const gold = night ? '#885432' : '#a6783b'
    const wash = c.createLinearGradient(even ? 600 : 0, 0, even ? 0 : 600, 0)

    for (const [u, tone] of [
      [0, '#9d9290'],
      [0.025, '#c9bbb1'],
      [0.082, night ? '#e6dde2' : '#fff8ea'],
      [0.45, night ? '#ede6df' : '#f9f6ef'],
      [1, night ? '#e2dbe1' : '#f2eada'],
    ] as const)
      wash.addColorStop(u, tone)

    c.fillStyle = wash
    c.fillRect(0, 0, 600, 800)
    fibers(c, number + 127)

    // 连续页码对应真实的纸面，立体画的编号只计算承载折页的图版。
    const insert = number >= 3 && number < 3 + vignettes.length
    const plate = number > 2 ? number - vignettes.length : number

    if (!insert && plate >= 2) {
      engrave(c, plate)
      if (plate <= 3) engrave(c, plate, true)
    }

    c.strokeStyle = '#98744577'
    c.lineWidth = 1.3
    c.beginPath()
    c.moveTo(even ? 570 : 30, 50)
    c.lineTo(even ? 45 : 555, 50)
    c.lineTo(even ? 45 : 555, 747)
    c.lineTo(even ? 570 : 30, 747)
    c.stroke()
    c.fillStyle = gold
    star(c, even ? 45 : 555, 50, 10)
    star(c, even ? 45 : 555, 747, 10)
    c.textAlign = 'center'
    c.font = 'italic 22px Georgia, serif'
    c.fillText(number ? String(number).padStart(2, '0') : '', 300, 777)
    if (number === 0) {
      atlas(c)
    } else if (insert) {
      frontispiece(c, number - 3)
    } else if (number === 1) {
      handwriting(c, 300, 269, 400, ink)
      c.font = '19px Georgia,serif'
      c.fillText('Antoine de Saint-Exupéry', 300, 555)
      c.translate(231, 365)
      c.scale(1.5, 1.5)
      airframe(c, false)
    } else if (plate >= 4) {
      const name = ['B 612', 'La rose', 'Le renard'][
        Math.floor((plate - 4) / 2)
      ]

      c.fillStyle = ink
      c.font = 'italic 26px Georgia,serif'
      c.fillText(
        even ? ['I', 'II', 'III'][Math.floor((plate - 4) / 2)] : name,
        even ? 132 : 455,
        695,
      )
    }
  })

  if (number % 2 === 0) {
    map.repeat.x = -1
    map.offset.x = 1
  }

  const material = new T.MeshStandardMaterial({
    map,
    roughness: 0.84,
    bumpMap: map,
    bumpScale: 0.0035,
    side: number % 2 === 0 ? T.BackSide : T.FrontSide,
  })

  return material
}

export function pageMaps(material: T.Material | T.Material[]) {
  const maps: T.Texture[] = []

  for (const face of Array.isArray(material) ? material : [material]) {
    if ('map' in face && face.map instanceof T.Texture) maps.push(face.map)
    if (face.userData.layer instanceof T.Texture) maps.push(face.userData.layer)
  }

  return maps
}

export function exposed(turns: number[], i: number) {
  const angle = turns[i] ?? 0

  if (angle === 0) return i === 0 || turns[i - 1] > 0

  return angle < 1 || turns[i + 1] !== 1
}

export function makeLeaves(root: T.Group, front: T.Group, night: boolean) {
  // One row of measured x/z positions per strip of each moving leaf.
  const data = new Float32Array((strips + 1) * (rows + 1) * 5 * 2)

  const surface = new T.DataTexture(
    data,
    strips + 1,
    (rows + 1) * 5,
    T.RGFormat,
    T.FloatType,
  )

  surface.needsUpdate = true

  const fly = mesh(
    front,
    new T.PlaneGeometry(2.912, 3.866, strips, rows),
    paper(0, night),
    1.46,
    0,
    0.008,
  )

  fly.castShadow = false

  function lining(open: number, weight: number) {
    const pos = fly.geometry.attributes.position

    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= strips; j++) {
        const u = j / strips

        pos.setZ(
          i * (strips + 1) + j,
          -profile(u, 1 - (2 * i) / rows, open, weight),
        )
      }

    pos.needsUpdate = true
    fly.geometry.computeVertexNormals()
  }

  // 加插画页时，立体纸雕仍按原来五张承重页的位置取样。
  const leaves = Array.from({ length: 5 + insertCount }, (_, order) => {
    const extra = order > 0 && order <= insertCount
    const index = order === 0 ? 0 : order - insertCount
    const depth = extra ? order / (insertCount + 1) : index
    const geom = new T.PlaneGeometry(1, 3.86, strips, rows)

    const recto = mesh(root, geom, paper(1 + order * 2, night))

    const verso =
      index < 4 ? mesh(root, geom, paper(2 + order * 2, night)) : undefined

    let last = -1,
      previous = -1,
      priorLoad = 0

    return (turns: number[], open: number, weight: number) => {
      const turn = turns[order] ?? 0
      const show = exposed(turns, order)

      recto.visible = show && turn < 1
      if (verso) verso.visible = show && turn > 0
      if (!show) return

      const load = weight * (2 * turn - 1)

      if (last === turn && previous === open && priorLoad === load) return

      previous = open
      priorLoad = load

      last = turn

      const positions = geom.attributes.position

      for (let i = 0; i <= rows; i++) {
        const v = 1 - (i * 2) / rows

        const strip = leafStrip(
          turn,
          v,
          (2 - depth) * (1 - 2 * turn),
          open,
          load,
        )

        strip.forEach(({ x, z }, j) => {
          const k = i * (strips + 1) + j

          positions.setXYZ(k, x, v * 1.93, z)

          if (extra) return

          const dst = (index * (rows + 1) * (strips + 1) + k) * 2

          data[dst] = x
          data[dst + 1] = z
        })
      }

      surface.needsUpdate = true
      positions.needsUpdate = true
      geom.computeVertexNormals()
      geom.computeBoundingSphere()
    }
  })

  let lastOpen = -1,
    lastWeight = 0

  function bendPages(
    turns: number[],
    open: number,
    weight: number,
    between: number[],
  ) {
    if (open !== lastOpen || weight !== lastWeight) lining(open, weight)

    lastOpen = open
    lastWeight = weight

    const stack = [turns[0], ...between, ...turns.slice(1)]

    leaves.forEach((update) => update(stack, open, weight))
  }

  return { bendPages, surface }
}
