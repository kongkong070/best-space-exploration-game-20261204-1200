// The survey ship SV Petal: Newtonian drift, a thirsty drive, and a solar
// sail that always works a little, so running dry is a problem, never a wall.

import { clamp, angleLerp } from "./rng.js";

export function createShip(start) {
  return {
    x: start.x, y: start.y, vx: 0, vy: 0,
    angle: -0.4, thrusting: false, boosting: false, braking: false,
    fuel: 100, fuelMax: 100,
    hull: 100, hullMax: 100,
    energy: 100, energyMax: 100,
    data: 0, score: 0,
    scanRadius: 980, engine: 1, plating: 1,
    invuln: 0, scoopRate: 0, solarRate: 0,
  };
}

export const UPGRADES = [
  { id: "tank", name: "Deep Tank", detail: "+45 fuel capacity, filled", cost: 6, apply(s) { s.fuelMax += 45; s.fuel += 45; } },
  { id: "scanner", name: "Wide Array", detail: "Scan reaches 45% farther", cost: 5, apply(s) { s.scanRadius = Math.round(s.scanRadius * 1.45); } },
  { id: "plating", name: "Lantern Plating", detail: "+40 hull, half asteroid damage", cost: 6, apply(s) { s.hullMax += 40; s.hull += 40; s.plating = 0.5; } },
  { id: "engine", name: "Bright Drive", detail: "30% stronger thrust, thriftier boost", cost: 7, apply(s) { s.engine = 1.3; } },
];

// One physics step. `wish` is the captain's intent; the ship does its best.
export function stepShip(ship, wish, dt, sector) {
  const accel = 300 * ship.engine;
  let ax = 0, ay = 0;
  ship.thrusting = false; ship.boosting = false; ship.braking = false;

  if (wish.x !== 0 || wish.y !== 0) {
    const len = Math.hypot(wish.x, wish.y);
    const nx = wish.x / len, ny = wish.y / len;
    const boost = wish.boost && ship.fuel > 0;
    if (ship.fuel > 0) {
      const power = boost ? accel * 2.1 : accel;
      ax += nx * power; ay += ny * power;
      ship.fuel = Math.max(0, ship.fuel - dt * (boost ? (ship.engine > 1 ? 3.4 : 4.6) : 1.55));
      ship.thrusting = true; ship.boosting = boost;
    } else if (ship.energy > 1) {
      // Solar sail: slow, silent, always there.
      ax += nx * accel * 0.32; ay += ny * accel * 0.32;
      ship.energy = Math.max(0, ship.energy - dt * 3.2);
      ship.thrusting = true;
    }
    ship.angle = angleLerp(ship.angle, Math.atan2(ny, nx), Math.min(1, dt * 7));
  }

  if (wish.brake) {
    const damp = Math.pow(0.12, dt);
    ship.vx *= damp; ship.vy *= damp;
    ship.braking = true;
  }

  ship.vx += ax * dt; ship.vy += ay * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  const cap = ship.boosting ? 660 : 470;
  if (speed > cap) { ship.vx *= cap / speed; ship.vy *= cap / speed; }
  // The Reach has a whisper of drag, so drift settles instead of forever.
  const drag = Math.pow(0.985, dt * 60 * 0.016);
  ship.vx *= drag; ship.vy *= drag;

  ship.x = clamp(ship.x + ship.vx * dt, 40, sector.width - 40);
  ship.y = clamp(ship.y + ship.vy * dt, 40, sector.height - 40);
  ship.invuln = Math.max(0, ship.invuln - dt);
  return speed;
}

export function shipSpeed(ship) { return Math.hypot(ship.vx, ship.vy); }
