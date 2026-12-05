// Every tuning number and colour in one place for Starlight Cartographer.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. The world itself is a
// 3600x2400 star map the camera pans across.
export const FIELD = { width: 1280, height: 720 };

/** The star map's size in world units. */
export const WORLD = { width: 3600, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many star systems the sector holds; surveying every one wins the game. */
export const SYSTEMS_TO_SURVEY = 8;

export const SHIP = {
  radius: 13,
  accel: 340,
  maxSpeed: 300,
  drag: 0.45,
  /** Fuel burned per second while any thruster fires. */
  fuelBurn: 0.55,
  /** Seconds a stranded ship (no fuel, far from a depot) drifts before the run ends. */
  strandedGrace: 12,
};

export const SCAN = {
  /** Base scan range in world units; the Long-Range Scanner upgrade raises it. */
  range: 110,
  rangeUpgraded: 190,
  /** Seconds a scan takes while the ship stays in range. */
  seconds: 1.6,
};

/** Fuel, hull and cargo limits. */
export const LIMITS = {
  fuelMax: 100,
  hullMax: 100,
  oreMax: 120,
  oreMaxUpgraded: 240,
  /** Fuel a planet scan harvests from local volatiles. */
  scanFuel: 9,
};

/** Asteroid fields drain hull while the ship is inside one. */
export const ASTEROID = { damagePerSecond: 5 };

/** One in-game day passes every this many real seconds of play. */
export const SOL_SECONDS = 24;

/** The four upgrades in the outfitter, each bought once. */
export const UPGRADES = [
  { id: 'engine', name: 'Ion Engine Mk II', cost: 60, blurb: '+35% thrust, +25% top speed' },
  { id: 'scanner', name: 'Long-Range Scanner', cost: 50, blurb: 'Scan range 110 -> 190' },
  { id: 'cargo', name: 'Expanded Cargo Hold', cost: 40, blurb: 'Ore capacity 120 -> 240' },
  { id: 'shields', name: 'Shield Plating', cost: 70, blurb: '+50 max hull, repairs 25 now' },
];

export const PALETTE = {
  backdrop: '#04060e',
  space: '#070b1a',
  nebulaA: '#1c1440',
  nebulaB: '#0f2a33',
  nebulaC: '#33182e',
  hud: '#0a1226',
  hudEdge: '#2b3f66',
  text: '#eef3ff',
  muted: '#9fb0d0',
  amber: '#f2c94c',
  cyan: '#4fd8f7',
  green: '#7fe08a',
  red: '#ff6b5e',
  orange: '#ff9a3d',
  panel: '#0d1528',
  panelEdge: '#33456e',
  ship: '#dfe9ff',
  flame: '#ffb347',
  logText: '#c8d6f2',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-cartographer.best';
