import { clamp } from './paint.js'

const active = x => x === true || x > 0
const number = (...values) => values.find(Number.isFinite) ?? 0

export function gearText(gear, index) {
  if (gear === 'P' || gear === 'N' || gear === 'R') return gear
  const value = Number(index ?? gear)
  if (value < 0 || /^R/.test(gear)) return 'R'
  if (value > 0) return String(Math.round(value))
  if (typeof gear === 'string' && /^[DSML]/.test(gear)) {
    return gear.match(/\d+/)?.[0] || 'D'
  }
  return 'N'
}

export function vehicleData(streams, unit) {
  const e = streams.electrics || {}
  const engine = streams.engineInfo || []
  const extra = streams.gt4Vehicle || {}
  const mph = unit === 'mph'
  const speed = Math.abs(number(e.wheelspeed, e.airspeed, engine[10]))
  const rpm = Math.max(0, number(e.rpmTacho, e.rpm, engine[4]))
  const redline = [engine[1], e.maxrpm].find(rpm => Number.isFinite(rpm) && rpm > 0) || 8000
  const sensors = streams.sensors || {}
  const gravity = Math.abs(number(sensors.gravity)) || 9.80665
  const lateralG = number(sensors.gx2, e.accXSmooth, sensors.gx) / gravity
  const fuel = Number.isFinite(e.fuel) ? clamp(e.fuel) :
    e.fuelCapacity > 0 && Number.isFinite(e.fuelVolume) ? clamp(e.fuelVolume / e.fuelCapacity) : null

  return {
    gear: gearText(e.gear ?? engine[5], e.gearIndex ?? engine[16]),
    speed: Math.round(speed * (mph ? 2.23693629 : 3.6)),
    unit: mph ? 'mph' : 'km/h',
    rpm, redline,
    odometer: Math.floor(Math.abs(number(e.odometer, e.trip)) / (mph ? 1609.344 : 1000)) % 1000000,
    shift: rpm >= redline * .95,
    suggested: extra.suggested,
    boost: e.boostMax > 0 ? number(e.boost) / (e.boost < 0 ? 14.7 : e.boostMax) : null,
    throttle: clamp(number(e.throttle, e.throttle_input)),
    brake: clamp(number(e.brake, e.brake_input)),
    lateralG: clamp(lateralG, -2, 2),
    fuel, lowFuel: active(e.lowfuel) || (fuel != null && fuel < .1),
    nitrous: Number.isFinite(extra.nitrous) ? clamp(extra.nitrous) : null,
    fault: active(e.checkengine) || e.watertemp >= 120 || active(e.hazard_enabled) || active(e.lowpressure),
    assist: active(e.tcs) || active(e.esc) || active(e.tcsActive) || active(e.escActive),
    brakeWarning: active(e.parkingbrake) || active(e.absActive ?? e.abs),
    oilWarning: active(e.oil) || active(e.oilWarning) || active(e.oilPressureWarning),
    tires: extra.tires,
  }
}
