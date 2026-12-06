import { standingVisit } from '../../sim/activities/indoor-task'
import type {
  LayoutContext,
  RoomLayout,
} from '../buildings/interior-layout-types'
import {
  archive,
  arrivalDirectory,
  assemblyHall,
  breakout,
  coordinationRoom,
  diagnosticCounter,
  documentImaging,
  equipmentStore,
  furnishing,
  intakeCounter,
  liftBank,
  partition,
  planningWall,
  reception,
  serviceIsland,
  waitingLounge,
  washrooms,
} from './administration-furnishings'

// The campus records identify a meeting room on 1F and the IT office on 4F.
// These room sizes, the middle service core and the remaining uses illustrate
// how the long mapped wing could work; they are not a surveyed floor plan.
export function placeAdministrationFloor(
  level: number,
  {
    bounds,
    fits,
    add,
    room,
    toWorld,
    heading,
    people,
  }: Pick<
    LayoutContext,
    'bounds' | 'fits' | 'add' | 'room' | 'toWorld' | 'people'
  > & { heading: number },
) {
  const left = bounds.minX,
    rear = bounds.minY

  const end = bounds.maxX - left,
    middle = end / 2

  function bay(
    x: number,
    y: number,
    w: number,
    d: number,
    layout: RoomLayout,
    sign = 1,
  ) {
    if (!fits(left + x, rear + y, w, d, 0.65)) return false

    add(layout, left + x, rear + y, sign)

    return true
  }

  function unit(
    type: string,
    x: number,
    y: number,
    w = 5.4,
    d = 4.8,
    sign = 1,
  ) {
    bay(x, y, w, d, room(type, w, d), sign)
  }

  function suite(
    name: string,
    x: number,
    y: number,
    w: number,
    d: number,
    sign = 1,
  ) {
    bay(
      x,
      y,
      w,
      d,
      furnishing((piece) => partition(piece(name), w, d)),
      sign,
    )
  }

  const point = (x: number, y: number) => toWorld(left + x, rear + y)

  // Both the stair landings and the lifts open into the common cross lobby.
  // The sanitary core across the passage stays vertically aligned on all floors.
  bay(middle, 4.7, 8.05, 5.05, furnishing(liftBank))
  bay(middle, 21, 11.2, 5.85, furnishing(washrooms), -1)

  if (level === 1) {
    bay(9.8, 8.3, 3.7, 1.2, furnishing(arrivalDirectory))

    const service = bay(19.7, 7.25, 13, 8.7, furnishing(reception))

    bay(13.1, 20.6, 9.8, 4.7, furnishing(waitingLounge))
    bay(26.2, 20.6, 8.15, 3.2, furnishing(serviceIsland))
    bay(end - 15.1, 12.38, 27.2, 21.0, furnishing(assemblyHall))

    if (service)
      people.push({
        ...standingVisit(
          [point(15.7, 10.9), point(15.7, 6.99)],
          [heading - Math.PI / 2, heading - Math.PI / 2],
          ['checkingPrintout', 'submittingForm'],
        ),
        roomKind: 'office',
        seatRank: 0.12,
      })

    return
  }

  if (level === 2) {
    suite('records-intake-room', 20.7, 7.4, 23.8, 11)
    unit('records', 13.9, 7.2)
    unit('records', 25.8, 7.2)
    for (const x of [14.1, 25.6]) unit('case-office', x, 21, 10.8, 5.8, -1)

    suite('archive-vault', end - 16.6, 7.45, 28.1, 11.1)
    bay(end - 16.6, 7.4, 17.3, 6.1, furnishing(archive))
    suite('imaging-room', end - 16.6, 21.05, 28.1, 5.8, -1)
    bay(end - 16.6, 21.1, 8.1, 2.2, furnishing(documentImaging))
    people.push({
      ...standingVisit(
        [point(end - 16.5, 22.52), point(end - 13.98, 22.52)],
        [heading - Math.PI / 2, heading - Math.PI / 2],
        ['checkingPrintout', 'sortingFiles'],
        3,
      ),
      roomKind: 'office',
      seatRank: 0.22,
    })

    return
  }

  if (level === 3) {
    suite('project-studio', 20.2, 7.3, 24, 11.2)
    bay(20.2, 3.25, 13.1, 0.75, furnishing(planningWall))
    for (const x of [14, 24.6]) unit('project-office', x, 7.3)

    suite('project-breakouts', 19.9, 21.05, 22.7, 5.8, -1)
    bay(19.9, 21, 8.3, 4.2, furnishing(breakout))
    suite('coordination-room', end - 16.6, 7.3, 28.1, 11.2)
    bay(end - 16.6, 7.6, 19, 8.9, furnishing(coordinationRoom))
    // Two smaller consultations can run independently of a plenary meeting.
    for (const x of [end - 24.1, end - 8.9])
      unit('meeting-room', x, 21.05, 12.9, 5.8, -1)

    return
  }

  suite('it-receiving-room', 17.9, 7.22, 21.4, 11.05)
  unit('device-intake', 12.3, 7.5)
  unit('device-intake', 22.2, 7.5)
  bay(17.25, 7.4, 7.5, 1.4, furnishing(intakeCounter))
  suite('equipment-depot', 19.2, 21.0, 24.3, 5.9, -1)
  bay(19.2, 21, 13, 5.25, furnishing(equipmentStore))
  suite('it-diagnostics-room', end - 16.7, 7.3, 28.2, 11.2)
  bay(end - 16.7, 3.65, 21.1, 1.5, furnishing(diagnosticCounter))
  for (const x of [end - 25.3, end - 16.7, end - 8.1])
    unit('it-service', x, 7.7, 5.4, 5)

  for (const x of [end - 23.8, end - 9.2]) unit('office', x, 21, 12.9, 5.8, -1)
}
