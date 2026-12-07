/* musilingo · audio
   Síntesis con Web Audio (sin muestras: anda offline) y micrófono para los ejercicios de canto. */
(function () {
  "use strict";
  const M = window.Musi;
  const A = M.audio = { timbre: "piano", tempo: 1, volume: 0.9 };
  let ctx = null, master = null, comp = null, live = [], endTimer = null, pianoWave = null;
  const ksCache = new Map();

  A.ensure = function () {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC({ latencyHint: "interactive" });
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
      master = ctx.createGain(); master.gain.value = A.volume;
      master.connect(comp).connect(ctx.destination);
      // timbre de piano: armónicos que decaen, con un toque de inarmonicidad en el detune del segundo oscilador
      const n = 12, re = new Float32Array(n), im = new Float32Array(n);
      const amps = [0, 1, 0.55, 0.32, 0.22, 0.14, 0.1, 0.06, 0.05, 0.03, 0.02, 0.015];
      for (let i = 1; i < n; i++) im[i] = amps[i];
      pianoWave = ctx.createPeriodicWave(re, im);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };
  A.setVolume = v => { A.volume = v; if (master) master.gain.value = v; };

  // Renderiza eventos sin parlantes (OfflineAudioContext) y devuelve las muestras. Lo usan las pruebas de afinación.
  // opt.highpass simula un parlante chico (corta los graves por debajo de esa frecuencia).
  A.render = async function (evs, timbre, opt = {}) {
    const sr = 48000, len = Math.ceil((M.endOf(evs) + 0.5) * sr);
    const off = new OfflineAudioContext(1, len, sr);
    const saved = [ctx, master, pianoWave, live];
    ctx = off; live = [];
    master = off.createGain(); master.gain.value = 1;
    let out = master;
    if (opt.highpass) { const hp = off.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = opt.highpass; hp.Q.value = 0.7; master.connect(hp); out = hp; }
    out.connect(off.destination);
    const n = 12, re = new Float32Array(n), im = new Float32Array(n);
    [0, 1, 0.55, 0.32, 0.22, 0.14, 0.1, 0.06, 0.05, 0.03, 0.02, 0.015].forEach((a, i) => im[i] = a);
    pianoWave = off.createPeriodicWave(re, im);
    try { for (const e of evs) (VOICES[timbre] || piano)(e.midi, e.t, e.dur, e.vel ?? 0.8); }
    finally { [ctx, master, pianoWave, live] = saved; }
    const buf = await off.startRendering();
    return buf.getChannelData(0);
  };
  A.now = () => (ctx ? ctx.currentTime : 0);

  function track(node, until) { live.push({ node, until }); }
  function cleanup() { const t = A.now(); live = live.filter(x => x.until > t); }

  // ---- un piano sintético ----
  function piano(midi, when, dur, vel) {
    const f = M.freq(midi);
    const out = ctx.createGain(), filt = ctx.createBiquadFilter();
    filt.type = "lowpass"; filt.Q.value = 0.4;
    const bright = Math.min(16000, f * (5 + vel * 6));
    filt.frequency.setValueAtTime(bright, when);
    filt.frequency.exponentialRampToValueAtTime(Math.max(f * 1.5, 300), when + 1.8);
    const decay = Math.max(0.6, 3.2 - (midi - 48) * 0.05); // las agudas se apagan antes
    const peak = 0.22 * vel;
    out.gain.setValueAtTime(0, when);
    out.gain.linearRampToValueAtTime(peak, when + 0.006);
    out.gain.setTargetAtTime(peak * 0.35, when + 0.01, decay * 0.25);
    const off = when + Math.max(dur, 0.25);
    out.gain.setTargetAtTime(0, off, 0.12);
    const stop = off + 0.8;
    for (const det of [-3, 3]) {
      const o = ctx.createOscillator(); o.setPeriodicWave(pianoWave); o.frequency.value = f; o.detune.value = det;
      o.connect(filt); o.start(when); o.stop(stop); track(o, stop);
    }
    // el golpe del martillo
    const h = ctx.createOscillator(), hg = ctx.createGain();
    h.type = "triangle"; h.frequency.value = f * 4; hg.gain.setValueAtTime(0.05 * vel, when); hg.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    h.connect(hg).connect(out); h.start(when); h.stop(when + 0.06);
    filt.connect(out).connect(master);
    track(out, stop);
  }

  // ---- voz (para cantar: una «o» sostenida) ----
  // Lleva la serie armónica completa: aunque un parlante chico no reproduzca la fundamental de una nota grave,
  // el oído la reconstruye con los armónicos 2, 3, 4… y la altura se percibe bien. (Antes era casi senoidal y en
  // los parlantes de la compu o del celu las notas graves sonaban ambiguas, como en otra octava.)
  const voiceWaves = new WeakMap();
  function voiceWave() {
    let w = voiceWaves.get(ctx);
    if (!w) {
      const n = 25, re = new Float32Array(n), im = new Float32Array(n);
      for (let i = 1; i < n; i++) im[i] = 1 / Math.pow(i, 1.25);
      w = ctx.createPeriodicWave(re, im);
      voiceWaves.set(ctx, w);
    }
    return w;
  }
  function soft(midi, when, dur, vel) {
    const f = M.freq(midi);
    const out = ctx.createGain();
    const peak = 0.16 * vel, off = when + Math.max(dur, 0.25), stop = off + 0.6;
    out.gain.setValueAtTime(0, when);
    out.gain.linearRampToValueAtTime(peak, when + 0.05);
    out.gain.setValueAtTime(peak, off);
    out.gain.setTargetAtTime(0, off, 0.08);
    const o = ctx.createOscillator(); o.setPeriodicWave(voiceWave()); o.frequency.value = f;
    // formantes de una «o» y un pasabajos para que no suene áspero
    const f1 = ctx.createBiquadFilter(); f1.type = "peaking"; f1.frequency.value = 520; f1.Q.value = 1.4; f1.gain.value = 7;
    const f2 = ctx.createBiquadFilter(); f2.type = "peaking"; f2.frequency.value = 950; f2.Q.value = 2; f2.gain.value = 4;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = Math.min(3200, Math.max(1800, f * 10)); lp.Q.value = 0.5;
    // un vibrato muy leve (±3 cents), para que suene a voz sin correr la afinación
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5; lg.gain.value = 3;
    lfo.connect(lg).connect(o.detune);
    o.connect(f1).connect(f2).connect(lp).connect(out).connect(master);
    for (const x of [o, lfo]) { x.start(when); x.stop(stop); }
    track(out, stop);
  }

  // ---- guitarra: Karplus-Strong precalculado ----
  function ksBuffer(midi) {
    const key = Math.round(midi * 10);
    if (ksCache.has(key)) return ksCache.get(key);
    const sr = ctx.sampleRate, f = M.freq(midi), len = Math.floor(sr * 2.2);
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    // retardo total = L - frac (interpolación) + 0.5 (promedio de dos muestras) = sr / f
    const D = sr / f - 0.5, L = Math.ceil(D), frac = L - D;
    const ring = new Float32Array(L);
    for (let i = 0; i < L; i++) ring[i] = Math.random() * 2 - 1;
    // suavizo la excitación (púa más blanda)
    for (let k = 0; k < 2; k++) for (let i = 1; i < L; i++) ring[i] = 0.5 * (ring[i] + ring[i - 1]);
    let idx = 0, prev = 0;
    const damp = 0.996 - Math.max(0, midi - 60) * 0.0004;
    for (let i = 0; i < len; i++) {
      const a = ring[idx], b = ring[(idx + 1) % L];
      const y = a * (1 - frac) + b * frac; // afinación fraccionaria
      const v = damp * 0.5 * (y + prev); prev = y;
      d[i] = a; ring[idx] = v; idx = (idx + 1) % L;
    }
    let mx = 0; for (let i = 0; i < len; i++) mx = Math.max(mx, Math.abs(d[i]));
    if (mx) for (let i = 0; i < len; i++) d[i] /= mx;
    ksCache.set(key, buf);
    return buf;
  }
  function guitar(midi, when, dur, vel) {
    const src = ctx.createBufferSource(); src.buffer = ksBuffer(midi);
    const out = ctx.createGain(), off = when + Math.max(dur, 0.3), stop = Math.min(off + 0.5, when + 2.2);
    out.gain.setValueAtTime(0.32 * vel, when);
    out.gain.setTargetAtTime(0, off, 0.15);
    const filt = ctx.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 4500;
    src.connect(filt).connect(out).connect(master);
    src.start(when); src.stop(stop); track(src, stop);
  }

  const VOICES = { piano, suave: soft, guitarra: guitar };
  A.TIMBRES = { piano: "Piano", suave: "Voz (para cantar)", guitarra: "Guitarra" };

  // Suena una nota ya
  A.note = function (midi, dur = 0.9, vel = 0.85, timbre) {
    A.ensure();
    (VOICES[timbre || A.timbre] || piano)(midi, ctx.currentTime + 0.02, dur, vel);
  };

  // Reproduce una lista de eventos { t, midi, dur, vel }. Corta lo que estaba sonando. Devuelve una promesa.
  A.play = function (evs, opt = {}) {
    A.ensure();
    A.stop();
    const k = 1 / (opt.tempo || A.tempo || 1);
    const t0 = ctx.currentTime + 0.06;
    const fn = VOICES[opt.timbre || A.timbre] || piano;
    for (const e of evs) fn(e.midi, t0 + e.t * k, e.dur * k, e.vel ?? 0.8);
    const end = M.endOf(evs) * k + 0.1;
    return new Promise(res => { endTimer = setTimeout(() => { endTimer = null; res(); }, end * 1000); A._res = res; });
  };
  A.stop = function () {
    if (endTimer) { clearTimeout(endTimer); endTimer = null; if (A._res) A._res(); }
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const x of live) {
      try {
        if (x.node.gain) { x.node.gain.cancelScheduledValues(t); x.node.gain.setTargetAtTime(0, t, 0.02); }
        else if (x.node.stop) x.node.stop(t + 0.08);
      } catch (e) { /* ya terminó */ }
    }
    live = [];
  };
  setInterval(cleanup, 5000);

  // Efectos (acierto, error, fin de lección)
  A.sfx = function (name) {
    if (A.sfxOff) return;
    A.ensure();
    const t = ctx.currentTime + 0.01;
    const blip = (f, at, d, type = "sine", g = 0.12) => {
      const o = ctx.createOscillator(), gg = ctx.createGain();
      o.type = type; o.frequency.value = f;
      gg.gain.setValueAtTime(0, at); gg.gain.linearRampToValueAtTime(g, at + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, at + d);
      o.connect(gg).connect(master); o.start(at); o.stop(at + d + 0.05);
    };
    if (name === "ok") { blip(880, t, 0.18); blip(1318.5, t + 0.08, 0.28); }
    else if (name === "bad") { blip(196, t, 0.25, "square", 0.05); blip(185, t + 0.12, 0.3, "square", 0.05); }
    else if (name === "done") { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => blip(f, t + i * 0.1, 0.4)); }
    else if (name === "tap") blip(660, t, 0.05, "sine", 0.05);
  };

  /* ================= Micrófono ================= */
  const mic = A.mic = { on: false, stream: null, analyser: null, buf: null };
  mic.start = async function () {
    A.ensure();
    if (mic.on) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("Este navegador no deja usar el micrófono.");
    mic.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = ctx.createMediaStreamSource(mic.stream);
    mic.analyser = ctx.createAnalyser(); mic.analyser.fftSize = 2048;
    src.connect(mic.analyser);
    mic.buf = new Float32Array(mic.analyser.fftSize);
    mic.on = true;
    return true;
  };
  mic.stop = function () {
    if (mic.stream) mic.stream.getTracks().forEach(t => t.stop());
    mic.on = false; mic.stream = null; mic.analyser = null;
  };
  // lectura instantánea: { freq, midi, clarity, rms } o null
  mic.read = function () {
    if (!mic.on) return null;
    mic.analyser.getFloatTimeDomainData(mic.buf);
    const p = M.detectPitch(mic.buf, ctx.sampleRate, { minRms: 0.012, threshold: 0.15, minFreq: 70, maxFreq: 1100 });
    if (!p) return null;
    return { ...p, midi: M.midiOf(p.freq) };
  };
})();
