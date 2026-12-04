// Drawing the Hollow Reach: parallax stars, nebula weather, pre-rendered
// planets with terminators and rings, the Umbral Front eating the west, and
// one small bright ship with a flame you can read at a glance.

import { makeRng, clamp } from "./rng.js";

const planetArt = new Map();

function planetCanvas(site) {
  if (planetArt.has(site.id)) return planetArt.get(site.id);
  const r = site.radius;
  const size = Math.ceil(r * 2) + 8;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  const rng = makeRng(site.seed);
  const cx = size / 2, cy = size / 2;
  const hue = site.hue;

  const base = g.createRadialGradient(cx - r * 0.45, cy - r * 0.45, r * 0.1, cx, cy, r * 1.05);
  base.addColorStop(0, `hsl(${hue} 72% 72%)`);
  base.addColorStop(0.45, `hsl(${hue} 62% 48%)`);
  base.addColorStop(0.8, `hsl(${hue} 58% 28%)`);
  base.addColorStop(1, `hsl(${hue} 55% 14%)`);
  g.fillStyle = base;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();

  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  if (site.planetKind === "gas") {
    for (let i = 0; i < 9; i++) {
      const y = cy - r + (i / 9) * r * 2 + rng.range(-4, 4);
      g.fillStyle = `hsla(${hue + rng.range(-18, 18)} 70% ${rng.range(38, 66)}% / 0.55)`;
      g.beginPath(); g.ellipse(cx, y, r * 1.05, r * rng.range(0.07, 0.16), 0, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = `hsla(${hue - 30} 80% 60% / 0.8)`;
    g.beginPath(); g.ellipse(cx + r * 0.32, cy + r * 0.22, r * 0.3, r * 0.17, -0.2, 0, Math.PI * 2); g.fill();
  } else {
    for (let i = 0; i < 26; i++) {
      const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * r * 0.88;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      const rad = rng.range(r * 0.08, r * 0.3);
      g.fillStyle = `hsla(${hue + rng.range(-26, 26)} 65% ${rng.range(30, 68)}% / ${rng.range(0.18, 0.5)})`;
      g.beginPath(); g.ellipse(x, y, rad, rad * rng.range(0.45, 0.8), rng.range(0, 3), 0, Math.PI * 2); g.fill();
    }
    if (site.planetKind === "ice" || site.planetKind === "ocean") {
      g.fillStyle = "hsla(200 90% 92% / 0.85)";
      g.beginPath(); g.ellipse(cx, cy - r * 0.92, r * 0.42, r * 0.16, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(cx, cy + r * 0.94, r * 0.36, r * 0.13, 0, 0, Math.PI * 2); g.fill();
    }
    if (site.planetKind === "volcanic") {
      g.strokeStyle = "hsla(28 100% 60% / 0.9)"; g.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        let x = cx + rng.range(-r * 0.7, r * 0.7), y = cy + rng.range(-r * 0.7, r * 0.7);
        g.moveTo(x, y);
        for (let s = 0; s < 4; s++) { x += rng.range(-r * 0.3, r * 0.3); y += rng.range(-r * 0.2, r * 0.2); g.lineTo(x, y); }
        g.stroke();
      }
    }
    if (site.planetKind === "crystal") {
      g.fillStyle = "hsla(290 95% 88% / 0.9)";
      for (let i = 0; i < 22; i++) {
        const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * r * 0.85;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, s = rng.range(2, 6);
        g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.6, y); g.lineTo(x, y + s); g.lineTo(x - s * 0.6, y); g.closePath(); g.fill();
      }
    }
  }
  // Terminator: night falls on the eastern limb.
  const night = g.createLinearGradient(cx - r, cy, cx + r, cy);
  night.addColorStop(0.45, "rgba(2,4,16,0)");
  night.addColorStop(0.82, "rgba(2,4,16,0.55)");
  night.addColorStop(1, "rgba(1,2,10,0.92)");
  g.fillStyle = night; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  // City-light sparkles on the night side of living worlds.
  if (["verdant", "ocean", "fungal"].includes(site.planetKind)) {
    g.fillStyle = "hsla(45 100% 78% / 0.95)";
    for (let i = 0; i < 16; i++) {
      const x = cx + rng.range(r * 0.25, r * 0.9), y = cy + rng.range(-r * 0.75, r * 0.75);
      if (Math.hypot(x - cx, y - cy) < r * 0.95) g.fillRect(x, y, 2, 2);
    }
  }
  g.restore();

  // Atmosphere rim.
  g.strokeStyle = `hsla(${hue} 90% 78% / 0.65)`;
  g.lineWidth = 2.5;
  g.beginPath(); g.arc(cx, cy, r + 1.5, Math.PI * 0.65, Math.PI * 1.75); g.stroke();
  planetArt.set(site.id, c);
  return c;
}

function drawRing(g, site, frontHalf) {
  const r = site.radius;
  g.save();
  g.translate(site.x, site.y);
  g.rotate(-0.32);
  for (let i = 0; i < 3; i++) {
    g.strokeStyle = `hsla(${site.hue + 20} 70% ${72 - i * 12}% / ${0.55 - i * 0.13})`;
    g.lineWidth = r * (0.13 - i * 0.03);
    g.beginPath();
    g.ellipse(0, 0, r * (1.45 + i * 0.22), r * (0.42 + i * 0.07), 0, frontHalf ? 0.15 : Math.PI + 0.15, frontHalf ? Math.PI - 0.15 : Math.PI * 2 - 0.15);
    g.stroke();
  }
  g.restore();
}

function drawSun(g, site, time) {
  const pulse = 1 + Math.sin(time * 1.7 + site.id) * 0.03;
  const glow = g.createRadialGradient(site.x, site.y, site.radius * 0.4, site.x, site.y, site.radius * 4.4);
  glow.addColorStop(0, "rgba(255,214,140,0.55)");
  glow.addColorStop(0.35, "rgba(255,160,80,0.18)");
  glow.addColorStop(1, "rgba(255,140,60,0)");
  g.fillStyle = glow;
  g.beginPath(); g.arc(site.x, site.y, site.radius * 4.4, 0, Math.PI * 2); g.fill();
  const body = g.createRadialGradient(site.x - 30, site.y - 30, 10, site.x, site.y, site.radius * pulse);
  body.addColorStop(0, "#fff7dd"); body.addColorStop(0.55, "#ffd98a"); body.addColorStop(1, "#f59e4c");
  g.fillStyle = body;
  g.beginPath(); g.arc(site.x, site.y, site.radius * pulse, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(255,190,110,0.5)"; g.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.05;
    const r1 = site.radius * 1.12, r2 = site.radius * (1.35 + 0.12 * Math.sin(time * 2 + i));
    g.beginPath();
    g.moveTo(site.x + Math.cos(a) * r1, site.y + Math.sin(a) * r1);
    g.lineTo(site.x + Math.cos(a) * r2, site.y + Math.sin(a) * r2);
    g.stroke();
  }
}

function drawStation(g, site, time) {
  g.save(); g.translate(site.x, site.y);
  const glow = g.createRadialGradient(0, 0, 8, 0, 0, 150);
  glow.addColorStop(0, "rgba(125,211,252,0.30)"); glow.addColorStop(1, "rgba(125,211,252,0)");
  g.fillStyle = glow; g.beginPath(); g.arc(0, 0, 150, 0, Math.PI * 2); g.fill();
  g.rotate(time * 0.12);
  g.strokeStyle = "#9fd8f5"; g.lineWidth = 7;
  g.beginPath(); g.arc(0, 0, site.radius, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "rgba(159,216,245,0.45)"; g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, site.radius * 0.68, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    g.strokeStyle = "#c7e9fb"; g.lineWidth = 5;
    g.beginPath(); g.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
    g.lineTo(Math.cos(a) * site.radius, Math.sin(a) * site.radius); g.stroke();
    g.fillStyle = i % 2 ? "#fbbf24" : "#7dd3fc";
    g.beginPath(); g.arc(Math.cos(a) * site.radius, Math.sin(a) * site.radius, 7, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = "#e8f6ff";
  g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f59e0b";
  g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill();
  g.restore();
}

function drawBeacon(g, site, time) {
  g.save(); g.translate(site.x, site.y);
  if (site.lit) {
    const beam = g.createLinearGradient(0, 0, 0, -560);
    beam.addColorStop(0, "rgba(255,224,150,0.75)"); beam.addColorStop(1, "rgba(255,224,150,0)");
    g.fillStyle = beam;
    g.beginPath(); g.moveTo(-13, -30); g.lineTo(13, -30); g.lineTo(46, -560); g.lineTo(-46, -560); g.closePath(); g.fill();
    const glow = g.createRadialGradient(0, -34, 4, 0, -34, 190);
    glow.addColorStop(0, "rgba(255,220,140,0.65)"); glow.addColorStop(1, "rgba(255,220,140,0)");
    g.fillStyle = glow; g.beginPath(); g.arc(0, -34, 190, 0, Math.PI * 2); g.fill();
  }
  // Rocky shard the spire grows from.
  g.fillStyle = "#2b3350";
  g.beginPath();
  g.moveTo(-52, 34); g.lineTo(-26, 6); g.lineTo(4, 20); g.lineTo(34, 2); g.lineTo(56, 36); g.lineTo(20, 48); g.lineTo(-24, 48);
  g.closePath(); g.fill();
  g.fillStyle = "#39436b";
  g.beginPath(); g.moveTo(-26, 6); g.lineTo(4, 20); g.lineTo(-6, 44); g.lineTo(-24, 48); g.closePath(); g.fill();
  // Crystal spire.
  const bob = Math.sin(time * 1.3 + site.id * 2) * 3;
  g.translate(0, bob);
  const crystal = g.createLinearGradient(0, -96, 0, 26);
  if (site.lit) { crystal.addColorStop(0, "#fff3c4"); crystal.addColorStop(0.5, "#fbbf24"); crystal.addColorStop(1, "#b45309"); }
  else { crystal.addColorStop(0, "#8fa3c8"); crystal.addColorStop(0.5, "#54648c"); crystal.addColorStop(1, "#2c3757"); }
  g.fillStyle = crystal;
  g.beginPath();
  g.moveTo(0, -98); g.lineTo(19, -38); g.lineTo(11, 26); g.lineTo(-11, 26); g.lineTo(-19, -38);
  g.closePath(); g.fill();
  g.strokeStyle = site.lit ? "rgba(255,240,200,0.9)" : "rgba(160,180,220,0.55)";
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -98); g.lineTo(0, 26); g.stroke();
  g.beginPath(); g.moveTo(-19, -38); g.lineTo(19, -38); g.stroke();
  if (!site.lit) {
    const blink = 0.35 + 0.65 * Math.max(0, Math.sin(time * 2.4 + site.id));
    g.fillStyle = `rgba(251,191,36,${blink})`;
    g.beginPath(); g.arc(0, -62, 4.5, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

function drawGate(g, site, time, open) {
  g.save(); g.translate(site.x, site.y);
  const glow = g.createRadialGradient(0, 0, 10, 0, 0, 300);
  glow.addColorStop(0, open ? "rgba(255,236,180,0.6)" : "rgba(148,163,216,0.35)");
  glow.addColorStop(1, "rgba(255,236,180,0)");
  g.fillStyle = glow; g.beginPath(); g.arc(0, 0, 300, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 3; i++) {
    g.save(); g.rotate(time * (0.16 + i * 0.09) * (i % 2 ? -1 : 1));
    g.strokeStyle = open ? `rgba(255,214,120,${0.9 - i * 0.22})` : `rgba(148,163,216,${0.75 - i * 0.18})`;
    g.lineWidth = 7 - i * 1.6;
    g.setLineDash([46, 20]);
    g.beginPath(); g.arc(0, 0, site.radius - i * 17, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
  g.setLineDash([]);
  const core = g.createRadialGradient(0, 0, 2, 0, 0, 44);
  core.addColorStop(0, open ? "#fffbe8" : "#aebadd");
  core.addColorStop(1, open ? "rgba(251,191,36,0)" : "rgba(100,116,180,0)");
  g.fillStyle = core; g.beginPath(); g.arc(0, 0, 44, 0, Math.PI * 2); g.fill();
  g.restore();
}

function drawDerelict(g, site, time) {
  g.save(); g.translate(site.x, site.y); g.rotate(time * site.spin + site.id);
  g.fillStyle = "#46506e";
  g.beginPath();
  g.moveTo(-46, 10); g.lineTo(-18, -13); g.lineTo(26, -9); g.lineTo(48, 4); g.lineTo(30, 16); g.lineTo(-24, 18);
  g.closePath(); g.fill();
  g.fillStyle = "#313a56";
  g.fillRect(-14, -26, 34, 12);
  g.strokeStyle = "#5b6a92"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-40, 12); g.lineTo(-64, 30); g.stroke();
  g.beginPath(); g.moveTo(34, -8); g.lineTo(58, -30); g.stroke();
  const blink = Math.max(0, Math.sin(time * 3 + site.id * 3));
  g.fillStyle = `rgba(248,113,113,${0.25 + blink * 0.75})`;
  g.beginPath(); g.arc(6, -20, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(191,219,254,0.85)";
  for (let i = 0; i < 4; i++) g.fillRect(-28 + i * 15, 2, 6, 5);
  g.restore();
}

function drawAnomaly(g, site, time) {
  g.save(); g.translate(site.x, site.y);
  for (let i = 0; i < 4; i++) {
    g.save(); g.rotate(time * (0.5 + i * 0.22) * (i % 2 ? -1 : 1) + i);
    g.strokeStyle = `hsla(${285 + i * 14} 90% 74% / ${0.75 - i * 0.14})`;
    g.lineWidth = 3.5;
    g.beginPath(); g.arc(0, 0, 16 + i * 11, 0, Math.PI * 1.45); g.stroke();
    g.restore();
  }
  const core = g.createRadialGradient(0, 0, 1, 0, 0, 26);
  core.addColorStop(0, "#fdf4ff"); core.addColorStop(0.4, "rgba(217,70,239,0.8)"); core.addColorStop(1, "rgba(217,70,239,0)");
  g.fillStyle = core; g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.fill();
  g.restore();
}

function drawWormhole(g, site, time) {
  g.save(); g.translate(site.x, site.y);
  for (let i = 0; i < 5; i++) {
    const r = 12 + i * 9;
    g.save(); g.rotate(time * (1.4 - i * 0.18) + i * 0.7);
    g.strokeStyle = `hsla(${185 + i * 9} 95% ${72 - i * 6}% / ${0.85 - i * 0.13})`;
    g.lineWidth = 4.5 - i * 0.5;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 1.6); g.stroke();
    g.restore();
  }
  g.fillStyle = "#02141f";
  g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(165,243,252,0.9)"; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.stroke();
  g.restore();
}

function drawAsteroid(g, rock) {
  g.save(); g.translate(rock.x, rock.y); g.rotate(rock.angle);
  g.fillStyle = "#4a4238";
  g.beginPath();
  rock.shape.forEach((s, i) => {
    const a = (i / rock.shape.length) * Math.PI * 2;
    const x = Math.cos(a) * rock.radius * s, y = Math.sin(a) * rock.radius * s;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  });
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(214,196,168,0.5)"; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = "rgba(0,0,0,0.3)";
  g.beginPath(); g.arc(rock.radius * 0.25, rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2); g.fill();
  g.restore();
}

export function drawShip(g, ship, time) {
  g.save(); g.translate(ship.x, ship.y); g.rotate(ship.angle); g.scale(1.32, 1.32);
  if (ship.invuln > 0 && Math.floor(time * 14) % 2 === 0) g.globalAlpha = 0.45;
  // Engine flame first, so the hull sits on top of it.
  if (ship.thrusting) {
    const len = (ship.boosting ? 58 : 36) * (0.85 + Math.random() * 0.35);
    const flame = g.createLinearGradient(-16, 0, -16 - len, 0);
    flame.addColorStop(0, "rgba(255,246,200,0.95)");
    flame.addColorStop(0.35, ship.boosting ? "rgba(96,200,255,0.85)" : "rgba(251,146,60,0.85)");
    flame.addColorStop(1, "rgba(251,146,60,0)");
    g.fillStyle = flame;
    g.beginPath();
    g.moveTo(-15, -6); g.lineTo(-16 - len, 0); g.lineTo(-15, 6);
    g.closePath(); g.fill();
  }
  // Fins.
  g.fillStyle = "#b45309";
  g.beginPath(); g.moveTo(-4, -6); g.lineTo(-20, -24); g.lineTo(-12, -4); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-4, 6); g.lineTo(-20, 24); g.lineTo(-12, 4); g.closePath(); g.fill();
  // Hull: a bright dart with a lantern stripe.
  const hull = g.createLinearGradient(0, -13, 0, 13);
  hull.addColorStop(0, "#f8fbff"); hull.addColorStop(0.5, "#c9d9ee"); hull.addColorStop(1, "#7e93b5");
  g.fillStyle = hull;
  g.beginPath();
  g.moveTo(30, 0); g.lineTo(8, -11); g.lineTo(-16, -8); g.lineTo(-20, 0); g.lineTo(-16, 8); g.lineTo(8, 11);
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(30,48,80,0.65)"; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = "#f59e0b";
  g.beginPath(); g.moveTo(24, 0); g.lineTo(2, -4.5); g.lineTo(-14, -3); g.lineTo(-14, 3); g.lineTo(2, 4.5); g.closePath(); g.fill();
  // Canopy.
  const canopy = g.createRadialGradient(11, -3, 1, 11, 0, 9);
  canopy.addColorStop(0, "#e0f7ff"); canopy.addColorStop(1, "#0369a1");
  g.fillStyle = canopy;
  g.beginPath(); g.ellipse(11, 0, 9, 5.5, 0, 0, Math.PI * 2); g.fill();
  // Survey lamp.
  g.fillStyle = "#fef9c3";
  g.beginPath(); g.arc(29, 0, 2.6, 0, Math.PI * 2); g.fill();
  g.restore();
}

function drawFront(g, state, view) {
  const fx = state.frontX;
  const camX = state.cam.x;
  if (fx < camX - 80) return;
  const top = state.cam.y - 60, bottom = state.cam.y + view.h + 60;
  const edgeAt = (y) => fx + Math.sin(y * 0.004 + state.time * 0.7) * 46 + Math.sin(y * 0.013 - state.time * 1.3) * 18;
  const grad = g.createLinearGradient(fx - 520, 0, fx + 30, 0);
  grad.addColorStop(0, "rgba(3,2,12,0.985)");
  grad.addColorStop(0.75, "rgba(16,6,38,0.94)");
  grad.addColorStop(1, "rgba(58,20,96,0.55)");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(camX - 80, top);
  for (let y = top; y <= bottom; y += 36) g.lineTo(edgeAt(y), y);
  g.lineTo(camX - 80, bottom);
  g.closePath(); g.fill();
  // Violet rim where the dark is chewing the light.
  g.strokeStyle = "rgba(192,132,252,0.75)"; g.lineWidth = 3.5;
  g.beginPath();
  for (let y = top; y <= bottom; y += 36) {
    const x = edgeAt(y);
    if (y === top) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  g.strokeStyle = "rgba(126,34,206,0.35)"; g.lineWidth = 11;
  g.stroke();
}

export function drawWorld(g, state, view) {
  const { sector, ship, cam, time } = state;
  // Deep-space backdrop.
  const bg = g.createLinearGradient(0, 0, 0, view.h);
  bg.addColorStop(0, "#070b1e"); bg.addColorStop(0.55, "#04060f"); bg.addColorStop(1, "#0a0618");
  g.fillStyle = bg; g.fillRect(0, 0, view.w, view.h);

  // Nebula weather, far behind everything.
  for (const neb of sector.nebulae) {
    const sx = neb.x - cam.x * 0.82, sy = neb.y - cam.y * 0.82;
    if (sx < -neb.radius * 1.6 || sy < -neb.radius * 1.6 || sx > view.w + neb.radius * 1.6 || sy > view.h + neb.radius * 1.6) continue;
    for (const puff of neb.puffs) {
      const px = sx + puff.dx * neb.radius, py = sy + puff.dy * neb.radius, pr = puff.r * neb.radius;
      const grad = g.createRadialGradient(px, py, 0, px, py, pr);
      grad.addColorStop(0, `hsla(${neb.hue} 85% 62% / 0.30)`);
      grad.addColorStop(0.6, `hsla(${neb.hue} 80% 48% / 0.15)`);
      grad.addColorStop(1, `hsla(${neb.hue} 80% 40% / 0)`);
      g.fillStyle = grad;
      g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
    }
  }

  // Parallax stars.
  for (const star of sector.stars) {
    const par = [0.35, 0.6, 0.85][star.layer];
    const sx = star.x - cam.x * par, sy = star.y - cam.y * par;
    if (sx < -4 || sy < -4 || sx > view.w + 4 || sy > view.h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 2 + star.tw);
    g.fillStyle = star.warm ? `rgba(255,224,178,${tw})` : `rgba(214,234,255,${tw})`;
    g.beginPath(); g.arc(sx, sy, star.size, 0, Math.PI * 2); g.fill();
    if (star.layer === 2 && star.size > 2) {
      g.strokeStyle = `rgba(214,234,255,${tw * 0.5})`; g.lineWidth = 1;
      g.beginPath();
      g.moveTo(sx - star.size * 3.4, sy); g.lineTo(sx + star.size * 3.4, sy);
      g.moveTo(sx, sy - star.size * 3.4); g.lineTo(sx, sy + star.size * 3.4);
      g.stroke();
    }
  }

  g.save();
  g.translate(-cam.x, -cam.y);

  // Sector boundary: the chart's edge, drawn as a surveyor's dashed line.
  g.strokeStyle = "rgba(125,211,252,0.28)"; g.lineWidth = 2; g.setLineDash([14, 12]);
  g.strokeRect(24, 24, sector.width - 48, sector.height - 48);
  g.setLineDash([]);

  // Comet with its ice tail.
  const comet = sector.comet;
  const tail = g.createLinearGradient(comet.x, comet.y, comet.x - 190, comet.y + 60);
  tail.addColorStop(0, "rgba(190,242,255,0.75)"); tail.addColorStop(1, "rgba(190,242,255,0)");
  g.strokeStyle = tail; g.lineWidth = 9; g.lineCap = "round";
  g.beginPath(); g.moveTo(comet.x, comet.y); g.lineTo(comet.x - 190, comet.y + 60); g.stroke();
  g.fillStyle = "#e8fbff";
  g.beginPath(); g.arc(comet.x, comet.y, 13, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(125,211,252,0.8)";
  g.beginPath(); g.arc(comet.x - 4, comet.y + 3, 6, 0, Math.PI * 2); g.fill();

  for (const rock of sector.asteroids) {
    if (rock.x < cam.x - 90 || rock.y < cam.y - 90 || rock.x > cam.x + view.w + 90 || rock.y > cam.y + view.h + 90) continue;
    drawAsteroid(g, rock);
  }

  // Sites, far to near by radius so big worlds sit behind small wonders.
  const visible = sector.sites.filter((s) => s.x > cam.x - 560 && s.y > cam.y - 560 && s.x < cam.x + view.w + 560 && s.y < cam.y + view.h + 560);
  for (const site of visible) {
    if (!site.known && site.kind !== "sun") {
      // An uncharted contact: a shy blip that begs for a scan.
      const pulse = 0.5 + 0.5 * Math.sin(time * 3 + site.id * 1.7);
      g.strokeStyle = `rgba(251,191,36,${0.35 + pulse * 0.5})`; g.lineWidth = 2;
      g.beginPath(); g.arc(site.x, site.y, 15 + pulse * 6, 0, Math.PI * 2); g.stroke();
      g.fillStyle = `rgba(254,243,199,${0.6 + pulse * 0.4})`;
      g.font = "bold 17px 'Segoe UI', system-ui, sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("?", site.x, site.y + 1);
      continue;
    }
    if (site.kind === "planet") {
      if (site.ringed) drawRing(g, site, false);
      const art = planetCanvas(site);
      g.drawImage(art, site.x - art.width / 2, site.y - art.height / 2);
      if (site.ringed) drawRing(g, site, true);
      if (site.planetKind === "gas") {
        g.strokeStyle = "rgba(251,191,36,0.35)"; g.lineWidth = 2; g.setLineDash([8, 9]);
        g.beginPath(); g.arc(site.x, site.y, site.radius + 52, 0, Math.PI * 2); g.stroke();
        g.setLineDash([]);
      }
    } else if (site.kind === "sun") drawSun(g, site, time);
    else if (site.kind === "station") drawStation(g, site, time);
    else if (site.kind === "beacon") drawBeacon(g, site, time);
    else if (site.kind === "gate") drawGate(g, site, time, state.beaconsLit >= 5);
    else if (site.kind === "derelict") drawDerelict(g, site, time);
    else if (site.kind === "anomaly") drawAnomaly(g, site, time);
    else if (site.kind === "wormhole") drawWormhole(g, site, time);

    // Orbit ring on the site you are close enough to work.
    if (state.nearest === site && state.mode === "play") {
      g.strokeStyle = "rgba(125,211,252,0.85)"; g.lineWidth = 2.5; g.setLineDash([10, 8]);
      g.beginPath(); g.arc(site.x, site.y, site.radius + 34, time * 0.4, time * 0.4 + Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }
    // Name plate.
    const dShip = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (dShip < 1500 || site.kind === "gate" || site.kind === "beacon") {
      const labelY = site.y + site.radius + (site.kind === "beacon" ? 66 : 30);
      g.font = "600 15px 'Segoe UI', system-ui, sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle";
      const w = g.measureText(site.name).width + 18;
      g.fillStyle = "rgba(4,10,24,0.62)";
      g.beginPath(); g.roundRect(site.x - w / 2, labelY - 13, w, 26, 8); g.fill();
      g.fillStyle = site.surveyed ? "#a7f3d0" : "#e2f0ff";
      g.fillText(site.name + (site.surveyed && site.kind === "planet" ? "  ✓" : ""), site.x, labelY + 1);
    }
  }

  // Scan pulse.
  if (state.scan.active) {
    const r = state.scan.radius;
    g.strokeStyle = "rgba(103,232,249,0.9)"; g.lineWidth = 3.5;
    g.beginPath(); g.arc(ship.x, ship.y, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = "rgba(103,232,249,0.35)"; g.lineWidth = 10;
    g.beginPath(); g.arc(ship.x, ship.y, Math.max(1, r - 16), 0, Math.PI * 2); g.stroke();
    for (const ping of state.scan.pings) {
      const age = state.time - ping.at;
      if (age < 0 || age > 1.4) continue;
      g.strokeStyle = `rgba(251,191,36,${1 - age / 1.4})`; g.lineWidth = 2.5;
      g.beginPath(); g.arc(ping.x, ping.y, 20 + age * 46, 0, Math.PI * 2); g.stroke();
    }
  }

  // Survey beam from ship to the site under the lamp.
  if (state.surveyTarget && state.surveyProgress > 0) {
    const t = state.surveyTarget;
    g.strokeStyle = "rgba(167,243,208,0.75)"; g.lineWidth = 2.5; g.setLineDash([6, 7]);
    g.beginPath(); g.moveTo(ship.x, ship.y); g.lineTo(t.x, t.y); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = "#6ee7b7"; g.lineWidth = 5;
    g.beginPath();
    g.arc(t.x, t.y, t.radius + 22, -Math.PI / 2, -Math.PI / 2 + state.surveyProgress * Math.PI * 2);
    g.stroke();
  }

  // Particles: engine sparks, scoop motes, front tendrils, discovery bursts.
  for (const p of state.particles) {
    const life = clamp(p.life / p.maxLife, 0, 1);
    g.fillStyle = `hsla(${p.hue} 95% ${p.light}% / ${life * 0.9})`;
    g.beginPath(); g.arc(p.x, p.y, p.size * (0.5 + life * 0.5), 0, Math.PI * 2); g.fill();
  }

  drawFront(g, state, view);
  drawShip(g, ship, time);

  // Floating score popups.
  g.textAlign = "center"; g.textBaseline = "middle";
  for (const pop of state.popups) {
    const age = state.time - pop.at;
    if (age > 2.2) continue;
    g.globalAlpha = clamp(1 - age / 2.2, 0, 1);
    g.font = "bold 19px 'Segoe UI', system-ui, sans-serif";
    g.fillStyle = pop.color;
    g.fillText(pop.text, pop.x, pop.y - age * 42);
    g.globalAlpha = 1;
  }
  g.restore();

  drawObjectiveArrow(g, state, view);
}

// An edge arrow toward the next Lantern (or the Gate), so the way east is
// never a guess even when the chart is dark.
function drawObjectiveArrow(g, state, view) {
  if (state.mode !== "play" || !state.objective) return;
  const tx = state.objective.x - state.cam.x, ty = state.objective.y - state.cam.y;
  if (tx > 70 && tx < view.w - 380 && ty > 90 && ty < view.h - 70) return;
  const cx = view.w / 2 - 120, cy = view.h / 2;
  const angle = Math.atan2(ty - cy, tx - cx);
  const ex = clamp(tx, 56, view.w - 448), ey = clamp(ty, 96, view.h - 56);
  const distKm = Math.round(Math.hypot(state.objective.x - state.ship.x, state.objective.y - state.ship.y) / 10);
  g.save(); g.translate(ex, ey); g.rotate(angle);
  g.fillStyle = "rgba(251,191,36,0.92)";
  g.beginPath(); g.moveTo(17, 0); g.lineTo(-9, -10); g.lineTo(-4, 0); g.lineTo(-9, 10); g.closePath(); g.fill();
  g.restore();
  g.font = "600 13px 'Segoe UI', system-ui, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "rgba(254,243,199,0.95)";
  g.fillText(`${state.objective.name} · ${distKm} km`, ex, ey + 26);
}
