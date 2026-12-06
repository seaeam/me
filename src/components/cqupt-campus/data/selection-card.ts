import { placeName } from './landmarks'
import { exteriorOnly } from './venues'
import { movementRows, programmeRows, sportsRows } from './selection-rows'
import { facilityRows } from './facility-rows'
import type {
  CardContext,
  CampusPlace,
  CampusSnapshot,
  SelectionCard,
  Words,
} from '../page-types'

function mobileKind(kind: string, words: Words) {
  if (kind === 'shuttle') return words('校车', 'Shuttle')
  if (['car', 'van', 'cycle'].includes(kind)) return words('车辆', 'Vehicle')
  if (kind === 'ball') return words('运动器材', 'Sports equipment')

  return words('人物', 'Person')
}

export function selectionCard(
  p: CampusPlace,
  v: CampusSnapshot,
  context: CardContext,
): SelectionCard {
  const { lang, words, actions } = context
  const rows: SelectionCard['rows'] = []

  if (p.kind === 'sport' && v.fieldActivity)
    rows.push([
      words('模拟在场人数', 'People on site'),
      String(v.fieldActivity.total),
    ])
  if (p.mobile) rows.push(...movementRows(p, v, context))
  else if (!exteriorOnly(p) && (v.levels ?? 0) > 1)
    rows.push([
      words('楼层', 'Floors'),
      (v.floorMode != null && v.floorMode > 0
        ? context.floorLabel(v.floorMode)
        : words('整栋', 'Whole building')) +
        ' · ' +
        words('共 ' + v.levels + ' 层', v.levels + ' floors'),
    ])

  rows.push(...programmeRows(p, v, context))
  rows.push(...sportsRows(p, words))
  rows.push(...facilityRows(p, v, context))

  return {
    kind: p.mobile
      ? mobileKind(p.kind, words)
      : p.kind === 'sport'
        ? words('运动场地', 'Sports ground')
        : p.kind === 'monument' || p.kind === 'plaza'
          ? words('校园地标', 'Campus landmark')
          : words('校园建筑', 'Campus building'),
    title: placeName(p, lang),
    status: v.status,
    rows,
    actions: actions.map(([label]) => label),
    canFollow: !!p.mobile,
  }
}
