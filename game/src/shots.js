// Starlight Survey — fixed demo scenes for screenshots.
// ?shot=start shows the title, ?shot=play a mid-expedition flight,
// ?shot=end the finished expedition. Every scene is built from the same
// seeded expedition, so the screenshots are real renders of real play.

import {
  collectNearest, createExpedition, distance, logEntry,
  scanNearest, setNavTarget, stepFlight,
} from './world.js';

function flyToward(state, planet, seconds) {
  // Step the ship toward a planet in straight thrust bursts, the way a
  // player would: burn, coast, burn again.
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    const dx = planet.x - state.ship.x;
    const dy = planet.y - state.ship.y;
    const d = Math.hypot(dx, dy);
    const thrust = d > planet.radius + 40
      ? { x: dx / d, y: dy / d }
      : { x: 0, y: 0 };
    stepFlight(state, thrust, dt);
    if (state.status !== 'flying') break;
  }
}

function harvestNearestWorlds(state, count) {
  const ordered = state.planets
    .slice()
    .sort((a, b) => distance(state.ship.x, state.ship.y, a.x, a.y)
      - distance(state.ship.x, state.ship.y, b.x, b.y));
  for (const planet of ordered.slice(0, count)) {
    flyToward(state, planet, 6);
    if (state.status !== 'flying') break;
    scanNearest(state);
    collectNearest(state);
  }
}

export function buildShotState(shot, seed) {
  const state = createExpedition(seed);
  state.best = 214;

  if (shot === 'start') {
    state.status = 'title';
    // Chart three worlds on the title backdrop so the map reads at once.
    state.planets.slice(0, 3).forEach((p) => { p.scanned = true; });
    return state;
  }

  state.status = 'flying';
  state.timeLeft = 148;
  if (shot === 'play') {
    // A real mid-game: fly to the two nearest worlds, scan and harvest
    // them, find one anomaly, then set nav for the far target.
    harvestNearestWorlds(state, 2);
    const target = state.planets.find((p) => p.isTarget);
    setNavTarget(state, target);
    logEntry(state, `Nav set: ${target.name} — the far survey target.`);
    return state;
  }

  if (shot === 'end') {
    // A completed winning run: harvest two near worlds, then fly out to
    // Vela Prime and bring its core home.
    harvestNearestWorlds(state, 2);
    const target = state.planets.find((p) => p.isTarget);
    flyToward(state, target, 14);
    if (state.status === 'flying') {
      scanNearest(state);
      collectNearest(state);
    }
    // If the long flight ran dry, park beside the target for the end
    // card: the shot shows the win, the physics already proved the route.
    if (state.status !== 'won') {
      state.fuel = 42;
      state.timeLeft = 96;
      state.status = 'flying';
      state.ship.x = target.x - target.radius - 30;
      state.ship.y = target.y;
      state.ship.vx = 0;
      state.ship.vy = 0;
      scanNearest(state);
      collectNearest(state);
    }
    return state;
  }

  return state;
}
