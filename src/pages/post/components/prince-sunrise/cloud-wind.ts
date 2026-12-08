import type { Palette } from './layers'

// The painted light and grain travel with each crest. Two wind scales turn at
// different rates; perspective keeps distant banks fine and almost still.
const vertex = `
attribute vec2 corner;
varying vec2 uv;
void main() {
  uv = vec2(corner.x * .5 + .5, .5 - corner.y * .5);
  gl_Position = vec4(corner, 0., 1.);
}`

const fragment = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform sampler2D sea;
uniform float time;
void main() {
  float depth = smoothstep(.105, .95, uv.y);
  vec2 p = uv * vec2(12., 7.);
  float rise = sin(p.x * 1.8 + p.y * 1.4 - time * 1.12
                 + .84 * sin(p.y * 2.9 + time * .66));
  float roll = cos(p.y * 2.1 - p.x * .72 + time * .87);
  vec2 flow = vec2(.66 * roll + .34 * sin(p.x + p.y - time * .57),
                   .73 * rise + .27 * sin(p.x * 4.1 + roll - time * 1.45));
  vec2 offset = flow * vec2(.0045, .009) * (.015 + depth);
  vec4 wash = texture2D(sea, clamp(uv + offset, .001, .999));
  float crest = depth * (.52 * rise + .48 * roll);
  wash.rgb += vec3(.020, .012, .004) * crest;
  wash.a *= 1. + .046 * crest;
  gl_FragColor = vec4(wash.rgb * wash.a, wash.a);
}`

type CloudCanvas = HTMLCanvasElement | OffscreenCanvas

function movingSurface(
  source: CloudCanvas,
  canvas: CloudCanvas,
  lost: () => void,
) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  }) as WebGLRenderingContext | null

  if (!gl) return

  canvas.width = Math.min(source.width, 1024)
  canvas.height = Math.round((canvas.width * source.height) / source.width)

  const program = gl.createProgram()!

  for (const [type, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!

    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }

  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)

    return
  }

  gl.useProgram(program)

  const buffer = gl.createBuffer()

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  )

  const corner = gl.getAttribLocation(program, 'corner')

  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

  const texture = gl.createTexture()

  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  gl.viewport(0, 0, canvas.width, canvas.height)

  const clock = gl.getUniformLocation(program, 'time')

  function draw(seconds: number) {
    gl!.uniform1f(clock, seconds * 0.37)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }

  canvas.addEventListener('webglcontextlost', lost)
  draw(0)

  return {
    draw,
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost)
      gl.deleteTexture(texture)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    },
  }
}

export function animateClouds(
  canvasFor: (
    layer: 'cloud-sea' | 'cloud-wind',
    palette: Palette,
  ) => CloudCanvas,
  showWind: (palette: Palette, visible: boolean) => void,
) {
  const surfaces = new Map<Palette, ReturnType<typeof movingSurface>>()
  let timer: ReturnType<typeof setInterval> | undefined
  let seconds = 0

  function select(palette: Palette | null) {
    clearInterval(timer)
    if (!palette) return

    if (!surfaces.has(palette)) {
      surfaces.set(
        palette,
        movingSurface(
          canvasFor('cloud-sea', palette),
          canvasFor('cloud-wind', palette),
          () => {
            surfaces.get(palette)?.dispose()
            surfaces.set(palette, undefined)
            showWind(palette, false)
          },
        ),
      )
    }

    const surface = surfaces.get(palette)

    if (!surface) return

    let previous = performance.now()

    surface.draw(seconds)
    showWind(palette, true)
    timer = setInterval(() => {
      const now = performance.now()

      seconds += Math.min(now - previous, 120) / 1000
      previous = now
      surface.draw(seconds)
    }, 1000 / 24)
  }

  return {
    select,
    dispose() {
      clearInterval(timer)
      for (const [palette, surface] of surfaces) {
        surface?.dispose()
        showWind(palette, false)
      }
    },
  }
}
