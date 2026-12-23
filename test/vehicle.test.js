import test from 'node:test'
import assert from 'node:assert/strict'
import { gearText, vehicleData } from '../src/ui/gt4/vehicle.js'
import { scales } from '../src/ui/gt4/analog.js'

test('manual, automatic and sequential gear readouts', () => {
  for (const [gear, index, display] of [
    [-1, -1, 'R'], [0, 0, 'N'], [5, 5, '5'], ['P', 1, 'P'], ['N', 1, 'N'],
    ['R', -1, 'R'], ['D', 4, '4'], ['D', 0, 'D'], ['M3', 3, '3'], ['S5', undefined, '5'],
    ['10', 10, '10'], [undefined, undefined, 'N'],
  ]) assert.equal(gearText(gear, index), display)
})

test('unit changes affect the speed and odometer, including reverse and rollover', () => {
  const data = { electrics: { wheelspeed: -30, odometer: 32000 } }
  const metric = vehicleData(data, 'km/h')
  const imperial = vehicleData(data, 'mph')
  assert.equal(metric.speed, 108)
  assert.equal(metric.odometer, 32)
  assert.equal(imperial.speed, 67)
  assert.equal(imperial.odometer, 19)
  assert.equal(vehicleData({ electrics: { odometer: 1000001000 } }).odometer, 1)
  assert.equal(vehicleData({ electrics: { airspeed: 30 } }).speed, 108)
})

test('engine-specific gauge ranges, shift threshold, and optional equipment', () => {
  const streams = {
    electrics: { rpmTacho: 6290, rpm: 5240, gear: 3, boost: 9, boostMax: 12 },
    engineInfo: [700, 6600], gt4Vehicle: { suggested: 2, nitrous: .34 },
  }
  const data = vehicleData(streams, 'mph')
  assert.equal(data.rpm, 6290)
  assert.equal(data.redline, 6600)
  assert.equal(data.shift, true)
  assert.equal(data.boost, .75)
  assert.equal(data.nitrous, .34)
  assert.equal(data.suggested, 2)
  assert.deepEqual(scales(data.redline, data.unit), { rpmMax: 7000, step: 1000, speedMax: 225 })
  assert.deepEqual(scales(18000, 'km/h'), { rpmMax: 18000, step: 2000, speedMax: 360 })
  const na = vehicleData({ electrics: { maxrpm: 6000, rpm: 4750, boostMax: 0 } })
  assert.equal(na.shift, false)
  assert.equal(na.boost, null)
  assert.equal(na.nitrous, null)
})

test('fuel, controls and warning flags include valid zeroes and clamp noisy inputs', () => {
  const data = vehicleData({ electrics: {
    brake: 1.1, throttle: 0, throttle_input: .8, fuel: 0, parkingbrake: 1, oil: true, escActive: 1,
  } })
  assert.equal(data.brake, 1)
  assert.equal(data.throttle, 0)
  assert.equal(data.fuel, 0)
  assert.equal(data.lowFuel, true)
  assert.equal(data.brakeWarning, true)
  assert.equal(data.oilWarning, true)
  assert.equal(data.assist, true)
  assert.equal(vehicleData({ electrics: { fuelCapacity: 60, fuelVolume: 15 } }).fuel, .25)
  assert.equal(vehicleData({}).fuel, null)
})

test('G meter uses the smoothed lateral sensor and respects gravity', () => {
  for (const [gx2, gravity, expected] of [[4.9, -9.8, .5], [-8, 4, -2], [50, 0, 2], [0, 0, 0]]) {
    const data = vehicleData({ sensors: { gx2, gravity, gy2: 60 } })
    assert.equal(data.lateralG, expected)
  }
})
