/* musilingo · sincronización entre dispositivos, sin cuenta.
   El progreso vive en Firestore (proyecto musilingo-jss) en sync/{código}: el código es secreto (32 caracteres
   base32) y viaja en un link. Se habla con la API REST de Firestore (sin SDK); las reglas están en firestore.rules.
   Cada sincronización baja lo remoto, lo combina con lo local (M.store.merge, que no pierde nada) y sube el resultado. */
(function () {
  "use strict";
  const M = window.Musi;
  const CFG = { projectId: "musilingo-jss", apiKey: "AIzaSyDE2YOXRXbNvs0GV59AJFEZXMJ2w7vTAng" };
  const BASE = `https://firestore.googleapis.com/v1/projects/${CFG.projectId}/databases/(default)/documents/sync/`;
  const Y = M.sync = { state: "off", error: null, at: null, hooks: null };
  Y.validCode = c => /^[a-z2-7]{32}$/.test(c || "");
  Y.newCode = () => M.newId(32);
  Y.linkFor = code => `${location.origin}${location.pathname}#/vincular/${code}`;

  async function pull(code) {
    const r = await fetch(`${BASE}${code}?key=${CFG.apiKey}`, { cache: "no-store" });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`No pude leer (${r.status})`);
    const j = await r.json();
    try { return JSON.parse(j.fields.data.stringValue); } catch (e) { return null; }
  }
  async function push(code, S) {
    const body = { fields: {
      data: { stringValue: JSON.stringify(M.store.exportable(S)) },
      app: { stringValue: "musilingo" },
      updatedAt: { timestampValue: new Date().toISOString() }
    } };
    const r = await fetch(`${BASE}${code}?key=${CFG.apiKey}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`No pude guardar (${r.status})`);
  }

  // hooks = { get(): estado, apply(remoto): combina el remoto con el estado actual y guarda, changed(): avisa a la UI }
  Y.init = hooks => { Y.hooks = hooks; };
  let running = null, again = false, timer = null;
  Y.now = async function () {
    const S = Y.hooks && Y.hooks.get();
    if (!S || !S.sync || !Y.validCode(S.sync.code)) { Y.state = "off"; return false; }
    if (running) { again = true; return running; }
    running = (async () => {
      Y.state = "busy"; Y.hooks.changed();
      try {
        if (!navigator.onLine) throw new Error("offline");
        const code = S.sync.code;
        // un código recién creado en este dispositivo todavía no existe en la nube: no hace falta bajarlo
        const remote = S.sync.fresh ? null : await pull(code);
        if (remote) Y.hooks.apply(remote); // combina con el estado actual (que puede haber cambiado mientras bajaba)
        const cur = Y.hooks.get();
        await push(code, cur);
        cur.sync.at = Date.now(); Y.at = cur.sync.at; delete cur.sync.fresh;
        Y.hooks.save();
        Y.state = "ok"; Y.error = null;
        return true;
      } catch (e) {
        Y.state = e.message === "offline" ? "offline" : "error"; Y.error = e.message;
        return false;
      } finally {
        running = null; Y.hooks.changed();
        if (again) { again = false; Y.soon(500); }
      }
    })();
    return running;
  };
  // después de un cambio: espera un poco para juntar varios
  Y.soon = (ms = 3000) => { clearTimeout(timer); timer = setTimeout(() => Y.now(), ms); };
  // al volver a la app y al recuperar internet
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") Y.now(); });
  window.addEventListener("online", () => Y.now());

  // ¿existe ya ese código? (para avisar si alguien escribe mal el código)
  Y.exists = async code => !!(await pull(code));
})();
