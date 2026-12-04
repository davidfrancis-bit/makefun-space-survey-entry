// Starlight Survey — the game loop and the state machine.
// Title → flying → won/lost, with the keyboard, the mouse and the
// ?shot= demo scenes all feeding the same expedition state.

import { SURVEY_CONFIG as C } from './config.js';
import { createInput } from './input.js';
import { drawEnd, drawTitle, drawWorld } from './render.js';
import { buildShotState } from './shots.js';
import {
  collectNearest, createExpedition, expeditionScore, planetAt,
  scanNearest, setNavTarget, stepFlight,
} from './world.js';

const BEST_KEY = 'starlight-survey-best';

function readBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // A hosted page may block storage; the game plays on regardless.
  }
}

function seedFromUrl() {
  const seed = Number(new URLSearchParams(window.location.search).get('seed'));
  return Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : 7;
}

function shotFromUrl() {
  const shot = new URLSearchParams(window.location.search).get('shot');
  return shot === 'start' || shot === 'play' || shot === 'end' ? shot : null;
}

function launch(state) {
  state.status = 'flying';
  state.log.length = 0;
  state.log.push({
    at: 0,
    text: 'Wayfinder away from Beacon Station. Chart the Reach, reach Vela Prime.',
  });
}

function restart() {
  const fresh = createExpedition(seedFromUrl());
  fresh.best = readBest();
  return fresh;
}

function main() {
  const canvas = document.getElementById('chart');
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);
  const shot = shotFromUrl();
  let state = shot
    ? buildShotState(shot, seedFromUrl())
    : restart();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // One-shot keys and clicks, handled by screen.
    const enter = input.wasPressed('Enter');
    const restartKey = input.wasPressed('KeyR');
    const scanKey = input.wasPressed('KeyE');
    const landKey = input.wasPressed('Space');
    const click = input.takeClick();

    if (state.status === 'title') {
      if (enter || click) launch(state);
    } else if (state.status === 'won' || state.status === 'lost') {
      if (restartKey || click) state = restart();
    } else {
      if (scanKey) scanNearest(state);
      if (landKey) collectNearest(state);
      if (click) {
        const planet = planetAt(state, click.x, click.y);
        if (planet) {
          // Clicking a world in range works it; clicking one far away
          // sets it as the nav target instead.
          const d = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y) - planet.radius;
          if (d < C.scanRange && !planet.scanned) scanNearest(state);
          else if (d < C.landExtra + 14 && planet.scanned && !planet.collected) collectNearest(state);
          else setNavTarget(state, planet);
        } else {
          setNavTarget(state, null);
        }
      }
      stepFlight(state, input.thrustVector(), dt);
    }

    if (state.status === 'won' || state.status === 'lost') {
      const score = expeditionScore(state);
      if (score > state.best) {
        state.best = score;
        saveBest(score);
      }
    }

    if (state.status === 'title') drawTitle(ctx, state);
    else if (state.status === 'won' || state.status === 'lost') drawEnd(ctx, state);
    else drawWorld(ctx, state, now);

    input.clearPressed();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main();
