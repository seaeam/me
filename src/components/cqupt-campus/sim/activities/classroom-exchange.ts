import type { RoomSeat } from '../../world/buildings/room-types'
import type { VenueActivity } from '../../data/venues'
import type { LessonPeriod } from '../teaching-day'
import type { instructorWalk } from './classroom-walk'
import type { IndoorPose } from '../../world/buildings/interior-layout-types'
import { hourOfDay } from '../teaching-day'
import { dailySample } from '../../kernel/daily-variation'

interface Programme {
  date: number
  number: number
  question: number
  boardAtStart: boolean
  eraseAtBreak: boolean
  speaker: number
  recap: string
  recess: string[]
}
interface ExchangeRoom {
  id: string
  worldSeed?: string
  seats: RoomSeat[]
  schedule?: Programme
  board?: boolean
}

function programme(room: ExchangeRoom, period: LessonPeriod, date: number) {
  if (room.schedule?.number === period.number && room.schedule.date === date)
    return room.schedule

  const draw = (key: string) =>
    dailySample(date, room.id, key + period.number, room.worldSeed)

  room.schedule = {
    date,
    number: period.number,
    question: 2 + 2.9 * draw('question'),
    boardAtStart: draw('board order') < 0.55,
    eraseAtBreak: draw('break prep') < 0.6,
    speaker: Math.floor(draw('speaker') * room.seats.length),
    recap: draw('recap') < 0.5 ? 'explainingLesson' : 'reviewingOutline',
    recess: room.seats.map(
      (_, i) =>
        [
          'drinkingWater',
          'packingNotebook',
          'checkingTimetable',
          'stretchingAtDesk',
        ][Math.floor(4 * draw('break' + i))],
    ),
  }

  return room.schedule
}

function atBoard(
  pose: IndoorPose,
  t: number,
  duration: number,
  detail: string,
) {
  const turn = Math.max(0, Math.min(1, t / 0.4, (duration - t) / 0.4))
  const progress = Math.max(0, Math.min(1, (t - 0.4) / (duration - 0.8)))

  return {
    h: pose.h + Math.PI * turn,
    detail: turn === 1 ? detail : 'turningAtBoard',
    chalk: detail === 'erasingBoard' ? 1 - progress : progress,
    taskTime: Math.max(0, t - 0.4),
  }
}

// Use the bell for shared events and a separate draw for each student's break.
export function classroomExchange(
  room: ExchangeRoom,
  person: {
    instructor?: boolean | ReturnType<typeof instructorWalk>['pose']
    deskIndex?: number
    seat?: RoomSeat
  },
  pose: IndoorPose,
  state: VenueActivity,
  civil: number,
) {
  const { period, action } = state

  if (!period || (pose.speed ?? 0) > 0 || pose.hidden) return

  const scene = programme(room, period, Math.floor(civil / 24))
  const seconds = (hourOfDay(civil) * 60 - period.start) / 4

  if (action === 'shortBreak') {
    const t = seconds + 2.5

    if (person.instructor)
      return room.board && scene.eraseAtBreak
        ? atBoard(pose, t, 2.5, 'erasingBoard')
        : { detail: 'reviewingOutline', taskTime: t, chalk: 1 }
    if (pose.seated && person.deskIndex != null)
      return { detail: scene.recess[person.deskIndex], taskTime: t }

    return
  }
  if (
    action !== 'class' ||
    (pose.activity !== 'teaching' && pose.activity !== 'class')
  )
    return

  const t = seconds - scene.question
  const turn = Math.max(0, Math.min(1, t / 0.6, (5 - t) / 0.6))
  const respondent = room.seats[scene.speaker]

  if (person.instructor) {
    if (t < 0 && room.board && scene.boardAtStart)
      return atBoard(pose, seconds, scene.question, 'writingBoard')

    if (room.board && !scene.boardAtStart && t >= 5) {
      const untilBell = (period.end - period.start) / 4 - scene.question - 5

      return atBoard(pose, t - 5, untilBell, 'writingBoard')
    }

    const facing = Math.atan2(respondent[1] - pose.y, respondent[0] - pose.x)
    const delta = facing - pose.h

    return {
      h: pose.h + turn * Math.atan2(Math.sin(delta), Math.cos(delta)),
      chalk: Number(scene.boardAtStart),
      detail:
        t < 0 || t >= 5
          ? scene.recap
          : t < 2
            ? 'askingQuestion'
            : 'hearingAnswer',
    }
  }
  if (person.seat === respondent && t >= 0 && t < 5)
    return t < 2
      ? { detail: 'raisingHand', taskTime: t }
      : { detail: 'answeringQuestion', taskTime: t - 2 }
  if (t >= 0 && t < 5) return { detail: 'listeningInClass' }
}
