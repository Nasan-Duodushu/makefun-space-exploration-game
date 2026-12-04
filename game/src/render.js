// WRECKLIGHT renderer: everything the player sees, drawn on one canvas.
// Flat vector art, no images. The HUD is drawn on the canvas so the
// screenshots show the whole game: ship, map, planets, resource figures and
// the discovery log in one frame.

import {
  DOCK, ECONOMY, FLARE, PALETTE, PLANETS, SCAN, STATION, TOW, TUG, VIEW, WORLD,
} from './config.js';
import { mulberry32 } from './random.js';
import { SCREENS } from './world.js';

const STARS = [];
{
  const rng = mulberry32(20261204);
  for (let i = 0; i < 420; i++) {
    STARS.push({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      size: 0.6 + rng() * 1.8, layer: 0.25 + rng() * 0.55,
      twinkle: rng() * Math.PI * 2,
    });
  }
}

function cameraFor(world) {
  const tug = world.tug;
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, tug.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, tug.y - VIEW.height / 2));
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, fraction, colour, label, valueText) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x, y, Math.max(0, w * Math.max(0, Math.min(1, fraction))), h, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 6, y + h / 2);
}

function drawPlanet(ctx, planet, cam) {
  const x = planet.x - cam.x;
  const y = planet.y - cam.y;
  if (x < -planet.radius - 60 || x > VIEW.width + planet.radius + 60
    || y < -planet.radius - 60 || y > VIEW.height + planet.radius + 60) return;
  const grad = ctx.createRadialGradient(
    x - planet.radius * 0.35, y - planet.radius * 0.35, planet.radius * 0.1,
    x, y, planet.radius,
  );
  grad.addColorStop(0, planet.colour);
  grad.addColorStop(1, '#0a0d16');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands, so the planet reads as a place, not a disc.
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(x, y + i * planet.radius * 0.28, planet.radius * 0.92, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(230, 200, 140, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(x, y, planet.radius * 1.55, planet.radius * 0.34, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(238,241,245,0.75)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name.toUpperCase(), x, y + planet.radius + 20);
}

function drawSite(ctx, site, cam, world) {
  const x = site.x - cam.x;
  const y = site.y - cam.y;
  if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
  if (site.recovered) return;
  ctx.save();
  ctx.translate(x, y);
  // Blinking beacon on undiscovered sites.
  if (!site.discovered) {
    const blink = 0.5 + 0.5 * Math.sin(world.time * 3 + site.x);
    ctx.fillStyle = `rgba(255, 215, 106, ${0.25 + blink * 0.5})`;
    ctx.beginPath();
    ctx.arc(0, 0, site.radius + 12 + blink * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = site.colour;
  ctx.strokeStyle = 'rgba(238,241,245,0.85)';
  ctx.lineWidth = 2;
  if (site.kind === 'pod' || site.kind === 'cargo') {
    ctx.beginPath();
    ctx.arc(0, 0, site.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // A broken hull: two hull plates with a gap, so it reads as a wreck.
    ctx.beginPath();
    ctx.moveTo(-site.radius, -site.radius * 0.5);
    ctx.lineTo(-site.radius * 0.2, -site.radius * 0.7);
    ctx.lineTo(-site.radius * 0.1, site.radius * 0.4);
    ctx.lineTo(-site.radius, site.radius * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(site.radius * 0.25, -site.radius * 0.6);
    ctx.lineTo(site.radius, -site.radius * 0.3);
    ctx.lineTo(site.radius * 0.8, site.radius * 0.65);
    ctx.lineTo(site.radius * 0.15, site.radius * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (site.reactor && site.reactorLeft !== null && site.discovered) {
    ctx.fillStyle = site.reactorLeft > 30 ? PALETTE.bright : PALETTE.danger;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`REACTOR ${Math.ceil(site.reactorLeft)}s`, 0, -site.radius - 22);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.name, 0, site.radius + 18);
  ctx.fillStyle = site.discovered ? PALETTE.scan : PALETTE.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(site.discovered ? `${site.value} cr  ·  mass ${site.mass}` : 'UNSCANNED', 0, site.radius + 34);
  ctx.restore();
}

function drawTug(ctx, world, cam) {
  const tug = world.tug;
  const x = tug.x - cam.x;
  const y = tug.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tug.angle);
  if (tug.thrusting) {
    const flick = 14 + Math.random() * 10;
    ctx.fillStyle = 'rgba(255, 180, 80, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-TUG.radius, 5);
    ctx.lineTo(-TUG.radius - flick, 0);
    ctx.lineTo(-TUG.radius, -5);
    ctx.closePath();
    ctx.fill();
  }
  // The tug silhouette: a blunt workboat nose, a cargo spine, two tanks.
  ctx.fillStyle = PALETTE.tug;
  ctx.strokeStyle = '#3a2c10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(TUG.radius, 0);
  ctx.lineTo(TUG.radius * 0.4, -9);
  ctx.lineTo(-TUG.radius * 0.5, -9);
  ctx.lineTo(-TUG.radius, -5);
  ctx.lineTo(-TUG.radius, 5);
  ctx.lineTo(-TUG.radius * 0.5, 9);
  ctx.lineTo(TUG.radius * 0.4, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2a3a55';
  ctx.fillRect(-2, -4, 10, 8);
  ctx.fillStyle = '#eef1f5';
  ctx.beginPath();
  ctx.arc(TUG.radius * 0.55, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tow cable to the wreck in tow.
  if (world.tow) {
    const site = world.tow;
    ctx.strokeStyle = PALETTE.cable;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(site.x - cam.x, site.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Scan ring while a scan is in progress.
  if (world.scanTarget && world.scanProgress > 0) {
    const s = world.scanTarget;
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x - cam.x, s.y - cam.y, s.radius + 10, -Math.PI / 2, -Math.PI / 2 + world.scanProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawMinimap(ctx, world) {
  const mw = 200;
  const mh = 125;
  const mx = VIEW.width - mw - 16;
  const my = 16;
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, mx, my, mw, mh, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, mx, my, mw, mh, 6);
  ctx.stroke();
  for (const p of PLANETS) {
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, Math.max(3, p.radius * sx), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7fd6a4';
  ctx.beginPath();
  ctx.arc(mx + STATION.x * sx, my + STATION.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const site of world.sites) {
    if (site.recovered) continue;
    ctx.fillStyle = site.discovered ? '#ffd76a' : '#e5534b';
    ctx.beginPath();
    ctx.arc(mx + site.x * sx, my + site.y * sy, site.towed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#eef1f5';
  ctx.beginPath();
  ctx.arc(mx + world.tug.x * sx, my + world.tug.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP — VEYL REACH', mx, my + mh + 14);
}

function drawHud(ctx, world) {
  const tug = world.tug;
  const recovered = world.sites.filter((s) => s.recovered).length;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 16, 16, 300, 108, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, 16, 16, 300, 108, 8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.bright;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('WRECKLIGHT', 28, 42);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`${Math.round(tug.credits)} cr`, 220, 42);
  bar(ctx, 28, 52, 276, 18, tug.fuel / ECONOMY.maxFuel, PALETTE.fuel, 'FUEL', `${Math.round(tug.fuel)}`);
  bar(ctx, 28, 76, 276, 18, tug.hull / ECONOMY.maxHull, PALETTE.hull, 'HULL', `${Math.round(tug.hull)}`);
  const mins = Math.floor(world.clock / 60);
  const secs = Math.floor(world.clock % 60);
  ctx.fillStyle = world.clock < 60 ? PALETTE.danger : PALETTE.text;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`CHARTER  ${mins}:${String(secs).padStart(2, '0')}  ·  MANIFEST ${recovered}/8`, 28, 114);

  // Discovery log, bottom right: the newest entries on top.
  const logW = 330;
  const logH = 210;
  const lx = VIEW.width - logW - 16;
  const ly = VIEW.height - logH - 16;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, lx, ly, logW, logH, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, lx, ly, logW, logH, 8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.bright;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('DISCOVERY LOG', lx + 12, ly + 20);
  ctx.font = '12px system-ui, sans-serif';
  const recent = world.log.slice(-6);
  recent.forEach((entry, i) => {
    const y = ly + 42 + i * 26;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(formatLogTime(entry.time), lx + 12, y);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(fitLogText(ctx, entry.text, logW - 64), lx + 52, y);
  });

  // Context hint, bottom left.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const near = world.tow ? `Towing ${world.tow.name} — T to release, D to dock at the station`
    : 'W thrust · A/D steer · S brake · E scan · T tow · D dock · P pause · M mute';
  ctx.fillText(near, 16, VIEW.height - 24);
  if (world.navTarget) {
    ctx.fillStyle = PALETTE.scan;
    ctx.fillText(`NAV → ${world.navTarget.name}`, 16, VIEW.height - 44);
  }
}

function formatLogTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Truncate a log line to fit maxWidth pixels, with an ellipsis. */
function fitLogText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo) + '…';
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(5, 7, 13, 0.60)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.bright;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('WRECKLIGHT', VIEW.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Salvage Tug SV Kestrel  ·  the Veyl Reach', VIEW.width / 2, 252);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('The colony convoy Meridian Chain was lost in a solar storm.', VIEW.width / 2, 300);
  ctx.fillText('Eight wrecks drift in the dark. Your charter: bring the manifest home.', VIEW.width / 2, 326);
  ctx.fillText('Scan them, tow them, sell them — before the 10 sols run out.', VIEW.width / 2, 352);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('W thrust · A/D steer · S brake · E scan · T tow · D dock', VIEW.width / 2, 420);
  ctx.fillStyle = PALETTE.bright;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to launch', VIEW.width / 2, 470);
  if (world.best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Best salvage: ${world.best} cr`, VIEW.width / 2, 510);
  }
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5, 7, 13, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P or Esc to resume', VIEW.width / 2, VIEW.height / 2 + 30);
}

function drawEnd(ctx, world) {
  const r = world.result;
  ctx.fillStyle = 'rgba(5, 7, 13, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = r.won ? PALETTE.bright : PALETTE.danger;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(r.won ? 'MANIFEST COMPLETE' : 'CHARTER OVER', VIEW.width / 2, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '18px system-ui, sans-serif';
  const words = r.message.split(' ');
  let line = '';
  let y = 268;
  for (const word of words) {
    if ((line + ' ' + word).trim().length > 62) {
      ctx.fillText(line.trim(), VIEW.width / 2, y);
      y += 26;
      line = word;
    } else {
      line += ' ' + word;
    }
  }
  ctx.fillText(line.trim(), VIEW.width / 2, y);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`Salvage banked: ${r.credits} cr   ·   Sites home: ${r.recovered}/${r.total}   ·   Time: ${Math.floor(r.timeUsed / 60)}:${String(r.timeUsed % 60).padStart(2, '0')}`, VIEW.width / 2, y + 60);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press R to run the charter again', VIEW.width / 2, y + 100);
}

/** Draw the whole frame for the current world state. */
export function render(ctx, world) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cam = cameraFor(world);

  // Parallax starfield: each star drifts slower than the camera by its layer.
  for (const star of STARS) {
    let px = (star.x - cam.x * star.layer) % VIEW.width;
    let py = (star.y - cam.y * star.layer) % VIEW.height;
    if (px < 0) px += VIEW.width;
    if (py < 0) py += VIEW.height;
    const alpha = 0.45 + 0.35 * Math.sin(world.time * 1.5 + star.twinkle);
    ctx.fillStyle = `rgba(232, 236, 244, ${alpha})`;
    ctx.fillRect(px, py, star.size, star.size);
  }

  // Solar flare zone, when active.
  if (world.flareActive) {
    const fx = FLARE.x - cam.x;
    const fy = FLARE.y - cam.y;
    const pulse = 0.10 + 0.06 * Math.sin(world.time * 4);
    ctx.fillStyle = `rgba(229, 83, 75, ${pulse})`;
    ctx.beginPath();
    ctx.arc(fx, fy, FLARE.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(229, 83, 75, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(fx, fy, FLARE.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR FLARE', fx, fy - FLARE.radius - 8);
  }

  for (const planet of PLANETS) drawPlanet(ctx, planet, cam);

  // The waystation.
  {
    const sx = STATION.x - cam.x;
    const sy = STATION.y - cam.y;
    ctx.fillStyle = '#2a3a55';
    ctx.strokeStyle = '#7fd6a4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, STATION.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(127, 214, 164, 0.6)';
    ctx.beginPath();
    ctx.arc(sx, sy, STATION.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(STATION.name.toUpperCase(), sx, sy - STATION.radius - 14);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('DOCK HERE — SELL · REFUEL · REPAIR', sx, sy + STATION.radius + 18);
  }

  // Nav marker line to the chosen site.
  if (world.navTarget && !world.navTarget.recovered) {
    ctx.strokeStyle = 'rgba(127, 227, 208, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(world.tug.x - cam.x, world.tug.y - cam.y);
    ctx.lineTo(world.navTarget.x - cam.x, world.navTarget.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const rock of world.asteroids) {
    const rx = rock.x - cam.x;
    const ry = rock.y - cam.y;
    if (rx < -40 || rx > VIEW.width + 40 || ry < -40 || ry > VIEW.height + 40) continue;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#5a5148';
    ctx.strokeStyle = '#8a8078';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-rock.radius, -rock.radius * 0.4);
    ctx.lineTo(-rock.radius * 0.3, -rock.radius);
    ctx.lineTo(rock.radius * 0.7, -rock.radius * 0.5);
    ctx.lineTo(rock.radius, rock.radius * 0.4);
    ctx.lineTo(rock.radius * 0.2, rock.radius);
    ctx.lineTo(-rock.radius * 0.7, rock.radius * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (const site of world.sites) drawSite(ctx, site, cam, world);
  drawTug(ctx, world, cam);

  if (world.screen === SCREENS.PLAY || world.screen === SCREENS.PAUSE) {
    drawHud(ctx, world);
    drawMinimap(ctx, world);
  }
  if (world.screen === SCREENS.TITLE) drawTitle(ctx, world);
  if (world.screen === SCREENS.PAUSE) drawPause(ctx);
  if (world.screen === SCREENS.END) {
    drawHud(ctx, world);
    drawEnd(ctx, world);
  }
}
