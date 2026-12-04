export function venueKind(place) {
  if (place.name === '数字图书馆') return 'reading'
  if (/餐厅|食堂|美食城/.test(place.name)) return 'lunch'
  if (/教学楼|长波楼/.test(place.name)) return 'class'

  return place.kind === 'building' ? 'foyer' : null
}

export function venueOpen(hour) {
  return hour >= 7 && hour < 22
}

// A fictional teaching day follows the same clock as the map and its time control.
export function classInSession(hour) {
  return (
    ((hour >= 8 && hour < 12) || (hour >= 14 && hour < 18)) && hour % 1 < 0.75
  )
}

// Each public venue runs a fictional programme shared by its visitors.
export function venueActivity(place, seconds, hour) {
  const kind = venueKind(place)
  const period = kind === 'lunch' ? 24 : 32
  const phase = (seconds % period) / period
  const open = venueOpen(hour)

  const action = !open
    ? 'closed'
    : kind === 'class'
      ? classInSession(hour)
        ? 'class'
        : 'break'
      : phase < 0.18
        ? 'enter'
        : phase > 0.8
          ? 'leave'
          : kind

  return { open, action, phase, completed: Math.floor(seconds / period) }
}
