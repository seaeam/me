import { horizon, city, country, cliffs } from './horizons'
import { cosmos, galaxy } from './firmament'
import { keepsakes } from './keepsakes'
import { afterglow } from './constellation'
import { mountains } from './earth'
import { slopes } from './home'
import { roseWalk, orchard } from './landscape'
import { cacheByTheme, tooth } from './studio'
import { drawingBoard } from './childhood'
import { flight, approach, propeller } from './encounter'
import { shots } from './score'
import { dunes } from './dunes'
import { birds } from '../prince-sunrise/sky'
import { silkPoint } from '../prince-sunrise/silk'
import { randomSource } from '@/components/terrain-landscape/scene'
import { tracking } from './direction'
import { join, type Layer } from './join'
import { journey, ease, framing } from './timing'

export function cinema(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!
  // 整张画稿只叠印一次，避免减淡每一笔时手臂和五官透过衣服。
  const sheet = document.createElement('canvas')
  const ink = sheet.getContext('2d')!
  const random = randomSource(712)

  const grains = Array.from({ length: 3600 }, () => {
    const u = random()
    const point = silkPoint(1.5 + u * 2.5, random() * 2 - 1, 0.11)

    return {
      u,
      dy: point.y,
      alpha: point.sheen,
      r: 0.55 + random() ** 3 * 1.69,
    }
  })

  const desert = cacheByTheme(dunes)

  let width = 0,
    height = 0

  function resize() {
    const ratio = Math.min(2, devicePixelRatio)

    width = canvas.parentElement!.clientWidth
    height = canvas.parentElement!.clientHeight
    canvas.width = width * ratio
    canvas.height = height * ratio
    sheet.width = canvas.width
    sheet.height = canvas.height
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
  }

  let blade = 0,
    lastTime = 0

  function paint(t: number, time: number, night: boolean) {
    if (t > 15.68 && t < 16.4)
      blade =
        (blade +
          propeller(
            (t - 16) / 2,
            Math.min(0.06, Math.max(0, time - lastTime)),
          )) %
        (2 * Math.PI)

    lastTime = time

    const {
      orbit,
      flock,
      sand,
      chapter,
      progress: p,
      filmVisible,
      paper,
    } = journey(t)

    if (!filmVisible) return

    c.clearRect(0, 0, width, height)

    const frame = framing(width, height, orbit, t)

    horizon(c, t, time, width, height, frame.scale, frame.y, night, false)
    if (sand > 0 && orbit < 1) {
      const span = Math.max(height * 1.18, width)

      c.drawImage(
        desert(night),
        (width - span) * 0.5,
        height * (1.02 - 0.53 * sand * (1 - orbit)),
        span,
        height * 0.53,
      )
    }

    const garden = ease(t, 51.56, 52) * (1 - ease(t, 55.73, 56))
    const alpine = ease(t, 50.36, 50.69) * (1 - ease(t, 51.55, 52))

    const orbital =
      ease(t, 25.6, 26.5) * (1 - ease(t, 31.71, 32)) +
      ease(t, 49.62, 50) * (1 - ease(t, 50.4, 50.7))

    if (garden || alpine || orbital) {
      const wash = c.createLinearGradient(0, 0, width * 0.13, height * 0.91)

      wash.addColorStop(
        0,
        night
          ? '#252b5d85'
          : `rgba(${139 - 6 * orbital},${191 - 36 * orbital},216,.62)`,
      )
      wash.addColorStop(0.42, night ? '#35487755' : '#ffefb923')
      wash.addColorStop(
        0.68,
        night ? '#ed975837' : `rgba(253,${197 + 33 * garden},165,.42)`,
      )
      wash.addColorStop(1, night ? '#1f315522' : '#f3dec550')
      c.save()
      c.globalAlpha = Math.min(1, garden + alpine + orbital)
      c.fillStyle = wash
      c.fillRect(0, 0, width, height)

      const r = Math.min(width, height) * 0.39

      const x = width * (0.79 - 0.42 * garden),
        y = height * (0.34 - 0.08 * alpine)

      const light = c.createRadialGradient(x, y, 0, x, y, r)

      light.addColorStop(0, night ? '#fff0b8de' : '#ffffe8')
      light.addColorStop(0.12, night ? '#ffd07766' : '#ffe7a698')
      light.addColorStop(1, '#ffd68d00')
      c.fillStyle = light
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
      c.restore()
    }

    cosmos(c, width, height, t, time, night)
    horizon(c, t, time, width, height, frame.scale, frame.y, night, true)
    if (chapter === 5) {
      const phase = ease(p, 0.12, 0.77)
      const rays = c.createLinearGradient(0, 0, 0, height * 0.68)

      rays.addColorStop(0, night ? '#16204400' : '#eacafa00')
      rays.addColorStop(1, night ? '#da766477' : '#efac7984')
      c.save()
      c.globalAlpha = Math.sin(p * Math.PI) * (0.3 + phase * 0.7)
      c.fillStyle = rays
      c.fillRect(0, 0, width, height)
      c.restore()
    }

    if (t >= 12 && t < 16) {
      const { y, scale } = framing(width, height, 0)

      drawingBoard({ c, p: (t - 14) / 2, time, night }, width, height, paper)
      if (t > 15.68) {
        c.save()
        c.translate(width * 0.5 - approach((t - 14) / 2, width), y)
        c.scale(scale, scale)
        flight({ c, blade, p: (t - 16) / 2, time, night })
        c.restore()
      }
    }
    if (t >= 16 && t < 68) {
      const { scale, y: baseline } = framing(width, height, orbit, t)
      const { next } = tracking(chapter, p)
      const shot = { c, p, time, night, span: width / scale + 264 }

      c.save()
      c.lineCap = c.lineJoin = 'round'
      c.translate(width / 2, baseline)
      c.scale(scale, scale)

      const layer: Layer = (alpha, draw, dx = 0, dy = 0) => {
        if (alpha <= 0) return

        const partial = alpha < 1
        const pen = partial ? ink : c

        pen.save()
        if (partial) {
          ink.clearRect(0, 0, sheet.width, sheet.height)
          ink.setTransform(c.getTransform())
          ink.lineCap = ink.lineJoin = 'round'
        }

        pen.translate(dx, dy)
        draw({ ...shot, c: pen })
        pen.restore()
        if (partial) {
          c.save()
          c.resetTransform()
          c.globalAlpha = alpha
          c.drawImage(sheet, 0, 0)
          c.restore()
        }
      }

      if (chapter === 1)
        shots[1]({
          ...shot,
          blade,
          composite: layer,
          visibleBottom: (height - baseline) / scale,
        })
      else if (next === 0) shots[chapter]({ ...shot, composite: layer })
      else join(chapter, next, layer)

      c.restore()
    }
    if (t >= 67) afterglow(c, (t - 66) / 2, time, width, height)
    if (t < 6.4 || t > 67.72) keepsakes(c, t, time, width, height, night)
    if (!flock) return

    c.save()

    const s = ease(t, 12.45, 14.38)
    const x = width * (0.08 + 0.88 * s)
    const y = height * (0.67 - 0.3 * s - 0.11 * Math.sin(s * Math.PI))

    c.fillStyle = night ? '#ffdb82' : '#bb8130'
    for (const f of grains) {
      if (f.u > s) continue

      const v = f.u
      const px = width * (0.08 + 0.88 * v)

      const py =
        height * (0.67 - 0.3 * v - 0.11 * Math.sin(v * Math.PI) + 0.046 * f.dy)

      c.globalAlpha =
        flock * (0.16 + 0.57 * f.alpha) * (1 - ease(s - v, 0, 0.7))
      c.fillRect(px, py, f.r, f.r)
    }

    c.globalAlpha = flock
    c.translate(x, y)

    const size = Math.min(2.3, width / 365) * (1.62 - s)

    c.scale(size, size)
    birds(c, -31, 0, time * 2.7, night)
    c.restore()
  }

  function* prepare(night: boolean) {
    yield tooth(c)
    yield desert(night)
    yield galaxy(night)
    yield roseWalk(night)
    yield orchard(night)
    yield slopes(night)
    yield mountains(night)
    yield city(night)
    yield country(night)
    yield cliffs(night)
  }

  return { paint, resize, prepare }
}
