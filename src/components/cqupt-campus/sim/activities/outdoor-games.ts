import type { SportsRegistration, DailyPlay } from './sports-types'
import type { CampusField } from '../../kernel/model-types'
import type { CampusActor, CampusPose } from '../traffic/actor-types'
import type { BilingualText } from '../../data/campus-language'
import { practiceEnd } from '../sport-hours'
import { showerWindow } from '../campus-weather'
import { simulationStartHour } from '../teaching-day'

export const sportsActivityNames: Record<string, BilingualText> = {
  markingOpponent: ['滑步盯防', 'Tracking the attacker'],
  contestingShot: ['举手干扰投篮', 'Contesting the shot'],
  footballControl: ['向前带球', 'Dribbling the football'],
  footballPass: ['地滚球传向队友', 'Passing along the ground'],
  footballKick: ['摆腿传球', 'Kicking a pass'],
  footballSupport: ['跑动接应', 'Moving into space'],
  footballPress: ['上前协防', 'Closing down the passer'],
  watchingFootball: ['坐在看台上观赛', 'Watching from the stands'],
  forehand: ['正手回击', 'Hitting a forehand'],
  backhand: ['反手回击', 'Hitting a backhand'],
  tennisReady: ['移步准备接球', 'Moving to receive'],
  tennisFlight: ['网球飞越球网', 'Crossing the tennis net'],
  tennisBounce: ['落地后弹起', 'Bouncing on the receiving side'],
  frontCrawl: ['自由泳交替划臂', 'Swimming front crawl'],
  breaststroke: ['蛙泳划水', 'Swimming breaststroke'],
  baselineDrive: ['沿底线切入', 'Driving along the baseline'],
  perimeter: ['外线跑位', 'Spacing the perimeter'],
  giveAndGo: ['传切配合', 'Cutting after the pass'],
}

export function outdoorActor(
  add: SportsRegistration,
  field: CampusField,
  discipline: string,
  kind: string,
  play: DailyPlay,
) {
  const closing = practiceEnd(field.id + '/' + discipline, field.worldSeed)

  const actor = add(
    kind,
    null,
    (time, civil = simulationStartHour + time / 15) => {
      const { start, end } = showerWindow(time, civil, field.worldSeed)

      const open = closing(civil) > 0 && (time < start || time >= end)

      const p = play(time, Math.floor(civil / 24))

      return open
        ? { ...p, venue: field.name }
        : {
            ...p,
            speed: 0,
            detail: undefined,
            activity: 'offDuty',
            hidden: true,
          }
    },
  )

  actor.venueId = field.id
  actor.discipline = discipline
  if (kind === 'ball') {
    actor.name = discipline === 'football' ? '足球' : '网球'
    actor.english = discipline === 'football' ? 'Football' : 'Tennis ball'
  }

  return actor
}

export const sportObservers: Record<string, BilingualText> = {
  runner: ['查看跑者', 'View runner'],
  footballer: ['查看足球队员', 'View football player'],
  spectator: ['查看看台观众', 'View spectator'],
  player: ['查看篮球队员', 'View basketball player'],
  tennisPlayer: ['查看网球队员', 'View tennis player'],
  swimmer: ['查看泳者', 'View swimmer'],
}

export function fieldActivity(
  field: Pick<CampusField, 'id'>,
  items: readonly {
    place: Pick<CampusActor, 'kind' | 'id' | 'sport' | 'venueId'>
    pose?: Pick<CampusPose, 'hidden' | 'walkingHome'> | null
  }[],
) {
  const kinds = new Map<string, { kind: string; id: string }>()
  let total = 0

  for (const { place, pose } of items) {
    if (
      !(place.kind in sportObservers) ||
      !pose ||
      pose.hidden ||
      pose.walkingHome
    )
      continue
    if ((place.sport?.field?.id ?? place.venueId) !== field.id) continue

    total++
    if (!kinds.has(place.kind))
      kinds.set(place.kind, { id: place.id, kind: place.kind })
  }

  return { total, samples: [...kinds.values()] }
}
