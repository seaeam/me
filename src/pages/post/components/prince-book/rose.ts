import * as T from 'three'
import { print } from './prints'
import { mesh } from './case'
import { contact } from './paper-craft'
import { cutout } from './cutout'
import { ease } from './timing'

export function curl(u: number, v: number, open: number) {
  const d = (u - 0.5) * 1.34
  const lip = Math.sin(v * 2.6)
  const a = d * (2.42 - 1.83 * open) * lip

  return {
    x: d * Math.cos(a),
    y: Math.abs(d) * Math.sin(Math.abs(a)) - 0.09 * lip,
    z: v * 1.06 - 0.19 * d * d * open,
  }
}

export function profileGlass() {
  const outside = [
    [0.862, 0],
    [0.86, 0.028],
    [0.814, 0.081],
    [0.791, 0.19],
    [0.786, 1.16],
    [0.783, 1.41],
    [0.76, 1.55],
    [0.702, 1.69],
    [0.644, 1.8],
    [0.554, 1.91],
    [0.46, 1.991],
    [0.349, 2.044],
    [0.21, 2.088],
    [0.097, 2.108],
    [0, 2.11],
  ].map(([x, y]) => new T.Vector2(x, y))

  const inside = outside.map(
    ({ x, y }) =>
      new T.Vector2(Math.max(0, x - 0.028), y - 0.028 * ease(y, 1.16, 2.1)),
  )

  return [...outside, ...inside.reverse(), outside[0]]
}

export function rose(parent: T.Group, night: boolean) {
  const shade = contact(parent, 0, -0.39, 2.22, 1.74)
  const shell = new T.Group()

  parent.add(shell)
  shell.position.set(0, -0.32, 0.01)
  shell.rotation.x = Math.PI / 2

  const leaves = [
    cutout(parent, 'sun', 0.78, 0.8, 3.67, 1.25, -0.075),
    cutout(parent, 'blush', -1.18, 0.53, 2.74, 0.65, 0.13),
    cutout(parent, 'volcano', -1.81, 0.36, 1.18, 1.18, 0.41),
    cutout(parent, 'verge', -1.47, -0.69, 2.16, 0.59, -0.23),
    cutout(parent, 'can', 1.43, -0.38, 1.01, 1.03, 0.38),
    cutout(parent, 'hedge', 0, -1.42, 4.86, 1.34, 0.014),
  ]

  for (const side of [-1, 1])
    contact(parent, 1.48 * side, -0.75, 2.19, 1.2).opacity = 0.57

  const soil = print(248, 124, (c) => {
    c.scale(2, 1)

    const soil = c.createRadialGradient(62, 62, 0, 62, 62, 61)

    soil.addColorStop(0, '#733d26')
    soil.addColorStop(0.38, '#b47747e8')
    soil.addColorStop(0.8, '#d4a65576')
    soil.addColorStop(1, '#bf864c00')
    c.fillStyle = soil
    c.fillRect(0, 0, 124, 124)
    for (let i = 0; i < 99; i++) {
      const a = i * 2.4,
        r = 10 + Math.cos(i * 7) ** 2 * 42

      c.fillStyle = i % 4 ? '#fbe88d9f' : '#593218ad'
      c.beginPath()
      c.ellipse(62 + Math.cos(a) * r, 62 + Math.sin(a) * r, 1.3, 2.9, a, 0, 7)
      c.fill()
    }
  })

  mesh(
    parent,
    new T.PlaneGeometry(0.81, 0.53, 16, 8),
    new T.MeshBasicMaterial({
      map: soil,
      transparent: true,
      depthWrite: false,
    }),
    -0.12,
    -0.48,
    0.019,
  ).castShadow = false

  const stalk = cutout(parent, 'stalk', -0.039, -0.49, 1.04, 1.26)
  const { p, uv } = cutout(parent, 'blossom', 0.048, -0.37, 1, 1, 0, 0.93)

  // Reflections sit on the silhouette. Clear paper needs no second
  // full-screen render of the entire book behind the dome.
  const glass = new T.MeshStandardMaterial({
    color: night ? '#b5d4f5' : '#e1effe',
    transparent: true,
    depthWrite: false,
    roughness: 0.11,
    metalness: 0.18,
    envMapIntensity: 0.45,
    side: T.FrontSide,
  })

  // Keep glints at the rounded rim without washing out the centre.
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
   float edge=1.-abs(dot(normal,normalize(vViewPosition)));
   diffuseColor.a *= .038 + .68*edge*edge + .46*smoothstep(.91,.998,dot(normal,normalize(vec3(.6,.27,.74))));
   outgoingLight+=vec3(.4,.5,.6)*pow(edge,3.)+vec3(1.,.93,.74)*pow(max(0.,dot(normal,normalize(vec3(.6,.27,.74)))),38.);
   #include <opaque_fragment>
   `,
    )
  }

  const dome = mesh(shell, new T.LatheGeometry(profileGlass(), 96), glass)

  dome.castShadow = false

  const knob = mesh(shell, new T.SphereGeometry(0.09, 20, 16), glass, 0, 2.194)

  knob.castShadow = false

  const gold = new T.MeshStandardMaterial({
    color: '#d6ad75',
    metalness: 0.72,
    roughness: 0.33,
  })

  const trim = mesh(
    shell,
    new T.TorusGeometry(0.825, 0.016, 8, 64),
    gold,
    0,
    0.035,
  )

  trim.rotation.x = Math.PI / 2

  let last = -1

  return (q: number, time: number, life = 0) => {
    if (q !== last) {
      leaves.forEach((sheet, i) => sheet.fold(i < 2 ? Math.sqrt(q) : q * q))
      last = q
    }

    shade.opacity = q * 0.86

    const open = ease(q, 0.32, 1) * 0.62 + life * 0.38
    const nod = 0.027 * Math.sin(time * 1.33) * open

    stalk.part.rotation.y = nod
    for (let i = 0; i < p.count; i++) {
      const { x, y, z } = curl(uv.getX(i), uv.getY(i), open)

      p.setXYZ(i, x + nod * (z + 0.94), y, z - 0.043 * x)
    }

    p.needsUpdate = true
  }
}
