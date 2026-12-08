import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'
import inhabitants from '@/assets/prince/inhabitants.json'
import { paintEtching } from './etching'

// The feet overlap in profile. The far boot is slightly higher on the slope.
// Coordinates follow the unwarped seated figure so cuffs, heels and soles meet.
const farBoot =
  'M808 413 Q822 410 834 400 L842 428 Q846 439 861 447 ' +
  'Q869 454 886 457 Q897 458 895 468 Q889 478 867 479 ' +
  'Q846 477 829 469 L815 467 Q811 459 812 449 Z'

const nearBoot =
  'M785 448 Q798 448 809 440 L816 458 Q824 469 840 474 ' +
  'Q858 477 863 485 Q864 493 849 497 Q830 502 811 495 ' +
  'L788 493 Q784 484 787 474 Z'

export function paintInhabitants(
  ctx: InkContext,
  width: number,
  night: boolean,
  scarfOnly = false,
) {
  // Follow the space between the tree and the two tails up to the collar.
  const scarf = new Path2D(
    'M143 121 L147 103 L153 98 L161 96 L160 88 L193 85 L211 92 L228 79 L251 79 L251 101 L239 113 L215 118 L201 132 L182 140 L161 141 L166 124Z',
  )

  if (!scarfOnly)
    scarf.rect(-2, -2, inhabitants.width + 4, inhabitants.height + 4)

  paintEtching(
    ctx,
    inhabitants,
    width,
    night ? '#34303b' : '#fff9eb',
    night ? '#ffe1a6' : '#755a36',
    night ? '#ffc5a9' : '#b5465d',
    scarf,
  )
  if (scarfOnly) return

  ctx.save()
  ctx.scale(width / 1090, width / 1090)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.strokeStyle = night ? '#f8d898' : '#755434'
  ctx.lineWidth = 3.1

  for (const [contour, leather] of [
    [farBoot, night ? '#65504b' : '#bca17c'],
    [nearBoot, night ? '#885e43' : '#926e50'],
  ]) {
    const boot = new Path2D(contour)

    ctx.fillStyle = leather
    ctx.fill(boot)
    ctx.stroke(boot)
  }

  ctx.lineWidth = 2.8
  ctx.strokeStyle = night ? '#f5cf95' : '#d8bf8b'
  ctx.stroke(
    new Path2D(
      'M790 485 Q833 502 857 488 M846 472 Q873 480 891 465 M790 455 L807 448 M816 417 L834 410',
    ),
  )
  ctx.strokeStyle = night ? '#6c4d38' : '#6b4c2e'
  ctx.lineWidth = 3
  ctx.stroke(
    new Path2D(
      'M661 104 Q664 98 667 98 M669 110 Q675 113 675 117 M690 134 L695 132 M638 138 Q644 133 647 139',
    ),
  )
  ctx.fillStyle = '#543e32'
  ctx.beginPath()
  ctx.ellipse(672, 113, 2.6, 4.3, -0.37, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = night ? '#e8ba80' : '#a66d4c'
  ctx.lineWidth = 2
  ctx.stroke(
    new Path2D(
      'M946 385 Q950 373 964 378 Q973 381 965 386 Q953 393 946 385 M940 384 Q940 396 955 399 Q972 397 979 387',
    ),
  )
  ctx.strokeStyle = night ? '#ffebae' : '#fff3b8'
  ctx.lineWidth = 4.7
  ctx.stroke(
    new Path2D(
      'M1010 350 Q1022 360 1024 382 L1021 411 M976 322 Q995 324 1004 337',
    ),
  )
  ctx.restore()
}
