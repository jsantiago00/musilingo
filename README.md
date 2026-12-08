# musilingo

PWA tipo Duolingo para **entrenar el oído musical** en sesiones de 5-10 minutos por día: altura, intervalos, grados de la escala (do móvil), acordes, escalas y modos, armonía de oído, dictado melódico, canto con micrófono y lectura y escritura en el pentagrama (con un editor para escribir melodías y escucharlas). Funciona offline, se instala en el celu y guarda el progreso en el navegador. La mascota es **Trino**, un gatito con una corchea.

**En línea:** https://santiagososa.com.ar/musilingo/ · El progreso se sincroniza entre dispositivos entrando con Google (Ajustes → Tu cuenta).

Todo el sonido se sintetiza con Web Audio (piano, sonido suave y guitarra por Karplus-Strong): no hay muestras de audio.

## Correrla local

Cualquier servidor estático sirve (el service worker y el micrófono no andan con `file://`):

```sh
python -m http.server 4173
# abrir http://127.0.0.1:4173
```

Para usar el micrófono desde el celu hace falta **https** (por ejemplo, GitHub Pages).

## Estructura

```
index.html            la UI y el CSS (<script id="app-script">)
engine.js             motor: teoría musical, generadores de ejercicios, detector de altura (YIN), progreso y estado
trino.js              Trino, la mascota, en SVG (con la corchea animada)
staff.js              dibuja partituras en SVG (claves, armaduras, figuras, silencios, alteraciones)
audio.js              síntesis (Web Audio) y micrófono
sync.js               login con Google y sincronización (Firebase, proyecto musilingo-jss)
firestore.rules       reglas de Firestore
content/curso.js      el curso: unidades → lecciones (teoría + ejercicios), solo datos
service-worker.js     precache offline (stale-while-revalidate)
manifest.json         PWA
assets/               fuente Nunito, íconos, Trino
tests/run-tests.mjs   tests del motor y del curso
tools/make_icons.mjs  regenera el favicon y los PNG de la PWA desde trino.js (usa Edge o Chrome)
```

## Tests

```sh
node tests/run-tests.mjs        # 200 instancias por lección
node tests/run-tests.mjs 20     # pasada rápida
```

Cada pregunta generada se verifica **desde lo que suena**; las del pentagrama, además, leyendo lo dibujado (posición, armadura y accidentes): se recalcula el intervalo, el acorde, la escala, el grado o la progresión a partir de las notas de los eventos de audio, y se compara con la respuesta. El detector de altura se prueba con señales sintéticas (con armónicos, fundamental débil y ruido).

## Cómo agregar contenido

Ver [CLAUDE.md](CLAUDE.md).
