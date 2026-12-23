-- Exercise the actual BeamNG Lua entry points with a deterministic game clock.
local carId = 42
local sent, raceData
be = {getPlayerVehicleID = function() return carId end}
guihooks = {
  queueStream = function(name, data) assert(name == "gt4Vehicle"); sent = data end,
  trigger = function(name, data) assert(name == "GT4Race"); raceData = data end
}
local subscribed = true
streams = {willSend = function(name) return name == "gt4Vehicle" and subscribed end}
playerInfo = {firstPlayerSeated = true}
electrics = {values = {airspeed = 0, brake = 0, gearIndex = 0, maxrpm = 6600}}
wheels = {wheels = {}}
v = {data = {nodes = {}}}
local tanks = {}
energyStorage = {getStorages = function() return tanks end}
powertrain = {getDevice = function(name)
  assert(name == "gearbox")
  return {children = {{cumulativeGearRatio = 4.08}}, gearRatios = {3.32, 1.9, 1.31, 1, .84}}
end}
for i, corner in ipairs({"RR", "FL", "RL", "FR"}) do
  local key = i - 1
  v.data.nodes[key] = {pos = {x = corner:sub(2) == "L" and .8 or -.8, y = corner:sub(1, 1) == "F" and -1.3 or 1.3}}
  wheels.wheels[key] = {name = "nonstandard" .. key, downForce = 3500, node1 = key, radius = .32}
end

local vehicle = dofile("src/gt4/lua/vehicle/extensions/gt4Telemetry.lua")
vehicle.onExtensionLoaded()
vehicle.updateGFX(.1)
assert(sent.nitrous == nil and sent.suggested == nil)
assert(sent.tires.FL.heat == 0 and sent.tires.FR.heat == 0)
tanks = {
  {type = "n2oTank", energyCapacity = 10, storedEnergy = 5},
  {type = "n2oTank", energyCapacity = 40, storedEnergy = 5},
  {type = "fuelTank", energyCapacity = 200, storedEnergy = 150}
}
electrics.values = {airspeed = 24, brake = .8, gearIndex = 4, maxrpm = 6600}
for i = 1, 470 do vehicle.updateGFX(.1) end
assert(sent.nitrous == .2 and sent.suggested == 3)
assert(sent.tires.FL.heat == 2)
wheels.wheels[0].lastSlip = 18
wheels.wheels[1].isTireDeflated = true
wheels.wheels[2].isBroken = true
for i = 1, 110 do vehicle.updateGFX(.1) end
assert(sent.tires.RR.heat == 5 and sent.tires.RR.wear > sent.tires.FR.wear)
assert(sent.tires.FL.flat and sent.tires.RL.broken)
electrics.values.brake = 0
vehicle.onReset()
vehicle.updateGFX(.1)
assert(sent.suggested == nil and sent.tires.RR.wear == 0 and sent.tires.RR.heat == 0)
subscribed, sent = false, nil
vehicle.updateGFX(1)
assert(not sent)
print("Vehicle telemetry passed")

local race = dofile("src/gt4/lua/ge/extensions/gt4Race.lua")
local state = {active = true, placement = 4, currentLap = 0, historicTimes = {}}
local session = {states = {[carId] = state}, started = true, lapCount = 3}
race.onRaceStarted({race = session})
assert(raceData.position == 4 and raceData.lap == 1 and raceData.total == 3)
state.placement = 2
race.onUpdate(.1)
assert(raceData.position == 2)
carId = 51
race.onUpdate(.1)
assert(not next(raceData))
carId = 42
race.onUpdate(.1)
assert(raceData.position == 2)
state.historicTimes = {{duration = 80.292}, {duration = 87.107}}
state.currentLap = 2
race.onRacePathnodeReached({race = session})
assert(raceData.best == 80292 and raceData.last == 87107 and raceData.lap == 3)
raceData = nil
race.request()
assert(raceData.position == 2)
state.historicTimes[3] = {lapTime = 78.008}
race.onRaceComplete({race = session})
assert(raceData.best == 78008 and raceData.last == 78008)
session.started = false
race.onUpdate(.1)
assert(not next(raceData))
raceData = nil
race.request()
assert(not raceData)
session.started, session.lapCount, session.useHotlappingApp = true, 1000, true
core_hotlapping = {getTimeInfoRaw = function() return {{}, {}, {skipped = true}} end}
race.onRaceStarted({race = session})
assert(not raceData.total and raceData.best == 80292 and raceData.last == 87107)
-- A rival's abort must not clear the player's session.
race.onRaceAborted({race = session})
assert(raceData.position == 2)
state.active = false
race.onRaceAborted({race = session})
assert(not next(raceData))
session.started = false
race.onUpdate(.1)
scenario_scenarios = {getScenario = function() return {lapCount = 2} end}
race.onRaceStart()
race.onRaceLap({vehicleId = 17, time = 10, lap = 1})
assert(raceData.lap == 1)
race.onRaceLap({vehicleId = carId, time = 65.235, lap = 1})
assert(raceData.lap == 2 and raceData.last == 65235)
race.onRaceResult({finalTime = 131.004})
assert(raceData.best == 65235 and raceData.last == 65769)
race.onScenarioChange(nil)
assert(not next(raceData))
print("Race telemetry passed")
