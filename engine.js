/* musilingo · motor
   Teoría musical, generadores de ejercicios, detección de altura, progreso y estado.
   No toca el DOM ni el audio: lo cargan index.html y los tests (tests/run-tests.mjs). */
(function (root) {
  "use strict";
  const M = root.Musi = root.Musi || {};

  /* ================= RNG con semilla ================= */
  M.rng = function (seed) {
    let s = (seed >>> 0) || 0x9E3779B9;
    const next = () => { // mulberry32
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const r = {
      next,
      int: (a, b) => a + Math.floor(next() * (b - a + 1)),
      pick: arr => arr[Math.floor(next() * arr.length)],
      bool: () => next() < 0.5,
      shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
      sample: (arr, n) => r.shuffle(arr).slice(0, n),
      weighted(items, w) { // w: función peso
        const ws = items.map(w), tot = ws.reduce((a, b) => a + b, 0);
        let x = next() * tot;
        for (let i = 0; i < items.length; i++) { x -= ws[i]; if (x <= 0) return items[i]; }
        return items[items.length - 1];
      }
    };
    return r;
  };

  /* ================= Notas ================= */
  const LAT = ["Do", "Do♯", "Re", "Mi♭", "Mi", "Fa", "Fa♯", "Sol", "La♭", "La", "Si♭", "Si"];
  const EN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
  M.NOTE_NAMES = { lat: LAT, en: EN };
  M.notation = "lat"; // lo cambia la UI según los ajustes
  M.pc = m => ((Math.round(m) % 12) + 12) % 12;
  M.octave = m => Math.floor(Math.round(m) / 12) - 1; // 60 = Do4 (Do central)
  // Con tonalidad (key = pc de la tónica mayor), se escribe con sostenidos o bemoles según la armadura.
  const SH = { lat: ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"], en: ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] };
  const FL = { lat: ["Do", "Re♭", "Re", "Mi♭", "Mi", "Fa", "Sol♭", "Sol", "La♭", "La", "Si♭", "Si"], en: ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"] };
  const FLAT_KEYS = [5, 10, 3, 8, 1]; // Fa, Si♭, Mi♭, La♭ y Re♭ mayor
  M.noteName = (m, withOct, key) => {
    const sys = M.notation === "en" ? "en" : "lat";
    const arr = key == null ? (sys === "en" ? EN : LAT) : FLAT_KEYS.includes(((key % 12) + 12) % 12) ? FL[sys] : SH[sys];
    return arr[M.pc(m)] + (withOct ? M.octave(m) : "");
  };
  // Deletreo correcto de un intervalo por letras: la 3ª de La♭ es Do♭, no Si.
  // Prueba las escrituras de la nota de abajo (natural, ♯, ♭) y se queda con la que usa menos alteraciones.
  const LETTERS = { lat: ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"], en: ["C", "D", "E", "F", "G", "A", "B"] };
  const NAT = [0, 2, 4, 5, 7, 9, 11];
  const ACC = { "-2": "𝄫", "-1": "♭", "0": "", "1": "♯", "2": "𝄪" };
  const norm = x => ((x % 12) + 18) % 12 - 6; // a [-6, 5]
  M.spellInterval = function (rootMidi, st, steps) {
    const L = LETTERS[M.notation === "en" ? "en" : "lat"], pc = M.pc(rootMidi);
    let best = null;
    for (let l = 0; l < 7; l++) {
      const a = norm(pc - NAT[l]); if (Math.abs(a) > 1) continue;
      const ul = (l + steps) % 7, ua = norm(pc + st - NAT[ul]);
      if (Math.abs(ua) > 2) continue;
      const cost = Math.abs(a) + Math.abs(ua) + (Math.abs(ua) === 2 ? 2 : 0);
      if (!best || cost < best.cost) best = { cost, lo: L[l] + ACC[a], hi: L[ul] + ACC[ua] };
    }
    return best ? [best.lo, best.hi] : [M.noteName(rootMidi), M.noteName(rootMidi + st)];
  };
  /* ================= Escritura en el pentagrama =================
     Una nota escrita es { step, alt }: step es la posición diatónica (octava * 7 + letra; Do4 = 28, Mi4 = 30)
     y alt la alteración real (-2..2). La tonalidad es el pc de la tónica mayor. */
  M.KEY_SIG = { 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 6: 6, 5: -1, 10: -2, 3: -3, 8: -4, 1: -5 }; // + sostenidos, − bemoles
  M.SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // Fa Do Sol Re La Mi Si
  M.FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3]; // Si Mi La Re Sol Do Fa
  M.keyAlts = key => {
    const n = M.KEY_SIG[M.pc(key)], alts = [0, 0, 0, 0, 0, 0, 0];
    (n > 0 ? M.SHARP_ORDER : M.FLAT_ORDER).slice(0, Math.abs(n)).forEach(l => { alts[l] = n > 0 ? 1 : -1; });
    return alts;
  };
  M.stepMidi = (step, alt = 0) => 12 * (Math.floor(step / 7) + 1) + NAT[((step % 7) + 7) % 7] + alt;
  // Cómo se escribe una nota en una tonalidad: las de la escala con sus letras; las demás, como natural si se puede,
  // y si no alterando la nota de la escala hacia arriba (tonalidades con ♯ y Do) o hacia abajo (con ♭).
  // flip pide la otra escritura (Do♯ ↔ Re♭).
  M.spell = function (midi, key = 0, flip) {
    const alts = M.keyAlts(key), p = M.pc(midi), dir = M.KEY_SIG[M.pc(key)] >= 0 ? 1 : -1;
    let l = alts.findIndex((a, i) => (NAT[i] + a + 12) % 12 === p);
    if (l < 0) l = NAT.indexOf(p); // una natural que la armadura altera: Fa en Sol mayor se escribe Fa♮, no Mi♯
    if (l < 0) for (const d of [dir, -dir]) { l = [0, 1, 2, 3, 4, 5, 6].findIndex(i => (NAT[i] + alts[i] + d + 24) % 12 === p && Math.abs(norm(p - NAT[i])) <= 1); if (l >= 0) break; }
    if (l < 0) l = [0, 1, 2, 3, 4, 5, 6].findIndex(i => Math.abs(norm(p - NAT[i])) <= 1);
    if (flip && norm(p - NAT[l]) !== 0) { const o = [0, 1, 2, 3, 4, 5, 6].find(i => i !== l && Math.abs(norm(p - NAT[i])) === 1); if (o != null) l = o; }
    const alt = norm(p - NAT[l]);
    return { step: (Math.floor((Math.round(midi) - alt) / 12) - 1) * 7 + l, alt };
  };
  M.stepName = (step, alt = 0, withOct) => LETTERS[M.notation === "en" ? "en" : "lat"][((step % 7) + 7) % 7] + ACC[alt] + (withOct ? Math.floor(step / 7) : "");
  M.spellName = (midi, key, withOct) => { const s = M.spell(midi, key); return M.stepName(s.step, s.alt, withOct); };
  M.KEY_LIST = [0, 7, 2, 9, 4, 11, 6, 5, 10, 3, 8, 1]; // Do, Sol, Re… y Fa, Si♭, Mi♭…
  M.keyLabel = key => { const s = M.spell(key, key); return M.stepName(s.step, s.alt) + " mayor"; };
  M.CLEFS = { g: { name: "clave de sol", bottom: 30 }, f: { name: "clave de fa", bottom: 18 } }; // step de la 1ª línea: Mi4 y Sol2
  M.TIMES = { "4/4": 4, "3/4": 3, "2/4": 2, "6/8": 3 }; // negras por compás
  M.DURS = [
    { d: 4, name: "Redonda" }, { d: 2, name: "Blanca" }, { d: 1, name: "Negra" }, { d: 0.5, name: "Corchea" }, { d: 0.25, name: "Semicorchea" }
  ];
  M.durName = d => { for (const x of M.DURS) { if (Math.abs(d - x.d) < 1e-6) return x.name.toLowerCase(); if (Math.abs(d - x.d * 1.5) < 1e-6) return x.name.toLowerCase() + " con puntillo"; } return d + " tiempos"; };
  // Dónde está una nota en el pentagrama, en palabras
  M.staffPlace = function (clef, step) {
    const o = step - M.CLEFS[clef].bottom;
    if (o >= 0 && o <= 8) return o % 2 === 0 ? `en la ${o / 2 + 1}ª línea (contando desde abajo)` : `en el ${(o + 1) / 2}º espacio (contando desde abajo)`;
    if (o === -1) return "justo debajo del pentagrama";
    if (o === 9) return "justo arriba del pentagrama";
    if (o < 0) { const k = Math.ceil(-o / 2); return o % 2 === 0 ? `en la ${k}ª línea adicional de abajo` : `debajo de la ${k - 1}ª línea adicional`; }
    const k = Math.ceil((o - 8) / 2);
    return o % 2 === 0 ? `en la ${k}ª línea adicional de arriba` : `arriba de la ${k - 1}ª línea adicional`;
  };
  // Eventos de audio de una partitura { notes: [{ m (midi o null = silencio), d (en negras) }] }. Cada evento lleva i (la nota).
  M.scoreEvents = function (score, bpm) {
    const spb = 60 / (bpm || score.bpm || 80), out = [];
    let t = 0;
    score.notes.forEach((n, i) => { if (n.m != null) out.push({ t, midi: n.m, dur: Math.max(0.12, n.d * spb * 0.94), vel: 0.8, i }); t += n.d * spb; });
    return out;
  };
  // Ejemplos de pentagrama en la teoría: "clave;tonalidad;compás;notas[;n]" con notas "midi:duración" o "r:duración".
  M.parseStaff = function (spec) {
    const [clef, key, time, notes, flags] = spec.split(";");
    return {
      clef: clef === "f" ? "f" : "g", key: +key || 0, time: time || null, names: (flags || "").includes("n"),
      notes: notes.split(",").map(x => { const [m, d] = x.split(":"); return { m: m === "r" ? null : +m, d: d ? +d : 1 }; })
    };
  };

  M.freq = m => 440 * Math.pow(2, (m - 69) / 12);
  M.midiOf = f => 69 + 12 * Math.log2(f / 440);

  /* ================= Intervalos ================= */
  // ref: canciones conocidas para acordarse del sonido (solo el título, como ayuda memoria)
  M.INTERVALS = [
    { id: "P1", st: 0, name: "Unísono", short: "1J" },
    { id: "m2", st: 1, name: "2ª menor", short: "2m", asc: "Tiburón (el tema de la película)", desc: "Para Elisa (las dos primeras notas)" },
    { id: "M2", st: 2, name: "2ª mayor", short: "2M", asc: "«Que los cumplas feliz» (de «los» a «cum»)", desc: "Yesterday, de los Beatles («Yes-ter»)" },
    { id: "m3", st: 3, name: "3ª menor", short: "3m", asc: "Smoke on the Water (el riff)", desc: "Hey Jude («Hey Jude»)" },
    { id: "M3", st: 4, name: "3ª mayor", short: "3M", asc: "Oh When the Saints («Oh when»)", desc: "La 5ª de Beethoven («ta-ta-ta-tán»)" },
    { id: "P4", st: 5, name: "4ª justa", short: "4J", asc: "La marcha nupcial («Aquí viene la novia»)", desc: "Eine kleine Nachtmusik de Mozart" },
    { id: "TT", st: 6, name: "Tritono", short: "TT", asc: "Los Simpson («The Simp-»)", desc: "Black Sabbath (el riff)" },
    { id: "P5", st: 7, name: "5ª justa", short: "5J", asc: "Star Wars (el tema principal) · Estrellita, ¿dónde estás?", desc: "Los Picapiedras («Flint-stones»)" },
    { id: "m6", st: 8, name: "6ª menor", short: "6m", asc: "The Entertainer (el salto del arranque)" },
    { id: "M6", st: 9, name: "6ª mayor", short: "6M", asc: "My Bonnie («My Bon-»)", desc: "Nobody Knows the Trouble I've Seen" },
    { id: "m7", st: 10, name: "7ª menor", short: "7m", asc: "Star Trek (la serie original)", desc: "Un americano en París (Gershwin)" },
    { id: "M7", st: 11, name: "7ª mayor", short: "7M", asc: "Take On Me («take on me», el salto)", desc: "I Love You (Cole Porter)" },
    { id: "P8", st: 12, name: "Octava", short: "8J", asc: "Somewhere Over the Rainbow («Some-where»)", desc: "Willow Weep for Me" }
  ];
  M.INT = Object.fromEntries(M.INTERVALS.map(i => [i.id, i]));
  // cuántas letras abarca cada intervalo (el tritono se escribe como 4ª aumentada)
  const STEPS = { P1: 0, m2: 1, M2: 1, m3: 2, M3: 2, P4: 3, TT: 3, P5: 4, m6: 5, M6: 5, m7: 6, M7: 6, P8: 7 };
  for (const i of M.INTERVALS) i.steps = STEPS[i.id];
  M.intWithArt = I => (I.id === "TT" ? "un tritono" : "una " + I.name.toLowerCase()); // «una 3ª mayor», «un tritono»
  M.DIRS = { asc: "ascendente", desc: "descendente", harm: "armónico" };

  /* ================= Acordes ================= */
  M.CHORDS = {
    maj: { name: "Mayor", st: [0, 4, 7], sym: "", how: "3ª mayor + 3ª menor: suena estable, «alegre»." },
    min: { name: "Menor", st: [0, 3, 7], sym: "m", how: "3ª menor + 3ª mayor: estable pero más oscuro, «triste»." },
    dim: { name: "Disminuido", st: [0, 3, 6], sym: "°", how: "Dos 3ª menores: tenso, como si quisiera resolver." },
    aug: { name: "Aumentado", st: [0, 4, 8], sym: "+", how: "Dos 3ª mayores: flotante, misterioso, de película." },
    sus2: { name: "Sus2", st: [0, 2, 7], sym: "sus2", how: "La 3ª se cambia por la 2ª: abierto, ni mayor ni menor." },
    sus4: { name: "Sus4", st: [0, 5, 7], sym: "sus4", how: "La 3ª se cambia por la 4ª: queda «colgado», pide bajar a la 3ª." },
    dom7: { name: "Séptima de dominante", st: [0, 4, 7, 10], sym: "7", how: "Mayor + 7ª menor: el acorde del blues, pide resolver." },
    maj7: { name: "Mayor con 7ª mayor", st: [0, 4, 7, 11], sym: "maj7", how: "Mayor + 7ª mayor: suave, jazzero, soñador." },
    m7: { name: "Menor séptima", st: [0, 3, 7, 10], sym: "m7", how: "Menor + 7ª menor: menor pero relajado, muy del soul." },
    m7b5: { name: "Semidisminuido", st: [0, 3, 6, 10], sym: "ø", how: "Disminuido + 7ª menor: el ii de las tonalidades menores." },
    dim7: { name: "Disminuido 7", st: [0, 3, 6, 9], sym: "°7", how: "Tres 3ª menores apiladas: máxima tensión, simétrico." }
  };

  /* ================= Escalas ================= */
  M.SCALES = {
    major: { name: "Mayor (jónica)", st: [0, 2, 4, 5, 7, 9, 11], how: "T T S T T T S. La de «Do re mi fa sol la si»." },
    minor: { name: "Menor natural (eólica)", st: [0, 2, 3, 5, 7, 8, 10], how: "T S T T S T T. La 3ª, la 6ª y la 7ª bajan medio tono." },
    harm: { name: "Menor armónica", st: [0, 2, 3, 5, 7, 8, 11], how: "Menor con la 7ª mayor: ese salto de 2ª aumentada suena «árabe»." },
    mel: { name: "Menor melódica", st: [0, 2, 3, 5, 7, 9, 11], how: "Menor con 6ª y 7ª mayores: como una mayor con la 3ª menor." },
    dorian: { name: "Dórica", st: [0, 2, 3, 5, 7, 9, 10], how: "Menor con la 6ª mayor: menor pero luminosa (Oye como va)." },
    phrygian: { name: "Frigia", st: [0, 1, 3, 5, 7, 8, 10], how: "Menor con la 2ª menor: flamenca, española." },
    lydian: { name: "Lidia", st: [0, 2, 4, 6, 7, 9, 11], how: "Mayor con la 4ª aumentada: mágica, de película." },
    mixolydian: { name: "Mixolidia", st: [0, 2, 4, 5, 7, 9, 10], how: "Mayor con la 7ª menor: rockera, bluesera." },
    locrian: { name: "Locria", st: [0, 1, 3, 5, 6, 8, 10], how: "La más inestable: 2ª menor y 5ª disminuida." },
    penta: { name: "Pentatónica mayor", st: [0, 2, 4, 7, 9], how: "Cinco notas, sin semitonos: folklórica, imposible que suene mal." },
    pentaMin: { name: "Pentatónica menor", st: [0, 3, 5, 7, 10], how: "La base de los solos de rock y blues." },
    blues: { name: "Blues", st: [0, 3, 5, 6, 7, 10], how: "Pentatónica menor + la «blue note» (5ª disminuida)." }
  };

  /* ================= Grados (do móvil) ================= */
  const MAJOR = M.SCALES.major.st;
  M.SOLFEO = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si", "Do'"];
  M.degreeSt = d => (d >= 7 ? 12 + MAJOR[d - 7] : MAJOR[d]); // 0..7 (7 = Do de arriba)
  M.degreeLabel = d => `${M.SOLFEO[d]} · ${d === 7 ? "8" : d + 1}`;
  M.DEGREE_FEEL = ["la casa: reposo total", "inquieta, quiere ir a Do o a Mi", "estable y luminosa", "tensa, tira hacia Mi",
    "estable, «abierta», como una pregunta", "melancólica, tira hacia Sol", "la sensible: pide subir a Do", "la casa, una octava arriba"];

  /* ================= Funciones armónicas (acordes por grado) ================= */
  M.ROMAN = {
    I: { root: 0, q: "maj" }, ii: { root: 2, q: "min" }, iii: { root: 4, q: "min" }, IV: { root: 5, q: "maj" },
    V: { root: 7, q: "maj" }, vi: { root: 9, q: "min" }, "vii°": { root: 11, q: "dim" },
    // préstamos para la menor (relativas a la tónica menor)
    i: { root: 0, q: "min" }, iv: { root: 5, q: "min" }, bVI: { root: 8, q: "maj" }, bVII: { root: 10, q: "maj" }, bIII: { root: 3, q: "maj" }
  };
  M.ROMAN_FEEL = { I: "tónica: reposo", ii: "subdominante menor, prepara el V", iii: "suave, ambigua", IV: "subdominante: se aleja de casa",
    V: "dominante: tensión, quiere volver al I", vi: "la relativa menor: tónica triste", "vii°": "dominante tensa, rara en pop" };
  M.PROGRESSIONS = {
    pop: { name: "I – V – vi – IV", rn: ["I", "V", "vi", "IV"], how: "La del pop: Let It Be, No Woman No Cry y cientos más." },
    doowop: { name: "I – vi – IV – V", rn: ["I", "vi", "IV", "V"], how: "La de los 50 (Stand by Me)." },
    rock: { name: "I – IV – V – I", rn: ["I", "IV", "V", "I"], how: "Cadencia completa: rock and roll, folklore, himnos." },
    sad: { name: "vi – IV – I – V", rn: ["vi", "IV", "I", "V"], how: "La pop empezando por la menor: más melancólica." },
    jazz: { name: "ii – V – I – I", rn: ["ii", "V", "I", "I"], how: "El ii-V-I del jazz." },
    plagal: { name: "I – IV – I – IV", rn: ["I", "IV", "I", "IV"], how: "Va y viene entre I y IV: gospel, reggae." },
    canon: { name: "I – V – vi – iii", rn: ["I", "V", "vi", "iii"], how: "El arranque del Canon de Pachelbel." },
    andaluza: { name: "i – ♭VII – ♭VI – V", rn: ["i", "bVII", "bVI", "V"], how: "Cadencia andaluza: flamenco, Hit the Road Jack." }
  };
  M.romanLabel = rn => rn.replace(/^b/, "♭");

  /* ================= Voicings ================= */
  // Acorde cerrado con las voces dentro de [lo, hi], eligiendo la inversión más cercana al acorde anterior.
  M.voice = function (rootPc, st, prev, lo = 53, hi = 72) {
    const pcs = st.map(x => (rootPc + x) % 12);
    let best = null, bestCost = Infinity;
    for (let base = lo; base <= hi - 5; base++) {
      // armo el acorde con todas las notas de pcs, cada una en el primer lugar >= base
      if (!pcs.includes(base % 12)) continue;
      const notes = pcs.map(pc => { let n = base; while (n % 12 !== pc) n++; return n; }).sort((a, b) => a - b);
      if (notes[notes.length - 1] > hi) continue;
      const center = (lo + hi) / 2;
      const cost = prev ? notes.reduce((s, n, i) => s + Math.abs(n - (prev[i] ?? prev[prev.length - 1])), 0)
        : Math.abs(notes.reduce((a, b) => a + b, 0) / notes.length - center);
      if (cost < bestCost) { bestCost = cost; best = notes; }
    }
    return best;
  };
  M.bassOf = rootPc => { let b = 36 + rootPc; if (b < 40) b += 12; return b; };

  /* ================= Eventos de audio =================
     Un evento es { t, midi, dur, vel }: t y dur en segundos (a tempo 1). */
  const ev = (t, midi, dur, vel = 0.8) => ({ t, midi, dur, vel });
  M.ev = ev;
  M.seq = (midis, step = 0.55, dur = 0.6, t0 = 0) => midis.map((m, i) => ev(t0 + i * step, m, dur));
  M.block = (midis, t = 0, dur = 1.4, vel = 0.65) => midis.map(m => ev(t, m, dur, vel));
  M.endOf = evs => evs.reduce((e, x) => Math.max(e, x.t + x.dur), 0);
  M.shift = (evs, dt) => evs.map(x => ({ ...x, t: x.t + dt }));

  M.chordEvents = (tonic, rn, t, prev, dur = 0.9) => {
    const c = M.ROMAN[rn], st = M.CHORDS[c.q].st, rootPc = (tonic + c.root) % 12;
    const v = M.voice(rootPc, st, prev);
    return { evs: [...M.block(v, t, dur), ev(t, M.bassOf(rootPc), dur, 0.7)], voicing: v };
  };
  M.progressionEvents = (tonic, rns, step = 1.0, t0 = 0) => {
    let prev = null, evs = [];
    rns.forEach((rn, i) => { const c = M.chordEvents(tonic, rn, t0 + i * step, prev, step * 0.95); prev = c.voicing; evs = evs.concat(c.evs); });
    return evs;
  };
  // cadencia I-IV-V-I que fija la tonalidad
  M.cadence = (tonic, step = 0.62) => M.progressionEvents(tonic, ["I", "IV", "V", "I"], step);
  // tónica (pc) y la octava donde va el Do móvil, según el registro
  M.keyRoot = (r, lo, hi) => r.int(Math.max(lo, 55), Math.min(hi - 12, 67));

  /* ================= Generadores de ejercicios =================
     Cada generador recibe (r, p, ctx) y devuelve una pregunta:
       { kind: "choice" | "melody" | "sing", cat, item, prompt, play, context?, options?, answer, explain, optPlay? }
     ctx = { lo, hi, voiceLo, voiceHi, stats } (registro de reproducción, registro de voz, estadísticas por ítem). */
  M.gens = {};

  // elige un ítem: si hay estadísticas, los que más fallás salen más
  function pickItem(r, keys, ctx, keyOf = k => k) {
    const st = ctx && ctx.stats;
    if (!st) return r.pick(keys);
    return r.weighted(keys, k => { const s = st[keyOf(k)]; const acc = s ? s.ewma : 0.55; return 0.25 + (1 - acc); });
  }
  M.pickItem = pickItem;

  M.gens.hilo = function (r, p, ctx) {
    const d = r.int(p.min || 1, p.max || 4) * (r.bool() ? 1 : -1);
    const a = r.int(ctx.lo + 4, ctx.hi - 4), b = a + d;
    const ans = d > 0 ? "up" : "down";
    return {
      kind: "choice", cat: "hilo", item: "hilo", prompt: "¿La segunda nota es más aguda o más grave que la primera?",
      play: M.seq([a, b], 0.8, 0.75), answer: ans,
      options: [{ id: "up", label: "Más aguda ↑" }, { id: "down", label: "Más grave ↓" }],
      explain: `Subió o bajó ${Math.abs(d)} semitono${Math.abs(d) > 1 ? "s" : ""}: de ${M.noteName(a, 1)} a ${M.noteName(b, 1)}.`
    };
  };

  M.gens.same = function (r, p, ctx) {
    const a = r.int(ctx.lo + 4, ctx.hi - 4), same = r.bool();
    const cents = (p.cents || [100])[Math.floor(r.next() * (p.cents || [100]).length)];
    const b = same ? a : a + (r.bool() ? 1 : -1) * cents / 100;
    return {
      kind: "choice", cat: "same", item: "same:" + cents, prompt: "¿Las dos notas son iguales o distintas?",
      play: M.seq([a, b], 0.9, 0.8), answer: same ? "eq" : "ne",
      options: [{ id: "eq", label: "Iguales =" }, { id: "ne", label: "Distintas ≠" }],
      explain: same ? "Eran la misma nota." : `La segunda estaba ${cents} cents ${b > a ? "más arriba" : "más abajo"} (${cents === 100 ? "un semitono" : cents === 50 ? "un cuarto de tono" : cents + " cents"}).`
    };
  };

  function intervalEvents(root, st, dir) {
    if (dir === "harm") return M.block([root, root + st], 0, 1.6, 0.7);
    if (dir === "desc") return M.seq([root + st, root], 0.75, 0.9);
    return M.seq([root, root + st], 0.75, 0.9);
  }
  M.intervalEvents = intervalEvents;
  M.gens.interval = function (r, p, ctx) {
    const set = p.set, dirs = p.dir || ["asc"];
    const keys = []; for (const id of set) for (const d of dirs) keys.push([id, d]);
    const [id, dir] = p.force || pickItem(r, keys, ctx, k => `int:${k[0]}:${k[1]}`);
    const I = M.INT[id];
    const root = r.int(ctx.lo, ctx.hi - 12);
    const ref = dir === "desc" ? I.desc : I.asc;
    const optPlay = Object.fromEntries(set.map(o => [o, intervalEvents(root, M.INT[o].st, dir)]));
    return {
      kind: "choice", cat: "int", item: `int:${id}:${dir}`,
      prompt: dir === "harm" ? "¿Qué intervalo suena (las dos notas a la vez)?" : `¿Qué intervalo ${dir === "desc" ? "descendente" : "ascendente"} escuchás?`,
      play: optPlay[id], answer: id, optPlay,
      options: set.map(o => ({ id: o, label: M.INT[o].name, sub: `${M.INT[o].st} semitono${M.INT[o].st > 1 ? "s" : ""}` })),
      explain: `Era ${M.intWithArt(I)} (${I.st} semitono${I.st > 1 ? "s" : ""}): ${(dir === "desc" ? M.spellInterval(root, I.st, I.steps).reverse() : M.spellInterval(root, I.st, I.steps)).join(" → ")}.` + (ref && dir !== "harm" ? ` Para acordarte: ${ref}.` : "")
    };
  };

  M.gens.degree = function (r, p, ctx) {
    const set = p.set;
    const d = p.force ?? pickItem(r, set, ctx, k => `deg:${k}`);
    const tonic = M.keyRoot(r, ctx.lo, ctx.hi);
    const cad = M.cadence(tonic % 12), t0 = M.endOf(cad) + 0.5;
    const note = tonic + M.degreeSt(d);
    const optPlay = Object.fromEntries(set.map(o => [o, [ev(0, tonic + M.degreeSt(o), 1.1)]]));
    return {
      kind: "choice", cat: "deg", item: `deg:${d}`,
      prompt: "Primero suena la tonalidad (I-IV-V-I). ¿Qué grado es la nota final?",
      play: [...cad, ev(t0, note, 1.2)], replay: [ev(0, note, 1.2)], context: cad, answer: d, optPlay,
      options: set.map(o => ({ id: o, label: M.degreeLabel(o) })),
      explain: `Era ${M.SOLFEO[d]} (grado ${d === 7 ? 8 : d + 1}) en ${M.noteName(tonic, 0, tonic)} mayor: ${M.noteName(note, 0, tonic)}, ${M.DEGREE_FEEL[d]}.`
    };
  };

  function chordEventsQ(root, q, arp) {
    const st = M.CHORDS[q].st, notes = st.map(x => root + x);
    if (arp) return [...M.seq(notes, 0.42, 0.5), ...M.block(notes, notes.length * 0.42 + 0.15, 1.3)];
    return M.block(notes, 0, 1.6);
  }
  M.chordEventsQ = chordEventsQ;
  M.gens.chord = function (r, p, ctx) {
    const q = p.force || pickItem(r, p.set, ctx, k => `ch:${k}`);
    const root = r.int(ctx.lo, ctx.hi - 12);
    const arp = !!p.arp;
    const optPlay = Object.fromEntries(p.set.map(o => [o, chordEventsQ(root, o, arp)]));
    const C = M.CHORDS[q];
    return {
      kind: "choice", cat: "ch", item: `ch:${q}`, prompt: arp ? "Escuchá el acorde arpegiado y después junto. ¿Qué tipo es?" : "¿Qué tipo de acorde suena?",
      play: optPlay[q], answer: q, optPlay,
      options: p.set.map(o => ({ id: o, label: M.CHORDS[o].name })),
      explain: `Era ${M.noteName(root)}${C.sym} (${C.name.toLowerCase()}). ${C.how}`
    };
  };

  function scaleEvents(root, st, both) {
    const up = [...st.map(x => root + x), root + 12];
    const notes = both ? [...up, ...up.slice(0, -1).reverse()] : up;
    return M.seq(notes, 0.3, 0.36);
  }
  M.scaleEvents = scaleEvents;
  M.gens.scale = function (r, p, ctx) {
    const s = p.force || pickItem(r, p.set, ctx, k => `sc:${k}`);
    const root = r.int(ctx.lo, ctx.hi - 12);
    const optPlay = Object.fromEntries(p.set.map(o => [o, scaleEvents(root, M.SCALES[o].st, p.both)]));
    return {
      kind: "choice", cat: "sc", item: `sc:${s}`, prompt: "¿Qué escala suena?",
      play: optPlay[s], answer: s, optPlay,
      options: p.set.map(o => ({ id: o, label: M.SCALES[o].name })),
      explain: `Era la escala ${M.SCALES[s].name.toLowerCase()} de ${M.noteName(root)}. ${M.SCALES[s].how}`
    };
  };

  M.gens.chordDeg = function (r, p, ctx) {
    const rn = p.force || pickItem(r, p.set, ctx, k => `cd:${k}`);
    const tonic = M.keyRoot(r, ctx.lo, ctx.hi) % 12;
    const cad = M.cadence(tonic), t0 = M.endOf(cad) + 0.6;
    const optPlay = Object.fromEntries(p.set.map(o => [o, M.chordEvents(tonic, o, 0, null, 1.4).evs]));
    return {
      kind: "choice", cat: "cd", item: `cd:${rn}`, prompt: "Después de la cadencia suena un acorde. ¿Qué grado es?",
      play: [...cad, ...M.shift(optPlay[rn], t0)], replay: optPlay[rn], context: cad, answer: rn, optPlay,
      options: p.set.map(o => ({ id: o, label: M.romanLabel(o) })),
      explain: `Era el ${M.romanLabel(rn)} de ${M.noteName(tonic, 0, tonic)} mayor: ${M.noteName(tonic + M.ROMAN[rn].root, 0, tonic)}${M.CHORDS[M.ROMAN[rn].q].sym}. ${M.ROMAN_FEEL[rn] ? "Función: " + M.ROMAN_FEEL[rn] + "." : ""}`
    };
  };

  M.gens.progression = function (r, p, ctx) {
    const id = p.force || pickItem(r, p.set, ctx, k => `pr:${k}`);
    const tonic = M.keyRoot(r, ctx.lo, ctx.hi) % 12;
    const optPlay = Object.fromEntries(p.set.map(o => [o, M.progressionEvents(tonic, M.PROGRESSIONS[o].rn, 1.0)]));
    const P = M.PROGRESSIONS[id];
    const minor = P.rn[0] === "i", key = minor ? tonic + 3 : tonic; // en menor, la armadura de la relativa mayor
    return {
      kind: "choice", cat: "pr", item: `pr:${id}`, prompt: "¿Qué progresión de acordes suena?",
      play: optPlay[id], answer: id, optPlay,
      options: p.set.map(o => ({ id: o, label: M.PROGRESSIONS[o].name.replace(/b(VI|VII|III)/g, "♭$1") })),
      explain: `Era ${P.name.replace(/b(VI|VII|III)/g, "♭$1")} en ${M.noteName(tonic, 0, key)} ${minor ? "menor" : "mayor"}: ` +
        P.rn.map(x => M.noteName(tonic + M.ROMAN[x].root, 0, key) + M.CHORDS[M.ROMAN[x].q].sym).join(" – ") + `. ${P.how}`
    };
  };

  // Dictado melódico: arranca en un grado conocido y se mueve por la escala mayor.
  // grados de una melodía: arranca en Do, Mi o Sol y se mueve como mucho maxLeap grados por vez
  function melDegrees(r, degs, len, maxLeap) {
    let mel;
    for (let tries = 0; tries < 50; tries++) {
      mel = [r.pick(degs.filter(d => d === 0 || d === 2 || d === 4).length ? degs.filter(d => d === 0 || d === 2 || d === 4) : degs)];
      for (let i = 1; i < len; i++) {
        const cand = degs.filter(d => d !== mel[i - 1] && Math.abs(d - mel[i - 1]) <= maxLeap);
        mel.push(r.pick(cand.length ? cand : degs));
      }
      if (new Set(mel).size >= Math.min(len, 2)) break;
    }
    return mel;
  }
  M.gens.melody = function (r, p, ctx) {
    const degs = p.degs || [0, 1, 2, 3, 4], len = p.len || 3, maxLeap = p.maxLeap || 1;
    const tonic = M.keyRoot(r, ctx.lo, ctx.hi);
    const mel = melDegrees(r, degs, len, maxLeap);
    const cad = M.cadence(tonic % 12), t0 = M.endOf(cad) + 0.6;
    const notes = M.seq(mel.map(d => tonic + M.degreeSt(d)), 0.7, 0.75);
    return {
      kind: "melody", cat: "mel", item: `mel:${len}`, prompt: `Escuchá la melodía de ${len} notas y escribila con el do móvil. La primera ya está.`,
      play: [...cad, ...M.shift(notes, t0)], replay: notes, context: cad, answer: mel, degs, tonic,
      explain: `Era ${mel.map(d => M.SOLFEO[d]).join(" – ")} (en ${M.noteName(tonic, 0, tonic)} mayor: ${mel.map(d => M.noteName(tonic + M.degreeSt(d), 0, tonic)).join(" – ")}).`
    };
  };

  // Canto: la UI escucha el micrófono y compara con target (midi).
  M.gens.singNote = function (r, p, ctx) {
    const target = r.int(ctx.voiceLo + 2, ctx.voiceHi - 2);
    return {
      kind: "sing", cat: "sing", item: "sing:note", prompt: "Escuchá la nota y cantala (con «a» o «u», sostenida).",
      play: [ev(0, target, 1.5)], target, answer: target, label: M.noteName(target, 1),
      explain: `La nota era ${M.noteName(target, 1)}.`
    };
  };
  M.gens.singInterval = function (r, p, ctx) {
    const id = p.force || pickItem(r, p.set, ctx, k => `sing:int:${k}`);
    const I = M.INT[id], down = p.dir === "desc";
    const root = down ? r.int(ctx.voiceLo + I.st, ctx.voiceHi - 1) : r.int(ctx.voiceLo + 1, ctx.voiceHi - I.st);
    const target = down ? root - I.st : root + I.st;
    return {
      kind: "sing", cat: "sing", item: `sing:int:${id}`,
      prompt: `Escuchá la nota y cantá una <b>${I.name}</b> ${down ? "más abajo" : "más arriba"}.`,
      play: [ev(0, root, 1.4)], target, answer: target, label: M.noteName(target, 1),
      explain: `De ${M.noteName(root, 1)}, ${M.intWithArt(I)} ${down ? "abajo" : "arriba"} es ${M.noteName(target, 1)}.` + (I.asc && !down ? ` Pensá en ${I.asc}.` : "")
    };
  };
  M.gens.singDegree = function (r, p, ctx) {
    const d = p.force ?? pickItem(r, p.set, ctx, k => `sing:deg:${k}`);
    const tonic = r.int(ctx.voiceLo, ctx.voiceHi - M.degreeSt(Math.max(...p.set)));
    const cad = M.cadence(tonic % 12);
    const t0 = M.endOf(cad) + 0.3;
    return {
      kind: "sing", cat: "sing", item: `sing:deg:${d}`,
      prompt: `Escuchá la tonalidad y la tónica (Do). Después cantá <b>${M.SOLFEO[d]}</b>.`,
      play: [...cad, ev(t0, tonic, 1.2)], target: tonic + M.degreeSt(d), answer: tonic + M.degreeSt(d), label: M.noteName(tonic + M.degreeSt(d), 1, tonic),
      explain: `${M.SOLFEO[d]} en ${M.noteName(tonic, 0, tonic)} mayor es ${M.noteName(tonic + M.degreeSt(d), 1, tonic)}.`
    };
  };

  /* ---------- Pentagrama: leer y escribir ---------- */
  // tónica para escribir en clave de sol: entre La♭3 y Sol4, así la melodía queda en el pentagrama
  const writeTonic = key => 60 + M.pc(key) - (M.pc(key) > 7 ? 12 : 0);
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const melScore = (mel, tonic, key, bpm = 84) => ({ clef: "g", key, bpm, notes: mel.map(d => ({ m: tonic + M.degreeSt(d), d: 1 })) });
  const melNames = (mel, tonic, key) => mel.map(d => M.spellName(tonic + M.degreeSt(d), key)).join(" – ");
  M.writeTonic = writeTonic;

  // Leer una nota: se ve en el pentagrama y hay que nombrarla. Suena al contestar.
  M.gens.readNote = function (r, p, ctx) {
    const clef = p.clef === "f" ? "f" : "g", key = r.pick(p.keys || [0]), bottom = M.CLEFS[clef].bottom;
    const steps = p.steps || range(bottom, bottom + 8);
    const step = p.force ?? pickItem(r, steps, ctx, s => `pen:lee:${clef}:${s}`);
    const alts = M.keyAlts(key), l = ((step % 7) + 7) % 7, midi = M.stepMidi(step, alts[l]);
    const name = i => M.stepName(i, alts[i]);
    const near = i => { let s = step - l + i; if (s - step > 3) s -= 7; if (step - s > 3) s += 7; return s; };
    const optPlay = Object.fromEntries(range(0, 6).map(i => [name(i), [ev(0, M.stepMidi(near(i), alts[i]), 1.3)]]));
    return {
      kind: "choice", cat: "pen", item: `pen:lee:${clef}:${step}`, noAuto: true, playAfter: true,
      prompt: `¿Qué nota es?${clef === "f" ? " (clave de fa)" : ""}${alts.some(a => a) ? " Ojo con la armadura." : ""}`,
      score: { clef, key, notes: [{ m: midi, d: 4 }] }, zoom: 2.4,
      play: optPlay[name(l)], answer: name(l), optPlay,
      options: range(0, 6).map(i => ({ id: name(i), label: name(i) })),
      explain: `Es ${M.stepName(step, alts[l], true)}: está ${M.staffPlace(clef, step)}.` +
        (alts[l] ? ` La armadura tiene ${alts[l] > 0 ? "♯" : "♭"} en ${M.stepName(l)}: por eso es ${name(l)}.` : "")
    };
  };

  // Leer un intervalo: dos notas escritas (en Do, clave de sol). El número sale de contar letras; la calidad, de escucharlo.
  M.gens.readInterval = function (r, p, ctx) {
    const set = p.set, id = p.force || pickItem(r, set, ctx, k => `pen:int:${k}`);
    const I = M.INT[id];
    let root, top, flip, rootStep;
    for (let g = 0; g < 200; g++) {
      rootStep = r.int(28, 40 - I.steps); // de Do4 hacia arriba, sin pasarse del La5
      root = M.stepMidi(rootStep, 0); top = root + I.st;
      const want = rootStep + I.steps, a = top - M.stepMidi(want, 0);
      if (Math.abs(a) > 1) continue; // nada de dobles alteraciones ni Mi♯
      const s0 = M.spell(top, 0), s1 = M.spell(top, 0, true);
      if (s0.step === want) { flip = false; break; }
      if (s1.step === want) { flip = true; break; }
    }
    const optPlay = Object.fromEntries(set.map(o => [o, intervalEvents(root, M.INT[o].st, "asc")]));
    const [lo, hi] = [M.spell(root, 0), M.spell(top, 0, flip)].map(s => M.stepName(s.step, s.alt));
    const shape = I.steps % 2 === 0 ? "las dos en líneas o las dos en espacios" : "una en línea y la otra en espacio";
    return {
      kind: "choice", cat: "pen", item: `pen:int:${id}`,
      prompt: "¿Qué intervalo está escrito? Escuchalo y contá las notas.",
      score: { clef: "g", key: 0, notes: [{ m: root, d: 2 }, { m: top, d: 2, e: flip }] }, zoom: 2,
      play: optPlay[id], answer: id, optPlay,
      options: set.map(o => ({ id: o, label: M.INT[o].name })),
      explain: `Es ${M.intWithArt(I)}: de ${lo} a ${hi} hay ${I.steps + 1} notas contando las dos (${shape}) y ${I.st} semitono${I.st > 1 ? "s" : ""}.`
    };
  };

  M.RHYTHMS = {
    basic: [[1, 1, 1, 1], [2, 1, 1], [1, 1, 2], [1, 2, 1], [2, 2], [4], [3, 1], [1, 3]],
    eighths: [[0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [1, 1, 0.5, 0.5, 1], [1, 1, 1, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5, 2],
      [2, 0.5, 0.5, 1], [1.5, 0.5, 1, 1], [1, 1, 1.5, 0.5], [1.5, 0.5, 2], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], [1, 2, 0.5, 0.5]]
  };
  // ¿Cuál sonó? Varias melodías (o ritmos) escritas: hay que reconocer en el pentagrama la que suena.
  M.gens.seeHear = function (r, p, ctx) {
    const n = p.opts || 3, ids = ["a", "b", "c", "d"].slice(0, n);
    let scores, labels, item;
    if (p.mode === "rhythm") {
      const pats = p.level === "eighths" ? [...M.RHYTHMS.basic, ...M.RHYTHMS.eighths] : M.RHYTHMS.basic;
      // la que suena sale de las nuevas si hay corcheas, así no es siempre fácil
      const first = p.level === "eighths" && r.next() < 0.7 ? r.pick(M.RHYTHMS.eighths) : r.pick(pats);
      const chosen = [first, ...r.sample(pats.filter(x => x !== first), n - 1)];
      const m = r.pick([67, 69, 71, 72]);
      scores = chosen.map(pt => ({ clef: "g", key: 0, time: "4/4", bpm: 80, notes: pt.map(d => ({ m, d })) }));
      labels = chosen.map(pt => pt.map(M.durName).join(" · "));
      item = "pen:rit";
    } else {
      const key = r.pick(p.keys || [0]), tonic = writeTonic(key);
      const degs = p.degs || [0, 1, 2, 3, 4], len = p.len || 3;
      const base = melDegrees(r, degs, len, p.maxLeap || 2), mels = [base];
      for (let g = 0; mels.length < n && g < 400; g++) {
        const v = base.slice(), k = r.int(1, len - 1);
        const c = degs.filter(d => d !== base[k] && (g > 200 || Math.abs(d - base[k]) <= 2));
        if (!c.length) continue;
        v[k] = r.pick(c);
        if (!mels.some(x => x.join() === v.join())) mels.push(v);
      }
      scores = mels.map(mel => melScore(mel, tonic, key, 90));
      labels = mels.map(mel => melNames(mel, tonic, key));
      item = `pen:oir:${len}`;
    }
    const idx = r.shuffle(range(0, scores.length - 1));
    const options = idx.map((k, j) => ({ id: ids[j], label: labels[k], score: scores[k], hideLabel: true }));
    const answer = ids[idx.indexOf(0)];
    const optPlay = Object.fromEntries(options.map(o => [o.id, M.scoreEvents(o.score)]));
    return {
      kind: "choice", cat: "pen", item, noConf: true, prompt: p.mode === "rhythm" ? "Escuchá el ritmo. ¿Cuál de estos sonó?" : "Escuchá la melodía. ¿Cuál de estas sonó?",
      play: optPlay[answer], answer, optPlay, options,
      explain: `Sonó ${p.mode === "rhythm" ? "el ritmo" : "la melodía"} ${options.find(o => o.id === answer).label}.` +
        (p.mode === "rhythm" ? " La blanca dura dos negras, la redonda cuatro, la corchea media, y el puntillo suma la mitad." : " Fijate si cada nota sube o baja, y cuánto: en el pentagrama se ve igual que como suena.")
    };
  };

  // ¿Suena lo escrito? Se lee una melodía y suena igual o con una nota cambiada.
  M.gens.readMatch = function (r, p, ctx) {
    const key = r.pick(p.keys || [0]), tonic = writeTonic(key);
    const degs = p.degs || [0, 1, 2, 3, 4], len = p.len || 4;
    const base = melDegrees(r, degs, len, p.maxLeap || 2);
    const variant = k => {
      const c = degs.filter(d => d !== base[k] && Math.abs(d - base[k]) <= 2), v = base.slice();
      v[k] = r.pick(c.length ? c : degs.filter(d => d !== base[k]));
      return v;
    };
    const mels = { eq: base };
    for (let k = 2; k <= len; k++) mels[k] = variant(k - 1);
    const ids = ["eq", ...range(2, len).map(String)];
    const answer = r.next() < 0.34 ? "eq" : String(r.int(2, len));
    const optPlay = Object.fromEntries(ids.map(id => [id, M.scoreEvents(melScore(mels[id], tonic, key))]));
    const nm = (mel, i) => M.spellName(tonic + M.degreeSt(mel[i]), key);
    return {
      kind: "choice", cat: "pen", item: `pen:igual:${len}`, noAuto: true, noConf: true,
      prompt: "Leé la melodía e imaginá cómo suena. Después tocá ▶︎: ¿suena lo que está escrito?",
      score: melScore(base, tonic, key), zoom: 1.7,
      play: optPlay[answer], answer, optPlay, changed: answer === "eq" ? null : +answer - 1,
      options: ids.map(id => ({ id, label: id === "eq" ? "Suena igual" : `Cambia la ${id}ª nota` })),
      explain: answer === "eq" ? `Sonó exactamente lo escrito: ${melNames(base, tonic, key)}.`
        : `Cambió la ${answer}ª nota: estaba escrito ${nm(base, +answer - 1)} y sonó ${nm(mels[answer], +answer - 1)}.`
    };
  };

  // Dictado en el pentagrama: suena la tonalidad y una melodía, y se escribe nota por nota.
  M.gens.writeMelody = function (r, p, ctx) {
    const key = r.pick(p.keys || [0]), tonic = writeTonic(key);
    const degs = p.degs || [0, 1, 2, 3, 4, 5, 6, 7], len = p.len || 4;
    const mel = melDegrees(r, degs, len, p.maxLeap || 2), notes = mel.map(d => tonic + M.degreeSt(d));
    const cad = M.cadence(M.pc(key)), t0 = M.endOf(cad) + 0.6, seq = M.seq(notes, 0.7, 0.75);
    return {
      kind: "write", cat: "pen", item: `pen:esc:${len}`, clef: "g", key, tonic,
      prompt: `Escuchá la melodía de ${len} notas y escribila en el pentagrama. La primera ya está.`,
      play: [...cad, ...M.shift(seq, t0)], replay: seq, context: cad, answer: notes, pad: degs.map(d => tonic + M.degreeSt(d)),
      explain: `Era ${melNames(mel, tonic, key)}, en ${M.keyLabel(key)} (en do móvil: ${mel.map(d => M.SOLFEO[d]).join(" – ")}).`
    };
  };

  // Para el gimnasio y el repaso: qué ítems hay en cada categoría y cómo se pide un ítem puntual.
  M.CATS = {
    int: { name: "Intervalos", gen: "interval" },
    deg: { name: "Grados", gen: "degree" },
    ch: { name: "Acordes", gen: "chord" },
    sc: { name: "Escalas", gen: "scale" },
    cd: { name: "Acordes por grado", gen: "chordDeg" },
    pr: { name: "Progresiones", gen: "progression" },
    hilo: { name: "Agudo / grave" }, same: { name: "Igual / distinto" }, mel: { name: "Dictado melódico" }, sing: { name: "Canto" },
    pen: { name: "Pentagrama" }
  };
  M.itemLabel = function (key) {
    const [c, a, b, d] = key.split(":");
    if (c === "pen") {
      if (a === "lee") return `Leer ${M.stepName(+d, 0, true)} (${M.CLEFS[b].name})`;
      if (a === "int") return `Leer ${M.INT[b].name}`;
      if (a === "oir") return `¿Cuál sonó? (melodías de ${b} notas)`;
      if (a === "rit") return "Leer ritmos";
      if (a === "igual") return `¿Suena lo escrito? (${b} notas)`;
      if (a === "esc") return `Escribir melodías de ${b} notas`;
    }
    if (c === "int") return `${M.INT[a].name} ${b === "asc" ? "↑" : b === "desc" ? "↓" : "(armónico)"}`;
    if (c === "deg") return M.degreeLabel(+a);
    if (c === "ch") return M.CHORDS[a].name;
    if (c === "sc") return M.SCALES[a].name;
    if (c === "cd") return M.romanLabel(a);
    if (c === "pr") return M.PROGRESSIONS[a].name.replace(/b(VI|VII|III)/g, "♭$1");
    if (c === "mel") return `Melodías de ${a} notas`;
    if (c === "sing") return a === "note" ? "Cantar una nota" : a === "int" ? `Cantar ${M.INT[b].name}` : `Cantar ${M.SOLFEO[+b]}`;
    if (c === "hilo") return "Agudo / grave";
    if (c === "same") return `Igual / distinto (${a} cents)`;
    return key;
  };
  M.labelOf = function (cat, id) {
    if (cat === "int") return M.INT[id].name;
    if (cat === "deg") return M.degreeLabel(+id);
    if (cat === "ch") return M.CHORDS[id].name;
    if (cat === "sc") return M.SCALES[id].name;
    if (cat === "cd") return M.romanLabel(id);
    if (cat === "pr") return M.PROGRESSIONS[id].name.replace(/b(VI|VII|III)/g, "♭$1");
    return String(id);
  };
  // Pregunta puntual para un ítem (repaso). options: los otros ítems de la categoría que ya viste (mínimo 3).
  M.questionFor = function (key, r, ctx, peers) {
    const [c, a, b, d] = key.split(":");
    const fill = (all, cur, n = 4) => { const s = [cur, ...(peers || []).filter(x => x !== cur && all.includes(x))]; for (const x of r.shuffle(all)) if (s.length < n && !s.includes(x)) s.push(x); return s.slice(0, Math.max(n, Math.min(6, s.length))).sort((x, y) => all.indexOf(x) - all.indexOf(y)); };
    if (c === "int") return M.gens.interval(r, { set: fill(M.INTERVALS.slice(1).map(i => i.id), a), dir: [b], force: [a, b] }, ctx);
    if (c === "deg") return M.gens.degree(r, { set: fill([0, 1, 2, 3, 4, 5, 6], +a).map(Number), force: +a }, ctx);
    if (c === "ch") return M.gens.chord(r, { set: fill(Object.keys(M.CHORDS), a), force: a }, ctx);
    if (c === "sc") return M.gens.scale(r, { set: fill(Object.keys(M.SCALES), a), force: a }, ctx);
    if (c === "cd") return M.gens.chordDeg(r, { set: fill(["I", "ii", "iii", "IV", "V", "vi", "vii°"], a), force: a }, ctx);
    if (c === "pr") return M.gens.progression(r, { set: fill(Object.keys(M.PROGRESSIONS), a, 3), force: a }, ctx);
    if (c === "mel") return M.gens.melody(r, { len: +a, degs: [0, 1, 2, 3, 4, 5, 6, 7], maxLeap: 2 }, ctx);
    if (c === "hilo") return M.gens.hilo(r, { min: 1, max: 3 }, ctx);
    if (c === "same") return M.gens.same(r, { cents: [+a] }, ctx);
    if (c === "pen") {
      if (a === "lee") return M.gens.readNote(r, { clef: b, force: +d }, ctx);
      if (a === "int") return M.gens.readInterval(r, { set: fill(M.INTERVALS.slice(1).map(i => i.id), b), force: b }, ctx);
      if (a === "oir") return M.gens.seeHear(r, { len: +b, degs: [0, 1, 2, 3, 4, 5, 6, 7] }, ctx);
      if (a === "rit") return M.gens.seeHear(r, { mode: "rhythm", level: "eighths" }, ctx);
      if (a === "igual") return M.gens.readMatch(r, { len: +b, degs: [0, 1, 2, 3, 4, 5, 6, 7] }, ctx);
      if (a === "esc") return M.gens.writeMelody(r, { len: +b }, ctx);
    }
    return null; // el canto no entra al repaso automático
  };

  // ¿La respuesta es correcta?
  M.check = function (q, given) {
    if (q.kind === "melody" || q.kind === "write") return Array.isArray(given) && given.length === q.answer.length && given.every((d, i) => d === q.answer[i]);
    return given === q.answer;
  };

  /* ================= Detección de altura (YIN) =================
     buf: Float32Array con la señal; sr: frecuencia de muestreo. Devuelve { freq, clarity, rms } o null. */
  M.detectPitch = function (buf, sr, opt = {}) {
    const n = buf.length, W = Math.floor(n / 2);
    let rms = 0; for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / n);
    if (rms < (opt.minRms ?? 0.01)) return null;
    const tauMin = Math.max(2, Math.floor(sr / (opt.maxFreq || 1100))), tauMax = Math.min(W - 1, Math.floor(sr / (opt.minFreq || 65)));
    const d = new Float32Array(tauMax + 2);
    for (let tau = 1; tau <= tauMax + 1 && tau < W; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; s += x * x; }
      d[tau] = s;
    }
    d[0] = 1; let run = 0;
    for (let tau = 1; tau <= tauMax + 1 && tau < W; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
    const thr = opt.threshold ?? 0.15;
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (d[t] < thr) { while (t + 1 <= tauMax && d[t + 1] < d[t]) t++; tau = t; break; }
    }
    if (tau < 0) return null;
    // interpolación parabólica
    const a = d[tau - 1], b = d[tau], c = d[tau + 1] ?? b;
    const den = a + c - 2 * b;
    const better = den ? tau + (a - c) / (2 * den) : tau;
    return { freq: sr / better, clarity: 1 - b, rms };
  };
  // distancia en cents entre lo cantado y el objetivo; con octaveFree, a la octava más cercana
  M.centsOff = function (midiSung, target, octaveFree) {
    let d = (midiSung - target) * 100;
    if (octaveFree) d = ((d % 1200) + 1800) % 1200 - 600;
    return d;
  };

  /* ================= Curso ================= */
  M.course = { units: [] };
  M.registerCourse = c => { M.course = c; c.units.forEach((u, ui) => u.lessons.forEach((l, li) => { l.unit = u.id; l.ui = ui; l.li = li; })); };
  M.lesson = id => { for (const u of M.course.units) for (const l of u.lessons) if (l.id === id) return l; return null; };
  M.allLessons = () => M.course.units.flatMap(u => u.lessons);

  // Arma la lista de preguntas de una lección (o de cualquier lista de ejercicios).
  M.buildSession = function (exs, n, r, ctx) {
    const qs = [];
    const tot = exs.reduce((s, e) => s + (e.w || 1), 0);
    let guard = 0;
    while (qs.length < n && guard++ < n * 20) {
      let x = r.next() * tot, e = exs[0];
      for (const c of exs) { x -= (c.w || 1); if (x <= 0) { e = c; break; } }
      const q = M.gens[e.gen](r, e.p || {}, ctx);
      if (!q) continue;
      const last = qs[qs.length - 1];
      if (last && last.item === q.item && q.cat !== "hilo" && q.cat !== "same" && q.cat !== "sing" && q.cat !== "mel" && r.next() < 0.7) continue; // evito repetir seguido
      qs.push(q);
    }
    return qs;
  };

  /* ================= Estado y progreso ================= */
  M.DAILY_GOAL = 30;
  M.today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  M.dayDiff = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);

  // id aleatorio en base32 (minúsculas y 2-7): sirve para el dispositivo y para el código de sincronización
  M.newId = function (n = 32) {
    const abc = "abcdefghijklmnopqrstuvwxyz234567", out = [];
    const c = root.crypto && root.crypto.getRandomValues ? root.crypto.getRandomValues(new Uint8Array(n)) : null;
    for (let i = 0; i < n; i++) out.push(abc[(c ? c[i] : Math.floor(Math.random() * 256)) % 32]);
    return out.join("");
  };

  M.store = {
    KEY: "musilingo-v1",
    // Campos de este dispositivo: no viajan en la sincronización (o viajan pero no pisan los del otro).
    LOCAL: ["settings", "dev", "sync", "gym", "onboarded"],
    defaults: () => ({
      app: "musilingo", version: 2,
      xp: 0, streak: 0, bestStreak: 0, lastActive: null, days: {},
      dev: null, // id de este dispositivo
      devDays: {}, // dispositivo -> { fecha: xp }. xp, days, racha y lastActive se recalculan desde acá (recount)
      lessons: {}, // id -> { stars, best, runs }
      stats: {}, // item -> { n, ok, ewma, last }
      conf: {}, // "cat|correcta|elegida" -> veces
      scores: {}, // partituras escritas: id -> { title, clef, key, time, bpm, notes: [{ m, d, e? }], at, del? }
      settings: { notation: "lat", timbre: "piano", tempo: 1, lo: 48, hi: 72, voice: "media", theme: "auto", sfx: true, octaveFree: true, volume: 0.9 },
      sync: null, // { at }: cuándo se sincronizó por última vez con la cuenta de Google
      onboarded: false
    }),
    valid: s => !!s && typeof s === "object" && s.app === "musilingo" && typeof s.stats === "object" && typeof s.lessons === "object",
    migrate(s) {
      const d = M.store.defaults();
      if (!M.store.valid(s)) return d;
      const out = Object.assign(d, s);
      out.settings = Object.assign(M.store.defaults().settings, s.settings || {});
      out.devDays = out.devDays || {};
      out.scores = out.scores && typeof out.scores === "object" && !Array.isArray(out.scores) ? out.scores : {};
      if (out.sync && out.sync.code) out.sync = null; // la sincronización por link secreto ya no existe
      out.version = 2;
      return out;
    },
    // Le asigna un id a este dispositivo. Los días de la versión 1 (sin dispositivos) pasan a ser de este.
    ensureDev(S, id) {
      if (!S.dev) {
        S.dev = id || M.newId(10);
        if (!Object.keys(S.devDays).length && Object.keys(S.days || {}).length) S.devDays[S.dev] = Object.assign({}, S.days);
      }
      S.devDays[S.dev] = S.devDays[S.dev] || {};
      return M.store.recount(S);
    },
    // Recalcula xp, days, lastActive y la racha desde devDays.
    recount(S) {
      const days = {};
      for (const dd of Object.values(S.devDays)) for (const [d, x] of Object.entries(dd)) if (x > 0) days[d] = (days[d] || 0) + x;
      S.days = days;
      S.xp = Object.values(days).reduce((a, b) => a + b, 0);
      const ds = Object.keys(days).sort();
      let best = 0, run = 0, prev = null;
      for (const d of ds) { run = prev && M.dayDiff(prev, d) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
      S.lastActive = prev;
      S.streak = run;
      S.bestStreak = Math.max(S.bestStreak || 0, best);
      return S;
    },
    // Combina dos progresos sin perder nada: es idempotente y no importa el orden. `a` es el de este dispositivo
    // (de él salen los ajustes); de `b` solo se toma el progreso.
    merge(a, b) {
      const out = M.store.migrate(JSON.parse(JSON.stringify(a)));
      if (!M.store.valid(b)) return out;
      b = M.store.migrate(JSON.parse(JSON.stringify(b)));
      for (const [dev, dd] of Object.entries(b.devDays)) {
        const o = out.devDays[dev] || (out.devDays[dev] = {});
        for (const [d, x] of Object.entries(dd)) o[d] = Math.max(o[d] || 0, x);
      }
      for (const [id, L] of Object.entries(b.lessons)) {
        const o = out.lessons[id];
        out.lessons[id] = o ? { stars: Math.max(o.stars, L.stars), best: Math.max(o.best, L.best), runs: Math.max(o.runs, L.runs) } : L;
      }
      for (const [k, st] of Object.entries(b.stats)) {
        const o = out.stats[k];
        if (!o || st.n > o.n || (st.n === o.n && (st.last || "") > (o.last || ""))) out.stats[k] = st;
      }
      for (const [k, v] of Object.entries(b.conf)) out.conf[k] = Math.max(out.conf[k] || 0, v);
      // partituras: queda la versión más nueva de cada una (las borradas quedan marcadas con del, así no reviven)
      for (const [id, sc] of Object.entries(b.scores)) {
        const o = out.scores[id];
        if (!o || (sc.at || 0) > (o.at || 0) || ((sc.at || 0) === (o.at || 0) && JSON.stringify(sc) > JSON.stringify(o))) out.scores[id] = sc;
      }
      out.bestStreak = Math.max(out.bestStreak || 0, b.bestStreak || 0);
      out.onboarded = out.onboarded || b.onboarded;
      return M.store.recount(out);
    },
    // Lo que se sube: el progreso, sin los ajustes de este dispositivo.
    exportable(S) {
      const o = JSON.parse(JSON.stringify(S));
      delete o.sync; delete o.gym;
      return o;
    }
  };
  M.VOICES = {
    grave: { name: "Grave (bajo / barítono)", lo: 43, hi: 60 },
    media: { name: "Media (tenor / contralto)", lo: 48, hi: 65 },
    aguda: { name: "Aguda (mezzo / soprano)", lo: 55, hi: 74 }
  };

  // Registra una respuesta. Devuelve el estado modificado.
  M.record = function (S, q, ok, given, now = M.today()) {
    const s = S.stats[q.item] || (S.stats[q.item] = { n: 0, ok: 0, ewma: 0.5, last: null });
    s.n++; if (ok) s.ok++;
    s.ewma = s.ewma * 0.7 + (ok ? 1 : 0) * 0.3;
    s.last = now;
    if (!ok && q.kind === "choice" && given != null && q.optPlay && !q.noConf) {
      const k = `${q.cat}|${q.answer}|${given}`;
      S.conf[k] = (S.conf[k] || 0) + 1;
    }
    return S;
  };
  M.addXp = function (S, xp, now = M.today()) {
    M.store.ensureDev(S);
    const dd = S.devDays[S.dev];
    dd[now] = (dd[now] || 0) + xp;
    return M.store.recount(S);
  };
  // racha vigente: si el último día activo fue antes de ayer, se cortó
  M.liveStreak = (S, now = M.today()) => (S.lastActive && M.dayDiff(S.lastActive, now) <= 1 ? S.streak : 0);
  M.stars = acc => (acc >= 0.9 ? 3 : acc >= 0.75 ? 2 : 1);
  M.finishLesson = function (S, id, correct, total, now = M.today()) {
    const acc = total ? correct / total : 0;
    const st = M.stars(acc);
    const L = S.lessons[id] || (S.lessons[id] = { stars: 0, best: 0, runs: 0 });
    L.runs++; L.stars = Math.max(L.stars, st); L.best = Math.max(L.best, Math.round(acc * 100));
    const xp = 10 + correct + (st === 3 ? 5 : 0);
    M.addXp(S, xp, now);
    return { xp, stars: st, acc };
  };
  // los ítems más flojos (para «Repasar lo flojo»)
  M.weakItems = function (S, n = 10) {
    return Object.entries(S.stats)
      .filter(([k, s]) => s.n >= 2 && !k.startsWith("sing") && M.CATS[k.split(":")[0]])
      .map(([k, s]) => ({ k, s, score: s.ewma - Math.min(s.n, 20) * 0.002 }))
      .filter(x => x.s.ewma < 0.85)
      .sort((a, b) => a.score - b.score)
      .slice(0, n).map(x => x.k);
  };
  M.topConfusions = function (S, n = 6) {
    return Object.entries(S.conf).sort((a, b) => b[1] - a[1]).slice(0, n)
      .map(([k, v]) => { const [cat, a, b] = k.split("|"); return { cat, a, b, n: v }; });
  };
})(typeof window !== "undefined" ? window : globalThis);
