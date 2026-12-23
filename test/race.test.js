import test from 'node:test'
import assert from 'node:assert/strict'
import { raceUpdate, timeString } from '../src/ui/gt4/race.js'
import { apps } from '../src/ui/gt4/apps.js'

test('race timing is tabular, rounded, and distinguishes no lap from a real time', () => {
  for (const invalid of [undefined, null, NaN, Infinity, 0, -3]) assert.equal(timeString(invalid), "-'--.---")
  assert.equal(timeString(80292), "1'20.292")
  assert.equal(timeString(8101.1), "0'08.101")
  assert.equal(timeString(59999.8), "1'00.000")
  assert.equal(timeString(3600004), "60'00.004")
})

test('race data wins over concurrent legacy lap events and resets on exit', () => {
  const race = { lap: 2, total: 4, last: 80123, best: 79999, position: 2 }
  let state = raceUpdate({}, 'GT4Race', race)
  assert.equal(apps.position.label(state), 'Position 2')
  assert.equal(apps.lap.label(state), 'Lap 2 of 4')
  assert.equal(apps.lapTimes.label(state), "Best Lap 1'19.999, Last Lap 1'20.123")
  assert.equal(raceUpdate(state, 'RaceLapChange', { current: 3, count: 4 }), state)
  state = raceUpdate(state, 'GT4Race', {})
  assert.equal(apps.position.label(state), 'Position unavailable')
  assert.equal(apps.lap.label(state), 'Lap unavailable')
  assert.equal(apps.lapTimes.label(state), "Best Lap -'--.---, Last Lap -'--.---")
  for (const app of [apps.position, apps.lap, apps.lapTimes]) {
    // These streams are stale indefinitely in Freeroam, even after remount.
    assert.ok(!app.streams.some(key => key.startsWith('lapTimes_')))
  }
})

test('legacy events ignore skipped laps and the partial driving lap', () => {
  let state = raceUpdate({}, 'Position', 4)
  state = raceUpdate(state, 'RaceLapChange', { current: 4, count: 8 })
  state = raceUpdate(state, 'HotlappingTimer', {
    running: true,
    normal: [
      { lap: 1, durationMillis: 60275 }, { lap: 2, durationMillis: 32700, diff: 'Skipped' },
      { lap: 3, durationMillis: 64450 }, { lap: 4, durationMillis: 5555 },
    ],
  })
  assert.equal(state.position, 4)
  assert.equal(state.lap, 4)
  assert.equal(state.total, 8)
  assert.equal(state.best, 60275)
  assert.equal(state.last, 64450)
  for (const event of ['HotlappingResetApp', 'RaceLapClear', 'ScenarioNotRunning', 'ScenarioResetTimer']) {
    assert.deepEqual(raceUpdate(state, event), {})
  }
})
