import { randomSource } from '@/components/terrain-landscape/scene'

export function dunes(night: boolean) {
  const image = document.createElement('canvas')

  image.width = 1920
  image.height = 810

  const c = image.getContext('2d')!
  const random = randomSource(494)

  const tones = night
    ? ['#625673', '#3e3955', '#262439', '#181729']
    : ['#ead3b6', '#eac49a', '#f4dfbe', '#fff9ef']

  tones.forEach((tone, i) => {
    const y = (x: number) =>
      105 +
      i * 88 +
      59 * Math.sin(x * 0.004 + i * 2.6) +
      27 * Math.sin(x * 0.0077 + i * 0.96)

    const path = new Path2D()

    for (let x = 0; x <= 1920; x += 4) path.lineTo(x, y(x))

    path.lineTo(1920, 810)
    path.lineTo(0, 810)

    const wash = c.createLinearGradient(0, 90 + i * 76, 0, 370 + i * 128)

    wash.addColorStop(0, night ? '#ba8e75' : '#fff0ce')
    wash.addColorStop(0.39, tone)
    wash.addColorStop(1, i === 3 ? (night ? '#0b0d19' : '#fff') : tone)
    c.fillStyle = wash
    c.fill(path)
    c.lineWidth = 2
    c.strokeStyle = night ? '#ffcd847d' : '#bc7c4569'
    c.stroke(path)
    for (let j = 0; j < 16500; j++) {
      const x = random() * 1920

      c.fillStyle = j % 4 ? (night ? '#f2ad5b44' : '#915d4045') : '#fff4be7d'
      c.fillRect(x, y(x) + random() ** 1.78 * 210, 0.6 + random() * 2.1, 1.22)
    }
  })

  return image
}
