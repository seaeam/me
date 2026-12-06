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
  hotel: boolean,
  seats: RoomSeat[],
  tasks: RoomStation[],
  berths: Berth[],
) {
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

  const spine = openBook(piece('desk-book'), 0, 0.48, 0.8)

  tasks.push({ deskTask: 'turningPages', spine })
  desk(piece('study-desks'), 0, 0.32)
  seats.push([0, 1.12, -Math.PI / 2, 0, 0.47])
}
