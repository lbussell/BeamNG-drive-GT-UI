import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { unzipSync, strFromU8 } from 'fflate'
import { loadImage } from '@napi-rs/canvas'
import { apps } from '../ui/gt4/apps.js'
import { gitVersion } from '../../../tools/version.mjs'

const zip = unzipSync(readFileSync('dist/gt4hud.zip'))
const files = Object.keys(zip)
const manifests = files.filter(path => path.endsWith('/app.json'))
const json = path => JSON.parse(strFromU8(zip[path]))
const names = new Set(manifests.map(path => json(path).directive))

test('all app manifests carry the Git version of this build', () => {
  const expected = process.env.HUD_RELEASE_TAG?.replace(/^[vV]/, '') ?? gitVersion(process.cwd()).version
  for (const path of manifests) assert.equal(json(path).version, expected, path)
})

test('ZIP is rooted at the game directories and contains the runtime only', () => {
  for (const path of files) {
    assert.match(path, /^(ui|lua|scripts|settings)\//)
    assert.ok(!path.includes('..') && !path.includes('\\'))
    if (/^ui\/gt4|^lua\/|^scripts\//.test(path)) {
      assert.ok(readFileSync(new URL('../' + path, import.meta.url)).equals(zip[path]))
    }
  }
  for (const path of ['scripts/gt4hud/modScript.lua', 'lua/ge/extensions/gt4Race.lua',
    'lua/vehicle/extensions/gt4Telemetry.lua', 'ui/gt4/hud.js']) assert.ok(zip[path], path)
})

test('nine independent app registrations match their metadata and selector images', async () => {
  assert.equal(manifests.length, 9)
  assert.equal(names.size, 9)
  for (const path of manifests) {
    const app = json(path)
    const dir = path.slice(0, -'app.json'.length)
    const js = strFromU8(zip[dir + 'app.js'])
    const image = await loadImage(Buffer.from(zip[dir + 'app.png']))
    assert.deepEqual([image.width, image.height], [750, 360])
    assert.match(app.name, /^GT4 /)
    assert.equal(app.preserveAspectRatio, true)
    const tag = app.directive.replace(/[A-Z]/g, c => '-' + c.toLowerCase())
    assert.equal(app.domElement, '<' + tag + '></' + tag + '>')
    let directive
    const angular = {
      module(moduleName) {
        assert.equal(moduleName, 'beamng.apps')
        return { directive(name, factory) {
          assert.equal(name, app.directive)
          directive = factory.at(-1)()
        } }
      },
    }
    runInNewContext(js, { angular })
    assert.match(directive.template, /canvas role="img"/)
    assert.equal(typeof directive.link, 'function')
    const key = js.match(/hud\.mount\('([^']+)'/)[1]
    assert.ok(apps[key])
    assert.equal('gt4' + key[0].toUpperCase() + key.slice(1), app.directive)
  }
})

test('optional layouts keep all nine apps reachable and inside the viewport', () => {
  const layouts = files.filter(path => path.endsWith('.uilayout.json'))
  assert.equal(layouts.length, 2)
  const combined = new Set()
  for (const path of layouts) {
    assert.ok(path.startsWith('settings/ui_apps/originalLayouts/gt4/'))
    const layout = json(path)
    assert.equal(layout.type, 'freeroam')
    const chase = layout.title === 'GT4 Chase'
    assert.equal(layout.apps.length, chase ? 8 : 5)
    assert.ok(layout.apps.some(a => a.appName === (chase ? 'gt4Digital' : 'gt4Analog')))
    for (const { appName, placement } of layout.apps) {
      assert.ok(names.has(appName), appName)
      combined.add(appName)
      for (const prop of ['width', 'height', 'top', 'left']) {
        const value = placement[prop]
        assert.match(value, /^\d+(\.\d+)?%$/)
        assert.ok(parseFloat(value) > 0 && parseFloat(value) <= 100)
      }
    }
  }
  assert.deepEqual(combined, names)
})
