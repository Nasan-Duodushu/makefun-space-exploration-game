// WRECKLIGHT world: the tug, the eight wreck sites, the waystation, the
// drifting asteroids and the solar flare. Pure state plus a fixed-step update;
// rendering lives in render.js and input in input.js.

import {
  ASTEROIDS, CHARTER_SECONDS, DOCK, ECONOMY, FLARE, PLANETS, REACTOR_COUNTDOWN,
  SCAN, SITES, STATION, STEP, TOW, TUG, WORLD,
} from './config.js';
import { floatBetween, mulberry32 } from './random.js';

export const SCREENS = { TITLE: 'title', PLAY: 'play', PAUSE: 'pause', END: 'end' };

/** Build a fresh world. `seed` fixes asteroid drift and flare timing. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS.count; i++) {
    const angle = rng() * Math.PI * 2;
    asteroids.push({
      x: floatBetween(rng, 200, WORLD.width - 200),
      y: floatBetween(rng, 200, WORLD.height - 200),
      radius: floatBetween(rng, ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      vx: Math.cos(angle) * floatBetween(rng, 4, ASTEROIDS.maxSpeed),
      vy: Math.sin(angle) * floatBetween(rng, 4, ASTEROIDS.maxSpeed),
      spin: floatBetween(rng, -0.6, 0.6),
      rot: rng() * Math.PI * 2,
    });
  }
  return {
    seed,
    screen: SCREENS.TITLE,
    time: 0,
    clock: CHARTER_SECONDS,
    tug: {
      x: STATION.x, y: STATION.y - 130, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: ECONOMY.startFuel, hull: ECONOMY.maxHull,
      credits: ECONOMY.startCredits, thrusting: false,
    },
    sites: SITES.map((s) => ({
      ...s, x: s.x, y: s.y, vx: 0, vy: 0,
      discovered: false, recovered: false, towed: false,
      reactorLeft: s.reactor ? REACTOR_COUNTDOWN : null,
    })),
    asteroids,
    tow: null,
    scanProgress: 0,
    scanTarget: null,
    navTarget: null,
    flareActive: false,
    flareTimer: 45,
    log: [
      { time: 0, text: 'Charter opened: 10 sols to clear the Veyl Reach manifest. Eight sites. One tug. Go.' },
    ],
    events: [],
    result: null,
    best: 0,
  };
}

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function clampToWorld(body, radius) {
  if (body.x < radius) { body.x = radius; body.vx = Math.abs(body.vx) * 0.5; }
  if (body.x > WORLD.width - radius) { body.x = WORLD.width - radius; body.vx = -Math.abs(body.vx) * 0.5; }
  if (body.y < radius) { body.y = radius; body.vy = Math.abs(body.vy) * 0.5; }
  if (body.y > WORLD.height - radius) { body.y = WORLD.height - radius; body.vy = -Math.abs(body.vy) * 0.5; }
}

function logLine(world, text) {
  world.log.push({ time: world.time, text });
  if (world.log.length > 40) world.log.shift();
}

function emit(world, kind, detail) {
  world.events.push({ kind, ...detail });
}

/** The nearest site within `range` of the tug, or null. */
export function nearestSite(world, range) {
  let bestSite = null;
  let bestDist = range;
  for (const site of world.sites) {
    if (site.recovered) continue;
    const d = distance(world.tug.x, world.tug.y, site.x, site.y);
    if (d < bestDist) { bestDist = d; bestSite = site; }
  }
  return bestSite;
}

function nearestAsteroid(world, range) {
  for (const rock of world.asteroids) {
    if (distance(world.tug.x, world.tug.y, rock.x, rock.y) < range + rock.radius) return rock;
  }
  return null;
}

/** Attach or release the tow cable. Returns a message for the log. */
export function toggleTow(world) {
  const tug = world.tug;
  if (world.tow) {
    const site = world.tow;
    site.towed = false;
    site.vx = tug.vx * 0.6;
    site.vy = tug.vy * 0.6;
    world.tow = null;
    emit(world, 'tow-release', { site: site.id });
    return `Released the tow on ${site.name}.`;
  }
  const site = nearestSite(world, TOW.attachRange);
  if (!site) return null;
  site.towed = true;
  world.tow = site;
  emit(world, 'tow-attach', { site: site.id });
  return `Cable on ${site.name} — she is heavy, fly her gentle.`;
}

/** Dock at the waystation: sell towed salvage, refuel, repair. */
export function dock(world) {
  const tug = world.tug;
  const d = distance(tug.x, tug.y, STATION.x, STATION.y);
  if (d > DOCK.range) return null;
  const lines = [];
  if (world.tow) {
    const site = world.tow;
    site.towed = false;
    site.recovered = true;
    world.tow = null;
    tug.credits += site.value;
    lines.push(`Sold ${site.name} salvage: +${site.value} cr.`);
    emit(world, 'salvage', { site: site.id, value: site.value });
  }
  const fuelNeed = ECONOMY.maxFuel - tug.fuel;
  const fuelCost = Math.ceil(fuelNeed * ECONOMY.refuelCostPerUnit);
  if (fuelNeed > 0.5 && tug.credits >= fuelCost) {
    tug.credits -= fuelCost;
    tug.fuel = ECONOMY.maxFuel;
    lines.push(`Refuelled to full: -${fuelCost} cr.`);
  } else if (fuelNeed > 0.5 && tug.credits > 0) {
    const afford = Math.floor(tug.credits / ECONOMY.refuelCostPerUnit);
    tug.credits -= Math.ceil(afford * ECONOMY.refuelCostPerUnit);
    tug.fuel = Math.min(ECONOMY.maxFuel, tug.fuel + afford);
    lines.push(`Refuelled what the purse allowed: +${afford} fuel.`);
  }
  const hullNeed = ECONOMY.maxHull - tug.hull;
  const repairCost = Math.ceil(hullNeed * ECONOMY.repairCostPerUnit);
  if (hullNeed > 0.5 && tug.credits >= repairCost) {
    tug.credits -= repairCost;
    tug.hull = ECONOMY.maxHull;
    lines.push(`Hull patched to full: -${repairCost} cr.`);
  } else if (hullNeed > 0.5 && tug.credits > 0) {
    const afford = Math.floor(tug.credits / ECONOMY.repairCostPerUnit);
    tug.credits -= Math.ceil(afford * ECONOMY.repairCostPerUnit);
    tug.hull = Math.min(ECONOMY.maxHull, tug.hull + afford);
    lines.push(`Patched what the purse allowed: +${afford} hull.`);
  }
  if (lines.length === 0) return 'Docked. Nothing to sell, tanks and hull already full.';
  emit(world, 'dock', {});
  return lines.join(' ');
}

/** One fixed step of the simulation. `input` is {left, right, thrust, brake, scan}. */
export function stepWorld(world, input) {
  if (world.screen !== SCREENS.PLAY) return;
  world.time += STEP;
  world.clock -= STEP;
  const tug = world.tug;

  // --- steering and thrust ---
  if (input.left) tug.angle -= TUG.turnRate * STEP;
  if (input.right) tug.angle += TUG.turnRate * STEP;
  const towMass = world.tow ? world.tow.mass : 0;
  const accel = TUG.thrust / (1 + towMass * 0.35);
  tug.thrusting = false;
  if (input.thrust && tug.fuel > 0) {
    tug.vx += Math.cos(tug.angle) * accel * STEP;
    tug.vy += Math.sin(tug.angle) * accel * STEP;
    tug.fuel -= (TUG.fuelBurn + (world.tow ? TUG.towFuelBurn : 0)) * STEP;
    tug.thrusting = true;
  }
  if (input.brake) {
    const speed = Math.hypot(tug.vx, tug.vy);
    if (speed > 1) {
      const cut = Math.min(speed, TUG.brake * STEP);
      tug.vx -= (tug.vx / speed) * cut;
      tug.vy -= (tug.vy / speed) * cut;
    }
  }
  const dragFactor = Math.max(0, 1 - TUG.drag * STEP);
  tug.vx *= dragFactor;
  tug.vy *= dragFactor;
  const speed = Math.hypot(tug.vx, tug.vy);
  if (speed > TUG.maxSpeed) {
    tug.vx = (tug.vx / speed) * TUG.maxSpeed;
    tug.vy = (tug.vy / speed) * TUG.maxSpeed;
  }
  tug.x += tug.vx * STEP;
  tug.y += tug.vy * STEP;
  clampToWorld(tug, TUG.radius);
  if (tug.fuel < 0) tug.fuel = 0;

  // --- towed wreck follows the cable like a spring ---
  if (world.tow) {
    const site = world.tow;
    const dx = tug.x - site.x;
    const dy = tug.y - site.y;
    const dist = Math.hypot(dx, dy) || 1;
    const stretch = dist - TOW.cableLength;
    if (stretch > 0) {
      const pull = stretch * TOW.spring;
      site.vx += (dx / dist) * pull * STEP;
      site.vy += (dy / dist) * pull * STEP;
    } else if (dist < TOW.cableLength * 0.5) {
      // Keep the wreck off the tug's hull: push it back out along the cable.
      const push = (TOW.cableLength * 0.5 - dist) * TOW.spring;
      site.vx -= (dx / dist) * push * STEP;
      site.vy -= (dy / dist) * push * STEP;
    }
    site.vx += (tug.vx - site.vx) * TOW.damp * STEP;
    site.vy += (tug.vy - site.vy) * TOW.damp * STEP;
    site.x += site.vx * STEP;
    site.y += site.vy * STEP;
    clampToWorld(site, site.radius);
  }

  // --- asteroids drift and hurt ---
  for (const rock of world.asteroids) {
    rock.x += rock.vx * STEP;
    rock.y += rock.vy * STEP;
    rock.rot += rock.spin * STEP;
    clampToWorld(rock, rock.radius);
  }
  const hit = nearestAsteroid(world, TUG.radius);
  if (hit) {
    tug.hull -= 8;
    tug.vx = -tug.vx * 0.4 + hit.vx * 0.5;
    tug.vy = -tug.vy * 0.4 + hit.vy * 0.5;
    hit.vx = -hit.vx;
    hit.vy = -hit.vy;
    logLine(world, 'Hull strike on a drifting rock — -8 hull. Mind the field.');
    emit(world, 'hit', { damage: 8 });
  }

  // --- solar flare: a warning zone that cooks the hull ---
  world.flareTimer -= STEP;
  if (world.flareTimer <= 0) {
    world.flareActive = !world.flareActive;
    world.flareTimer = world.flareActive ? 20 : 45;
    if (world.flareActive) {
      logLine(world, 'SOLAR FLARE: radiation over the north-east field. Keep clear.');
      emit(world, 'flare-start', {});
    }
  }
  if (world.flareActive) {
    const d = distance(tug.x, tug.y, FLARE.x, FLARE.y);
    if (d < FLARE.radius) {
      tug.hull -= FLARE.hullPerSecond * STEP;
      if (Math.floor(world.time * 2) !== Math.floor((world.time - STEP) * 2)) {
        emit(world, 'flare-burn', {});
      }
    }
  }

  // --- scanning: hold E near an undiscovered site ---
  const target = nearestSite(world, SCAN.range);
  if (input.scan && target && !target.discovered) {
    if (world.scanTarget !== target) {
      world.scanTarget = target;
      world.scanProgress = 0;
    }
    world.scanProgress += STEP / SCAN.holdSeconds;
    if (world.scanProgress >= 1) {
      target.discovered = true;
      tug.credits += ECONOMY.scanBonus;
      logLine(world, `SCAN: ${target.name} — ${target.story}`);
      emit(world, 'discover', { site: target.id });
      world.scanProgress = 0;
      world.scanTarget = null;
    }
  } else {
    world.scanProgress = 0;
    world.scanTarget = null;
  }

  // --- the Meridian's reactor counts down once discovered ---
  for (const site of world.sites) {
    if (site.reactor && site.discovered && !site.recovered && site.reactorLeft !== null) {
      site.reactorLeft -= STEP;
      if (site.reactorLeft <= 0) {
        site.reactorLeft = 0;
        site.value = Math.floor(site.value / 2);
        logLine(world, 'Meridian’s reactor went dark. Her salvage value is halved — she is still worth the tow.');
        emit(world, 'reactor-dark', {});
      }
    }
  }

  // --- win / lose ---
  const recovered = world.sites.filter((s) => s.recovered).length;
  if (recovered === SITES.length || tug.credits >= ECONOMY.winCredits) {
    endMission(world, true, recovered === SITES.length
      ? 'Manifest complete — every wreck of the Meridian Chain is home.'
      : 'Salvage target reached — the charter pays out in full.');
  } else if (tug.hull <= 0) {
    tug.hull = 0;
    endMission(world, false, 'The Kestrel broke up in the field. The manifest stays open for the next tug.');
  } else if (world.clock <= 0) {
    world.clock = 0;
    endMission(world, false, `Charter ended: ${recovered} of ${SITES.length} sites home. The Reach keeps the rest.`);
  }
}

function endMission(world, won, message) {
  world.screen = SCREENS.END;
  const recovered = world.sites.filter((s) => s.recovered).length;
  world.result = {
    won,
    message,
    credits: Math.round(world.tug.credits),
    recovered,
    total: SITES.length,
    timeUsed: Math.round(world.time),
  };
  logLine(world, message);
  emit(world, won ? 'mission-won' : 'mission-lost', { credits: world.result.credits });
}

/** Planets are decoration; export their table for the renderer. */
export { PLANETS };
