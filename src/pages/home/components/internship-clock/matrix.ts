// 五列七行，行内从高位到低位对应从左到右的五颗点。
const glyphs: Record<string, number[]> = {
  D: [30, 17, 17, 17, 17, 17, 30],
  A: [14, 17, 17, 31, 17, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  0: [14, 17, 17, 17, 17, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 16, 30, 1, 1, 30],
  6: [6, 8, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12],
  h: [16, 16, 22, 25, 17, 17, 17],
  m: [0, 0, 26, 21, 21, 21, 21],
  s: [0, 0, 15, 16, 14, 1, 30],
}

export const waveSize = 60

interface Dot {
  key: string
  x: number
  y: number
  muted?: boolean
  position?: number
  phase?: string
}

export function clockDots(face: string) {
  const dots: Dot[] = []
  let left = 2
  let slot = 0

  for (const character of face) {
    if (character === ' ') {
      left += 5
      continue
    }

    const rows = glyphs[character]
    const muted = /[a-z]/i.test(character)
    let index = 0

    // 按列取点，切换时各点在水平方向上保持先后顺序。
    for (let x = 0; x < 5; x++) {
      rows.forEach((row, y) => {
        if (row & (16 >> x)) {
          dots.push({
            key: `${slot}-${index++}`,
            x: left + 2 * x,
            y: 9 + 2 * y,
            muted,
          })
        }
      })
    }

    left += 12
    slot++
  }

  if (face.startsWith('DAY')) {
    // 展开时每十二颗点聚成一个字符，读秒时各字符只移动自己的点。
    for (let i = 0; i < waveSize; i++) {
      const position = i + 1

      dots.push({
        key: `${slot + Math.floor(i / 12)}-${i % 12}`,
        x: left + 6 + i * 0.98,
        y: 15 + Math.sin(i * 13) * 1.4,
        position,
        phase: -(position * 0.09 + (position % 3) * 0.41) + 's',
      })
    }

    left += 66
  }

  return { dots, width: left }
}
