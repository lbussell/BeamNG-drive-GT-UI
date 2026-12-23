import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { zipSync } from 'fflate'
import { apps, paint } from '../src/ui/gt4/apps.js'
import { sample } from './sample.mjs'

globalThis.Path2D = Path2D
const root = fileURLToPath(new URL('../', import.meta.url))
const out = join(root, 'dist/gt4hud')
const { version } = JSON.parse(readFileSync(join(root, 'package.json')))
const catalog = {
  position: ['Position', 'Your current position in a race.', 35, 14],
  lap: ['Lap', 'Current lap and total laps.', 156, 14],
  lapTimes: ['Lap Times', 'Best and last completed laps to the millisecond.', 1048, 10],
  pedals: ['Pedals', 'Brake and throttle input bars.', 42, 597],
  tires: ['Tires', 'Estimated tire heat and wear, plus puncture and wheel damage indicators.', 96, 597],
  fuel: ['Fuel and Warnings', 'Fuel, optional nitrous, driving aids, brake and oil warnings.', 168, 627],
  gForce: ['G-Meter', 'Lateral acceleration from −2 to +2 G.', 450, 652],
  digital: ['Digital Gauges', 'Speed, gear, segmented tachometer, shift light and downshift suggestion.', 969, 626],
  analog: ['Analog Gauges', 'Twin dials with fuel, warnings, pedals, gear, speed, odometer, lateral G and optional boost.', (1280 - apps.analog.width) / 2, 515],
}
const cap = key => key[0].toUpperCase() + key.slice(1)
const directive = key => 'gt4' + cap(key)
const percent = n => Number((n * 100).toFixed(4)) + '%'

// BeamNG uses background-position semantics for percentage coordinates.
function placement(key, x = catalog[key][2], y = catalog[key][3]) {
  const { width, height } = apps[key]
  return {
    width: percent(width / 1280), height: percent(height / 720),
    left: percent(x / (1280 - width)), top: percent(y / (720 - height)),
  }
}

function entryPoint(key) {
  return `angular.module('beamng.apps').directive('${directive(key)}', [function () {
  return {
    restrict: 'EA',
    replace: true,
    template: '<canvas role="img" aria-label="GT4 ${catalog[key][0]}" style="display:block;width:100%;height:100%;pointer-events:none"></canvas>',
    link: function (scope, element) {
      const url = new URL((window.__bngHttpBase || '') + '/ui/gt4/hud.js', document.baseURI)
      import(url.href).then(hud => hud.mount('${key}', scope, element[0]))
        .catch(error => console.error('[GT4 ${key}]', error))
    },
  }
}])
`
}

function preview(key) {
  const canvas = createCanvas(750, 360)
  const ctx = canvas.getContext('2d')
  const background = ctx.createLinearGradient(0, 0, 0, 360)
  background.addColorStop(0, '#465365')
  background.addColorStop(1, '#202633')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 750, 360)
  const app = apps[key]
  // The selector crops the image vertically. Omit the empty boost margin
  // from the preview sizing for the naturally aspirated sample.
  const factor = Math.min(690 / (key === 'analog' ? 670 : app.width), 276 / app.height)
  const face = createCanvas(Math.round(app.width * factor), Math.round(app.height * factor))
  paint(face.getContext('2d'), app, sample[key] || sample.driving)
  ctx.drawImage(face, (750 - face.width) / 2, (360 - face.height) / 2)
  return canvas.toBuffer('image/png')
}

const archive = {}
function add(path, data) {
  const dest = join(out, path)
  mkdirSync(join(dest, '..'), { recursive: true })
  writeFileSync(dest, data)
  archive[path] = typeof data === 'string' ? Buffer.from(data) : data
}
const json = obj => JSON.stringify(obj, null, 2) + '\n'

for (const file of readdirSync(join(root, 'src'), { recursive: true }).sort()) {
  if (/\.(lua|js)$/.test(file)) add(file.replaceAll('\\', '/'), readFileSync(join(root, 'src', file)))
}

for (const [key, [title, description]] of Object.entries(catalog)) {
  const id = directive(key)
  const tag = id.replace(/[A-Z]/g, c => '-' + c.toLowerCase())
  const dir = 'ui/modules/apps/' + id.replace(/^gt/, 'GT') + '/'
  const racing = apps[key].race
  add(dir + 'app.json', json({
    name: 'GT4 ' + title,
    author: 'GT4 HUD', version, description,
    types: ['ui.apps.categories.' + (racing ? 'racing' : 'vehicle_info')],
    category: racing ? 'Gameplay' : 'Dashboard', interactive: 'no',
    directive: id, domElement: '<' + tag + '></' + tag + '>',
    css: placement(key), preserveAspectRatio: true,
  }))
  add(dir + 'app.js', entryPoint(key))
  add(dir + 'app.png', preview(key))
}

function layout(name, instruments) {
  const entries = ['position', 'lap', 'lapTimes', ...instruments]
  const apps = entries.map(entry => {
    const [key, x, y] = Array.isArray(entry) ? entry : [entry]
    return { appName: directive(key), placement: placement(key, x, y) }
  })
  add('settings/ui_apps/originalLayouts/gt4/gt4' + name + '.uilayout.json',
    json({ title: 'GT4 ' + name, type: 'freeroam', version: 1, apps }))
}
layout('Chase', ['pedals', 'tires', 'fuel', 'gForce', 'digital'])
layout('Bumper', [['tires', 191, 594], 'analog'])

const target = join(root, 'dist/gt4hud.zip')
writeFileSync(target, zipSync(archive, { level: 9, mtime: new Date(2025, 0, 1) }))
console.log('Built ' + relative(root, target) + ' with ' + Object.keys(catalog).length + ' apps and two layouts.')
