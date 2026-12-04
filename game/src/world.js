// The Hollow Reach: a hand-tuned procedural sector. Every run lays out the
// same kinds of places in new positions — rich gas giants to scoop, quiet
// stations to refit at, five cold Lantern Beacons, and one bright Gate far
// east — so the route east is always a fresh argument with your fuel gauge.

import { makeRng, clamp } from "./rng.js";

export const SECTOR = { width: 7400, height: 4300 };

const NAME_HEADS = ["Vel", "Ora", "Thess", "Mir", "Kaan", "Syl", "Ivo", "Ren", "Asha", "Cor", "Lume", "Pell", "Nix", "Ond", "Tavi", "Eska", "Rho", "Yara", "Fen", "Alto"];
const NAME_TAILS = ["ara", "une", "is", "ova", "ek", "ia", "or", "une", "ath", "il", "essa", "om", "yr", "ade", "oon", "ix"];
const NAME_EPITHETS = ["the Patient", "the Listening", "the Half-Lit", "the Salted", "the Turning", "the Quiet", "the Gilded", "the Hollow", "the Verdant", "the Twice-Named"];

export const PLANET_KINDS = {
  verdant:  { label: "Verdant world",  hue: 145, data: 3, finds: ["Canopy seas breathe in slow green tides; the survey drone comes back smelling of rain.", "Root-towers a kilometre tall, humming at exactly the ship's idle frequency.", "A meadow of glass flowers that chime when the wind crosses them."] },
  ocean:    { label: "Ocean world",    hue: 205, data: 3, finds: ["One planet-wide ocean, and something vast turning over far below the sonar floor.", "Bioluminescent shoals spell brief, almost-legible patterns, then scatter.", "Rain that falls upward from warm vents and never quite lands."] },
  desert:   { label: "Desert world",   hue: 32,  data: 2, finds: ["Dunes arranged in perfect spirals, as if raked by a patient giant.", "A buried aqueduct still carrying meltwater under the erg. Someone planned to stay.", "Fossil reefs in a sea that left ten million years ago."] },
  ice:      { label: "Ice world",      hue: 190, data: 2, finds: ["Methane snow over a black, warm, living ocean. Ice cores sing when drilled.", "Cryovolcanoes painting fresh white rings on old blue ice.", "A frozen wave, forty metres tall, stopped mid-break for an age."] },
  volcanic: { label: "Volcanic world", hue: 12,  data: 4, finds: ["Lava rivers braid and rejoin; the crust here is young and restless.", "Sulfur plumes hide a valley of obsidian mirrors.", "Magma tubes big enough to fly a shuttle through. Almost."] },
  crystal:  { label: "Crystal world",  hue: 275, data: 5, finds: ["Quartz forests refract the sunrise into a second, smaller dawn.", "Geodes the size of houses, each one a slow radio of trapped light.", "The ground rings like a bell under the landing struts."] },
  fungal:   { label: "Fungal world",   hue: 320, data: 4, finds: ["Spore towers trade nutrients through a continent-wide mycelial market.", "Glow-caps brighten as the ship passes, a polite acknowledgement.", "The forest floor is one organism, and it is dreaming in chemistry."] },
  gas:      { label: "Gas giant",      hue: 42,  data: 2, finds: ["Storm bands wide as continents; the scoop drinks deep helium-3.", "A century-old cyclone with a calm, clear eye full of floating islands of ice.", "Auroral curtains ripple where the magnetosphere combs the solar wind."] },
};

const DERELICT_FINDS = [
  "A seed vault, intact. Someone meant to come back for spring.",
  "Cargo of bottled starlight — novelty lamps, still glowing after ninety years.",
  "The log ends mid-sentence, then one word, underlined: 'beautiful'.",
  "A nursery module, empty, its mobiles still turning in the dark.",
];
const ANOMALY_FINDS = [
  "Time runs at two speeds here; the ship's clocks argue, then agree to disagree.",
  "A knot in gravity that hums a major chord. Instruments refuse to explain it.",
  "Reflections arrive a second before the ship does. Unsettling, and useful.",
  "The anomaly folds a short path through itself. Charts updated.",
];

function planetName(rng, used) {
  for (let tries = 0; tries < 40; tries++) {
    const name = rng.pick(NAME_HEADS) + rng.pick(NAME_TAILS);
    if (!used.has(name)) { used.add(name); return name; }
  }
  return "Reach-" + rng.int(100, 999);
}

function scatter(rng, placed, minGap, margin) {
  for (let tries = 0; tries < 90; tries++) {
    const x = rng.range(margin, SECTOR.width - margin);
    const y = rng.range(margin, SECTOR.height - margin);
    let ok = true;
    for (const p of placed) {
      const dx = p.x - x, dy = p.y - y;
      if (dx * dx + dy * dy < minGap * minGap) { ok = false; break; }
    }
    if (ok) return { x, y };
  }
  return { x: rng.range(margin, SECTOR.width - margin), y: rng.range(margin, SECTOR.height - margin) };
}

export function generateSector(seed) {
  const rng = makeRng(seed);
  const placed = [];
  const usedNames = new Set();
  const sites = [];
  let id = 0;
  const add = (site) => { site.id = id++; site.known = false; site.surveyed = false; sites.push(site); placed.push(site); return site; };

  // Home station in the west, where every chart begins.
  const home = add({ kind: "station", name: "Port Sable", x: 520, y: SECTOR.height / 2, radius: 64, known: true, surveyed: true });
  const start = { x: home.x + 190, y: home.y - 40 };

  // Three more stations strung east: refit stops that anchor a route.
  const stationNames = ["Tern Anchorage", "The Widow's Dock", "Halcyon Yards"];
  for (let i = 0; i < 3; i++) {
    const pos = scatter(rng, placed, 900, 420);
    pos.x = clamp(pos.x, 1800 + i * 1700, 3200 + i * 1700);
    add({ kind: "station", name: stationNames[i], x: pos.x, y: pos.y, radius: 58 });
  }

  // Five Lantern Beacons: cold spires that, lit, push the Umbral Front back.
  const beaconNames = ["First Lantern", "Lantern of Teeth", "The Patient Lantern", "Lantern of the Deep Field", "Last Lantern"];
  for (let i = 0; i < 5; i++) {
    const pos = scatter(rng, placed, 760, 380);
    pos.x = clamp(pos.x, 1500 + i * 1150, 2600 + i * 1150);
    add({ kind: "beacon", name: beaconNames[i], x: pos.x, y: pos.y, radius: 46, lit: false, data: 0 });
  }

  // The Gate of Dawn at the far eastern edge: light the beacons, then run for it.
  const gate = add({ kind: "gate", name: "Gate of Dawn", x: SECTOR.width - 330, y: rng.range(900, SECTOR.height - 900), radius: 92 });

  // Planets: the bread and butter of the survey. Gas giants double as fuel.
  const kindKeys = Object.keys(PLANET_KINDS);
  for (let i = 0; i < 26; i++) {
    const pos = scatter(rng, placed, 560, 320);
    const kind = i % 5 === 4 ? "gas" : rng.pick(kindKeys);
    const spec = PLANET_KINDS[kind];
    const radius = kind === "gas" ? rng.range(86, 128) : rng.range(44, 82);
    add({
      kind: "planet", planetKind: kind, label: spec.label,
      name: planetName(rng, usedNames) + (rng.chance(0.22) ? ", " + rng.pick(NAME_EPITHETS) : ""),
      x: pos.x, y: pos.y, radius,
      hue: spec.hue + rng.range(-14, 14),
      data: spec.data + (rng.chance(0.3) ? 1 : 0),
      ringed: rng.chance(0.3),
      seed: rng.int(1, 999999),
      find: rng.pick(spec.finds),
    });
  }

  // Derelicts and anomalies: small, strange, worth the detour.
  for (let i = 0; i < 6; i++) {
    const pos = scatter(rng, placed, 520, 340);
    add({ kind: "derelict", name: "Derelict " + rng.pick(["Moth", "Cradle", "Vesper", "Longshoreman", "Pale Saint", "Tin Kite"]), x: pos.x, y: pos.y, radius: 34, data: rng.int(2, 4), find: rng.pick(DERELICT_FINDS), spin: rng.range(-0.25, 0.25) });
  }
  for (let i = 0; i < 5; i++) {
    const pos = scatter(rng, placed, 560, 360);
    add({ kind: "anomaly", name: "Anomaly " + rng.pick(["Knot", "Choir", "Mirror", "Sigh", "Hourglass"]), x: pos.x, y: pos.y, radius: 40, data: rng.int(3, 5), find: rng.pick(ANOMALY_FINDS) });
  }

  // Two suns: solar recharge and gravity you can slingshot around.
  const suns = [];
  for (let i = 0; i < 2; i++) {
    const pos = scatter(rng, placed, 1100, 700);
    const sun = { kind: "sun", name: i === 0 ? "Sable's Star" : "The Far Lantern Sun", x: pos.x, y: pos.y, radius: 120, known: true, surveyed: true, id: id++ };
    suns.push(sun); sites.push(sun); placed.push(sun);
  }

  // Wormhole pairs: a shortcut east, paid for in hull.
  const wormholes = [];
  for (let i = 0; i < 2; i++) {
    const a = scatter(rng, placed, 620, 420);
    const b = { x: clamp(a.x + rng.range(1900, 2600), 600, SECTOR.width - 600), y: rng.range(500, SECTOR.height - 500) };
    const wa = add({ kind: "wormhole", name: "Throat " + (i === 0 ? "A" : "C"), x: a.x, y: a.y, radius: 44, data: 0 });
    const wb = add({ kind: "wormhole", name: "Throat " + (i === 0 ? "B" : "D"), x: b.x, y: b.y, radius: 44, data: 0 });
    wa.twin = wb; wb.twin = wa;
    wormholes.push(wa, wb);
  }

  // Nebula clouds: scoopable fuel, slow and safe, if you can spare the time.
  const nebulae = [];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng.range(300, SECTOR.width - 300), y: rng.range(300, SECTOR.height - 300),
      radius: rng.range(260, 520), hue: rng.pick([190, 265, 320, 160, 28]),
      puffs: Array.from({ length: 7 }, () => ({ dx: rng.range(-0.55, 0.55), dy: rng.range(-0.4, 0.4), r: rng.range(0.35, 0.75) })),
    });
  }

  // Asteroid clusters: salvage-rich, hull-hungry.
  const asteroids = [];
  for (let c = 0; c < 7; c++) {
    const cx = rng.range(700, SECTOR.width - 700), cy = rng.range(500, SECTOR.height - 500);
    const count = rng.int(9, 16);
    for (let i = 0; i < count; i++) {
      asteroids.push({
        x: cx + rng.range(-260, 260), y: cy + rng.range(-200, 200),
        vx: rng.range(-14, 14), vy: rng.range(-10, 10),
        radius: rng.range(13, 34), spin: rng.range(-0.6, 0.6), angle: rng.range(0, 6.28),
        shape: Array.from({ length: 8 }, () => rng.range(0.65, 1.15)),
      });
    }
  }

  // One comet on a long ellipse, trailing scoopable ice.
  const comet = { cx: SECTOR.width * 0.55, cy: SECTOR.height * 0.5, rx: 2400, ry: 1250, phase: rng.range(0, 6.28), speed: 0.045, x: 0, y: 0 };

  // Parallax starfield in three depths.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [780, 520, 280][layer];
    for (let i = 0; i < count; i++) {
      stars.push({ x: rng.range(0, SECTOR.width), y: rng.range(0, SECTOR.height), layer, size: rng.range(0.6, 1.4 + layer * 0.8), tw: rng.range(0, 6.28), warm: rng.chance(0.18) });
    }
  }

  return { seed, width: SECTOR.width, height: SECTOR.height, sites, suns, wormholes, nebulae, asteroids, comet, stars, home, gate, start };
}

export const SURVEY_CHOICES = [
  { title: "A signal under the ice", body: "Something down there is answering the survey ping, politely, in prime numbers.",
    options: [
      { label: "Answer it", detail: "+4 data, but the exchange drains the batteries", effect: { data: 4, energy: -35 } },
      { label: "Record and move on", detail: "+2 data, no risk", effect: { data: 2 } },
    ] },
  { title: "A garden in the wreckage", body: "An old habitat ring, still pressurised, still green. The air smells of basil.",
    options: [
      { label: "Harvest and rest", detail: "Repair 25 hull, lose a little time", effect: { hull: 25, front: 260 } },
      { label: "Strip the solar wings", detail: "+3 data, scratched paint", effect: { data: 3, hull: -8 } },
    ] },
  { title: "The chart is wrong here", body: "Your inherited chart shows empty space. Your eyes show a slow river of glowing dust.",
    options: [
      { label: "Ride the dust river", detail: "Scoop +45 fuel, hull takes a beating", effect: { fuel: 45, hull: -14 } },
      { label: "Chart it carefully", detail: "+3 data, scanner recharged", effect: { data: 3, energy: 40 } },
    ] },
  { title: "A lighthouse keeper's cache", body: "Someone stocked this beacon approach with fuel and a note: 'For whoever comes next. Keep going.'",
    options: [
      { label: "Take the fuel, leave a note", detail: "+40 fuel", effect: { fuel: 40 } },
      { label: "Take the charts instead", detail: "Reveal every site on the chart", effect: { reveal: true } },
    ] },
];
