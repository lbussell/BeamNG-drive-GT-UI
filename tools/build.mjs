import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { zipSync } from 'fflate'
import { writeScreenshots } from './screenshots.mjs'
import { gitVersion } from './version.mjs'

globalThis.Path2D = Path2D

// Each src/<game>/mod.mjs describes one independently installable HUD.
const { positionals: [game = 'gt4'], values } = parseArgs({
  allowPositionals: true, options: { screenshots: { type: 'boolean' } },
})
if (!/^[a-z][a-z0-9]*$/.test(game)) throw new Error('Expected a game ID such as gt4')
const { apps, paint, sample, catalog, layouts, viewport, previewWidths = {} } = await import(`../src/${game}/mod.mjs`)
const label = game.toUpperCase()
const root = fileURLToPath(new URL('../', import.meta.url))
const source = join(root, 'src', game)
const out = join(root, 'dist', game + 'hud')
const { version } = gitVersion(root)
const cap = key => key[0].toUpperCase() + key.slice(1)
const directive = key => game + cap(key)
const percent = n => Number((n * 100).toFixed(4)) + '%'

// BeamNG uses background-position semantics for percentage coordinates.
function placement(key, x = catalog[key][2], y = catalog[key][3]) {
  const { width, height } = apps[key]
  return {
    width: percent(width / viewport.width), height: percent(height / viewport.height),
    left: percent(x / (viewport.width - width)), top: percent(y / (viewport.height - height)),
  }
}

function entryPoint(key) {
  return `angular.module('beamng.apps').directive('${directive(key)}', [function () {
  return {
    restrict: 'EA',
    replace: true,
    template: '<canvas role="img" aria-label="${label} ${catalog[key][0]}" style="display:block;width:100%;height:100%;pointer-events:none"></canvas>',
    link: function (scope, element) {
      const url = new URL((window.__bngHttpBase || '') + '/ui/${game}/hud.js', document.baseURI)
      import(url.href).then(hud => hud.mount('${key}', scope, element[0]))
        .catch(error => console.error('[${label} ${key}]', error))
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
  const factor = Math.min(690 / (previewWidths[key] ?? app.width), 276 / app.height)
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

// Keep the game's folder structure intact and leave tests and tooling out of the ZIP.
for (const file of readdirSync(source, { recursive: true }).sort()) {
  const path = file.replaceAll('\\', '/')
  if (/^(lua|scripts|ui)\/.*\.(lua|js)$/.test(path)) add(path, readFileSync(join(source, file)))
}

const gallery = {}
for (const [key, [title, description]] of Object.entries(catalog)) {
  const id = directive(key)
  const slug = key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())
  const tag = game + '-' + slug
  const dir = 'ui/modules/apps/' + label + cap(key) + '/'
  const racing = apps[key].race
  add(dir + 'app.json', json({
    name: label + ' ' + title,
    author: label + ' HUD', version, description,
    types: ['ui.apps.categories.' + (racing ? 'racing' : 'vehicle_info')],
    category: racing ? 'Gameplay' : 'Dashboard', interactive: 'no',
    directive: id, domElement: '<' + tag + '></' + tag + '>',
    css: placement(key), preserveAspectRatio: true,
  }))
  add(dir + 'app.js', entryPoint(key))
  gallery[slug] = preview(key)
  add(dir + 'app.png', gallery[slug])
}

for (const [name, entries] of Object.entries(layouts)) {
  const layoutApps = entries.map(entry => {
    const [key, x, y] = Array.isArray(entry) ? entry : [entry]
    return { appName: directive(key), placement: placement(key, x, y) }
  })
  add(`settings/ui_apps/originalLayouts/${game}/${game}${name}.uilayout.json`,
    json({ title: label + ' ' + name, type: 'freeroam', version: 1, apps: layoutApps }))
}

const target = out + '.zip'
writeFileSync(target, zipSync(archive, { level: 9, mtime: new Date(2025, 0, 1) }))
console.log('Built ' + relative(root, target) + ' ' + version + ' with ' + Object.keys(catalog).length + ' apps and ' + Object.keys(layouts).length + ' layouts.')

if (values.screenshots) await writeScreenshots(join(root, 'screenshots', game), gallery)
