// WRECKLIGHT shot staging: deterministic scenes for the screenshots.
// Each shot sets up a world state that shows the game at its best, then
// main.js marks the frame ready with window.__shotReady.

import { SCREENS, createWorld } from './world.js';
import { STATION } from './config.js';

/** Build a world staged for the named shot. */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name === 'start') {
    world.screen = SCREENS.TITLE;
    return world;
  }
  if (name === 'play') {
    // Mid-flight: the tug towing the Gull past Ember, fuel half spent, two
    // sites already scanned and logged.
    world.screen = SCREENS.PLAY;
    world.time = 182;
    world.clock = 480 - 182;
    const tug = world.tug;
    tug.x = 700;
    tug.y = 1350;
    tug.vx = 120;
    tug.vy = -40;
    tug.angle = -0.5;
    tug.fuel = 54;
    tug.hull = 82;
    tug.credits = 246;
    tug.thrusting = true;
    const gull = world.sites.find((s) => s.id === 'gull');
    gull.discovered = true;
    gull.towed = true;
    gull.x = 630;
    gull.y = 1420;
    world.tow = gull;
    const pod = world.sites.find((s) => s.id === 'pod-a');
    pod.discovered = true;
    world.log.push(
      { time: 64, text: 'SCAN: MV Gull — Freighter Gull: manifest lists 400 crates of seed grain.' },
      { time: 141, text: 'Cable on MV Gull — she is heavy, fly her gentle.' },
      { time: 168, text: 'SCAN: Rescue Pod A — one survivor, a dog named Biscuit, asleep on the vent.' },
    );
    return world;
  }
  if (name === 'discover') {
    // The flagship scan: the Meridian's reactor clock running, log full.
    world.screen = SCREENS.PLAY;
    world.time = 301;
    world.clock = 480 - 301;
    const tug = world.tug;
    tug.x = 2740;
    tug.y = 1650;
    tug.vx = 30;
    tug.vy = -20;
    tug.angle = -1.2;
    tug.fuel = 31;
    tug.hull = 64;
    tug.credits = 812;
    const meridian = world.sites.find((s) => s.id === 'meridian');
    meridian.discovered = true;
    meridian.reactorLeft = 87;
    // Stage the flagship left of the discovery-log panel (the camera clamps
    // at the sector's right edge, so the site itself moves, not the tug).
    meridian.x = 2700;
    meridian.y = 1750;
    world.scanTarget = meridian;
    world.scanProgress = 0.72;
    const halcyon = world.sites.find((s) => s.id === 'halcyon');
    halcyon.discovered = true;
    const lantern = world.sites.find((s) => s.id === 'lantern');
    lantern.discovered = true;
    world.log.push(
      { time: 96, text: 'SCAN: Halcyon — 214 berths, all empty, all made. Someone folded every blanket.' },
      { time: 187, text: 'SCAN: Lantern Station — the telescopes still track the storm.' },
      { time: 243, text: 'SOLAR FLARE: radiation over the north-east field. Keep clear.' },
      { time: 289, text: 'SCAN: Meridian — the convoy’s heart. Her reactor is unstable.' },
    );
    return world;
  }
  if (name === 'end') {
    // Mission complete: every site home, salvage banked.
    world.screen = SCREENS.END;
    world.time = 402;
    world.clock = 78;
    const tug = world.tug;
    tug.x = STATION.x;
    tug.y = STATION.y - 130;
    tug.fuel = 22;
    tug.hull = 71;
    tug.credits = 2640;
    for (const site of world.sites) {
      site.discovered = true;
      site.recovered = true;
    }
    world.result = {
      won: true,
      message: 'Manifest complete — every wreck of the Meridian Chain is home.',
      credits: 2640,
      recovered: 8,
      total: 8,
      timeUsed: 402,
    };
    world.log.push(
      { time: 388, text: 'Sold Meridian salvage: +600 cr.' },
      { time: 402, text: 'Manifest complete — every wreck of the Meridian Chain is home.' },
    );
    return world;
  }
  return world;
}
