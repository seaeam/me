import { dunes } from './dunes'
import { halo } from './firmament'
import { shots } from './score'
import { cacheByTheme, star } from './studio'

const desert = cacheByTheme(dunes)

export function paint(
  canvas: HTMLCanvasElement,
  chapter: number,
  p: number,
  time: number,
  night: boolean,
) {
  const c = canvas.getContext('2d')

  if (!c) return

  const width = chapter === 2 || chapter === 3 ? 840 : 740
  const height = (width * 540) / 740

  const scale =
    Math.min(960, Math.round(canvas.clientWidth * devicePixelRatio)) / width

  if (!scale) return

  if (canvas.width !== Math.round(width * scale)) {
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
  }

  c.save()
  c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2)
  c.clearRect(-width / 2 - 1, -height / 2 - 1, width + 2, height + 2)
  c.lineCap = c.lineJoin = 'round'
  halo(c, 0, 0, 364, night ? '#525983a8' : '#dce8fbcc')
  for (let i = 0; i < 31; i++) {
    const x = 328 * Math.sin(i * 7.31 + chapter)
    const y = 193 * Math.cos(i * 2.178)

    c.fillStyle = night ? '#ffd580cf' : '#c58a3fc9'
    star(
      c,
      x,
      y,
      (i % 5 === 0 ? 5 : 2) * (0.85 + 0.25 * Math.sin(time * 1.5 + i)),
    )
  }

  if ([2, 3, 17, 18, 24, 25, 26, 27].includes(chapter)) {
    c.drawImage(desert(night), -width / 2, 68, width, (width * 810) / 1920)
  }
  if (chapter === 27 && p >= 0.8) {
    halo(c, 0, -66, 110, '#ffc35966')
    c.fillStyle = night ? '#ffe093' : '#e79d2d'
    star(c, 0, -66, 16 + Math.sin(time) * 2)
  } else {
    shots[chapter - 1]({ c, p, time, night, visibleBottom: height / 2 })
  }

  c.restore()
}
