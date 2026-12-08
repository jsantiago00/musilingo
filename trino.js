/* Trino, el canario de musilingo: devuelve el SVG como texto (no toca el DOM, lo usa también tools/make_icons.mjs).
   mood: "happy" (corchea que se balancea), "sing" (pico abierto, cabeza que se mueve y corcheas que salen del pico)
   o "sad" (ojo cerrado, sin corchea). opt.note: color de la corchea; opt.still: sin clases de animación. */
(function (M) {
  "use strict";
  const C = { body: "#FFC83D", top: "#FFD966", belly: "#FFEBB0", wing: "#F2A71B", wingD: "#D98E0B", beak: "#FF8A1F", beakD: "#E36E0A", ink: "#1E1B3A", cheek: "#FF8FA3" };

  // corchea: cabeza inclinada, plica y corchete; (x, y) es el centro de la cabeza
  function eighth(x, y, s, color) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <ellipse cx="0" cy="0" rx="5.6" ry="4.1" transform="rotate(-22)" fill="${color}"/>
      <path d="M4.6 -1.6V-19.5" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M4.6 -19.5c.6 4.6 7.4 6.2 6.6 13.6" stroke="${color}" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;
  }

  M.trino = function (mood = "happy", cls = "", opt = {}) {
    const note = opt.note || "var(--primary)";
    const sad = mood === "sad", sing = mood === "sing";
    const eye = sad
      ? `<path d="M55 52q6 -5 12 0" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M54 41l10 -3" stroke="${C.wingD}" stroke-width="2.6" stroke-linecap="round"/>`
      : `<g class="eye"><circle cx="61" cy="47" r="8.6" fill="#fff"/><circle cx="63" cy="48" r="5.4" fill="${C.ink}"/><circle cx="64.8" cy="46" r="1.9" fill="#fff"/></g>`;
    const beak = sing
      ? `<path d="M74 50.5Q85 47 92 52L76 55.5Z" fill="${C.beak}"/><path d="M76 55.5L91 57Q86 63.5 75 61.5Z" fill="${C.beakD}"/><path d="M77 55.5L89 56.6Q85 58.2 77 58Z" fill="#B8333A"/>`
      : sad
        ? `<path d="M74 53Q85 54 89 59Q83 62 74 61Z" fill="${C.beak}"/>`
        : `<path d="M74 51Q86 50 91 55.5Q85 61 74 61Z" fill="${C.beak}"/><path d="M75 56.2Q83 56.5 90 55.6" stroke="${C.beakD}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    const notes = sad ? "" : sing && !opt.still
      ? `<g class="tn tn-fly">${eighth(84, 30, 1, note)}</g><g class="tn tn-fly tn-2">${eighth(84, 30, .8, note)}</g>`
      : `<g class="tn tn-sway">${eighth(84, 30, 1, note)}</g>`;
    return `<svg class="trino ${opt.still ? "" : "t-" + mood} ${cls}" viewBox="0 0 100 100" aria-hidden="true">
    <ellipse cx="47" cy="94" rx="24" ry="3.6" fill="currentColor" opacity=".08"/>
    <path d="M41 83v8M54 83v8M36.5 91.5h9M49.5 91.5h9" stroke="${C.beakD}" stroke-width="3.2" stroke-linecap="round"/>
    <g class="tb">
      <path d="M22 66Q10 66 5 76Q14 77 24 72Z" fill="${C.wingD}"/><path d="M23 71Q13 75 10 84Q19 82 26 75Z" fill="${C.wing}"/>
      <path d="M47 31Q66 30 76 46Q82 62 74 76Q63 88 44 87Q23 85 17 68Q14 50 26 39Q35 31 47 31Z" fill="${C.body}"/>
      <path d="M30 41Q44 32 60 36Q50 40 38 47Q31 50 30 41Z" fill="${C.top}" opacity=".8"/>
      <ellipse cx="55" cy="72" rx="18" ry="12.5" fill="${C.belly}"/>
      <path d="M43 36Q38 25 45 17Q47 25 51 29Q51 18 59 13Q57 22 58 29Q62 22 70 22Q64 27 62 36Z" fill="${C.wing}"/>
      <path d="M21 58Q32 45 47 56Q46 71 33 75Q23 72 21 58Z" fill="${C.wing}"/>
      <path d="M27 62Q34 57 41 61M29 68Q35 64 41 67" stroke="${C.wingD}" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${eye}<ellipse cx="68" cy="60" rx="4.6" ry="3.4" fill="${C.cheek}" opacity=".55"/>${beak}
    </g>${notes}</svg>`;
  };
})(typeof window !== "undefined" ? window.Musi : globalThis.Musi);
