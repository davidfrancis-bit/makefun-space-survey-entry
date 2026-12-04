// Starlight Survey — tuning constants for the expedition.
// One place holds every number the rules use, so balancing never means
// hunting through the simulation or the renderer.

export const SURVEY_CONFIG = {
  // Playfield (the canvas is exactly this size).
  width: 1280,
  height: 720,

  // Ship.
  shipStartX: 96,
  shipStartY: 360,
  shipRadius: 11,
  thrustAccel: 170,
  dragPerSecond: 0.32,
  maxSpeed: 280,

  // Fuel economy: thrust is the big spend, scans and landings are small.
  fuelStart: 100,
  thrustBurnPerSecond: 5.5,
  scanCost: 2,
  collectCost: 3,

  // Interaction ranges (pixels from a planet's centre).
  scanRange: 190,
  landExtra: 30,

  // Mission clock.
  missionSeconds: 240,

  // Map.
  planetCount: 8,
  minPlanetGap: 120,
  anomalyCount: 3,

  // Rewards.
  creditsPerSample: 10,
  anomalyFuelBonus: 14,
  anomalySampleBonus: 6,

  // Look.
  hudHeight: 54,
  logLines: 5,
};
