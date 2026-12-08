import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'
import { randomSource } from '@/components/terrain-landscape/scene'
import { foxGarden } from './rose-garden'

// A cropped lip of rock, close enough to see the awns and the daisy petals.
export function meadow(
  ground: InkContext,
  plants: InkContext,
  fox: InkContext,
  ears: InkContext,
  span: number,
  h: number,
  dark: boolean,
) {
  const random = randomSource(927)
  const rise = span * 0.176

  const lip = (u: number) =>
    h +
    rise *
      (0.17 -
        u * 1.15 +
        0.08 * Math.sin(u * 9) +
        0.033 * Math.sin(u * 24) +
        0.016 * Math.cos(u * 47))

  const bank = new Path2D()

  for (let i = 0; i <= 100; i++) {
    const u = i / 100

    bank.lineTo(u * span, lip(u))
  }

  bank.lineTo(span, h + 1)
  bank.lineTo(0, h + 1)
  bank.closePath()
  ground.save()
  ground.fillStyle = dark ? '#25252b' : '#f3eedf'
  ground.fill(bank)
  ground.lineJoin = ground.lineCap = 'round'

  const contours = new Path2D()
  const specks = new Path2D()

  for (let i = 0; i < Math.ceil(span * 8); i++) {
    const u = random(),
      x = u * span,
      y = lip(u) + random() ** 1.35 * rise

    specks.moveTo(x, y)
    specks.lineTo(x + random() * 1.2, y - 0.3)
    if (i % 53 === 0) {
      const len = 0.05 + random() * 0.17
      const depth = y - lip(u)

      for (let j = 0; j <= 14; j++) {
        const t = u + (len * j) / 14
        const nextY = lip(t) + depth + Math.sin(t * 33 + i) * rise * 0.039

        if (!j) contours.moveTo(t * span, nextY)
        else contours.lineTo(t * span, nextY)
      }
    }
  }

  ground.strokeStyle = dark ? '#c4ae88' : '#a09169'
  ground.lineWidth = 0.7
  ground.globalAlpha = 0.43
  ground.stroke(contours)
  ground.stroke(specks)

  ground.restore()
  plants.save()
  plants.lineJoin = plants.lineCap = 'round'

  const grasses = new Path2D(),
    awns = new Path2D(),
    daisies = new Path2D()

  const petalCentres = new Path2D()

  for (let n = 0; n < Math.ceil(span * 0.1); n++) {
    const u = random(),
      base = u * span

    const y = lip(u) + rise * random() * 0.32
    const size = rise * (0.22 + 0.77 * random() ** 2) * (0.38 + u * 0.72)

    for (let i = 0; i < 10; i++) {
      const x = base + (random() - 0.5) * size * 0.43
      const ht = size * (0.37 + random() * 1.0)
      const dx = (random() - 0.73) * ht * 1.14

      grasses.moveTo(x, y)
      grasses.quadraticCurveTo(x + dx * 0.19, y - ht * 0.82, x + dx, y - ht)
      if (i === 0 || (i === 4 && n % 2)) {
        const tx = x + dx,
          ty = y - ht

        for (let k = 0; k < 9; k++) {
          const sy = ty - ht * 0.02 * k,
            sx = tx - ht * 0.014 * k

          awns.moveTo(sx - ht * 0.064, sy - ht * 0.098)
          awns.quadraticCurveTo(sx - ht * 0.05, sy - ht * 0.016, sx, sy)
          awns.lineTo(sx + ht * 0.036, sy - ht * 0.112)
        }
      }
    }

    if (n % 3) continue

    for (let i = 0; i < 3; i++) {
      const dx = (random() - 0.8) * size,
        top = y - size * (0.7 + random() * 0.72)

      grasses.moveTo(base, y)
      grasses.quadraticCurveTo(
        base + dx * 0.85,
        y - 0.28 * size,
        base + dx,
        top,
      )

      const px = base + dx,
        petal = 1.5 + size * 0.036

      for (let j = 0; j < 7; j++) {
        const angle = (j * Math.PI * 2) / 7 + u

        const x = px + Math.cos(angle) * petal,
          py = top + Math.sin(angle) * petal * 0.52

        daisies.moveTo(x + petal * 0.68, py)
        daisies.ellipse(
          x,
          py,
          petal * 0.68,
          petal * 0.29,
          angle * 0.46,
          0,
          Math.PI * 2,
        )
      }

      petalCentres.moveTo(px + petal * 0.44, top)
      petalCentres.arc(px, top, petal * 0.44, 0, Math.PI * 2)
    }
  }

  plants.globalAlpha = 0.83
  plants.strokeStyle = dark ? '#c2b085' : '#93855c'
  plants.lineWidth = 0.78
  plants.stroke(grasses)
  plants.strokeStyle = dark ? '#f2cd88' : '#ae8a48'
  plants.lineWidth = 0.83
  plants.stroke(awns)
  plants.fillStyle = dark ? '#f9eacb' : '#fffbec'
  plants.fill(daisies)
  plants.lineWidth = 0.46
  plants.stroke(daisies)
  plants.fillStyle = '#c29948'
  plants.fill(petalCentres)
  plants.restore()
  foxGarden(plants, fox, ears, span, lip, dark)
}
