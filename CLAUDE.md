# musilingo: guía para continuar el trabajo

**musilingo** es una PWA estilo Duolingo para entrenar el oído musical (audioperceptiva): escuchar, reconocer intervalos, grados, acordes, escalas y progresiones, escribir melodías de oído y cantar afinado. Es la hermana de **efecen** (`jsantiago00/efecen`) y sigue sus convenciones: HTML, CSS y JS vanilla, sin build, todo en localStorage, texto en español rioplatense (voseo). La mascota es **Trino**, un canario (ids y archivos: `trino`).

## Estructura

| Archivo | Qué es |
|---|---|
| `engine.js` | `window.Musi` (`M`): RNG con semilla, teoría (`INTERVALS`, `CHORDS`, `SCALES`, `ROMAN`, `PROGRESSIONS`, `noteName` con armadura, `spellInterval`), voicings, eventos de audio, **generadores** (`M.gens`), `questionFor` (repaso), `detectPitch` (YIN), estado (`M.store`, `record`, `addXp`, `finishLesson`, `weakItems`, `topConfusions`). No toca DOM ni audio: lo cargan los tests. |
| `audio.js` | `M.audio` (`A`): síntesis con Web Audio (`piano`, `suave`, `guitarra`), `A.play(eventos)`, `A.note`, `A.sfx`, y el micrófono (`A.mic.start/read/stop`). |
| `content/curso.js` | `M.registerCourse({ units })`: unidades → lecciones con `intro` (HTML) y `ex` (lista de `{ gen, p, w }`). |
| `index.html` | UI: router por hash (`#/`, `#/leccion/id`, `#/jugar`, `#/fin`, `#/practicar[/tipo]`, `#/herramientas[/tab]`, `#/progreso`, `#/ajustes`), sesión (`SES`), canto, gimnasio (`GYM`), herramientas, progreso y ajustes. |
| `sync.js` | `M.sync` (módulo ES, SDK de Firebase desde gstatic): login con Google y sincronización entre dispositivos. Ver «Sincronización». |
| `firestore.rules`, `firebase.json`, `.firebaserc` | Reglas de Firestore del proyecto `musilingo-jss` (`firebase deploy --only firestore:rules`). |
| `service-worker.js` | `CACHE` y `CONTENT`. **Subí `CACHE` (`musilingo-vN`) en cada cambio publicado.** Todo archivo nuevo de `content/` va en `CONTENT` (lo verifica un test). |

## Eventos de audio

Un evento es `{ t, midi, dur, vel }` (segundos a tempo 1; `midi` 60 = Do4, puede ser fraccionario para cents). Helpers: `M.seq`, `M.block`, `M.shift`, `M.endOf`, `M.cadence(tonicPc)`, `M.progressionEvents`, `M.chordEventsQ`, `M.scaleEvents`, `M.intervalEvents`.

## Generadores

`M.gens[nombre](r, p, ctx)` devuelve una pregunta:

- `kind`: `choice` (opciones), `melody` (dictado con botones de do móvil) o `sing` (micrófono, compara con `target`).
- `cat` e `item`: la categoría (`int`, `deg`, `ch`, `sc`, `cd`, `pr`, `mel`, `hilo`, `same`, `sing`) y el ítem que se registra en `S.stats` (por ejemplo `int:M3:asc`, `deg:4`, `ch:dim7`).
- `play` (lo que suena), `replay` y `context` (opcionales: solo la nota o el acorde y la cadencia), `options`, `answer`, `explain`, y `optPlay` (`{ idOpción: eventos }`: así la app deja comparar lo elegido con lo correcto y anota la confusión).
- `p.set` es la lista de ítems; `p.force` pide uno puntual (lo usa el repaso). Sin `force`, `pickItem` elige con peso según lo que más fallás (`ctx.stats`).

Generadores actuales: `hilo`, `same`, `interval`, `degree`, `chord`, `scale`, `chordDeg`, `progression`, `melody`, `singNote`, `singInterval`, `singDegree`.

## Cómo se agrega una lección

En `content/curso.js`, dentro de una unidad:

```js
{ id: "i2-8", title: "…", n: 10, sing?: true,
  intro: `<p>… ${pl("int:M6:asc", "6ª mayor")} …</p>`,
  ex: [{ gen: "interval", p: { set: ["M6", "m6"], dir: ["asc"] }, w: 1 }] }
```

Los ejemplos de la teoría usan `pl(spec, texto)`; `spec`: `int:ID:dir`, `ch:q`, `cha:q` (arpegiado), `sc:id`, `cad`, `deg:n`, `cd:RN`, `pr:id`, `n:60,64,67`. El test verifica que cada spec apunte a algo que existe.

## Verificación (obligatoria)

`node tests/run-tests.mjs` (200 instancias por lección; `20` para una pasada rápida) tiene que terminar en `… chequeos, 0 fallas`. Cada pregunta se verifica **desde lo que suena**: el test recalcula el intervalo, el acorde, la escala, el grado o la progresión a partir de las notas de `play` (la tonalidad sale del bajo de la cadencia) y lo compara con `answer`. Si agregás un generador nuevo, sumale su verificación en `verify()` de `tests/run-tests.mjs`.

Para ver la UI: `python -m http.server 4173` y abrir `http://127.0.0.1:4173/`. En la consola, `musilingoDebug.preview("interval", { set: ["M3", "P5"] }, 7)` muestra una pregunta.

## Publicación

- **En línea:** https://santiagososa.com.ar/musilingo/ (GitHub Pages del repo `jsantiago00/musilingo`, rama `main`, raíz; el dominio es el de la página personal del usuario). HTTPS forzado: lo necesita el micrófono.
- **Para publicar:** tests en verde, subí `CACHE` en `service-worker.js` y `git push`. Pages se actualiza solo en uno o dos minutos.

## Sincronización

- **Proyecto de Firebase:** `musilingo-jss` (app web `musilingo-web`, Firestore en `southamerica-east1`). Se creó el 7/12/2026 borrando el proyecto `estudiantes-f678f`, que no usaba ninguna app (el plan gratis permite 10 proyectos).
- **Login con Google**, como efecen. El usuario lo activó en la consola el 8/12/2026, porque por API exige facturación. `santiagososa.com.ar` está en los dominios autorizados. El progreso vive en `users/{uid}`, con los campos `data` (JSON en texto, menos de 900 kB), `app == "musilingo"` y `updatedAt`. Solo el dueño lee y escribe.
- **Sin internet** el módulo no carga (importa el SDK de gstatic) y la app funciona igual, sin la tarjeta de cuenta.
- **Antes** (7/12/2026) hubo una sincronización por link secreto (`sync/{código}`, sin login). `migrate` descarta el código viejo y `#/vincular/…` manda a Ajustes.
- **Cada sincronización:** baja lo remoto, lo combina con lo local (`M.store.merge`) y sube el resultado. Corre al entrar (`onAuthStateChanged`), al volver a la app (`visibilitychange`, y al irse sube lo pendiente), al recuperar internet y 3 s después de cada `save()`.
- **`M.store.merge`** es idempotente y no depende del orden (tiene tests):
  - el XP va por dispositivo (`devDays[dev][fecha]`), y `xp`, `days`, `lastActive` y la racha se recalculan desde ahí (`recount`);
  - de las lecciones queda el máximo de estrellas, de mejor resultado y de intentos;
  - de cada estadística queda la del dispositivo con más respuestas;
  - las confusiones se combinan con el máximo.
  - Los ajustes, `dev` y `sync` son de cada dispositivo. **Si cambia el estado guardado, actualizá `migrate`, `merge` y sus tests.**

## Decisiones

- **Do móvil** para grados y dictado (la tónica siempre es Do), con número de grado al lado.
- **Las notas** se escriben según la armadura cuando hay tonalidad (`noteName(m, oct, keyPc)`), y los intervalos se deletrean por letras (`spellInterval`: la 3ª menor de La♭ es Do♭).
- **Canto:** se escucha después de que termina la nota de referencia (sonido `suave`, que es una voz sintética con la serie armónica completa: con un timbre casi senoidal las notas graves sonaban ambiguas en parlantes chicos) para no detectar el parlante; vale ±35 cents sostenido 0,8 s; por defecto se acepta otra octava (ajuste `octaveFree`).
- **Errores:** en las lecciones, lo que fallás vuelve al final una vez; las estrellas salen de los primeros intentos.
- **Canciones de referencia** de intervalos: solo el título, como ayuda memoria (no se reproducen melodías con derechos).
