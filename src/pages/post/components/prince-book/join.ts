import { traveller } from './actors'
import {
  tracks,
  switchman,
  station,
  vendor,
  trainLines,
  shopper,
  desertNight,
  starrySky,
  nightPortage,
  well,
  lastRidge,
  fallAway,
  footprints,
} from './desert'
import {
  earth,
  serpent,
  wildflower,
  garden,
  depart,
  friendship,
  echo,
  summit,
} from './earth'
import {
  bell,
  ground,
  hillside,
  leaving,
  migration,
  departure,
  sunsets,
  thorns,
  watering,
  canopy,
  chair,
  evening,
  flower,
  observatory,
  rock,
  runway,
} from './home'
import { exposure, railEdge } from './direction'
import { island, watch } from './visitors'
import { shots } from './score'
import { place, shadow, type Take } from './studio'
import { ease } from './timing'

export type Layer = (
  opacity: number,
  draw: Take,
  dx?: number,
  dy?: number,
) => void

function background(take: Take): Take {
  return (s) => take({ ...s, scenery: true })
}

function platform(u: number): Take {
  return (shot) => {
    tracks(shot)
    if (u >= 1) return

    const { c } = shot
    const x = railEdge(u)
    const edge = c.createLinearGradient(x - 130, 0, x, 0)

    edge.addColorStop(0, 'transparent')
    edge.addColorStop(1, 'black')
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = edge
    c.fillRect(x - 130, -210, 1800, 410)
  }
}

// 交界只借用下一幕的起始姿势，翻过交界再开始动作。
function first(take: Take): Take {
  return (shot) => take({ ...shot, p: 0 })
}

function planet(layer: Layer, x: number, y: number, r: number, bloom: number) {
  layer(1, ({ c }) => place(c, x, y, () => rock(c, r)))
  if (bloom)
    layer(bloom, ({ c }) =>
      place(c, x, y - r * 0.96, () => flower(c, 0.96), r / 255),
    )
}

export function join(chapter: number, u: number, layer: Layer) {
  const v = 1 - u
  const { outgoing, incoming } = exposure(u)

  const apart =
    (draw: Take): Take =>
    (s) =>
      draw({ ...s, separateRose: true })

  const hill: Take = ({ c, night, span }) => ground(c, night, span)

  switch (chapter) {
    case 2: {
      // 让同一颗星经过天空。镜筒接过孩子的视线。
      layer(1 - ease(u, 0, 0.62), runway, -42 * u, 24 * u)
      layer(ease(u, 0.38, 1), first(observatory), -48 * v, 17 * v)
      planet(
        layer,
        -130 + 352 * u,
        -108 - 44 * u - 24 * u * v * 4,
        54 - 6 * u,
        1,
      )

      return
    }
    case 3: {
      layer(1 - ease(u, 0.04, 0.72), observatory, -99 * u, 30 * u)
      planet(layer, 222 * v, -152 + 218 * u, 48 + 91 * u, 1 - ease(u, 0, 0.45))
      layer(ease(u, 0.58, 1), first(canopy), 222 * v, -218 * v)

      return
    }
    case 4: {
      layer(ease(u, 0.21, 0.94), first(evening), 38 * v, 14 * v)
      planet(layer, -104 * u, 66 + 30 * u, 139 + 18 * u, 0)
      layer(1 - ease(u, 0.04, 0.57), canopy, -104 * u, 30 * u)
      layer(ease(u, 0.51, 1), first(chair), 104 * v, -30 * v)

      return
    }
    case 5: {
      const x = -193 + 89 * u
      const y = -21 * v + hillside(-104) * u

      layer(1 - ease(u, 0.04, 0.77), apart(sunsets), 89 * u, y + 21)
      layer(ease(u, 0.24, 0.82), hill, 0, y - hillside(x))
      layer(ease(u, 0.62, 1), first(apart(thorns)), 0, y - hillside(x))
      layer(1, ({ c }) => place(c, x, y, () => flower(c, 1), 0.37 + 0.85 * u))

      return
    }
    case 6: {
      layer(1, hill)
      layer(outgoing, apart(thorns))
      layer(incoming, first(apart(watering)))
      layer(1, ({ c }) =>
        place(
          c,
          -104 + 3 * u,
          hillside(-104) * v + 138 * u,
          () => flower(c, v),
          1.22 - 0.32 * u,
        ),
      )

      return
    }
    case 7: {
      const { roseX, roseY, roseSize } = departure(0)

      layer(1 - ease(u, 0.14, 0.73), hill, (roseX + 101) * u, (roseY - 138) * u)
      layer(
        1 - ease(u, 0.1, 0.52),
        apart(watering),
        (roseX + 101) * u,
        (roseY - 138) * u,
      )
      layer(
        ease(u, 0.31, 1),
        first(apart(leaving)),
        -(roseX + 101) * v,
        (138 - roseY) * v,
      )
      layer(1, ({ c }) =>
        place(
          c,
          -101 * v + roseX * u,
          138 * v + roseY * u,
          () => flower(c, 1),
          0.9 * v + roseSize * u,
        ),
      )
      layer(1 - ease(u, 0, 0.51), ({ c }) =>
        place(c, -99 - 65 * u, 138 - 235 * u, () => bell(c)),
      )

      return
    }
    case 8: {
      layer(1 - ease(u, 0, 0.45), background(leaving), -254 * u, 118 * u)

      const pan = 1 - ease(u, 0.24, 0.745)

      layer(
        ease(u, 0.24, 0.66),
        first((s) => shots[9]({ ...s, scenery: true })),
        560 * pan,
        248 * pan,
      )
      layer(1, (s) => migration(s, u))

      return
    }
    case 9:
    case 10:
    case 11:
    case 12:
    case 13: {
      const guest =
        (i: number): Take =>
        (s) =>
          shots[i]({ ...s, guestOnly: true })

      layer(1, island)
      layer(1, (s) => watch(s, 316 + chapter, 0.23 * 4 * u * v))
      layer(outgoing, guest(chapter), -89 * u)
      layer(incoming, first(guest(chapter + 1)), 89 * v)

      return
    }
    case 14: {
      layer(1 - ease(u, 0.08, 0.74), shots[14])

      const size = 0.17 + 0.83 * u

      layer(
        ease(u, 0, 0.21),
        first((s) =>
          place(s.c, 4.65 * v, 42 - 122 * v - 42 * size, () => earth(s), size),
        ),
      )

      return
    }
    case 15: {
      const retire = ease(u, 0, 0.87)
      const size = 1 - 0.987 * retire

      layer(ease(u, 0.29, 0.88), first(serpent), 34 * v, 10 * v)
      layer(1 - ease(u, 0.69, 0.9), (s) =>
        place(
          s.c,
          -104 * retire,
          42 - 205 * retire - 42 * size,
          () => earth(s),
          size,
        ),
      )

      return
    }
    case 16: {
      layer(outgoing, background(serpent), -63 * u)
      layer(incoming, first(background(wildflower)), 33 * v)
      layer(1, (s) => {
        const x = 92 + 33 * u

        shadow(s.c, x, 155, 94 * v)
        traveller(s, x, 153 - 3 * u, 1.05 - 0.14 * u, {
          left: true,
          bend: 0.55 - 0.02 * u,
          look: 0.54 - 0.11 * u,
          reach: 0.56 * u,
        })
      })

      return
    }
    case 17: {
      layer(ease(u, 0.12, 0.77), first(background(echo)), 58 * v, 49 * v)
      layer(1 - ease(u, 0.03, 0.49), wildflower, -82 * u)
      layer(ease(u, 0.64, 1), first(summit), 58 * v, 49 * v)

      return
    }
    case 18: {
      layer(1 - ease(u, 0.06, 0.86), background(echo), -34 * u, -83 * u)
      layer(1 - ease(u, 0.03, 0.44), summit, -34 * u, -83 * u)
      layer(ease(u, 0.39, 1), first(garden), 0, 24 * v)

      return
    }
    case 19: {
      const pan = ease(u, 0.14, 1)
      const rise = ease(u, 0.03, 0.8)

      layer(1 - ease(u, 0, 0.56), background(garden), 121 * pan)
      layer(
        ease(u, 0.36, 0.99),
        first(background(friendship)),
        -121 * (1 - pan),
      )
      layer(1, (s) => {
        const x = 77 + 121 * pan

        shadow(s.c, x, 156 - 3 * u, 119 - 39 * u)
        traveller(s, x, 152 - u, 1.03, {
          left: true,
          bend: 1 - rise,
          reach: 0.11 + 0.05 * rise,
          look: 0.86 - 0.38 * ease(u, 0, 0.56),
        })
      })

      return
    }
    case 20: {
      layer(ease(u, 0.16, 1), first(platform(u)), 0, 12 * v)
      layer(1 - ease(u, 0, 0.51), background(friendship), -35 * u)
      layer(ease(u, 0.5, 0.97), first(switchman), -28 * v)
      layer(1 - ease(u, 0.39, 0.78), depart, 35 * u)

      return
    }
    case 21: {
      layer(1, station)
      layer(1 - ease(u, 0, 0.89), trainLines, 0, -12 * u)
      layer(outgoing, switchman, -61 * u)
      layer(incoming, first(background(vendor)), 29 * v)
      layer(ease(u, 0.23, 0.77), first(shopper), 39 * v)

      return
    }
    case 22: {
      layer(ease(u, 0, 0.47), (s) => starrySky(s, 0.19))
      layer(1 - ease(u, 0, 0.42), station)
      layer(1 - ease(u, 0, 0.42), background(vendor), -37 * u)
      layer(1 - ease(u, 0.35, 0.66), shopper, 26 * u)
      layer(ease(u, 0.66, 0.99), first(nightPortage), -35 * v)

      return
    }
    case 23: {
      layer(1 - ease(u, 0.1, 0.6), desertNight)
      layer(1 - ease(u, 0.15, 0.7), nightPortage, 52 * u)
      layer(ease(u, 0.1, 0.8), first(background(well)), -48 * v)
      layer(ease(u, 0.7, 1), (s) => {
        shadow(s.c, 161, 162, 78)
        traveller(s, 161, 158, 1.04, { left: true, look: 0.64 })
      })

      return
    }
    case 24: {
      layer(1 - ease(u, 0.03, 0.57), background(well), -206 * u)
      layer(ease(u, 0.49, 0.95), lastRidge, 206 * v)
      layer(1, (s) => {
        const x = 161 - 206 * u

        shadow(s.c, x, 162 - 7 * u, 78 + 10 * u)
        traveller(s, x, 158 - 7 * u, 1.04 - 0.01 * u, {
          left: true,
          look: 0.64 - 0.88 * ease(u, 0, 0.65),
          reach: 0.59 * u,
        })
      })

      return
    }
    case 25: {
      layer(1, lastRidge)
      layer(1 - ease(u, 0.05, 0.86), fallAway)
      layer(ease(u, 0.46, 1), footprints)

      return
    }
  }
}
