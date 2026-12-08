// Centre lines for this title. Each pen lift has its own duration, including
// the dots and crossbars. Coordinates use a common baseline at y=60.
const letters = {
  L: {
    advance: 41,
    strokes: [
      [
        'M2 41 C4 49 16 40 25 28 C38 11 40 2 34 4 C23 7 21 26 17 41 C14 53 8 62 2 61 C-2 59 3 55 9 56 C19 56 25 66 35 58 Q38 56 41 52',
        355,
      ],
    ],
  },
  P: {
    advance: 42,
    strokes: [
      [
        'M4 32 C14 24 25 10 31 7 C33 5 34 6 32 9 C25 21 18 43 11 56 Q6 66 2 64',
        180,
      ],
      ['M10 19 C24 6 42 1 51 7 C64 17 47 34 31 39 C20 43 15 40 20 36', 190],
    ],
  },
  e: {
    advance: 22,
    strokes: [
      [
        'M0 52 C8 51 19 45 16 41 C12 36 1 47 2 54 C3 63 11 63 18 56 L22 52',
        115,
      ],
    ],
  },
  t: {
    advance: 20,
    strokes: [
      ['M0 52 C7 44 15 31 21 22 C17 32 7 50 6 55 C4 64 12 61 20 52', 115],
      ['M2 39 Q13 38 24 36', 58],
    ],
  },
  i: {
    advance: 17,
    strokes: [
      ['M0 52 Q7 45 11 40 C9 46 2 54 4 58 C6 63 12 57 17 52', 82],
      ['M15 32 L16.1 30.7', 36],
    ],
  },
  r: {
    advance: 22,
    strokes: [
      [
        'M0 52 C7 45 13 39 13 36 C12 32 6 40 10 42 Q13 44 18 40 C18 43 9 53 11 58 C13 62 19 55 22 52',
        126,
      ],
    ],
  },
  n: {
    advance: 29,
    strokes: [
      [
        'M0 52 Q7 44 11 40 L3 59 C9 49 23 36 24 41 C25 44 16 53 18 58 C20 62 26 55 29 52',
        130,
      ],
    ],
  },
  c: {
    advance: 20,
    strokes: [
      [
        'M0 52 C6 45 14 36 16 41 Q17 44 14 45 C13 40 7 42 4 48 C-2 59 6 64 14 57 L20 52',
        117,
      ],
    ],
  },
} as const

let cursor = 4
let time = 180

export const words = (['Le', 'Petit', 'Prince'] as const).map((word) => {
  const strokes = []

  for (const char of word) {
    const letter = letters[char as keyof typeof letters]

    for (const [path, duration] of letter.strokes) {
      strokes.push({ path, x: cursor, delay: time, duration })
      time += duration
    }

    cursor += letter.advance
  }

  if (word === 'Prince')
    strokes.push({
      path: 'M0 52 C6 46 11 42 17 42',
      x: cursor,
      duration: 110,
      delay: time,
    })

  cursor += 19
  time += 85

  return { word, strokes }
})
