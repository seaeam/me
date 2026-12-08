export function compass(heading: number) {
  const east = Math.cos(heading)
  const south = Math.sin(heading)

  if (east > 0.7) return 'eastbound'
  if (east < -0.7) return 'westbound'
  if (south > 0.7) return 'southbound'
  if (south < -0.7) return 'northbound'

  return 'turning'
}

export const kmh = (speed: number) => Math.round(speed * 3.6) + ' km/h'
