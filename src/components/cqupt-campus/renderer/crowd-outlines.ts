import { DynamicDrawUsage, InstancedBufferAttribute, type Matrix4 } from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'

export class CrowdOutlines extends LineSegments2 {
  readonly instanceMatrix: InstancedBufferAttribute
  private readonly segments: number

  constructor(source: LineSegments2, capacity: number) {
    const start = source.geometry.getAttribute('instanceStart')
    const end = source.geometry.getAttribute('instanceEnd')
    const template = new Float32Array(start.count * 6)

    for (let i = 0; i < start.count; i++) {
      template.set(
        [
          start.getX(i),
          start.getY(i),
          start.getZ(i),
          end.getX(i),
          end.getY(i),
          end.getZ(i),
        ],
        i * 6,
      )
    }

    const positions = new Float32Array(template.length * capacity)

    for (let i = 0; i < capacity; i++)
      positions.set(template, i * template.length)

    const geometry = new LineSegmentsGeometry().setPositions(positions)
    const base = source.material
    const material = base.clone()

    material.color = base.color
    material.onBeforeCompile = (shader, renderer) => {
      base.onBeforeCompile(shader, renderer)
      // Wide lines instance one segment per quad. The divisor below shares the
      // body transform across every segment of one walker, including the
      // endpoints used by the campus boundary shader.
      shader.vertexShader = shader.vertexShader.replace(
        'void main() {',
        `attribute mat4 walkerMatrix;
         vec3 walkerStart() { return (walkerMatrix * vec4(instanceStart, 1.0)).xyz; }
         vec3 walkerEnd() { return (walkerMatrix * vec4(instanceEnd, 1.0)).xyz; }
         #define instanceStart walkerStart()
         #define instanceEnd walkerEnd()
         void main() {`,
      )
    }
    material.customProgramCacheKey = () =>
      base.customProgramCacheKey() + '/walkers'
    super(geometry, material)

    this.name = 'crowd-outlines'
    this.userData.line = source.userData.line
    this.segments = start.count
    this.instanceMatrix = new InstancedBufferAttribute(
      new Float32Array(capacity * 16),
      16,
      false,
      this.segments,
    ).setUsage(DynamicDrawUsage)
    geometry.setAttribute('walkerMatrix', this.instanceMatrix)
    this.frustumCulled = false
    this.raycast = () => {}
    this.count = 0
  }

  updateSegmentCount() {
    this.geometry.instanceCount = this.count * this.segments
  }

  setMatrixAt(index: number, matrix: Matrix4) {
    matrix.toArray(this.instanceMatrix.array, index * 16)
  }
}
