// The screenshot scenes behind ?shot=title|explore|discover|victory. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (fly toward the nearest unscanned site, detour
// around asteroid fields, refuel at a depot when the tanks run low, scan when
// in range), so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { STEP, WORLD } from './config.js';
import { EVENT_LOSE, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const TITLE_SECONDS = 5;
const EXPLORE_SECONDS = 34;
const SHOT_LIMIT_SECONDS = 900;

/** Does the segment from `a` to `b` pass within `r` of point `c`? */
function segmentHits(a, b, c, r) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = a.x + dx * t;
  const py = a.y + dy * t;
  const ddx = px - c.x;
  const ddy = py - c.y;
  return ddx * ddx + ddy * ddy < r * r;
}

/**
 * A detour waypoint around the first asteroid field the leg to `target` would
 * cross, or null when the leg is clear. The waypoint sits just outside the
 * field on the side the target lies, so the ship skirts the hazard.
 */
function detourAround(state, target) {
  const ship = state.ship;
  for (const field of state.fields) {
    if (!segmentHits(ship, target, field, field.radius + 60)) continue;
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const len = Math.hypot(dx, dy) || 1;
    // Perpendicular offsets, both sides of the field.
    const px = -dy / len;
    const py = dx / len;
    const r = field.radius + 90;
    const a = { x: field.x + px * r, y: field.y + py * r };
    const b = { x: field.x - px * r, y: field.y - py * r };
    const pick = Math.hypot(a.x - target.x, a.y - target.y) < Math.hypot(b.x - target.x, b.y - target.y) ? a : b;
    return { x: Math.max(60, Math.min(WORLD.width - 60, pick.x)), y: Math.max(60, Math.min(WORLD.height - 60, pick.y)) };
  }
  return null;
}

/**
 * One autopilot step: pick where to fly (a depot when the tanks are low, else
 * the nearest unscanned site), steer around asteroid fields, and ask to scan
 * when a site is in range. Returns the events the step produced.
 */
function autopilotStep(world) {
  const state = world.state;
  const ship = state.ship;
  let goal = null;
  let wantScan = false;
  if (state.fuel < 25) {
    const near = world.nearestDepot(ship.x, ship.y);
    if (near.dist < 150 && state.fuel < 95) {
      // Parked at the depot: hold still and let the tanks fill.
      goal = { x: ship.x, y: ship.y };
    } else {
      goal = near.depot;
    }
  } else {
    const target = world.nextTarget();
    if (target) {
      const d = Math.hypot(target.x - ship.x, target.y - ship.y);
      if (d < world.scanRange() + target.radius - 10) wantScan = true;
      goal = target;
    }
  }
  if (!goal) return world.step(STEP, { x: 0, y: 0 }, false);
  const waypoint = detourAround(state, goal);
  const aim = waypoint && Math.hypot(waypoint.x - ship.x, waypoint.y - ship.y) > 90 ? waypoint : goal;
  const thrust = world.courseThrust(aim.x, aim.y);
  return world.step(STEP, thrust, wantScan);
}

function flyFor(world, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = autopilotStep(world);
    if (until && until(world.state, events)) return { events, done: true };
    if (events & (EVENT_WIN | EVENT_LOSE)) return { events, done: events & EVENT_WIN ? true : false, over: true };
  }
  return { events: 0, done: false };
}

/**
 * Set `world` to the named scene (title, explore, discover or victory; any
 * other name is title) and return the screen to draw over it and the best
 * result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'explore') {
    flyFor(world, EXPLORE_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'discover') {
    // Fly to the nearest site, scan it, and leave its info panel open.
    const target = world.nextTarget();
    flyFor(world, SHOT_LIMIT_SECONDS, (state) => state.scanTarget === null && target.surveyed);
    world.state.selected = target;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'victory') {
    const result = flyFor(world, SHOT_LIMIT_SECONDS, (state) => state.won);
    if (!result.done && !world.state.won) {
      // The autopilot did not finish the sector in the time allowed: show the
      // run as it stands rather than a fake victory.
      return { screen: world.state.lost ? SCREEN_OVER : SCREEN_PLAY, best: world.state.systemsDone };
    }
    return { screen: SCREEN_WIN, best: 8 };
  }
  for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false);
  return { screen: SCREEN_TITLE, best: 0 };
}
