/* Trino, el gatito de musilingo: devuelve el SVG como texto (no toca el DOM, lo usa también tools/make_icons.mjs).
   mood: "happy" (corchea que se balancea y cola que se mueve), "sing" (boca abierta, cabeza que se mueve y corcheas
   que salen volando) o "sad" (cejas caídas, sin corchea). opt.note: color de la corchea; opt.still: sin animación. */
(function (M) {
  "use strict";
  const C = { fur: "#FFA552", dark: "#E57F2E", light: "#FFE3C2", pink: "#FF8FA3", nose: "#FF6F8A", ink: "#1E1B3A", mouth: "#B8333A" };

  // corchea: cabeza inclinada, plica y corchete; (x, y) es el centro de la cabeza
  function eighth(x, y, s, color) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <ellipse cx="0" cy="0" rx="5.6" ry="4.1" transform="rotate(-22)" fill="${color}"/>
      <path d="M4.6 -1.6V-19.5" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M4.6 -19.5c.6 4.6 7.4 6.2 6.6 13.6" stroke="${color}" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;
  }
  const eye = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff"/><circle cx="${x + 1}" cy="${y + 1}" r="4.4" fill="${C.ink}"/><circle cx="${x + 2.6}" cy="${y - .4}" r="1.5" fill="#fff"/>`;

  M.trino = function (mood = "happy", cls = "", opt = {}) {
    const note = opt.note || "var(--primary)";
    const sad = mood === "sad", sing = mood === "sing";
    const eyes = `<g class="eye">${eye(39, 44)}${eye(61, 44)}</g>` + (sad
      ? `<path d="M32 35l11 -3M68 35l-11 -3" stroke="${C.dark}" stroke-width="2.6" stroke-linecap="round"/>` : "");
    const mouth = sing
      ? `<ellipse cx="50" cy="61" rx="5" ry="6" fill="${C.mouth}"/><ellipse cx="50" cy="64" rx="3" ry="2.4" fill="${C.pink}"/>`
      : sad
        ? `<path d="M44 62q6 -4 12 0" stroke="${C.ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
        : `<path d="M44 57.5q3 3.5 6 0q3 3.5 6 0" stroke="${C.ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    const notes = sad ? "" : sing && !opt.still
      ? `<g class="tn tn-fly">${eighth(86, 30, 1, note)}</g><g class="tn tn-fly tn-2">${eighth(86, 30, .8, note)}</g>`
      : `<g class="tn tn-sway">${eighth(88, 22, 1, note)}</g>`;
    return `<svg class="trino ${opt.still ? "" : "t-" + mood} ${cls}" viewBox="0 0 100 100" aria-hidden="true">
    <ellipse cx="50" cy="94" rx="24" ry="3.6" fill="currentColor" opacity=".08"/>
    <path class="tail" d="M68 84Q90 84 88 64Q87 54 79 56" stroke="${C.dark}" stroke-width="7" fill="none" stroke-linecap="round"/>
    <ellipse cx="50" cy="75" rx="22" ry="17" fill="${C.fur}"/><ellipse cx="50" cy="79" rx="12" ry="10" fill="${C.light}"/>
    <ellipse cx="41" cy="90" rx="6" ry="4" fill="${C.light}"/><ellipse cx="59" cy="90" rx="6" ry="4" fill="${C.light}"/>
    <g class="tb">
      <path d="M25 38L27 12L47 27Z" fill="${C.fur}"/><path d="M75 38L73 12L53 27Z" fill="${C.fur}"/>
      <path d="M30 31L31 19L41 27Z" fill="${C.pink}"/><path d="M70 31L69 19L59 27Z" fill="${C.pink}"/>
      <ellipse cx="50" cy="46" rx="28" ry="23" fill="${C.fur}"/>
      <path d="M50 24v7M43 25l1.5 6M57 25l-1.5 6" stroke="${C.dark}" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="50" cy="56" rx="11" ry="8" fill="${C.light}"/>
      ${eyes}<path d="M47.5 51.5h5L50 54.5Z" fill="${C.nose}"/>${mouth}
      <path d="M25 52l-9 -2M25 56l-9 2M75 52l9 -2M75 56l9 2" stroke="${C.dark}" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="31" cy="54" rx="4" ry="2.8" fill="${C.pink}" opacity=".6"/><ellipse cx="69" cy="54" rx="4" ry="2.8" fill="${C.pink}" opacity=".6"/>
    </g>${notes}</svg>`;
  };
})(typeof window !== "undefined" ? window.Musi : globalThis.Musi);
