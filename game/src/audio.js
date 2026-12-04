// Synthesised sound for Lumen Drift: no audio files, just oscillators shaped
// into scan pings, discovery chimes, engine wash, and a low ambient drone.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startDrone();
    startEngine();
    return true;
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.16, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function startDrone() {
    const g = ctx.createGain(); g.gain.value = 0.035; g.connect(master);
    for (const f of [55, 82.5, 110.3]) {
      const osc = ctx.createOscillator();
      osc.type = "triangle"; osc.frequency.value = f;
      osc.connect(g); osc.start();
    }
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.015;
    lfo.connect(lfoGain); lfoGain.connect(g.gain); lfo.start();
  }

  function startEngine() {
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.04 * white) / 1.04; data[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    src.connect(filter); filter.connect(engineGain); engineGain.connect(master);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    setEngine(level) { if (engineGain && ctx) engineGain.gain.setTargetAtTime(Math.min(0.22, level * 0.2), ctx.currentTime, 0.09); },
    scan() { tone(880, 0.9, "sine", 0.14, 1760); tone(1320, 0.7, "sine", 0.06, 2200, 0.08); },
    blip() { tone(1560, 0.18, "sine", 0.1); },
    discovery() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, "triangle", 0.14, null, i * 0.09)); },
    beacon() { [392, 587, 880, 1174, 1568].forEach((f, i) => tone(f, 1.1, "sine", 0.15, null, i * 0.13)); },
    thud() { tone(90, 0.28, "sine", 0.3, 42); },
    alarm() { tone(740, 0.16, "square", 0.05); tone(740, 0.16, "square", 0.05, null, 0.2); },
    scoop() { tone(300, 0.4, "sine", 0.05, 520); },
    wormhole() { tone(1400, 0.8, "sawtooth", 0.05, 120); tone(180, 0.9, "sine", 0.16, 900, 0.1); },
    click() { tone(980, 0.07, "triangle", 0.08); },
    denied() { tone(220, 0.2, "square", 0.06, 180); },
    win() { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 1.2, "triangle", 0.15, null, i * 0.16)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 1.0, "triangle", 0.14, null, i * 0.22)); },
  };
}
