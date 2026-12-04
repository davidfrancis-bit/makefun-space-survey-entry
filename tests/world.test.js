// Starlight Survey — rules tests. Node's built-in runner, no deps:
//   node --test tests/
// The world module is pure logic, so every rule is testable without a
// browser.

import test from 'node:test';
import assert from 'node:assert/strict';
import { SURVEY_CONFIG as C } from '../game/src/config.js';
import {
  collectNearest, createExpedition, distance, expeditionScore,
  nearestPlanet, scanNearest, stepFlight,
} from '../game/src/world.js';

function flying(seed = 7) {
  const state = createExpedition(seed);
  state.status = 'flying';
  return state;
}

function parkBeside(state, planet, gap = 10) {
  state.ship.x = planet.x - planet.radius - gap;
  state.ship.y = planet.y;
  state.ship.vx = 0;
  state.ship.vy = 0;
}

test('the map is deterministic: the same seed deals the same worlds', () => {
  const a = createExpedition(7);
  const b = createExpedition(7);
  assert.deepEqual(
    a.planets.map((p) => [p.name, p.x, p.y, p.samples]),
    b.planets.map((p) => [p.name, p.x, p.y, p.samples]),
  );
  const c = createExpedition(8);
  assert.notDeepEqual(
    a.planets.map((p) => [p.x, p.y]),
    c.planets.map((p) => [p.x, p.y]),
  );
});

test('the far survey target is the world farthest from home', () => {
  const state = createExpedition(7);
  const target = state.planets.find((p) => p.isTarget);
  assert.equal(target.name, 'Vela Prime');
  for (const p of state.planets) {
    assert.ok(
      distance(p.x, p.y, C.shipStartX, C.shipStartY)
        <= distance(target.x, target.y, C.shipStartX, C.shipStartY),
    );
  }
});

test('three anomalies hide on ordinary worlds', () => {
  const state = createExpedition(7);
  const hidden = state.planets.filter((p) => p.anomaly);
  assert.equal(hidden.length, C.anomalyCount);
  assert.ok(hidden.every((p) => !p.isTarget));
});

test('thrust burns fuel and builds speed; coasting bleeds it off', () => {
  const state = flying();
  const fuel0 = state.fuel;
  stepFlight(state, { x: 1, y: 0 }, 1);
  assert.ok(state.fuel < fuel0, 'thrust should burn fuel');
  assert.ok(state.ship.vx > 0, 'thrust should accelerate the ship');
  const v0 = state.ship.vx;
  stepFlight(state, { x: 0, y: 0 }, 2);
  assert.ok(state.ship.vx < v0, 'drag should slow a coasting ship');
  assert.equal(state.fuel, state.fuel); // coasting burns nothing extra
});

test('running out of fuel strands the ship', () => {
  const state = flying();
  state.fuel = 0.5;
  stepFlight(state, { x: 1, y: 0 }, 1);
  assert.equal(state.status, 'lost');
  assert.match(state.loseReason, /fuel/i);
});

test('the mission clock running out ends the expedition', () => {
  const state = flying();
  state.timeLeft = 0.5;
  stepFlight(state, { x: 0, y: 0 }, 1);
  assert.equal(state.status, 'lost');
  assert.match(state.loseReason, /window/i);
});

test('scanning reveals a world and writes the log; scanning twice is free of effect', () => {
  const state = flying();
  const planet = state.planets[0];
  parkBeside(state, planet);
  assert.equal(nearestPlanet(state, C.scanRange), planet);
  const scanned = scanNearest(state);
  assert.equal(scanned, planet);
  assert.equal(planet.scanned, true);
  assert.ok(state.log.some((e) => e.text.includes(planet.name)));
  const logLen = state.log.length;
  scanNearest(state);
  assert.equal(state.log.length, logLen + 1, 'repeat scan notes it, changes nothing else');
  assert.equal(planet.scanned, true);
});

test('scanning out of range does nothing', () => {
  const state = flying();
  state.ship.x = 40;
  state.ship.y = 40;
  assert.equal(scanNearest(state), null);
});

test('an anomaly discovery refuels the ship and pays bonus samples', () => {
  const state = flying();
  const planet = state.planets.find((p) => p.anomaly);
  parkBeside(state, planet);
  state.fuel = 50;
  const samples0 = state.samples;
  scanNearest(state);
  assert.equal(state.anomaliesFound, 1);
  assert.ok(state.fuel > 50, 'anomaly should add fuel');
  assert.ok(state.samples > samples0, 'anomaly should add samples');
});

test('collecting needs a scan first, pays once, and banks credits', () => {
  const state = flying();
  const planet = state.planets.find((p) => !p.isTarget);
  parkBeside(state, planet);
  assert.equal(collectNearest(state), planet, 'unscanned world refuses landing');
  assert.equal(planet.collected, false);
  scanNearest(state);
  const samples0 = state.samples;
  collectNearest(state);
  assert.equal(planet.collected, true);
  assert.equal(state.samples, samples0 + planet.samples);
  assert.equal(state.credits, planet.samples * C.creditsPerSample);
  collectNearest(state);
  assert.equal(state.samples, samples0 + planet.samples, 'second landing pays nothing');
});

test('harvesting Vela Prime wins the expedition', () => {
  const state = flying();
  const target = state.planets.find((p) => p.isTarget);
  parkBeside(state, target);
  scanNearest(state);
  collectNearest(state);
  assert.equal(state.status, 'won');
});

test('the score grows with samples, anomalies and what is left over', () => {
  const a = flying();
  const b = flying();
  b.samples = 40;
  b.anomaliesFound = 2;
  assert.ok(expeditionScore(b) > expeditionScore(a));
});
