import { rect } from './paint.js'
import { heading, raceNumber, timeDigits } from './type.js'

export function position(ctx, s) {
  heading(ctx, 'Position', 62, 14, 96)
  rect(ctx, 33, 41, 58, 64, '#f4f4f7')
  rect(ctx, 35, 43, 54, 60, 'rgba(0, 0, 2, .98)')
  raceNumber(ctx, s.position || '-', 62, 52, 42, 48, false)
}

export function lap(ctx, s) {
  heading(ctx, 'Lap', 62, 14, 43)
  raceNumber(ctx, (s.lap || '-') + '/' + (s.total || '-'), 62, 55, 34.5, 113, true)
}

export function timeString(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "-'--.---"
  ms = Math.round(ms)
  return Math.floor(ms / 60000) + "'" + String(Math.floor(ms / 1000) % 60).padStart(2, '0')
    + '.' + String(ms % 1000).padStart(3, '0')
}

export function lapTimes(ctx, s) {
  heading(ctx, 'Best Lap', 82, 18, 104)
  timeDigits(ctx, timeString(s.best), 82, 49)
  heading(ctx, 'Last Lap', 82, 99, 103)
  timeDigits(ctx, timeString(s.last), 82, 130)
}

function positive(value) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : null
}

export const raceEvents = ['GT4Race', 'Position', 'RaceLapChange', 'HotlappingTimer',
  'RaceLapClear', 'ScenarioNotRunning', 'ScenarioResetTimer', 'HotlappingResetApp']

// The stock lapTimes streams retain a finished race even after leaving it.
// Use live race snapshots plus discrete UI events from third-party scenarios.
export function raceUpdate(s, event, data) {
  switch (event) {
    case 'GT4Race':
      return data?.lap ? { ...data, native: true } : {}
    case 'Position':
      return { ...s, position: positive(data?.position ?? data) }
    case 'RaceLapChange':
      if (s.native) return s
      return { ...s, lap: positive(data?.current), total: positive(data?.count) }
    case 'HotlappingTimer': {
      const rows = data?.normal
      if (s.native || !Array.isArray(rows) || !rows.length) return s
      const laps = data.running ? rows.slice(0, -1) : rows
      const completed = laps.filter(row => row.diff !== 'Skipped' && positive(row.durationMillis))
      const best = completed.reduce((min, row) => Math.min(min, row.durationMillis), Infinity)
      return {
        ...s, lap: rows[rows.length - 1].lap, best: Number.isFinite(best) ? best : null,
        last: completed[completed.length - 1]?.durationMillis,
      }
    }
    default:
      return {}
  }
}
