import { openBook } from '../../models/book'
import type {
  Berth,
  RoomPiece,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'
import { bedsideSupplies } from './room-equipment'
import { desk } from './study-desk'

export function furnishGuestRoom(
  piece: RoomPiece,
  w: number,
  d: number,
  kind: string,
  seats: RoomSeat[],
  tasks: RoomStation[],
  berths: Berth[],
) {
  const hotel = kind.startsWith('hotel')

  const x = -w / 2,
    y = -d / 2

  const beds = piece('beds')

  const width = hotel ? 0.98 : 1.4

  for (const offset of hotel ? [x + 0.26, -x - 1.23] : [x + 0.26]) {
    beds.box(offset, y + 0.3, 0, width, 2.1, 0.38)
    beds.box(offset + 0.03, y + 0.35, 0.38, width - 0.06, 1.99, 0.12, 'g')
    beds.box(offset + 0.13, y + 0.41, 0.5, width - 0.25, 0.32, 0.07)
    berths.push({
      foot: [offset + width / 2, y + 2.19, 0.5],
      beside: [offset + (offset < 0 ? width + 0.32 : -0.35), y + 1.97],
    })
  }

  if (hotel) {
    const rack = piece('luggage-rack')
    const side = -x - 0.84

    for (const offset of [0, 0.52])
      rack.box(side + offset, 0.75, 0, 0.06, 0.96, 0.48)

    for (let along = 0.78; along < 1.67; along += 0.2)
      rack.box(side, along, 0.48, 0.58, 0.1, 0.045)
  } else {
    const lounge = piece('living-room')
    const side = -x - 1.05

    lounge.box(side, y + 0.68, 0.15, 0.76, 1.55, 0.28, 'g')
    lounge.box(side + 0.6, y + 0.68, 0, 0.16, 1.55, 0.82)
    for (const dy of [0.68, 2.1]) lounge.box(side, y + dy, 0, 0.76, 0.13, 0.6)

    lounge.box(side - 0.95, y + 1.01, 0, 0.33, 0.66, 0.39)
  }

  bedsideSupplies(piece, d, hotel)

  // Keep a clear path from the central door to the chair. The wet room
  // occupies the corner beyond the foot of the bed, with a side opening.
  const bath = piece('guest-bathroom')

  bath.box(x + 0.15, 0.2, 0, 1.41, 0.09, 1.48)
  bath.box(x + 1.47, 0.25, 0, 0.09, 1.04, 1.48)
  bath.box(x + 0.23, 0.37, 0, 0.45, 0.64, 0.41)
  bath.box(x + 0.23, 1.57, 0, 0.54, 0.59, 0.81)
  bath.box(x + 0.28, 1.63, 0.81, 0.44, 0.47, 0.09, 'g')
  bath.cylZ(x + 0.32, 1.83, 0.9, 0.03, 0.2, 8)
  if (!hotel) {
    const kitchen = piece('kitchenette')

    kitchen.box(-x - 0.84, 0.39, 0, 0.64, 1.71, 0.86)
    kitchen.box(-x - 0.77, 0.5, 0.86, 0.5, 0.55, 0.035, 'g')
    for (const v of [1.37, 1.84])
      kitchen.cylZ(-x - 0.52, v, 0.86, 0.18, 0.035, 12, 'k')
  }
  if (kind.endsWith('-study')) {
    const laptop = piece('laptop')

    laptop.box(-0.14, 0.19, 0.8, 0.54, 0.34, 0.026, 'k')
    laptop.box(-0.14, 0.17, 0.826, 0.54, 0.03, 0.34, 'g')
    tasks.push({ deskTask: 'typingNotes' })
  } else if (kind.endsWith('-writing')) {
    piece('writing-pad').box(-0.14, 0.21, 0.8, 0.43, 0.31, 0.024)
    tasks.push({ deskTask: 'takingNotes' })
  } else {
    const spine = openBook(piece('desk-book'), 0, 0.48, 0.8)

    tasks.push({ deskTask: 'turningPages', spine })
  }

  desk(piece('study-desks'), 0, 0.32)
  seats.push([0, 1.12, -Math.PI / 2, 0, 0.47])
}
