import { FILL } from '@/pages/post/components/factory-yard/vendor/yard/theme'
import { MeshBasicMaterial } from 'three'

// Yard creates these palette entries dynamically and reuses their materials
// when daylight changes. Keep the lenses connected to those same instances.
function lensMaterial(name: 'lamp' | 'glass'): MeshBasicMaterial {
  const material: unknown = Reflect.get(FILL, name)

  if (!(material instanceof MeshBasicMaterial))
    throw new TypeError('Missing lens material: ' + name)

  return material
}

export const litLens = lensMaterial('lamp')

export const unlitLens = lensMaterial('glass')
