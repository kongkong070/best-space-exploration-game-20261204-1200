// The chart-room interface: resource gauges a judge can read at a glance, a
// survey log that remembers every find, a minimap with the Front creeping
// across it, and the title, choice, dock, and voyage's-end panels.

import { clamp, formatClock } from "./rng.js";
import { CONTROLS_LINE } from "./input.js";
import { UPGRADES } from "./ship.js";

const INK = "#e2f0ff";
const DIM = "#93a9c9";
const GOLD = "#fbbf24";
const CYAN = "#67e8f9";
const MINT = "#6ee7b7";
const ROSE = "#fb7185";

function panel(g, x, y, w, h, alpha) {
  g.fillStyle = `rgba(5,11,26,${alpha ?? 0.78})`;
  g.strokeStyle = "rgba(125,211,252,0.42)";
  g.lineWidth = 1.4;
  g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill(); g.stroke();
  g.strokeStyle = "rgba(125,211,252,0.16)";
  g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, 9); g.stroke();
}

function wrapText(g, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (g.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function gauge(g, x, y, w, label, value, max, color) {
  g.font = "700 12px 'Segoe UI', system-ui, sans-serif";
  g.textAlign = "left"; g.textBaseline = "middle";
  g.fillStyle = DIM;
  g.fillText(label, x, y);
  const barX = x + 52, barW = w - 52 - 44;
  g.fillStyle = "rgba(148,184,230,0.18)";
  g.beginPath(); g.roundRect(barX, y - 6, barW, 12, 6); g.fill();
  const frac = clamp(value / max, 0, 1);
  g.fillStyle = frac < 0.22 ? ROSE : color;
  if (frac > 0.01) { g.beginPath(); g.roundRect(barX, y - 6, Math.max(10, barW * frac), 12, 6); g.fill(); }
  g.fillStyle = INK;
  g.font = "700 14px 'Segoe UI', system-ui, sans-serif";
  g.fillText(`${Math.ceil(value)}/${max}`, barX + barW + 7, y);
}

export function drawHud(g, state, view) {
  const ship = state.ship;
  state.buttons = [];

  // Top chart-room bar: title, clock, objective, and the resource figures.
  panel(g, 12, 10, view.w - 24, 62);
  g.textAlign = "left"; g.textBaseline = "middle";
  g.font = "800 21px Georgia, 'Times New Roman', serif";
  g.fillStyle = "#fef3c7";
  g.fillText("✦ LUMEN DRIFT", 28, 32);
  g.font = "600 12.5px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = DIM;
  g.fillText(`SV Petal · mission ${formatClock(state.time)} · chart ${state.seedLabel}`, 28, 55);

  g.textAlign = "center";
  g.font = "700 15px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = GOLD;
  g.fillText(state.objectiveText, view.w / 2 - 90, 30);
  g.font = "600 12.5px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = DIM;
  const frontKm = Math.max(0, Math.round((ship.x - state.frontX) / 10));
  g.fillText(`Umbral Front ${frontKm} km astern · score ${state.ship.score}`, view.w / 2 - 90, 53);

  const gx = view.w - 470;
  gauge(g, gx, 26, 218, "FUEL", ship.fuel, ship.fuelMax, GOLD);
  gauge(g, gx, 52, 218, "HULL", ship.hull, ship.hullMax, MINT);
  gauge(g, gx + 232, 26, 218, "CELL", ship.energy, ship.energyMax, CYAN);
  g.textAlign = "left";
  g.font = "800 16px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = "#fde68a";
  g.fillText(`◆ DATA ${ship.data}`, gx + 232, 52);
  g.font = "800 16px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = GOLD;
  let lamps = "";
  for (let i = 0; i < 5; i++) lamps += i < state.beaconsLit ? "●" : "○";
  g.fillText(` ${lamps}`, gx + 232 + 108, 52);

  drawLog(g, state, view);
  drawMinimap(g, state, view);

  // Bottom-left: controls and helm readout.
  panel(g, 12, view.h - 58, 640, 46, 0.66);
  g.textAlign = "left"; g.textBaseline = "middle";
  g.font = "600 13.5px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = INK;
  g.fillText(CONTROLS_LINE, 26, view.h - 43);
  g.font = "600 12.5px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = DIM;
  const speed = Math.round(Math.hypot(ship.vx, ship.vy) / 6);
  const status = ship.scoopRate > 0 ? "scooping helium-3" : ship.solarRate > 2 ? "solar cells drinking light" : ship.fuel <= 0 ? "ON SOLAR SAIL — find fuel" : "drive nominal";
  g.fillText(`velocity ${speed} m/s · ${status}${state.audio.muted ? " · muted" : ""}`, 26, view.h - 22);

  // Context prompt above the ship's station in the frame.
  if (state.mode === "play" && state.prompt) {
    g.font = "700 17px 'Segoe UI', system-ui, sans-serif";
    const w = g.measureText(state.prompt).width + 44;
    const x = view.w / 2 - 150 - w / 2, y = view.h - 118;
    panel(g, x, y, w, 42, 0.85);
    g.textAlign = "center"; g.fillStyle = "#fef9c3";
    g.fillText(state.prompt, x + w / 2, y + 22);
  }

  // Warnings that deserve a shout.
  const warnings = [];
  if (ship.x - state.frontX < 900 && state.mode === "play") warnings.push("⚠ THE UMBRAL FRONT IS CLOSE — RUN EAST");
  if (ship.fuel < 18 && state.mode === "play") warnings.push("⚠ FUEL LOW — SCOOP A GAS GIANT OR NEBULA");
  if (ship.hull < 30 && state.mode === "play") warnings.push("⚠ HULL CRITICAL — FIND A STATION");
  warnings.slice(0, 1).forEach((text, i) => {
    const blink = 0.72 + 0.28 * Math.sin(state.time * 6);
    g.font = "800 17px 'Segoe UI', system-ui, sans-serif";
    const w = g.measureText(text).width + 40;
    const x = view.w / 2 - 150 - w / 2, y = 86 + i * 44;
    g.fillStyle = `rgba(80,10,26,${0.82 * blink})`;
    g.strokeStyle = `rgba(251,113,133,${blink})`; g.lineWidth = 1.6;
    g.beginPath(); g.roundRect(x, y, w, 38, 10); g.fill(); g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#ffe4e6";
    g.fillText(text, x + w / 2, y + 20);
  });
}

function drawLog(g, state, view) {
  const x = view.w - 312, y = 84, w = 300, h = 392;
  panel(g, x, y, w, h, 0.8);
  g.textAlign = "left"; g.textBaseline = "middle";
  g.font = "800 14px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = CYAN;
  g.fillText("✎ SURVEY LOG", x + 16, y + 22);
  g.font = "600 12px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = DIM;
  g.textAlign = "right";
  g.fillText(`${state.discoveries} finds`, x + w - 16, y + 22);
  g.strokeStyle = "rgba(125,211,252,0.3)"; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x + 14, y + 38); g.lineTo(x + w - 14, y + 38); g.stroke();

  // Newest entries at the bottom, oldest fading up the page.
  const entries = state.log.slice(-5);
  let cy = y + h - 14;
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    g.font = "600 12.5px 'Segoe UI', system-ui, sans-serif";
    const lines = wrapText(g, entry.text, w - 34);
    const blockH = 17 + lines.length * 16 + 9;
    cy -= blockH;
    if (cy < y + 46) break;
    g.textAlign = "left";
    g.font = "800 12px 'Segoe UI', system-ui, sans-serif";
    g.fillStyle = entry.color || GOLD;
    g.fillText(`${entry.clock}  ${entry.title}`, x + 16, cy + 8);
    g.font = "600 12.5px 'Segoe UI', system-ui, sans-serif";
    g.fillStyle = "rgba(226,240,255,0.92)";
    lines.forEach((line, li) => g.fillText(line, x + 16, cy + 26 + li * 16));
  }
}

function drawMinimap(g, state, view) {
  const w = 300, h = 196, x = view.w - 312, y = view.h - h - 12;
  panel(g, x, y, w, h, 0.82);
  g.textAlign = "left"; g.textBaseline = "middle";
  g.font = "800 13px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = CYAN;
  g.fillText("⌖ CHART OF THE HOLLOW REACH", x + 14, y + 18);
  const mx = x + 14, my = y + 32, mw = w - 28, mh = h - 48;
  const sx = (wx) => mx + (wx / state.sector.width) * mw;
  const sy = (wy) => my + (wy / state.sector.height) * mh;
  g.fillStyle = "rgba(10,18,40,0.9)";
  g.beginPath(); g.roundRect(mx, my, mw, mh, 8); g.fill();
  // The Front, swallowing the chart from the west.
  const frontW = clamp((state.frontX / state.sector.width) * mw, 0, mw);
  if (frontW > 0) {
    g.fillStyle = "rgba(88,28,135,0.75)";
    g.beginPath(); g.roundRect(mx, my, frontW, mh, 8); g.fill();
    g.fillStyle = "#c084fc";
    g.fillRect(mx + frontW - 2, my, 2.5, mh);
  }
  for (const site of state.sector.sites) {
    if (!site.known) continue;
    const px = sx(site.x), py = sy(site.y);
    if (site.kind === "beacon") {
      g.fillStyle = site.lit ? GOLD : "#94a3b8";
      g.beginPath();
      g.moveTo(px, py - 6); g.lineTo(px + 4.5, py); g.lineTo(px, py + 6); g.lineTo(px - 4.5, py);
      g.closePath(); g.fill();
    } else if (site.kind === "gate") {
      g.strokeStyle = state.beaconsLit >= 5 ? GOLD : "#aebadd"; g.lineWidth = 2;
      g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.stroke();
    } else if (site.kind === "station") {
      g.fillStyle = "#7dd3fc"; g.fillRect(px - 3, py - 3, 6, 6);
    } else if (site.kind === "planet") {
      g.fillStyle = site.surveyed ? MINT : `hsl(${site.hue} 75% 68%)`;
      g.beginPath(); g.arc(px, py, site.planetKind === "gas" ? 4 : 3, 0, Math.PI * 2); g.fill();
    } else if (site.kind === "sun") {
      g.fillStyle = "#fcd34d"; g.beginPath(); g.arc(px, py, 4.5, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = "#e879f9"; g.beginPath(); g.arc(px, py, 2.6, 0, Math.PI * 2); g.fill();
    }
  }
  // The Petal, blinking bravely.
  const px = sx(state.ship.x), py = sy(state.ship.y);
  const blink = 0.6 + 0.4 * Math.sin(state.time * 5);
  g.strokeStyle = `rgba(254,249,195,${blink})`; g.lineWidth = 2;
  g.beginPath(); g.arc(px, py, 7, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#fff";
  g.beginPath(); g.arc(px, py, 3, 0, Math.PI * 2); g.fill();
}

function button(g, state, x, y, w, h, label, action, primary) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  g.fillStyle = primary ? (hover ? "#f59e0b" : "#d97706") : (hover ? "rgba(56,110,180,0.85)" : "rgba(20,42,80,0.85)");
  g.strokeStyle = primary ? "#fde68a" : "rgba(125,211,252,0.6)";
  g.lineWidth = 1.6;
  g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); g.stroke();
  g.font = "800 16px 'Segoe UI', system-ui, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = primary ? "#fff7e0" : INK;
  g.fillText(label, x + w / 2, y + h / 2 + 1);
  state.buttons.push({ x, y, w, h, action });
}

export function drawTitle(g, state, view) {
  g.fillStyle = "rgba(2,4,12,0.55)";
  g.fillRect(0, 0, view.w, view.h);
  const w = 780, h = 560, x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(g, x, y, w, h, 0.92);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "800 58px Georgia, 'Times New Roman', serif";
  g.fillStyle = "#fef3c7";
  g.fillText("✦ LUMEN DRIFT ✦", view.w / 2, y + 66);
  g.font = "italic 600 19px Georgia, serif";
  g.fillStyle = CYAN;
  g.fillText("Chart the Hollow Reach before the dark does.", view.w / 2, y + 108);

  g.font = "600 16.5px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = INK;
  const story = [
    "The Umbral Front is eating the west of the Reach, star by star.",
    "You fly the survey ship SV Petal: scan the dark, survey strange worlds,",
    "scoop fuel from gas giants, and light the five Lantern Beacons —",
    "each one shoves the Front back — then run for the Gate of Dawn.",
  ];
  story.forEach((line, i) => g.fillText(line, view.w / 2, y + 152 + i * 25));

  const rows = [
    ["W A S D / arrows", "thrust and drift (Newton is watching)"],
    ["SHIFT · SPACE", "boost · brake"],
    ["F or mouse click", "scan pulse — reveals sites, costs cell charge"],
    ["Hold E", "survey a world · light a Lantern · dock at a station"],
    ["Mouse", "aim the survey lamp, choose, refit"],
    ["P · M", "pause · mute"],
  ];
  g.textAlign = "left";
  rows.forEach((row, i) => {
    const ry = y + 278 + i * 27;
    g.font = "800 15px 'Segoe UI', system-ui, sans-serif";
    g.fillStyle = GOLD;
    g.fillText(row[0], x + 92, ry);
    g.font = "600 15px 'Segoe UI', system-ui, sans-serif";
    g.fillStyle = INK;
    g.fillText(row[1], x + 300, ry);
  });

  button(g, state, view.w / 2 - 150, y + h - 84, 300, 52, "▶  BEGIN THE SURVEY", "start", true);
  g.font = "600 13px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = DIM;
  g.textAlign = "center";
  g.fillText(`chart seed ${state.seedLabel} · every seed is a new Reach · Enter also begins`, view.w / 2, y + h - 16);
}

export function drawChoice(g, state, view) {
  const choice = state.choice;
  if (!choice) return;
  g.fillStyle = "rgba(2,4,12,0.45)";
  g.fillRect(0, 0, view.w, view.h);
  const w = 640, h = 330, x = view.w / 2 - 150 - w / 2, y = view.h / 2 - h / 2;
  panel(g, x, y, w, h, 0.95);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "800 13px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = CYAN;
  g.fillText("✎ SURVEY FINDING", x + w / 2, y + 30);
  g.font = "800 27px Georgia, serif";
  g.fillStyle = "#fef3c7";
  g.fillText(choice.title, x + w / 2, y + 64);
  g.font = "600 16px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = INK;
  wrapText(g, choice.body, w - 90).forEach((line, i) => g.fillText(line, x + w / 2, y + 102 + i * 23));
  choice.options.forEach((opt, i) => {
    const by = y + 168 + i * 72;
    button(g, state, x + 60, by, w - 120, 56, `${i + 1}.  ${opt.label}`, "choice:" + i, i === 0);
    g.font = "600 13.5px 'Segoe UI', system-ui, sans-serif";
    g.fillStyle = DIM;
    g.textAlign = "center";
    g.fillText(opt.detail, x + w / 2, by + 66);
  });
}

export function drawDock(g, state, view) {
  const w = 680, h = 470, x = view.w / 2 - 150 - w / 2, y = view.h / 2 - h / 2;
  g.fillStyle = "rgba(2,4,12,0.45)";
  g.fillRect(0, 0, view.w, view.h);
  panel(g, x, y, w, h, 0.95);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "800 13px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = CYAN;
  g.fillText("⚓ DOCKED", x + w / 2, y + 30);
  g.font = "800 30px Georgia, serif";
  g.fillStyle = "#fef3c7";
  g.fillText(state.dockStation ? state.dockStation.name : "Station", x + w / 2, y + 66);
  g.font = "600 15px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = INK;
  g.fillText("Fuel, repairs and cell charge are free — but the Front does not wait.", x + w / 2, y + 98);
  g.fillStyle = "#fde68a";
  g.font = "800 17px 'Segoe UI', system-ui, sans-serif";
  g.fillText(`◆ DATA CORES: ${state.ship.data}`, x + w / 2, y + 128);

  UPGRADES.forEach((up, i) => {
    const owned = state.ownedUpgrades.has(up.id);
    const afford = state.ship.data >= up.cost;
    const by = y + 152 + i * 58;
    const label = owned ? `✓ ${up.name} — fitted` : `${i + 1}. ${up.name} — ◆${up.cost} · ${up.detail}`;
    button(g, state, x + 60, by, w - 120, 46, label, "upgrade:" + up.id, false);
    if (!owned && !afford) {
      g.fillStyle = "rgba(2,4,12,0.45)";
      g.beginPath(); g.roundRect(x + 60, by, w - 120, 46, 10); g.fill();
    }
  });
  button(g, state, x + w / 2 - 140, y + h - 66, 280, 48, "UNDOCK  (E)", "undock", true);
}

export function drawEnd(g, state, view) {
  const won = state.mode === "won";
  g.fillStyle = won ? "rgba(20,14,2,0.5)" : "rgba(10,2,10,0.62)";
  g.fillRect(0, 0, view.w, view.h);
  const w = 700, h = 520, x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(g, x, y, w, h, 0.94);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "800 44px Georgia, serif";
  g.fillStyle = won ? "#fde68a" : "#fda4af";
  g.fillText(won ? "✦ THE GATE OF DAWN ✦" : "THE DARK KEEPS THE CHART", view.w / 2, y + 58);
  g.font = "italic 600 17px Georgia, serif";
  g.fillStyle = INK;
  wrapText(g, state.endText, w - 110).forEach((line, i) => g.fillText(line, view.w / 2, y + 102 + i * 24));

  const rows = [
    ["Lantern Beacons lit", `${state.beaconsLit} / 5`],
    ["Worlds & wonders surveyed", `${state.discoveries}`],
    ["Data cores gathered", `${state.dataGathered}`],
    ["Mission time", formatClock(state.time)],
    ["FINAL SCORE", `${state.ship.score}`],
  ];
  rows.forEach((row, i) => {
    const ry = y + 196 + i * 40;
    const last = i === rows.length - 1;
    g.font = last ? "800 21px 'Segoe UI', system-ui, sans-serif" : "600 17px 'Segoe UI', system-ui, sans-serif";
    g.fillStyle = last ? GOLD : DIM;
    g.textAlign = "left"; g.fillText(row[0], x + 110, ry);
    g.fillStyle = last ? GOLD : INK;
    g.textAlign = "right"; g.fillText(row[1], x + w - 110, ry);
  });
  button(g, state, view.w / 2 - 160, y + h - 82, 320, 52, "↻  CHART A NEW REACH", "restart", true);
  g.font = "600 13px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = DIM; g.textAlign = "center";
  g.fillText("Enter also sails again · your log above remembers this voyage", view.w / 2, y + h - 16);
}

export function drawPaused(g, view) {
  g.fillStyle = "rgba(2,4,12,0.55)";
  g.fillRect(0, 0, view.w, view.h);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "800 40px Georgia, serif";
  g.fillStyle = "#fef3c7";
  g.fillText("✦ DRIFTING ✦", view.w / 2, view.h / 2 - 24);
  g.font = "600 17px 'Segoe UI', system-ui, sans-serif";
  g.fillStyle = INK;
  g.fillText("Paused — press P to resume the survey.", view.w / 2, view.h / 2 + 24);
}
