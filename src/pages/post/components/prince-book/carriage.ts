import * as T from 'three'
import { linkage } from './folds'
import { ease } from './timing'

export function foldLimits(span: number) {
  const flat = 1 - ease(span, 0, 0.41)

  return { width: 2.89, height: 1.895, margin: 0.82 * flat }
}

// In the open pose Z is measured above the page. During a turn each vertex
// has a foot on a leaf and a rib pointed toward the bisector of the spread.
// At zero aperture its entire length is carried along the folded leaf.
// Sample the actual flexed mesh so the attachment follows the free corner.
const project = `
vec4 localPoint=vec4(transformed,1.);
#ifdef USE_INSTANCING
localPoint=instanceMatrix*localPoint;
#endif
vec3 sheet=(bookInverse*modelMatrix*localPoint).xyz;
float rib=max(0.,sheet.z);
float rail=abs(sheet.x)+rib*hinge.x*hinge.y;
float across=sheet.x/max(.00001,rail);
float h=clamp(sheet.y+rib*hinge.z,-limit.y,limit.y);
rail=min(rail,limit.x);
across*=1.-limit.z;
vec2 A=getRail(rail,h,leftPage);
vec2 B=getRail(rail,h,leftPage+15);
vec2 edge=mix(A,B,.5+.5*across);
vec2 foot=edge+median*(rib*hinge.y*hinge.w+.004*hinge.w);
// Only the foot of the tab conforms to the hump in the paper stack.
foot=mix(foot,vec2(sheet.x,rib+.082),smoothstep(.005,.28,rib)*smoothstep(.97,1.,hinge.w));
vec4 worldPosition=bookWorld*vec4(foot.x,h,foot.y,1.);
vec4 mvPosition=viewMatrix*worldPosition;
gl_Position=projectionMatrix*mvPosition;
`

const rails = `
uniform mat4 bookInverse,bookWorld;
uniform sampler2D leaves;
uniform int leftPage;
uniform vec4 hinge;
uniform vec2 median;
uniform vec3 limit;
vec2 getRail(float r,float h,int base) {
  vec2 uv=clamp(vec2(r/2.91,.5-h/3.86),0.,1.)*vec2(56.,14.);
  ivec2 i=ivec2(min(uv,vec2(55.,13.)));
  vec2 f=uv-vec2(i);
  i.y+=base;
  return mix(mix(texelFetch(leaves,i,0).xy,texelFetch(leaves,i+ivec2(1,0),0).xy,f.x),
  mix(texelFetch(leaves,i+ivec2(0,1),0).xy,texelFetch(leaves,i+ivec2(1,1),0).xy,f.x),f.y);
}
`

export function carriage(node: T.Group, surface: T.DataTexture, index: number) {
  const inverse = new T.Matrix4()

  const hinge = new T.Vector4(),
    median = new T.Vector2()

  const limit = new T.Vector3()

  const uniforms = {
    limit: { value: limit },
    bookInverse: { value: inverse },
    bookWorld: { value: node.matrixWorld },
    leaves: { value: surface },
    leftPage: { value: (index + 1) * 15 },
    hinge: { value: hinge },
    median: { value: median },
  }

  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    side: T.DoubleSide,
  })

  const materials = new Set<T.Material>()

  node.traverse((o) => {
    if (!(o instanceof T.Mesh || o instanceof T.Points)) return

    o.frustumCulled = false
    if (o.castShadow) {
      o.customDepthMaterial = depth
      materials.add(depth)
    }

    for (const m of [o.material].flat()) materials.add(m)
  })
  for (const m of materials) {
    const prepare = m.onBeforeCompile.bind(m)
    const key = m.customProgramCacheKey()

    m.customProgramCacheKey = () => key + '-crease'
    m.onBeforeCompile = (shader, renderer) => {
      prepare(shader, renderer)
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader =
        rails +
        shader.vertexShader
          .replace('#include <project_vertex>', project)
          .replace('#include <worldpos_vertex>', '')
    }
  }

  return (left: number, right: number) => {
    node.updateWorldMatrix(true, false)
    inverse.copy(node.matrixWorld).invert()

    const { yaw, run, span, slant, rise } = linkage(
      left,
      right,
      [0.48, 0.35, -0.18][index],
    )

    const { width, height, margin } = foldLimits(span)

    limit.set(width, height, margin)
    hinge.set(run, rise, slant, span * span)
    median.set(Math.sin(yaw), Math.cos(yaw))
  }
}
