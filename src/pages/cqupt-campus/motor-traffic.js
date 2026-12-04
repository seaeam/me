// Two sides of the same mapped road form a circuit. At a turnaround the
// tangent stays continuous, so vehicles do not jump into the opposing lane.
export function roadCircuit(path) {
  const radius = 1.35
  const turn = Math.PI * radius
  // Leave the junction mouth clear while a vehicle turns through 180°.
  const inset = Math.min(7, path.length * 0.12)
  const straight = path.length - 2 * inset
  const leg = straight + turn
  const length = 2 * leg

  return {
    closed: true,
    length,
    at(distance) {
      const along = ((distance % length) + length) % length
      const back = along >= leg
      const s = along % leg
      const run = Math.min(s, straight)
      const p = path.at(inset + (back ? straight - run : run))
      const h = p.h + (back ? Math.PI : 0)
      const bend = Math.max(0, s - straight) / radius

      return {
        x: p.x - radius * Math.sin(h - bend),
        y: p.y + radius * Math.cos(h - bend),
        h: h - bend,
      }
    },
  }
}

export function roadCars(roads, add) {
  roads.forEach(({ path }, index) => {
    if (path.length < 50) return

    const circuit = roadCircuit(path)
    const count = Math.max(1, Math.round(path.length / 57))
    const speed = 4 + (index % 3) * 0.5

    for (let i = 0; i < count; i++) {
      const phase = (circuit.length * (i + 0.37 + index * 0.23)) / count

      add('car', circuit, (t) => {
        const distance = (speed * t + phase) % circuit.length

        return { ...circuit.at(distance), distance, speed, activity: 'driving' }
      })
    }
  })
}
