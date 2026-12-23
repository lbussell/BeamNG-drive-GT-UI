import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { apps, paint } from '../src/ui/gt4/apps.js'
import { sample } from '../tools/sample.mjs'

globalThis.Path2D = Path2D
globalThis.document = { createElement: () => createCanvas(1, 1) }

test('all apps paint on transparent canvases with room around the outer edges', () => {
  for (const [key, app] of Object.entries(apps)) {
    for (const [sx, sy] of [[1, 1], [1.5, 2], [2, 1.25]]) {
      const width = Math.round(app.width * sx), height = Math.round(app.height * sy)
      const ctx = createCanvas(width, height).getContext('2d')
      paint(ctx, app, sample[key] || sample.driving, new Map())
      const { data } = ctx.getImageData(0, 0, width, height)
      let drawn = 0
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 50) continue
        const offset = i >> 2
        if (offset < width || offset >= width * (height - 1)
          || offset % width === 0 || offset % width === width - 1) assert.fail(key + ' clipped')
        drawn++
      }
      assert.ok(drawn > .04 * width * height, key + ' drew too little')
      assert.ok(drawn < .8 * width * height, key + ' lost its transparency')
    }
  }
})

test('a turbo adds its own dial without changing either main dial', () => {
  const app = apps.analog
  const ctx = createCanvas(app.width, app.height).getContext('2d')
  const layers = new Map()
  const drive = { ...sample.driving }
  paint(ctx, app, drive, layers)
  const main = () => ctx.getImageData(0, 0, 628, app.height).data
  // The oil lamp below the boost dial is present on every vehicle.
  const boost = () => ctx.getImageData(628, 0, 108, 140).data
  const before = main()
  assert.ok(!boost().some(Boolean))
  paint(ctx, app, { ...drive, boost: .6 }, layers)
  assert.deepEqual(main(), before)
  assert.ok(boost().some(Boolean))
  const face = layers.get('dials')
  paint(ctx, app, { ...drive, boost: -.3, rpm: 2500 }, layers)
  assert.equal(face, layers.get('dials'))
  assert.notDeepEqual(main(), before)
  paint(ctx, app, { ...drive, boost: -.3, unit: 'mph', redline: 6350 }, layers)
  assert.notEqual(face, layers.get('dials'))
})

// Read the actual raster at four pixels per dial unit, including half-pixel
// positions on the fuel and pedal bars. Coordinates start at the main cluster.
function analogPixels(overrides) {
  const app = apps.analog
  const width = 4 * app.width, height = 4 * app.height
  const ctx = createCanvas(width, height).getContext('2d')
  paint(ctx, app, { ...sample.driving, ...overrides }, new Map())
  const { data } = ctx.getImageData(0, 0, width, height)
  const offset = app.width / 2 - 280
  return (x, y, channel = 3) => data[(Math.floor(4 * y) * width + Math.floor(4 * (x + offset))) * 4 + channel]
}

test('rim highlights fade down both sides of the speed, RPM and boost dials', () => {
  const pixel = analogPixels({ boost: .35 })
  for (const [cx, cy, radius] of [[127, 112, 96], [433, 112, 96], [582, 94, 35.4]]) {
    for (const side of [-1, 1]) {
      let previous
      for (let i = 0; i <= 10; i++) {
        const dy = radius * (i / 10 - 1)
        const x = cx + side * Math.sqrt(radius ** 2 - dy ** 2)
        const y = cy + dy
        // Sample the highlight over black so the dial's translucent edge
        // doesn't make an almost invisible stroke appear bright.
        const light = pixel(x, y, 0) * pixel(x, y) / 255
        if (i === 0) assert.ok(light > 120)
        else assert.ok(light < previous && previous - light < 25)
        previous = light
      }
      assert.ok(previous < 5)
    }
  }
})

test('fuel cuts and moving pedal edges stay horizontal across curved tracks', () => {
  const pixel = analogPixels({ fuel: 1, brake: .875, throttle: .75 })
  // Both sides of every cut should switch from gap to fill at the same Y.
  for (const top of [53, 60.5, 68, 75.5, 83, 95, 102.5, 110, 117.5, 125]) {
    for (const y of [top, top + 6]) {
      const center = 127 - Math.sqrt(105.5 ** 2 - (112 - y) ** 2)
      const dy = y === top ? .5 : -.5
      for (const x of [center - 2, center + 2]) {
        assert.ok(pixel(x, y + dy) > 245)
        assert.ok(pixel(x, y - dy) < 10)
      }
    }
  }
  for (const [origin, side, level] of [[127, 1, .875], [433, -1, .75]]) {
    for (const y of [48.5, 130.5 - level * 82, 130.5]) {
      const center = origin + side * Math.sqrt(108 ** 2 - (112 - y) ** 2)
      const dy = y === 130.5 ? -.5 : .5
      for (const x of [center - 2, center + 2]) {
        if (y === 48.5) {
          // The empty track is more opaque than the center gradient.
          assert.ok(pixel(x, y + dy) > pixel(x, y - dy) + 50)
        } else {
          assert.ok(pixel(x, y + dy, 0) > 190)
          assert.ok(pixel(x, y - dy, 0) < 20)
        }
      }
    }
  }
})

test('pedal midpoint marks sit inside the tracks and the rising fills cover them', () => {
  const empty = analogPixels({ brake: 0, throttle: 0 })
  const full = analogPixels({ brake: 1, throttle: 1 })
  const y = 89.5
  for (const [origin, side] of [[127, 1], [433, -1]]) {
    const middle = origin + side * Math.sqrt(108 ** 2 - (112 - y) ** 2)
    for (const x of [middle - 1.5, middle + 1.5]) {
      assert.ok(empty(x, y, 1) > 160)
      assert.equal(full(x, y, 1), full(middle, y + 4, 1))
    }
    for (const dx of [-7, -3, 3, 7]) assert.equal(empty(middle + dx, y, 1), 0)
  }
})

test('the fuel pump has an open window and a looped hose clear of the gauge', () => {
  const pixel = analogPixels({ fuel: .5 })
  assert.equal(pixel(0, 87), 0)
  assert.equal(pixel(0, 94), 255)
  for (const x of [6.4, 9.3]) assert.ok(pixel(x, 94) > 245)
  assert.equal(pixel(7.85, 94), 0)
  assert.equal(pixel(13, 92), 0)
  assert.equal(analogPixels({ fuel: null })(0, 94), 0)
})

test('the faces fade to the road without fading out the needles or redline', () => {
  const pixel = analogPixels({ speed: 0, rpm: 0, boost: 0 })
  for (const x of [170, 476]) {
    assert.ok(pixel(x, 74) > 115)
    for (let y = 74; y < 146; y += 6) assert.ok(pixel(x, y + 6) < pixel(x, y))
    assert.equal(pixel(x, 146), 0)
  }
  assert.ok(pixel(594, 85) > pixel(594, 105))
  assert.ok(pixel(594, 105) > pixel(594, 116))
  assert.ok(pixel(67, 152.5, 0) > 170)
  assert.ok(pixel(502, 152, 0) > 155)
})

test('the tach red band spans the entire single-digit scale label', () => {
  // The 8 falls inside the red zone on a 9000 RPM scale with this limiter.
  const pixel = analogPixels({ redline: 8050, rpm: 3000 })
  for (const x of [498, 510]) {
    for (const y of [118.5, 129.5]) {
      assert.ok(pixel(x, y, 0) > 155 && pixel(x, y, 1) < 30, `Missing red behind 8 at ${x},${y}`)
    }
  }
  assert.ok(pixel(504, 124, 1) > 170) // The digit stays in front of the band.
})

test('the shift lamp sits inside the tachometer above the pivot, behind the needle', () => {
  const idle = analogPixels({ rpm: 900, shift: false })
  const lit = analogPixels({ rpm: 17500, shift: true })
  assert.ok(idle(433, 72) > 220)
  assert.ok(idle(433, 72, 0) < 5)
  assert.equal(lit(433, 72, 0), 255)
  assert.equal(lit(246, 55, 0), idle(246, 55, 0)) // No second lamp next to the gear.
  const vertical = analogPixels({ rpm: 18000 * (270 - 174) / 220, shift: false })
  assert.ok(vertical(433, 72, 0) > 170)
})

test('the analog panel shows the triangle and brake on the left and oil on the right', () => {
  const off = analogPixels({ fuel: null })
  const active = analogPixels({ fault: true, brakeWarning: true, oilWarning: true, boost: .7 })
  for (const [x, y] of [[-36, 166], [12, 166], [543, 163]]) {
    assert.ok(off(x, y) > 200)
    assert.equal(off(x, y, 0), 0)
    assert.equal(active(x, y, 0), 255)
  }
  const assist = analogPixels({ assist: true })
  assert.ok(assist(-36, 166, 2) > 240)
  assert.ok(assist(-36, 166, 0) < 200)
})

test('the center fades up and stays separate from both dials and the G-meter', () => {
  const pixel = analogPixels({ rpm: 0, speed: 360, brake: 1, throttle: 1 })
  assert.equal(pixel(247, 39), 0)
  for (let y = 40; y < 100; y += 4) assert.ok(pixel(247, y + 4) > pixel(247, y))
  assert.ok(pixel(280, 141) > 120)
  for (const side of [-1, 1]) {
    // Both bottom corners curve inward before the straight lower edge.
    assert.ok(pixel(280 + side * 56.5, 138) > 120)
    assert.equal(pixel(280 + side * 56.5, 141.5), 0)
    assert.ok(pixel(280 + side * 52, 141.5) > 120)
  }
  for (let y = 142; y < 152; y++) assert.equal(pixel(280, y), 0)
  for (const [x, side] of [[127, 1], [433, -1]]) {
    for (let y = 55; y <= 143; y++) {
      const clear = Math.sqrt(97.9 ** 2 - (112 - y) ** 2)
      assert.equal(pixel(x + side * clear, y), 0)
    }
  }
  for (let x = 127; x <= 433; x++) {
    for (let y = 147; y < 152; y++) assert.equal(pixel(x, y), 0)
  }
})

test('redline and fuel cell boundaries can redraw without an integer reading change', () => {
  for (const [key, before, after] of [
    ['digital', sample.digital, { ...sample.digital, redline: 8500 }],
    ['analog', sample.driving, { ...sample.driving, redline: 17500 }],
    ['fuel', { fuel: .499 }, { fuel: .501 }],
  ]) {
    const app = apps[key]
    assert.equal(app.label(before), app.label(after))
    assert.notEqual(app.paintKey(before, app.label(before)), app.paintKey(after, app.label(after)))
  }
})
