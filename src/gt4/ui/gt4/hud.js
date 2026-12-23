import { apps, paint } from './apps.js'
import { raceEvents, raceUpdate } from './race.js'
import { vehicleData } from './vehicle.js'

// Each app owns exactly its own subscriptions. Vehicle streams can arrive on
// separate frames, especially the slower tire, nitrous and gear information.
export async function mount(name, scope, canvas) {
  const app = apps[name]
  if (app.prepare) await app.prepare()
  if (scope.$$destroyed) return
  const ctx = canvas.getContext('2d')
  const layers = new Map()
  let streams = {}
  let state = {}
  let lastLabel, lastPaintKey

  function render(force = false) {
    const label = app.label(state)
    if (label !== lastLabel) {
      lastLabel = label
      canvas.setAttribute('aria-label', label)
    }
    // The segmented tachometer changes less often than the RPM reading.
    // A change in redline or a bar crossing a cell boundary can do the reverse.
    const key = app.paintKey?.(state, label) ?? label
    if (!force && key === lastPaintKey) return
    lastPaintKey = key
    paint(ctx, app, state, layers)
  }

  function updateVehicle() {
    state = vehicleData(streams, UiUnits.speed(1)?.unit)
    render()
  }

  function resetVehicle() {
    streams = {}
    if (app.streams.includes('gt4Vehicle')) {
      bngApi.activeObjectLua('if not extensions.isExtensionLoaded("gt4Telemetry") then extensions.load("gt4Telemetry") end')
    }
    updateVehicle()
  }

  function updateRace(event, data) {
    const next = raceUpdate(state, event.name, data)
    if (state === next) return
    state = next
    render()
  }

  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    if (width <= 0 || height <= 0) return
    canvas.width = Math.max(1, Math.round(width * window.devicePixelRatio))
    canvas.height = Math.max(1, Math.round(height * window.devicePixelRatio))
    render(true)
  })
  observer.observe(canvas)

  if (app.streams.length) StreamsManager.add(app.streams)
  scope.$on('$destroy', () => {
    observer.disconnect()
    layers.clear()
    if (app.streams.length) StreamsManager.remove(app.streams)
  })

  if (app.race) {
    for (const event of raceEvents) scope.$on(event, updateRace)
    bngApi.engineLua('if gt4Race then gt4Race.request() end')
    render()
  } else {
    scope.$on('streamsUpdate', (event, data) => {
      let updated = false
      for (const key of app.streams) {
        if (data[key] != null) {
          streams[key] = data[key]
          updated = true
        }
      }
      if (updated) updateVehicle()
    })
    for (const event of ['VehicleChange', 'VehicleFocusChanged', 'VehicleReset']) {
      scope.$on(event, resetVehicle)
    }
    scope.$on('SettingsChanged', updateVehicle)
    resetVehicle()
  }
}
