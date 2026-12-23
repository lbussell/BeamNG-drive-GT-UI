import { digits, legend } from './type.js'
import { arc, barCells, clamp, disc, gMeter, gearWindow, ink, line, rad, rect, shiftLamp, speedWindow, stroke, warningLamps } from './paint.js'

const LEFT = 127
const RIGHT = 433
const CENTER = 280
const AXIS = 112
const RADIUS = 96
const BOOST_X = 582
const BOOST_Y = 94
const SPEED_START = 146
const RPM_START = 174
const SWEEP = 220
const BADGE_FONT = '500 22px bngIcons'
let badgeGlyph
// Reserve equal space on either side. A turbo car gains one auxiliary dial
// without moving or shrinking the instruments that the driver is watching.
export const analogWidth = 736

// Resolve the icon by name from the running game. Font codepoints can change
// between releases, and the standalone thumbnail builder has no game fonts.
export async function loadBadge() {
  if (badgeGlyph || !globalThis.document?.fonts) return
  try {
    const { icons } = await import('../ui-vue/src/assets/fonts/bngIcons/bngIcons.js')
    const glyph = icons.beamNG.glyph
    if ((await document.fonts.load(BADGE_FONT, glyph)).length) badgeGlyph = glyph
  } catch {
    // An older UI without bngIcons can still display the instruments.
  }
}

export function scales(redline, unit) {
  // Leave some room beyond the limiter without crowding high-rev engines.
  const step = redline <= 4000 ? 500 : redline <= 9000 ? 1000 : redline <= 18000 ? 2000 : 5000
  const rpmMax = Math.max(4, Math.ceil(redline / step)) * step
  return { rpmMax, step, speedMax: unit === 'mph' ? 225 : 360 }
}

function tick(ctx, x, y, angle, outer, length, width, color) {
  const dx = Math.cos(rad(angle))
  const dy = Math.sin(rad(angle))
  line(ctx, x + dx * (outer - length), y + dy * (outer - length), x + dx * outer, y + dy * outer, width, color)
}

function rim(ctx, x, y, radius, width) {
  // Ease the highlight to transparent where the rim reaches the dial's midline.
  const highlight = ctx.createLinearGradient(0, y - radius, 0, y)
  highlight.addColorStop(0, '#82818d')
  highlight.addColorStop(.25, '#82818de0')
  highlight.addColorStop(.75, '#82818d1f')
  highlight.addColorStop(1, '#82818d00')
  arc(ctx, x, y, radius, 180, 360, width, highlight)
}

function face(ctx, x, y, radius, fadeEnd) {
  // The road shows through the bottom of the dial. Keep the scale, red band
  // and needle separate so the fade only affects the background.
  const shade = ctx.createLinearGradient(0, y - radius, 0, fadeEnd)
  shade.addColorStop(0, 'rgba(2, 3, 7, .64)')
  shade.addColorStop(.34, 'rgba(2, 3, 7, .60)')
  shade.addColorStop(.56, 'rgba(2, 3, 7, .48)')
  shade.addColorStop(.82, 'rgba(2, 3, 7, .12)')
  shade.addColorStop(1, 'rgba(2, 3, 7, 0)')
  disc(ctx, x, y, radius, shade)
}

function dial(ctx, x, divisions, minor, valueAt, isTach, redlineFraction) {
  const start = isTach ? RPM_START : SPEED_START
  const tickRadius = 90
  face(ctx, x, AXIS, RADIUS, 146)
  rim(ctx, x, AXIS, RADIUS, 1.65)
  if (isTach) {
    // Extend inward from the tick tips to cover the full height of the numerals.
    const bandWidth = 28
    arc(ctx, x, AXIS, tickRadius - bandWidth / 2, start + SWEEP * redlineFraction, start + SWEEP, bandWidth, '#ae0b19')
  }
  for (let i = 0; i <= divisions * minor; i++) {
    const angle = start + SWEEP * i / (divisions * minor)
    const major = i % minor === 0
    const half = i % minor === minor / 2
    const length = major ? 10.2 : half ? 7.2 : 5
    tick(ctx, x, AXIS, angle, tickRadius, length, major ? 2 : minor > 5 ? 1.15 : 1.7, major ? '#a3a2ad' : '#898894')
    if (!major) continue
    const label = String(valueAt(i / minor))
    const width = label.length >= 3 ? 8.4 : isTach ? 10.3 : 9.1
    const height = isTach ? 9.5 : 8.6
    const dx = Math.cos(rad(angle)), dy = Math.sin(rad(angle))
    // Project the number's bounds onto this tick so wide values stay clear.
    const span = label.length * (width + 1.3) - 1.3
    const radius = Math.min(72, 78 - (Math.abs(dx) * span + Math.abs(dy) * height) / 2)
    digits(ctx, label, x + radius * dx, AXIS + radius * dy - height / 2, height, ink.scale, width, 1.3, 'rgba(0, 0, 0, .48)')
  }
}

// Both edges meet the same horizontal cuts, even as a pedal's fill moves.
// Draw on the right of a local dial origin and mirror for left-side bars.
function curvedBar(ctx, radius, width, top, bottom, color) {
  const outer = radius + width / 2, inner = radius - width / 2
  const angle = (y, r) => Math.asin((y - AXIS) / r)
  ctx.beginPath()
  ctx.arc(0, AXIS, outer, angle(top, outer), angle(bottom, outer))
  ctx.arc(0, AXIS, inner, angle(bottom, inner), angle(top, inner), true)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

const barX = (radius, y) => Math.sqrt(radius ** 2 - (y - AXIS) ** 2)

function pedalArc(ctx, x, value, color) {
  const radius = 108, top = 48.5, bottom = 130.5
  const middle = (top + bottom) / 2
  ctx.save()
  ctx.translate(x, 0)
  if (x === RIGHT) ctx.scale(-1, 1)
  curvedBar(ctx, radius, 7, top, bottom, ink.track)
  rect(ctx, barX(radius, middle) - 2.2, middle - 1, 4.4, 2, ink.tick)
  if (value > 0) curvedBar(ctx, radius, 6.2, bottom - value * (bottom - top), bottom, color)
  rect(ctx, barX(radius, top) - 6.5, top - 4, 13, 2, ink.tick)
  rect(ctx, barX(radius, bottom) - 6.5, bottom + 2, 13, 2, ink.tick)
  ctx.restore()
}

function fuelArc(ctx, s) {
  if (s.fuel == null) return
  const color = s.lowFuel ? ink.alarm : ink.ice
  const lit = barCells(s.fuel)
  legend(ctx, 'F', 20, 45, 9, 9)
  legend(ctx, 'E', 7, 128, 9, 9)
  // The hose wraps back across itself at the base of the square window.
  const pump = 'M-2.75 99V85.3Q-2.75 84-1.45 84H3.25V99Z' +
    'M3.25 84.8Q6.4 84.8 6.4 87.7V98Q6.4 99 7.4 99H8.3Q9.3 99 9.3 98V90.8Q9.3 89.85 8.35 89.85H3.25'
  stroke(ctx, pump, 2.5, ink.panel)
  stroke(ctx, pump, 1.5, ink.scale)
  rect(ctx, -2.75, 89.1, 6, 9.9, ink.scale)
  const radius = 105.5
  ctx.save()
  ctx.translate(LEFT, 0)
  ctx.scale(-1, 1)
  for (let i = 0; i < 10; i++) {
    const bottom = 131 - i * 7.5 - (i >= 5 ? 4.5 : 0)
    curvedBar(ctx, radius, 5.7, bottom - 6, bottom, i < lit ? color : ink.track)
  }
  for (const y of [50, 92, 134]) rect(ctx, barX(radius, y) - 6, y - 1, 12, 2, ink.tick)
  ctx.restore()
}

function centerPanel(ctx) {
  // Follow the two rims with a clear gap. Overlapping translucent fills
  // would otherwise leave two dark wedges under the scale markings.
  const r = RADIUS + 3
  const top = 40
  const shoulder = Math.asin((AXIS - top) / r)
  // Each lower corner is tangent to both the neighboring dial and the base.
  const corner = 4
  const cornerY = 142 - corner
  const cornerX = barX(r + corner, cornerY)
  const bottom = Math.asin((cornerY - AXIS) / (r + corner))
  const fade = ctx.createLinearGradient(0, top, 0, 100)
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)')
  fade.addColorStop(.2, 'rgba(0, 0, 0, .06)')
  fade.addColorStop(.8, 'rgba(0, 0, 0, .45)')
  fade.addColorStop(1, ink.panel)
  ctx.beginPath()
  ctx.arc(RIGHT, AXIS, r, Math.PI + shoulder, Math.PI - bottom, true)
  ctx.arc(RIGHT - cornerX, cornerY, corner, -bottom, Math.PI / 2)
  ctx.arc(LEFT + cornerX, cornerY, corner, Math.PI / 2, Math.PI + bottom)
  ctx.arc(LEFT, AXIS, r, bottom, -shoulder, true)
  ctx.closePath()
  ctx.fillStyle = fade
  ctx.fill()
}

// This face is cached at the canvas's actual pixel density, including after a resize.
function analogFace(ctx, s, scale) {
  centerPanel(ctx)
  dial(ctx, LEFT, 8, 4, i => i * scale.speedMax / 9, false)
  dial(ctx, RIGHT, scale.rpmMax / scale.step, scale.step >= 2000 ? 10 : 5,
    i => i * scale.step / 1000, true, .965 * s.redline / scale.rpmMax)
  if (badgeGlyph) {
    ctx.save()
    ctx.font = BADGE_FONT
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#a3a4b1'
    ctx.fillText(badgeGlyph, LEFT, 72)
    ctx.restore()
  }
  fuelArc(ctx, s)
  if (s.boost != null) boostFace(ctx)
}

function needle(ctx, x, y, angle, length, tail) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rad(angle))
  ctx.fillStyle = ink.needle
  ctx.beginPath()
  ctx.moveTo(-tail, -1.65)
  ctx.lineTo(length, -.7)
  ctx.lineTo(length, .7)
  ctx.lineTo(-tail, 1.65)
  ctx.closePath()
  ctx.strokeStyle = 'rgba(48, 1, 4, .55)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}

function boostFace(ctx) {
  const x = BOOST_X, y = BOOST_Y
  face(ctx, x, y, 36, y + 36)
  rim(ctx, x, y, 35.4, 1.4)
  for (let i = 0; i <= 22; i++) {
    tick(ctx, x, y, 90 + i * 9, 31.6, i % 5 ? 3.6 : 6, 1.2, ink.tick)
  }
  digits(ctx, '-', x - 1, y + 15, 8, ink.scale, 8)
  digits(ctx, 0, x - 20, y - 4, 8, ink.scale, 7.5)
  digits(ctx, '+', x - 1, y - 23, 8, ink.scale, 8)
}

function turboIcon(ctx) {
  ctx.save()
  ctx.translate(BOOST_X + 19, BOOST_Y - 14)
  const color = 'rgba(215, 213, 223, .7)'
  stroke(ctx, 'M-9 -5.5H0Q6 -5.5 6 1H9M-9 -2H-5Q-6 5.5 0 5.5H9', 1.6, color)
  arc(ctx, 0, 0, 2.4, 0, 360, 1.6, color)
  ctx.restore()
}

export function analog(ctx, s, cache) {
  const scale = scales(s.redline, s.unit)
  ctx.save()
  ctx.translate(analogWidth / 2 - CENTER, 0)
  cache('dials', [s.redline, s.unit, s.boost != null, s.fuel != null, barCells(s.fuel), s.lowFuel],
    faceCtx => analogFace(faceCtx, s, scale))
  if (s.boost != null) {
    needle(ctx, BOOST_X, BOOST_Y, 180 + (s.boost > 0 ? 135 : 90) * clamp(s.boost, -1, 1), 33, 10)
    turboIcon(ctx)
  }
  warningLamps(ctx, s, -36, 12, 548, 166)
  pedalArc(ctx, LEFT, s.brake, ink.redline)
  pedalArc(ctx, RIGHT, s.throttle, ink.ice)
  ctx.save()
  ctx.globalAlpha = .8
  gearWindow(ctx, s.gear, CENTER, 32)
  ctx.restore()
  if (s.suggested) digits(ctx, s.suggested, CENTER + 34, 39, 21, ink.alarm, 14)
  shiftLamp(ctx, RIGHT, AXIS - 40, s.shift)
  speedWindow(ctx, s.speed, CENTER, 84, s.unit, true)
  digits(ctx, String(s.odometer).padStart(6, '0'), LEFT, 86, 12.8, ink.ice, 8.9, 1.6)
  // Eight labeled intervals end at 320 km/h or 200 mph. Leave a short
  // unmarked sweep up to the speed limit of the dial, clear of the G-meter.
  const steps = 9 * clamp(s.speed / scale.speedMax)
  const speedAngle = SPEED_START + SWEEP * clamp(steps / 8) + 14 * clamp(steps - 8)
  needle(ctx, LEFT, AXIS, speedAngle, 87, 27)
  needle(ctx, RIGHT, AXIS, RPM_START + SWEEP * clamp(s.rpm / scale.rpmMax), 87, 28)
  gMeter(ctx, CENTER, 152, s.lateralG)
  ctx.restore()
}
