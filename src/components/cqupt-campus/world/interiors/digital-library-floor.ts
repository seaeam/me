import type { FloorZones } from '../buildings/interior-layout-types'
import { liftBank, washrooms } from './administration-furnishings'
import {
  benchBooks,
  cameraCradle,
  collectionIslands,
  proofingMonitors,
  referenceRanges,
  reshelvingCart,
  returnSorter,
  screeningRoom,
  soundBooths,
  windowCarrels,
} from './cultural-furnishings'

export function digitalLibraryFloor(
  level: number,
  { zone, entrance }: FloorZones,
) {
  // A shared core faces the library landing. There is room in the triangular
  // wings for staffed services and multi-seat rooms on either side of it.
  zone([0.6, 0.82], 8.25, 5.35, ({ furniture }) => furniture(liftBank))
  zone([0.73, 0.65], 11.6, 6.1, ({ furniture }) => furniture(washrooms))
  if (level === 1) {
    const primary = zone(
      [entrance[0] + 0.15, 0.83],
      20,
      10.8,
      ({ furniture, fitted, walk }) => {
        furniture(returnSorter, 0, -2.96)
        fitted('catalogue', -5.69, 0.94)
        fitted('library-device-lending', 5.69, 0.94)
        walk(
          [
            [-1.59, -1.62],
            [2.91, -1.62],
          ],
          ['scanningBook', 'checkingInBooks'],
        )
      },
      'loan-hall',
    )

    zone(
      [0.3, 0.75],
      19.3,
      11.1,
      ({ fitted }) => {
        fitted('reading', -4.91)
        fitted('periodicals', 4.91)
      },
      'periodical-gallery',
      -1,
    )
    zone(
      [0.52, 0.47],
      18.5,
      9.6,
      ({ fitted }) => {
        fitted('e-resources', -5.84)
        fitted('e-resources')
        fitted('e-resources', 5.84)
      },
      'search-lab',
    )
    zone([0.21, 0.94], 14.1, 5.7, ({ fitted }) => {
      fitted('stacks', -3.26)
      fitted('reading', 3.26)
    })
    zone([0.5, 0.3], 14.8, 8.45, ({ furniture }) =>
      furniture(collectionIslands),
    )
    zone([0.76, 0.95], 13.8, 6.9, ({ fitted }) => {
      fitted('carrels', -3.3)
      fitted('carrels', 3.3)
    })
    zone([0.28, 0.91], 12.3, 6.55, ({ furniture }) => furniture(benchBooks))

    return primary
  }
  if (level === 2) {
    const primary = zone(
      [0.54, 0.6],
      22,
      12,
      ({ fitted, furniture, walk }) => {
        furniture(cameraCradle, 0, -3.68)
        fitted('library-overhead-scanner', -5.14, 1.3)
        fitted('library-overhead-scanner', 5.14, 1.3)
        walk(
          [
            [-2.1, -2.3],
            [2.1, -2.3],
          ],
          ['scanningPages', 'checkingPrintout'],
        )
      },
      'digitisation-studio',
    )

    zone(
      [0.77, 0.84],
      18.8,
      10.9,
      ({ fitted }) => {
        fitted('e-resources', -5.75)
        fitted('e-resources')
        fitted('e-resources', 5.75)
      },
      'metadata-lab',
    )
    zone(
      [0.23, 0.85],
      17.6,
      9.6,
      ({ fitted }) => {
        fitted('stacks', -4.52)
        fitted('periodicals', 4.52)
      },
      'source-collection',
      -1,
    )
    zone([0.46, 0.3], 11.7, 6.3, ({ fitted }) => fitted('reading'))
    zone(
      [0.37, 0.63],
      12.8,
      7.2,
      ({ furniture }) => furniture(proofingMonitors),
      'proofing-bay',
    )
    zone([0.67, 0.97], 13.4, 8.25, ({ furniture }) => furniture(benchBooks))
    zone([0.19, 0.92], 12.8, 7.25, ({ furniture }) => furniture(windowCarrels))

    return primary
  }
  if (level === 3) {
    const primary = zone(
      [0.52, 0.53],
      22.4,
      12.2,
      ({ fitted, furniture, walk }) => {
        fitted('library-media-review', -6.28, -1.02)
        fitted('library-media-review', 6.28, -1.02)
        furniture(soundBooths, 0, 3.24)
        walk(
          [
            [-2.4, -2.17],
            [1.3, -2.17],
          ],
          ['cueingRecording', 'listeningAudio'],
        )
      },
      'media-theatre',
    )

    zone(
      [0.24, 0.81],
      18.7,
      8.8,
      ({ furniture }) => furniture(soundBooths),
      'listening-suite',
      -1,
    )
    zone(
      [0.78, 0.83],
      16.3,
      9.5,
      ({ fitted }) => {
        fitted('periodicals', -3.99)
        fitted('e-resources', 3.99)
      },
      'media-reference',
    )
    zone([0.45, 0.8], 10.4, 6.2, ({ fitted }) => fitted('reading'))
    zone(
      [0.48, 0.31],
      15.7,
      10.6,
      ({ furniture }) => furniture(screeningRoom),
      'screening-suite',
    )
    zone([0.25, 0.94], 12.8, 7.1, ({ furniture }) => furniture(windowCarrels))

    return primary
  }

  const primary = zone(
    [0.51, 0.54],
    21.7,
    11.6,
    ({ furniture, fitted }) => {
      furniture(benchBooks, 0, 0.3)
      fitted('library-quiet-monitors', -7.51, 0.25)
      fitted('library-quiet-monitors', 7.51, 0.25)
    },
    'quiet-reading-wing',
  )

  zone(
    [0.75, 0.83],
    18.5,
    9.7,
    ({ fitted }) => {
      fitted('carrels', -5.68)
      fitted('carrels')
      fitted('carrels', 5.68)
    },
    'individual-study',
  )
  zone(
    [0.24, 0.83],
    19.1,
    9.5,
    ({ fitted }) => {
      fitted('reading', -5.71)
      fitted('stacks')
      fitted('reading', 5.71)
    },
    'reference-room',
    -1,
  )
  zone([0.44, 0.8], 10.1, 6.2, ({ fitted }) => fitted('e-resources'))
  zone([0.42, 0.36], 13.5, 7.3, ({ furniture }) => furniture(windowCarrels))
  zone([0.72, 0.96], 13.5, 7.3, ({ furniture }) => furniture(windowCarrels))
  zone([0.24, 0.96], 13.5, 7.3, ({ furniture }) => furniture(windowCarrels))
  for (const anchor of [
    [0.16, 0.9],
    [0.84, 0.91],
    [0.48, 0.22],
    [0.44, 0.68],
  ] satisfies [number, number][])
    zone(anchor, 10.65, 5.92, ({ furniture }) => furniture(referenceRanges))

  zone([0.59, 0.88], 4.3, 3.66, ({ furniture, walk }) => {
    furniture(reshelvingCart, 0, -0.76)
    walk(
      [
        [-1.31, 0.3],
        [0.18, 0.3],
      ],
      ['checkingPrintout', 'shelvingReferences'],
    )
  })

  return primary
}
