import { campusOrigin } from '../kernel/model'
import { simulationDate } from './teaching-day'

const rad = Math.PI / 180
const [longitude, latitude] = campusOrigin
const zone = 8
const j2000 = Date.UTC(2000, 0, 1, 12)
// Local noon on the Friday of the campus map snapshot.
const epoch = (simulationDate - j2000) / 86400000 + (12 - zone) / 24

// US Naval Observatory, Computing Approximate Solar Coordinates.
// https://aa.usno.navy.mil/faq/sun_approx
export function campusSun(day: number) {
  const days = epoch + day
  const anomaly = (357.529 + 0.98560028 * days) * rad
  const meanLongitude = (280.459 + 0.98564736 * days) * rad

  const ecliptic =
    meanLongitude +
    rad * (1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly))

  const obliquity = (23.439 - 0.00000036 * days) * rad

  const ascension = Math.atan2(
    Math.cos(obliquity) * Math.sin(ecliptic),
    Math.cos(ecliptic),
  )

  const delta = meanLongitude - ascension
  const equation = Math.atan2(Math.sin(delta), Math.cos(delta)) / (15 * rad)
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(ecliptic))
  const noon = 12 + zone - longitude / 15 - equation

  function hoursFromNoon(altitude: number) {
    const cosine =
      (Math.sin(altitude * rad) -
        Math.sin(latitude * rad) * Math.sin(declination)) /
      (Math.cos(latitude * rad) * Math.cos(declination))

    return Math.acos(cosine) / (15 * rad)
  }

  // Apparent sunrise/set includes refraction. Civil twilight ends at −6°.
  const halfDay = hoursFromNoon(-0.833)
  const twilight = hoursFromNoon(-6) - halfDay

  return {
    sunrise: noon - halfDay,
    darkness(hour: number) {
      const fromSunset = Math.abs(hour - noon) - halfDay

      return Math.min(1, Math.max(0, 0.5 + fromSunset / (2 * twilight)))
    },
  }
}
