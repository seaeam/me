import { windowSeed } from '../../sim/residence-hours'
import type { CampusBuilding } from '../../kernel/model-types'

// Illustrative uses for the unlabelled rooms. An explicit facility in the
// atlas takes precedence, including the reception floor and teaching rooms.
export function roomMix(place: CampusBuilding, kind: string, level: number) {
  const name = place.name ?? ''

  if (kind === 'home' || kind === 'hotel') {
    const first = (windowSeed(place.id, 0) + level) % 3
    const uses = [kind, kind + '-study', kind + '-writing']

    return [uses[first], uses[(first + 1) % 3], uses[first]]
  }
  if (kind === 'clinic') {
    return level === 1
      ? ['clinic', 'clinic', 'notice-foyer']
      : level === 2
        ? ['clinic', 'records', 'clinic']
        : ['clinic', 'office', 'clinic']
  }
  if (kind !== 'lab') return
  if (/马克思主义/.test(name))
    return ['faculty-office', 'case-office', 'records']
  if (/信息法学院/.test(name))
    return ['it-service', 'case-office', 'faculty-office']

  const areas = [
    ['device-intake', 'lab', 'it-service'],
    ['lab', 'project-office', 'lab'],
    ['modelling', 'lab', 'case-office'],
    ['it-service', 'lab', 'it-service'],
    ['lab', 'modelling', 'project-office'],
    ['project-office', 'case-office', 'faculty-office'],
  ]

  if (name.startsWith('信科大楼')) {
    if (level === 1)
      return ['device-intake', 'notice-foyer', 'it-service', 'office']
    if (level <= 4)
      return [
        'project-office',
        'case-office',
        level === 2 ? 'records' : level === 3 ? 'office' : 'modelling',
      ]
    if (level > 16)
      return [
        'faculty-office',
        'project-office',
        level % 2 ? 'records' : 'case-office',
      ]

    return areas[(level - 5) % areas.length]
  }
  if (/制造|自动化/.test(name))
    return level === 1
      ? ['lab', 'device-intake', 'lab']
      : level === 2
        ? ['modelling', 'lab', 'project-office']
        : ['case-office', 'lab', 'modelling']
  if (/^实验楼[ABC]栋$/.test(name)) {
    const wing = 'ABC'.indexOf(name[3])

    return areas[(level - 1 + wing * 2) % areas.length]
  }
}
