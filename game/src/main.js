// Lumen Drift — chart the Hollow Reach before the dark does.
// This file is the voyage itself: the loop, the Front, scanning, surveying,
// scooping, docking, choices, and the score. Drawing lives in render.js and
// hud.js; the sector is charted by world.js; the ship flies by ship.js.

import { generateSector, SECTOR, SURVEY_CHOICES } from "./world.js";
import { createShip, stepShip, shipSpeed, UPGRADES } from "./ship.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { drawWorld } from "./render.js";
import { drawHud, drawTitle, drawChoice, drawDock, drawEnd, drawPaused } from "./hud.js";
import { clamp, dist, formatClock } from "./rng.js";

const canvas = document.getElementById("game");
const g = canvas.getContext("2d");
const view = { w: canvas.width, h: canvas.height };
const params = new URLSearchParams(location.search);
const shotName = params.get("shot");
const seed = params.get("seed") || (shotName ? "lantern-7" : String(Math.floor(Math.random() * 899999) + 100000));

const sector = generateSector(seed);
const ship = createShip(sector.start);
const input = createInput(canvas);
const audio = createAudio();

// Lanterns blink on every chart, and the Gate is the oldest story in the
// Reach: both start known. Everything else must be scanned or stumbled on.
for (const site of sector.sites) {
  if (site.kind === "beacon" || site.kind === "gate") site.known = true;
}

const state = {
  sector, ship, audio, seedLabel: seed,
  mode: "title", paused: false,
  time: 0, frontX: -950, frontSpeed: 13.5,
  cam: { x: sector.start.x - 500, y: sector.start.y - 330 },
  particles: [], popups: [], log: [],
  scan: { active: false, radius: 0, pings: [] },
  nearest: null, prompt: "", objective: null, objectiveText: "",
  surveyTarget: null, surveyProgress: 0,
  choice: null, dockStation: null, ownedUpgrades: new Set(),
  beaconsLit: 0, discoveries: 0, dataGathered: 0,
  endText: "", mouse: input.mouse, buttons: [],
  wormholeCooldown: 0, alarmCooldown: 0, shake: 0, choiceCount: 0,
};
window.__lumen = state;

function addLog(title, text, color) {
  state.log.push({ clock: formatClock(state.time), title, text, color: color || "#fbbf24" });
  if (state.log.length > 40) state.log.shift();
}
function popup(x, y, text, color) {
  state.popups.push({ x, y, text, color: color || "#fde68a", at: state.time });
}
function burst(x, y, hue, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.7) * (speed || 160);
    state.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0, maxLife: 0.7 + Math.random() * 0.9,
      size: 2 + Math.random() * 3.5, hue, light: 68 + Math.random() * 22,
    });
  }
}

addLog("DEPARTURE", "Port Sable astern. The chart is mostly blank, and the dark is coming. Light five Lanterns, then run for the Gate of Dawn.", "#67e8f9");

function objectiveSite() {
  const unlit = sector.sites.filter((s) => s.kind === "beacon" && !s.lit);
  if (!unlit.length) return sector.gate;
  unlit.sort((a, b) => dist(ship.x, ship.y, a.x, a.y) - dist(ship.x, ship.y, b.x, b.y));
  return unlit[0];
}

function startScan() {
  if (state.scan.active || ship.energy < 20) {
    if (ship.energy < 20) { audio.denied(); popup(ship.x, ship.y - 44, "CELL TOO LOW TO SCAN", "#fb7185"); }
    return;
  }
  ship.energy -= 20;
  state.scan.active = true;
  state.scan.radius = 10;
  state.scan.pings = [];
  audio.scan();
}

function revealSite(site, byScan) {
  if (site.known) return;
  site.known = true;
  state.scan.pings.push({ x: site.x, y: site.y, at: state.time });
  popup(site.x, site.y - site.radius - 26, site.name, "#fef3c7");
  if (byScan) audio.blip();
}

function finishSurvey(site) {
  site.surveyed = true;
  state.discoveries++;
  const gained = site.data || 0;
  ship.data += gained;
  state.dataGathered += gained;
  ship.score += 100 + gained * 25;
  burst(site.x, site.y, 150, 42, 210);
  audio.discovery();
  popup(site.x, site.y - site.radius - 40, `+${gained} ◆ DATA`, "#6ee7b7");
  const label = site.label || site.kind;
  addLog("SURVEYED · " + site.name.toUpperCase(), `${label}. ${site.find || ""} (+${gained} data)`, "#6ee7b7");
  state.surveyTarget = null; state.surveyProgress = 0;
  // Some finds ask a question back.
  if (site.kind !== "beacon" && Math.random() < 0.42) {
    state.choice = SURVEY_CHOICES[state.choiceCount % SURVEY_CHOICES.length];
    state.choiceCount++;
    state.mode = "choice";
  }
}

function lightBeacon(site) {
  site.lit = true;
  site.surveyed = true;
  state.beaconsLit++;
  ship.data -= 2;
  ship.score += 500;
  state.frontX -= 680;
  burst(site.x, site.y - 60, 45, 90, 300);
  audio.beacon();
  popup(site.x, site.y - 130, "LANTERN LIT — THE FRONT RECOILS", "#fde68a");
  addLog("LANTERN LIT · " + site.name.toUpperCase(),
    `${state.beaconsLit} of 5 burning. Light spills west and the Umbral Front falls back, hissing.`, "#fbbf24");
  state.surveyTarget = null; state.surveyProgress = 0;
  if (state.beaconsLit >= 5) {
    addLog("THE GATE WAKES", "All five Lanterns burn. The Gate of Dawn stands open at the eastern edge. Run, captain.", "#67e8f9");
  }
}

function applyChoice(index) {
  const opt = state.choice.options[index];
  const e = opt.effect;
  if (e.data) { ship.data += e.data; state.dataGathered += e.data; ship.score += e.data * 25; }
  if (e.fuel) ship.fuel = clamp(ship.fuel + e.fuel, 0, ship.fuelMax);
  if (e.hull) ship.hull = clamp(ship.hull + e.hull, 1, ship.hullMax);
  if (e.energy) ship.energy = clamp(ship.energy + e.energy, 0, ship.energyMax);
  if (e.front) state.frontX += e.front;
  if (e.reveal) for (const s of sector.sites) s.known = true;
  ship.score += 60;
  addLog("DECISION", `${opt.label}. ${opt.detail}.`, "#e879f9");
  audio.discovery();
  state.choice = null;
  state.mode = "play";
}

function dock(station) {
  state.dockStation = station;
  state.mode = "dock";
  ship.vx *= 0.2; ship.vy *= 0.2;
  audio.click();
  addLog("DOCKED · " + station.name.toUpperCase(), "Clamps on. Fuel lines, welders, and hot tea. The Front keeps its own schedule.", "#7dd3fc");
}
function undock() {
  state.mode = "play";
  state.dockStation = null;
  audio.click();
}

function endVoyage(won, text) {
  state.mode = won ? "won" : "lost";
  state.endText = text;
  if (won) {
    ship.score += 1000 + Math.round(ship.fuel) * 2 + Math.round(ship.hull) * 2;
    audio.win();
    addLog("DAWN", "The Gate folds the Reach behind you like a finished letter. The chart is yours, and it is beautiful.", "#fde68a");
  } else {
    audio.lose();
    burst(ship.x, ship.y, 20, 70, 260);
  }
}

function nearestSite() {
  let best = null, bestD = Infinity;
  for (const site of sector.sites) {
    if (!site.known) continue;
    const d = dist(ship.x, ship.y, site.x, site.y) - site.radius;
    if (d < bestD) { bestD = d; best = site; }
  }
  return { site: best, gap: bestD };
}

function updatePrompt() {
  const { site, gap } = nearestSite();
  state.nearest = gap < 150 ? site : null;
  state.prompt = "";
  if (!site || gap > 150) return;
  if (site.kind === "station") state.prompt = `Press E — dock at ${site.name}`;
  else if (site.kind === "beacon" && !site.lit) {
    state.prompt = ship.data >= 2 ? `Hold E — light ${site.name} (◆2)` : `${site.name} needs ◆2 data to light — survey more worlds`;
  } else if (site.kind === "gate") {
    state.prompt = state.beaconsLit >= 5 ? "The Gate of Dawn stands open — fly through!" : `Gate of Dawn — sealed until 5 Lanterns burn (${state.beaconsLit}/5)`;
  } else if (!site.surveyed && site.kind !== "sun" && site.kind !== "wormhole") {
    state.prompt = `Hold E — survey ${site.name}`;
  } else if (site.kind === "planet" && site.planetKind === "gas") {
    state.prompt = "Scooping helium-3 — drift slow in the ring";
  }
}

function stepPlay(dt) {
  const wish = {
    x: (input.held("KeyD", "ArrowRight") ? 1 : 0) - (input.held("KeyA", "ArrowLeft") ? 1 : 0),
    y: (input.held("KeyS", "ArrowDown") ? 1 : 0) - (input.held("KeyW", "ArrowUp") ? 1 : 0),
    boost: input.held("ShiftLeft", "ShiftRight"),
    brake: input.held("Space"),
  };
  // Sun gravity: a slingshot for the brave, a furnace for the careless.
  for (const sun of sector.suns) {
    const d = dist(ship.x, ship.y, sun.x, sun.y);
    if (d < 950 && d > 1) {
      const pull = 120 * (1 - d / 950);
      ship.vx += ((sun.x - ship.x) / d) * pull * dt;
      ship.vy += ((sun.y - ship.y) / d) * pull * dt;
    }
    if (d < sun.radius + 80) {
      ship.hull -= 7 * dt;
      if (state.alarmCooldown <= 0) { audio.alarm(); state.alarmCooldown = 1.6; popup(ship.x, ship.y - 46, "SOLAR HEAT!", "#fb7185"); }
    }
  }
  stepShip(ship, wish, dt, SECTOR);
  audio.setEngine(ship.thrusting ? (ship.boosting ? 1 : 0.55) : 0.06);
  if (ship.thrusting && Math.random() < 0.75) {
    const back = ship.angle + Math.PI;
    state.particles.push({
      x: ship.x + Math.cos(back) * 20, y: ship.y + Math.sin(back) * 20,
      vx: Math.cos(back) * 130 + (Math.random() - 0.5) * 50,
      vy: Math.sin(back) * 130 + (Math.random() - 0.5) * 50,
      life: 0, maxLife: 0.45 + Math.random() * 0.4, size: 2.6 + Math.random() * 2.6,
      hue: ship.boosting ? 200 : 32, light: 66,
    });
  }

  if (input.tapped("KeyF")) startScan();

  // Scan pulse sweeping outward, waking contacts as it passes them.
  if (state.scan.active) {
    state.scan.radius += dt * 1050;
    for (const site of sector.sites) {
      if (!site.known && dist(ship.x, ship.y, site.x, site.y) <= state.scan.radius) revealSite(site, true);
    }
    if (state.scan.radius >= ship.scanRadius) state.scan.active = false;
  }
  // Proximity reveals what the scan missed.
  for (const site of sector.sites) {
    if (!site.known && dist(ship.x, ship.y, site.x, site.y) < 300) revealSite(site, false);
  }

  // Scooping: gas giants, nebulae, and the comet all give up fuel to a
  // patient captain drifting slowly through them.
  ship.scoopRate = 0;
  const slow = shipSpeed(ship) < 300;
  if (slow) {
    for (const site of sector.sites) {
      if (site.kind === "planet" && site.planetKind === "gas" && dist(ship.x, ship.y, site.x, site.y) < site.radius + 70) ship.scoopRate = 17;
    }
    for (const neb of sector.nebulae) {
      if (dist(ship.x, ship.y, neb.x, neb.y) < neb.radius * 0.8) ship.scoopRate = Math.max(ship.scoopRate, 11);
    }
    if (dist(ship.x, ship.y, sector.comet.x, sector.comet.y) < 150) ship.scoopRate = 24;
  }
  if (ship.scoopRate > 0 && ship.fuel < ship.fuelMax) {
    ship.fuel = Math.min(ship.fuelMax, ship.fuel + ship.scoopRate * dt);
    if (Math.random() < 0.5) {
      state.particles.push({
        x: ship.x + (Math.random() - 0.5) * 90, y: ship.y + (Math.random() - 0.5) * 90,
        vx: 0, vy: 0, life: 0, maxLife: 0.8, size: 2.4, hue: 45, light: 74,
      });
    }
    if (Math.random() < dt * 0.7) audio.scoop();
  }

  // Solar cells: a trickle anywhere, a feast near a sun.
  ship.solarRate = 2.4;
  for (const sun of sector.suns) {
    const d = dist(ship.x, ship.y, sun.x, sun.y);
    if (d < 1100) ship.solarRate += 13 * (1 - d / 1100);
  }
  ship.energy = Math.min(ship.energyMax, ship.energy + ship.solarRate * dt);

  // Asteroids: salvage-rich, hull-hungry.
  for (const rock of sector.asteroids) {
    rock.x += rock.vx * dt; rock.y += rock.vy * dt; rock.angle += rock.spin * dt;
    const d = dist(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + 17 && ship.invuln <= 0) {
      const impact = shipSpeed(ship);
      const damage = clamp((impact - 120) / 22, 2, 16) * ship.plating;
      ship.hull -= damage;
      ship.invuln = 0.9;
      state.shake = Math.min(9, 3 + damage * 0.5);
      const nx = (ship.x - rock.x) / (d || 1), ny = (ship.y - rock.y) / (d || 1);
      ship.vx = nx * Math.max(140, impact * 0.55);
      ship.vy = ny * Math.max(140, impact * 0.55);
      burst(ship.x, ship.y, 30, 22, 190);
      audio.thud();
      popup(ship.x, ship.y - 44, `HULL −${Math.round(damage)}`, "#fb7185");
    }
  }

  // Wormholes: east in a blink, paid for in plating.
  state.wormholeCooldown = Math.max(0, state.wormholeCooldown - dt);
  if (state.wormholeCooldown <= 0) {
    for (const hole of sector.wormholes) {
      if (hole.known && dist(ship.x, ship.y, hole.x, hole.y) < 46) {
        burst(ship.x, ship.y, 190, 50, 260);
        ship.x = hole.twin.x + 90; ship.y = hole.twin.y;
        ship.hull -= 6;
        state.wormholeCooldown = 2.5;
        burst(ship.x, ship.y, 190, 50, 260);
        audio.wormhole();
        addLog("THROAT TRANSIT", `Through ${hole.name}, out of ${hole.twin.name}. The hull complains; the chart applauds.`, "#67e8f9");
        break;
      }
    }
  }

  // Surveying and lighting: hold E in the orbit ring and keep her steady.
  updatePrompt();
  const target = state.nearest;
  const canWork = target && (
    (target.kind === "beacon" && !target.lit && ship.data >= 2) ||
    (["planet", "derelict", "anomaly"].includes(target.kind) && !target.surveyed)
  );
  if (input.tapped("KeyE") && target && target.kind === "station") dock(target);
  if (canWork && input.held("KeyE")) {
    if (state.surveyTarget !== target) { state.surveyTarget = target; state.surveyProgress = 0; }
    const needed = target.kind === "beacon" ? 3.0 : 2.2;
    state.surveyProgress += dt / needed;
    if (Math.random() < 0.6) {
      state.particles.push({
        x: target.x + (Math.random() - 0.5) * target.radius * 1.6,
        y: target.y + (Math.random() - 0.5) * target.radius * 1.6,
        vx: (ship.x - target.x) * 0.25, vy: (ship.y - target.y) * 0.25,
        life: 0, maxLife: 0.9, size: 2.2, hue: 155, light: 76,
      });
    }
    if (state.surveyProgress >= 1) {
      if (target.kind === "beacon") lightBeacon(target);
      else finishSurvey(target);
    }
  } else if (!input.held("KeyE")) {
    state.surveyProgress = Math.max(0, state.surveyProgress - dt * 0.7);
    if (state.surveyProgress === 0) state.surveyTarget = null;
  }

  // The Gate.
  if (state.beaconsLit >= 5 && dist(ship.x, ship.y, sector.gate.x, sector.gate.y) < sector.gate.radius + 30) {
    endVoyage(true, "Five Lanterns burn behind you and the Gate of Dawn opens like an eye. You sail through into morning, carrying a chart no one has ever drawn.");
    return;
  }

  // The Front: patient, violet, and always coming.
  state.frontX += state.frontSpeed * dt * (1 + state.time / 900);
  if (ship.x < state.frontX + 40) {
    ship.hull -= 10 * dt;
    state.shake = Math.max(state.shake, 4);
    if (state.alarmCooldown <= 0) { audio.alarm(); state.alarmCooldown = 1.4; }
    if (Math.random() < 0.8) {
      state.particles.push({
        x: ship.x + (Math.random() - 0.5) * 120, y: ship.y + (Math.random() - 0.5) * 160,
        vx: 60 + Math.random() * 80, vy: (Math.random() - 0.5) * 60,
        life: 0, maxLife: 1.1, size: 4 + Math.random() * 5, hue: 275, light: 42,
      });
    }
  }
  state.alarmCooldown = Math.max(0, state.alarmCooldown - dt);

  if (ship.hull <= 0) {
    ship.hull = 0;
    endVoyage(false, ship.x < state.frontX + 200
      ? "The Umbral Front folds over the Petal like a closing book. Somewhere west, a half-drawn chart goes dark."
      : "The Petal breaks up among the stones she came to chart. Her log buoy blinks on, patient as a Lantern.");
  }
  if (state.frontX > sector.gate.x && state.mode === "play") {
    endVoyage(false, "The Front reaches the Gate of Dawn first, and morning is postponed indefinitely. The Reach keeps its secrets.");
  }
}

function stepDock(dt) {
  ship.fuel = Math.min(ship.fuelMax, ship.fuel + 26 * dt);
  ship.hull = Math.min(ship.hullMax, ship.hull + 16 * dt);
  ship.energy = Math.min(ship.energyMax, ship.energy + 30 * dt);
  state.frontX += state.frontSpeed * dt * (1 + state.time / 900);
  if (input.tapped("KeyE") || input.tapped("Escape")) undock();
  UPGRADES.forEach((up, i) => {
    if (input.tapped("Digit" + (i + 1))) buyUpgrade(up);
  });
}

function buyUpgrade(up) {
  if (state.ownedUpgrades.has(up.id)) { audio.denied(); return; }
  if (ship.data < up.cost) { audio.denied(); popup(ship.x, ship.y - 50, "NOT ENOUGH DATA", "#fb7185"); return; }
  ship.data -= up.cost;
  up.apply(ship);
  state.ownedUpgrades.add(up.id);
  audio.discovery();
  addLog("REFIT", `${up.name} fitted. ${up.detail}. The yard crew waves you off like family.`, "#7dd3fc");
}

function handleButtons() {
  if (!input.mouse.clicked) return;
  const { x, y } = input.mouse;
  for (const b of state.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      audio.unlock(); audio.click();
      if (b.action === "start") state.mode = "play";
      else if (b.action === "restart") location.href = location.pathname + "?seed=" + Math.floor(Math.random() * 899999 + 100000);
      else if (b.action === "undock") undock();
      else if (b.action.startsWith("choice:")) applyChoice(Number(b.action.slice(7)));
      else if (b.action.startsWith("upgrade:")) buyUpgrade(UPGRADES.find((u) => u.id === b.action.slice(8)));
      return;
    }
  }
  // A click on open space is a scan pulse.
  if (state.mode === "play" && !state.paused) { audio.unlock(); startScan(); }
}

function updateCamera(dt) {
  let tx, ty;
  if (state.mode === "title") {
    const t = performance.now() / 1000;
    tx = sector.home.x + Math.cos(t * 0.07) * 420 - view.w / 2 + 150;
    ty = sector.home.y + Math.sin(t * 0.09) * 260 - view.h / 2;
  } else {
    tx = ship.x + ship.vx * 0.32 - view.w / 2 + 150;
    ty = ship.y + ship.vy * 0.32 - view.h / 2;
  }
  const k = Math.min(1, dt * 3.2);
  state.cam.x += (tx - state.cam.x) * k;
  state.cam.y += (ty - state.cam.y) * k;
  state.cam.x = clamp(state.cam.x, -160, SECTOR.width - view.w + 160);
  state.cam.y = clamp(state.cam.y, -160, SECTOR.height - view.h + 160);
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.985; p.vy *= 0.985;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);
  state.popups = state.popups.filter((p) => state.time - p.at < 2.4);
  // Tendrils worrying at the Front's edge.
  if (Math.random() < 0.55 && state.frontX > state.cam.x - 100 && state.frontX < state.cam.x + view.w) {
    state.particles.push({
      x: state.frontX + Math.random() * 30, y: state.cam.y + Math.random() * view.h,
      vx: 40 + Math.random() * 90, vy: (Math.random() - 0.5) * 70,
      life: 0, maxLife: 1.2 + Math.random(), size: 3.5 + Math.random() * 5, hue: 278, light: 48,
    });
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;

  if (input.tapped("KeyM")) { audio.unlock(); audio.toggleMute(); }
  if (input.tapped("KeyP") && (state.mode === "play" || state.paused)) state.paused = !state.paused;
  if (input.tapped("Enter")) {
    audio.unlock();
    if (state.mode === "title") state.mode = "play";
    else if (state.mode === "won" || state.mode === "lost") location.href = location.pathname + "?seed=" + Math.floor(Math.random() * 899999 + 100000);
  }
  if (state.mode === "choice") {
    if (input.tapped("Digit1")) applyChoice(0);
    if (input.tapped("Digit2")) applyChoice(1);
  }

  if (!state.paused) {
    if (state.staged) { state.time += dt * 0.25; }
    else if (state.mode === "play") { state.time += dt; stepPlay(dt); }
    else if (state.mode === "dock") { state.time += dt; stepDock(dt); }
    else if (state.mode === "choice") {
      state.time += dt;
      state.frontX += state.frontSpeed * dt * 0.55;
    } else if (state.mode === "title") {
      state.time += dt * 0.35;
    }
    // Comet on its long ellipse.
    const c = sector.comet;
    c.phase += c.speed * dt;
    c.x = c.cx + Math.cos(c.phase) * c.rx;
    c.y = c.cy + Math.sin(c.phase) * c.ry;
    updateParticles(dt);
    if (!state.staged) updateCamera(dt);
  }
  state.shake = Math.max(0, state.shake - dt * 26);

  state.objective = objectiveSite();
  state.objectiveText = state.beaconsLit >= 5
    ? "✦ RUN FOR THE GATE OF DAWN ✦"
    : `Light the Lanterns ${state.beaconsLit}/5 — next: ${state.objective.name}`;

  g.save();
  if (state.shake > 0.2) g.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  drawWorld(g, state, view);
  g.restore();
  drawHud(g, state, view);
  if (state.mode === "title") drawTitle(g, state, view);
  else if (state.mode === "choice") drawChoice(g, state, view);
  else if (state.mode === "dock") drawDock(g, state, view);
  else if (state.mode === "won" || state.mode === "lost") drawEnd(g, state, view);
  if (state.paused) drawPaused(g, view);

  // Survey-lamp reticle under the mouse.
  if (state.mode === "play" && !state.paused) {
    const { x, y } = input.mouse;
    g.strokeStyle = "rgba(103,232,249,0.85)"; g.lineWidth = 1.8;
    g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    g.moveTo(x - 17, y); g.lineTo(x - 6, y); g.moveTo(x + 6, y); g.lineTo(x + 17, y);
    g.moveTo(x, y - 17); g.lineTo(x, y - 6); g.moveTo(x, y + 6); g.lineTo(x, y + 17);
    g.stroke();
  }

  handleButtons();
  input.endFrame();
}

// --- Screenshot staging -------------------------------------------------
// ?shot=cover|scan|beacon|choice poses the voyage mid-story so the dossier
// shows the game as it truly renders: ship, worlds, gauges, log, and Front.
function stageShot(name) {
  state.staged = true;
  const planets = sector.sites.filter((s) => s.kind === "planet");
  const byRadius = planets.slice().sort((a, b) => b.radius - a.radius);
  state.mode = "play";
  state.time = 214;
  ship.data = 9; ship.score = 1450; state.dataGathered = 21;
  state.discoveries = 5; state.beaconsLit = 2;
  ship.fuel = 68; ship.hull = 84; ship.energy = 76;
  for (const s of sector.sites) if (Math.random() < 0.55) s.known = true;
  const beacons = sector.sites.filter((s) => s.kind === "beacon");
  beacons[0].lit = true; beacons[0].surveyed = true;
  beacons[1].lit = true; beacons[1].surveyed = true;
  state.log = [
    { clock: "00:41", title: "SURVEYED · VELARA", text: "Verdant world. Canopy seas breathe in slow green tides. (+4 data)", color: "#6ee7b7" },
    { clock: "01:36", title: "LANTERN LIT · FIRST LANTERN", text: "1 of 5 burning. The Umbral Front falls back, hissing.", color: "#fbbf24" },
    { clock: "02:28", title: "SURVEYED · DERELICT VESPER", text: "A seed vault, intact. Someone meant to come back for spring. (+3 data)", color: "#6ee7b7" },
    { clock: "03:12", title: "LANTERN LIT · LANTERN OF TEETH", text: "2 of 5 burning. Light spills west across the chart.", color: "#fbbf24" },
    { clock: "03:26", title: "REFIT · TERN ANCHORAGE", text: "Wide Array fitted. The scan ring reaches half again as far now.", color: "#7dd3fc" },
  ];

  if (name === "cover") {
    const hero = byRadius.find((p) => p.ringed) || byRadius[0];
    hero.known = true; hero.surveyed = true;
    ship.x = hero.x - hero.radius - 300; ship.y = hero.y + 130;
    ship.vx = 190; ship.vy = -70; ship.angle = -0.35; ship.thrusting = true;
    state.frontX = ship.x - 880;
    state.prompt = "Scooping helium-3 — drift slow in the ring";
    state.log.push({ clock: "03:34", title: "CONTACT", text: `${hero.name} fills the viewport. Scoop ring marked; survey complete.`, color: "#67e8f9" });
  } else if (name === "scan") {
    const anomaly = sector.sites.find((s) => s.kind === "anomaly");
    anomaly.known = true;
    ship.x = anomaly.x - 430; ship.y = anomaly.y + 210;
    ship.angle = -0.45; ship.thrusting = true; ship.vx = 120; ship.vy = -40;
    state.frontX = ship.x - 1050;
    state.scan.active = true; state.scan.radius = 385;
    state.scan.pings.push({ x: anomaly.x, y: anomaly.y, at: state.time - 0.15 });
    for (const s of sector.sites) {
      const d = dist(ship.x, ship.y, s.x, s.y);
      if (d < 980) { s.known = true; if (d > 300 && d < 700) state.scan.pings.push({ x: s.x, y: s.y, at: state.time - 0.3 }); }
    }
    state.log.push({ clock: "03:34", title: "SCAN PULSE", text: "The ring answers: three contacts, one of them humming in a major chord.", color: "#67e8f9" });
  } else if (name === "beacon") {
    const beacon = beacons[2];
    beacon.known = true;
    state.beaconsLit = 2;
    ship.x = beacon.x - 215; ship.y = beacon.y + 95;
    ship.angle = Math.atan2(beacon.y - ship.y, beacon.x - ship.x);
    ship.thrusting = true; ship.vx = 60; ship.vy = -25;
    state.frontX = ship.x - 430;
    sector.asteroids = sector.asteroids.filter((r) => dist(r.x, r.y, beacon.x, beacon.y) > 430 && dist(r.x, r.y, ship.x, ship.y) > 300);
    state.surveyTarget = beacon; state.surveyProgress = 0.68;
    state.nearest = beacon;
    state.prompt = `Hold E — light ${beacon.name} (◆2)`;
    state.log.push({ clock: "03:34", title: "APPROACH", text: `${beacon.name} is cold but listening. Hold her steady, captain.`, color: "#fbbf24" });
  } else if (name === "choice") {
    const crystal = planets.find((p) => p.planetKind === "crystal") || byRadius[1];
    crystal.known = true; crystal.surveyed = true;
    ship.x = crystal.x - 760; ship.y = crystal.y + 180;
    ship.angle = -0.3; ship.vx = 40; ship.vy = -15; ship.thrusting = true;
    state.frontX = ship.x - 1050;
    state.choiceCam = { x: ship.x - 110, y: ship.y - 470 };
    state.choice = SURVEY_CHOICES[0];
    state.mode = "choice";
    state.log.push({ clock: "03:34", title: "SURVEYED · " + crystal.name.toUpperCase(), text: "Crystal world. Quartz forests refract the sunrise into a second dawn. (+5 data)", color: "#6ee7b7" });
  }
  state.cam.x = clamp(ship.x - view.w / 2 + 150, -160, SECTOR.width - view.w + 160);
  state.cam.y = clamp(ship.y - view.h / 2, -160, SECTOR.height - view.h + 160);
  if (state.choiceCam) { state.cam.x = state.choiceCam.x; state.cam.y = state.choiceCam.y; }
  // A trail of engine sparks so the still frame still moves.
  for (let i = 0; i < 26; i++) {
    state.particles.push({
      x: ship.x - Math.cos(ship.angle) * (24 + i * 7) + (Math.random() - 0.5) * 14,
      y: ship.y - Math.sin(ship.angle) * (24 + i * 7) + (Math.random() - 0.5) * 14,
      vx: -Math.cos(ship.angle) * 60, vy: -Math.sin(ship.angle) * 60,
      life: i * 0.03, maxLife: 1.1, size: 3.2, hue: 34, light: 68,
    });
  }
}

if (shotName) stageShot(shotName);
requestAnimationFrame(frame);
