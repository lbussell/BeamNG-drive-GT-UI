import { digits, legend, path, unitLabel } from './type.js'

export const ink = {
  track: 'rgba(0, 0, 0, .57)',
  panel: 'rgba(0, 0, 0, .51)',
  scale: '#d7d5df',
  tick: '#b7b7c2',
  white: '#f3ffff',
  ice: '#d4f4ff',
  gear: '#b6d5fa',
  gearInk: '#0b1320',
  alarm: '#ff1620',
  redline: '#e30710',
  needle: '#c4151b',
  shadow: 'rgba(0, 0, 0, .85)',
}

export const rad = degrees => degrees * Math.PI / 180
export const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(high, n))
export const barCells = level => level == null ? 0 : Math.ceil(10 * level)

export function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

export function disc(ctx, x, y, radius, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, 2 * Math.PI)
  ctx.fill()
}

export function line(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

export function arc(ctx, x, y, r, a, b, width, color) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.arc(x, y, r, rad(a), rad(b))
  ctx.stroke()
}

export function stroke(ctx, outline, width, color) {
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke(path(outline))
}

export function warningLamps(ctx, s, triangleX, brakeX, oilX, y) {
  const off = 'rgba(0, 0, 0, .8)'
  for (const x of [triangleX, brakeX, oilX]) disc(ctx, x, y, 16.3, ink.panel)
  const warning = s.fault ? ink.alarm : s.assist ? ink.gear : off
  ctx.save()
  ctx.translate(triangleX, y)
  stroke(ctx, 'M0 -13L11.5 7.5H-11.5Z', 2, warning)
  rect(ctx, -1.1, -7, 2.2, 8.4, warning)
  rect(ctx, -1.1, 3, 2.2, 2.2, warning)
  ctx.restore()

  const brake = s.brakeWarning ? ink.alarm : off
  arc(ctx, brakeX, y, 8.4, 0, 360, 2.2, brake)
  arc(ctx, brakeX, y, 12, 137, 223, 2, brake)
  arc(ctx, brakeX, y, 12, -43, 43, 2, brake)
  rect(ctx, brakeX - 1.2, y - 5.5, 2.4, 6.9, brake)
  rect(ctx, brakeX - 1.2, y + 3.3, 2.4, 2.2, brake)

  const oil = s.oilWarning ? ink.alarm : off
  ctx.save()
  ctx.translate(oilX, y)
  stroke(ctx, 'M-11 -3H0L3 -1L11 -3L13 0L10 -1L3 6H-11ZM-11 -2H-14V1H-11M-5 -3V-6M-9 -6H-1', 2.2, oil)
  disc(ctx, 13.1, 2.8, 1.4, oil)
  ctx.restore()
}

export function gearWindow(ctx, gear, cx, top) {
  rect(ctx, cx - 16.5, top, 33, 36.5, ink.gear)
  digits(ctx, gear, cx, top + 5, 26.5, ink.gearInk, gear.length > 1 ? 11.6 : 17.5)
}

export function speedWindow(ctx, speed, cx, top, unit, stacked) {
  const w = speed >= 1000 ? 13.1 : stacked ? 16.6 : 17.4
  const n = Math.min(4, String(speed).length)
  const middle = stacked ? cx + Math.max(0, 3 - n) * 8.3 : cx + (3 - n) * (w + 2.2) * .5
  digits(ctx, speed, middle, top, 26.5, ink.ice, w, 2.2)
  unitLabel(ctx, unit, stacked ? cx : cx + 52, top + (stacked ? 33 : 1), stacked ? '#aaa9b4' : ink.scale, stacked)
}

export function shiftLamp(ctx, x, y, active) {
  ctx.save()
  if (active) {
    ctx.shadowColor = '#ff0000'
    ctx.shadowBlur = 4 * ctx.getTransform().a
  }
  disc(ctx, x, y, 5.1, active ? ink.alarm : 'rgba(0, 0, 0, .84)')
  ctx.restore()
}

export function gMeter(ctx, x, y, lateralG) {
  rect(ctx, x - 153, y, 306, 13.5, ink.panel)
  for (let g = -2; g <= 2; g++) {
    const mark = x + g * 76
    if (Math.abs(g) === 1) {
      disc(ctx, mark, y + 7, 1.9, ink.tick)
    } else {
      rect(ctx, mark - .85, y, 1.7, 13.5, ink.tick)
    }
    legend(ctx, Math.abs(g) || 'G', mark, y + 18.8, 9.2, 10.6)
  }
  disc(ctx, x + clamp(lateralG, -2, 2) * 76, y + 7, 4.4, ink.shadow)
  disc(ctx, x + clamp(lateralG, -2, 2) * 76, y + 7, 3.8, ink.ice)
}
