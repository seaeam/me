import { shopCustomer, shopFittings } from '../../data/campus-shops'
import { marketEntrance } from '../interiors/supermarket-floor'
import { bayByLobby, serviceBay, serviceUser } from './common-facilities'
import type {
  AddParts,
  Fits,
  FurnitureParts,
  IndoorActor,
  RoomEntrance,
} from './interior-layout-types'
import type { roomFrame } from './room-frame'
import type { PlanPoint, RoomRectangle } from './room-types'
import { byVisitTable } from './visit-room'

interface ServiceFloor {
  kind: string
  facility?: string
  services: string[]
  supermarket: boolean
  doorway?: RoomEntrance | null
  visit?: RoomEntrance
  frame: ReturnType<typeof roomFrame>
  reserved: RoomRectangle[]
  players: IndoorActor[]
  fits: Fits
  addParts: AddParts
}

export function placeFloorServices({
  kind,
  facility,
  services,
  supermarket,
  doorway,
  visit,
  frame,
  reserved,
  players,
  fits,
  addParts,
}: ServiceFloor) {
  const { bnd, toLocal, toWorld, walkable, h } = frame
  const placed = []
  const serviceUsers: IndoorActor[] = []

  let kioskBay: PlanPoint[] | undefined, shopCorners: PlanPoint[] | undefined

  for (const type of facility === 'shop' ? ['shop', ...services] : services) {
    const shop = type === 'shop'

    const shopWidth = kind === 'shop' ? 8.4 : 4.8

    const bay: {
      w: number
      d: number
      parts: FurnitureParts
    } = shop
      ? {
          w: shopWidth,
          d: shopWidth,
          parts: [
            [
              'convenience-store',
              supermarket
                ? marketEntrance(shopWidth)
                : shopFittings(shopWidth, shopWidth),
            ],
          ],
        }
      : serviceBay(type)

    const { w, d } = bay

    let spot:
      (RoomRectangle & { angle?: number; aisle?: RoomRectangle[] }) | undefined

    const nearDoor = type === 'student-kiosk' || shop

    const lobby = supermarket && shop ? doorway : visit

    if (nearDoor && lobby) {
      const foyer = toLocal(lobby.local(0, 1.4))

      const turns = [-3.4, 3.4].map((side) => toLocal(lobby.local(side, 1.4)))

      spot = bayByLobby(
        foyer,
        w,
        fits,
        (x, y) => {
          const p = toWorld(x, y)

          return (
            walkable(p) &&
            !byVisitTable(lobby, ...p) &&
            !reserved.some(
              (r) => Math.abs(x - r.x) < r.w / 2 && Math.abs(y - r.y) < r.d / 2,
            )
          )
        },
        turns,
        shop ? w / 2 + 0.75 : w / 4,
      )
      if (!spot) continue

      reserved.push(...(spot.aisle ?? []))
    }

    // Start at opposite ends of the outer wall. The existing door, stair and
    // courtyard tests apply to the entire bay, including its approach.
    for (
      let y = bnd.minY + 0.3 + d / 2;
      !spot && y < bnd.maxY - d / 2;
      y += 0.8
    ) {
      for (
        let offset = 0.3 + w / 2;
        offset < bnd.maxX - bnd.minX - w / 2;
        offset += 0.8
      ) {
        const x = type === 'laundry' ? bnd.maxX - offset : bnd.minX + offset

        if (!fits(x, y, w, d)) continue

        spot = { x, y, w, d }
        break
      }
    }

    if (!spot) continue

    if (nearDoor) {
      const cosine = Math.cos(spot.angle ?? 0),
        sine = Math.sin(spot.angle ?? 0)

      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([u, v]) =>
        toWorld(
          spot.x + (u * cosine * w - v * sine * d) / 2,
          spot.y + (u * sine * w + v * cosine * d) / 2,
        ),
      )

      if (shop) shopCorners = corners
      else kioskBay = corners
    }

    const bearing = h + (spot.angle ?? 0)

    const user = serviceUser(type, toWorld(spot.x, spot.y), bearing)

    if (user) serviceUsers.push(user)

    if (shop) players.push(shopCustomer(toWorld(spot.x, spot.y), bearing, w, d))

    addParts(bay.parts, spot.x, spot.y, bearing)
    reserved.push(spot)
    if (!shop) placed.push(type)
  }

  return { placed, serviceUsers, kioskBay, shopCorners }
}
