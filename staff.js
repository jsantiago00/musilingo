/* musilingo · pentagrama
   Dibuja partituras en SVG sin fuentes musicales: claves, armadura, compás, figuras, silencios,
   alteraciones (valen hasta la barra de compás) y líneas adicionales.
   No toca el DOM: devuelve texto. Lo usan index.html y los tests.
   Una partitura es { clef: "g" | "f", key (pc de la tónica mayor), time ("4/4", "3/4", "2/4", "6/8" o null),
   notes: [{ m: midi o null (silencio), d: duración en negras (4, 2, 1, 0.5, 0.25; con puntillo ×1.5), e?: otra escritura }] } */
(function (root) {
  "use strict";
  const M = root.Musi;
  const T = M.staff = {};
  const SP = 10; // distancia entre líneas
  const WIDTH = { 4: 44, 2: 34, 1: 28, 0.5: 25, 0.25: 23 };
  // posiciones de la armadura (step) en clave de sol; en clave de fa, dos octavas abajo
  const KS = { sharp: [38, 35, 39, 36, 33, 37, 34], flat: [34, 37, 33, 36, 32, 35, 31] };

  T.durInfo = d => {
    for (const b of [4, 2, 1, 0.5, 0.25]) {
      if (Math.abs(d - b) < 1e-6) return { b, dot: false };
      if (Math.abs(d - b * 1.5) < 1e-6) return { b, dot: true };
    }
    return { b: 1, dot: false };
  };

  // Ubica todo: devuelve los sistemas (renglones) y, por cada nota, su posición y la alteración que se dibuja.
  T.layout = function (score, opt = {}) {
    const clef = score.clef === "f" ? "f" : "g", key = score.key || 0;
    const bottom = M.CLEFS[clef].bottom, topStep = bottom + 8, mid = bottom + 4;
    const ks = M.KEY_SIG[M.pc(key)], alts = M.keyAlts(key);
    const meas = score.time ? M.TIMES[score.time] : 0;
    const maxW = opt.width || 360;
    const prefix = first => 44 + Math.abs(ks) * 9 + (ks ? 6 : 0) + (first && meas ? 26 : 0);

    // elementos en orden: notas y barras de compás
    const els = [];
    let beat = 0, nextBar = meas, state = {};
    let lo = bottom, hi = topStep;
    score.notes.forEach((n, i) => {
      const di = T.durInfo(n.d);
      let sp = null, acc = null;
      if (n.m != null) {
        sp = M.spell(n.m, key, n.e);
        const cur = sp.step in state ? state[sp.step] : alts[((sp.step % 7) + 7) % 7];
        if (cur !== sp.alt) { acc = sp.alt; state[sp.step] = sp.alt; }
        lo = Math.min(lo, sp.step); hi = Math.max(hi, sp.step);
      }
      els.push({ type: "n", i, n, di, sp, acc, w: WIDTH[di.b] + (di.dot ? 7 : 0) + (acc != null ? 12 : 0) + (opt.names ? 6 : 0) });
      beat += n.d;
      if (meas) while (beat >= nextBar - 1e-6) { els.push({ type: "bar", w: 12, end: i === score.notes.length - 1 && Math.abs(beat - nextBar) < 1e-6 }); nextBar += meas; state = {}; }
    });

    const topM = Math.max(28, (hi - topStep) * SP / 2 + 16), botM = Math.max(28, (bottom - lo) * SP / 2 + 16) + (opt.names ? 16 : 0);
    const sysH = topM + 4 * SP + botM;
    const systems = [];
    let sys = null;
    const newSys = () => { sys = { y0: systems.length * sysH, top: systems.length * sysH + topM, x: prefix(!systems.length), items: [], first: !systems.length }; systems.push(sys); };
    newSys();
    for (const el of els) {
      if (el.type === "n" && sys.items.some(x => x.type === "n") && sys.x + el.w > maxW - 4) newSys();
      if (el.type === "bar" && !sys.items.length) { // una barra no empieza renglón: va al final del anterior
        const prev = systems[systems.length - 2]; if (prev) { prev.items.push({ ...el, x: prev.x + 6 }); prev.x += el.w; }
        continue;
      }
      if (el.type === "n") el.cx = sys.x + (el.acc != null ? 12 : 0) + 10;
      else el.x = sys.x + 6;
      sys.items.push(el);
      sys.x += el.w;
    }
    const full = systems.length > 1 || opt.full;
    for (const s of systems) s.w = full ? maxW : Math.max(s.x + 8, opt.minWidth || 0);
    const notes = [];
    systems.forEach((s, si) => s.items.forEach(el => {
      if (el.type !== "n") return;
      const y = el.sp ? s.top + (topStep - el.sp.step) * SP / 2 : s.top + 2 * SP;
      notes.push({ i: el.i, sys: si, cx: el.cx, y, step: el.sp ? el.sp.step : null, acc: el.acc, rest: !el.sp, d: el.n.d, m: el.n.m });
    }));
    return { clef, key, ks, meas, bottom, topStep, mid, systems, notes, sysH, width: Math.max(...systems.map(s => s.w)), height: systems.length * sysH };
  };

  /* ---------- glifos ---------- */
  const f1 = x => Math.round(x * 10) / 10;
  function clefSvg(clef, x, top) {
    if (clef === "f") {
      return `<g transform="translate(${x} ${top})"><path d="M6 10C5 3 11 -1 17 -1C25 -1 29 5 29 12C29 25 18 34 3 40" fill="none" stroke-width="2.8" stroke-linecap="round"/>` +
        `<circle cx="7" cy="10" r="3.8"/><circle cx="34" cy="5" r="2.1"/><circle cx="34" cy="15" r="2.1"/></g>`;
    }
    return `<g transform="translate(${x} ${top})"><path d="M15 30C10 30 10 23 16 22C23 21 26 30 21 36C16 42 4 41 4 31C4 21 14 15 19 9C24 2 23 -12 18 -13C13 -14 11 -2 12.5 8L15.5 50C15.5 56 8 57 7.5 52" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="9.5" cy="51.5" r="3.2"/></g>`;
  }
  function accSvg(a, x, y) {
    if (a === 1) return `<path d="M${f1(x - 2.2)} ${f1(y - 8)}v17M${f1(x + 2.2)} ${f1(y - 9)}v17" fill="none" stroke-width="1.2"/><path d="M${f1(x - 5)} ${f1(y - 1.5)}l10 -3M${f1(x - 5)} ${f1(y + 4.5)}l10 -3" fill="none" stroke-width="2.6"/>`;
    if (a === -1) return `<path d="M${f1(x - 3)} ${f1(y - 13)}V${f1(y + 4)}C${f1(x + 1)} ${f1(y + 1)} ${f1(x + 6)} ${f1(y - 1)} ${f1(x + 5)} ${f1(y - 4)}C${f1(x + 4)} ${f1(y - 7)} ${f1(x)} ${f1(y - 5)} ${f1(x - 3)} ${f1(y - 2)}" fill="none" stroke-width="1.5"/>`;
    if (a === 0) return `<path d="M${f1(x - 2.5)} ${f1(y - 11)}V${f1(y + 4)}M${f1(x + 2.5)} ${f1(y - 4)}V${f1(y + 11)}" fill="none" stroke-width="1.2"/><path d="M${f1(x - 2.5)} ${f1(y - 1)}L${f1(x + 2.5)} ${f1(y - 3)}M${f1(x - 2.5)} ${f1(y + 5)}L${f1(x + 2.5)} ${f1(y + 3)}" fill="none" stroke-width="2.4"/>`;
    if (a === 2) return `<path d="M${f1(x - 3.5)} ${f1(y - 3.5)}l7 7M${f1(x + 3.5)} ${f1(y - 3.5)}l-7 7" fill="none" stroke-width="2"/>`;
    if (a === -2) return accSvg(-1, x - 3, y) + accSvg(-1, x + 3, y);
    return "";
  }
  function restSvg(b, x, top) {
    const m = top + 2 * SP;
    if (b === 4) return `<rect x="${f1(x - 6)}" y="${top + SP}" width="12" height="5"/>`;
    if (b === 2) return `<rect x="${f1(x - 6)}" y="${m - 5}" width="12" height="5"/>`;
    if (b === 1) return `<path d="M${f1(x - 2)} ${m - 15}L${f1(x + 4)} ${m - 8}L${f1(x - 1)} ${m - 1}L${f1(x + 4)} ${m + 6}C${f1(x - 3)} ${m + 3} ${f1(x - 4)} ${m + 10} ${f1(x + 1)} ${m + 13}" fill="none" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
    const eighth = (y0) => `<circle cx="${f1(x - 2)}" cy="${y0}" r="2.6"/><path d="M${f1(x - 2)} ${y0 + 1}C${f1(x + 1)} ${y0 + 2} ${f1(x + 4)} ${y0} ${f1(x + 5)} ${y0 - 2}" fill="none" stroke-width="1.6"/>`;
    if (b === 0.5) return eighth(m - 4) + `<path d="M${f1(x + 5)} ${m - 6}L${f1(x)} ${m + 11}" fill="none" stroke-width="1.6"/>`;
    return eighth(m - 4) + eighth(m + 3) + `<path d="M${f1(x + 5)} ${m - 6}L${f1(x - 1)} ${m + 16}" fill="none" stroke-width="1.6"/>`;
  }

  // Una figura suelta (para los botones del editor): d en negras; rest = silencio.
  T.figure = function (d, rest) {
    const di = T.durInfo(d), x = 11, y = 34;
    let g = "";
    if (rest) g = restSvg(di.b, x, 2);
    else {
      if (di.b === 4) g += `<ellipse cx="${x}" cy="${y}" rx="6.6" ry="4.4" fill="none" stroke-width="2.4" transform="rotate(-15 ${x} ${y})"/>`;
      else if (di.b === 2) g += `<ellipse cx="${x}" cy="${y}" rx="5.6" ry="3.7" fill="none" stroke-width="1.9" transform="rotate(-22 ${x} ${y})"/>`;
      else g += `<ellipse cx="${x}" cy="${y}" rx="6" ry="4.3" stroke="none" transform="rotate(-22 ${x} ${y})"/>`;
      if (di.b < 4) g += `<line x1="${x + 5.5}" x2="${x + 5.5}" y1="${y - 1}" y2="${y - 30}" stroke-width="1.3"/>`;
      for (let k = 0; k < (di.b === 0.5 ? 1 : di.b === 0.25 ? 2 : 0); k++) g += `<path d="M${x + 5.5} ${y - 30 + k * 8}C${x + 6.5} ${y - 22 + k * 8} ${x + 16.5} ${y - 19 + k * 8} ${x + 12.5} ${y - 6 + k * 8}" fill="none" stroke-width="2"/>`;
    }
    if (di.dot) g += `<circle cx="${x + 11}" cy="${rest ? 17 : y}" r="1.9" stroke="none"/>`;
    return `<svg class="fig" viewBox="0 0 28 44" width="20" height="32" fill="currentColor" stroke="currentColor" aria-hidden="true">${g}</svg>`;
  };

  // svg de una partitura. opt: width (ancho máximo del renglón), zoom, names (nombre debajo de cada nota),
  // marks { i: "hl" | "ok" | "bad" | "sel" }, cls, full (renglones de ancho completo), minWidth.
  T.svg = function (score, opt = {}) {
    const L = T.layout(score, opt);
    const { clef, ks, meas, bottom, topStep, mid } = L;
    const yOf = (s, step) => s.top + (topStep - step) * SP / 2;
    let out = "";
    L.systems.forEach((s, si) => {
      for (let k = 0; k < 5; k++) out += `<line x1="0" x2="${s.w}" y1="${s.top + k * SP}" y2="${s.top + k * SP}" stroke-width="1" opacity=".55"/>`;
      out += `<line x1="0.5" x2="0.5" y1="${s.top}" y2="${s.top + 4 * SP}" stroke-width="1" opacity=".55"/>`;
      out += clefSvg(clef, clef === "f" ? 4 : 6, s.top);
      let x = 44;
      if (ks) {
        const pos = (ks > 0 ? KS.sharp : KS.flat).slice(0, Math.abs(ks));
        for (const st of pos) { out += accSvg(ks > 0 ? 1 : -1, x + 4, yOf(s, clef === "f" ? st - 14 : st)); x += 9; }
        x += 6;
      }
      if (s.first && meas) {
        const [a, b] = score.time.split("/");
        out += `<g font-family="Nunito, system-ui, sans-serif" font-weight="900" font-size="21" text-anchor="middle" stroke="none"><text x="${x + 10}" y="${s.top + 18}">${a}</text><text x="${x + 10}" y="${s.top + 38}">${b}</text></g>`;
      }
      for (const el of s.items) {
        if (el.type === "bar") {
          if (el.end) out += `<line x1="${el.x - 3}" x2="${el.x - 3}" y1="${s.top}" y2="${s.top + 4 * SP}" stroke-width="1.2"/><rect x="${el.x}" y="${s.top}" width="3.5" height="${4 * SP}" stroke="none"/>`;
          else out += `<line x1="${el.x}" x2="${el.x}" y1="${s.top}" y2="${s.top + 4 * SP}" stroke-width="1.2"/>`;
          continue;
        }
        const { cx, di, sp, acc, i } = el, mark = opt.marks && opt.marks[i];
        let g = `<rect x="${f1(cx - 13)}" y="${s.y0}" width="26" height="${L.sysH}" fill="transparent" stroke="none"/>`;
        if (!sp) {
          g += restSvg(di.b, cx, s.top);
          if (di.dot) g += `<circle cx="${f1(cx + 10)}" cy="${s.top + 15}" r="1.9" stroke="none"/>`;
        } else {
          const y = yOf(s, sp.step);
          for (let ls = bottom - 2; ls >= sp.step; ls -= 2) out += `<line x1="${f1(cx - 10)}" x2="${f1(cx + 10)}" y1="${yOf(s, ls)}" y2="${yOf(s, ls)}" stroke-width="1.2" opacity=".8"/>`;
          for (let ls = topStep + 2; ls <= sp.step; ls += 2) out += `<line x1="${f1(cx - 10)}" x2="${f1(cx + 10)}" y1="${yOf(s, ls)}" y2="${yOf(s, ls)}" stroke-width="1.2" opacity=".8"/>`;
          if (acc != null) g += accSvg(acc, cx - 15, y);
          if (di.b === 4) g += `<ellipse cx="${cx}" cy="${y}" rx="6.6" ry="4.4" fill="none" stroke-width="2.4" transform="rotate(-15 ${cx} ${y})"/>`;
          else if (di.b === 2) g += `<ellipse cx="${cx}" cy="${y}" rx="5.6" ry="3.7" fill="none" stroke-width="1.9" transform="rotate(-22 ${cx} ${y})"/>`;
          else g += `<ellipse cx="${cx}" cy="${y}" rx="6" ry="4.3" stroke="none" transform="rotate(-22 ${cx} ${y})"/>`;
          if (di.b < 4) {
            const up = sp.step < mid, len = Math.max(34, Math.abs(y - yOf(s, mid)));
            const sx = f1(up ? cx + 5.5 : cx - 5.5), y2 = f1(up ? y - len : y + len);
            g += `<line x1="${sx}" x2="${sx}" y1="${f1(up ? y - 1 : y + 1)}" y2="${y2}" stroke-width="1.3"/>`;
            const flags = di.b === 0.5 ? 1 : di.b === 0.25 ? 2 : 0;
            for (let k = 0; k < flags; k++) {
              const fy = up ? y2 + k * 8 : y2 - k * 8, sg = up ? 1 : -1;
              g += `<path d="M${sx} ${f1(fy)}C${f1(+sx + 1)} ${f1(fy + 8 * sg)} ${f1(+sx + 11)} ${f1(fy + 11 * sg)} ${f1(+sx + 7)} ${f1(fy + 24 * sg)}" fill="none" stroke-width="2"/>`;
            }
          }
          if (di.dot) g += `<circle cx="${f1(cx + 11)}" cy="${(sp.step - bottom) % 2 === 0 ? y - 5 : y}" r="1.9" stroke="none"/>`;
          if (opt.names) g += `<text x="${cx}" y="${s.y0 + L.sysH - 6}" font-size="10" font-weight="800" text-anchor="middle" stroke="none" opacity=".75" font-family="Nunito, system-ui, sans-serif">${M.stepName(sp.step, sp.alt)}</text>`;
        }
        out += `<g class="nh${mark ? " " + mark : ""}" data-i="${i}">${g}</g>`;
      }
      if (!meas && !opt.open && si === L.systems.length - 1 && opt.endBar) out += `<line x1="${s.w - 1}" x2="${s.w - 1}" y1="${s.top}" y2="${s.top + 4 * SP}" stroke-width="1.2"/>`;
    });
    const z = opt.zoom || 1.6;
    return `<svg class="staff ${opt.cls || ""}" viewBox="0 0 ${L.width} ${L.height}" style="max-width:${Math.round(L.width * z)}px" fill="currentColor" stroke="currentColor" role="img" aria-label="Pentagrama">${out}</svg>`;
  };
})(typeof window !== "undefined" ? window : globalThis);
