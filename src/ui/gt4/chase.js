import { barCells, clamp, gMeter, gearWindow, ink, line, rect, shiftLamp, speedWindow, stroke, warningLamps } from './paint.js'
import { digits, legend } from './type.js'

// Forty narrow cells, with the final twelve reserved for the red band.
export const rpmCells = s => Math.round(clamp(s.rpm / s.redline * .75) * 40)

export function digital(ctx, s) {
  const lit = rpmCells(s)
  rect(ctx, 184, 58.5, 69, 3.4, ink.redline)
  for (let i = 0; i < 40; i++) {
    const color = i >= 28 ? ink.redline : ink.white
    rect(ctx, 16 + 6 * i, 65, 3, 9.6, i < lit ? color : ink.track)
  }
  shiftLamp(ctx, 75, 41, s.shift)
  gearWindow(ctx, s.gear, 105, 12)
  if (s.suggested) digits(ctx, s.suggested, 48, 19, 27, ink.alarm, 17)
  rect(ctx, 134, 12, 120, 36.5, ink.panel)
  speedWindow(ctx, s.speed, 180, 17, s.unit, false)
}

export function acceleration(ctx, s) {
  gMeter(ctx, 190, 18, s.lateralG)
}

export function pedals(ctx, s) {
  for (const [x, level, color] of [[11, s.brake, ink.redline], [35, s.throttle, ink.white]]) {
    rect(ctx, x, 11, 6, 87, ink.track)
    rect(ctx, x, 98 - 87 * level, 6, 87 * level, color)
    const left = x === 11 ? x : x - 7
    rect(ctx, left, 6.5, 13, 2.8, ink.scale)
    rect(ctx, left, 100.5, 13, 2.8, ink.scale)
  }
  rect(ctx, 19.4, 54, 4.3, 2, ink.scale)
  rect(ctx, 28.2, 54, 4.3, 2, ink.scale)
}

const tireColors = ['#1724ff', '#00c9ff', '#24fb32', '#ffda04', '#ff790b', '#ff2525']
const body = 'M12 10Q12 6 36 6Q60 6 60 10M12 100Q12 104 36 104Q60 104 60 100M12 28Q9.5 52 12 83M60 28Q62.5 52 60 83M17 36Q36 33 55 36L47 51H25ZM15.5 40L22 54V69L15.5 79ZM56.5 40L50 54V69L56.5 79ZM25 73H47L52 86H20Z'

export function tires(ctx, s) {
  ctx.lineJoin = 'round'
  stroke(ctx, body, 4, ink.panel)
  stroke(ctx, body, 1.95, ink.scale)
  for (const [name, x, y] of [['FL', 10, 12], ['FR', 48, 12], ['RL', 10, 76], ['RR', 48, 76]]) {
    const wheel = s.tires?.[name]
    const stage = clamp(wheel?.heat ?? 0, 0, 5)
    const failed = wheel?.flat || wheel?.broken
    rect(ctx, x, y, 14, 23, '#05050b')
    if (!wheel) {
      rect(ctx, x + 3, y + 10, 8, 2, ink.tick)
      continue
    }
    const color = failed ? ink.alarm : tireColors[stage]
    const h = 18 * (1 - clamp(wheel.wear || 0) * .9)
    rect(ctx, x + 2.6, y + 20.5 - h, 8.8, h, color)
    if (failed) {
      line(ctx, x + 2, y + 4, x + 12, y + 19, 2.2, '#fff')
      line(ctx, x + 2, y + 19, x + 12, y + 4, 2.2, '#fff')
    } else if (stage >= 4) {
      rect(ctx, x + 5.9, y + 5, 2.2, 8, ink.shadow)
      rect(ctx, x + 5.9, y + 15.4, 2.2, 2.2, ink.shadow)
    } else if (stage < 2) {
      rect(ctx, x + 4.4, y + 16, 5.2, 1.6, ink.ice)
    }
  }
}

function energyBar(ctx, y, level, color) {
  legend(ctx, 'E', 17, y - 1.4, 10.6, 9.4)
  legend(ctx, 'F', 132, y - 1.4, 10.6, 9.4)
  for (const mark of [28, 73, 118]) rect(ctx, mark - 1, y - 5, 2, 14.1, ink.tick)
  const lit = barCells(level)
  for (let i = 0; i < 10; i++) {
    rect(ctx, 31.6 + 8.2 * i + (i >= 5 ? 4 : 0), y + 1, 6.4, 8, i < lit ? color : ink.track)
  }
}

export function fuel(ctx, s) {
  if (s.nitrous != null) energyBar(ctx, 6.5, s.nitrous, ink.redline)
  if (s.fuel != null) energyBar(ctx, 22, s.fuel, s.lowFuel ? ink.alarm : ink.white)
  warningLamps(ctx, s, 28, 70, 112, 58)
}
