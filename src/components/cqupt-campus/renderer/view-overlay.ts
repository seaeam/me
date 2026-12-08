import type { TagId } from '@/pages/post/components/factory-yard/types'
import type { GroundContext } from './drawing-canvas'
import { present as documentPresent } from '@/pages/post/components/factory-yard/presentation'
import {
  nextTagVisible,
  selectionText,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/selection'
import { FILL } from '@/pages/post/components/factory-yard/vendor/yard/theme'
import { placeName } from '../data/landmarks'
import { exteriorOnly } from '../data/venues'
import { isBuilding } from './scene-types'
import { Color } from 'three'
import type { CampusSnapshot, Locale } from '../page-types'
import type { WorldItem } from './scene-types'

type Overlay = Pick<
  CampusSnapshot,
  'status' | 'atStop' | 'stopName' | 'destination'
> & {
  x: number
  y: number
  zoom: number
  width: number
  height: number
  selected: WorldItem | null
  hover: WorldItem | null
  lang: Locale
  nextStop: readonly number[] | null
}

function deckColor() {
  const material: unknown = Reflect.get(FILL, 'deck')

  if (
    material &&
    typeof material === 'object' &&
    'color' in material &&
    material.color instanceof Color
  )
    return material.color.getHexString()

  throw new TypeError('Missing deck color')
}

export function drawGroundFog(
  ctx: GroundContext,
  outline: Path2D,
  fog: number,
  view: Pick<Overlay, 'width' | 'height' | 'x' | 'y' | 'zoom'> & {
    ratio: number
  },
) {
  const { width, height, x, y, zoom, ratio } = view

  if (fog <= 0) return

  ctx.save()
  ctx.translate(x, y)
  ctx.scale(zoom, zoom)
  ctx.clip(outline)
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

  const veil = ctx.createLinearGradient(0, 0, 0, height)

  veil.addColorStop(0, '#' + deckColor())
  veil.addColorStop(1, 'transparent')
  ctx.globalAlpha = fog * 0.62
  ctx.fillStyle = veil
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
}

export function drawViewOverlay(view: Overlay, present = documentPresent) {
  const {
    x,
    y,
    zoom,
    width,
    height,
    selected,
    hover,
    lang,
    status,
    stopName,
    atStop,
    destination,
  } = view

  let { nextStop } = view

  const cn = lang === 'zh'

  const caption = (o: WorldItem, detail?: string) =>
    selectionText(placeName(o.place, lang), detail)

  function tag(
    id: TagId,
    anchor: readonly number[] | null | undefined,
    text: string | null | undefined,
  ) {
    present(
      id,
      anchor
        ? {
            x: Math.round(x + anchor[0] * zoom),
            y: Math.round(y + anchor[1] * zoom),
            text,
          }
        : null,
    )
  }

  tag('tagSel', selected?.anchor, selected && caption(selected, status))

  const hovered = hover !== selected ? hover : null

  tag(
    'tagHover',
    hovered?.anchor,
    hovered &&
      caption(
        hovered,
        isBuilding(hovered) &&
          !exteriorOnly(hovered.place) &&
          !hovered.section?.cut.visible
          ? cn
            ? '查看内部'
            : 'Look inside'
          : '',
      ),
  )

  const markerName =
    stopName || (destination && placeName({ name: destination }, lang))

  if (!markerName) nextStop = null
  if (nextStop && selected) {
    const sx = x + nextStop[0] * zoom,
      sy = y + nextStop[1] * zoom

    const anchor = [
      x + selected.anchor[0] * zoom,
      y + selected.anchor[1] * zoom,
    ]

    if (!nextTagVisible([sx, sy], anchor, width, height)) nextStop = null
  }

  const stopLabel = atStop
    ? ['本站', 'At']
    : [stopName ? '下一站' : '目的地', 'Next']

  tag('tagStop', nextStop, selectionText(stopLabel[cn ? 0 : 1], markerName))
}
