// Tests de musilingo: node tests/run-tests.mjs [instancias por ejercicio]
// Carga engine.js y el curso en un vm (sin DOM ni audio) y verifica teoría, generadores, detector de altura y estado.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const N = +process.argv[2] || 200;
const sandbox = { console, Math, Date, Float32Array, Object, Array, String, Number, JSON, Set, Map };
sandbox.window = sandbox; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of ["engine.js", "staff.js", "trino.js", "content/curso.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), sandbox, { filename: f });
const M = sandbox.Musi;

let checks = 0, fails = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; if (fails < 40) console.log("  ✗ " + msg); } };
const section = s => console.log("· " + s);
const pcs = notes => [...new Set(notes.map(m => ((Math.round(m) % 12) + 12) % 12))].sort((a, b) => a - b);
const sameSet = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/* ---------- teoría ---------- */
section("teoría");
ok(M.INTERVALS.length === 13 && M.INTERVALS.every((i, k) => i.st === k), "los intervalos van de 0 a 12 semitonos, en orden");
ok(Math.abs(M.freq(69) - 440) < 1e-9 && Math.abs(M.freq(60) - 261.6256) < 1e-3, "frecuencias: La4 = 440 y Do4 = 261,63");
ok(Math.abs(M.midiOf(M.freq(57.3)) - 57.3) < 1e-9, "midiOf es la inversa de freq");
// escritura según la tonalidad: cada escala mayor usa las 7 letras una sola vez (salvo Fa♯ y Re♭, que tienen enarmonías)
for (let key = 0; key < 12; key++) {
  const names = M.SCALES.major.st.map(x => M.noteName(key + x, false, key));
  const letters = new Set(names.map(n => n.replace(/[♯♭]/g, "")));
  ok(letters.size === 7 || key === 6 || key === 1, `${M.noteName(key, false, key)} mayor se escribe con 7 notas distintas: ${names.join(" ")}`);
  ok(!names.some(n => n.includes("♯")) || !names.some(n => n.includes("♭")), `${M.noteName(key, false, key)} mayor no mezcla ♯ y ♭`);
}
// deletreo de intervalos: las letras avanzan lo que dice el intervalo y los semitonos coinciden
{
  const L = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"], NAT = [0, 2, 4, 5, 7, 9, 11];
  const parse = n => { const l = L.findIndex(x => n.startsWith(x) && !L.some(y => y.length > x.length && n.startsWith(y))); const rest = n.slice(L[l].length); const acc = [...rest].reduce((a, c) => a + ({ "♯": 1, "♭": -1, "𝄪": 2, "𝄫": -2 }[c] || 0), 0); return { l, pc: NAT[l] + acc }; };
  for (let r = 48; r < 60; r++) for (const I of M.INTERVALS) {
    const [lo, hi] = M.spellInterval(r, I.st, I.steps), a = parse(lo), b = parse(hi);
    ok(a.l >= 0 && b.l >= 0 && (b.l - a.l + 7) % 7 === I.steps % 7 && (((a.pc - r) % 12) + 12) % 12 === 0 && (((b.pc - a.pc - I.st) % 12) + 12) % 12 === 0, `deletreo de ${I.id} desde ${r}: ${lo} → ${hi}`);
  }
  ok(M.spellInterval(56, 3, 2).join(" ") === "La♭ Do♭" || M.spellInterval(56, 3, 2).join(" ") === "Sol♯ Si", "la 3ª menor de La♭/Sol♯ se escribe bien");
}
ok(M.noteName(70, false, 11) === "La♯" && M.noteName(70, false, 5) === "Si♭" && M.noteName(63, true) === "Mi♭4", "La♯ en Si mayor, Si♭ en Fa mayor");
// los acordes: cada uno se arma apilando las terceras que describe
const thirds = { maj: [4, 3], min: [3, 4], dim: [3, 3], aug: [4, 4], dom7: [4, 3, 3], maj7: [4, 3, 4], m7: [3, 4, 3], m7b5: [3, 3, 4], dim7: [3, 3, 3] };
for (const [k, t] of Object.entries(thirds)) {
  const built = t.reduce((a, x) => [...a, a[a.length - 1] + x], [0]);
  ok(sameSet(built, M.CHORDS[k].st), `acorde ${k} = terceras ${t}`);
}
// las escalas: siete modos son rotaciones de la mayor
const rot = k => { const s = M.SCALES.major.st; return s.map(x => (x - s[k] + 12) % 12).sort((a, b) => a - b); };
const modes = { major: 0, dorian: 1, phrygian: 2, lydian: 3, mixolydian: 4, minor: 5, locrian: 6 };
for (const [m, k] of Object.entries(modes)) ok(sameSet(rot(k), M.SCALES[m].st), `el modo ${m} es la mayor empezando en el grado ${k + 1}`);
for (const [k, s] of Object.entries(M.SCALES)) ok(s.st[0] === 0 && s.st.every((x, i) => i === 0 || x > s.st[i - 1]) && s.st[s.st.length - 1] < 12, `escala ${k} creciente dentro de la octava`);
// los acordes por grado salen de la escala mayor (los diatónicos)
for (const rn of ["I", "ii", "iii", "IV", "V", "vi", "vii°"]) {
  const c = M.ROMAN[rn], notes = M.CHORDS[c.q].st.map(x => (x + c.root) % 12);
  ok(notes.every(n => M.SCALES.major.st.includes(n)), `el ${rn} es diatónico de la mayor`);
}
for (const [k, p] of Object.entries(M.PROGRESSIONS)) ok(p.rn.every(x => M.ROMAN[x]), `progresión ${k}: grados conocidos`);
// voicings: contienen exactamente las notas del acorde, dentro del registro
for (let r = 0; r < 12; r++) for (const q of Object.keys(M.CHORDS)) {
  const v = M.voice(r, M.CHORDS[q].st, null);
  ok(v && sameSet(pcs(v), pcs(M.CHORDS[q].st.map(x => x + r))) && v.every(n => n >= 53 && n <= 72), `voicing de ${r}${q}`);
}

/* ---------- pentagrama: de lo dibujado a la altura ---------- */
section("pentagrama");
// armadura derivada del círculo de quintas: n sostenidos = tónica 7n, letras Fa Do Sol…; n bemoles = tónica 5n, letras Si Mi La…
const NATS = [0, 2, 4, 5, 7, 9, 11];
const sigOf = key => {
  for (let n = 0; n <= 6; n++) if ((7 * n) % 12 === key) return Array.from({ length: 7 }, (_, l) => [...Array(n).keys()].some(k => (3 + 4 * k) % 7 === l) ? 1 : 0);
  for (let n = 1; n <= 5; n++) if ((5 * n) % 12 === key) return Array.from({ length: 7 }, (_, l) => [...Array(n).keys()].some(k => (6 + 3 * k) % 7 === l) ? -1 : 0);
};
const midiAt = (step, a) => 12 * (Math.floor(step / 7) + 1) + NATS[((step % 7) + 7) % 7] + a;
// lee la partitura como un músico: posición + alteración escrita (vale hasta la barra) + armadura
function readBack(L, key) {
  const sig = sigOf(M.pc(key)), out = [];
  let state = {};
  for (const s of L.systems) for (const el of s.items) {
    if (el.type === "bar") { state = {}; continue; }
    if (!el.sp) { out.push(null); continue; }
    if (el.acc != null) state[el.sp.step] = el.acc;
    out.push(midiAt(el.sp.step, el.sp.step in state ? state[el.sp.step] : sig[((el.sp.step % 7) + 7) % 7]));
  }
  return out;
}
ok(midiAt(30, 0) === 64 && midiAt(18, 0) === 43 && M.CLEFS.g.bottom === 30 && M.CLEFS.f.bottom === 18, "la 1ª línea es Mi4 en clave de sol y Sol2 en clave de fa");
for (let key = 0; key < 12; key++) {
  ok(JSON.stringify(M.keyAlts(key)) === JSON.stringify(sigOf(key)), `armadura de ${M.keyLabel(key)}`);
  const sc = M.SCALES.major.st.map(x => 60 + key + x);
  const sp = sc.map(m => M.spell(m, key));
  ok(new Set(sp.map(x => x.step % 7)).size === 7 && sp.every(x => x.alt === M.keyAlts(key)[x.step % 7]), `${M.keyLabel(key)}: la escala usa las 7 letras y ninguna alteración fuera de la armadura`);
  ok(M.staff.layout({ clef: "g", key, notes: sc.map(m => ({ m, d: 1 })) }).notes.every(n => n.acc == null), `${M.keyLabel(key)}: la escala se escribe sin alteraciones accidentales`);
  for (let m = 36; m <= 88; m++) for (const flip of [false, true]) {
    const s = M.spell(m, key, flip);
    ok(M.stepMidi(s.step, s.alt) === m && Math.abs(s.alt) <= 2, `escritura de ${m} en ${M.keyLabel(key)}${flip ? " (enarmónica)" : ""}: ${M.stepName(s.step, s.alt, true)}`);
    if (!flip && [0, 2, 4, 5, 7, 9, 11].includes(M.pc(m))) ok(s.alt === 0 || s.alt === M.keyAlts(key)[s.step % 7], `${m} natural en ${M.keyLabel(key)}: no se escribe como Mi♯ o Do♭`);
  }
}
ok(M.spellName(66, 7) === "Fa♯" && M.spellName(70, 5) === "Si♭" && M.spellName(65, 7) === "Fa" && M.spellName(61, 0) === "Do♯" && M.spellName(61, 0) !== M.stepName(M.spell(61, 0, true).step, M.spell(61, 0, true).alt), "Fa♯ en Sol, Si♭ en Fa, Fa natural en Sol, Do♯/Re♭");
// partituras al azar: lo que se lee del dibujo es lo que suena, los compases suman lo que tienen que sumar
{
  const r = M.rng(77), durs = [4, 2, 1, 0.5, 0.25, 3, 1.5, 0.75];
  for (let s = 0; s < 400; s++) {
    const clef = r.pick(["g", "f"]), key = r.int(0, 11), time = r.pick([null, "4/4", "3/4", "2/4", "6/8"]);
    const base = clef === "g" ? 60 : 40;
    const notes = Array.from({ length: r.int(1, 24) }, () => ({ m: r.next() < 0.12 ? null : base + r.int(-5, 24), d: r.pick(durs), e: r.next() < 0.15 }));
    const sc = { clef, key, time, notes }, L = M.staff.layout(sc, { width: r.pick([200, 360, 600]), names: r.bool() });
    const back = readBack(L, key);
    ok(back.length === notes.length && back.every((m, i) => m === notes[i].m), `partitura ${s} (${clef}, ${M.keyLabel(key)}): se lee lo que suena`);
    ok(L.notes.every(n => n.rest || n.y === L.systems[n.sys].top + (L.topStep - n.step) * 5), `partitura ${s}: cada nota a la altura de su posición`);
    if (time) {
      const meas = M.TIMES[time], tot = notes.reduce((a, n) => a + n.d, 0);
      ok(L.systems.flatMap(x => x.items).filter(x => x.type === "bar").length === Math.floor(tot / meas + 1e-9), `partitura ${s}: una barra cada ${meas} negras`);
    }
    const svg = M.staff.svg(sc);
    ok((svg.match(/class="nh/g) || []).length === notes.length && !svg.includes("NaN") && !svg.includes("undefined"), `partitura ${s}: el svg dibuja todas las notas`);
  }
}

/* ---------- generadores: cada pregunta se recalcula desde lo que suena ---------- */
section(`generadores (${N} instancias por ejercicio)`);
const ctx = { lo: 48, hi: 72, voiceLo: 48, voiceHi: 65, stats: null };
const notesAt = (evs, t0 = -1) => evs.filter(e => e.t > t0).map(e => e.midi);
function verify(q, where) {
  ok(q && typeof q.prompt === "string" && q.explain && q.item && q.cat, `${where}: pregunta completa`);
  const evs = q.play;
  ok(Array.isArray(evs) && evs.length && evs.every(e => Number.isFinite(e.t) && e.t >= 0 && e.dur > 0 && e.midi >= 28 && e.midi <= 100), `${where}: eventos válidos`);
  if (q.kind === "choice") {
    const ids = q.options.map(o => o.id);
    ok(ids.includes(q.answer), `${where}: la respuesta está entre las opciones`);
    ok(new Set(ids.map(String)).size === ids.length, `${where}: opciones sin repetir`);
    ok(new Set(q.options.map(o => o.label)).size === ids.length, `${where}: etiquetas sin repetir`);
    if (q.optPlay) ok(ids.every(i => q.optPlay[i] && q.optPlay[i].length), `${where}: cada opción se puede escuchar`);
  }
  const g = q.cat;
  if (g === "int") {
    const [, id, dir] = q.item.split(":"), st = M.INT[id].st, n = notesAt(evs);
    ok(n.length === 2, `${where}: dos notas`);
    const d = dir === "harm" ? Math.abs(n[1] - n[0]) : dir === "desc" ? n[0] - n[1] : n[1] - n[0];
    ok(d === st && (dir !== "harm" || evs[0].t === evs[1].t), `${where}: suenan ${d} semitonos ${dir} y se pedía ${id}`);
    ok(sameSet(notesAt(q.optPlay[q.answer]), notesAt(evs)), `${where}: optPlay de la respuesta = lo que suena`);
  }
  if (g === "ch") {
    const blockT = Math.max(...evs.map(e => e.t)), n = evs.filter(e => e.t === blockT).map(e => e.midi).sort((a, b) => a - b);
    ok(sameSet(n.map(x => x - n[0]), M.CHORDS[q.answer].st), `${where}: el acorde que suena es ${q.answer}`);
  }
  if (g === "sc") {
    const n = notesAt(evs), up = n.slice(0, M.SCALES[q.answer].st.length + 1);
    ok(sameSet(up.slice(0, -1).map(x => x - up[0]), M.SCALES[q.answer].st) && up[up.length - 1] - up[0] === 12, `${where}: la escala que suena es ${q.answer}`);
  }
  if (g === "deg" || g === "cd" || g === "mel") {
    // la tonalidad sale de la cadencia: el bajo del primer acorde es la tónica
    const cad = q.context, tonicPc = Math.min(...cad.filter(e => e.t === 0).map(e => e.midi)) % 12;
    ok(sameSet(pcs(cad.map(e => e.midi)), pcs(M.SCALES.major.st.map(x => x + tonicPc))), `${where}: la cadencia usa las 7 notas de la mayor`);
    const tail = evs.filter(e => e.t > M.endOf(cad));
    if (g === "deg") ok(tail.length === 1 && (tail[0].midi - tonicPc + 120) % 12 === M.SCALES.major.st[q.answer % 7], `${where}: la nota es el grado ${q.answer + 1}`);
    if (g === "cd") {
      const c = M.ROMAN[q.answer];
      ok(sameSet(pcs(tail.map(e => e.midi)), pcs(M.CHORDS[c.q].st.map(x => x + c.root + tonicPc))), `${where}: el acorde es el ${q.answer}`);
    }
    if (g === "mel") {
      ok(tail.length === q.answer.length && tail.every((e, i) => e.midi - q.tonic === M.degreeSt(q.answer[i])), `${where}: la melodía coincide con la respuesta`);
      ok(q.answer.every((d, i) => i === 0 || Math.abs(d - q.answer[i - 1]) <= 8) && q.answer.every(d => q.degs.includes(d)), `${where}: grados permitidos`);
      ok(M.check(q, q.answer.slice()) && !M.check(q, q.answer.map((d, i) => i === 1 ? (d + 1) % 8 : d)), `${where}: check de la melodía`);
    }
  }
  if (g === "pr") {
    const P = M.PROGRESSIONS[q.answer], times = [...new Set(evs.map(e => e.t))].sort((a, b) => a - b);
    ok(times.length === P.rn.length, `${where}: ${P.rn.length} acordes`);
    const tonic = Math.min(...evs.filter(e => e.t === 0).map(e => e.midi)) % 12 - M.ROMAN[P.rn[0]].root;
    times.forEach((t, i) => { const c = M.ROMAN[P.rn[i]]; ok(sameSet(pcs(evs.filter(e => e.t === t).map(e => e.midi)), pcs(M.CHORDS[c.q].st.map(x => x + c.root + tonic + 12))), `${where}: acorde ${i + 1} de ${q.answer}`); });
  }
  if (g === "hilo") { const n = notesAt(evs); ok((n[1] > n[0]) === (q.answer === "up") && n[0] !== n[1], `${where}: sube/baja`); }
  if (g === "same") { const n = notesAt(evs); ok((n[0] === n[1]) === (q.answer === "eq"), `${where}: igual/distinta`); }
  if (g === "pen") {
    const t = q.item.split(":")[1];
    const spb = sc => 60 / (sc.bpm || 80);
    if (t === "lee") {
      const [m] = readBack(M.staff.layout(q.score), q.score.key), st = M.spell(m, q.score.key);
      ok(q.score.notes.length === 1 && m === q.play[0].midi && q.play.length === 1, `${where}: la nota dibujada es la que suena`);
      ok(q.answer === M.stepName(st.step, m - midiAt(st.step, 0)), `${where}: la respuesta es el nombre de lo dibujado (${q.answer})`);
      ok(+q.item.split(":")[3] === st.step, `${where}: el ítem es la posición dibujada`);
      ok(new Set(q.options.map(o => M.pc(q.optPlay[o.id][0].midi))).size === 7, `${where}: cada opción suena distinta`);
    }
    if (t === "int") {
      // lo dibujado: dos notas; la distancia en letras es el número del intervalo y en semitonos, lo que suena
      const L = M.staff.layout(q.score), back = readBack(L, 0), I = M.INT[q.answer];
      ok(back.length === 2 && back[1] - back[0] === I.st && L.notes[1].step - L.notes[0].step === I.steps, `${where}: se ve una ${I.name} (${back})`);
      ok(back.every((m, i) => m === q.play[i].midi) && q.play.length === 2, `${where}: suena lo escrito`);
      ok(L.notes.every(n => n.step >= 28 && n.step <= 40), `${where}: dentro del Do4 al La5`);
    }
    if (t === "oir" || t === "rit") {
      // lo que suena (alturas y duraciones entre ataques) coincide con una sola de las partituras: la respuesta
      const heard = q.play.map(e => e.midi), gaps = q.play.slice(1).map((e, i) => +(e.t - q.play[i].t).toFixed(4));
      const matches = q.options.filter(o => {
        const back = readBack(M.staff.layout(o.score), o.score.key).filter(x => x != null);
        const ds = o.score.notes.slice(0, -1).map(n => +(n.d * spb(o.score)).toFixed(4));
        return back.length === heard.length && back.every((m, i) => m === heard[i]) && ds.every((d, i) => d === gaps[i]);
      });
      ok(matches.length === 1 && matches[0].id === q.answer, `${where}: lo que suena coincide solo con la opción correcta`);
      if (t === "rit") ok(q.options.every(o => o.score.notes.reduce((a, n) => a + n.d, 0) === 4), `${where}: cada ritmo llena un compás de 4/4`);
    }
    if (t === "igual") {
      const written = readBack(M.staff.layout(q.score), q.score.key), heard = q.play.map(e => e.midi);
      const diff = written.map((m, i) => m !== heard[i] ? i : -1).filter(i => i >= 0);
      ok(written.length === heard.length && (q.answer === "eq" ? diff.length === 0 : diff.length === 1 && diff[0] === +q.answer - 1), `${where}: lo que suena ${q.answer === "eq" ? "es lo escrito" : "cambia la nota " + q.answer}`);
    }
    if (t === "esc") {
      const cad = q.context, tonicPc = Math.min(...cad.filter(e => e.t === 0).map(e => e.midi)) % 12;
      ok(tonicPc === M.pc(q.key) && sameSet(pcs(cad.map(e => e.midi)), pcs(M.SCALES.major.st.map(x => x + tonicPc))), `${where}: la cadencia es de la tonalidad escrita`);
      const tail = evs.filter(e => e.t > M.endOf(cad)).map(e => e.midi);
      ok(tail.length === q.answer.length && tail.every((m, i) => m === q.answer[i]) && q.answer.every(m => q.pad.includes(m)), `${where}: la melodía que suena es la respuesta y se puede escribir con los botones`);
      const L = M.staff.layout({ clef: q.clef, key: q.key, notes: q.answer.map(m => ({ m, d: 1 })) });
      ok(readBack(L, q.key).every((m, i) => m === q.answer[i]) && L.notes.every(n => n.acc == null), `${where}: escrita en la armadura, sin alteraciones`);
      ok(M.check(q, q.answer.slice()) && !M.check(q, q.answer.map((m, i) => i === 1 ? m + 1 : m)), `${where}: check del dictado`);
    }
  }
  if (g === "sing") ok(q.target >= ctx.voiceLo - 1 && q.target <= ctx.voiceHi + 1 && Number.isInteger(q.target), `${where}: la nota a cantar queda en el registro de voz (${q.target})`);
  if (q.item.startsWith("sing:int:")) { const I = M.INT[q.item.split(":")[2]]; ok(Math.abs(q.target - q.play[0].midi) === I.st, `${where}: el intervalo a cantar`); }
  if (q.item.startsWith("sing:deg:")) { const tonic = q.play[q.play.length - 1].midi; ok(q.target - tonic === M.degreeSt(+q.item.split(":")[2]), `${where}: el grado a cantar`); }
}

const lessonIds = new Set();
for (const u of M.course.units) {
  ok(u.lessons.length >= 3, `unidad ${u.id}: al menos 3 lecciones`);
  for (const l of u.lessons) {
    ok(!lessonIds.has(l.id), `lección repetida: ${l.id}`); lessonIds.add(l.id);
    ok(l.title && l.intro && l.n >= 5 && l.ex.length, `lección ${l.id}: título, teoría, n y ejercicios`);
    for (const e of l.ex) ok(typeof M.gens[e.gen] === "function", `lección ${l.id}: el generador ${e.gen} existe`);
    // los ejemplos de la teoría apuntan a cosas que existen
    for (const m of l.intro.matchAll(/data-play="([^"]+)"/g)) {
      const [k, a, b] = m[1].split(":");
      const good = k === "int" ? M.INT[a] && (!b || M.DIRS[b]) : k === "ch" || k === "cha" ? M.CHORDS[a] : k === "sc" ? M.SCALES[a]
        : k === "cad" ? true : k === "deg" ? +a >= 0 && +a <= 7 : k === "cd" ? M.ROMAN[a] : k === "pr" ? M.PROGRESSIONS[a] : k === "n" ? a.split(",").every(x => Number.isFinite(+x)) : false;
      ok(good, `lección ${l.id}: ejemplo «${m[1]}» válido`);
    }
    for (const m of l.intro.matchAll(/data-staff="([^"]+)"/g)) {
      const sc = M.parseStaff(m[1]);
      ok(sc.notes.length && sc.notes.every(n => (n.m == null || (n.m >= 21 && n.m <= 108)) && [4, 2, 1, 0.5, 0.25, 3, 1.5, 0.75].includes(n.d)) && (!sc.time || M.TIMES[sc.time]) && M.KEY_SIG[sc.key] != null,
        `lección ${l.id}: pentagrama «${m[1]}» válido`);
    }
    const items = new Set();
    for (let s = 1; s <= N; s++) {
      const qs = M.buildSession(l.ex, Math.min(l.n, 6), M.rng(s * 7919 + l.id.length), ctx);
      ok(qs.length === Math.min(l.n, 6), `lección ${l.id}: arma la sesión (seed ${s})`);
      for (const q of qs) { verify(q, `${l.id}#${s}`); items.add(q.item); }
    }
    const declared = new Set(l.ex.flatMap(e => e.gen === "interval" ? e.p.set.flatMap(i => (e.p.dir || ["asc"]).map(d => `int:${i}:${d}`)) : []));
    if (declared.size) ok([...declared].every(i => items.has(i)), `lección ${l.id}: salen todos los intervalos de la lección`);
  }
}

// pesos: lo que fallás sale más
section("selección por dificultad");
{
  const stats = { "int:M3:asc": { ewma: 0.05 }, "int:P5:asc": { ewma: 0.98 }, "int:P8:asc": { ewma: 0.98 } };
  const cnt = {};
  const r = M.rng(42);
  for (let i = 0; i < 3000; i++) { const q = M.gens.interval(r, { set: ["M3", "P5", "P8"], dir: ["asc"] }, { ...ctx, stats }); cnt[q.answer] = (cnt[q.answer] || 0) + 1; }
  ok(cnt.M3 > 2 * cnt.P5, `el ítem flojo sale más (${JSON.stringify(cnt)})`);
}

// repaso: questionFor responde para cada tipo de ítem
section("repaso");
{
  const r = M.rng(5);
  const keys = ["int:M3:asc", "int:m6:desc", "int:P4:harm", "deg:3", "deg:6", "ch:dim", "sc:dorian", "cd:vi", "pr:jazz", "mel:4", "hilo", "same:50",
    "pen:lee:g:35", "pen:lee:f:20", "pen:int:M3", "pen:int:TT", "pen:int:m6", "pen:oir:4", "pen:rit", "pen:igual:4", "pen:esc:4"];
  for (const k of keys) for (let s = 0; s < 30; s++) {
    const q = M.questionFor(k, r, ctx, ["M3", "P5"]);
    ok(q && (k.startsWith("mel") || k === "hilo" || k.startsWith("same") || q.item === k), `questionFor(${k}) pide ese ítem`);
    if (q) { verify(q, `repaso ${k}`); if (q.kind === "choice" && !["hilo", "same"].includes(q.cat)) ok(q.options.length >= 3, `repaso ${k}: al menos 3 opciones`); }
    ok(typeof M.itemLabel(k) === "string" && !M.itemLabel(k).includes("undefined"), `etiqueta de ${k}: ${M.itemLabel(k)}`);
  }
  ok(M.questionFor("sing:note", r, ctx) === null, "el canto no entra al repaso");
}

/* ---------- detector de altura ---------- */
section("detector de altura");
{
  const sr = 48000, n = 2048;
  const sig = (f, harm, noise = 0, seed = 1) => {
    const r = M.rng(seed), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { let v = 0; harm.forEach((a, h) => v += a * Math.sin(2 * Math.PI * f * (h + 1) * i / sr + h)); b[i] = 0.3 * v + noise * (r.next() * 2 - 1); }
    return b;
  };
  for (const f of [82.4, 110, 146.8, 196, 261.6, 329.6, 440, 587.3, 880]) {
    for (const [name, h] of [["senoidal", [1]], ["voz", [1, 0.6, 0.4, 0.25, 0.15]], ["sin fundamental fuerte", [0.4, 1, 0.7, 0.3]]]) {
      const p = M.detectPitch(sig(f, h, 0.02), sr);
      const c = p ? 1200 * Math.log2(p.freq / f) : 9999;
      ok(p && Math.abs(c) < 5, `${f} Hz (${name}): detecta ${p ? p.freq.toFixed(2) : "nada"} (${c.toFixed(1)} cents)`);
    }
  }
  ok(M.detectPitch(new Float32Array(n), sr) === null, "silencio: no detecta nada");
  const noise = new Float32Array(n), r = M.rng(9); for (let i = 0; i < n; i++) noise[i] = 0.3 * (r.next() * 2 - 1);
  const pn = M.detectPitch(noise, sr);
  ok(!pn || pn.clarity < 0.85, "ruido blanco: no pasa el umbral de claridad");
  ok(Math.abs(M.centsOff(72.1, 60, true) - 10) < 1e-6 && Math.abs(M.centsOff(72.1, 60, false) - 1210) < 1e-6, "centsOff con y sin octava libre");
  ok(Math.abs(M.centsOff(59.8, 60, true) + 20) < 1e-6, "centsOff negativo");
}

/* ---------- estado ---------- */
section("estado y racha");
{
  const S = M.store.defaults();
  M.addXp(S, 10, "2026-12-01"); ok(S.streak === 1 && S.xp === 10, "primer día: racha 1");
  M.addXp(S, 5, "2026-12-01"); ok(S.streak === 1 && S.days["2026-12-01"] === 15, "mismo día: suma XP, no racha");
  M.addXp(S, 5, "2026-12-02"); ok(S.streak === 2, "día siguiente: racha 2");
  ok(M.liveStreak(S, "2026-12-03") === 2 && M.liveStreak(S, "2026-12-04") === 0, "la racha se corta si pasás un día entero");
  M.addXp(S, 5, "2026-12-05"); ok(S.streak === 1 && S.bestStreak === 2, "después del corte, vuelve a 1 y queda la mejor");
  ok(M.dayDiff("2026-02-28", "2026-03-01") === 1 && M.dayDiff("2026-12-31", "2027-01-01") === 1, "dayDiff cruza meses y años");
  const res = M.finishLesson(S, "i1-1", 9, 10, "2026-12-05");
  ok(res.stars === 3 && S.lessons["i1-1"].best === 90 && res.xp === 10 + 9 + 5, "terminar lección: estrellas, mejor y XP");
  M.finishLesson(S, "i1-1", 5, 10, "2026-12-05"); ok(S.lessons["i1-1"].stars === 3 && S.lessons["i1-1"].runs === 2, "repetir peor no baja las estrellas");
  const q = M.gens.interval(M.rng(1), { set: ["M3", "P5"], dir: ["asc"], force: ["M3", "asc"] }, ctx);
  for (let i = 0; i < 4; i++) M.record(S, q, false, "P5");
  ok(S.stats["int:M3:asc"].n === 4 && S.stats["int:M3:asc"].ewma < 0.2, "record baja el dominio al fallar");
  ok(S.conf["int|M3|P5"] === 4, "record anota la confusión");
  ok(M.weakItems(S).includes("int:M3:asc"), "el ítem fallado aparece en lo flojo");
  ok(M.topConfusions(S)[0].a === "M3", "topConfusions");
  const mig = M.store.migrate(JSON.parse(JSON.stringify({ ...S, settings: { notation: "en" } })));
  ok(mig.settings.notation === "en" && mig.settings.timbre === "piano" && mig.xp === S.xp, "migrate completa los ajustes que faltan");
  ok(M.store.migrate({ app: "otra" }).xp === 0, "migrate descarta datos ajenos");
}

/* ---------- sincronización: merge ---------- */
section("sincronización (merge)");
{
  const clone = x => JSON.parse(JSON.stringify(x));
  const canon = x => x && typeof x === "object" ? (Array.isArray(x) ? x.map(canon) : Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])]))) : x;
  const same = (x, y) => JSON.stringify(canon(x)) === JSON.stringify(canon(y));
  const prog = s => clone({ xp: s.xp, days: s.days, devDays: s.devDays, lessons: s.lessons, stats: s.stats, conf: s.conf, streak: s.streak, bestStreak: s.bestStreak, lastActive: s.lastActive });
  // dos dispositivos que practican por separado
  const A = M.store.ensureDev(M.store.defaults(), "celu"), B = M.store.ensureDev(M.store.defaults(), "compu");
  A.settings.voice = "grave"; B.settings.voice = "aguda";
  M.finishLesson(A, "i1-1", 9, 10, "2026-12-01"); M.finishLesson(A, "i1-2", 5, 10, "2026-12-02");
  M.finishLesson(B, "i1-1", 6, 10, "2026-12-02"); M.finishLesson(B, "g-1", 10, 10, "2026-12-03");
  const qa = M.gens.interval(M.rng(1), { set: ["M3", "P5"], dir: ["asc"], force: ["M3", "asc"] }, ctx);
  for (let i = 0; i < 3; i++) M.record(A, qa, false, "P5", "2026-12-02");
  for (let i = 0; i < 5; i++) M.record(B, qa, true, null, "2026-12-03");
  const AB = M.store.merge(A, B), BA = M.store.merge(B, A);
  ok(AB.xp === A.xp + B.xp, `el XP se suma sin duplicar (${A.xp} + ${B.xp} = ${AB.xp})`);
  ok(AB.days["2026-12-02"] === A.days["2026-12-02"] + B.days["2026-12-02"], "el mismo día en dos dispositivos se suma");
  ok(AB.streak === 3 && AB.lastActive === "2026-12-03" && AB.bestStreak >= 3, `la racha sale de los días combinados (${AB.streak})`);
  ok(AB.lessons["i1-1"].stars === 3 && AB.lessons["i1-1"].best === 90 && AB.lessons["g-1"] && AB.lessons["i1-2"], "lecciones: lo mejor de cada una y todas las de los dos");
  ok(AB.stats["int:M3:asc"].n === 5, "stats: queda el ítem más practicado");
  ok(AB.conf["int|M3|P5"] === 3, "las confusiones se conservan");
  ok(same(prog(AB), prog(BA)), "no importa el orden");
  ok(AB.settings.voice === "grave" && BA.settings.voice === "aguda" && AB.dev === "celu", "los ajustes y el id son de cada dispositivo");
  ok(same(prog(M.store.merge(AB, AB)), prog(AB)) && same(prog(M.store.merge(AB, A)), prog(AB)), "es idempotente: sincronizar dos veces no cambia nada");
  // después de sincronizar, cada uno sigue practicando y se vuelve a combinar
  const A2 = M.store.merge(A, B), B2 = M.store.merge(B, A);
  M.addXp(A2, 7, "2026-12-04"); M.addXp(B2, 4, "2026-12-04");
  const F = M.store.merge(A2, B2);
  ok(F.xp === AB.xp + 11 && F.days["2026-12-04"] === 11 && F.streak === 4, "la segunda ronda suma lo nuevo de los dos");
  ok(same(prog(M.store.merge(F, B2)), prog(F)), "volver a mezclar con un estado viejo no resta nada");
  ok(M.store.merge(A, { app: "otra" }).xp === A.xp && M.store.merge(A, null).xp === A.xp, "un remoto inválido no rompe nada");
  // progreso de la versión 1 (sin dispositivos): sus días pasan al dispositivo
  const v1 = { app: "musilingo", version: 1, xp: 25, streak: 1, bestStreak: 1, lastActive: "2026-12-07", days: { "2026-12-07": 25 }, lessons: {}, stats: {}, conf: {}, settings: {} };
  const m1 = M.store.ensureDev(M.store.migrate(v1), "viejo");
  ok(m1.xp === 25 && m1.devDays.viejo["2026-12-07"] === 25 && m1.streak === 1, "migración de la versión 1 sin perder XP");
  ok(!("sync" in M.store.exportable({ ...A, sync: { at: 1 } })), "el estado de sincronización no se sube");
  ok(M.store.migrate({ ...A, sync: { code: "x".repeat(32), at: 1 } }).sync === null, "la migración descarta el link secreto viejo");
  ok(/^[a-z2-7]{32}$/.test(M.newId(32)), "newId da 32 caracteres base32");
  // partituras: gana la versión más nueva de cada una, y las borradas no reviven
  {
    const P = M.store.ensureDev(M.store.defaults(), "p"), Q = M.store.ensureDev(M.store.defaults(), "q");
    P.scores = { a: { title: "A vieja", notes: [{ m: 60, d: 1 }], at: 1 }, b: { title: "B", notes: [], at: 5 }, c: { title: "C", notes: [], at: 2 } };
    Q.scores = { a: { title: "A nueva", notes: [{ m: 62, d: 1 }], at: 3 }, b: { title: "B", del: true, notes: [], at: 6 }, d: { title: "D", notes: [], at: 1 } };
    const PQ = M.store.merge(P, Q), QP = M.store.merge(Q, P);
    ok(PQ.scores.a.title === "A nueva" && PQ.scores.b.del && PQ.scores.c && PQ.scores.d, "partituras: la más nueva, la borrada sigue borrada, y están todas");
    ok(JSON.stringify(canon(PQ.scores)) === JSON.stringify(canon(QP.scores)) && JSON.stringify(canon(M.store.merge(PQ, P).scores)) === JSON.stringify(canon(PQ.scores)), "partituras: no importa el orden y es idempotente");
    ok(JSON.stringify(M.store.migrate({ ...A, scores: [1] }).scores) === "{}" && "scores" in M.store.exportable(PQ), "migrate arregla scores inválido y las partituras se sincronizan");
  }
}

/* ---------- Trino ---------- */
section("Trino");
{
  for (const mood of ["happy", "sing", "sad"]) {
    const s = M.trino(mood, "x", { note: "#fff" });
    ok(s.startsWith("<svg") && s.endsWith("</svg>"), `trino ${mood}: es un svg`);
    ok((s.match(/<g[ >]/g) || []).length === s.split("</g>").length - 1, `trino ${mood}: grupos cerrados`);
    ok(!/undefined|NaN/.test(s), `trino ${mood}: sin valores vacíos`);
    ok((s.match(/class="tn /g) || []).length === { happy: 1, sing: 2, sad: 0 }[mood], `trino ${mood}: corcheas`);
  }
  ok(!/class="trino t-/.test(M.trino("happy", "", { still: true })), "trino quieto: sin animación");
}

/* ---------- archivos ---------- */
section("archivos de la PWA");
{
  const sw = fs.readFileSync(path.join(ROOT, "service-worker.js"), "utf8");
  const arr = s => JSON.parse("[" + s.replace(/\.\.\.CONTENT,?/, "").replace(/,\s*$/, "") + "]");
  const pre = arr(sw.match(/const PRECACHE = \[([\s\S]*?)\];/)[1].replace(/\s+/g, " "));
  for (const f of pre) if (f !== "./") ok(fs.existsSync(path.join(ROOT, f)), `precache: existe ${f}`);
  const content = arr(sw.match(/const CONTENT = \[([^\]]*)\]/)[1]);
  for (const f of fs.readdirSync(path.join(ROOT, "content"))) ok(content.includes("content/" + f), `service worker: CONTENT incluye content/${f}`);
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  for (const f of ["engine.js", "staff.js", "trino.js", "audio.js", "sync.js", ...content]) ok(html.includes(`src="${f}"`), `index.html carga ${f}`);
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  for (const i of man.icons) ok(fs.existsSync(path.join(ROOT, i.src)), `manifest: existe ${i.src}`);
  // sin emojis: los íconos son dibujos SVG propios (los símbolos musicales y ▶ ◀ ★ ↔ sí van, como texto)
  const okSym = new Set([..."★♪♩♯♭♮↔▶◀"]);
  for (const f of ["index.html", "engine.js", ...content]) {
    const txt = fs.readFileSync(path.join(ROOT, f), "utf8");
    const bad = [...new Set((txt.match(/\p{Extended_Pictographic}/gu) || []).filter(ch => !okSym.has(ch)))];
    ok(!bad.length, `${f}: sin emojis (${bad.join(" ")})`);
    ok(!/[▶◀](?!︎)/u.test(txt), `${f}: ▶ y ◀ como texto`);
  }
  for (const u of M.course.units) ok(html.includes(`id="i-${u.icon}"`), `ícono de la unidad ${u.title}: ${u.icon}`);
  for (const m of html.matchAll(/icon: "([\w-]+)"/g)) ok(html.includes(`id="i-${m[1]}"`), `ícono del gimnasio: ${m[1]}`);
  // los ids de los ejercicios del gimnasio existen
  for (const m of html.matchAll(/gen: "(\w+)"/g)) ok(M.gens[m[1]], `gimnasio: generador ${m[1]}`);
}

console.log(`\n${checks} chequeos, ${fails} fallas`);
process.exit(fails ? 1 : 0);
