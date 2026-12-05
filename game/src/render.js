// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. A camera follows the ship across the star map; the
// HUD, the discovery log and a star-chart minimap are always on screen, so every
// frame reads as a space exploration game at a glance.
import { FIELD, FONT, PALETTE, SCAN, UPGRADES, WORLD } from './config.js';
import { KIND_ANOMALY } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const LOG_WIDTH = 316;
const LOG_X = FIELD.width - LOG_WIDTH - 14;
const LOG_Y = 86;
const LOG_MAX = 4;
const MAP_W = 236;
const MAP_H = 132;
const MAP_X = 14;
const MAP_Y = FIELD.height - MAP_H - 40;
const SHOP = { width: 560, height: 380 };

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `600 ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function panel(x, y, w, h, fill, edge) {
    context.fillStyle = fill ?? PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = edge ?? PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  }

  function drawBackground(state, time) {
    context.fillStyle = PALETTE.space;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebulae, dim and large, give the sector its colour.
    for (const n of state.nebulae) {
      const sx = n.x - camera.x;
      const sy = n.y - camera.y;
      if (sx < -n.r || sx > FIELD.width + n.r || sy < -n.r || sy > FIELD.height + n.r) continue;
      const grad = context.createRadialGradient(sx, sy, 0, sx, sy, n.r);
      grad.addColorStop(0, n.color);
      grad.addColorStop(1, 'rgba(7,11,26,0)');
      context.fillStyle = grad;
      context.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
    }
    // Stars twinkle on a fixed 4-second cycle driven by sim time, so shots are deterministic.
    for (const s of state.stars) {
      const sx = s.x - camera.x;
      const sy = s.y - camera.y;
      if (sx < 0 || sx > FIELD.width || sy < 0 || sy > FIELD.height) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.6 + s.tw);
      context.globalAlpha = tw;
      context.fillStyle = '#dfe8ff';
      context.fillRect(sx, sy, s.r, s.r);
    }
    context.globalAlpha = 1;
  }

  function drawField(state, time) {
    // Asteroid fields: a hazard ring and its rocks.
    for (const field of state.fields) {
      const fx = field.x - camera.x;
      const fy = field.y - camera.y;
      if (fx < -field.radius || fx > FIELD.width + field.radius || fy < -field.radius || fy > FIELD.height + field.radius) continue;
      context.strokeStyle = 'rgba(255,107,94,0.35)';
      context.lineWidth = 2;
      context.setLineDash([10, 8]);
      context.beginPath();
      context.arc(fx, fy, field.radius, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      if (fx > 80 && fx < FIELD.width - 80 && fy - field.radius - 8 > 10) {
        text('ASTEROID FIELD', fx, fy - field.radius - 8, 13, 'rgba(255,107,94,0.85)', 'center');
      }
      const shades = ['#5a5468', '#6e6880', '#4a4456'];
      for (const rock of field.rocks) {
        context.fillStyle = shades[rock.shade];
        context.beginPath();
        context.arc(rock.x - camera.x, rock.y - camera.y, rock.r, 0, Math.PI * 2);
        context.fill();
      }
    }

    // Systems: star, orbit rings, planets with labels, survey ticks.
    for (const system of state.systems) {
      const sx = system.x - camera.x;
      const sy = system.y - camera.y;
      if (sx < -420 || sx > FIELD.width + 420 || sy < -420 || sy > FIELD.height + 420) continue;
      const glow = context.createRadialGradient(sx, sy, 0, sx, sy, system.starR * 3.2);
      glow.addColorStop(0, system.starColor);
      glow.addColorStop(0.35, system.starColor + '55');
      glow.addColorStop(1, 'rgba(7,11,26,0)');
      context.fillStyle = glow;
      context.fillRect(sx - system.starR * 3.2, sy - system.starR * 3.2, system.starR * 6.4, system.starR * 6.4);
      context.fillStyle = system.starColor;
      context.beginPath();
      context.arc(sx, sy, system.starR, 0, Math.PI * 2);
      context.fill();
      // Only label a star whose name fits on the field, so no half-clipped name
      // bleeds in from an edge.
      const labelFits = sx > 80 && sx < FIELD.width - 80 && sy > 50 && sy < FIELD.height - 30;
      if (labelFits) {
        text(system.name.toUpperCase(), sx, sy - system.starR - 10, 14, PALETTE.text, 'center');
        const done = system.surveyed === system.total;
        text(done ? '✓ SURVEYED' : `${system.surveyed}/${system.total} SURVEYED`, sx, sy + system.starR + 20, 12, done ? PALETTE.green : PALETTE.muted, 'center');
      }
      for (const planet of system.planets) {
        const px = planet.x - camera.x;
        const py = planet.y - camera.y;
        // Skip planets (and their labels) whose centre is off the field, so no
        // half-clipped name bleeds in from an edge.
        if (px < -90 || px > FIELD.width + 90 || py < -90 || py > FIELD.height + 90) continue;
        context.strokeStyle = 'rgba(159,176,208,0.22)';
        context.lineWidth = 1;
        context.beginPath();
        context.arc(sx, sy, Math.hypot(planet.x - system.x, planet.y - system.y), 0, Math.PI * 2);
        context.stroke();
        drawPlanet(planet, px, py);
      }
    }

    // Anomalies: a pulsing diamond marker.
    for (const anomaly of state.anomalies) {
      const ax = anomaly.x - camera.x;
      const ay = anomaly.y - camera.y;
      if (ax < -60 || ax > FIELD.width + 60 || ay < -60 || ay > FIELD.height + 60) continue;
      const pulse = 1 + 0.12 * Math.sin(time * 2.4);
      context.save();
      context.translate(ax, ay);
      context.rotate(Math.PI / 4);
      context.fillStyle = anomaly.surveyed ? '#5a5478' : '#c9a7ff';
      const r = 13 * pulse;
      context.fillRect(-r / 2, -r / 2, r, r);
      context.restore();
      context.fillStyle = '#c9a7ff';
      context.beginPath();
      context.arc(ax, ay, 3, 0, Math.PI * 2);
      context.fill();
      if (ax > 70 && ax < FIELD.width - 70 && ay > 40 && ay < FIELD.height - 10) {
        text(anomaly.surveyed ? `✓ ${anomaly.name}` : `? ${anomaly.name}`, ax, ay - 22, 13, anomaly.surveyed ? PALETTE.muted : '#e3d4ff', 'center');
      }
    }

    // Fuel depots: a small station with a fuel glyph.
    for (const depot of state.depots) {
      const dx = depot.x - camera.x;
      const dy = depot.y - camera.y;
      if (dx < -60 || dx > FIELD.width + 60 || dy < -60 || dy > FIELD.height + 60) continue;
      context.fillStyle = '#2b3f66';
      context.fillRect(dx - 16, dy - 10, 32, 20);
      context.fillStyle = PALETTE.amber;
      context.fillRect(dx - 4, dy - 16, 8, 8);
      if (dx > 50 && dx < FIELD.width - 50 && dy > -10 && dy < FIELD.height - 60) {
        text(depot.name.toUpperCase(), dx, dy + 30, 12, PALETTE.amber, 'center');
        text('FUEL', dx, dy + 46, 11, PALETTE.muted, 'center');
      }
    }

    drawShip(state, time);
    drawCourse(state);
    drawScan(state);
  }

  function drawPlanet(planet, px, py) {
    if (planet.ring) {
      context.strokeStyle = 'rgba(238,243,255,0.55)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(px, py, planet.radius * 1.7, planet.radius * 0.5, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = planet.color;
    context.beginPath();
    context.arc(px, py, planet.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(0,0,0,0.22)';
    for (const crater of planet.craters) {
      context.beginPath();
      context.arc(px + crater.dx, py + crater.dy, crater.r, 0, Math.PI * 2);
      context.fill();
    }
    // A surveyed planet wears a green ring; an unscanned one a faint amber one.
    context.strokeStyle = planet.surveyed ? PALETTE.green : 'rgba(242,201,76,0.8)';
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(px, py, planet.radius + 6, 0, Math.PI * 2);
    context.stroke();
    // Labels only when they fit on the field: a planet peeking in at an edge
    // is drawn, but its name must not arrive as a clipped fragment.
    if (px > 60 && px < FIELD.width - 60 && py > 50 && py < FIELD.height - 45) {
      text(planet.surveyed ? `✓ ${planet.name}` : planet.name, px, py - planet.radius - 12, 14, PALETTE.text, 'center');
      text(planet.type, px, py + planet.radius + 18, 12, PALETTE.muted, 'center');
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    const sx = ship.x - camera.x;
    const sy = ship.y - camera.y;
    const blink = state.damageFlash > 0 && Math.floor(time * 12) % 2 === 0;
    if (blink) return;
    context.save();
    context.translate(sx, sy);
    context.rotate(ship.angle);
    if (ship.flame > 0) {
      const len = 16 + 10 * ship.flame + 4 * Math.sin(time * 40);
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.moveTo(-12, -5);
      context.lineTo(-12 - len, 0);
      context.lineTo(-12, 5);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(18, 0);
    context.lineTo(-12, -10);
    context.lineTo(-6, 0);
    context.lineTo(-12, 10);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.arc(2, 0, 4.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    text('SS WAYFINDER', sx, sy + 30, 12, PALETTE.text, 'center');
  }

  function drawCourse(state) {
    if (!state.course) return;
    const cx = state.course.x - camera.x;
    const cy = state.course.y - camera.y;
    context.strokeStyle = 'rgba(79,216,247,0.7)';
    context.lineWidth = 1.5;
    context.setLineDash([6, 6]);
    context.beginPath();
    context.moveTo(state.ship.x - camera.x, state.ship.y - camera.y);
    context.lineTo(cx, cy);
    context.stroke();
    context.setLineDash([]);
    context.beginPath();
    context.arc(cx, cy, 8, 0, Math.PI * 2);
    context.stroke();
  }

  function drawScan(state) {
    if (!state.scanTarget) return;
    const t = state.scanTarget;
    const tx = t.x - camera.x;
    const ty = t.y - camera.y;
    context.strokeStyle = 'rgba(127,224,138,0.9)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(state.ship.x - camera.x, state.ship.y - camera.y);
    context.lineTo(tx, ty);
    context.stroke();
    const r = t.radius + 16;
    context.beginPath();
    context.arc(tx, ty, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scanProgress);
    context.stroke();
    text(`SCANNING ${Math.round(state.scanProgress * 100)}%`, tx, ty - r - 10, 13, PALETTE.green, 'center');
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, 64);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, 64, FIELD.width, 2);
    const fuelColor = state.fuel < 20 ? PALETTE.red : state.fuel < 45 ? PALETTE.amber : PALETTE.green;
    const hullColor = state.hull < 30 ? PALETTE.red : state.hull < 60 ? PALETTE.amber : PALETTE.green;
    text('⛽ FUEL', 16, 26, 16, PALETTE.muted);
    text(`${Math.round(state.fuel)}`, 16, 52, 22, fuelColor);
    text('🛡 HULL', 130, 26, 16, PALETTE.muted);
    text(`${Math.round(state.hull)}`, 130, 52, 22, hullColor);
    text('◈ ORE', 250, 26, 16, PALETTE.muted);
    text(`${state.ore}/${state.oreMax}`, 250, 52, 22, PALETTE.amber);
    text('✦ DATA', 390, 26, 16, PALETTE.muted);
    text(`${state.data}`, 390, 52, 22, PALETTE.cyan);
    text('¤ CREDITS', 510, 26, 16, PALETTE.muted);
    text(`${state.credits}`, 510, 52, 22, PALETTE.amber);
    text('SOL', 650, 26, 16, PALETTE.muted);
    text(`${state.sol}`, 650, 52, 22, PALETTE.text);
    text('SYSTEMS', 730, 26, 16, PALETTE.muted);
    text(`${state.systemsDone}/8`, 730, 52, 22, state.systemsDone === 8 ? PALETTE.green : PALETTE.text);
    text('SURVEYED', 840, 26, 16, PALETTE.muted);
    text(`${state.surveyed}/${state.totalTargets}`, 840, 52, 22, PALETTE.text);
    text('STARLIGHT CARTOGRAPHER', FIELD.width - 16, 30, 17, PALETTE.text, 'right');
    text('U: outfitter  •  P: pause', FIELD.width - 16, 54, 13, PALETTE.muted, 'right');
    if (state.fuel <= 0 && !state.won && !state.lost) {
      text('⚠ TANKS DRY — reach a fuel depot!', FIELD.width / 2, 96, 18, PALETTE.red, 'center');
    } else if (state.refuelling) {
      text('⛽ Refuelling at depot…', FIELD.width / 2, 96, 18, PALETTE.green, 'center');
    }
  }

  function drawLog(state) {
    panel(LOG_X, LOG_Y, LOG_WIDTH, 26 + LOG_MAX * 3 * 18 + 12, 'rgba(10,18,38,0.82)');
    text('📋 EXPEDITION LOG', LOG_X + 12, LOG_Y + 19, 14, PALETTE.amber);
    const entries = state.log.slice(-LOG_MAX);
    if (entries.length === 0) {
      text('No discoveries yet —', LOG_X + 12, LOG_Y + 46, 14, PALETTE.logText);
      text('chart the sector!', LOG_X + 12, LOG_Y + 68, 14, PALETTE.logText);
    }
    let y = LOG_Y + 42;
    for (let i = 0; i < entries.length; i += 1) {
      const wrapped = wrap(entries[i], 34);
      for (const line of wrapped) {
        if (y > LOG_Y + 26 + LOG_MAX * 3 * 18) break;
        text(line, LOG_X + 12, y, 13, PALETTE.logText);
        y += 18;
      }
    }
  }

  function wrap(line, width) {
    const lines = [];
    let rest = line;
    while (rest.length > width) {
      const cut = rest.lastIndexOf(' ', width);
      if (cut <= 0) {
        lines.push(rest.slice(0, width));
        rest = rest.slice(width);
      } else {
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut + 1);
      }
    }
    lines.push(rest);
    return lines;
  }

  function drawMinimap(state) {
    panel(MAP_X, MAP_Y, MAP_W, MAP_H, 'rgba(10,18,38,0.82)');
    text('STAR CHART', MAP_X + 10, MAP_Y + 18, 13, PALETTE.amber);
    const sx = MAP_W / WORLD.width;
    const sy = MAP_H / WORLD.height;
    const ox = MAP_X;
    const oy = MAP_Y;
    for (const field of state.fields) {
      context.fillStyle = 'rgba(255,107,94,0.4)';
      context.beginPath();
      context.arc(ox + field.x * sx, oy + field.y * sy, Math.max(3, field.radius * sx), 0, Math.PI * 2);
      context.fill();
    }
    for (const system of state.systems) {
      const done = system.surveyed === system.total;
      context.fillStyle = done ? PALETTE.green : system.starColor;
      context.beginPath();
      context.arc(ox + system.x * sx, oy + system.y * sy, done ? 5 : 4, 0, Math.PI * 2);
      context.fill();
    }
    for (const anomaly of state.anomalies) {
      context.fillStyle = anomaly.surveyed ? '#5a5478' : '#c9a7ff';
      context.fillRect(ox + anomaly.x * sx - 2, oy + anomaly.y * sy - 2, 4, 4);
    }
    for (const depot of state.depots) {
      context.fillStyle = PALETTE.amber;
      context.fillRect(ox + depot.x * sx - 2, oy + depot.y * sy - 2, 4, 4);
    }
    // Viewport rectangle and the ship.
    context.strokeStyle = 'rgba(238,243,255,0.6)';
    context.lineWidth = 1;
    context.strokeRect(ox + camera.x * sx, oy + camera.y * sy, FIELD.width * sx, FIELD.height * sy);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(ox + state.ship.x * sx, oy + state.ship.y * sy, 4, 0, Math.PI * 2);
    context.fill();
    text('Ship  •  ★ system  •  ◆ anomaly  •  ■ depot', MAP_X + 4, FIELD.height - 16, 11, PALETTE.muted);
  }

  function drawHint(state) {
    const hint = state.course
      ? 'Course set — thrusters auto. Click a planet to select it, E to scan in range.'
      : 'WASD / arrows to fly  •  Click the map to set a course  •  Click a planet to select it  •  E scans  •  U outfitter';
    text(hint, FIELD.width / 2, FIELD.height - 16, 13, PALETTE.muted, 'center');
  }

  function drawPlanetPanel(state) {
    const t = state.selected;
    if (!t) return;
    const w = 340;
    const h = 196;
    const x = FIELD.width / 2 - w / 2;
    const y = FIELD.height - h - 52;
    panel(x, y, w, h, 'rgba(13,21,40,0.94)');
    const title = t.kind === KIND_ANOMALY ? `◆ ${t.name}` : `${t.name} — ${t.type}`;
    text(title, x + 16, y + 30, 19, PALETTE.text);
    text(t.surveyed ? '✓ SURVEYED' : 'Unsurveyed', x + 16, y + 56, 14, t.surveyed ? PALETTE.green : PALETTE.amber);
    text(t.flavor, x + 16, y + 82, 14, PALETTE.muted);
    text(`Ore ${t.ore}   Data ${t.data}   Credits ${t.credits}   Fuel +${9}`, x + 16, y + 110, 15, PALETTE.text);
    const scanRange = state.upgrades.scanner ? SCAN.rangeUpgraded : SCAN.range;
    const inRange = Math.hypot(state.ship.x - t.x, state.ship.y - t.y) < scanRange + t.radius;
    if (t.surveyed) {
      text('Already charted. Fly on to the next world.', x + 16, y + 146, 14, PALETTE.muted);
    } else if (inRange) {
      text('In scan range — press E to scan.', x + 16, y + 146, 15, PALETTE.green);
    } else {
      const d = Math.round(Math.hypot(state.ship.x - t.x, state.ship.y - t.y));
      text(`Too far to scan (${d} away). Fly closer or click to set course.`, x + 16, y + 146, 13, PALETTE.muted);
    }
    text('Click empty space to dismiss', x + 16, y + 172, 12, PALETTE.muted);
  }

  function drawShop(state) {
    const x = (FIELD.width - SHOP.width) / 2;
    const y = (FIELD.height - SHOP.height) / 2;
    panel(x, y, SHOP.width, SHOP.height, 'rgba(13,21,40,0.96)');
    text('OUTFITTER — spend credits on the ship', x + 24, y + 40, 22, PALETTE.text);
    text(`Credits: ${state.credits}`, x + 24, y + 68, 17, PALETTE.amber);
    for (let i = 0; i < UPGRADES.length; i += 1) {
      const u = UPGRADES[i];
      const owned = state.upgrades[u.id];
      const uy = y + 96 + i * 62;
      context.fillStyle = owned ? 'rgba(127,224,138,0.12)' : 'rgba(79,216,247,0.08)';
      context.fillRect(x + 24, uy, SHOP.width - 48, 52);
      text(`${i + 1}. ${u.name}`, x + 36, uy + 22, 17, owned ? PALETTE.green : PALETTE.text);
      text(u.blurb, x + 36, uy + 44, 13, PALETTE.muted);
      text(owned ? 'OWNED' : `${u.cost} cr  [${i + 1}]`, x + SHOP.width - 36, uy + 30, 16, owned ? PALETTE.green : PALETTE.amber, 'right');
    }
    text('Press 1-4 to buy, U or Esc to close', x + 24, y + SHOP.height - 20, 14, PALETTE.muted);
  }

  function drawCenterPanel(title, lines, prompt, accent) {
    const w = 640;
    const lineH = 30;
    const h = 150 + lines.length * lineH + 70;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    panel(x, y, w, h, 'rgba(13,21,40,0.95)');
    text(title, FIELD.width / 2, y + 66, 44, accent ?? PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 116 + i * lineH, 19, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + h - 32, 20, PALETTE.amber, 'center');
  }

  /** Paint one frame: the field, then the HUD, log and minimap, then a panel for the screen. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      camera.x = clamp(state.systems[0].x - FIELD.width / 2, 0, WORLD.width - FIELD.width);
      camera.y = clamp(state.systems[0].y - FIELD.height / 2, 0, WORLD.height - FIELD.height);
    } else {
      camera.x = clamp(state.ship.x - FIELD.width / 2, 0, WORLD.width - FIELD.width);
      camera.y = clamp(state.ship.y - FIELD.height / 2, 0, WORLD.height - FIELD.height);
    }
    drawBackground(state, time);
    drawField(state, time);
    drawHud(state);
    drawLog(state);
    drawMinimap(state);
    if (screen === SCREEN_TITLE) {
      drawCenterPanel('STARLIGHT CARTOGRAPHER', [
        'Pilot the survey ship SS Wayfinder across a seeded sector.',
        'Scan every planet and anomaly — survey all 8 systems to win.',
        'Mind your fuel and hull: asteroid fields bite, depots refuel.',
        best > 0 ? `Best so far: ${best} of 8 systems surveyed.` : 'Your first expedition awaits.',
      ], 'Press Space or click to launch', PALETTE.cyan);
      text('WASD / arrows fly  •  Click sets a course  •  E scans  •  U outfitter  •  P pauses', FIELD.width / 2, FIELD.height - 16, 14, PALETTE.muted, 'center');
    } else if (screen === SCREEN_PLAY) {
      drawHint(state);
      drawPlanetPanel(state);
      if (state.shopOpen) drawShop(state);
    } else if (screen === SCREEN_PAUSED) {
      drawCenterPanel('PAUSED', ['The sector waits for you.'], 'Press P to resume', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      drawCenterPanel('SHIP LOST', [
        state.loseReason,
        `Surveyed ${state.surveyed} of ${state.totalTargets} sites across ${state.systemsDone} of 8 systems.`,
        `Final haul: ${state.ore} ore, ${state.data} data, ${state.credits} credits on Sol ${state.sol}.`,
        best > 0 ? `Best so far: ${best} of 8 systems surveyed.` : '',
      ].filter((l) => l !== ''), 'Press Space or click to fly again', PALETTE.red);
    } else if (screen === SCREEN_WIN) {
      drawCenterPanel('SECTOR FULLY SURVEYED', [
        `All 8 systems charted in ${state.sol} sols.`,
        `Final haul: ${state.ore} ore, ${state.data} data, ${state.credits} credits.`,
        'The Cartographers salute you, Wayfinder.',
        '',
      ], 'Press Space or click to survey a new sector', PALETTE.green);
    }
  }

  /** Convert a click in canvas CSS pixels to world coordinates. */
  function screenToWorld(cx, cy) {
    const fx = (cx * (window.devicePixelRatio || 1) - view.x) / view.scale;
    const fy = (cy * (window.devicePixelRatio || 1) - view.y) / view.scale;
    return { x: fx + camera.x, y: fy + camera.y };
  }

  /** Shop button rows in field coordinates, for click-to-buy. */
  function shopRows() {
    const x = (FIELD.width - SHOP.width) / 2;
    const y = (FIELD.height - SHOP.height) / 2;
    return UPGRADES.map((u, i) => ({ id: u.id, x: x + 24, y: y + 96 + i * 62, w: SHOP.width - 48, h: 52 }));
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, screenToWorld, shopRows };
}
