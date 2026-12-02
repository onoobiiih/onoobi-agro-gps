--[[
  ONOOBI AGRO GPS PRO — mod FS25 v2.0
  ------------------------------------------------------------------
  Protocolo v2 (o Lua do FS25 roda em sandbox, sem sockets):
    mod  --(telemetry.xml, 10 Hz: máquina, implementos, capacidades, acks)--> ponte --> app
    app  --> ponte --(commands.xml: estado do piloto + fila de comandos com id)--> mod
  Cada comando recebe um ack {id, ok, msg}. O app só mostra uma função como
  ativa quando o estado volta pela telemetria.

  Smart Equipment Recognition: fabricante, modelo, potência, configurações,
  implementos dianteiros/traseiros/rebocados, largura, reservatórios e as
  capacidades (comandos) que cada equipamento realmente oferece.

  Segurança:
    - sem comando novo por 1,5 s com piloto ativo => solta a direção, desliga o
      piloto de velocidade e freia (estado seguro);
    - volante mexido pelo jogador => o piloto se desliga (override manual) até
      o app reengatar;
    - comando "emergency" => freia e segura até ser liberado.

  Toda chamada à API é protegida com pcall e detectada por existência: o que
  não existir na sua versão do jogo aparece no app como "não suportado".
]]

AgroNavPro = {}
AgroNavPro.VERSION = "2.0.0"
AgroNavPro.TELEMETRY_INTERVAL = 100
AgroNavPro.COMMAND_INTERVAL = 80
AgroNavPro.CMD_TIMEOUT = 1500
AgroNavPro.STEER_SIGN = -1          -- inverta para 1 se a direção sair espelhada
AgroNavPro.MAX_STEER_RAD = math.rad(35)
AgroNavPro.OVERRIDE_THRESHOLD = 0.3

local ANP = AgroNavPro
local function log(...) print("[AgroNavPro] " .. string.format(...)) end
local function safe(f, ...) if f == nil then return nil end local ok, a, b, c = pcall(f, ...); if ok then return a, b, c end; return nil end
local function clamp(v, a, b) if v < a then return a elseif v > b then return b end return v end

-- ---------------- JSON ----------------
local function jsonEncode(v)
    local t = type(v)
    if t == "nil" then return "null" elseif t == "boolean" then return v and "true" or "false"
    elseif t == "number" then
        if v ~= v or v == math.huge or v == -math.huge then return "0" end
        if math.floor(v) == v and math.abs(v) < 1e15 then return string.format("%d", v) end
        return string.format("%.4f", v)
    elseif t == "string" then
        return '"' .. v:gsub('[%c"\\]', function(c)
            local m = { ['"'] = '\\"', ['\\'] = '\\\\', ['\n'] = '\\n', ['\r'] = '\\r', ['\t'] = '\\t' }
            return m[c] or string.format("\\u%04x", c:byte())
        end) .. '"'
    elseif t == "table" then
        if #v > 0 or next(v) == nil then
            local out = {}; for i = 1, #v do out[i] = jsonEncode(v[i]) end
            return "[" .. table.concat(out, ",") .. "]"
        end
        local out = {}
        for k, val in pairs(v) do
            local tv = type(val)
            if tv ~= "function" and tv ~= "userdata" and tv ~= "thread" then out[#out + 1] = jsonEncode(tostring(k)) .. ":" .. jsonEncode(val) end
        end
        return "{" .. table.concat(out, ",") .. "}"
    end
    return "null"
end

-- ---------------- ciclo de vida ----------------
function AgroNavPro:loadMap(name)
    self.dir = getUserProfileAppPath() .. "modSettings/FS25_AgroNavPro/"
    createFolder(getUserProfileAppPath() .. "modSettings/"); createFolder(self.dir)
    self.telemetryFile = self.dir .. "telemetry.xml"; self.commandFile = self.dir .. "commands.xml"
    self.telT, self.cmdT, self.seq, self.timeMs = 0, 0, 0, 0
    self.session = string.format("fs25-%d", math.floor((getDate ~= nil and 0 or 0) + math.random(100000, 999999)))
    self.drive = { pilot = false, tx = 0, tz = 0, speed = -1, engage = 0, receivedAt = -1e9, seq = -1 }
    self.override, self.overrideEngage, self.safeStop, self.emergency = false, -1, false, false
    self.lastCmdId = -1; self.acks = {}
    self.hud = { enabled = true, xte = 0, line = 0, head = -1, rec = 0, prec = 0, state = "idle", alert = "", pct = 0 }
    self.fieldCache = {}
    addConsoleCommand("anpHud", "ONOOBI Agro GPS Pro: liga/desliga o monitor da cabine", "consoleToggleHud", self)
    addConsoleCommand("anpStatus", "ONOOBI Agro GPS Pro: estado da telemetria", "consoleStatus", self)
    addConsoleCommand("anpCaps", "ONOOBI Agro GPS Pro: capacidades detectadas no veículo atual", "consoleCaps", self)
    log("v%s carregado. Pasta de troca: %s", self.VERSION, self.dir)
end
function AgroNavPro:deleteMap() removeConsoleCommand("anpHud"); removeConsoleCommand("anpStatus"); removeConsoleCommand("anpCaps") end
function AgroNavPro:consoleToggleHud() self.hud.enabled = not self.hud.enabled; return "HUD: " .. tostring(self.hud.enabled) end
function AgroNavPro:consoleStatus()
    return string.format("seq=%d piloto=%s override=%s seguro=%s emergencia=%s idadeCmd=%dms ultimoCmd=%d", self.seq, tostring(self.drive.pilot), tostring(self.override), tostring(self.safeStop), tostring(self.emergency), self.timeMs - self.drive.receivedAt, self.lastCmdId)
end
function AgroNavPro:consoleCaps()
    local v = self:getVehicle(); if v == nil then return "Entre em um veículo." end
    local d = self:describe(v, "vehicle", nil, nil); local s = "Veículo: " .. table.concat(d.caps, ", ")
    for _, i in ipairs(self:collectImplements(v)) do s = s .. "\n" .. tostring(i.desc.name) .. ": " .. table.concat(i.desc.caps, ", ") end
    return s
end

function AgroNavPro:getVehicle()
    local v = nil
    if g_localPlayer ~= nil and g_localPlayer.getCurrentVehicle ~= nil then v = safe(g_localPlayer.getCurrentVehicle, g_localPlayer) end
    if v == nil and g_currentMission ~= nil then v = g_currentMission.controlledVehicle end
    return v
end

function AgroNavPro:update(dt)
    self.timeMs = self.timeMs + dt; self.telT = self.telT + dt; self.cmdT = self.cmdT + dt
    if self.cmdT >= self.COMMAND_INTERVAL then
        self.cmdT = 0
        local ok, err = pcall(self.readCommands, self)
        if not ok and not self.warnedCmd then self.warnedCmd = true; log("erro lendo comandos: %s", tostring(err)) end
    end
    -- estado seguro: piloto ativo sem comando novo
    if self.drive.pilot and (self.timeMs - self.drive.receivedAt) > self.CMD_TIMEOUT and not self.safeStop then
        self.safeStop = true
        local v = self:getVehicle()
        if v ~= nil and v.setCruiseControlState ~= nil then safe(v.setCruiseControlState, v, Drivable.CRUISECONTROL_STATE_OFF) end
        log("conexão com o app perdida: piloto liberado e velocidade desligada (estado seguro)")
    end
    if self.telT >= self.TELEMETRY_INTERVAL then
        self.telT = 0
        local ok, err = pcall(self.writeTelemetry, self)
        if not ok and not self.warnedTel then self.warnedTel = true; log("erro na telemetria: %s", tostring(err)) end
    end
end


-- ---------------- integrações com mods de tração e pneus ----------------
-- O FS25 base não tem 4x4 comutável, bloqueios de diferencial nem pressão de
-- pneus. Quando um mod que oferece isso está no veículo, o app usa por aqui.
-- Os nomes abaixo seguem o VehicleControlAddon (VCA); ajuste se o seu mod usar outros.
AgroNavPro.ADAPTERS = {
    traction = {
        name = "VehicleControlAddon",
        detect = function(v) return v.vcaSetState ~= nil end,
        keys = { fourWD = "diffLockAWD", diffFront = "diffLockFront", diffRear = "diffLockBack" },
        get = function(v, key) local sp = v.spec_vca; if sp == nil then return nil end; local x = sp[key]; if x == nil then x = sp["vca" .. key:sub(1, 1):upper() .. key:sub(2)] end; return x end,
        set = function(v, key, val) v:vcaSetState(key, val) end
    },
    tires = {
        name = "pressão de pneus",
        detect = function(v) return v.setTirePressure ~= nil or (v.spec_tirePressure ~= nil and v.spec_tirePressure.setPressure ~= nil) end,
        bar = { road = 2.2, field = 1.0 },
        get = function(v)
            if v.getTirePressure ~= nil then local p = v:getTirePressure(); if type(p) == "number" then return p end end
            local sp = v.spec_tirePressure; return sp and (sp.pressure or sp.currentPressure)
        end,
        set = function(v, bar) if v.setTirePressure ~= nil then v:setTirePressure(bar) else v.spec_tirePressure:setPressure(bar) end end
    }
}

-- ---------------- Smart Equipment Recognition ----------------
local function headingOf(node) local dx, _, dz = localDirectionToWorld(node, 0, 0, 1); return math.atan2(dx, dz) end

local function storeInfo(o)
    local info = { name = safe(o.getFullName, o) or "Equipamento" }
    local item = g_storeManager ~= nil and safe(g_storeManager.getItemByXMLFilename, g_storeManager, o.configFileName) or nil
    if item == nil then return info, nil end
    info.model = item.name; info.category = item.categoryName; info.mod = item.customEnvironment; info.dlc = item.dlcTitle
    info.image = item.imageFilename; info.price = item.price
    if item.brandIndex ~= nil and g_brandManager ~= nil then
        local b = safe(g_brandManager.getBrandByIndex, g_brandManager, item.brandIndex)
        if b ~= nil then info.brand = b.title or b.name end
    end
    if item.specs == nil and StoreItemUtil ~= nil and StoreItemUtil.loadSpecsFromXML ~= nil then safe(StoreItemUtil.loadSpecsFromXML, item) end
    if type(item.specs) == "table" then
        local specs = {}
        for k, val in pairs(item.specs) do
            if type(val) == "number" or type(val) == "string" or type(val) == "boolean" then specs[k] = val
            elseif type(val) == "table" then
                for k2, v2 in pairs(val) do if type(v2) == "number" or type(v2) == "string" then specs[k .. "." .. tostring(k2)] = v2 end end
            end
        end
        info.specs = specs
        if type(item.specs.power) == "number" then info.power = item.specs.power end
        if type(item.specs.maxSpeed) == "number" then info.maxSpeed = item.specs.maxSpeed end
    end
    -- configurações escolhidas na loja
    if o.configurations ~= nil and item.configurations ~= nil then
        local cfg = {}
        for cname, idx in pairs(o.configurations) do
            local list = item.configurations[cname]
            if type(list) == "table" and list[idx] ~= nil and list[idx].name ~= nil then cfg[cname] = tostring(list[idx].name) end
        end
        info.configs = cfg
    end
    return info, item
end

local function fillUnits(o)
    local out = {}
    if o.getFillUnits == nil then return out end
    for i, fu in ipairs(o:getFillUnits() or {}) do
        local ft = fu.fillType
        local title = nil
        if g_fillTypeManager ~= nil and ft ~= nil then local f = safe(g_fillTypeManager.getFillTypeByIndex, g_fillTypeManager, ft); if f ~= nil then title = f.title end end
        out[#out + 1] = { index = i, type = (g_fillTypeManager ~= nil and safe(g_fillTypeManager.getFillTypeNameByIndex, g_fillTypeManager, ft)) or "UNKNOWN", title = title, level = fu.fillLevel or 0, cap = fu.capacity or 0 }
    end
    return out
end

local function lightCaps(o, caps)
    local spec = o.spec_lights
    if spec == nil or o.setLightsTypesMask == nil then return end
    caps[#caps + 1] = "lights"
    local found = {}
    if type(spec.realLights) == "table" then
        for _, group in pairs(spec.realLights) do
            if type(group) == "table" then
                for _, list in pairs(group) do
                    if type(list) == "table" then for _, l in pairs(list) do if type(l) == "table" and type(l.lightTypes) == "table" then for _, lt in pairs(l.lightTypes) do found[lt] = true end end end end
                end
            end
        end
    end
    local names = { [0] = "light.road", [1] = "light.workBack", [2] = "light.workFront", [3] = "light.highBeam" }
    local any = false
    for bit, n in pairs(names) do if found[bit] then caps[#caps + 1] = n; any = true end end
    if not any then for _, n in pairs(names) do caps[#caps + 1] = n end end
    if o.setBeaconLightsVisibility ~= nil and spec.beaconLights ~= nil and #spec.beaconLights > 0 then caps[#caps + 1] = "beacon" end
    if o.setTurnLightState ~= nil then caps[#caps + 1] = "turnLights" end
end

-- lista de capacidades reais do objeto
function AgroNavPro:capsOf(o, kind, parent, jointDescIndex)
    local caps = {}
    if kind == "vehicle" then
        if o.startMotor ~= nil and o.stopMotor ~= nil then caps[#caps + 1] = "engine" end
        lightCaps(o, caps)
        if o.spec_honk ~= nil and o.playHonk ~= nil then caps[#caps + 1] = "horn" end
        if o.setCruiseControlState ~= nil then caps[#caps + 1] = "cruise" end
        if Drivable ~= nil and Drivable.updateVehiclePhysics ~= nil then caps[#caps + 1] = "pilot" end
        local tr = AgroNavPro.ADAPTERS.traction
        if safe(tr.detect, o) then for cap, _ in pairs(tr.keys) do caps[#caps + 1] = cap end end
        if safe(AgroNavPro.ADAPTERS.tires.detect, o) then caps[#caps + 1] = "tirePressure" end
    else
        if parent ~= nil and parent.setJointMoveDown ~= nil and jointDescIndex ~= nil and (o.getAllowsLowering == nil or safe(o.getAllowsLowering, o) ~= false) then caps[#caps + 1] = "lower" end
    end
    if o.spec_turnOnVehicle ~= nil and o.setIsTurnedOn ~= nil then caps[#caps + 1] = "turnOn" end
    if o.spec_foldable ~= nil and o.spec_foldable.foldingParts ~= nil and #o.spec_foldable.foldingParts > 0 and o.setFoldState ~= nil then caps[#caps + 1] = "fold" end
    if o.spec_cover ~= nil and o.spec_cover.covers ~= nil and #o.spec_cover.covers > 0 and o.setCoverState ~= nil then caps[#caps + 1] = "cover" end
    if o.spec_pipe ~= nil and o.setPipeState ~= nil then caps[#caps + 1] = "pipe" end
    if o.spec_dischargeable ~= nil and o.setDischargeState ~= nil and o.spec_dischargeable.dischargeNodes ~= nil and #o.spec_dischargeable.dischargeNodes > 0 then caps[#caps + 1] = "discharge" end
    if o.spec_variableWorkWidth ~= nil and o.spec_variableWorkWidth.sections ~= nil and #o.spec_variableWorkWidth.sections > 0 and o.setSectionsActive ~= nil then caps[#caps + 1] = "sections" end
    return caps
end

local function workCenterAndWidth(o)
    local spec = o.spec_workArea
    if spec == nil or spec.workAreas == nil or #spec.workAreas == 0 then return nil end
    local sx, sz, n, minX, maxX = 0, 0, 0, math.huge, -math.huge
    for _, wa in ipairs(spec.workAreas) do
        for _, node in ipairs({ wa.start, wa.width, wa.height }) do
            if node ~= nil then
                local x, _, z = getWorldTranslation(node); sx, sz, n = sx + x, sz + z, n + 1
                local lx = localToLocal(node, o.rootNode, 0, 0, 0); minX = math.min(minX, lx); maxX = math.max(maxX, lx)
            end
        end
    end
    if n == 0 then return nil end
    local width = maxX > minX and (maxX - minX) or 0
    if WorkWidthUtils ~= nil and WorkWidthUtils.getAIWorkAreaWidth ~= nil then local w = safe(WorkWidthUtils.getAIWorkAreaWidth, o); if w ~= nil and w > 0 then width = w end end
    return sx / n, sz / n, width
end

local function jointPosition(parent, jointDescIndex)
    local spec = parent.spec_attacherJoints
    if spec == nil or spec.attacherJoints == nil then return "rear" end
    local j = spec.attacherJoints[jointDescIndex]; if j == nil then return "rear" end
    local typeName = ""
    if AttacherJoints ~= nil and AttacherJoints.jointTypeNameToInt ~= nil then for n, i in pairs(AttacherJoints.jointTypeNameToInt) do if i == j.jointType then typeName = string.lower(n) end end end
    if typeName:find("trailer") or typeName:find("hook") or typeName:find("drawbar") or typeName:find("semitrailer") then return "trailed" end
    if j.jointTransform ~= nil and parent.rootNode ~= nil then local _, _, z = localToLocal(j.jointTransform, parent.rootNode, 0, 0, 0); if z > 0 then return "front" end end
    return "rear"
end

function AgroNavPro:describe(o, kind, parent, jointDescIndex)
    local info = storeInfo(o)
    local d = { id = o.rootNode or o.id, name = info.name, brand = info.brand, model = info.model, category = info.category, mod = info.mod, dlc = info.dlc,
        image = info.image, configs = info.configs, specs = info.specs, power = info.power, maxSpeed = info.maxSpeed, configFile = o.configFileName,
        fillUnits = fillUnits(o), caps = self:capsOf(o, kind, parent, jointDescIndex) }
    if o.getDamageAmount ~= nil then d.damage = safe(o.getDamageAmount, o) end
    if o.getWearTotalAmount ~= nil then d.wear = safe(o.getWearTotalAmount, o) end
    if o.getOperatingTime ~= nil then local t = safe(o.getOperatingTime, o); if t ~= nil then d.hours = t / 3600000 end end
    if o.getIsTurnedOn ~= nil then d.turnedOn = safe(o.getIsTurnedOn, o) and true or false end
    if o.spec_foldable ~= nil and o.getIsUnfolded ~= nil then d.fold = { unfolded = safe(o.getIsUnfolded, o) and true or false } end
    if o.spec_cover ~= nil then d.cover = { open = (o.spec_cover.state or 0) > 0 } end
    if o.spec_pipe ~= nil then d.pipe = { extended = (o.spec_pipe.currentState or 1) ~= 1, state = o.spec_pipe.currentState } end
    if o.getDischargeState ~= nil and Dischargeable ~= nil then d.discharge = safe(o.getDischargeState, o) ~= Dischargeable.DISCHARGE_STATE_OFF end
    if o.spec_sowingMachine ~= nil and g_fruitTypeManager ~= nil then
        local s = o.spec_sowingMachine
        local idx = s.seeds ~= nil and s.currentSeed ~= nil and s.seeds[s.currentSeed] or nil
        if idx ~= nil then
            local f = safe(g_fruitTypeManager.getFruitTypeByIndex, g_fruitTypeManager, idx)
            if f ~= nil then
                d.seedType = f.name
                -- consumo real de sementes definido pelo jogo (L/m²) → L/ha no reservatório de sementes
                if type(f.seedUsagePerSqm) == "number" then for _, fu in ipairs(d.fillUnits) do if fu.type == "SEEDS" then fu.usePerHa = f.seedUsagePerSqm * 10000 end end end
            end
        end
    end
    if o.spec_variableWorkWidth ~= nil and o.spec_variableWorkWidth.sections ~= nil then
        local secs = {}; for i, s in ipairs(o.spec_variableWorkWidth.sections) do secs[i] = s.isActive ~= false end; d.sections = secs
    end
    if o.rootNode ~= nil then d.heading = headingOf(o.rootNode); local x, _, z = getWorldTranslation(o.rootNode); d.x, d.z = x, z end
    local wx, wz, w = workCenterAndWidth(o)
    if wx ~= nil then d.wx, d.wz, d.width, d.workWidth = wx, wz, w, w else d.width = 0 end
    if kind ~= "vehicle" then
        d.position = parent ~= nil and jointPosition(parent, jointDescIndex) or "rear"
        if o.getIsLowered ~= nil then d.lowered = safe(o.getIsLowered, o, true) and true or false end
    end
    return d
end

-- implementos em toda a cadeia (trator → plantadeira → carreta…)
function AgroNavPro:collectImplements(vehicle)
    local out = {}
    local function walk(owner)
        if owner.getAttachedImplements == nil then return end
        for _, impl in ipairs(owner:getAttachedImplements() or {}) do
            local o = impl.object
            if o ~= nil then
                out[#out + 1] = { object = o, parent = owner, joint = impl.jointDescIndex, desc = self:describe(o, "implement", owner, impl.jointDescIndex) }
                walk(o)
            end
        end
    end
    walk(vehicle)
    return out
end

function AgroNavPro:getField(x, z)
    if g_fieldManager == nil then return nil end
    local field = safe(g_fieldManager.getFieldAtWorldPosition, g_fieldManager, x, z)
    if field == nil then return nil end
    local id = safe(field.getId, field) or field.fieldId or 0
    if self.fieldCache[id] ~= nil then return { id = id, polygon = self.fieldCache[id] } end
    local poly = {}
    local dmp = field.getDensityMapPolygon ~= nil and safe(field.getDensityMapPolygon, field) or field.densityMapPolygon
    if dmp ~= nil and dmp.getVerticesList ~= nil then
        local flat = safe(dmp.getVerticesList, dmp)
        if flat ~= nil then for i = 1, #flat - 1, 2 do poly[#poly + 1] = { flat[i], flat[i + 1] } end end
    end
    if #poly < 3 and field.polygonPoints ~= nil then for _, node in ipairs(field.polygonPoints) do local px, _, pz = getWorldTranslation(node); poly[#poly + 1] = { px, pz } end end
    if #poly < 3 then return { id = id } end
    self.fieldCache[id] = poly
    return { id = id, polygon = poly }
end

function AgroNavPro:getFleet(me)
    local out = {}
    local list = (g_currentMission.vehicleSystem ~= nil and g_currentMission.vehicleSystem.vehicles) or g_currentMission.vehicles or {}
    local farmId = g_currentMission.getFarmId ~= nil and safe(g_currentMission.getFarmId, g_currentMission) or nil
    for _, v in ipairs(list) do
        if #out >= 16 then break end
        if v ~= me and v.spec_drivable ~= nil and v.rootNode ~= nil and (farmId == nil or safe(v.getOwnerFarmId, v) == farmId) then
            local x, _, z = getWorldTranslation(v.rootNode)
            local ai = v.getIsAIActive ~= nil and safe(v.getIsAIActive, v)
            local spd = safe(v.getLastSpeed, v) or 0
            local implName, fillPct = nil, nil
            for _, impl in ipairs(v.getAttachedImplements ~= nil and v:getAttachedImplements() or {}) do if impl.object ~= nil then implName = safe(impl.object.getFullName, impl.object); break end end
            for _, fu in ipairs(fillUnits(v)) do if fu.cap > 0 and fu.type ~= "DIESEL" and fu.type ~= "DEF" and fu.type ~= "AIR" then fillPct = fu.level / fu.cap; break end end
            out[#out + 1] = { id = v.rootNode, name = safe(v.getFullName, v) or "Veículo", operator = v.getControllerName ~= nil and safe(v.getControllerName, v) or nil,
                implement = implName, x = x, z = z, h = headingOf(v.rootNode), speed = spd, fill = fillPct, op = ai and "Ajudante IA" or nil,
                status = ai and "IA trabalhando" or (spd > 1 and "Em movimento" or "Parado") }
        end
    end
    return out
end

function AgroNavPro:writeTelemetry()
    local vehicle = self:getVehicle()
    local data = { v = 2, seq = self.seq, session = self.session, override = self.override, safeStop = self.safeStop, emergency = self.emergency,
        pilot = { active = self:pilotActiveFor(vehicle), engage = self.drive.engage }, acks = self.acks }
    if vehicle ~= nil and vehicle.rootNode ~= nil then
        local vd = self:describe(vehicle, "vehicle", nil, nil)
        local x, y, z = getWorldTranslation(vehicle.rootNode)
        local _, dy, _ = localDirectionToWorld(vehicle.rootNode, 0, 0, 1)
        local _, ly, _ = localDirectionToWorld(vehicle.rootNode, 1, 0, 0)
        vd.x, vd.y, vd.z = x, y, z
        vd.speed = safe(vehicle.getLastSpeed, vehicle) or 0
        vd.pitch = math.deg(math.asin(clamp(dy, -1, 1))); vd.roll = math.deg(math.asin(clamp(ly, -1, 1)))
        vd.engineOn = vehicle.getIsMotorStarted ~= nil and (safe(vehicle.getIsMotorStarted, vehicle) and true or false) or true
        local mot = vehicle.spec_motorized
        if mot ~= nil then
            if mot.motor ~= nil then vd.rpm = safe(mot.motor.getLastModulatedMotorRpm, mot.motor) or 0 end
            vd.fuelUsage = mot.lastFuelUsage or 0
            local c = mot.consumersByFillTypeName and (mot.consumersByFillTypeName.DIESEL or mot.consumersByFillTypeName.ELECTRICCHARGE or mot.consumersByFillTypeName.METHANE)
            if c ~= nil then vd.fuel = safe(vehicle.getFillUnitFillLevelPercentage, vehicle, c.fillUnitIndex); vd.fuelCap = safe(vehicle.getFillUnitCapacity, vehicle, c.fillUnitIndex) end
        end
        if vehicle.getLightsTypesMask ~= nil then vd.lights = safe(vehicle.getLightsTypesMask, vehicle) end
        if vehicle.getBeaconLightsVisibility ~= nil then vd.beacon = safe(vehicle.getBeaconLightsVisibility, vehicle) and true or false end
        if vehicle.getTurnLightState ~= nil then vd.turn = safe(vehicle.getTurnLightState, vehicle) end
        if vehicle.getCruiseControlState ~= nil then vd.cruise = { state = safe(vehicle.getCruiseControlState, vehicle) == Drivable.CRUISECONTROL_STATE_ACTIVE and 1 or 0, speed = safe(vehicle.getCruiseControlSpeed, vehicle) } end
        local wheels = vehicle.spec_wheels
        if wheels ~= nil and wheels.steeringAngle ~= nil and wheels.maxSteeringAngle ~= nil and wheels.maxSteeringAngle ~= 0 then vd.steer = wheels.steeringAngle / wheels.maxSteeringAngle end
        -- patinagem: velocidade das rodas (eixo) contra a velocidade real do veículo
        local ms = (vd.speed or 0) / 3.6
        if wheels ~= nil and wheels.wheels ~= nil and getWheelShapeAxleSpeed ~= nil then
            local maxSlip = 0
            for _, w in ipairs(wheels.wheels) do
                local ph = w.physics or w
                local shape, node, r = ph.wheelShape, (ph.wheel and ph.wheel.node) or w.node or ph.node, ph.radius or w.radius
                if shape ~= nil and node ~= nil and r ~= nil and (ph.wheelShapeCreated == nil or ph.wheelShapeCreated) then
                    local axle = safe(getWheelShapeAxleSpeed, node, shape)
                    if axle ~= nil then local ws = math.abs(axle * r); if ws > 0.3 then maxSlip = math.max(maxSlip, clamp((ws - ms) / ws, 0, 1)) end end
                end
            end
            vd.slip = maxSlip
        end
        if mot ~= nil and mot.motor ~= nil and mot.motor.getSmoothLoadPercentage ~= nil then vd.engineLoad = safe(mot.motor.getSmoothLoadPercentage, mot.motor) end
        local tr = self.ADAPTERS.traction
        if safe(tr.detect, vehicle) then for cap, key in pairs(tr.keys) do vd[cap] = safe(tr.get, vehicle, key) and true or false end end
        local ti = self.ADAPTERS.tires
        if safe(ti.detect, vehicle) then
            local bar = safe(ti.get, vehicle)
            if self.tireMode == "auto" and self.lastFieldInside ~= nil then
                local want = self.lastFieldInside and ti.bar.field or ti.bar.road
                if bar == nil or math.abs(bar - want) > 0.05 then safe(ti.set, vehicle, want) end
            end
            vd.tires = { mode = self.tireMode or "field", wheels = { { pos = "FL", bar = bar }, { pos = "FR", bar = bar }, { pos = "RL", bar = bar }, { pos = "RR", bar = bar } } }
        end
        data.vehicle = vd
        data.implements = {}
        for _, i in ipairs(self:collectImplements(vehicle)) do data.implements[#data.implements + 1] = i.desc end
        data.field = self:getField(x, z)
        self.lastFieldInside = data.field ~= nil
    end
    local env = g_currentMission.environment
    if env ~= nil then
        data.env = { minutes = (env.dayTime or 0) / 60000, day = env.currentDayInPeriod, period = env.currentPeriod }
        if env.currentPeriod ~= nil then data.env.month = ((env.currentPeriod + 1) % 12) + 1 end  -- período 1 = março
        local farmId = g_currentMission.getFarmId ~= nil and safe(g_currentMission.getFarmId, g_currentMission) or nil
        local farm = farmId ~= nil and g_farmManager ~= nil and safe(g_farmManager.getFarmById, g_farmManager, farmId) or nil
        if farm ~= nil and farm.money ~= nil then data.env.money = farm.money; if g_i18n ~= nil and g_i18n.formatMoney ~= nil then data.env.moneyText = safe(g_i18n.formatMoney, g_i18n, farm.money, 0, true, true) end end
        if env.weather ~= nil then data.env.temp = safe(env.weather.getCurrentTemperature, env.weather) end
    end
    data.others = self:getFleet(vehicle)
    local xml = XMLFile.create("anpTelemetry", self.telemetryFile, "telemetry")
    if xml ~= nil then
        xml:setInt("telemetry#seq", self.seq); xml:setString("telemetry.json", jsonEncode(data)); xml:save(); xml:delete()
        self.seq = self.seq + 1
    end
end

-- ---------------- comandos ----------------
function AgroNavPro:ack(id, ok, msg)
    self.acks[#self.acks + 1] = { id = id, ok = ok and true or false, msg = msg or "" }
    while #self.acks > 30 do table.remove(self.acks, 1) end
end

local function parseValue(s)
    if s == nil then return nil end
    if s == "true" then return true elseif s == "false" then return false end
    local n = tonumber(s); if n ~= nil then return n end
    return s
end

function AgroNavPro:readCommands()
    if not fileExists(self.commandFile) then return end
    local xml = XMLFile.loadIfExists("anpCommands", self.commandFile)
    if xml == nil then return end
    local seq = xml:getInt("commands#seq", -1)
    if seq ~= self.drive.seq then
        local d = self.drive
        d.seq = seq; d.receivedAt = self.timeMs
        d.pilot = xml:getBool("commands.drive#pilot", false)
        d.tx = xml:getFloat("commands.drive#tx", 0); d.tz = xml:getFloat("commands.drive#tz", 0)
        d.speed = xml:getFloat("commands.drive#speed", -1)
        local engage = xml:getInt("commands.drive#engage", 0)
        if engage ~= d.engage then d.engage = engage; self.override = false; if d.pilot then self.emergency = false end end
        if d.pilot then self.safeStop = false end
        local h = self.hud
        h.xte = xml:getFloat("commands.drive#xte", 0); h.line = xml:getInt("commands.drive#line", 0); h.head = xml:getFloat("commands.drive#head", -1)
        h.rec = xml:getFloat("commands.drive#rec", 0); h.prec = xml:getFloat("commands.drive#prec", 0); h.state = xml:getString("commands.drive#state", "idle")
        h.alert = xml:getString("commands.drive#alert", ""); h.pct = xml:getFloat("commands.drive#pct", 0)
        -- fila de comandos com id crescente
        local i = 0
        while true do
            local key = string.format("commands.cmd(%d)", i)
            if not xml:hasProperty(key) then break end
            local id = xml:getInt(key .. "#id", -1)
            if id > self.lastCmdId then
                self.lastCmdId = id
                local c = { id = id, target = xml:getString(key .. "#target", "vehicle"), action = xml:getString(key .. "#action", ""), value = parseValue(xml:getString(key .. "#value")),
                    speed = xml:getFloat(key .. "#speed"), state = xml:getString(key .. "#state"), list = xml:getString(key .. "#list") }
                local ok, res, msg = pcall(self.execute, self, c)
                if not ok then self:ack(id, false, "Erro no jogo: " .. tostring(res)); log("comando %s falhou: %s", c.action, tostring(res))
                else self:ack(id, res, msg) end
            end
            i = i + 1
        end
    end
    xml:delete()
end

function AgroNavPro:findTarget(vehicle, target)
    if target == nil or target == "vehicle" then return vehicle, "vehicle" end
    local tid = tonumber(target)
    for _, i in ipairs(self:collectImplements(vehicle)) do
        if i.desc.id == tid then return i.object, "implement", i.parent, i.joint end
    end
    return nil
end

local function has(caps, c) for _, x in ipairs(caps) do if x == c then return true end end return false end

-- executa e devolve ok, mensagem
function AgroNavPro:execute(c)
    local vehicle = self:getVehicle()
    if vehicle == nil then return false, "Nenhum veículo controlado pelo jogador" end
    if c.action == "emergency" then
        self.emergency = c.value == true or c.value == 1
        if self.emergency and vehicle.setCruiseControlState ~= nil then vehicle:setCruiseControlState(Drivable.CRUISECONTROL_STATE_OFF) end
        return true, self.emergency and "Parada de emergência" or "Liberado"
    end
    local o, kind, parent, joint = self:findTarget(vehicle, c.target)
    if o == nil then return false, "Equipamento não está mais acoplado" end
    local caps = self:capsOf(o, kind, parent, joint)
    local val = c.value == true or c.value == 1
    local a = c.action
    if a == "engine" then
        if not has(caps, "engine") then return false, "Não suportado" end
        if val then o:startMotor() else o:stopMotor() end; return true
    elseif a == "lights" then
        if not has(caps, "lights") then return false, "Não suportado" end
        o:setLightsTypesMask(math.floor(tonumber(c.value) or 0), true); return true
    elseif a == "beacon" then
        if not has(caps, "beacon") then return false, "Sem giroflex neste veículo" end
        o:setBeaconLightsVisibility(val, true); return true
    elseif a == "turn" then
        if not has(caps, "turnLights") then return false, "Não suportado" end
        local map = { [0] = Lights.TURNLIGHT_OFF, [1] = Lights.TURNLIGHT_LEFT, [2] = Lights.TURNLIGHT_RIGHT, [3] = Lights.TURNLIGHT_HAZARD }
        o:setTurnLightState(map[math.floor(tonumber(c.value) or 0)] or Lights.TURNLIGHT_OFF, true); return true
    elseif a == "horn" then
        if not has(caps, "horn") then return false, "Sem buzina" end
        o:playHonk(val); return true
    elseif a == "cruise" then
        if not has(caps, "cruise") then return false, "Não suportado" end
        if c.speed ~= nil and c.speed > 0 then o:setCruiseControlMaxSpeed(c.speed, c.speed) end
        if c.state ~= nil then o:setCruiseControlState(c.state == "1" and Drivable.CRUISECONTROL_STATE_ACTIVE or Drivable.CRUISECONTROL_STATE_OFF) end
        return true
    elseif a == "fourWD" or a == "diffFront" or a == "diffRear" then
        if not has(caps, a) then return false, "Não disponível: o FS25 base não tem esta função (requer mod de tração no veículo)" end
        local tr = self.ADAPTERS.traction; tr.set(o, tr.keys[a], val); return true
    elseif a == "tireMode" then
        if not has(caps, "tirePressure") then return false, "Não disponível: requer mod de pressão de pneus no veículo" end
        self.tireMode = tostring(c.value)
        local t = self.ADAPTERS.tires
        if self.tireMode ~= "auto" then t.set(o, t.bar[self.tireMode] or 1.6) end
        return true
    elseif a == "lower" then
        if not has(caps, "lower") then return false, "Este implemento não pode ser abaixado" end
        parent:setJointMoveDown(joint, val, false); return true
    elseif a == "turnOn" then
        if not has(caps, "turnOn") then return false, "Este equipamento não liga" end
        if val and o.getCanBeTurnedOn ~= nil and not o:getCanBeTurnedOn() then
            local w = o.getTurnedOnNotAllowedWarning ~= nil and safe(o.getTurnedOnNotAllowedWarning, o) or nil
            return false, w or "O jogo não permitiu ligar agora"
        end
        o:setIsTurnedOn(val); return true
    elseif a == "fold" then
        if not has(caps, "fold") then return false, "Não dobra" end
        local unfolded = safe(o.getIsUnfolded, o) and true or false
        if unfolded ~= val then
            local dir = o:getToggledFoldDirection()
            if o.getIsFoldAllowed ~= nil and not safe(o.getIsFoldAllowed, o, dir, false) then return false, "O jogo não permite dobrar agora (levante/desligue antes)" end
            o:setFoldState(dir, false)
        end
        return true
    elseif a == "cover" then
        if not has(caps, "cover") then return false, "Sem tampas" end
        o:setCoverState(val and 1 or 0); return true
    elseif a == "pipe" then
        if not has(caps, "pipe") then return false, "Sem tubo de descarga" end
        o:setPipeState(val and 2 or 1); return true
    elseif a == "discharge" then
        if not has(caps, "discharge") then return false, "Sem descarga" end
        o:setDischargeState(val and Dischargeable.DISCHARGE_STATE_OBJECT or Dischargeable.DISCHARGE_STATE_OFF); return true
    elseif a == "sections" then
        if not has(caps, "sections") then return false, "Sem controle de seções nativo" end
        local ids = {}; local i = 0
        for flag in string.gmatch(c.list or "", "[^,]+") do i = i + 1; if flag == "1" then ids[#ids + 1] = i end end
        o:setSectionsActive(ids); return true
    end
    return false, "Comando não reconhecido pelo equipamento"
end

function AgroNavPro:pilotActiveFor(vehicle)
    return vehicle ~= nil and self.drive.pilot and vehicle == self:getVehicle() and not self.override and not self.safeStop and not self.emergency
        and (self.timeMs - self.drive.receivedAt) < self.CMD_TIMEOUT
end

function AgroNavPro:computeSteer(vehicle)
    local _, y, _ = getWorldTranslation(vehicle.rootNode)
    local lx, _, lz = worldToLocal(vehicle.rootNode, self.drive.tx, y, self.drive.tz)
    local d2 = lx * lx + lz * lz
    if d2 < 0.25 then return 0 end
    local wb = 3.0
    local angle = math.atan(2 * lx / d2 * wb)
    return clamp(self.STEER_SIGN * angle / self.MAX_STEER_RAD, -1, 1)
end

-- ---------------- monitor da cabine ----------------
function AgroNavPro:draw()
    if not self.hud.enabled then return end
    local vehicle = self:getVehicle(); if vehicle == nil then return end
    local h = self.hud
    local x, y, w, ht = 0.70, 0.70, 0.22, 0.17
    drawFilledRect(x, y, w, ht, 0.035, 0.035, 0.035, 0.9)
    drawFilledRect(x, y + ht - 0.002, w, 0.002, 1, 1, 1, 0.9)
    setTextBold(true); setTextColor(1, 1, 1, 1); renderText(x + 0.008, y + ht - 0.025, 0.014, "ONOOBI AGRO GPS PRO"); setTextBold(false)
    local live = (self.timeMs - self.drive.receivedAt) < 2000
    setTextColor(0.65, 0.65, 0.65, 1); renderText(x + w - 0.07, y + ht - 0.025, 0.011, live and "APP ONLINE" or "APP OFFLINE")
    local cx, by = x + w / 2, y + ht - 0.06
    local n = math.min(8, math.floor(math.abs(h.xte * 100) / 2.5 + 0.5))
    for i = 1, 8 do
        local onL, onR = h.xte > 0 and i <= n, h.xte < 0 and i <= n
        local g = onL and (1 - i * 0.06) or 0.16
        drawFilledRect(cx - 0.03 - i * 0.009, by, 0.007, 0.018, g, g, g, 1)
        g = onR and (1 - i * 0.06) or 0.16
        drawFilledRect(cx + 0.03 + (i - 1) * 0.009, by, 0.007, 0.018, g, g, g, 1)
    end
    setTextAlignment(RenderText.ALIGN_CENTER); setTextColor(1, 1, 1, 1); renderText(cx, by + 0.002, 0.016, string.format("%.1f cm", h.xte * 100))
    setTextAlignment(RenderText.ALIGN_LEFT); setTextColor(0.65, 0.65, 0.65, 1)
    local states = { line = "NA LINHA", turn = "MANOBRA", contour = "BORDADURA", await = "AGUARDANDO", done = "CONCLUÍDO", idle = "MANUAL", avoid = "DESVIO" }
    local pilotTxt = self.emergency and "EMERGÊNCIA" or (self.override and "ASSUMIDO PELO OPERADOR" or (self:pilotActiveFor(vehicle) and (states[h.state] or h.state) or "DESLIGADO"))
    renderText(x + 0.008, y + 0.062, 0.012, string.format("Piloto: %s   Linha: %d   Precisão: %d%%", pilotTxt, h.line, h.prec))
    renderText(x + 0.008, y + 0.042, 0.012, string.format("Vel. recomendada: %d km/h   Cabeceira: %s   Cobertura: %.0f%%", h.rec, h.head >= 0 and string.format("%d m", h.head) or "—", h.pct))
    if h.alert ~= "" then setTextColor(1, 1, 1, 1); renderText(x + 0.008, y + 0.016, 0.012, h.alert) end
    setTextColor(1, 1, 1, 1)
end

-- ---------------- direção / velocidade ----------------
local function installSteeringHook()
    if Drivable == nil or Drivable.updateVehiclePhysics == nil then log("AVISO: Drivable.updateVehiclePhysics não encontrado — piloto indisponível (telemetria e comandos seguem ativos)."); return end
    Drivable.updateVehiclePhysics = Utils.overwrittenFunction(Drivable.updateVehiclePhysics, function(self, superFunc, axisForward, axisSide, doHandbrake, dt)
        local A = AgroNavPro
        if A.drive ~= nil and self == A:getVehicle() then
            if A.emergency then
                axisForward = 0; doHandbrake = true
            elseif A:pilotActiveFor(self) then
                if math.abs(axisSide or 0) > A.OVERRIDE_THRESHOLD then
                    A.override = true; A.overrideEngage = A.drive.engage
                    if self.setCruiseControlState ~= nil then self:setCruiseControlState(Drivable.CRUISECONTROL_STATE_OFF) end
                    log("operador assumiu o volante: piloto desligado")
                else
                    axisSide = A:computeSteer(self)
                    local spd = A.drive.speed
                    if spd ~= nil and spd >= 0 and self.setCruiseControlMaxSpeed ~= nil then
                        if spd < 0.5 then
                            axisForward = 0; doHandbrake = true
                            if self.setCruiseControlState ~= nil then self:setCruiseControlState(Drivable.CRUISECONTROL_STATE_OFF) end
                        else
                            self:setCruiseControlMaxSpeed(spd, spd)
                            if self.getCruiseControlState ~= nil and self:getCruiseControlState() ~= Drivable.CRUISECONTROL_STATE_ACTIVE then self:setCruiseControlState(Drivable.CRUISECONTROL_STATE_ACTIVE) end
                        end
                    end
                end
            elseif A.safeStop and A.drive.pilot then
                axisForward = 0; doHandbrake = (self.getLastSpeed ~= nil and self:getLastSpeed() < 1)
            end
        end
        return superFunc(self, axisForward, axisSide, doHandbrake, dt)
    end)
    log("controle de direção instalado.")
end

installSteeringHook()
addModEventListener(AgroNavPro)
