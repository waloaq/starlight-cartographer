// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, paused,
// game over and victory.
//
// ?seed=N fixes the star map. ?shot=title|explore|discover|victory (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_LOSE, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, ACTION_SHOP, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__game = { state: world.state, world, screen: scene.screen };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each scan.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all 8 systems to win.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.systemsDone > best) {
      best = world.state.systemsDone;
      saveBest(best);
    }
    announce(won
      ? `Sector fully surveyed in ${world.state.sol} sols.`
      : `Ship lost. ${world.state.loseReason}`);
  }

  function resolveClick(click) {
    const state = world.state;
    const at = renderer.screenToWorld(click.x, click.y);
    if (state.shopOpen) {
      for (const row of renderer.shopRows()) {
        if (at.x >= row.x && at.x <= row.x + row.w && at.y >= row.y && at.y <= row.y + row.h) {
          world.buyUpgrade(row.id);
          return;
        }
      }
      state.shopOpen = false;
      return;
    }
    // A click near a planet or anomaly selects it and sets a course to it;
    // a click on empty space sets a course there and dismisses the panel.
    let nearest = null;
    let nearestD = 60;
    for (const t of state.targets) {
      const d = Math.hypot(t.x - at.x, t.y - at.y);
      if (d < nearestD + t.radius) {
        nearestD = d;
        nearest = t;
      }
    }
    if (nearest) {
      state.selected = nearest;
      state.course = { x: nearest.x, y: nearest.y };
      state.courseTarget = nearest;
    } else {
      state.selected = null;
      state.course = { x: at.x, y: at.y };
      state.courseTarget = null;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click && screen === SCREEN_PLAY) resolveClick(click);
    else if (click && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_SHOP && screen === SCREEN_PLAY) {
      world.state.shopOpen = !world.state.shopOpen;
    }
    if (actions & ACTION_SCAN && screen === SCREEN_PLAY) {
      stepScan = true;
    }
  }

  let stepScan = false;

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, false);
      return;
    }
    const state = world.state;
    const keys = input.thrust();
    let thrust = keys;
    // No manual thrust: follow the clicked course, if one is set.
    if (keys.x === 0 && keys.y === 0 && state.course) {
      const d = Math.hypot(state.course.x - state.ship.x, state.course.y - state.ship.y);
      if (d < 36) {
        state.course = null;
        state.courseTarget = null;
        thrust = { x: 0, y: 0 };
      } else {
        thrust = world.courseThrust(state.course.x, state.course.y);
      }
    } else if (keys.x !== 0 || keys.y !== 0) {
      state.course = null;
      state.courseTarget = null;
    }
    // Reaching a selected site starts its scan without another keypress.
    let wantScan = stepScan;
    stepScan = false;
    if (state.courseTarget && !state.courseTarget.surveyed) {
      const d = Math.hypot(state.courseTarget.x - state.ship.x, state.courseTarget.y - state.ship.y);
      if (d < world.scanRange() + state.courseTarget.radius) wantScan = true;
    }
    const events = world.step(STEP, thrust, wantScan);
    if (events & EVENT_SCAN) announce(`Scanned. ${state.surveyed} of ${state.totalTargets} sites charted.`);
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_LOSE) endGame(false);
  }

  // Number keys 1-4 buy in the outfitter.
  window.addEventListener('keydown', (event) => {
    if (screen !== SCREEN_PLAY || !world.state.shopOpen || event.repeat) return;
    const index = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(event.code);
    if (index >= 0) {
      const ids = ['engine', 'scanner', 'cargo', 'shields'];
      world.buyUpgrade(ids[index]);
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.state.elapsed);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for automated play-testing: the state, the world and the screen.
  window.__game = {
    state: world.state,
    world,
    get screen() {
      return screen;
    },
    start: startGame,
  };

  announce('Starlight Cartographer. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
