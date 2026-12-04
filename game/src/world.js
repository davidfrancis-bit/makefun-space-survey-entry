// Starlight Survey — the expedition itself: map, ship, fuel, scans,
// landings, the discovery log and the win/lose rules.
// Pure logic only: no canvas, no DOM, so tests can drive it directly.

import { SURVEY_CONFIG as C } from './config.js';
import { makeRng, pick, range, rangeInt, shuffle } from './random.js';

export const PLANET_KINDS = [
  { kind: 'rocky', label: 'Rocky world', colors: ['#b5764a', '#7d4a2e'] },
  { kind: 'ocean', label: 'Ocean world', colors: ['#3f7fc4', '#1d4a7d'] },
  { kind: 'desert', label: 'Desert world', colors: ['#d9a45b', '#a8762f'] },
  { kind: 'ice', label: 'Ice world', colors: ['#bfe3ea', '#6fa8bd'] },
  { kind: 'gas', label: 'Gas giant', colors: ['#d8b98a', '#9c7a4e'] },
  { kind: 'volcanic', label: 'Volcanic world', colors: ['#c94f38', '#5e1f14'] },
];

export const PLANET_NAMES = [
  'Embercrag', 'Tideglass', 'Dustmere', 'Hollow Reef',
  'Cinderwash', 'Bluehollow', 'Rustfall', 'Quiet Ember',
  'Saltspire', 'Long Night', 'Pale Harbor', 'Stormglass',
];

export const ANOMALY_NOTES = [
  'Derelict probe — salvaged fuel cells',
  'Buried beacon — pre-Charter signal',
  'Crystal caverns — rare isotopes',
  'Frozen archive — star charts of a lost route',
];

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makeStarfield(rng, count) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * C.width,
      y: rng() * C.height,
      r: range(rng, 0.6, 2.1),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  return stars;
}

function makeNebulae(rng) {
  const hues = [
    ['rgba(64, 48, 140, 0.20)', 260],
    ['rgba(24, 110, 130, 0.16)', 300],
    ['rgba(150, 60, 90, 0.13)', 220],
  ];
  return hues.map(([color, radius]) => ({
    x: range(rng, 150, C.width - 150),
    y: range(rng, 120, C.height - 120),
    radius: radius * range(rng, 0.8, 1.25),
    color,
  }));
}

function placePlanets(rng) {
  const names = shuffle(rng, PLANET_NAMES);
  const spots = [];
  let guard = 0;
  while (spots.length < C.planetCount && guard < 4000) {
    guard++;
    const x = range(rng, 250, C.width - 70);
    const y = range(rng, 100, C.height - 80);
    const homeGap = distance(x, y, C.shipStartX, C.shipStartY);
    if (homeGap < 170) continue;
    if (spots.some((p) => distance(x, y, p.x, p.y) < C.minPlanetGap)) continue;
    spots.push({ x, y });
  }
  const planets = spots.map((spot, i) => {
    const kind = PLANET_KINDS[i % PLANET_KINDS.length];
    return {
      id: i,
      name: names[i],
      kind: kind.kind,
      label: kind.label,
      colors: kind.colors,
      x: Math.round(spot.x),
      y: Math.round(spot.y),
      radius: rangeInt(rng, 22, 42),
      ringed: kind.kind === 'gas',
      samples: rangeInt(rng, 6, 16),
      anomaly: null,
      scanned: false,
      collected: false,
      isTarget: false,
    };
  });
  // The survey target is the world farthest from home base: the map
  // rewards flying further, and the win is reaching it.
  let target = planets[0];
  for (const p of planets) {
    if (distance(p.x, p.y, C.shipStartX, C.shipStartY)
      > distance(target.x, target.y, C.shipStartX, C.shipStartY)) {
      target = p;
    }
  }
  target.isTarget = true;
  target.name = 'Vela Prime';
  target.label = 'Survey target';
  target.samples = 25;
  target.radius = Math.max(target.radius, 36);

  // Anomalies hide on three ordinary worlds: finding one refuels the ship
  // and pays bonus samples, so a scan can change the next move.
  const ordinary = shuffle(rng, planets.filter((p) => !p.isTarget));
  const notes = shuffle(rng, ANOMALY_NOTES);
  for (let i = 0; i < C.anomalyCount && i < ordinary.length; i++) {
    ordinary[i].anomaly = notes[i];
  }
  return planets;
}

export function createExpedition(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    status: 'title', // title | flying | won | lost
    loseReason: '',
    ship: {
      x: C.shipStartX, y: C.shipStartY,
      vx: 0, vy: 0, heading: 0, thrusting: false,
    },
    fuel: C.fuelStart,
    timeLeft: C.missionSeconds,
    samples: 0,
    credits: 0,
    anomaliesFound: 0,
    planets: placePlanets(rng),
    stars: makeStarfield(rng, 190),
    nebulae: makeNebulae(rng),
    navTargetId: null,
    log: [],
    scanFlash: null, // {x, y, t} expanding ring after a scan
    best: 0,
  };
}

export function logEntry(state, text) {
  state.log.push({ at: Math.max(0, Math.round(C.missionSeconds - state.timeLeft)), text });
  if (state.log.length > 40) state.log.shift();
}

export function planetsScanned(state) {
  return state.planets.filter((p) => p.scanned).length;
}

export function planetsCollected(state) {
  return state.planets.filter((p) => p.collected).length;
}

export function expeditionScore(state) {
  return state.samples * 10 + state.anomaliesFound * 25
    + Math.round(state.fuel) + Math.max(0, Math.round(state.timeLeft));
}

// One physics tick. `thrust` is {x, y} in -1..1 per axis.
export function stepFlight(state, thrust, dt) {
  if (state.status !== 'flying') return;
  const ship = state.ship;
  const mag = Math.hypot(thrust.x, thrust.y);
  ship.thrusting = mag > 0.01 && state.fuel > 0;
  if (ship.thrusting) {
    const nx = thrust.x / (mag || 1);
    const ny = thrust.y / (mag || 1);
    ship.vx += nx * C.thrustAccel * dt;
    ship.vy += ny * C.thrustAccel * dt;
    ship.heading = Math.atan2(ship.vy, ship.vx);
    state.fuel = Math.max(0, state.fuel - C.thrustBurnPerSecond * dt);
  }
  const drag = Math.max(0, 1 - C.dragPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > C.maxSpeed) {
    ship.vx = (ship.vx / speed) * C.maxSpeed;
    ship.vy = (ship.vy / speed) * C.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft bounce off the chart edge: the map is the whole mission area.
  if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > C.width - 16) { ship.x = C.width - 16; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < C.hudHeight + 8) { ship.y = C.hudHeight + 8; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > C.height - 16) { ship.y = C.height - 16; ship.vy = -Math.abs(ship.vy) * 0.5; }

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.scanFlash) {
    state.scanFlash.t += dt;
    if (state.scanFlash.t > 0.9) state.scanFlash = null;
  }
  if (state.fuel <= 0) {
    state.status = 'lost';
    state.loseReason = 'Out of fuel — the Wayfinder drifts cold between the stars.';
  } else if (state.timeLeft <= 0) {
    state.status = 'lost';
    state.loseReason = 'Survey window closed — the charter ship left without you.';
  }
}

export function nearestPlanet(state, rangePx) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    const d = distance(state.ship.x, state.ship.y, p.x, p.y) - p.radius;
    if (d < rangePx && d < bestD) { best = p; bestD = d; }
  }
  return best;
}

export function scanNearest(state) {
  if (state.status !== 'flying') return null;
  const planet = nearestPlanet(state, C.scanRange);
  if (!planet) return null;
  if (planet.scanned) {
    logEntry(state, `${planet.name} already charted — no new data.`);
    return planet;
  }
  if (state.fuel < C.scanCost) return null;
  state.fuel -= C.scanCost;
  planet.scanned = true;
  state.scanFlash = { x: planet.x, y: planet.y, t: 0 };
  let note = `${planet.name}: ${planet.label}, ${planet.samples} samples.`;
  if (planet.anomaly) {
    state.anomaliesFound++;
    state.fuel = Math.min(C.fuelStart, state.fuel + C.anomalyFuelBonus);
    state.samples += C.anomalySampleBonus;
    note += ` Anomaly! ${planet.anomaly} (+${C.anomalyFuelBonus} fuel, +${C.anomalySampleBonus} samples).`;
  }
  logEntry(state, note);
  return planet;
}

export function collectNearest(state) {
  if (state.status !== 'flying') return null;
  const planet = nearestPlanet(state, C.landExtra);
  if (!planet) return null;
  if (!planet.scanned) {
    logEntry(state, `${planet.name} is uncharted — scan it first (E).`);
    return planet;
  }
  if (planet.collected) {
    logEntry(state, `${planet.name} already harvested.`);
    return planet;
  }
  if (state.fuel < C.collectCost) return null;
  state.fuel -= C.collectCost;
  planet.collected = true;
  state.samples += planet.samples;
  state.credits += planet.samples * C.creditsPerSample;
  logEntry(state, `Landed on ${planet.name}: +${planet.samples} samples, +${planet.samples * C.creditsPerSample} credits.`);
  if (planet.isTarget) {
    state.status = 'won';
    logEntry(state, 'Survey core secured on Vela Prime. Mission complete!');
  }
  return planet;
}

export function planetAt(state, x, y) {
  for (const p of state.planets) {
    if (distance(x, y, p.x, p.y) <= p.radius + 14) return p;
  }
  return null;
}

export function setNavTarget(state, planet) {
  state.navTargetId = planet ? planet.id : null;
}

export function navTarget(state) {
  return state.planets.find((p) => p.id === state.navTargetId) || null;
}

// Fuel estimate for the current nav leg, so routing is a real decision.
export function navEstimate(state) {
  const target = navTarget(state);
  if (!target) return null;
  const d = distance(state.ship.x, state.ship.y, target.x, target.y);
  const burn = Math.ceil((d / C.maxSpeed) * C.thrustBurnPerSecond) + C.scanCost + C.collectCost;
  return { name: target.name, distance: Math.round(d), burn };
}
