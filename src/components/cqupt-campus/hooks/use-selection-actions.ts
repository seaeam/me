import { computed, type ComputedRef } from 'vue'
import { culturalFloors } from '../data/cultural-programme'
import { programmeTitles, type FloorProgramme } from '../data/floor-programmes'
import { sportObservers } from '../sim/activities/outdoor-games'
import { lookup } from '../data/page-lookups'
import type { CardAction } from '../page-types'
import type { CampusLocale } from './use-campus-locale'
import type { CampusScene } from './use-campus-scene'

export function useSelectionActions(
  { active, state, figure, routes }: CampusScene,
  { words, floorLabel }: CampusLocale,
  programme: ComputedRef<FloorProgramme | undefined>,
) {
  return computed<CardAction[]>(() => {
    const p = active.value
    const v = state.value

    if (!p) return []

    const line = p.lineNumber

    if (line)
      return [
        [
          words('查看全线站点', 'Show all stops'),
          () => routes.showLine(line, v.inbound, p.stations),
        ],
      ]

    const building = v.buildingId,
      floor = v.visitorFloor,
      carrier = v.carrier

    if (p.mobile && building && floor && !carrier)
      return [
        [
          words('返回楼层', 'Back to floor'),
          () => {
            figure.value?.locate(building)
            figure.value?.showFloor(floor)
          },
        ],
      ]
    if (p.mobile)
      return carrier
        ? [
            [
              p.kind === 'ball'
                ? words('查看持球者', 'Select ball carrier')
                : words('查看校车', 'Select shuttle'),
              () => figure.value?.locate(carrier),
            ],
          ]
        : []
    if (p.kind === 'sport')
      return (v.fieldActivity?.samples ?? []).flatMap(
        ({ id, kind }): CardAction[] => {
          const label = lookup(sportObservers, kind)

          return label
            ? [[words(label[0], label[1]), () => figure.value?.locate(id)]]
            : []
        },
      )
    if (!v.venueAction) return []

    const result: CardAction[] = []
    const mode = v.floorMode ?? 0
    const levels = v.levels ?? 0

    if (levels > 1) {
      const next = (mode + 1) % (levels + 1)

      result.push([
        next
          ? words('查看', 'View ') + floorLabel(next)
          : words('整栋剖面', 'Whole building'),
        () => figure.value?.showFloor(next),
      ])
    }

    const inspect = (label: string, room?: string) =>
      result.push([
        label,
        () =>
          room === undefined
            ? figure.value?.inspect()
            : figure.value?.inspect(room),
      ])

    inspect(words('查看内部', 'Look inside'))

    const mainHall = p.name === '学术报告厅' && mode === 1 && v.hasTeachingRoom

    const focus = programme.value
      ? lookup(programmeTitles, programme.value[0])
      : v.hasProgramme &&
        !mainHall &&
        lookup(culturalFloors, p.name)?.[mode - 1]?.focus

    if (focus)
      inspect(words('查看', 'View ') + words(focus[0], focus[1]), 'programme')
    if (v.hasDrawingStudio)
      inspect(words('查看 8231 美术教室', 'View art studio 8231'), 'studio')

    for (const number of v.computerLabs ?? [])
      inspect(
        words('查看 ' + number + ' 机房', 'View computer lab ' + number),
        number,
      )

    if (v.hasTeachingRoom && !v.computerLabs?.length)
      inspect(
        p.name === '学术报告厅'
          ? words('查看主会场', 'View main auditorium')
          : ['lecture-hall', 'yifu-forum'].includes(p.teachingFacility ?? '')
            ? words('查看学术报告厅', 'View lecture hall')
            : p.teachingFacility === 'media-lab'
              ? words('查看传媒机房', 'View media lab')
              : words('查看智慧教室', 'View smart classroom'),
        'classroom',
      )

    for (const number of v.meetingRooms ?? [])
      inspect(
        words('查看 ' + number + ' 会议室', 'View meeting room ' + number),
        number,
      )

    if (v.hasShop) inspect(words('查看超市', 'View shop'), 'shop')
    if (v.hasFoodCounter)
      inspect(words('查看一号商铺', 'View Unit 1'), 'foodCounter')
    if (v.services?.includes('student-kiosk'))
      inspect(words('查看自助服务终端', 'View student kiosk'), 'kiosk')

    return result
  })
}
