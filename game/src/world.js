// The game's rules and state, with no drawing and no browser in it: the survey
// ship, the seeded star map (8 systems, planets, anomalies, asteroid fields and
// fuel depots), thrust physics, scanning, resources, upgrades, the discovery log
// and the win/lose conditions. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about
// screens. Nothing here allocates after createWorld returns.
import { ASTEROID, LIMITS, SCAN, SHIP, SOL_SECONDS, SYSTEMS_TO_SURVEY, UPGRADES, WORLD } from './config.js';
import { intIn, pick, range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_WIN = 2;
export const EVENT_LOSE = 4;
export const EVENT_DAMAGE = 8;
export const EVENT_REFUEL = 16;

export const KIND_PLANET = 0;
export const KIND_ANOMALY = 1;

/** Planet kinds: colour, and the resources a scan of one typically yields. */
const PLANET_KINDS = [
  { kind: 'Terran', color: '#5fb878', ring: false, ore: [10, 26], data: [14, 26], credits: [8, 18] },
  { kind: 'Desert', color: '#d9a05b', ring: false, ore: [18, 34], data: [8, 18], credits: [6, 14] },
  { kind: 'Ice World', color: '#a8d8f0', ring: false, ore: [8, 20], data: [16, 30], credits: [6, 14] },
  { kind: 'Gas Giant', color: '#e0a458', ring: true, ore: [6, 14], data: [12, 24], credits: [10, 22] },
  { kind: 'Volcanic', color: '#e05b4b', ring: false, ore: [22, 40], data: [10, 20], credits: [8, 16] },
  { kind: 'Ocean', color: '#4b8fd9', ring: false, ore: [8, 18], data: [18, 32], credits: [8, 18] },
  { kind: 'Barren', color: '#9a94a8', ring: false, ore: [16, 30], data: [6, 14], credits: [4, 10] },
  { kind: 'Jungle', color: '#4fae5f', ring: true, ore: [10, 22], data: [20, 34], credits: [10, 20] },
];

const SYSTEM_NAMES = [
  'Vela Reach', 'Kestrel Drift', 'Aurelia Gate', 'Thorne Deep',
  'Meridian Shoals', 'Solace Rim', 'Nimbus Veil', 'Draco Maw',
];
const STAR_COLORS = ['#ffd9a0', '#ffe9c4', '#cfe4ff', '#ffb08a', '#fff3d6', '#d6c8ff', '#ffe9c4', '#ffc4a3'];
const ROMAN = ['I', 'II', 'III', 'IV'];
const ANOMALIES = [
  { name: 'Derelict Freighter', blurb: 'a silent colony ship, holds intact' },
  { name: 'Ancient Monolith', blurb: 'a black slab older than the sector' },
  { name: 'Comet Trail', blurb: 'a bright comet shedding rare ice' },
  { name: 'Abandoned Relay', blurb: 'a dead beacon with a full data core' },
];
const FLAVOR = [
  'strange ruins dot the equator',
  'storms the size of continents',
  'crystalline forests catch the light',
  'a thin ring of captured ice',
  'geysers vent into the thin air',
  'old impact scars, rich in ore',
  'aurorae ripple over the poles',
  'tide-locked, one face always burning',
];

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  // ---- the star map, built once from the seed ----
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 0.6 + random() * 1.6, tw: random() * Math.PI * 2 });
  }
  const nebulae = [];
  const nebulaColors = ['#1c1440', '#0f2a33', '#33182e', '#14263d'];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({ x: range(random, 300, WORLD.width - 300), y: range(random, 300, WORLD.height - 300), r: range(random, 260, 480), color: nebulaColors[i % nebulaColors.length] });
  }

  const systems = [];
  const targets = [];
  const cols = 4;
  const rows = 2;
  for (let s = 0; s < SYSTEMS_TO_SURVEY; s += 1) {
    const col = s % cols;
    const row = Math.floor(s / cols);
    const cx = 450 + col * 900 + range(random, -140, 140);
    const cy = 550 + row * 1300 + range(random, -160, 160);
    const system = { name: SYSTEM_NAMES[s], x: cx, y: cy, starR: range(random, 26, 40), starColor: STAR_COLORS[s], planets: [], surveyed: 0, total: 2 };
    for (let p = 0; p < 2; p += 1) {
      const orbit = range(random, 150, 330);
      const angle = random() * Math.PI * 2;
      const def = pick(random, PLANET_KINDS);
      const planet = {
        kind: KIND_PLANET,
        system: s,
        name: `${SYSTEM_NAMES[s].split(' ')[0]} ${ROMAN[p]}`,
        type: def.kind,
        color: def.color,
        ring: def.ring,
        x: cx + Math.cos(angle) * orbit,
        y: cy + Math.sin(angle) * orbit,
        radius: range(random, 16, 30),
        flavor: pick(random, FLAVOR),
        ore: intIn(random, def.ore[0], def.ore[1]),
        data: intIn(random, def.data[0], def.data[1]),
        credits: intIn(random, def.credits[0], def.credits[1]),
        surveyed: false,
        craters: [],
      };
      for (let c = 0; c < 4; c += 1) {
        planet.craters.push({ dx: range(random, -0.5, 0.5) * planet.radius, dy: range(random, -0.5, 0.5) * planet.radius, r: range(random, 2, 5) });
      }
      system.planets.push(planet);
      targets.push(planet);
    }
    systems.push(system);
  }

  const anomalies = [];
  for (let a = 0; a < ANOMALIES.length; a += 1) {
    const def = ANOMALIES[a];
    const anomaly = {
      kind: KIND_ANOMALY,
      system: -1,
      name: def.name,
      type: 'Anomaly',
      color: '#c9a7ff',
      ring: false,
      x: range(random, 350, WORLD.width - 350),
      y: range(random, 350, WORLD.height - 350),
      radius: 15,
      flavor: def.blurb,
      ore: intIn(random, 4, 12),
      data: intIn(random, 22, 38),
      credits: intIn(random, 18, 34),
      surveyed: false,
      craters: [],
    };
    anomalies.push(anomaly);
    targets.push(anomaly);
  }

  const fields = [];
  for (let f = 0; f < 3; f += 1) {
    fields.push({ x: range(random, 500, WORLD.width - 500), y: range(random, 500, WORLD.height - 500), radius: range(random, 150, 210), rocks: [] });
    const field = fields[f];
    for (let r = 0; r < 26; r += 1) {
      const a = random() * Math.PI * 2;
      const d = Math.sqrt(random()) * (field.radius - 14);
      field.rocks.push({ x: field.x + Math.cos(a) * d, y: field.y + Math.sin(a) * d, r: range(random, 3, 9), shade: intIn(random, 0, 2) });
    }
  }

  // Fuel depots sit beside the first and the fifth systems, so a long haul never strands the ship.
  const depots = [
    { name: 'Depot Kestrel', x: systems[0].x + 260, y: systems[0].y - 190, radius: 14 },
    { name: 'Depot Meridian', x: systems[4].x - 260, y: systems[4].y + 190, radius: 14 },
  ];

  // ---- the ship and the run's state ----
  const ship = {
    x: systems[0].x - 260, y: systems[0].y + 120, vx: 0, vy: 0,
    angle: -Math.PI / 2, thrusting: false, flame: 0,
  };
  const state = {
    ship, systems, targets, anomalies, fields, depots, stars, nebulae,
    fuel: LIMITS.fuelMax, hull: LIMITS.hullMax, hullMax: LIMITS.hullMax,
    ore: 0, oreMax: LIMITS.oreMax, data: 0, credits: 25,
    elapsed: 0, sol: 1, surveyed: 0, totalTargets: targets.length,
    systemsDone: 0, log: [], selected: null, course: null,
    scanTarget: null, scanProgress: 0, scanning: false,
    upgrades: { engine: false, scanner: false, cargo: false, shields: false },
    shopOpen: false, won: false, lost: false, loseReason: '',
    strandedTimer: 0, refuelling: false, damageFlash: 0, scanFlash: 0,
  };

  function log(message) {
    state.log.push(`Sol ${state.sol} — ${message}`);
    if (state.log.length > 40) state.log.shift();
  }

  function reset() {
    ship.x = systems[0].x - 260;
    ship.y = systems[0].y + 120;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    ship.flame = 0;
    state.fuel = LIMITS.fuelMax;
    state.hull = LIMITS.hullMax;
    state.hullMax = LIMITS.hullMax;
    state.ore = 0;
    state.oreMax = LIMITS.oreMax;
    state.data = 0;
    state.credits = 25;
    state.elapsed = 0;
    state.sol = 1;
    state.surveyed = 0;
    state.systemsDone = 0;
    state.log = [];
    state.selected = null;
    state.course = null;
    state.scanTarget = null;
    state.scanProgress = 0;
    state.scanning = false;
    state.upgrades = { engine: false, scanner: false, cargo: false, shields: false };
    state.shopOpen = false;
    state.won = false;
    state.lost = false;
    state.loseReason = '';
    state.strandedTimer = 0;
    state.refuelling = false;
    state.damageFlash = 0;
    state.scanFlash = 0;
    for (const t of targets) t.surveyed = false;
    for (const s of systems) s.surveyed = 0;
    log('Launch from Vela Reach. Survey all 8 systems to chart the sector.');
    log('Fly with WASD or arrows. Click a planet to set course, E to scan.');
  }

  function scanRange() {
    return state.upgrades.scanner ? SCAN.rangeUpgraded : SCAN.range;
  }

  function nearestTarget(x, y, onlyUnsurveyed) {
    let best = null;
    let bestD = Infinity;
    for (const t of targets) {
      if (onlyUnsurveyed && t.surveyed) continue;
      const d = dist2(x, y, t.x, t.y);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  function nearestDepot(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const d of depots) {
      const dd = dist2(x, y, d.x, d.y);
      if (dd < bestD) {
        bestD = dd;
        best = d;
      }
    }
    return { depot: best, dist: Math.sqrt(bestD) };
  }

  function completeScan(target) {
    target.surveyed = true;
    state.surveyed += 1;
    const oreGain = Math.min(target.ore, state.oreMax - state.ore);
    state.ore += oreGain;
    state.data += target.data;
    state.credits += target.credits;
    state.fuel = Math.min(LIMITS.fuelMax, state.fuel + LIMITS.scanFuel);
    state.scanFlash = 1;
    const what = target.kind === KIND_ANOMALY ? `Anomaly ${target.name}` : `${target.name} (${target.type})`;
    log(`Scanned ${what}: +${oreGain} ore, +${target.data} data, +${target.credits} cr.`);
    if (target.system >= 0) {
      const system = systems[target.system];
      system.surveyed += 1;
      if (system.surveyed === system.total) {
        state.systemsDone += 1;
        log(`${system.name} fully surveyed (${state.systemsDone}/8 systems).`);
      }
    }
    if (state.surveyed === state.totalTargets) {
      state.won = true;
      log('SECTOR FULLY SURVEYED — the chart is complete. The Cartographers salute you.');
      return EVENT_WIN;
    }
    return EVENT_SCAN;
  }

  /** Thrust vector (-1..1 each axis) that steers the ship toward a point, with braking. */
  function courseThrust(tx, ty) {
    const dx = tx - ship.x;
    const dy = ty - ship.y;
    const dist = Math.hypot(dx, dy);
    const maxSpeed = state.upgrades.engine ? SHIP.maxSpeed * 1.25 : SHIP.maxSpeed;
    const want = Math.min(maxSpeed, dist * 1.1);
    const wvx = dist > 0.01 ? (dx / dist) * want : 0;
    const wvy = dist > 0.01 ? (dy / dist) * want : 0;
    const ax = (wvx - ship.vx) * 2.6;
    const ay = (wvy - ship.vy) * 2.6;
    const mag = Math.hypot(ax, ay);
    const accel = state.upgrades.engine ? SHIP.accel * 1.35 : SHIP.accel;
    if (mag < 12) return { x: 0, y: 0 };
    // Thrust along the needed acceleration, capped at full throttle.
    const scale = Math.min(1, mag / accel);
    return { x: (ax / mag) * scale, y: (ay / mag) * scale };
  }

  function buyUpgrade(id) {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def || state.upgrades[id] || state.credits < def.cost) return false;
    state.credits -= def.cost;
    state.upgrades[id] = true;
    if (id === 'cargo') state.oreMax = LIMITS.oreMaxUpgraded;
    if (id === 'shields') {
      state.hullMax = LIMITS.hullMax + 50;
      state.hull = Math.min(state.hullMax, state.hull + 25);
    }
    log(`Outfitter: bought ${def.name} for ${def.cost} cr.`);
    return true;
  }

  /** One fixed step. `thrust` is {x, y} in -1..1; `wantScan` asks to scan the nearest target in range. */
  function step(dt, thrust, wantScan) {
    if (state.won || state.lost) return 0;
    let events = 0;
    state.elapsed += dt;
    state.sol = 1 + Math.floor(state.elapsed / SOL_SECONDS);
    if (state.damageFlash > 0) state.damageFlash = Math.max(0, state.damageFlash - dt * 2);
    if (state.scanFlash > 0) state.scanFlash = Math.max(0, state.scanFlash - dt * 1.5);

    // --- thrust and drift ---
    const hasFuel = state.fuel > 0;
    let tx = thrust.x;
    let ty = thrust.y;
    const mag = Math.hypot(tx, ty);
    if (mag > 1) {
      tx /= mag;
      ty /= mag;
    }
    const accel = state.upgrades.engine ? SHIP.accel * 1.35 : SHIP.accel;
    const maxSpeed = state.upgrades.engine ? SHIP.maxSpeed * 1.25 : SHIP.maxSpeed;
    if (hasFuel && (tx !== 0 || ty !== 0)) {
      ship.vx += tx * accel * dt;
      ship.vy += ty * accel * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
      ship.thrusting = true;
      ship.flame = Math.min(1, ship.flame + dt * 8);
      ship.angle = Math.atan2(ty, tx);
    } else {
      ship.thrusting = false;
      ship.flame = Math.max(0, ship.flame - dt * 6);
      if (Math.hypot(ship.vx, ship.vy) > 1) ship.angle = Math.atan2(ship.vy, ship.vx);
    }
    const damp = Math.exp(-SHIP.drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > maxSpeed) {
      ship.vx = (ship.vx / speed) * maxSpeed;
      ship.vy = (ship.vy / speed) * maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x));
    ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y));
    if (ship.x === 40 || ship.x === WORLD.width - 40) ship.vx = 0;
    if (ship.y === 40 || ship.y === WORLD.height - 40) ship.vy = 0;

    // --- asteroid fields drain the hull ---
    let inField = false;
    for (const field of fields) {
      if (dist2(ship.x, ship.y, field.x, field.y) < field.radius * field.radius) {
        inField = true;
        break;
      }
    }
    if (inField) {
      state.hull -= ASTEROID.damagePerSecond * dt;
      state.damageFlash = 1;
      if (Math.floor(state.elapsed * 2) !== Math.floor((state.elapsed - dt) * 2)) events |= EVENT_DAMAGE;
      if (state.hull <= 0) {
        state.hull = 0;
        state.lost = true;
        state.loseReason = 'Hull torn apart in an asteroid field.';
        log('Hull failure in the asteroid field. The survey ends here.');
        return events | EVENT_LOSE;
      }
    }

    // --- fuel depots refill the tanks ---
    const near = nearestDepot(ship.x, ship.y);
    if (near.dist < 150) {
      if (state.fuel < LIMITS.fuelMax) {
        if (!state.refuelling) log(`Docked at ${near.depot.name} — refuelling.`);
        state.refuelling = true;
        state.fuel = Math.min(LIMITS.fuelMax, state.fuel + 22 * dt);
        if (state.fuel >= LIMITS.fuelMax) events |= EVENT_REFUEL;
      } else {
        state.refuelling = false;
      }
    } else {
      state.refuelling = false;
    }

    // --- stranded: no fuel, far from a depot, barely moving ---
    if (state.fuel <= 0 && near.dist >= 150 && speed < 8) {
      state.strandedTimer += dt;
      if (state.strandedTimer >= SHIP.strandedGrace) {
        state.lost = true;
        state.loseReason = 'Stranded with empty tanks, far from any depot.';
        log('Tanks dry, adrift between the stars. The survey ends here.');
        return events | EVENT_LOSE;
      }
    } else {
      state.strandedTimer = 0;
    }

    // --- scanning ---
    const rangeNow = scanRange();
    let target = state.scanTarget;
    if (target && (target.surveyed || dist2(ship.x, ship.y, target.x, target.y) > (rangeNow + target.radius) * (rangeNow + target.radius))) {
      target = null;
      state.scanTarget = null;
      state.scanProgress = 0;
      state.scanning = false;
    }
    if (wantScan && !target) {
      const near2 = nearestTarget(ship.x, ship.y, true);
      if (near2 && dist2(ship.x, ship.y, near2.x, near2.y) < (rangeNow + near2.radius) * (rangeNow + near2.radius)) {
        target = near2;
        state.scanTarget = target;
        state.scanProgress = 0;
        state.scanning = true;
        log(`Scanning ${target.name}…`);
      }
    }
    if (target) {
      state.scanning = true;
      state.scanProgress += dt / SCAN.seconds;
      if (state.scanProgress >= 1) {
        state.scanTarget = null;
        state.scanProgress = 0;
        state.scanning = false;
        events |= completeScan(target);
        if (state.won) return events;
      }
    } else {
      state.scanning = false;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, buyUpgrade, courseThrust, nearestTarget, nearestDepot,
    scanRange,
    /** The nearest unscanned target, for the autopilot and the shots. */
    nextTarget() {
      return nearestTarget(ship.x, ship.y, true);
    },
  };
}
