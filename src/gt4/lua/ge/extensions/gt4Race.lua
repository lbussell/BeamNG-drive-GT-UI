-- Keep only a weak reference: a finished race must not keep its mission alive.
local M = {}
local active = setmetatable({}, {__mode = "v"})
local last, legacyStart, elapsed = nil, nil, 0

local function millis(seconds)
  if seconds and seconds > 0 then return math.floor(seconds * 1000 + .5) end
end

local function send(data)
  last = data
  guihooks.trigger("GT4Race", data or {})
end

local function clear()
  active.race = nil
  legacyStart = nil
  if last then send(nil) end
end

local function refresh()
  local race = active.race
  if not race or not race.started then return clear() end
  local state = race.states[be:getPlayerVehicleID(0)]
  -- An abort hook can also be for another participant. Keep following the
  -- race when leaving the car so switching back can restore the active lap.
  if not state or (state.active == false and not state.complete) then
    if last then send(nil) end
    return
  end

  local lap = (state.currentLap or 0) + 1
  local rank = state.placement
  if not rank or rank <= 0 then rank = nil end
  local times = state.historicTimes or {}
  local count = #times
  local total = race.lapCount
  -- Hotlapping uses a 1000-lap sentinel for an open-ended session.
  if total == 1000 and race.useHotlappingApp then total = nil end
  if last and last.lap == lap and last.total == total and last.position == rank and last.count == count then return end
  local hotlaps = race.useHotlappingApp and core_hotlapping and core_hotlapping.getTimeInfoRaw
    and core_hotlapping.getTimeInfoRaw()
  local best, previous
  for i, row in ipairs(times) do
    local skipped = hotlaps and hotlaps[i] and hotlaps[i].skipped
    if not skipped and not row.skipped and not row.invalid then
      local duration = millis(row.duration or row.lapTime)
      if duration then
        previous = duration
        best = math.min(best or duration, duration)
      end
    end
  end
  send({position = rank, lap = lap, total = total, last = previous, best = best, count = count})
end

local function observe(event)
  local race = event and event.race
  if not race or not race.states or not race.states[be:getPlayerVehicleID(0)] then return end
  if active.race ~= race then last = nil end
  legacyStart = nil
  active.race = race
  refresh()
end

local function onUpdate(dtReal)
  if legacyStart or (not active.race and not last) then return end
  elapsed = elapsed + dtReal
  if elapsed >= .08 then
    elapsed = 0
    refresh()
  end
end

local function request()
  if last then guihooks.trigger("GT4Race", last) end
end

local function onRaceAborted(event)
  if event and event.race == active.race then refresh() end
end

local function onAnyMissionChanged(state)
  if state == "stopped" then clear() end
end

-- Legacy waypoint scenarios report cumulative seconds and do not fire a
-- separate onRaceLap for the final crossing.
local function onRaceStart()
  local scenario = scenario_scenarios and scenario_scenarios.getScenario()
  if not scenario or not scenario.lapCount or active.race then return end
  legacyStart = 0
  send({lap = 1, total = scenario.lapCount > 0 and scenario.lapCount or nil})
end

local function legacyLap(time, nextLap)
  if not legacyStart or not time or time <= legacyStart then return end
  local duration = millis(time - legacyStart)
  legacyStart = time
  send({lap = nextLap or last.lap, total = last.total, last = duration,
    best = math.min(last.best or duration, duration)})
end

local function onRaceLap(event)
  if legacyStart and event and event.vehicleId == be:getPlayerVehicleID(0) then
    legacyLap(event.time, event.lap + 1)
  end
end

local function onRaceResult(event)
  if legacyStart and event and last.total == last.lap then legacyLap(event.finalTime) end
end

local function onScenarioChange(scenario)
  if legacyStart and (not scenario or scenario.state == "pre-start") then clear() end
end

M.request = request
M.onRaceStarted = observe
M.onRacePathnodeReached = observe
M.onRaceComplete = observe
M.onRaceAborted = onRaceAborted
M.onAnyMissionChanged = onAnyMissionChanged
M.onRaceStart = onRaceStart
M.onRaceLap = onRaceLap
M.onRaceResult = onRaceResult
M.onScenarioChange = onScenarioChange
M.onClientEndMission = clear
M.onUpdate = onUpdate
return M
