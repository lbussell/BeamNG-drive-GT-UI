-- Extra HUD readings for the seated vehicle. Never write to wheels, parts or electrics.
local M = {}
local elapsed, wheelsByCorner, heat, wear
local abs, min, max = math.abs, math.min, math.max

local function corners()
  local result = {}
  local front, rear = math.huge, -math.huge
  for _, wheel in pairs(wheels.wheels) do
    local node = v.data.nodes[wheel.node1]
    if node then
      front, rear = min(front, node.pos.y), max(rear, node.pos.y)
    end
  end
  for _, wheel in pairs(wheels.wheels) do
    local node = v.data.nodes[wheel.node1]
    local name = wheel.name or ""
    if name:match("^[FR][LR]$") then
      result[name] = wheel
    elseif node then
      -- BeamNG vehicle coordinates use negative Y forward and positive X left.
      local axle = node.pos.y <= (front + rear) / 2 and "F" or "R"
      local corner = axle .. (node.pos.x >= 0 and "L" or "R")
      result[corner] = result[corner] or wheel
    end
  end
  return result
end

local function reset()
  elapsed, wheelsByCorner, heat, wear = 0, corners(), {}, {}
end

local function tireReading(name, wheel, speed, dt)
  -- Stock wheels report brake temperatures but no tread temperature or wear.
  -- Use a visual estimate: rolling load warms slowly, sustained sliding heats
  -- and abrades faster, and a stationary wheel cools back down. Time is sim time.
  local load = min(max(wheel.downForce or 0, 0) / 3500, 2)
  local rolling = min(speed / 24, 1) * min(load, 1)
  local slip = min(abs(wheel.lastSlip or 0) * load, 20)
  local brakes = min(max((wheel.brakeCoreTemperature or 0) - 80, 0) / 500, 1)
  local target = rolling + .35 * brakes + .55 * slip
  local h = heat[name] or 0
  h = min(h + (target - h) * (1 - math.exp(-dt / (target > h and 28 or 68))), 3)
  heat[name] = h
  local abrasion = (speed * load / 240000 + slip / 2400) * max(h, .6)
  wear[name] = min(1, (wear[name] or 0) + dt * abrasion)
  return {
    heat = h < .22 and 0 or h < .56 and 1 or h < 1.4 and 2 or h < 1.8 and 3 or h < 2.25 and 4 or 5,
    wear = math.floor(wear[name] * 100) / 100,
    flat = wheel.isTireDeflated or wheel.isPunctured or false,
    broken = wheel.isBroken or false
  }
end

local function nitrousLevel()
  local stored, capacity = 0, 0
  for _, tank in pairs(energyStorage.getStorages()) do
    if tank.type == "n2oTank" then
      stored = stored + (tank.storedEnergy or 0)
      capacity = capacity + (tank.energyCapacity or 0)
    end
  end
  if capacity > 0 then return min(1, max(0, stored / capacity)) end
end

local function downshift(e, speed)
  local gear = e.gearIndex or 0
  if gear < 2 or (e.brake or 0) < .15 or (e.maxrpm or 0) <= 0 then return end
  local box = powertrain.getDevice("gearbox")
  local output = box and box.children and box.children[1]
  local finalDrive = output and output.cumulativeGearRatio
  local wheel = wheelsByCorner.RL or wheelsByCorner.FL
  local radius = wheel and (wheel.dynamicRadius or wheel.radius)
  if not (finalDrive and radius and radius > 0 and box.gearRatios) then return end
  -- Suggest the lowest safe exit gear for the current road speed under braking.
  local outputRPM = speed * abs(finalDrive) * 30 / (math.pi * radius)
  for i = 1, gear - 1 do
    local ratio = box.gearRatios[i]
    if ratio and ratio > 0 and outputRPM * ratio < e.maxrpm * .78 then return i end
  end
end

local function updateGFX(dt)
  if not playerInfo.firstPlayerSeated then return end
  elapsed = elapsed + dt
  if elapsed < .08 or not streams.willSend("gt4Vehicle") then return end
  local step = min(elapsed, .25)
  elapsed = 0
  local e = electrics.values
  local speed = abs(e.airspeed or e.wheelspeed or 0)
  local tires = {}
  for name, wheel in pairs(wheelsByCorner) do
    tires[name] = tireReading(name, wheel, speed, step)
  end
  guihooks.queueStream("gt4Vehicle", {
    tires = tires,
    nitrous = nitrousLevel(),
    suggested = downshift(e, speed)
  })
end

local function onPlayersChanged(seated)
  if not seated then extensions.unload("gt4Telemetry") end
end

M.onExtensionLoaded = reset
M.onPlayersChanged = onPlayersChanged
M.onReset = reset
M.updateGFX = updateGFX
return M
