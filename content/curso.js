/* musilingo · el curso
   Unidades → lecciones. Cada lección tiene una teoría corta (intro, HTML) y una lista de ejercicios:
   { gen, p, w } = generador de engine.js, sus parámetros y su peso.
   En la teoría, <button class="pl" data-play="…"> suena al tocarlo (ver playSpec en index.html):
     int:M3:asc · ch:maj · cha:maj (arpegiado) · sc:major · cad · deg:4 · cd:V · pr:pop · n:60,64,67
   stf("clave;tonalidad;compás;notas[;n]") dibuja un pentagrama que suena al tocarlo (ver M.parseStaff):
     notas "midi:duración" (en negras) o "r:duración" para un silencio; ";n" muestra el nombre de cada nota. */
(function () {
  const M = window.Musi;
  const pl = (spec, label) => `<button class="pl" data-play="${spec}">▶︎ ${label}</button>`;
  const stf = spec => `<button class="stx" data-staff="${spec}" aria-label="Escuchar el pentagrama"></button>`;
  const ASC = ["asc"];

  M.registerCourse({
    units: [
      /* ============ 1 ============ */
      {
        id: "u-altura", title: "Agudo y grave", icon: "hilo", color: "#5B4BDB",
        blurb: "Lo primero: darte cuenta de si una nota sube o baja, y llevar tu voz a una nota.",
        lessons: [
          {
            id: "al-1", title: "¿Sube o baja?", n: 10,
            intro: `<p>La <b>altura</b> es lo que hace que una nota sea aguda (finita, como un pajarito) o grave (gruesa, como un contrabajo). Físicamente es la frecuencia: cuantas más vibraciones por segundo, más aguda.</p>
<p>Escuchá estos pares: ${pl("n:60,67", "sube")} ${pl("n:67,60", "baja")}</p>
<p><b>Truco:</b> cantá por lo bajo las dos notas. Tu garganta «sabe» si tuvo que subir o bajar, aunque el oído todavía dude.</p>`,
            ex: [{ gen: "hilo", p: { min: 3, max: 7 } }]
          },
          {
            id: "pe-1", staff: true, title: "Las líneas", n: 10,
            intro: `<p>El <b>pentagrama</b> son cinco líneas. Funciona como un gráfico: el tiempo va de izquierda a derecha y, cuanto más arriba está una nota, <b>más aguda suena</b>.</p>
<p>La <b>clave de sol</b> dice que la 2ª línea (contando desde abajo) es Sol: fijate que la espiral de la clave se enrosca justo ahí. Es la clave de la mano derecha del piano, de la guitarra, de la voz y de casi todos los instrumentos melódicos.</p>
<p>Las notas sobre las <b>líneas</b>, de abajo hacia arriba, son <b>Mi, Sol, Si, Re, Fa</b>. Tocá el pentagrama para escucharlas:</p>
${stf("g;0;;64:2,67:2,71:2,74:2,77:2;n")}
<p><b>Truco:</b> de una línea a la siguiente se saltea una nota (Mi-<i>fa</i>-Sol-<i>la</i>-Si…). Aprendete «Mi Sol Si Re Fa» de memoria y, para una nota cualquiera, contá desde la línea más cercana.</p>
<p>Para ubicarte, en la app tenés la herramienta <b>Pentagrama</b>: escribís notas con un piano y las ves dibujadas.</p>`,
            ex: [{ gen: "readNote", p: { steps: [30, 32, 34, 36, 38] } }]
          },
          {
            id: "al-2", title: "Diferencias chicas", n: 10,
            intro: `<p>Ahora las notas van a estar cerca: uno o dos <b>semitonos</b>. El semitono es la distancia más chica del piano, de una tecla a la de al lado (contando las negras).</p>
<p>${pl("n:60,61", "un semitono")} ${pl("n:60,62", "dos semitonos (un tono)")}</p>
<p>En «igual o distinto», no te apures: escuchá la primera, retenela en la cabeza y compará.</p>`,
            ex: [{ gen: "hilo", p: { min: 1, max: 2 }, w: 2 }, { gen: "same", p: { cents: [100] }, w: 1 }]
          },
          {
            id: "al-3", title: "Afinación fina", n: 10,
            intro: `<p>Un <b>cent</b> es la centésima parte de un semitono. Cuando alguien canta «un poquito desafinado», suele estar a 20-50 cents de la nota.</p>
<p>${pl("n:60,60.5", "medio semitono (50 cents)")} ${pl("n:60,60.25", "25 cents")}</p>
<p>Entrenar esta diferencia te ayuda a escuchar cuándo tu voz no está justo en la nota.</p>`,
            ex: [{ gen: "same", p: { cents: [50] }, w: 2 }, { gen: "same", p: { cents: [25] }, w: 1 }, { gen: "hilo", p: { min: 1, max: 1 }, w: 1 }]
          },
          {
            id: "pe-2", staff: true, title: "Los espacios", n: 10,
            intro: `<p>Entre las líneas hay cuatro <b>espacios</b>. De abajo hacia arriba: <b>Fa, La, Do, Mi</b>.</p>
${stf("g;0;;65:2,69:2,72:2,76:2;n")}
<p>Si alternás línea y espacio, avanzás de a una nota: es la escala. Del Mi de la 1ª línea al Fa de la 5ª:</p>
${stf("g;0;;64:1,65:1,67:1,69:1,71:1,72:1,74:1,76:1,77:1;n")}
<p><b>Truco:</b> mirá primero si la nota está <i>atravesada</i> por una línea o <i>entre</i> dos. Después contá.</p>`,
            ex: [{ gen: "readNote", p: { steps: [31, 33, 35, 37] }, w: 2 }, { gen: "readNote", p: { steps: [30, 31, 32, 33, 34, 35, 36, 37, 38] }, w: 1 }]
          },
          {
            id: "al-4", title: "Cantá una nota", n: 6, sing: true,
            intro: `<p>Vas a escuchar una nota y la vas a cantar. La app te escucha con el micrófono y te muestra si estás <b>arriba</b> o <b>abajo</b>.</p>
<ul><li>Cantá con una vocal abierta («aaa» o «uuu»), sin vibrato, sostenido.</li>
<li>Si la barra te dice «más arriba», subí de a poco hasta que se ponga verde.</li>
<li>Si estás en la misma nota pero en otra octava, también vale (lo podés cambiar en Ajustes).</li>
<li>Elegí tu registro de voz en <b>Ajustes</b> para que las notas te queden cómodas. Mejor con auriculares.</li></ul>`,
            ex: [{ gen: "singNote" }]
          }
        ]
      },
      /* ============ 2 ============ */
      {
        id: "u-int1", title: "Intervalos I", icon: "int", color: "#1FA866",
        blurb: "La distancia entre dos notas. Es la base de todo: melodías, acordes y escalas.",
        lessons: [
          {
            id: "i1-1", title: "3ª mayor, 5ª y octava", n: 10,
            intro: `<p>Un <b>intervalo</b> es la distancia entre dos notas, contada en semitonos. Cada uno tiene un «color» propio. Arrancamos con tres bien distintos:</p>
<p>${pl("int:M3:asc", "3ª mayor (4 st)")} Alegre, el comienzo de un acorde mayor. Como «<i>Oh when the saints</i>».</p>
<p>${pl("int:P5:asc", "5ª justa (7 st)")} Abierta, «hueca», heroica. Como <i>Star Wars</i> o «<i>Estrellita, ¿dónde estás?</i>» (de «-tre-» a «-lli-»).</p>
<p>${pl("int:P8:asc", "Octava (12 st)")} La misma nota, más aguda. Como «<i>Some-where</i> over the rainbow».</p>
<p><b>Truco:</b> asociá cada intervalo con el comienzo de una canción que sepas de memoria.</p>`,
            ex: [{ gen: "interval", p: { set: ["M3", "P5", "P8"], dir: ASC } }]
          },
          {
            id: "pe-3", staff: true, title: "Líneas adicionales", n: 12,
            intro: `<p>Cuando una nota no entra en el pentagrama, se le agregan <b>líneas adicionales</b> cortitas, solo para ella.</p>
<p>La más importante es el <b>Do central</b> (Do4, el Do del medio del piano): va en la primera línea adicional de abajo. Justo encima está el Re, colgado del pentagrama.</p>
${stf("g;0;;60:2,62:2,64:2;n")}
<p>Para arriba pasa lo mismo: arriba del Fa de la 5ª línea viene Sol (colgado encima) y La (en la primera línea adicional).</p>
${stf("g;0;;77:2,79:2,81:2;n")}`,
            ex: [{ gen: "readNote", p: { steps: [28, 29, 39, 40] }, w: 2 }, { gen: "readNote", p: { steps: [28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40] }, w: 1 }]
          },
          {
            id: "i1-2", title: "Sumamos 2ª mayor y 4ª", n: 10,
            intro: `<p>${pl("int:M2:asc", "2ª mayor (2 st)")} Un paso de escala, como «<i>que los cum</i>-plas feliz».</p>
<p>${pl("int:P4:asc", "4ª justa (5 st)")} Decidida, como un llamado: la marcha nupcial («aquí viene la novia») o la Marsellesa.</p>
<p>Ojo con confundir la 4ª con la 5ª: la 4ª «pide» seguir, la 5ª suena más completa. Comparalas: ${pl("int:P4:asc", "4ª")} ${pl("int:P5:asc", "5ª")}</p>`,
            ex: [{ gen: "interval", p: { set: ["M2", "M3", "P4", "P5", "P8"], dir: ASC } }]
          },
          {
            id: "pe-4", staff: true, title: "Se ve como suena", n: 8,
            intro: `<p>No hace falta nombrar cada nota para seguir una partitura: la melodía <b>se dibuja</b>. Si sube, las notas suben; si salta, se ve el salto; si se repite, queda a la misma altura.</p>
${stf("g;0;;60:1,62:1,64:1,65:1,67:2;n")} ${stf("g;0;;67:1,64:1,60:2;n")}
<p>Vas a escuchar una melodía y elegir cuál de las partituras sonó. Arrancan todas en la misma nota: mirá el <b>dibujo</b> (dónde sube, dónde baja, dónde salta).</p>`,
            ex: [{ gen: "seeHear", p: { len: 3, degs: [0, 1, 2, 3, 4], maxLeap: 2 }, w: 2 }, { gen: "seeHear", p: { len: 4, degs: [0, 1, 2, 3, 4, 5, 6, 7], maxLeap: 2 }, w: 1 }]
          },
          {
            id: "i1-3", title: "Mayores y menores", n: 10,
            intro: `<p>Las 2ª y las 3ª vienen en dos tamaños: <b>menor</b> (un semitono menos) y <b>mayor</b>.</p>
<p>${pl("int:m2:asc", "2ª menor (1 st)")} Tensa, el tema de <i>Tiburón</i>.<br>${pl("int:M2:asc", "2ª mayor (2 st)")} Un paso normal.</p>
<p>${pl("int:m3:asc", "3ª menor (3 st)")} Melancólica: el riff de <i>Smoke on the Water</i>.<br>${pl("int:M3:asc", "3ª mayor (4 st)")} Luminosa.</p>
<p>La diferencia entre la 3ª mayor y la menor es <b>la</b> diferencia entre mayor y menor: entrenala bien.</p>`,
            ex: [{ gen: "interval", p: { set: ["m2", "M2", "m3", "M3"], dir: ASC } }]
          },
          {
            id: "i1-4", title: "Repaso hasta la 5ª", n: 12,
            intro: `<p>Mezclamos todo lo que viste. Si dudás, tocá <b>Repetir</b> todas las veces que quieras: no resta.</p>
<p>Cuando te equivocás, la app te deja escuchar <b>lo que elegiste</b> al lado de <b>lo correcto</b>. Usalo: es la forma más rápida de aprender la diferencia.</p>`,
            ex: [{ gen: "interval", p: { set: ["m2", "M2", "m3", "M3", "P4", "P5", "P8"], dir: ASC } }]
          },
          {
            id: "pe-int", staff: true, title: "Intervalos en el pentagrama", n: 10,
            intro: `<p>En el pentagrama, el <b>número</b> del intervalo se cuenta con las notas, incluyendo las dos puntas: de Do a Mi hay tres (Do, Re, Mi), así que es una 3ª.</p>
<p>Y se ve en el dibujo. <b>2ª</b>: pegadas, una en línea y la otra en el espacio de al lado.</p>
${stf("g;0;;60:2,62:2;n")}
<p><b>3ª</b>: de una línea a la siguiente (o de espacio a espacio).</p>
${stf("g;0;;60:2,64:2;n")}
<p><b>5ª</b>: salteando una línea. <b>Octava</b>: la misma nota, siete posiciones más arriba.</p>
${stf("g;0;;60:2,67:2,60:2,72:2;n")}
<p>La <b>calidad</b> (mayor, menor, justa) no se ve tan fácil: depende de los semitonos y de las alteraciones. Para eso está el oído: mirá el número, escuchá el color y combiná las dos cosas.</p>`,
            ex: [{ gen: "readInterval", p: { set: ["M2", "M3", "P4", "P5", "P8"] } }]
          }
        ]
      },
      /* ============ 3 ============ */
      {
        id: "u-int2", title: "Intervalos II", icon: "mountain", color: "#E0A21B",
        blurb: "Sextas, séptimas, el tritono, intervalos para abajo y a la vez. Y cantarlos.",
        lessons: [
          {
            id: "i2-1", title: "Las sextas", n: 10,
            intro: `<p>${pl("int:M6:asc", "6ª mayor (9 st)")} Dulce, como «<i>My Bon-nie</i>».</p>
<p>${pl("int:m6:asc", "6ª menor (8 st)")} Más dramática, como el salto del arranque de <i>The Entertainer</i>.</p>
<p><b>Truco:</b> la 6ª es una 3ª dada vuelta. Si a la octava le sacás una 3ª menor, queda una 6ª mayor.</p>`,
            ex: [{ gen: "interval", p: { set: ["P5", "m6", "M6", "P8"], dir: ASC } }]
          },
          {
            id: "i2-2", title: "Las séptimas", n: 10,
            intro: `<p>${pl("int:m7:asc", "7ª menor (10 st)")} Bluesera, como <i>Star Trek</i> (la serie original). Es «una octava menos un tono».</p>
<p>${pl("int:M7:asc", "7ª mayor (11 st)")} Muy tensa, casi una octava: está a un semitono de la octava. ${pl("n:60,71,72", "7ª mayor que resuelve en la octava")}</p>
<p><b>Truco:</b> imaginá la octava. Si la nota de arriba «se queda corta» por un tono, es 7ª menor; por un semitono, 7ª mayor.</p>`,
            ex: [{ gen: "interval", p: { set: ["M6", "m7", "M7", "P8"], dir: ASC } }]
          },
          {
            id: "i2-3", title: "El tritono", n: 10,
            intro: `<p>${pl("int:TT:asc", "Tritono (6 st)")} Tres tonos: justo la mitad de la octava. Inestable y «diabólico» (en la Edad Media le decían <i>diabolus in musica</i>). Es el comienzo de <i>Los Simpson</i> y de <i>María</i> (West Side Story).</p>
<p>Queda entre la 4ª y la 5ª: ${pl("int:P4:asc", "4ª")} ${pl("int:TT:asc", "tritono")} ${pl("int:P5:asc", "5ª")}</p>`,
            ex: [{ gen: "interval", p: { set: ["P4", "TT", "P5"], dir: ASC } }]
          },
          {
            id: "pe-6", staff: true, title: "Cuánto dura cada nota", n: 8,
            intro: `<p>La forma de la nota (la <b>figura</b>) dice cuánto dura, contando en <b>pulsos</b> (tiempos):</p>
<p><b>Redonda</b>: 4 tiempos, hueca y sin plica. <b>Blanca</b>: 2 tiempos, hueca con plica. <b>Negra</b>: 1 tiempo, rellena.</p>
${stf("g;0;4/4;67:4,67:2,67:2,67:1,67:1,67:1,67:1")}
<p>El <b>4/4</b> del principio es el compás: 4 negras por compás. Las barras verticales separan los compases.</p>
<p>El <b>puntillo</b> (un puntito al lado) le suma la mitad: la blanca con puntillo dura 3 tiempos. ${stf("g;0;4/4;67:3,67:1,67:1,67:3")}</p>
<p><b>Truco:</b> marcá el pulso con el pie y contá «1, 2, 3, 4» mientras escuchás.</p>`,
            ex: [{ gen: "seeHear", p: { mode: "rhythm", level: "basic" } }]
          },
          {
            id: "i2-4", title: "Todos para arriba", n: 14,
            intro: `<p>Los doce intervalos de la octava, ascendentes. Es un desafío: no pasa nada si fallás. La app recuerda cuáles te cuestan y te los muestra más seguido.</p>
<p>Fijate en <b>Progreso</b> cuáles confundís más.</p>`,
            ex: [{ gen: "interval", p: { set: ["m2", "M2", "m3", "M3", "P4", "TT", "P5", "m6", "M6", "m7", "M7", "P8"], dir: ASC } }]
          },
          {
            id: "i2-5", title: "Para abajo", n: 12,
            intro: `<p>Un intervalo <b>descendente</b> va de la nota aguda a la grave. Suena distinto, así que hay que entrenarlo aparte.</p>
<p>${pl("int:m3:desc", "3ª menor ↓")} «<i>Hey Jude</i>». ${pl("int:M3:desc", "3ª mayor ↓")} La 5ª de Beethoven. ${pl("int:P5:desc", "5ª ↓")} <i>Los Picapiedras</i>.</p>
<p><b>Truco:</b> cantá las dos notas en el orden inverso y pensalo como ascendente.</p>`,
            ex: [{ gen: "interval", p: { set: ["M2", "m3", "M3", "P4", "P5", "M6", "P8"], dir: ["desc"] } }]
          },
          {
            id: "i2-6", title: "A la vez (armónicos)", n: 12,
            intro: `<p>Un intervalo <b>armónico</b> suena con las dos notas juntas. Acá importa el color del choque: las 2ª y 7ª «raspan», las 3ª y 6ª son dulces, la 4ª, la 5ª y la octava son huecas.</p>
<p>${pl("int:M3:harm", "3ª mayor")} ${pl("int:P5:harm", "5ª")} ${pl("int:m2:harm", "2ª menor")} ${pl("int:M6:harm", "6ª mayor")}</p>
<p><b>Truco:</b> tratá de cantar por dentro la nota de abajo y la de arriba por separado.</p>`,
            ex: [{ gen: "interval", p: { set: ["m2", "M2", "m3", "M3", "P4", "P5", "M6", "P8"], dir: ["harm"] } }]
          },
          {
            id: "i2-7", title: "Cantá intervalos", n: 6, sing: true,
            intro: `<p>Ahora al revés: suena una nota y vos cantás el intervalo pedido. Es el ejercicio que más mejora la afinación.</p>
<p>Antes de cantar, pensá la canción de referencia: «<i>que los cum</i>-plas» (2ª mayor), «<i>Oh when</i>» (3ª mayor), <i>Star Wars</i> (5ª), «<i>Some-where</i>» (octava).</p>`,
            ex: [{ gen: "singInterval", p: { set: ["M2", "M3", "P5", "P8"] } }]
          }
        ]
      },
      /* ============ 4 ============ */
      {
        id: "u-grados", title: "Grados de la escala", icon: "house", color: "#FF8A1F",
        blurb: "La clave para sacar canciones de oído: reconocer cada nota según su función en la tonalidad.",
        lessons: [
          {
            id: "g-1", title: "Do, Mi y Sol", n: 10,
            intro: `<p>Cuando escuchás una canción, tu oído no mide intervalos: siente cada nota <b>en relación con la «casa»</b> (la tónica). Por eso entrenamos los <b>grados</b>.</p>
<p>Usamos el <b>do móvil</b>: la tónica siempre se llama Do, esté en la tonalidad que esté. Así Do-Re-Mi-Fa-Sol-La-Si son funciones, no teclas.</p>
<p>Primero suena una cadencia que fija la tonalidad: ${pl("cad", "cadencia I-IV-V-I")}</p>
<p>${pl("deg:0", "Do: reposo")} ${pl("deg:2", "Mi: estable, luminoso")} ${pl("deg:4", "Sol: estable, abierto")}</p>
<p><b>Truco:</b> después de escuchar la nota, cantá hacia abajo hasta llegar al Do. Los pasos que diste te dicen qué grado era.</p>`,
            ex: [{ gen: "degree", p: { set: [0, 2, 4] } }]
          },
          {
            id: "g-2", title: "Sumamos Re y Fa", n: 12,
            intro: `<p>Re y Fa son <b>notas de paso</b>: inestables, «quieren» moverse.</p>
<p>${pl("deg:1", "Re: quiere ir a Do o a Mi")} ${pl("deg:3", "Fa: tira hacia abajo, a Mi")}</p>
<p>Fijate cómo Fa está a un semitono de Mi: esa tensión es muy característica.</p>`,
            ex: [{ gen: "degree", p: { set: [0, 1, 2, 3, 4] } }]
          },
          {
            id: "pe-5", staff: true, title: "Leé antes de escuchar", n: 8,
            intro: `<p>Este es el ejercicio clave para leer: <b>mirá la partitura e imaginá cómo suena</b> antes de escucharla. Si podés, cantala por lo bajo.</p>
<p>Después tocá ▶︎. A veces suena tal cual está escrita y a veces cambia una nota: tenés que decir cuál.</p>
<p><b>Método:</b> la primera nota siempre es la escrita. Desde ahí, seguí con el dedo: ¿la que suena sube o baja como la que ves?</p>`,
            ex: [{ gen: "readMatch", p: { len: 3, degs: [0, 1, 2, 3, 4], maxLeap: 2 }, w: 1 }, { gen: "readMatch", p: { len: 4, degs: [0, 1, 2, 3, 4, 5, 6, 7], maxLeap: 2 }, w: 2 }]
          },
          {
            id: "g-3", title: "La escala completa", n: 14,
            intro: `<p>${pl("deg:5", "La: melancólica, tira hacia Sol")} ${pl("deg:6", "Si: la sensible, pide subir a Do")}</p>
<p>El Si está a un semitono del Do de arriba: por eso «empuja» tanto. ${pl("n:71,72", "Si → Do")}</p>`,
            ex: [{ gen: "degree", p: { set: [0, 1, 2, 3, 4, 5, 6, 7] } }]
          },
          {
            id: "pe-9", staff: true, title: "La armadura", n: 10,
            intro: `<p>Los ♯ y ♭ que aparecen al lado de la clave son la <b>armadura</b>. Valen para <b>todas</b> las notas con ese nombre, en cualquier octava y durante toda la obra. Dicen en qué tonalidad está la música.</p>
<p>En <b>Sol mayor</b> hay un ♯ en la línea de Fa: todos los Fa son Fa♯.</p>
${stf("g;7;;67:1,69:1,71:1,72:1,74:1,76:1,78:1,79:1;n")}
<p>En <b>Fa mayor</b> hay un ♭ en la línea de Si: todos los Si son Si♭.</p>
${stf("g;5;;65:1,67:1,69:1,70:1,72:1,74:1,76:1,77:1;n")}
<p>Si aparece una alteración suelta junto a una nota (un <b>accidente</b>), vale solo hasta la barra de compás. El <b>becuadro</b> ♮ la anula y devuelve la nota natural.</p>`,
            ex: [{ gen: "readNote", p: { keys: [7, 5], steps: [31, 34, 35, 38, 30, 32, 33, 36, 37] }, w: 2 }, { gen: "readNote", p: { keys: [2, 10], steps: [30, 31, 32, 33, 34, 35, 36, 37, 38] }, w: 1 }]
          },
          {
            id: "g-4", title: "Cantá los grados", n: 6, sing: true,
            intro: `<p>Suena la cadencia y la tónica, y vos cantás el grado pedido. Si te ayuda, cantá la escala desde Do hasta llegar.</p>`,
            ex: [{ gen: "singDegree", p: { set: [0, 2, 4] }, w: 2 }, { gen: "singDegree", p: { set: [1, 3, 5] }, w: 1 }]
          }
        ]
      },
      /* ============ 5 ============ */
      {
        id: "u-acordes", title: "Acordes", icon: "chord", color: "#E5484D",
        blurb: "Tres o más notas a la vez. Reconocer su tipo te deja acompañar cualquier tema.",
        lessons: [
          {
            id: "a-1", title: "Mayor y menor", n: 10,
            intro: `<p>Un <b>acorde</b> son tres o más notas sonando juntas. Los básicos se arman apilando 3ª.</p>
<p>${pl("ch:maj", "Mayor")} 3ª mayor + 3ª menor: estable, alegre. ${pl("cha:maj", "arpegiado")}</p>
<p>${pl("ch:min", "Menor")} 3ª menor + 3ª mayor: estable, triste. ${pl("cha:min", "arpegiado")}</p>
<p>Solo cambia una nota (la del medio) y cambia todo el carácter.</p>`,
            ex: [{ gen: "chord", p: { set: ["maj", "min"] } }]
          },
          {
            id: "a-2", title: "Disminuido y aumentado", n: 12,
            intro: `<p>${pl("ch:dim", "Disminuido")} Dos 3ª menores: tenso, de suspenso.</p>
<p>${pl("ch:aug", "Aumentado")} Dos 3ª mayores: flotante, como un sueño.</p>
<p>Si te cuesta, empezá con los arpegios: ${pl("cha:dim", "dim arpegiado")} ${pl("cha:aug", "aum arpegiado")}</p>`,
            ex: [{ gen: "chord", p: { set: ["maj", "min", "dim", "aug"], arp: true }, w: 1 }, { gen: "chord", p: { set: ["maj", "min", "dim", "aug"] }, w: 2 }]
          },
          {
            id: "pe-7", staff: true, title: "Corcheas y silencios", n: 8,
            intro: `<p>La <b>corchea</b> dura medio tiempo: es una negra con banderita. Dos corcheas entran en un tiempo (en las partituras suelen ir unidas por una barra; acá las dibujamos sueltas). La <b>semicorchea</b> (dos banderitas) dura un cuarto.</p>
${stf("g;0;4/4;69:1,69:0.5,69:0.5,69:1,69:0.5,69:0.5")}
<p>La negra con puntillo dura un tiempo y medio, y casi siempre va seguida de una corchea: ${stf("g;0;4/4;69:1.5,69:0.5,69:1.5,69:0.5")}</p>
<p>Los <b>silencios</b> también tienen figura: cada nota tiene el suyo, que dura lo mismo.</p>
${stf("g;0;4/4;69:1,r:1,69:1,r:1,69:2,r:2")}`,
            ex: [{ gen: "seeHear", p: { mode: "rhythm", level: "eighths" } }]
          },
          {
            id: "a-3", title: "Suspendidos", n: 10,
            intro: `<p>En los suspendidos no hay 3ª: no son ni mayores ni menores.</p>
<p>${pl("ch:sus2", "Sus2")} Abierto, moderno. ${pl("ch:sus4", "Sus4")} Queda «colgado» y pide resolver: ${pl("n:60,65,67", "sus4")} ${pl("n:60,64,67", "→ mayor")}</p>`,
            ex: [{ gen: "chord", p: { set: ["maj", "min", "sus2", "sus4"] } }]
          },
          {
            id: "a-4", title: "Acordes de séptima", n: 12,
            intro: `<p>Sumando otra 3ª arriba aparece la <b>séptima</b>. Tres colores fundamentales:</p>
<p>${pl("ch:dom7", "7 (dominante)")} Mayor + 7ª menor: blues, tensión que resuelve.</p>
<p>${pl("ch:maj7", "maj7")} Mayor + 7ª mayor: suave, bossa nova.</p>
<p>${pl("ch:m7", "m7")} Menor + 7ª menor: menor relajado, soul.</p>`,
            ex: [{ gen: "chord", p: { set: ["dom7", "maj7", "m7"] } }]
          },
          {
            id: "a-5", title: "Todas las séptimas", n: 12,
            intro: `<p>${pl("ch:m7b5", "Semidisminuido (ø)")} Disminuido + 7ª menor. ${pl("ch:dim7", "Disminuido 7 (°7)")} Tres 3ª menores: la tensión máxima.</p>`,
            ex: [{ gen: "chord", p: { set: ["dom7", "maj7", "m7", "m7b5", "dim7"] } }]
          }
        ]
      },
      /* ============ 6 ============ */
      {
        id: "u-escalas", title: "Escalas y modos", icon: "stairs", color: "#0EA5B7",
        blurb: "El «idioma» de una canción: qué notas usa y qué color le dan.",
        lessons: [
          {
            id: "e-1", title: "Mayor y menor", n: 8,
            intro: `<p>Una <b>escala</b> es el conjunto de notas que usa una melodía, ordenadas.</p>
<p>${pl("sc:major", "Mayor")} Tono-tono-semitono-tono-tono-tono-semitono.</p>
<p>${pl("sc:minor", "Menor natural")} Bajan la 3ª, la 6ª y la 7ª. La diferencia se nota ya en la tercera nota.</p>`,
            ex: [{ gen: "scale", p: { set: ["major", "minor"] } }]
          },
          {
            id: "e-2", title: "Las tres menores", n: 10,
            intro: `<p>${pl("sc:minor", "Menor natural")} ${pl("sc:harm", "Menor armónica")} (7ª mayor: suena «árabe» por el salto entre la 6ª y la 7ª) ${pl("sc:mel", "Menor melódica")} (6ª y 7ª mayores: arriba suena casi mayor).</p>
<p><b>Truco:</b> escuchá el final de la escala: ahí están las diferencias.</p>`,
            ex: [{ gen: "scale", p: { set: ["minor", "harm", "mel"] } }]
          },
          {
            id: "e-3", title: "Pentatónicas y blues", n: 10,
            intro: `<p>${pl("sc:penta", "Pentatónica mayor")} Cinco notas, sin semitonos: folklore, música andina, country.</p>
<p>${pl("sc:pentaMin", "Pentatónica menor")} La de los solos de rock. ${pl("sc:blues", "Blues")} La pentatónica menor con la «blue note».</p>
<p>Las pentatónicas tienen <b>menos notas</b>: escuchá los saltos.</p>`,
            ex: [{ gen: "scale", p: { set: ["major", "penta", "pentaMin", "blues"] } }]
          },
          {
            id: "e-4", title: "Modos I", n: 10,
            intro: `<p>Los <b>modos</b> son escalas de siete notas que cambian una o dos notas respecto de la mayor o la menor.</p>
<p>${pl("sc:major", "Jónico (mayor)")} ${pl("sc:mixolydian", "Mixolidio")}: mayor con 7ª menor, rockero.</p>
<p>${pl("sc:minor", "Eólico (menor)")} ${pl("sc:dorian", "Dórico")}: menor con 6ª mayor, luminoso (Santana, funk).</p>`,
            ex: [{ gen: "scale", p: { set: ["major", "mixolydian", "minor", "dorian"] } }]
          },
          {
            id: "e-5", title: "Modos II", n: 12,
            intro: `<p>${pl("sc:lydian", "Lidio")}: mayor con 4ª aumentada, mágico. ${pl("sc:phrygian", "Frigio")}: menor con 2ª menor, flamenco. ${pl("sc:locrian", "Locrio")}: el más inestable.</p>
<p>Ordenados de más brillante a más oscuro: lidio, jónico, mixolidio, dórico, eólico, frigio, locrio.</p>`,
            ex: [{ gen: "scale", p: { set: ["lydian", "major", "mixolydian", "dorian", "minor", "phrygian", "locrian"] } }]
          }
        ]
      },
      /* ============ 7 ============ */
      {
        id: "u-armonia", title: "Armonía de oído", icon: "guitar", color: "#8B5CF6",
        blurb: "Reconocer los acordes de una canción por su función: lo que necesitás para tocar de oído.",
        lessons: [
          {
            id: "h-1", title: "I, IV y V", n: 10,
            intro: `<p>Muchísimas canciones usan solo tres acordes: los de los grados <b>I</b>, <b>IV</b> y <b>V</b> de la tonalidad. En Do mayor: Do, Fa y Sol.</p>
<p>${pl("cd:I", "I: la casa")} ${pl("cd:IV", "IV: se aleja")} ${pl("cd:V", "V: tensión, quiere volver")}</p>
<p><b>Truco:</b> fijate qué pide el acorde. El V pide fuerte volver al I; el IV puede quedarse.</p>`,
            ex: [{ gen: "chordDeg", p: { set: ["I", "IV", "V"] } }]
          },
          {
            id: "h-2", title: "Sumamos vi y ii", n: 12,
            intro: `<p>Los acordes menores de la tonalidad mayor: ${pl("cd:vi", "vi: la relativa menor")} ${pl("cd:ii", "ii: prepara el V")}</p>
<p>El vi comparte dos notas con el I: es como un I triste. El ii comparte dos notas con el IV.</p>`,
            ex: [{ gen: "chordDeg", p: { set: ["I", "ii", "IV", "V", "vi"] } }]
          },
          {
            id: "pe-10", staff: true, title: "Clave de fa", n: 12,
            intro: `<p>La <b>clave de fa</b> se usa para los sonidos graves: la mano izquierda del piano, el bajo, el chelo. Marca el Fa de la 4ª línea: los dos puntitos lo rodean.</p>
<p>Líneas, de abajo hacia arriba: <b>Sol, Si, Re, Fa, La</b>. ${stf("f;0;;43:2,47:2,50:2,53:2,57:2;n")}</p>
<p>Espacios: <b>La, Do, Mi, Sol</b>. ${stf("f;0;;45:2,48:2,52:2,55:2;n")}</p>
<p>El <b>Do central</b> queda en la primera línea adicional de arriba: es el mismo Do que en clave de sol estaba abajo. Las dos claves se tocan en ese Do.</p>
${stf("f;0;;57:2,59:2,60:2;n")}`,
            ex: [{ gen: "readNote", p: { clef: "f", steps: [18, 20, 22, 24, 26] }, w: 1 }, { gen: "readNote", p: { clef: "f", steps: [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28] }, w: 2 }]
          },
          {
            id: "h-3", title: "Progresiones famosas", n: 8,
            intro: `<p>Algunas secuencias de acordes se repiten en miles de canciones. Si las reconocés, sacás temas enteros en un minuto.</p>
<p>${pl("pr:pop", "I–V–vi–IV")} ${pl("pr:doowop", "I–vi–IV–V")} ${pl("pr:rock", "I–IV–V–I")} ${pl("pr:jazz", "ii–V–I")}</p>
<p><b>Truco:</b> seguí el bajo. Cantá la nota más grave de cada acorde y fijate qué grado es.</p>`,
            ex: [{ gen: "progression", p: { set: ["pop", "doowop", "rock", "jazz"] } }]
          },
          {
            id: "h-4", title: "Más progresiones", n: 10,
            intro: `<p>${pl("pr:sad", "vi–IV–I–V")} ${pl("pr:canon", "I–V–vi–iii (Pachelbel)")} ${pl("pr:plagal", "I–IV–I–IV")} ${pl("pr:andaluza", "Cadencia andaluza")}</p>
<p>La andaluza está en menor: Lam – Sol – Fa – Mi.</p>`,
            ex: [{ gen: "progression", p: { set: ["pop", "sad", "canon", "plagal", "andaluza", "doowop"] } }]
          }
        ]
      },
      /* ============ 8 ============ */
      {
        id: "u-dictado", title: "Dictado melódico", icon: "pencil", color: "#16A34A",
        blurb: "Escuchar una melodía y escribirla: el paso final para sacar canciones de oído.",
        lessons: [
          {
            id: "d-1", title: "Tres notas por paso", n: 8,
            intro: `<p>Suena la cadencia y una melodía corta. La primera nota te la damos; vos completás el resto tocando los botones del do móvil (cada botón suena, así podés probar).</p>
<p>En esta lección la melodía se mueve <b>por grado conjunto</b> (de una nota a la vecina) entre Do y Sol.</p>
<p><b>Método:</b> 1) cantala por dentro, 2) fijate si cada nota sube o baja, 3) buscá cada nota con los botones.</p>`,
            ex: [{ gen: "melody", p: { len: 3, degs: [0, 1, 2, 3, 4], maxLeap: 1 } }]
          },
          {
            id: "d-2", title: "Cuatro notas con saltos", n: 8,
            intro: `<p>Ahora la melodía puede saltar. Los saltos más comunes son entre notas del acorde: Do, Mi y Sol.</p>
<p>${pl("n:60,64,67,64", "Do-Mi-Sol-Mi")}</p>`,
            ex: [{ gen: "melody", p: { len: 4, degs: [0, 1, 2, 3, 4], maxLeap: 4 } }]
          },
          {
            id: "pe-8", staff: true, title: "Escribí lo que escuchás", n: 6,
            intro: `<p>Ahora al revés: suena la tonalidad y una melodía, y vos la <b>escribís</b> en el pentagrama tocando las notas. Cada botón suena, así podés probar.</p>
<p>Es lo mismo que el dictado del do móvil, pero viendo las notas en el pentagrama: cuando una nota sube, la ves subir.</p>
<p><b>Método:</b> 1) cantala por dentro, 2) fijate si cada nota sube o baja y cuánto, 3) buscá la nota con los botones.</p>`,
            ex: [{ gen: "writeMelody", p: { len: 3, degs: [0, 1, 2, 3, 4], maxLeap: 1 }, w: 1 }, { gen: "writeMelody", p: { len: 4, degs: [0, 1, 2, 3, 4, 5, 6, 7], maxLeap: 2 }, w: 2 }]
          },
          {
            id: "d-3", title: "Toda la escala", n: 8,
            intro: `<p>Usamos la escala completa, hasta el Do de arriba. Acordate: el Si casi siempre va a Do.</p>`,
            ex: [{ gen: "melody", p: { len: 4, degs: [0, 1, 2, 3, 4, 5, 6, 7], maxLeap: 2 } }]
          },
          {
            id: "d-4", title: "Cinco notas", n: 8,
            intro: `<p>Melodías más largas. Si no te sale de una, escuchá varias veces: no resta. Concentrate primero en el contorno (sube, baja) y después en las notas.</p>`,
            ex: [{ gen: "melody", p: { len: 5, degs: [0, 1, 2, 3, 4, 5, 6, 7], maxLeap: 3 } }]
          }
        ]
      }
    ]
  });
})();
