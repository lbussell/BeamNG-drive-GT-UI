import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { mount } from '../src/ui/gt4/hud.js'

globalThis.Path2D = Path2D
globalThis.document = { createElement: () => createCanvas(1, 1) }
globalThis.window = { devicePixelRatio: 2 }

async function fixture(name) {
  const commands = [], streams = new Set(), handlers = new Map()
  let label, resize, observing = false, unit = 'mph'
  globalThis.UiUnits = { speed: () => ({ unit }) }
  globalThis.bngApi = {
    engineLua: code => commands.push(code),
    activeObjectLua: code => commands.push(code),
  }
  globalThis.StreamsManager = {
    add: keys => keys.forEach(key => streams.add(key)),
    remove: keys => keys.forEach(key => streams.delete(key)),
  }
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = callback }
    observe() { observing = true }
    disconnect() { observing = false }
  }
  const scope = { $on: (event, handler) => handlers.set(event, handler) }
  const canvas = createCanvas(300, 150)
  canvas.setAttribute = (name, value) => {
    assert.equal(name, 'aria-label')
    label = value
  }
  const emit = (name, data) => handlers.get(name)({ name }, data)
  await mount(name, scope, canvas)
  return {
    emit, streams, canvas, commands,
    label: () => label,
    resize: (width, height) => resize([{ contentRect: { width, height } }]),
    setUnits: value => { unit = value; emit('SettingsChanged') },
    dispose() {
      assert.ok(observing)
      emit('$destroy')
      assert.equal(observing, false)
      assert.equal(streams.size, 0)
    },
  }
}

test('a mounted app combines partial streams and drops stale readings on vehicle change', async () => {
  const hud = await fixture('digital')
  assert.deepEqual(hud.streams, new Set(['electrics', 'engineInfo', 'gt4Vehicle']))
  hud.resize(540, 168)
  hud.resize(0, 0)
  assert.equal(hud.canvas.width, 1080)
  assert.equal(hud.canvas.height, 336)
  hud.emit('streamsUpdate', { electrics: { wheelspeed: 20, gear: 3, rpm: 4950 } })
  hud.emit('streamsUpdate', { engineInfo: [800, 5100] })
  hud.emit('streamsUpdate', { gt4Vehicle: { suggested: 2 } })
  assert.equal(hud.label(), '45 mph, gear 3, 4950 RPM, shift light, suggested gear 2')
  hud.setUnits('km/h')
  assert.match(hud.label(), /^72 km\/h/)
  hud.emit('VehicleChange')
  assert.equal(hud.label(), '0 km/h, gear N, 0 RPM')
  assert.equal(hud.commands.length, 2)
  hud.dispose()
})

test('race apps request a snapshot and drop the results when the session ends', async () => {
  const hud = await fixture('lapTimes')
  assert.equal(hud.streams.size, 0)
  assert.match(hud.commands[0], /gt4Race.request/)
  hud.emit('GT4Race', { lap: 3, best: 70123, last: 75001 })
  assert.equal(hud.label(), "Best Lap 1'10.123, Last Lap 1'15.001")
  hud.emit('GT4Race', {})
  assert.equal(hud.label(), "Best Lap -'--.---, Last Lap -'--.---")
  hud.dispose()
})

test('a slow icon load cannot revive a removed app', async () => {
  const scope = {}
  const ready = mount('analog', scope, null)
  scope.$$destroyed = true
  await assert.doesNotReject(ready)
})

test('the analog gauges also work when game fonts are unavailable', async () => {
  const hud = await fixture('analog')
  hud.emit('streamsUpdate', { electrics: { wheelspeed: 20, rpm: 3500, gear: 3 } })
  assert.match(hud.label(), /^45 mph, gear 3, 3500 RPM/)
  hud.dispose()
})

test('warning changes alone repaint the analog panel at idle', async () => {
  const hud = await fixture('analog')
  hud.resize(368, 95)
  const red = x => hud.canvas.getContext('2d').getImageData(x, 166, 1, 1).data[0]
  for (const [key, x, label] of [['hazard_enabled', 52, 'warning'], ['parkingbrake', 100, 'brake warning'], ['oil', 625, 'oil warning']]) {
    hud.emit('streamsUpdate', { electrics: { [key]: 1 } })
    assert.ok(hud.label().includes(label))
    assert.ok(red(x) > 180)
    hud.emit('streamsUpdate', { electrics: { [key]: 0 } })
    assert.equal(red(x), 0)
  }
  hud.dispose()
})
