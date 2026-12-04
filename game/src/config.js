// Every tuning number and colour in one place. The viewport is a fixed
// 1280x800 logical area; the renderer scales it to the window, and the camera
// follows the tug across a 3200x2000 sector, so no rule below depends on the
// screen size.

export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 3200, height: 2000 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** The charter: 10 sols, compressed to 480 real seconds of play. */
export const CHARTER_SECONDS = 480;

export const TUG = {
  radius: 16,
  turnRate: 3.4,
  thrust: 260,
  brake: 200,
  maxSpeed: 320,
  /** Passive drag, per second, so the tug drifts but never runs away. */
  drag: 0.12,
  fuelBurn: 1.1,
  towFuelBurn: 0.7,
};

export const ECONOMY = {
  startCredits: 40,
  startFuel: 100,
  maxFuel: 100,
  maxHull: 100,
  refuelCostPerUnit: 0.4,
  repairCostPerUnit: 0.6,
  scanBonus: 10,
  winCredits: 2500,
};

export const TOW = {
  attachRange: 100,
  cableLength: 90,
  spring: 6.0,
  damp: 1.4,
};

export const SCAN = { range: 150, holdSeconds: 1.2 };
export const DOCK = { range: 150 };
export const FLARE = { x: 2350, y: 700, radius: 260, hullPerSecond: 2.5 };
export const REACTOR_COUNTDOWN = 150;

/** The eight wreck sites of the Veyl Reach. Mass slows a tow; value is what
 * the waystation pays. Each carries one line of story for the discovery log. */
export const SITES = [
  {
    id: 'gull', name: 'MV Gull', kind: 'freighter', x: 700, y: 500,
    value: 180, mass: 2, radius: 26, colour: '#c98a4b',
    story: 'Freighter Gull: manifest lists 400 crates of seed grain. The crew got out. The grain did not.',
  },
  {
    id: 'halcyon', name: 'Halcyon', kind: 'liner', x: 2600, y: 600,
    value: 320, mass: 3, radius: 34, colour: '#7fb3d5',
    story: 'Liner Halcyon: 214 berths, all empty, all made. Someone folded every blanket before leaving.',
  },
  {
    id: 'tanker9', name: 'Tanker 9', kind: 'tanker', x: 900, y: 1600,
    value: 150, mass: 2, radius: 24, colour: '#d5a05a',
    story: 'Tanker 9: tanks still hold a quarter load of refined fuel. The gauge glass is cracked, not the tanks.',
  },
  {
    id: 'lantern', name: 'Lantern Station', kind: 'station', x: 2400, y: 1500,
    value: 260, mass: 2, radius: 30, colour: '#9fd6a4',
    story: 'Lantern Station: the telescopes still track the storm. The log ends mid-sentence: "it turned—".',
  },
  {
    id: 'pod-a', name: 'Rescue Pod A', kind: 'pod', x: 1500, y: 300,
    value: 90, mass: 1, radius: 14, colour: '#e8e4d8',
    story: 'Rescue Pod A: one survivor, a dog named Biscuit, asleep on the warm vent. Biscuit is fine.',
  },
  {
    id: 'pod-b', name: 'Rescue Pod B', kind: 'pod', x: 2900, y: 1100,
    value: 90, mass: 1, radius: 14, colour: '#e8e4d8',
    story: 'Rescue Pod B: empty, beacon still chirping its name into the dark. Someone will want it back.',
  },
  {
    id: 'meridian', name: 'Meridian', kind: 'flagship', x: 2900, y: 1800,
    value: 600, mass: 4, radius: 42, colour: '#b08fd5',
    story: 'Flagship Meridian: the convoy’s heart. Her reactor is unstable — salvage her fast, or she goes dark.',
    reactor: true,
  },
  {
    id: 'container', name: 'Cargo Container', kind: 'cargo', x: 500, y: 1100,
    value: 120, mass: 1, radius: 18, colour: '#d5d05a',
    story: 'Cargo container: stencilled "SPARE PARTS — DO NOT STACK". Someone stacked it anyway. It held.',
  },
];

export const STATION = { x: 1600, y: 1000, radius: 70, name: "Kestrel's Rest" };

/** Decorative planets: places on the map, never obstacles. */
export const PLANETS = [
  { x: 420, y: 1780, radius: 170, colour: '#c96a3b', ring: true, name: 'Ember' },
  { x: 2850, y: 280, radius: 130, colour: '#4b7ba6', ring: false, name: 'Tide' },
  { x: 1650, y: 190, radius: 70, colour: '#8a8f98', ring: false, name: 'Pale' },
];

export const ASTEROIDS = { count: 14, minRadius: 10, maxRadius: 26, maxSpeed: 26 };

export const PALETTE = {
  space: '#05070d',
  star: '#e8ecf4',
  panel: 'rgba(10, 16, 28, 0.88)',
  panelEdge: '#2a3a55',
  text: '#eef1f5',
  bright: '#ffd76a',
  muted: '#8b93a3',
  fuel: '#4fc3f7',
  hull: '#7fd6a4',
  credits: '#ffd76a',
  danger: '#e5534b',
  scan: '#7fe3d0',
  cable: '#c9d4e8',
  tug: '#e8b64c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best salvage total is kept between visits (this browser only). */
export const BEST_KEY = 'wrecklight.best';
