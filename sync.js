// musilingo · sincronización entre dispositivos con login de Google.
// Usa el proyecto de Firebase de efecen (efecen-46bfd), que ya tiene el login con Google activo y santiagososa.com.ar
// autorizado. El progreso vive en Firestore en musilingo/{uid}; las reglas están en el repo de efecen (firestore.rules).
// Cada sincronización baja lo remoto, lo combina con lo local (M.store.merge, que no pierde nada) y sube el resultado.
// Si este módulo no carga (por ejemplo, sin internet), la app funciona igual: solo falta la cuenta.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// configuración pública (no es secreta: el acceso lo controlan las reglas de Firestore)
const firebaseConfig = {
  apiKey: "AIzaSyBsvH3PCOiwAMt14ob9fk6yqsgrm11_PY4",
  authDomain: "efecen-46bfd.firebaseapp.com",
  projectId: "efecen-46bfd",
  storageBucket: "efecen-46bfd.firebasestorage.app",
  messagingSenderId: "747552107375",
  appId: "1:747552107375:web:43b62755c914888536969a"
};

const M = window.Musi;
const fb = initializeApp(firebaseConfig, "musilingo");
const auth = getAuth(fb);
auth.languageCode = "es";
const db = getFirestore(fb);

// ganchos que pone index.html: { get(): estado, apply(remoto), save(), changed() }
const H = () => M.syncHooks;
const Y = M.sync = { user: null, ready: false, state: "off", error: null };
const notify = () => H() && H().changed();
const ref = () => doc(db, "musilingo", Y.user.uid);

Y.signIn = async () => {
  Y.error = null; Y.state = "busy"; notify();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try { await signInWithPopup(auth, provider); }
  catch (e) {
    // si el navegador no deja abrir ventanas (algunas apps instaladas), se entra por redirección
    if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/cancelled-popup-request"].includes(e.code)) { await signInWithRedirect(auth, provider); return; }
    Y.state = "off";
    if (e.code !== "auth/popup-closed-by-user") { Y.state = "error"; Y.error = "No se pudo entrar: " + (e.code || e.message); }
    notify();
  }
};
Y.signOut = async () => {
  if (timer) { clearTimeout(timer); timer = null; await Y.now(); }
  await signOut(auth);
};

let running = null, again = false, timer = null;
Y.now = async function () {
  if (!Y.user || !H()) return false;
  if (running) { again = true; return running; }
  clearTimeout(timer); timer = null;
  running = (async () => {
    Y.state = "busy"; notify();
    try {
      if (!navigator.onLine) throw new Error("offline");
      const snap = await getDoc(ref());
      if (snap.exists()) {
        let remote = null;
        try { remote = JSON.parse(snap.data().data); } catch (e) { /* dato roto: se pisa con lo local */ }
        if (M.store.valid(remote)) H().apply(remote);
      }
      const S = H().get();
      await setDoc(ref(), { data: JSON.stringify(M.store.exportable(S)), updatedAt: serverTimestamp(), app: "musilingo" });
      S.sync = { at: Date.now() };
      H().save();
      Y.state = "ok"; Y.error = null;
      return true;
    } catch (e) {
      Y.state = e.message === "offline" || !navigator.onLine ? "offline" : "error";
      Y.error = e.code || e.message;
      return false;
    } finally {
      running = null; notify();
      if (again) { again = false; Y.soon(500); }
    }
  })();
  return running;
};
// después de un cambio: espera un poco para juntar varios
Y.soon = (ms = 3000) => { if (!Y.user) return; clearTimeout(timer); timer = setTimeout(() => Y.now(), ms); };

getRedirectResult(auth).catch(e => { Y.state = "error"; Y.error = "No se pudo entrar: " + (e.code || e.message); notify(); });
onAuthStateChanged(auth, u => {
  Y.user = u ? { uid: u.uid, name: u.displayName || "", email: u.email || "", photo: u.photoURL || "" } : null;
  Y.ready = true;
  if (Y.user) Y.now(); else { Y.state = "off"; notify(); }
});
// al volver a la app se sincroniza; al irse, se sube lo pendiente
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") Y.now();
  else if (timer) Y.now();
});
window.addEventListener("online", () => Y.now());
notify();
