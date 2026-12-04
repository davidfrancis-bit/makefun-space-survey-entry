// Starlight Survey — every pixel the game draws: the star chart, the
// planets, the Wayfinder, the HUD and the overlays. Reads the expedition
// state, never changes it.

import { SURVEY_CONFIG as C } from './config.js';
import { distance, expeditionScore, navEstimate, navTarget, planetsCollected, planetsScanned } from './world.js';

const FONT = "'Courier New', ui-monospace, monospace";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStarfield(ctx, state, now) {
  const sky = ctx.createLinearGradient(0, 0, 0, C.height);
  sky.addColorStop(0, '#050914');
  sky.addColorStop(0.6, '#0a1026');
  sky.addColorStop(1, '#0d0a24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, C.width, C.height);
  for (const n of state.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.radius);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(n.x - n.radius, n.y - n.radius, n.radius * 2, n.radius * 2);
  }
  for (const s of state.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(now / 900 + s.tw));
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfe9ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHomeBase(ctx, state) {
  const x = C.shipStartX - 58;
  const y = C.shipStartY;
  ctx.save();
  ctx.strokeStyle = '#8fb8d8';
  ctx.fillStyle = '#12263d';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 26, y - 12, 52, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(x - 18, y - 3, 36, 6);
  ctx.fillStyle = '#cfe6ff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('BEACON STATION', Math.max(x, 72), y - 20);
  ctx.restore();
}

function drawPlanet(ctx, state, p, now, showLabels = true) {
  ctx.save();
  // Soft glow so each world reads as a place at a glance.
  const glow = ctx.createRadialGradient(p.x, p.y, p.radius * 0.4, p.x, p.y, p.radius * 2.1);
  glow.addColorStop(0, p.colors[0] + '55');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * 2.1, 0, Math.PI * 2);
  ctx.fill();

  if (p.ringed) {
    ctx.strokeStyle = 'rgba(216,185,138,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.radius * 1.7, p.radius * 0.45, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  const body = ctx.createRadialGradient(
    p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.1,
    p.x, p.y, p.radius,
  );
  body.addColorStop(0, p.colors[0]);
  body.addColorStop(1, p.colors[1]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks: bands on giants, craters on rock.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  if (p.kind === 'gas' || p.kind === 'ocean') {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y + i * p.radius * 0.45, p.radius * 0.92, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(p.x - p.radius * 0.3, p.y + p.radius * 0.2, p.radius * 0.18, 0, Math.PI * 2);
    ctx.arc(p.x + p.radius * 0.35, p.y - p.radius * 0.25, p.radius * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = p.collected ? 'rgba(120,220,140,0.9)' : 'rgba(207,230,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.stroke();

  // Survey target beacon: a pulsing ring that says "go further".
  if (p.isTarget) {
    const pulse = 1 + 0.12 * Math.sin(now / 350);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, (p.radius + 16) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Name + what the scan found, clamped so no label runs off the chart.
  if (!showLabels) {
    ctx.restore();
    return;
  }
  const lx = Math.max(120, Math.min(C.width - 120, p.x));
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = p.isTarget ? '#ffd76a' : '#dfe9ff';
  ctx.fillText(p.name.toUpperCase(), lx, p.y - p.radius - 22);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = '#9fb4d8';
  if (p.scanned) {
    ctx.fillText(`${p.label} · ${p.samples} samples${p.collected ? ' · HARVESTED' : ''}`, lx, p.y - p.radius - 8);
    if (p.anomaly) {
      ctx.fillStyle = '#7be0c3';
      ctx.fillText(`◆ ANOMALY — ${p.anomaly}`, lx, p.y + p.radius + 18);
    }
  } else {
    ctx.fillText('UNCHARTED — fly close & press E', lx, p.y - p.radius - 8);
  }
  ctx.restore();
}

function drawShip(ctx, state) {
  const s = state.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);
  // Engine flame while thrusting: the drift you can see.
  if (s.thrusting) {
    const flick = 14 + Math.random() * 8;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-10, 5);
    ctx.lineTo(-10 - flick, 0);
    ctx.lineTo(-10, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#5d7ea6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, 9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawNavLine(ctx, state) {
  const target = navTarget(state);
  if (!target) return;
  const est = navEstimate(state);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,215,106,0.65)';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(state.ship.x, state.ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Label rides near the ship on a dark pill, clear of planet labels.
  const tx = state.ship.x + (target.x - state.ship.x) * 0.3;
  const ty = state.ship.y + (target.y - state.ship.y) * 0.3;
  const label = `NAV → ${est.name} · ${est.distance}px · ≈${est.burn} fuel`;
  ctx.font = `bold 12px ${FONT}`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(5,10,22,0.85)';
  roundRect(ctx, tx - tw / 2 - 8, ty - 20, tw + 16, 20, 5);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(label, tx, ty - 10);
  ctx.restore();
}

function drawScanFlash(ctx, state) {
  if (!state.scanFlash) return;
  const f = state.scanFlash;
  const r = 30 + f.t * 320;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - f.t / 0.9);
  ctx.strokeStyle = '#7be0c3';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function fuelColor(fuel) {
  if (fuel > 50) return '#7be0a3';
  if (fuel > 25) return '#ffd76a';
  return '#ff6b5e';
}

function drawHud(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,22,0.82)';
  ctx.fillRect(0, 0, C.width, C.hudHeight);
  ctx.strokeStyle = 'rgba(143,184,216,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, C.hudHeight);
  ctx.lineTo(C.width, C.hudHeight);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#cfe6ff';
  ctx.fillText('FUEL', 18, 20);
  ctx.fillStyle = '#0c1a2c';
  roundRect(ctx, 70, 10, 170, 18, 4);
  ctx.fill();
  ctx.fillStyle = fuelColor(state.fuel);
  roundRect(ctx, 70, 10, Math.max(0, 170 * (state.fuel / C.fuelStart)), 18, 4);
  ctx.fill();
  ctx.fillStyle = '#e8eef7';
  ctx.fillText(`${Math.ceil(state.fuel)}`, 248, 20);

  const mins = Math.floor(state.timeLeft / 60);
  const secs = Math.floor(state.timeLeft % 60);
  ctx.fillStyle = '#cfe6ff';
  ctx.fillText(`TIME ${mins}:${String(secs).padStart(2, '0')}`, 300, 20);
  ctx.fillText(`SAMPLES ${state.samples}`, 460, 20);
  ctx.fillText(`CREDITS ${state.credits}`, 610, 20);
  ctx.fillText(`CHARTED ${planetsScanned(state)}/${state.planets.length}`, 770, 20);
  ctx.fillText(`ANOMALIES ${state.anomaliesFound}/${C.anomalyCount}`, 950, 20);

  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = '#8fb8d8';
  ctx.fillText('WASD / arrows thrust · E scan · SPACE land · click a world to set nav', 18, 42);
  const target = navTarget(state);
  if (target) {
    const est = navEstimate(state);
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`NAV: ${est.name} — ${est.distance}px away, about ${est.burn} fuel for the leg`, 700, 42);
  }
  ctx.restore();
}

function drawLog(ctx, state) {
  const lines = state.log.slice(-C.logLines);
  const w = 660;
  const h = 30 + lines.length * 18;
  const x = 14;
  const y = C.height - h - 12;
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,22,0.78)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143,184,216,0.3)';
  ctx.stroke();
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = '#ffd76a';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('▸ DISCOVERY LOG', x + 12, y + 16);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#cfe6ff';
  lines.forEach((entry, i) => {
    let text = `T+${entry.at}s  ${entry.text}`;
    while (ctx.measureText(text).width > w - 24 && text.length > 12) {
      text = text.slice(0, -2);
    }
    if (text.length < `T+${entry.at}s  ${entry.text}`.length) text += '…';
    ctx.fillText(text, x + 12, y + 38 + i * 18);
  });
  if (lines.length === 0) {
    ctx.fillStyle = '#8fb8d8';
    ctx.fillText('No discoveries yet — fly to a world and scan it.', x + 12, y + 38);
  }
  ctx.restore();
}

function drawHint(ctx, state) {
  const near = state.planets.find((p) => {
    const d = distance(state.ship.x, state.ship.y, p.x, p.y) - p.radius;
    return d < C.scanRange;
  });
  if (!near) return;
  ctx.save();
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7be0c3';
  const action = near.collected ? 'already harvested'
    : !near.scanned ? 'press E to SCAN'
    : 'press SPACE to LAND & COLLECT';
  ctx.fillText(`${near.name} in range — ${action}`, C.width / 2, C.hudHeight + 20);
  ctx.restore();
}

export function drawWorld(ctx, state, now, showLabels = true) {
  drawStarfield(ctx, state, now);
  drawHomeBase(ctx, state);
  for (const p of state.planets) drawPlanet(ctx, state, p, now, showLabels);
  drawNavLine(ctx, state);
  drawShip(ctx, state);
  drawScanFlash(ctx, state);
  drawHud(ctx, state);
  drawLog(ctx, state);
  drawHint(ctx, state);
}

export function drawTitle(ctx, state) {
  drawStarfield(ctx, state, 1200);
  for (const p of state.planets) drawPlanet(ctx, state, p, 1200, false);
  drawHomeBase(ctx, state);
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,18,0.62)';
  ctx.fillRect(0, 0, C.width, C.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('STARLIGHT SURVEY', C.width / 2, 190);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `20px ${FONT}`;
  ctx.fillText('A deep-field expedition across the Halcyon Reach', C.width / 2, 232);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#cfe6ff';
  const rules = [
    'Pilot the survey ship Wayfinder. Thrust costs fuel — every route is a decision.',
    'Scan uncharted worlds (E) to reveal samples and hidden anomalies.',
    'Land and harvest (SPACE) to fill the discovery log — but scan first.',
    'Reach Vela Prime, the far survey target, and bring its core home before',
    `fuel or the ${C.missionSeconds / 60}-minute survey window runs out.`,
  ];
  rules.forEach((line, i) => ctx.fillText(line, C.width / 2, 300 + i * 26));
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#7be0c3';
  ctx.fillText('WASD / ARROWS thrust   ·   E scan   ·   SPACE land   ·   CLICK a world to set nav', C.width / 2, 470);
  const blink = 0.6 + 0.4 * Math.sin(Date.now() / 400);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('— PRESS ENTER OR CLICK TO LAUNCH —', C.width / 2, 530);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.fillStyle = '#9fb4d8';
    ctx.font = `14px ${FONT}`;
    ctx.fillText(`Best expedition score: ${state.best}`, C.width / 2, 566);
  }
  ctx.restore();
}

export function drawEnd(ctx, state) {
  drawWorld(ctx, state, 1200, false);
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(0, 0, C.width, C.height);
  ctx.textAlign = 'center';
  const won = state.status === 'won';
  ctx.fillStyle = won ? '#7be0a3' : '#ff6b5e';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'EXPEDITION LOST', C.width / 2, 180);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `18px ${FONT}`;
  ctx.fillText(
    won ? 'The Vela Prime core is aboard. The Reach is charted.' : state.loseReason,
    C.width / 2, 226,
  );
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#cfe6ff';
  const stats = [
    `Samples collected: ${state.samples}   ·   Credits earned: ${state.credits}`,
    `Worlds charted: ${planetsScanned(state)}/${state.planets.length}   ·   Harvested: ${planetsCollected(state)}`,
    `Anomalies found: ${state.anomaliesFound}/${C.anomalyCount}   ·   Fuel left: ${Math.ceil(state.fuel)}`,
    `Expedition score: ${expeditionScore(state)}   ·   Best: ${Math.max(state.best, expeditionScore(state))}`,
  ];
  stats.forEach((line, i) => ctx.fillText(line, C.width / 2, 300 + i * 30));
  const blink = 0.6 + 0.4 * Math.sin(Date.now() / 400);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('— PRESS R OR CLICK TO FLY AGAIN —', C.width / 2, 470);
  ctx.globalAlpha = 1;
  ctx.restore();
}
