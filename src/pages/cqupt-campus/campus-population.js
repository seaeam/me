// CQUPT's 2027 graduate admissions guide reports 32,000 enrolled students.
// Use one outdoor traveller per 50 enrolled as a rendering budget. Neither
// this sample nor a snapshot of the street is a count of daily unique users.
const enrolledStudents = 32000

export const outdoorStudentSample = Math.round(enrolledStudents / 50)

// Spread classroom cohorts across the floor. Keep separate aisle schedules:
// students in different rooms can leave through their own doors together.
export function seatingGroups(room, floor) {
  const { classrooms, seats } = room

  if (!classrooms.length) return [{ seats }]

  const count = Math.min(4, classrooms.length)
  const start = room.teachingRoom ? 0 : floor % classrooms.length

  return Array.from({ length: count }, (_, i) => {
    const index =
      (start + Math.floor((i * classrooms.length) / count)) % classrooms.length

    return classrooms[index]
  })
}

// Each occupied seat is a distinct physical seat on the illustrated floor.
export function floorSample(kind, seats, classroom) {
  const share = kind === 'dorm' ? 0.85 : 0.72

  const limit = classroom
    ? 12
    : kind === 'lunch' || kind === 'reading'
      ? 64
      : 48

  return Math.min(limit, Math.ceil(share * seats))
}

export function indoorAttendance(kind, rank, dayType, hour) {
  if (rank == null || kind === 'class') return true

  const holiday = dayType === 'holiday'
  const workday = dayType === 'workday'

  if (kind === 'dorm') {
    const staying = workday ? 0.44 : 0.72
    const wave = (rank - staying) / (1 - staying)

    return rank < staying || hour < 7 + wave * 2 || hour >= 16 + wave * 5
  }

  if (kind === 'lunch') {
    const share = holiday ? 0.55 : workday ? 1 : 0.84
    const wave = rank / share

    if (wave >= 1) return false
    if (wave < 0.32) return true

    // Friends arrive in waves around each meal and leave before the next.
    return (
      (hour >= 7 + wave && hour < 8.5 + wave) ||
      (hour >= 10.8 + wave && hour < 12.5 + wave) ||
      (hour >= 16.6 + wave && hour < 18.5 + wave)
    )
  }
  if (kind === 'reading') return rank < (holiday ? 0.56 : workday ? 0.86 : 1)
  if (kind === 'lab' || kind === 'office')
    return rank < (holiday ? 0.16 : workday ? 1 : 0.36)

  return true
}
