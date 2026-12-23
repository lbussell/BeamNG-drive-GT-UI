// Draw in dial coordinates so a changed font, locale or UI scale cannot shift the readouts.
// Glyphs use [advance width, outline]. All digits in each face have a common advance.
const signs = {
  P: [14, 'M0 16V0H8.7Q14 0 14 5.3T8.7 10.7H4V16ZM4 3.4V7.3H8.3Q10 7.3 10 5.3T8.3 3.4Z'],
  o: [14, 'M0 10Q0 3.8 7 3.8T14 10T7 16.3T0 10ZM4 10Q4 13.2 7 13.2T10 10T7 6.9T4 10Z'],
  s: [12, 'M11.8 7.6H8.1Q7.8 6.3 5.7 6.3Q3.9 6.3 3.9 7.2C3.9 8.9 12 7.4 12 12.1Q12 16.3 6.1 16.3Q.4 16.3 0 12.2H3.9Q4.2 13.7 6.3 13.7Q8.3 13.7 8.3 12.7C8.3 10.9 .3 12.5 .3 7.7Q.3 3.8 6 3.8Q11.2 3.8 11.8 7.6Z'],
  i: [4, 'M0 .1H4V3H0ZM0 4.4H4V16H0Z'],
  t: [8.5, 'M1.8 4.2V1H5.7V4.2H8.4V7.1H5.7V11.8Q5.7 13.1 7.1 13H8.5V16H5.3Q1.8 16 1.8 12.7V7.1H0V4.2Z'],
  n: [12.8, 'M0 16V4.2H3.7V5.6Q5.2 3.8 8 3.8Q12.8 3.8 12.8 8.4V16H8.9V9.2Q8.9 6.9 6.6 6.9Q3.9 6.9 3.9 9.6V16Z'],
  L: [12, 'M0 0H4V12.5H12V16H0Z'],
  a: [13, 'M.5 7.9Q.8 3.8 6.6 3.8Q12.5 3.8 12.5 8V13Q12.5 15 13 16H9.1L8.8 14.8Q7.3 16.3 4.6 16.3Q0 16.3 0 12.7C0 7.2 8.7 10 8.7 7.6Q8.7 6.4 6.6 6.4Q4.6 6.4 4.4 7.9ZM8.7 10.6C6.8 11.4 3.9 10.9 3.9 12.6Q3.9 13.8 5.7 13.8Q8.7 13.8 8.7 11.4Z'],
  p: [13.6, 'M0 20V4.2H3.7V5.6Q5.2 3.8 7.8 3.8Q13.6 3.8 13.6 10Q13.6 16.3 7.8 16.3Q5.5 16.3 3.9 14.8V20ZM3.8 10Q3.8 13.3 6.8 13.3T9.7 10T6.8 6.8T3.8 10Z'],
  B: [14.7, 'M0 0H9Q14 0 14 4.2Q14 6.7 11.8 7.5Q14.7 8.2 14.7 11.2Q14.7 16 9.2 16H0ZM4 3.2V6.2H8.3Q10 6.2 10 4.7T8.3 3.2ZM4 9.3V12.8H8.8Q10.6 12.8 10.6 11T8.8 9.3Z'],
  e: [13, 'M12.9 11H3.9Q4.1 13.6 6.9 13.6Q8.7 13.6 9.1 12.3H12.8Q11.8 16.3 6.7 16.3Q0 16.3 0 10Q0 3.8 6.6 3.8Q13.5 3.8 12.9 11ZM3.9 8.8H9.2Q8.9 6.5 6.6 6.5Q4.3 6.5 3.9 8.8Z'],
  ' ': [4, ''],
}

const racing = {
  0: 'M0 16Q0 0 8.4 0Q16.8 0 16.8 16T8.4 32T0 16ZM5.3 16Q5.3 27 8.4 27T11.5 16T8.4 5T5.3 16Z',
  1: 'M4 0H12V32H6.4V5.5H4Z',
  2: 'M.4 10C.5 3 3.4 0 8.4 0C14 0 16.2 3.6 16.2 8.2C16.2 13.4 13.5 16.7 10.5 21.1L6.7 27H16.3V32H-2L6.7 18.1Q10.9 11.8 10.9 8.2Q10.9 5 8.2 5Q5.9 5 5.6 10Z',
  3: 'M.6 8.7Q1 0 8.4 0Q16 0 16 8Q16 13.5 12.2 15Q16.6 16.3 16.6 22.4Q16.6 32 8.2 32Q.3 32 0 22.7H5.2Q5.5 27 8.2 27Q11.1 27 11.1 22.6Q11.1 18 6.5 18H5.5V13.2H6.9Q10.7 13.2 10.7 8.6Q10.7 5 8.2 5Q6 5 5.7 8.7Z',
  4: 'M10 0H15V22H18V26.7H15V32H9.8V26.7H-1V22ZM9.8 10L4.5 22H9.8Z',
  5: 'M1.8 0H16V5H6.5L5.8 11.9C12.3 9.5 16.7 13.1 16.7 21.4Q16.7 32 8.2 32Q.3 32 0 23H5.2Q5.5 27 8.3 27Q11.4 27 11.4 21.4Q11.4 16.1 8.3 16.1Q6.1 16.1 5.3 18H.3Z',
  6: 'M9.8 0H16L9.4 11Q16.9 11 16.9 21.1Q16.9 32 8.5 32Q0 32 0 21.4C0 14.7 4.6 8.3 9.8 0ZM5.2 21.6Q5.2 27 8.5 27T11.8 21.6T8.5 16.2T5.2 21.6Z',
  7: 'M0 0H17V4.8L8.1 32H2.2L11 5.2H0Z',
  8: 'M0 22.9Q0 17.2 4.2 15Q.8 13.3 .8 8.1Q.8 0 8.5 0Q16.2 0 16.2 8.1Q16.2 13.3 12.8 15Q17 17.2 17 22.9Q17 32 8.5 32T0 22.9ZM5.2 22.5Q5.2 27.4 8.5 27.4T11.8 22.5T8.5 17.6T5.2 22.5ZM5.8 8.8Q5.8 13 8.5 13T11.2 8.8T8.5 4.6T5.8 8.8Z',
  9: 'M7.2 32H1L7.6 21Q.1 21 .1 10.9Q.1 0 8.5 0Q17 0 17 10.6C17 17.3 12.4 23.7 7.2 32ZM11.8 10.4Q11.8 5 8.5 5T5.2 10.4T8.5 15.8T11.8 10.4Z',
  '-': 'M1 14H16V18.5H1Z',
  '/': 'M9 4H13L6 28H2Z',
}

const clock = {
  0: 'M0 10Q0 0 8.5 0T17 10T8.5 20T0 10ZM4.7 10Q4.7 16 8.5 16T12.3 10T8.5 4T4.7 10Z',
  1: 'M2.6 3.5Q8 3.5 8.2 .2H12V20H7.4V7H2.6Z',
  2: 'M.5 7Q.8 0 8.8 0Q16.5 0 16.5 6.1C16.5 12.3 6.9 12.2 5.8 16H16.5V20H0C.3 10.4 11.7 10.6 11.7 6Q11.7 3.7 8.6 3.7Q5.4 3.7 5.2 7Z',
  3: 'M.7 6.4Q1 0 8.5 0Q16 0 16 5.4Q16 8.7 13 9.5Q16.9 10.1 16.9 14Q16.9 20 8.4 20Q.4 20 0 13.2H4.7Q5.2 16.3 8.5 16.3Q12.2 16.3 12.2 13.8Q12.2 11.4 8.1 11.4H6.2V8H8Q11.4 8 11.4 5.8Q11.4 3.6 8.5 3.6Q5.7 3.6 5.3 6.4Z',
  4: 'M9.7 0H14.4V12H17V15.8H14.4V20H10V15.8H0V12ZM10 5.4L4.6 12H10Z',
  5: 'M1.9 0H15.7V3.8H5.6L5.1 7.6C9.2 5.2 17 6.6 17 13Q17 20 8.4 20Q1 20 .2 14.1H4.9Q5.7 16.3 8.5 16.3Q12.4 16.3 12.4 13.2Q12.4 10.1 8.5 10.1Q6.2 10.1 5.2 11.4H.5Z',
  6: 'M16.2 5.5H11.6Q11.1 3.5 8.7 3.5Q4.8 3.5 4.5 9C7.4 5.8 16.8 6 16.8 13.1Q16.8 20 8.7 20Q0 20 0 10.3Q0 0 8.8 0Q15.5 0 16.2 5.5ZM4.9 13.3Q4.9 16.5 8.6 16.5T12.3 13.3T8.6 10.2T4.9 13.3Z',
  7: 'M0 0H17V3.5Q9.5 10.6 9.1 20H4Q4.5 10.8 11 4H0Z',
  8: 'M.2 14.2Q.2 10.7 3.8 9.3Q1.1 8.2 1.1 5.3Q1.1 0 8.5 0T15.9 5.3Q15.9 8.2 13.2 9.3Q16.8 10.7 16.8 14.2Q16.8 20 8.5 20T.2 14.2ZM4.8 13.8Q4.8 16.5 8.5 16.5T12.2 13.8T8.5 11.1T4.8 13.8ZM5.6 5.8Q5.6 8 8.5 8T11.4 5.8T8.5 3.5T5.6 5.8Z',
  9: 'M.8 14.5H5.4Q5.9 16.5 8.3 16.5Q12.2 16.5 12.5 11C9.6 14.2 .2 14 .2 6.9Q.2 0 8.3 0Q17 0 17 9.7Q17 20 8.2 20Q1.5 20 .8 14.5ZM12.1 6.7Q12.1 3.5 8.4 3.5T4.7 6.7T8.4 9.8T12.1 6.7Z',
  '-': 'M2 11.3H15V15.5H2Z',
  "'": 'M0 0H3V9H0Z',
  '.': 'M0 15.4H4.5V20H0Z',
}

// The digital speed and gear windows share a square-shouldered face with the scales.
const display = {
  0: 'M0 7Q0 0 7 0H11Q18 0 18 7V21Q18 28 11 28H7Q0 28 0 21ZM4.1 7V21Q4.1 24 7 24H11Q13.9 24 13.9 21V7Q13.9 4 11 4H7Q4.1 4 4.1 7Z',
  1: 'M4 0H12V28H8V4H4Z',
  2: 'M0 0H11Q18 0 18 7V9Q18 16 11 16H7Q4 16 4 19V24H18V28H0V19Q0 12 7 12H11Q14 12 14 9V7Q14 4 11 4H0Z',
  3: 'M0 0H11Q18 0 18 7V9Q18 12.5 15 14Q18 15.5 18 19V21Q18 28 11 28H0V24H11Q14 24 14 21V19Q14 16 11 16H4V12H11Q14 12 14 9V7Q14 4 11 4H0Z',
  4: 'M0 0H4V12H13V0H17V12H19V16H17V28H13V16H0Z',
  5: 'M0 0H18V4H4V11H11Q18 11 18 18V21Q18 28 11 28H0V24H11Q14 24 14 21V18Q14 15 11 15H0Z',
  6: 'M7 0H17V4H7Q4 4 4 7V11H11Q18 11 18 18V21Q18 28 11 28H7Q0 28 0 21V7Q0 0 7 0ZM4 15V21Q4 24 7 24H11Q14 24 14 21V18Q14 15 11 15Z',
  7: 'M0 0H18V4L8.5 28H4L13.5 4H0Z',
  8: 'M0 7Q0 0 7 0H11Q18 0 18 7V9Q18 12 15.6 13.8Q18 15.3 18 19V21Q18 28 11 28H7Q0 28 0 21V19Q0 15.3 2.4 13.8Q0 12 0 9ZM4 7V9Q4 12 7 12H11Q14 12 14 9V7Q14 4 11 4H7Q4 4 4 7ZM4 19V21Q4 24 7 24H11Q14 24 14 21V19Q14 16 11 16H7Q4 16 4 19Z',
  9: 'M0 7Q0 0 7 0H11Q18 0 18 7V21Q18 28 11 28H1V24H11Q14 24 14 21V17H7Q0 17 0 10ZM4 7V10Q4 13 7 13H14V7Q14 4 11 4H7Q4 4 4 7Z',
  N: 'M0 28V0H4L14 19V0H18V28H14L4 9V28Z',
  P: 'M0 28V0H11Q18 0 18 7V10Q18 17 11 17H4V28ZM4 4V13H11Q14 13 14 10V7Q14 4 11 4Z',
  R: 'M0 28V0H11Q18 0 18 7V10Q18 15 13 16.5L19 28H14L8.5 17H4V28ZM4 4V13H11Q14 13 14 10V7Q14 4 11 4Z',
  D: 'M0 0H10Q18 0 18 8V20Q18 28 10 28H0ZM4 4V24H10Q14 24 14 20V8Q14 4 10 4Z',
  G: 'M18 8H14Q14 4 11 4H7Q4 4 4 7V21Q4 24 7 24H11Q14 24 14 21V16H9V12H18V21Q18 28 11 28H7Q0 28 0 21V7Q0 0 7 0H11Q18 0 18 8Z',
  E: 'M0 0H18V4.5H4V11.8H17V16H4V23.5H18V28H0Z',
  F: 'M0 0H18V4.5H4V12H17V16.3H4V28H0Z',
  '-': 'M2 12H16V16H2Z',
  '+': 'M7 3H11V12H18V16H11V25H7V16H0V12H7Z',
  '.': 'M0 24H4V28H0Z',
}

const cache = new Map()
export function path(outline) {
  if (!cache.has(outline)) cache.set(outline, new Path2D(outline))
  return cache.get(outline)
}

function run(ctx, glyphs, x, top, sx, sy, color, border, stroke, lean = 0) {
  ctx.save()
  ctx.translate(x, top)
  ctx.transform(sx, 0, -lean * sy, sy, 0, 0)
  if (border) {
    ctx.lineWidth = stroke
    ctx.strokeStyle = border
    ctx.lineJoin = 'round'
    for (const [left, outline] of glyphs) {
      ctx.save()
      ctx.translate(left, 0)
      ctx.stroke(path(outline))
      ctx.restore()
    }
  }
  ctx.fillStyle = color
  for (const [left, outline] of glyphs) {
    ctx.save()
    ctx.translate(left, 0)
    ctx.fill(path(outline), 'evenodd')
    ctx.restore()
  }
  ctx.restore()
}

export function heading(ctx, word, cx, top, width) {
  let x = 0
  const letters = []
  for (const char of word) {
    const [w, outline] = signs[char]
    if (outline) letters.push([x, outline])
    x += w + 2
  }
  run(ctx, letters, cx - width / 2, top, width / (x - 2), .94, '#0a0a0c', '#fff', 5.6)
}

export function raceNumber(ctx, value, cx, top, height, maxWidth, outlined) {
  const text = String(value)
  const letters = []
  let width = 0
  for (const char of text) {
    letters.push([width, racing[char] || racing['-']])
    width += char === '/' ? 19 : 23
  }
  width -= 6
  const sy = height / 32
  const sx = Math.min(sy * (outlined ? 1.1 : 1), (maxWidth - height * .26) / width)
  run(ctx, letters, cx - width * sx / 2 + height * .13, top, sx, sy,
    '#fff', outlined && '#050507', 3, .26)
}

export function timeDigits(ctx, value, cx, top) {
  let width = 0
  const glyphs = []
  for (const char of value) {
    glyphs.push([width, clock[char]])
    width += (char === "'" ? 3 : char === '.' ? 4.5 : 17) + 3
  }
  width -= 3
  const sx = Math.min(1, 147 / width)
  run(ctx, glyphs, cx - width * sx / 2, top, sx, 1, '#fff', '#08080b', 3.5)
}

export function digits(ctx, value, cx, top, height, color, glyphWidth = height * .65, gap = glyphWidth * .14, border) {
  let width = 0
  const glyphs = []
  for (const char of String(value)) {
    glyphs.push([width * 18 / glyphWidth, display[char] || display['-']])
    width += (char === '.' ? glyphWidth * .22 : glyphWidth) + gap
  }
  run(ctx, glyphs, cx - (width - gap) / 2, top, glyphWidth / 18, height / 28, color, border, 2.6)
}

// Scale labels sit directly on the road, which can be bright snow or dark asphalt.
export function legend(ctx, char, cx, top, height, width) {
  run(ctx, [[0, display[char]]], cx - width / 2, top, width / 18, height / 28,
    '#e1dfe9', 'rgba(0, 0, 6, .65)', 3.3)
}

// Small, wide, lower-case unit lettering on the speed windows.
const units = {
  'km/h': 'M0 0H2V5L6 2H9L4.8 5.2L9 9H6L3.1 6.3L2 7.1V9H0ZM10 2H12V2.8Q14 1 16 2.8Q20 1 22 3V9H20V4.5Q18.9 3 17 4.5V9H15V4.5Q13.5 3 12 4.5V9H10ZM27 0H29L25 10H23ZM30 0H32V2.8Q38 0 38 5V9H36V5Q36 3 32 4.6V9H30Z',
  mph: 'M0 2H2V2.8Q4 1 6 2.8Q10 1 12 3V9H10V4.5Q8.9 3 7 4.5V9H5V4.5Q3.5 3 2 4.5V9H0ZM14 2H16V2.8Q22 0 22 5.5Q22 10.7 16 8.3V11H14ZM16 4.2V6.8Q20 8.5 20 5.5Q20 2.8 16 4.2ZM24 0H26V2.8Q32 0 32 5V9H30V5Q30 3 26 4.6V9H24Z',
}
// Single-stroke lettering for the smaller caption between the analog dials.
const lightUnits = {
  'km/h': 'M.8 0V9M8 2L.8 7.2M4 4.9L8.5 9M11 9V2M11 4Q12.1 2.5 13.8 2.5Q16 2.5 16 4.6V9M16 4Q17.3 2.5 19 2.5Q21.2 2.5 21.2 4.6V9M27.8 0L23.8 10M31 0V9M31 4.5Q32.5 2.5 34.6 2.5Q37.2 2.5 37.2 5.3V9',
  mph: 'M.8 9V2M.8 4Q1.9 2.5 3.6 2.5Q5.8 2.5 5.8 4.6V9M5.8 4Q7.1 2.5 8.8 2.5Q11 2.5 11 4.6V9M14.6 11V2M14.6 4Q15.9 2.5 18 2.5Q21.2 2.5 21.2 5.5Q21.2 8.6 18 8.6Q15.9 8.6 14.6 7M24.8 0V9M24.8 4.5Q26.3 2.5 28.4 2.5Q31.2 2.5 31.2 5.3V9',
}
export function unitLabel(ctx, unit, cx, top, color, light) {
  ctx.save()
  ctx.fillStyle = color
  ctx.translate(cx - (unit === 'mph' ? 16 : 19), top)
  const face = light ? lightUnits : units
  const outline = path(face[unit] || face['km/h'])
  ctx.lineWidth = light ? 2.25 : 1.3
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(0, 0, 6, .65)'
  ctx.stroke(outline)
  if (light) {
    ctx.strokeStyle = color
    ctx.lineWidth = 1.22
    ctx.stroke(outline)
  } else {
    ctx.fill(outline, 'evenodd')
  }
  ctx.restore()
}
