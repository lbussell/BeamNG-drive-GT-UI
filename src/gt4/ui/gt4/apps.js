import { analog, analogWidth, loadBadge } from './analog.js'
import { acceleration, digital, fuel, pedals, rpmCells, tires } from './chase.js'
import { barCells } from './paint.js'
import { lap, lapTimes, position, timeString } from './race.js'

const dashboard = ['electrics', 'engineInfo', 'gt4Vehicle']
const percent = x => Math.round(x * 100) + '%'
const gLabel = s => 'Lateral acceleration ' + (Math.round(s.lateralG * 100) / 100).toFixed(2) + ' G'
const pedalLabel = s => 'Brake ' + percent(s.brake) + ', throttle ' + percent(s.throttle)
const speedLabel = s => [
  s.speed + ' ' + s.unit, 'gear ' + s.gear, Math.round(s.rpm) + ' RPM',
  s.shift && 'shift light', s.suggested && 'suggested gear ' + s.suggested,
].filter(Boolean).join(', ')
const warnings = s => [
  s.fault && 'warning', s.assist && 'stability aid active',
  s.brakeWarning && 'brake warning', s.oilWarning && 'oil warning',
]
const fuelLabel = s => [
  s.fuel != null && 'Fuel ' + percent(s.fuel), s.lowFuel && 'low fuel',
  s.nitrous != null && 'nitrous ' + percent(s.nitrous), ...warnings(s),
].filter(Boolean).join(', ') || 'No fuel reading or warnings'

const temperature = ['cold', 'cool', 'warm', 'hot', 'very hot', 'overheated']
function tireLabel(s) {
  if (!s.tires) return 'Waiting for tire data'
  return Object.entries(s.tires).map(([name, wheel]) => {
    const condition = wheel.broken ? 'broken' : wheel.flat ? 'flat' : temperature[wheel.heat]
    return name + ' ' + condition + ', estimated wear ' + percent(wheel.wear || 0)
  }).join('. ')
}

// Logical sizes use the supplied 1280 x 720 captures. The BeamNG frame can
// scale either axis independently, so the renderer fits each instrument within it.
export const apps = {
  position: {
    width: 124, height: 118, draw: position, streams: [], race: true,
    label: s => 'Position ' + (s.position || 'unavailable'),
  },
  lap: {
    width: 124, height: 118, draw: lap, streams: [], race: true,
    label: s => s.lap ? 'Lap ' + s.lap + (s.total ? ' of ' + s.total : '') : 'Lap unavailable',
  },
  lapTimes: {
    width: 164, height: 166, draw: lapTimes, streams: [], race: true,
    label: s => 'Best Lap ' + timeString(s.best) + ', Last Lap ' + timeString(s.last),
  },
  pedals: {
    width: 54, height: 110, draw: pedals, streams: ['electrics'], label: pedalLabel,
  },
  tires: {
    width: 72, height: 110, draw: tires, streams: ['gt4Vehicle'], label: tireLabel,
  },
  fuel: {
    width: 150, height: 80, draw: fuel, streams: ['electrics', 'gt4Vehicle'], label: fuelLabel,
    paintKey: (s, label) => [label, barCells(s.fuel), barCells(s.nitrous)].join('/'),
  },
  gForce: {
    width: 380, height: 54, draw: acceleration, streams: ['sensors'], label: gLabel,
  },
  digital: {
    width: 270, height: 84, draw: digital, streams: dashboard, label: speedLabel,
    paintKey: s => [s.speed, s.unit, s.gear, s.suggested, s.shift, rpmCells(s)].join('/'),
  },
  analog: {
    width: analogWidth, height: 190, draw: analog, prepare: loadBadge, streams: [...dashboard, 'sensors'],
    paintKey: (s, label) => [label, s.redline, barCells(s.fuel)].join('/'),
    label: s => [speedLabel(s), pedalLabel(s), gLabel(s), 'Odometer ' + s.odometer,
      s.fuel != null && 'fuel ' + percent(s.fuel), s.lowFuel && 'low fuel',
      s.boost != null && 'boost ' + percent(s.boost), ...warnings(s)].filter(Boolean).join(', '),
  },
}

export function paint(ctx, app, state, layers) {
  const { width, height } = ctx.canvas
  const scale = Math.min(width / app.width, height / app.height)
  if (!scale) return
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  ctx.translate((width - app.width * scale) / 2, (height - app.height * scale) / 2)
  ctx.scale(scale, scale)
  function cached(name, parts, draw) {
    if (!layers) return draw(ctx)
    const key = parts.join('/') + '/' + width + '/' + height
    let layer = layers.get(name)
    if (layer?.key !== key) {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const background = canvas.getContext('2d')
      background.setTransform(ctx.getTransform())
      draw(background)
      layer = { key, canvas }
      layers.set(name, layer)
    }
    ctx.save()
    ctx.resetTransform()
    ctx.drawImage(layer.canvas, 0, 0)
    ctx.restore()
  }
  app.draw(ctx, state, cached)
  ctx.restore()
}
