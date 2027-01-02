# RepArena XR: cómo se trabaja y diario

**La migración ha terminado: RepArena XR es el único juego** (decidido por el usuario). El antiguo (RepArena) ya no se
consulta: ni se lee su repositorio, ni se porta nada de él, ni se compara con él. Lo que vale es lo que hace hoy RepArena XR
y lo que dice `docs/REGLAS.md`. Las notas viejas de este archivo (y muchos comentarios del código) cuentan de dónde salió
cada cosa y hablan de «portar», de «como en RepArena» o de `tests/compare` (las comparaciones con su código, ya quitadas):
es historia, no una orden.

Este archivo es **cómo se trabaja, el estado y el diario del proyecto**: lo siguen todas las IA que trabajen en él (una cada
vez, nunca a la vez) y cada PR lo deja al día.

## Antes de empezar un PR

1. Lee este archivo entero, [`docs/REGLAS.md`](docs/REGLAS.md) (las reglas de diseño del usuario) y `AGENTS.md`
   (cómo está hecho el código y la guía de IWSDK).
2. Haz lo que te haya pedido el usuario (o el primer PR sin marcar de [Estado](#estado), salvo lo que tiene aplazado).
3. Haz una rama nueva desde el `main` más reciente.
4. Lee las [Notas para el siguiente PR](#notas-para-el-siguiente-pr): las deja quien hizo el anterior.

## Cómo se trabaja

- **Un PR cada vez, en orden.** Cada PR deja `main` jugable y publicado (GitHub Pages se publica solo al fusionar). Si un
  PR crece demasiado, se parte en a/b sin cambiar el orden.
- **Los datos del usuario no se tocan.** Están en su navegador con claves `reparena3-*` (ajustes, historial, carrera,
  Spotify, sincronización…): el nombre viene de antes, pero **no son restos**; no se les cambia el nombre ni el formato. Lo
  nuevo, con claves `reparenaxr-*`.
- **Lo que resuelve IWSDK, como lo resuelve IWSDK** (pedido del usuario en el PR 3: «primarán siempre las soluciones de
  IWSDK de serie»). Si IWSDK resuelve algo, se usa su solución de serie. Por ejemplo: la lectura de las manos (salvo lo que decidió el usuario en el PR 30), los movimientos del cuerpo, la física de pulsar los menús, pintar las manos y
  los mandos, el pellizco, los rayos de apuntar, la física de los cuerpos, las letras… Y también **cómo se pintan las
  estructuras, las formas y los elementos de la escena**: si IWSDK trae compuertas propias (o algo parecido), armas,
  etc., o las piezas para hacerlas (sus modelos, los objetos de escena hechos en código de `src/scene-assets/`, la
  composición en el JSON de la escena, el entorno, las luces y las sombras de IWSDK, y sus habilidades para construir
  modelos y componer escenas), primará IWSDK. IWSDK prima en todas las soluciones. Si en las gafas vuelve un problema, se
  busca primero lo que ofrezca IWSDK y, si no hay nada, se le proponen soluciones al usuario. Si la solución de IWSDK tiene
  un fallo, se arregla lo mínimo y se apunta en [Fallos de IWSDK](#fallos-de-iwsdk).
- **La lógica, aparte.** Lo que IWSDK no trae (la lógica del juego: detectores, oleadas, recorridos, carrera…) va en módulos
  sin IWSDK, con sus pruebas en `tests/unit`.
- **Las reglas de diseño siguen valiendo** (`docs/REGLAS.md`). Las marcadas **[A REVISAR]** se deciden con el usuario
  en el PR que dicen, con propuestas. Si algo no puede hacerse igual en IWSDK, se le pregunta; no se decide por él.
- Con el usuario, en **español**; también los textos del juego, los comentarios, los commits y los PR. El usuario no
  programa: los cambios se le explican por lo que se ve y se siente en las gafas.

## Qué deja cada PR

- `npm run typecheck`, `npm test` y `npm run test:e2e` en verde, pasados por quien hace el PR antes de enviarlo: en GitHub
  la comprobación ya no se lanza sola (pedido del usuario); a mano, en Actions → Comprobar → Run workflow.
- La lógica nueva, con pruebas en `tests/unit`; si cambia la partida, la partida simulada (`tests/e2e/run.mjs`) al día.
- Lo nuevo probado en la VR simulada (emulador de IWSDK) y en el ordenador; capturas si cambia algo visual.
- Al día: `README.md` (qué hay y dónde), `AGENTS.md` (convenciones nuevas) y este archivo (marcar el PR en Estado,
  dejar las notas para el siguiente y los fallos conocidos).
- El PR, en español: qué cambia (lo que se ve en las gafas), cómo se ha probado, **qué mirar en las gafas** (lista corta
  para el usuario) y fallos conocidos.
- Lo fusiona quien lo hizo, con esas pruebas en verde y sin conflictos: el usuario lo ha pedido para siempre («Fusiona siempre tú mismo»).

## Cómo probar

```bash
npm ci
npm run typecheck      # siempre lo primero: un error de tipos puede parar los sistemas sin avisar
npm test               # la lógica pura (Vitest, tests/unit)
npm run test:e2e       # construye y juega una partida simulada en un navegador sin gafas (tests/e2e/run.mjs)
npm run build          # la versión publicable, en dist/
```

- **Modo ordenador** (la página sin gafas): flecha abajo (o S) para agacharse (al subir, el rayo sale solo al zombi más
  cercano) y Enter para empezar. `window.__rx.snapshot()` da el estado de la partida en datos simples
  (lo usa la partida simulada). En la Travesía, además: Espacio salta, C se agacha, A/D dan un paso a un lado y P te echa
  en plancha. El cuerpo del teclado se mueve en tiempo real (no con el tope de 50 ms por fotograma del resto del juego):
  la Travesía mide tus movimientos con el reloj de verdad y, con el tope, a menos de 20 imágenes por segundo el cuerpo iba
  a cámara lenta respecto al recorrido (los saltos no contaban).
- **La partida simulada va sin tarjeta gráfica**, a 4-13 imágenes por segundo según la máquina (GitHub, 4-5): lo que juegue
  tiene que mirar el estado (`snapshot()`: a cuánto está lo que viene y a qué velocidad vas; del jefe de la Travesía, qué
  lanza, cuánto hace y cuándo llega) y no esperar un tiempo fijo, que solo vale en la máquina donde se midió. Lo que se
  mantiene pulsado vale a cualquier ritmo; un salto (Espacio) solo se ve a más de unas 4 imágenes por segundo: que lo que
  la prueba exige no dependa de saltar. `E2E_TREK_BOSS=1 npm run test:e2e` sigue la Travesía hasta derrotar al jefe del
  tercer tramo (para probar su guion; no va en la comprobación de GitHub) y `E2E_TREK_SEED` cambia el recorrido. Va en tres
  trozos que no dependen unos de otros: ya construido, `E2E_PART=1`, `2` y `3` a la vez (con 4 núcleos, poco más de un minuto
  en lugar de tres). Lo que se añada, en el suyo, y sin contar con lo que haya dejado puesto otro.
- **VR simulada** (unas Quest 3 emuladas, IWER): `npx @iwsdk/cli dev up --ai-mode agent` y luego, por ejemplo,
  `xr enter`, `xr look-at` y `xr select` (apuntar y apretar el gatillo), `xr animate-to` con `headset` (bajar la cabeza
  = sentadilla) o con una mano (sacudidas), `xr set-input-mode` (`hand`/`controller`), `ecs find`/`ecs query` (el
  estado de los enemigos), `browser screenshot`, `browser logs` y `browser reload`. Todo con `npx @iwsdk/cli <dominio>
  <acción> --input-json '{…}'`; `npx @iwsdk/cli xr --help` lista las acciones. Para las manos: `xr set-transform` o
  `xr animate-to` con `"device":"hand-right","anchor":"wrist"` (una sacudida: de la cadera hacia el zombi en 0,15 s); para
  los mandos, `xr set-gamepad-state` (botón 0 el gatillo, 1 el agarre). En desarrollo, el juego escribe en la consola
  (`browser logs`) las repeticiones y los rayos que salen de las manos (`rxdbg`).
- **Una ronda completa en la VR simulada** (comprobada al cerrar la fase 0; `rxdbg sonido`, `rxdbg rayo` y `rxdbg repetición`
  en `browser logs`; los registros se acumulan entre recargas, mira la hora): `browser reload`, `xr enter`, `xr look-at`
  del mando derecho al botón EMPEZAR (0, 1.31, -1.5) y `xr select` (con `--timeout 60000`); luego `xr set-input-mode`
  `hand`, las dos muñecas a la cadera con `xr set-transform` (`anchor: wrist`, x ±0,25, y 0,95, z -0,1), `xr animate-to`
  de `headset` a y 1,0 y de vuelta a 1,6 (la sentadilla, 1 s cada una) y, para la sacudida, `xr animate-to` de cada
  muñeca a (0, 1,2, -0,6) en 0,3 s (más deprisa, el emulador la ve como un salto del seguimiento y no cuenta). Hay que
  hacerlo seguido: los zombis tardan unos 40 s en llegar y, si no, se pierde la ronda.
- Sin tarjeta gráfica, el emulador va a unas 5 imágenes por segundo: todo pasa a cámara lenta y una pulsación con el dedo
  dura más de lo que IWSDK acepta como clic (en las gafas, no). Cambiar el código recarga la página y cierra la sesión de
  VR. Si la ventana del emulador se queda con un error viejo de Vite, `npx @iwsdk/cli dev restart`.
- **Preparar el escenario en la VR simulada** (adelantar un descanso, sacar las cartas o el cofre): arranca el servidor con
  `npx @iwsdk/cli dev up --headless --allow-browser-automation` y ejecuta, por ejemplo,
  `RX_EVAL='(__rx.game.rw.perks.offerT = 0.2, 1)' npx @iwsdk/cli browser run tests/vr/eval.mjs`. Solo para preparar: lo
  que se prueba, con las gafas y los mandos emulados (`xr look-at`, `xr select`, `xr animate-to`).
- **Chromium de Playwright**: la partida simulada y el emulador usan el Chromium de Playwright 1.65 (versión 1254).
  Instálalo con `npx playwright install chromium`; si no se puede descargar pero hay otro Chromium en el sistema, crea
  una carpeta con `chromium-1254/chrome-linux64` enlazada a la carpeta de ese Chromium (más los archivos vacíos
  `INSTALLATION_COMPLETE` y `DEPENDENCIES_VALIDATED`) y apunta `PLAYWRIGHT_BROWSERS_PATH` a ella.

## Estado

- [x] **PR 0 · Prototipo** (Combate con sentadillas, para decidir) — #1
- [x] **PR 1 · Plan, reglas y pruebas** — #2
- [x] **PR 2 · Ajustes y datos** — #3
- [x] **PR 3 · Manos, mandos y gestos** — #4
- [x] **PR 4 · Estilo Cómic y la arena** — #5
- [x] **PR 5 · Sonido** — #6
- [x] **PR 6 · Ejercicios de pie** — #8
- [x] **PR 7 · Menú principal y Opciones en VR** — #9
- [x] **PR 8a · Enemigos de las compuertas con su modelo** — #10
- [x] **PR 8b · Diablillo, puglin y lanzador** — #11
- [x] **PR 8c · Voladores con modelo (abeja, murciélago, Cthulhu y dragón)** — #12
- [x] **PR 8d · Amenazas, formas de moverse, rapidez de gestos y esquivas** — #13
- [ ] **PR 9 · Armas y defensa** (aplazado por el usuario; **las espadas de Combate y los puños, hechos**: faltan las pistolas, los cortes de Toques y la guardia)
- [x] **PR 10a · Oleadas, jefes, puntos y combo** — #14
- [x] **PR 10b · Premios: cartas de mejora, enemigo dorado, relámpago, cofre y carrera contra tu récord** — #15
- [x] **PR 10c · El marcador elegido (C), celebraciones y trofeos dorados** — #16
- [x] **PR 11a · Fondos, plancha lateral y superman** — #17
- [x] **PR 11b · La batalla diminuta: flexiones y plancha con un brazo** — #18
- [x] **PR 11c · Inchworm** — #19
- [x] **PR 12a · Botón MENÚ de la muñeca, pausa y resumen de la ronda** — #20
- [x] **PR 12b · Carátula del duelo, caricatura y avisos de la vista** — #21
- [x] **PR 13a · Carrera: nivel, misiones del día, cofre y escudos, metas de hoy y Progreso** — #22
- [x] **PR 13b · La campaña y la carátula «METAS DE HOY»** — #23
- [x] **PR 14 · Página web y app del móvil** — #24
- [x] **PR 15 · Arcos** — #25
- [x] **PR 16 · Toques** — #26
- [x] **PR 17a · Barras: el modo (aparatos que se recuerdan, dominadas, remo, colgado y objetivos)** — #27
- [x] **PR 17b · Barras: el bosque nocturno, el remolino y los tentáculos** — #27
- [ ] **PR 18 · Travesía** → sustituida por la **Travesía de plataformas** (plan del usuario: `docs/PLAN-TRAVESIA-PLATAFORMAS.md`, PR A a E; la clásica sigue en `clasica.html`)
  - [x] **PR A · Armazón jugable** (sentadillas, viga, tronco, barril a un lado y el hueco; el cofre al final de cada tramo) — #45, #46
  - [x] **PR B · Plataformas, túnel y burpee** — #47; **PR B2** (lo que pidió el usuario al probarlo: túnel en plancha con la inercia, burpee = túnel y plataforma, supersalto, frutas y energía) — #48
  - [ ] **PR C · Correr con los brazos** (aplazado por el usuario)
  - [x] **PR D · Enemigos, cofre, paisajes, fantasma y medalla** (la seta se pisa; el cangrejo, a un lado; un paisaje por tramo; el cofre dice qué lleva y da llave y gema; estelas del turbo; la Travesía en las misiones) — #49
  - [ ] **PR E · Tabla del desarrollador y repaso** (la dificultad de la Travesía por rango, en la tabla; el repaso del código; falta el repaso con el diagnóstico de las gafas)
- [ ] **PR 19 · Sesiones** (aplazado por el usuario: se hará más adelante)
- [x] **PR 20 · Entornos** — #28
- [ ] **PR 21 · Realidad mixta** (aplazado por el usuario: se hará más adelante; nada de lo demás depende de ella. Se empezó con lo de serie de IWSDK: entrar con `launchXR` en modo `immersive-ar` con detección de planos y mallas, anclas y profundidad, `DepthSensingSystem` y `DepthOccludable` en compuertas, cajas, rocas (ya quitadas, PR 28) y enemigos, y `GAME.mr`/`arenaDepth` —6 m en realidad mixta—; el plan de la habitación de RepArena, `src/37_room.js`, se porta a lógica pura con su comparación)
- [x] **PR 22 · Música** — #29
- [x] **PR 23 · Sincronización, pulsómetro y modo desarrollador** — #29 (juntos con el 22: comparten la pantalla de menú y la página)
- [x] **PR 24a · Los fallos de la prueba en las gafas** (calibración con tu mirada, enemigos de espaldas, la pasarela de los Arcos, los tirones, teclado sólido y menú más pequeño, manos opacas, y los rayos de RepArena) — #30
- [x] **PR 24 · Cambio de casa** (la dirección de siempre de RepArena trae aquí; la anterior, en `clasica.html`; pruebas de todos los ejercicios; medidor de fotogramas y registro de tirones) — #31 (y en RepArena, el PR del cambio)
- [x] **PR 25 · Pulsar los menús como en RepArena, guantes también con mandos, la caricatura y la explicación** — #32
- [x] **PR 26 · Arreglos de la prueba del PR 25: se vuelve a poder pulsar, sin manos blancas y la calibración al empezar el ejercicio** — #33
- [x] **PR 27 · Pulsar solo por delante (con su forma de tecla), la pinza para el rayo y el marcador grande de RepArena** — #34
- [x] **PR 28 · Sin el puntero invisible, letras que caben, el negro del final, EMPEZAR sin congelarse y sin las cajas y rocas del prototipo** — #35
- [x] **PR 29 · Registro de diagnóstico** (los últimos 30 s de las manos, el rayo, las teclas y los tirones, para arreglar con datos de las gafas) — #36
- [x] **PR 30 · Las manos de RepArena** (opción B del usuario: la lectura, el suavizado, los saltos imposibles, la mano perdida con el cuerpo, el pellizco y el filtro `HF`) — #37
- [x] **PR 31 · Los menús de RepArena enteros** (opción B: sus paneles, sus teclas planas pintadas y su pulsación con imán, sólida y pegada, el menú de muñeca, el atril y el teclado de números; sustituyen a los de UIKitML) — #38
- [x] **PR 32 · Cuatro arreglos vistos en las gafas** (el menú de música ya no se rehace cada 5 s y los menús suben sus texturas antes de pintarse; los mandos de Spotify, otra vez en el menú principal; en los ejercicios de suelo el mundo se orienta hacia tu cuerpo al calibrar; en la plancha con un brazo, el rayo sale de la mano levantada) — #39
- [x] **PR 33 · El menú ya no desaparece a trozos al mover un deslizador** (los dibujos que cambian se suben antes de pintar cada fotograma; el deslizador ya no se repinta al arrastrarlo ni con el rayo encima; el diagnóstico apunta lo que se sube) — #40
- [x] **PR 34 · Sin congelarse al pulsar el menú ni fuera del juego, y salir acaba la ronda** (las teclas ya no crean un lienzo cada una; el fondo del menú se reutiliza; con la página a la vista el juego descansa y no suena; al salir de las gafas la ronda se acaba y se guarda; con el menú de Meta, se pausa) — #41
- [x] **PR 35 · Compuertas, contornos, Spotify y la paralela** (las compuertas esperan a que salga el que tienen dentro; el diablillo y el lanzador, sin contorno; Play pone tus canciones elegidas, no lo que sonaba en otro aparato; la paralela única se coloca a lo largo de tus manos) — #42
- [x] **PR 36 · Menú plano y paneles como en RepArena** (menú modelo A sin relieve; rehacerlo al pulsar no pinta ni sube nada; con un menú abierto, sin bosque ni enemigos; los siete paneles informativos, en lienzos como en RepArena, con su letra y sin que el texto se salga) — #43
- [ ] **PR 37 · Las gafas a 72 imágenes por segundo y el menú del todo plano** (se aplica «Fotogramas por segundo en las gafas», que se había quedado sin portar: iban a 90 y el juego no llegaba; las teclas, a 2 mm de la bandeja)
- [ ] **Curl con barra: disparos a destiempo** (plan del usuario en cuatro fases, un PR cada una y prueba en las gafas entre ellas: `docs/PLAN-CURL-BARRA.md`)
  - [x] **Fase 1 · Caja negra y reproductor** (sin cambiar el juego: los últimos 25 s del detector de los ejercicios con pesas, fotograma a fotograma, se guardan con el diagnóstico; `tests/replay` los reproduce; los fallos D1-D6, en pruebas) — #52
  - [x] **Fase 2 · Arreglos del detector** (tras el ajuste «Manos: filtro nuevo», apagado de serie: una mano solo vale estable, la que no casa con la otra no está en la pesa, perdidas subiendo espera a verlas —opción A del usuario— y al quitar la pausa la pesa empieza de cero; probado con la caja negra del usuario) — #54
  - [ ] **Fase 3 · Los demás ejercicios con pesas**: el **curl a un brazo** (mancuerna; su caja negra: un rayo al llegar arriba por un salto falso de la mano al reaparecer) — #60; con su segunda caja negra, la mano que reaparece arriba carga, tras perderla abajo vuelve a cargar, una imagen suelta no carga ni dispara y con la mano escondida nunca dispara (opción 1 del usuario, también en el curl con barra) — #63; faltan la elevación frontal y los de dos tiempos (sentadilla con press, con elevación y swing), cuando haya cajas negras suyas
  - [ ] Fase 4 · Cierre (encendido de serie cuando el usuario lo dé por bueno)
- [ ] **Barras: la aventura en la cuerda del remo invertido** (elegido por el usuario: «A con tramos de B», resbalar
  mínimamente, en Barras, con una paralela o dos; plan en `docs/PLAN-BARRAS-CUERDA.md`)
  - [x] **PR 1 · El armazón jugable** (la escena A del usuario: cables rectos de torre en torre sobre un valle alpino, la
    subida vertical al final de cada tramo hasta la plataforma, el avance por remo, resbalar, y nada flota)
  - [x] **PR 2 · Retos y premios** (el enjambre, la ráfaga, la piedra y el cable deshilachado; las frutas y el cofre que se abre)
  - [x] **PR 3 · Los mundos y el jefe** (los Alpes, la garganta, la selva y la costa; el dragón del último tramo)
  - [x] **Rehecha tras verla en las gafas** (opción A e idea 1 del usuario: un solo cable del valle a la cima con un cofre
    colgado por tramo, la montaña de abajo arriba —valle, bosque, garganta y cima— donde todo nace de algo, y cada remo, un tirón)
- [ ] **Lo que se ve desde cada postura, el superman, las cuestas y Arcos** (plan trazado con el usuario el 22/11/2026, por
  bloques, un PR cada uno: `docs/PLAN-ERGONOMIA-Y-CUESTAS.md`; quién hace cada parte, en su apartado 0)
- [ ] **El menú grande y la tira de la muñeca** (modelos «A + 3» elegidos por el usuario con los modelos visuales: el menú
  grande fijo a 2,5 m que se pulsa con el rayo, con imán y la tecla de antes del pellizco; los ejercicios en fichas con su
  cortinilla; EMPEZAR siempre a la vista con lo de la última vez; la tira rápida de la muñeca en plena ronda, también en
  plancha; y cada ejercicio recuerda todo lo suyo, también lo de RepArena XR y la Travesía) — falta que el usuario lo pruebe
  en las gafas
- [x] **Todos los ejercicios, más reales y más jugables** (encargo del usuario del 23/12/2026: «mejora el realismo de los
  escenarios de Arcos y aplica todas las mejoras que consideres convenientes en todos los ejercicios»; los Arcos, ya hechos)
  - [x] **Limpieza** · Sin lo que solo servía con el juego antiguo
  - [x] **Los robots de Arcos y los voladores del río** (pedido del usuario a mitad del encargo) · Los robots caen del cielo,
    lanzan y se van de un salto; los voladores de los abdominales miran a tus ojos
  - [x] **PR D** · La hora, las sombras, el viento y el sonido, en todos los modos
  - [x] **PR E** · El bosque de noche de Barras (colgarse) y de Flow (taichí)
  - [x] **PR F** · Toques, Flow y los ejercicios de suelo
  - [x] **PR H** (antes del G; pedido del usuario a mitad del encargo) · Los enemigos, más reales, más dramáticos y más agresivos:
    en su aspecto y en cómo se mueven
  - [x] **PR G** · Jugabilidad y funcionamiento (y proponer subir o bajar de rango)
- [x] **Las cortinillas, rehechas** (PR 208; encargo del usuario del 24/12/2026: «haz una auditoría de las cortinillas del juego y mejora
  su estética, la claridad de la información que presentan y las caricaturas que contienen») — falta que el usuario lo vea en las gafas
- [x] **Los sonidos de serie, rehechos** (PR 209; encargo del usuario del 25/12/2026: «puedes hacer un repaso de los efectos de sonido del
  juego, que a veces son horrorosos (siempre que no sean los MP3 subidos por mí, porque esos están bien), y crear sonidos y efectos
  sonoros más profesionales y adecuados para cada caso») — falta que el usuario los oiga en las gafas
- [x] **Arcos, Flow y las frutas** (encargo del usuario del 25/12/2026, de seis puntos)
  - [x] La fiebre, un rato de intensidad alta que se acaba sola; el trueno de cada rayo; pasar un obstáculo suena a copa de cristal; y los
    mandos, vistos siempre al cogerlos — falta que el usuario lo vea en las gafas
  - [x] Las armas que lanzan los robots de Arcos, de verdad: el agarre, el lanzamiento, el vuelo con el filo por delante y la llegada —
    falta que el usuario lo vea en las gafas
  - [x] La cabeza fantasma de los abdominales, de persona de verdad, y las frutas de todo el juego, realistas — falta que el usuario lo vea
    en las gafas
- [x] **Arcos: el vuelo de las armas, sin quiebros** (encargo del usuario del 27/12/2026: «la trayectoria que describen hasta colocarse en la
  pasarela es muy poco realista, ya que hace una especie de quiebros que jamás ocurrirían en la realidad») — falta que el usuario lo vea
  en las gafas
- [x] **Premios más simples, retos nuevos de Arcos y oblicuos** (elegidos por el usuario el 27/12/2026 entre las propuestas), en tres entregas:
  - [x] Premios: una meta, un cofre que se abre tocándolo y una racha con dos descansos por semana — falta que el usuario lo vea en las gafas
  - [x] Arcos de sentadilla: el muelle, la prensa y las aspas — falta que el usuario lo vea en las gafas
  - [x] Oblicuos: rápidos en zigzag, la peña larga, los lados repartidos y el giro de verdad — falta que el usuario lo vea en las gafas
- [x] **Bastones con la música, enemigos y paisajes más reales, mapas y vuelo en flexiones** (encargo del usuario del 28/12/2026), en cinco entregas:
  - [x] Flow con bastones: la coreografía, por frases con la música y con un orden de ejercicios — falta que el usuario lo vea en las gafas
  - [x] Los movimientos de los enemigos, sobre todo en Combate — falta que el usuario lo vea en las gafas
  - [x] Los mapas, que tardan en cargarse — falta que el usuario lo vea en las gafas
  - [x] La mecánica del vuelo en flexiones — falta que el usuario lo vea en las gafas
  - [x] Los paisajes, más reales e inmersivos — falta que el usuario lo vea en las gafas
- [x] **Flexiones que enganchan y superarse a uno mismo** (encargo del usuario del 1/1/2027: «que la app envicie y el usuario quiera volver una
  y otra vez para superarse a sí mismo», en toda la app), en tres entregas:
  - [x] Flexiones: los bichos, el temblor de cada flexión, los turnos para atacar y el suelo de cerca — falta que el usuario lo vea en las gafas
  - [x] Flexiones: el aro que enseña a clavar la perfecta, retos que piden cada uno su forma de hacer la flexión y la pelea con el jefe — falta
    que el usuario lo vea en las gafas
  - [x] Tu marca en toda la app: con quién compites es contigo, oleada a oleada — falta que el usuario lo vea en las gafas

## Los PR

(Historia de la migración: lo que se portó en cada PR y de dónde salía.) Cada uno: qué cubre, de dónde salía en RepArena y
cuándo estaba listo. Tamaño orientativo: S (pequeño), M (mediano), L
(grande), XL (muy grande; seguramente en dos).

### Fase 0 · Cimientos (mejor seguidos y por la misma IA: fijan cómo se trabaja)

**PR 1 · Plan, reglas y pruebas** (S)
- Este plan, las reglas de diseño de RepArena (`docs/REGLAS.md`, con las de «a revisar» marcadas) y las convenciones en
  `AGENTS.md` (las lee cualquier IA; `CLAUDE.md` lo incluye).
- Carpetas del código ordenadas; el detector de la sentadilla, como módulo puro con pruebas (`src/exercise/vertical.ts`).
- Pruebas: Vitest (`npm test`) y la partida simulada (`npm run test:e2e`), las dos en la comprobación de cada PR.
- En las gafas no cambia nada.

**PR 2 · Ajustes y datos** (M)
- Los 186 ajustes de RepArena (su esquema, con grupos, condiciones y explicaciones), los perfiles y rangos, los valores
  por modo y ejercicio, y sus migraciones; guardados en las mismas claves `reparena3-*`.
- De RepArena: `src/00_core.js` (`SCHEMA`, `settings`, `store`, `dv`, `MODE_EX`, `EX_NAMES`…) y lo que lea de
  `src/67_dev.js` (la tabla por rango).
- Listo cuando: el prototipo usa los ajustes del usuario (profundidad de la sentadilla, PERFECTA, aguante del ×2…)
  leídos de los que ya tiene RepArena en el navegador, y guardar aquí no rompe RepArena (pruebas de ida y vuelta).

**PR 3 · Manos, mandos y gestos** (M) — hecho
- Las manos y los mandos, los de IWSDK de serie (se ven, se pierden y pellizcan como dice IWSDK; sin el suavizado, las
  manos inventadas ni el seguimiento del cuerpo de RepArena); con «Mandos como manos», la mano de IWSDK que agarra el
  mando (con sus fallos arreglados: `src/input/controller-hand.ts`).
- De RepArena, lo que IWSDK no trae: la **sacudida** exacta (`THROW_*`), «al que miras» (la mirada que fija al enemigo),
  el gatillo con mandos como manos (gatillo + agarre = puño, no dispara), el puñetazo, el puño (`isFist`), la diana de
  líneas de enfoque y la vibración; y el flujo de RepArena: la bola estalla al subir y la carga pasa a las dos manos
  (un orbe en cada muñeca), con el daño de RepArena.
- Comparado con el código de RepArena (`tests/compare/throw.compare.test.ts`) y con pruebas de trayectorias simuladas
  (`tests/unit/throw.test.ts`, `gestures.test.ts`).

**PR 4 · Estilo Cómic y la arena** (L) — hecho
- De IWSDK, de serie: el cielo (DomeGradient, melocotón y azul claro), la neblina rosada, sin tono de cine, sin sombras en
  tiempo real (sombras de contacto, ContactShadow, bajo lo que pisa el suelo), el suelo que se funde a lo lejos
  (DomeFade), la física de las compuertas; y todo hecho con sus piezas: objetos de escena en código
  (`src/scene-assets/`, con su habilidad de construir modelos) y la composición en el JSON de la escena.
- De RepArena, lo que IWSDK no trae: el sombreado de cómic (corte duro, sombra violácea, brillo y rayado) y los contornos
  de tinta (`src/style/comic.ts`), las nubes de borde entintado, el suelo de arena con grietas, el valle de dibujo (mesetas,
  ruinas, rocas que flotan y montañas, con el mismo azar que allí), las tres compuertas (puertas que se deslizan, interior
  oscuro, baliza) y los efectos de cómic (líneas de impacto y estrella al derribar). Los zombis salen por las compuertas.
- «Estilo visual: Realista» quita el sombreado y los contornos; el paisaje realista llega con los entornos (PR 20).

**PR 5 · Sonido** (M) — hecho
- De IWSDK, de serie: su sistema de sonido (AudioSource): cada sonido, un archivo que IWSDK carga, reparte en voces y
  coloca en 3D, con el oído en la cabeza (al salir de la VR lo pausa).
- Los archivos: los del usuario de RepArena (`sounds/`, sustituibles por nombre: `sounds/LEEME.md`) y, si falta uno, el
  de serie (`sounds/de-serie/`: los sintetizados de RepArena, grabados una vez con `tests/sonidos.mjs`, con su eco).
- De RepArena, lo que IWSDK no trae: cada efecto con su volumen y su tono (`SND`), el volumen de efectos y el del
  ambiente (con Spotify, solo la lluvia: `setMusicPlaying`), los sonidos apagados (`reparena3-sndoff`), el tono que varía un poco, el
  compresor de la mezcla y el ambiente de la arena con golpes metálicos lejanos; la voz de cada zombi; la compuerta suena
  y echa vapor al abrirse.

### Fase 1 · Combate completo

**PR 6 · Ejercicios de pie** (L) — hecho
- Detectores de zancada, sentadilla con salto, con press y con elevación, swing, peso muerto, curl, curl con barra,
  antebrazos y elevación frontal, con sus cargas ×2-×4, PERFECTA, avisos de lo que se hace mal (grandes, en el suelo) y
  «Tu cuerpo (recorridos)»; un selector sencillo de ejercicio en el panel de inicio hasta el PR 7.
- De RepArena: `src/70_game.js` (detectores, `CHAIN`, `topCue`…).
- **Las manos, las de IWSDK** (criterio del usuario): en RepArena, sobre todo en el curl con barra, a veces salían rayos
  al azar porque detectaba mal las manos (manos inventadas, saltos del seguimiento, las dos manos pegadas en la pesa).
  Aquí los detectores leen las manos tal como las da IWSDK (`hands`, sin manos inventadas), y los apaños de RepArena para
  eso (el filtro `HF` de las dos manos juntas, `handEx`…) no se portan. Si en las gafas vuelven los rayos al azar, se
  busca primero lo que ofrezca IWSDK y, si no hay nada, se le propone al usuario.
- Hecho: los detectores de RepArena, tal cual (`src/exercise/standing.ts`: `runDetectors` con `vertDetector`, `CHAIN`,
  `chainStep`, `deadliftStep`, `armStep`, `barStep`, `fraiseStep`, `twistStep` y `jumpTrack`), comparados con su código
  (`tests/compare/standing.compare.test.ts`: 40 partidas al azar por ejercicio, los mismos sucesos en el mismo fotograma).
  Del curl con barra se queda lo que es del juego (las dos manos como una sola pesa: juntas, su media; separadas, la que
  se mueve), pero no el filtro `HF`. Los avisos en el suelo y la carga ×N en el suelo, con dos paneles UIKit tumbados
  (`warn.uikitml`, `charge.uikitml`). El selector, once botones en el panel de inicio.

**PR 7 · Menú principal y Opciones en VR** (L) — hecho
- EMPEZAR, metas de hoy, columna HOY, modos, ejercicios, dificultad (galones, «Al fallo», la ficha de la ronda),
  Spotify; Opciones en pestañas, salidas del esquema de ajustes, con la tecla «?».
- **Las teclas, como las pulsa IWSDK** (lo pidió el usuario: la física del toque de los menús es la de IWSDK de serie):
  los botones de UIKit con su pulsación (el dedo o el rayo); las reglas de las teclas de RepArena (sólidas, imán,
  pegadas, retirar el dedo) no se portan. Lo que no es de la pulsación (la pantalla invisible detrás de cada menú, un
  apaño de rendimiento) se mide en las gafas antes de decidir.
- De RepArena: `src/60_ui.js`.

**PR 8 · Enemigos** (XL: partido en 8a, 8b, 8c y 8d)
- Todos los de RepArena, desde una tabla (robots, diablillo, puglin, lanzador, zombis, raptor, piratas, monstruitos,
  voladores…), con física: rodean los obstáculos, no se atraviesan, bailan al compás esperando; compuertas, cuentas de
  vida (`LIFE`), retratos y la tabla del desarrollador.
- De RepArena: `src/40_models.js`, `src/42_beasts.js`, `src/70_game.js`.
- **8a (hecho)**: los que traen su modelo y sus animaciones (zombi, zombi verde y gordo, velociraptor, los cuatro piratas
  y los siete monstruitos de las compuertas), desde una tabla (`src/combat/foes.ts`: `BEAST_DEF` y `ROBOT_KIND`); su
  resistencia, fuerza y dureza de la tabla del desarrollador (`devFoe`, sin la pantalla de la tabla: PR 23); el reparto
  entre los elegidos (`deal`); los puestos de ataque en arco con filas de espera (`robotSlot`, comparado con RepArena en
  `tests/compare/foes.compare.test.ts`: los mismos puestos); el golpe preparado (en el pulso con ritmo) con su fuerza y el
  retroceso; el baile al compás esperando (con ritmo marcado); las cuentas de vida (`LIFE`, `src/combat/life.ts`); y las
  fichas con retrato en Rivales, que eligen quién sale.
- **8b (hecho)**: el diablillo y el puglin, con las animaciones de la biblioteca (`anims.glb`, la Universal Animation
  Library) pasadas a su esqueleto (`src/combat/retarget.ts`: `beastRetarget`) y uno de sus tres colores al azar; el
  lanzador (un diablillo que se queda a 4,2 m y te tira piedras en parábola: apártate o párala con la mano;
  `src/combat/rocks.ts` y `rock-path.ts`: `throwRock`, `rockParry`, `updateRocks`; más deprisa cuanto más difícil,
  `throwK`). **Decisión del usuario en el PR 8b: los personajes geométricos (robots, drones, avispones; también las
  arañas del PR 11) no se migran por ahora**; la ficha del robot dice «Por ahora, no».
- **8c (hecho)**: los voladores con modelo de Quaternius (abeja, murciélago, Cthulhu y el dragón, que solo sale de jefe:
  PR 10). Su vuelo, el de RepArena tal cual (`src/combat/flight.ts`: `Flight`, con `FLYER_KIND`, `FLAP_HZ` y `gateKeep`,
  comparado con su `Flyer` en `tests/compare/flight.compare.test.ts`: 60 vuelos al azar, el mismo sitio y el mismo alabeo
  en cada fotograma y los mismos mordiscos); el modelo, el aleteo a su ritmo, el mordisco, el zumbido (`loopSound`) y la
  caída al morir, en `src/combat/flyers.ts` (`FlyerSystem`). Con los de tierra, uno de cada (como en RepArena); los
  drones y avispones (geométricos) no salen: si solo están ellos, abejas y murciélagos. Sus fichas, en Rivales.
- **8d (hecho; partido del 8c)**: las amenazas a media distancia (`taunt`), las formas de moverse de cada clase (Ajustes →
  Cada enemigo: `move_*`, `spd_*`, `pace_*`) y las esquivas. La lógica de RepArena tal cual (`src/combat/gait.ts`:
  `gaitPlan`, `Gait`), comparada con su código (`tests/compare/gait.compare.test.ts`: el ritmo de la marcha, el zigzag,
  las rachas, la amenaza y las esquivas, con el mismo azar); en `EnemySystem` se aplica pidiendo velocidad a la física. Los de las trampillas con modelo (cangrejo, seta, calavera), con
  los ejercicios de suelo (PR 11).

**PR 9 · Armas y defensa** (L)
- Rayos con el aspecto de RepArena, pistolas, espadas; escudo, guardia, esquiva, onda y burbuja (el puñetazo, la diana y
  la vibración ya están, del PR 3).
- De RepArena: `src/52_bolt.js`, `src/54_suporb.js`, `src/76_sword.js`, `src/77_guard.js`.

**PR 10 · Oleadas y premios** (L: partido en 10a, 10b y 10c)
- Dificultad entre oleadas, panel entre oleadas, «Al fallo», cartas de mejora (cada tres oleadas), enemigo dorado,
  relámpago y cofre; celebraciones en el marcador y trofeos dorados; el marcador elegido (C).
- De RepArena: `src/79_perks.js`, `src/70_game.js`, `src/60_ui.js` (`cheer`, `trophy`).
- **10a (hecho)**: las oleadas de RepArena (`src/combat/waves.ts`: `buildWave` con la escalera de enemigos y los jefes,
  `spawnGap`, `rampAfter`, los puntos), comparadas con su código (`tests/compare/waves.compare.test.ts`: 400 rondas al
  azar, los mismos enemigos con la misma resistencia y los mismos «entra en juego»). Cada oleada pide sus repeticiones
  (la resistencia de los que salen las suma); «Oleadas» (o «Al fallo», sin fin y con jefe cada 5); el descanso entre
  oleadas; el panel entre oleadas con el fundido leve; los jefes (el de tu clase a lo grande, el capitán, el dragón);
  la dificultad creciente solo con las oleadas superadas con soltura; los puntos y el combo; la victoria.
- **10b (hecho)**: los premios de `src/79_perks.js`, su lógica tal cual (`src/combat/perks.ts`: `Perks`, `Ghost`,
  `goldRoll`, `rushPlan`, `chestRoll`), comparada con su código (`tests/compare/perks.compare.test.ts`: 150 rondas al azar,
  las mismas cartas en el mismo momento, las mismas mejoras, escudos, combos salvados y vidas; y la carrera contra tu
  récord, el mismo texto); en la partida, `src/combat/rewards.ts`: las cartas en su panel (`perks.uikitml`), el halo del
  dorado, el relámpago, el cofre del Pirate Kit (`island.glb`: `Chest_Closed` y `Chest_Gold`) y el récord en el marcador.
- **10c (hecho)**: el marcador elegido (C: `board.uikitml`, con el rosco doble en un lienzo, `src/ui/board-ring.ts`), las
  celebraciones en su hueco del marcador (`message`, con su color) y los trofeos dorados (`trophy.uikitml`,
  `GameSystem.trophy`: el récord, el récord al fallo, el cofre).

**PR 11 · Ejercicios de suelo** (L: partido en 11a, 11b y 11c)
- Flexiones, inchworm, fondos, plancha con un brazo, plancha lateral y superman, con los avisos en el suelo y el
  marcador tumbado sólido.
- De RepArena: `src/70_game.js`.
- **11a (hecho)**: los detectores de suelo y sentado de RepArena tal cual (`src/exercise/floor.ts`: `FloorDetector`, también
  con las flexiones y la plancha con un brazo, ya listos para el 11b), comparados con su código
  (`tests/compare/floor.compare.test.ts`: 40 partidas al azar por ejercicio, los mismos sucesos en el mismo fotograma). Se
  juegan los fondos en silla, la plancha lateral y el superman: antes de empezar, quieto en la postura (RepArena:
  `calib`); tumbado, los voladores vienen bajos y, en el superman, esperan a que aguantes (`Flight` con `low` y `sup`,
  comparado con RepArena en `flight.compare.test.ts`).
- **11b (hecho)**: la batalla diminuta bajo tu cara (flexiones y plancha con un brazo): los bichos de las trampillas de
  RepArena tal cual (`src/combat/hatch.ts`: `HatchFoe`, `floorDetour`, `floorBoardKeep`; comparados con su `Spider` y
  `HatchBeast` en `tests/compare/hatch.compare.test.ts`), en la partida en `src/combat/hatch-foes.ts` (`HatchSystem`: las
  cuatro trampillas, `hatch.scene-asset.ts`, y el cangrejo, la seta y la calavera con su modelo); los voladores
  diminutos (`Flight` con `tiny`) y las oleadas de la batalla diminuta (`buildWave` con `tiny`), comparados también; el
  marcador tumbado en el suelo, que rodean; en la plancha con un brazo, cada brazo dispara a su lado.
- **11c (hecho)**: el inchworm de RepArena (`FloorDetector`, `inchworm`: la cabeza hasta la línea del suelo, las flexiones
  que dan fuerza a la onda y la vuelta; comparado con su `iwStep` en `floor.compare.test.ts`); en la partida, la línea, la
  barra y la salida en el suelo, la onda expansiva (que manda a los bichos a su trampilla con `HatchFoe.sendHome` y,
  desde ×2, hace daño) y los bichos 2,6 veces más lentos.

### Fase 2 · Alrededor de la partida

**PR 12 · Menú de muñeca, resumen, carátula del duelo y caricatura** (M: partido en 12a y 12b)
- De RepArena: `src/60_ui.js`, `src/64_intro.js`, `src/62_demo.js`.
- **12a (hecho)**: el botón MENÚ de la muñeca izquierda (`wrist.uikitml`: sale al mirarte la muñeca; con mandos, también
  X/Y), la pausa (`pause.uikitml`: seguir, recolocarse, terminar la ronda, menú principal), recoger el menú con la palma
  hacia abajo o el puño, el final de la ronda con el fundido a negro y el resumen (opción A: `summary.uikitml`;
  `src/core/run.ts`: `summaryOf`), y la ronda guardada en el historial de RepArena (`runRecord`, `kcalOf`; comparados con
  su `saveRun` en `tests/compare/run.compare.test.ts`).
- **12b (hecho)**: la carátula del duelo (`src/combat/duel.ts`: quién es el jefe y tu récord; `src/ui/duel-art.ts`: la
  ilustración, pintada en el menú a trozos; 7 s a 2,5 m con todo en negro; se salta con un botón o el pulgar arriba:
  `src/input/thumbs.ts`), la caricatura que enseña cómo se hace cada ejercicio (`src/ui/demo-art.ts`: junto al menú
  principal y, al colocarte o prepararte, a la derecha del aviso del centro) y los avisos de la vista
  (`src/ui/view.ts`: siguen la mirada sin ladearse; tumbado, en el suelo bajo la cara; en partida, fijos; no tapan lo que
  viene): el del centro (`center.uikitml`: la calibración con su barra, «¡PREPÁRATE!» con la cuenta atrás) y el breve
  (`toast.uikitml`: lo que pide hacer algo ya; las celebraciones siguen en el marcador). Todo comparado con RepArena
  (`tests/compare/view`, `demo` —el dibujo, llamada a llamada— y `duel`). El sistema: `ViewSystem`
  (`src/ui/view-panels.ts`).

**PR 13 · Carrera y progreso** (M)
- Experiencia, nivel, títulos y colores; misiones del día con su cofre y escudos de racha; campaña (7 regiones, jefes,
  estrellas); Progreso. Partido en 13a y 13b.
- De RepArena: `src/73_career.js`.
- **13a (hecho)**: la carrera de RepArena tal cual (`src/core/career.ts`, `days.ts`, `today.ts`: experiencia por repetición y
  perfecta, nivel y título, los colores que se desbloquean, las tres misiones de cada día con su cofre y los escudos de
  racha, los récords en plena ronda, la meta diaria), comparada con su código (`tests/compare/career.compare.test.ts`: 120
  temporadas de 14 días, con el cambio de hora; `today.compare.test.ts`). En la partida: la experiencia y las misiones al
  acabar la ronda (también al salir al menú), los trofeos («¡MISIÓN 2 DE 3!», «¡COFRE DEL DÍA!», «¡NIVEL 4!», «¡META DIARIA!»,
  «¡RÉCORD DE…!»), lo ganado en el resumen (el cofre y el nivel primero) y «Hoy: x de y min» en el descanso; el color del
  rayo normal. En los menús: las metas de hoy bajo EMPEZAR, la columna «HOY» (`hoy.uikitml`) y Opciones → Progreso (Nivel con
  los colores, Misiones y Semana).
- **13b (hecho)**: la campaña (35 niveles en 7 regiones por modo y ejercicio: Opciones → Progreso → Campaña, con el mapa de
  cada región, sus cinco niveles —el quinto, con jefe— y sus estrellas; jugar un nivel con el rango y las oleadas del nivel
  por encima de tus ajustes, `src/core/campaign.ts`; al acabar, el nivel con sus estrellas en el resumen y los botones
  «Nivel N», «Repetir» y «Mapa») y la carátula «METAS DE HOY» al entrar en las gafas (`src/ui/goals-intro.ts`: 8 s, con todo
  lo demás oscurecido; se salta con un botón, el pulgar arriba o una tecla).

**PR 14 · Página web y app del móvil** (L)
- La página con su índice y el formulario de ajustes, «Probar en el ordenador», la app del móvil (modelo C) y el
  logotipo para instalarla.
- De RepArena: `src/page.html`, `src/63_app.js`, `src/68_prefs.js`, `icons/`, `manifest.webmanifest`.
- **Hecho**: la página de RepArena (`index.html` y `src/page/page.css`, sacados de su `page.html`): arriba, los botones de
  entrar (VR; «Probar en el ordenador»; la realidad mixta, en gris hasta el PR 21), el índice (`nav.ts`), el modo y el
  ejercicio en fichas con su explicación (`pick.ts`: lo elegido, lo que suma la ronda y la caricatura), lo de hoy con tu
  nivel y misiones, el progreso y el historial (`today.ts`), las opciones comunes, el sonido, las del modo y el ejercicio
  (`form.ts`: salen del esquema; cada cambio, por `setSetting`, se guarda donde RepArena) y «Dentro del juego». La app del
  móvil (`app.ts`, modelo C) y el logotipo con el manifiesto para instalarla (`public/icons`). Comparado con RepArena
  (`tests/compare/today-page`, `form`: el mismo HTML) y probado en un navegador (la partida simulada comprueba la página,
  el formulario, la prueba en el ordenador y la app del móvil).

### Fase 3 · Los demás modos

- **PR 15 · Arcos** (L) — `src/71_arcs.js` y su parte de `src/70_game.js`.
- **PR 16 · Toques** (L) — `src/74_touch.js`.
- **PR 17 · Barras** (L): aparatos que se recuerdan, colgado, bosque nocturno, remolino y tentáculos — `src/72_bars.js`,
  `src/35_equip.js`, `src/32_forest.js`, `src/36_vortex.js`.
- **PR 18 · Travesía** (XL; seguramente 18a y 18b) — `src/75_trek.js`.
- **PR 19 · Sesiones** (M) — `src/66_session.js`.

### Fase 4 · Mundo y servicios

- **PR 20 · Entornos** (L): bosque de día, isla pirata, fondos realistas, luciérnagas y el estilo Realista como opción —
  `src/34_nature.js`, `src/39_island.js`, `src/56_motes.js`, `models/fondos/`.
- **PR 21 · Realidad mixta** (M): habitación escaneada o colocada a mano, que se recuerda — `src/37_room.js`.
- **PR 22 · Música** (M): Spotify y el compás — `src/65_music.js`. El usuario tendrá que añadir la dirección nueva en su
  panel de desarrollador de Spotify.
- **PR 23 · Sincronización, pulsómetro y modo desarrollador** (M) — `src/69_xfer.js`, `src/57_pulse.js`,
  `src/67_dev.js`.

### Fase 5

**PR 24 · Cambio de casa**
- Repaso de todo frente a RepArena en las gafas y de rendimiento (72 imágenes por segundo); la dirección vieja de
  RepArena lleva a la nueva (un PR en el repositorio viejo); esta pasa a ser la única.
- Hecho: `merinoantonioonu-source.github.io/reparena/` lleva a `…/reparena-xr/` (con lo que traiga la dirección) y RepArena
  sigue entera en `…/reparena/clasica.html` mientras lo aplazado (armas, Travesía, Sesiones, realidad mixta) llega aquí; las dos
  comparten los datos (el mismo sitio). Pruebas de cada ejercicio con movimientos de persona (`tests/unit/exercises.test.ts`).
  Rendimiento: el medidor de fotogramas («Medidor de fotogramas», Ajustes) y el registro de tirones de RepArena (la página lo
  resume al salir de las gafas). En el emulador, una ronda de Combate con el bosque pinta unas 170 llamadas y 370 000
  triángulos por ojo (casi todo, los árboles y sus contornos); hay que mirarlo con el medidor en las gafas.

## Notas para el siguiente PR

### Los paisajes, con lejanía y con vida

- `src/env/far-land.ts` (puro) y `far-land-look.ts`: las capas del horizonte (tangente del ángulo a la que llega cada una), una malla en el infinito que comparte los uniformes del
  cielo (`FarLand`). `src/env/meadow.ts` (puro) y `meadow-look.ts`: la hierba (2000 matas de 15 triángulos como mucho) y `TrekMeadow`, que sigue las cuestas con 12 alturas (`hills`)
  en las mismas filas de la rejilla del césped: si cambia `GROUND_CELL` o el tamaño del césped, cambian `HILL_Z0` y `HILL_STEP`. `src/env/low-air.ts`: aves y bruma.
- `Put.far`: el bosque de más allá (`farWoods`, `placement.ts`) va con los modelos de lejos; son otras mallas que las de los árboles cercanos.
- El cielo de día se pinta sin pasar por el lineal: el azul y el horizonte se aclaran en el sombreador (`pow(…, 0.62)`), no en `sky-plan.ts`; de noche, como estaba.
- Coste, medido en el ordenador: el bosque, la aldea y el risco, entre 70 y 105 dibujos y de 215 000 a 430 000 triángulos por imagen. Falta verlo en las gafas.
- La fortaleza no se ha tocado (ya tiene sus mesetas y sierras).

### El vuelo en flexiones, como un ave

- `src/modes/trek/plat/wing.ts` (puro): `Wing` lee el pecho (0, brazos estirados; 1, la flexión entera) y dice lo que se baja (`sink`, que crece al aguantar), el
  empujón (`lift`, `part`), el aletazo completo (`beat`) y el ritmo (`power`); `Lift` lo pasa a metros, con lo que devuelve de lo caído. Lo usan `Glider.stepWing`
  (números, `BIRD`) y `MapFlight` (`MAP.wing…`, si `MapIn.wing`).
- El ajuste es nuevo, `flyWing` (0, como un ave), y sustituye a `flyAlt`: con la clave de antes, la media flexión guardada en las gafas habría tapado el cambio.
- Lo que hay que mirar con el usuario: si el picado tarda demasiado en llegar (`WING.hold`), si estirar «despacio» se distingue bien de una flexión lenta
  (`WING.slow`, `quick`) y si el vaivén de cada flexión marea (`BIRD.sink`).

### Los mapas, antes a la vista

- Medido aquí con un «Google» de pega (un servidor con índices encadenados, 250 KB por trozo, 120 ms de retraso y 50 Mb/s): el suelo de debajo, de 14 a
  3 s; sin huecos, de más de 14 a 3 s; todo a su nitidez, de 22 a 11 s; saliendo desde el menú, el suelo al momento y todo a los 7 s.
- `map-load.ts` (puro): `Sketch` (el error ×6 hasta que no queda nada pendiente, luego de una vez; no es el `errK` que hacía cargar la ciudad tres veces: son
  muy pocos trozos), `carpetError` (el mismo detalle en todas direcciones, al final de la cola menos lo de debajo de ti), `parseJobs` (con 6 fijos, los trozos
  bajados esperaban turno), `WarmWish` y `Visit` (el pase de Google se reutiliza: con otro pase cambian las direcciones y el navegador no reconoce lo bajado).
- `MapSystem.warm`: en el menú, con una cámara propia en el sitio de salida, hasta `LOAD.menuMB`. `end` ya no suelta los mapas: lo hace `release`.
- **Pendiente con el usuario**: el registro del mapa («Volar sobre el mapa» en la página) dice ahora «listo en el menú a los N s» y «boceto a los N s»: con eso se
  sabe si en su wifi lo que tarda es bajar o preparar. Si el menú va a saltos con un vuelo elegido, `LOAD.jobsMenu` y `LOAD.menuMB`.

### Enemigos: los pies que pisan, el acecho, la cojera y el cuerpo en el aire

- `src/style/feet.ts` (`Feet`, `reach`, `legsOf`): se engancha en `Flesh` y vale en todos los modos. Medido en partida, los pies resbalan de tres a
  ocho veces menos. Solo clava el que en el mundo está casi quieto. Hasta 13 m; más lejos no se nota.
- `drama.ts`: `Prowl` (fila de atrás, sin música) y `limpAt` (por debajo del 55 % de vida). En `enemies.ts`, `goal` es a dónde va: su puesto o su acecho.
- `flight.ts`: `Poise`, el cabeceo y los tumbos de los de Combate. Los de fuera de las compuertas tienen lo suyo en `winged.ts`.
- **Pendiente con el usuario**: lo que se apartan al acechar (`PROWL.reach`) y si la cojera se nota de más (`limpAt`).

### Bastones: la coreografía, con la música y con orden

- `batChart` (`src/modes/flow/bat.ts`) ya no tira dados: `BAT_FOCUS` (los siete gestos, de la mano derecha; la izquierda, en espejo) y `batPlan` (el
  orden). `BatNote.b` es el paso desde el principio de la oleada y `f`, su frase; con ellos, `retime` vuelve a colocar las que no han salido.
- `flow-system.ts`: `barAt` busca el compás de la canción, `follow` corrige el reloj poco a poco (`SYNC`) o recoloca, `stepBeat` pinta el aro y dice el
  ejercicio. La ronda sigue de una oleada a otra en `phrase`.
- **El ritmo, exacto**: `bpmNow()` (`beat-hub.ts`) da los decimales de la canción; el ajuste `bpm` sigue redondo. `Bpm.follow` corrige `beat0` en cada
  lectura de Spotify (mediana de siete). Las canciones guardadas sin decimales se vuelven a pedir solas. Para algo a compás, `bpmNow`, no `num('bpm')`.
- Spotify ya no dice dónde empieza cada compás a las apps nuevas: se cuenta desde el principio de la canción, y en las que tienen una entrada a
  destiempo la frase puede ir corrida. **Pendiente con el usuario**: si pasa a menudo, y la altura de cada gesto (`BAT_FOCUS`).

### Oblicuos: el zigzag, la peña larga, los lados repartidos y el giro de verdad

- Todo en `src/modes/arcs/abs.ts`: los retos `zig` y `long` de `AbsCore`, y `buildAbsWave` con `AbsSides` (la parte de oblicuos, cuáles salen y
  `bal`, la cuenta de los lados, que `arcs-system.ts` guarda de una oleada a otra en `absBal`). `AbsSpec.secs` es el tiempo justo hasta el siguiente.
- `crossed` (la mano contraria, al otro lado y más allá de la cabeza) es la única manera de saber que el tronco gira: las gafas no lo ven.
- Un golpe en un zigzag pone `soft` a las rocas que le quedan (`zigOut`). La peña larga que te da se juzga en el acto y se hunde (`sinkT`).
- Lo que se ve, en `river-look.ts` (`window`, `longRock`). Sin las piezas del río aún, los dos son el paso entre rocas de siempre.
- Pruebas en `tests/unit/arcs-abs.test.ts`. **Pendiente con el usuario**: el ritmo del zigzag (`ABS.zigGap`), lo que dura la peña (`ABS.longT`) y lo
  lejos que queda la liana (`ABS.ropeX`).

### Arcos de pie: el muelle, la prensa y las aspas

- `src/modes/arcs/stand-force.ts` (lógica pura: `ForceCore`, con `kind` `bell`, `press` o `vanes`) y `stand-force-look.ts` (`ForceLooks`, un montón
  que se reutiliza, hecho en el menú). Salen de la cola con `standMix` (`spring`, `press`, `vanes`) y viven en `stands` de `arcs-system.ts`
  (`addForce`, `stepForce`), al lado de los `StandXCore`. El arco del muelle es un `ArcCore` normal; `ForceCore` solo lleva la campana y la carga.
- La prensa y las aspas se paran contigo (`phase: 'with'`): `wait`, lo que tarda en salir lo siguiente; `left()`, lo que les queda (para los orbes).
- La campana, `sounds/de-serie/campana.ogg` (receta en `tools/sonidos/g_avisos.py`), sube de tono con la carga (`SND.bell`).
- Pruebas en `tests/unit/arcs-stand-force.test.ts`. **Pendiente con el usuario**: el tiempo entre el arco y la campana (1 s, `BELL.gap`), su altura
  (`BELL.up`) y el ritmo de la prensa (`PRESS.down`).

### Premios: una meta, un cofre y una racha

- El usuario no entendía el cofre del panel: se abría solo al cumplir tres misiones, y una («gana una ronda sin que te golpeen») no se podía
  cumplir «Al fallo». Fuera las misiones, los escudos y la lámina de entrada; la campaña, escondida con `CAMPAIGN` (`career.ts`): con `true`
  vuelve su pestaña. Lo guardado no se borra (`Career.old` conserva los campos que ya no se usan).
- Los colores ya no salen por nivel: los que se tenían por él se apuntan en `own` una vez (`cols`). Los nuevos, del cofre, en orden.
- `Menu.tick` (nuevo): lo que se mueve en un menú en cada fotograma sin repintarlo. Una tecla fuera de la bandeja (la del cofre) se añade a
  `m.widgets` tras `openMenu`, con `flatKeys` y `upTex`.
- `PrizeSystem` sirve también en el menú (`renderOrder` 30, por delante de las teclas); iconos nuevos `hands` y `bolt`.

### Arcos: el vuelo de las armas, sin quiebros

- El usuario: «la trayectoria que describen hasta colocarse en la pasarela… hace una especie de quiebros que jamás ocurrirían en la realidad».
  Eran tres cosas puestas encima de la curva (`BladeCore.path`): la onda de lado y de alto, el amago de la rueda (medio metro en 0,44 s) y el
  frenazo para asentarse 0,55 s antes. Fuera las tres. Ahora la curva es una y fija, y el aire solo cambia lo deprisa que se recorre (`gone`):
  si frena solo el avance, el rumbo se va de lado al salir y vuelve. Medido: el giro más brusco, de 330°/s a unos 50°/s; los cambios de
  sentido de la curva, de hasta 6 a ninguno (lo vigila `arcs-blades.test.ts`).
- La variedad que daba el amago la da ahora por qué lado llega la rueda (`cross`).

### La cabeza fantasma y las frutas (tercera de tres entregas)

- El usuario: «el dibujo es muy poco realista y tosco, así como las frutas en todo el juego, que son horrorosas y poligonales». La cabeza
  eran un huevo y un cilindro deformados; las frutas, las del Food Kit de Kenney (de 104 a 196 triángulos casi todas, de colores lisos).
- **La cabeza** (`tests/cabeza-glb.mjs` → `public/models/cabeza.glb`; la pinta `src/modes/arcs/ghost-head.ts`): el cuerpo de MakeHuman (CC0,
  los datos vienen en el paquete `ara3d-data` de npm: no hace falta en el proyecto, solo para rehacerla), la media de hombre y mujer y de
  sus tres orígenes, con el pelo, los ojos y lo que lee el sombreador en cada vértice. Son **dos dibujos de la misma malla**: el primero
  escribe solo la profundidad (si no, la otra oreja y la nuca se traslucen por la cara). El párpado baja de verdad: `_LID` es la diferencia
  entre la cara con los ojos abiertos y cerrados. Tumbada bajo el puente se la ve desde abajo: ahí el cuello no se esfuma, se corta.
- **Las frutas** (`tests/frutas-glb.mjs` y `tests/frutas/` → `frutas.glb` y `tex/fruta.webp`; las pinta `src/style/fruit-skin.ts`): esculpidas
  aquí, de una sola pieza cada una (antes, hasta tres dibujos y sus contornos), con su versión de lejos (`lejos`) colgando. El color va
  en los vértices en raíz cuadrada (con 8 bits, los oscuros salían a escalones) y lo fino, en el sombreador. Las pepitas de la fresa y los
  ojos de la piña van en una red de puntos en espiral que calculan igual el taller (que les hace el hoyo) y la piel (que los pinta): si se
  toca una, la otra (`RED` y `FRUIT_NET`; lo vigila `fruits.test.ts`).
- **La tinta** tiene un grosor fijo en el mundo pasados 2,5 m (1,7 cm con el ángulo de las gafas): los rabillos, el penacho y las uvas eran
  un borrón negro. Cada vértice trae ya hacia dónde se empuja y cuánto (`_OUTN` → `aOutN`: su largo es el grosor, 1 en lo demás). De paso,
  no hay que calcularlo al cargar.
- **Fallos que había y ya no**: la cabeza fantasma tapaba la manzana que hay que coger (ahora va justo detrás, con la manzana a la altura de
  la boca); las frutas del mapa llevaban una bola clara de borde duro que las dejaba lavadas (ahora, un resplandor por detrás); la primera
  fruta de la cuerda daba un tirón (su sombreador se compilaba al colgarte: ahora, en el menú, `FleshSystem`).
- **Medido con el Chromium sin gafas**, dibujos y miles de triángulos por imagen, la Travesía entera con el mismo recorrido, de media (y lo
  máximo), antes → ahora: bosque, 168 y 265 (208 y 297) → 104 y 271 (114 y 319); risco, 46 y 367 (68 y 400) → 46 y 352 (54 y 394); islas,
  78 y 364 (84 y 388) → 51 y 364 (64 y 397); costa, 137 y 254 (147 y 272) → 56 y 250 (62 y 270). El tope sigue siendo 217 y 401.
  Nada se compila en plena ronda (Travesía a pie y volando, la cuerda y los abdominales). *Falta verlo en las gafas.*

### Arcos: las armas de los robots, de verdad (segunda de tres entregas)

- El usuario: «hay una espada que viaja volando sin que su hoja pudiera cortar, sino que es como si fuera a golpear con la parte plana».
  Era verdad en las tres: los modelos del kit se ponían a lo largo de X sin mirar hacia dónde quedaba el filo, y giraban en un plano que
  no era el de la hoja. Ahora cada arma se forja en `tests/enemigos/armas.mjs` ya puesta para cortar (punta en +X, filo en +Z, giro en Y,
  origen en su centro de masas) y `BladeCore.ang` siempre baja: el filo va por delante, y `turn` ajusta la velocidad de giro para que
  llegue de punta.
- **El tiempo** (`bladePlan`): antes volaban a la velocidad de los arcos (unos 2 m/s: flotaban). Ahora vuelan a la suya (de 3,9 a 4,8 m/s) y
  la diferencia la esperan en la mano. Lo que sale detrás por la compuerta no puede ser alcanzado: si hace falta, el arma va algo más
  despacio o lo siguiente espera un pulso más (`gap`). Por eso puede haber dos robots a la vez, y la cola se mira por adelantado
  (`ahead`).
- **El camino** (`path`): la curva de la hélice y la rasante llega delante de ti en el último segundo (con la diagonal, el ancla llegaba
  por la esquina de la vista: a 0,4 s, a 41° de lado y 39° por debajo). La rueda se asienta 0,55 s antes.
- **El gesto**: visto desde los ojos del jugador, el arma quedaba escondida tras el robot hasta que la soltaba. Por eso la alza
  («presentación», de 0,3 a 0,5 s) antes de coger impulso. Un gesto nuevo, míralo desde ahí, no de lado.
- **Medido** (con el cuerpo de prueba, 80 s de `cabo`, antes → ahora): con robots, 74 dibujos y 70 000 triángulos de media → 69 y 71 700; lo
  máximo, 96 y 85 000 → 89 y 88 600. Nada se compila en plena ronda. En 260 s de cada uno en cuatro rangos y sitios (con música, por
  el paisaje y en fiebre), las 117 armas salieron de un robot y dos rozaron una farola.
- `tests/retratos-xr.mjs` no compilaba desde el PR G (el cómic mira ahora `UIKit`): arreglado.

### Arcos y Flow: la fiebre que se acaba, los truenos, la copa y los mandos (primera de tres entregas)

- Encargo del usuario del 25/12/2026, de seis puntos; aquí, cuatro: la fiebre que no se acababa nunca, los truenos, el sonido de pasar un
  obstáculo y los mandos que no se detectaban al cogerlos en Flow. Las armas de los robots de Arcos, y la cabeza fantasma y las
  frutas, en las dos siguientes.
- **La fiebre** (`src/modes/arcs/state.ts`): solo la apagaba un golpe. Ahora `arxFeverStep` lleva su tiempo (`arcFeverSecs`) y `heat`
  cuenta los limpios hacia la siguiente (la racha, `streak`, sigue aparte: la usan los abdominales). `arxWait` acorta la espera entre lo
  que sale. Medido con el cuerpo de prueba (`cabo`): de 14 a 22 por minuto; de pie y con abdominales, sin golpes de más. En los
  abdominales, si la fiebre pilla el final de la oleada, su tiempo corre durante el jefe.
- **Los truenos** (`src/env/storm.ts`, `boomDelay`; `SND.thunder(near, big)`): el del rayo ya no se calla con Spotify. La lluvia se callaba
  (es ambiente, y así lo había fijado el usuario) hasta que eligió oírla: con una canción, `bedMix(…, song)` deja solo la lluvia, a
  `RAIN_SONG`: medido lo que sale por los altavoces, unos 10 dB por debajo de una canción de entrenar en una tormenta y unos 13 si solo
  llueve, con el Spotify del juego al 80 %. (El reproductor web no iguala el volumen de las canciones: con una más callada, la lluvia
  queda más cerca.)
- **Los sonidos** (`tools/sonidos/g_golpes.py`): el «de moto» era un diente de sierra que bajaba de tono al cruzarte (`arco-pasa`, y también
  `zumba`). `SND.cleared` es ahora un aviso (`cue`), a su tono.
- **Los mandos**: ver Fallos de IWSDK. Probado con las gafas emuladas en las tres formas en que el navegador puede dar las cosas (la
  versión publicada fallaba en las tres). Si vuelve a pasar, el diagnóstico apunta ahora qué da el navegador (`entrada: …`) y cuándo se
  coge o se deja cada mando.

### Sonidos: escuchar y cambiar (la página)

- El usuario echaba de menos la sección del juego antiguo y pidió mirarla allí (excepción a no consultarlo, solo para esto). Allí se
  escuchaba y se apagaba cada sonido; aquí, además, **se elige cuál suena**. `src/page/sounds-page.ts` pinta la lista, que sale de las
  tablas de `sounds/LEEME.md` (un sonido nuevo, con su línea allí, aparece solo).
- `src/audio/picks.ts` (puro): lo apagado (`reparena3-sndoff`, como siempre) y lo elegido (`reparenaxr-sndpick`, solo lo que se ha
  cambiado; en `SYNC_KEYS`). `resolve(n)` dice qué archivos suenan; el motor (`SoundSystem.repick`) suelta los de antes y prepara los
  nuevos sin recargar. Los de serie que tapa un MP3 del usuario también están en el catálogo (`~serie`), en `lazy`: no se bajan si no
  se eligen. `asIs` sustituye a `isOwn`: lo elegido suena tal cual, sin los cambios de tono del de serie.
- En la página suenan con un `<audio>` suelto: el del juego está dormido con la página a la vista.

### Zancadas que no cargaban (tras el PR G)

- **Lo que contó el usuario**: en Combate, con zancadas, ni bola ni disparo por más que bajara. **Reproducido** en el navegador con
  «Espadas» puestas y las manos desnudas: `swSides` salía del ajuste, no de lo que hay en la mano, y la repetición cargaba una hoja que
  no se ve (`Swords.held` pide el mando). Igual en la sentadilla, la zancada lateral y el patinador. Ahora las manos con espada las
  dice `SwordHands` (`src/combat/sword-logic.ts`, puro): las que llevan mando; si un mando deja de verse un momento, vale lo último.
  La cortinilla mira lo mismo (`fireNow`).
- **Además**: con un pie delante todo el rato (23 cm de recorrido, 33 desde de pie) la bola se quedaba cargada sin disparar, porque
  pedía volver a subir un 90 % de lo pedido, y la referencia bajaba a esa postura. `VertConfig.rise` y `sag`, solo en la zancada.
- **Al probar armas, prueba también con lo que no se lleva en la mano**: el cuerpo de prueba llevaba siempre las manos desnudas y
  el ajuste de serie, y esto no salió.
- No probado en las gafas. No se sabe seguro si el usuario tenía las espadas puestas; si vuelve a pasar, su diagnóstico.

*(Las deja quien acaba cada PR: lo que el siguiente tiene que saber. La más nueva, la primera.)*

- **Jugabilidad y funcionamiento** (PR G, el último del encargo del 23/12/2026). Se jugaron los ejercicios de los seis modos en el
  navegador con un cuerpo simulado que hace las repeticiones, esquiva y apunta (cómo, abajo). Lo que hay que saber:
  - **Las perfectas** (`grade`, `OVER` y `ChainDef.quick` en `standing.ts`): se juzgaban en el instante de pasar por lo pedido, con la pesa aún
    subiendo, así que en los curls, la elevación frontal, los antebrazos, el swing, la sentadilla con salto y el patinador no podía salir
    ninguna (de los 51 curls grabados en las gafas del usuario, 1; ahora, 25). Ahora, con la repetición acabada. Lo que hace falta para que
    **cuente** no cambia: `tests/replay` sigue dando las mismas repeticiones (`OLD_PERFECT` dice qué capturas llevaban la marca vieja).
    Como la perfecta quita el doble, con enemigos duros la oleada se acaba con menos repeticiones de las pedidas (ya pasaba con las sentadillas).
  - **El ritmo de Combate** (`src/combat/pace.ts`): salían al de una tabla. En los curls, que se tardan casi el doble de lo que decía, acababas
    rodeado por bien que lo hicieras; en los de piernas, que dan dos rayos por repetición, se pasaba media oleada sin nadie. Lo aprendido, en
    `reparenaxr-pace` (no viaja con la sincronización: es de quien lleva las gafas).
  - **Las series de Toques** (`series.ts`), **las figuras de las pompas** (`bars/targets.ts`) y **la furia del jefe de la Travesía** (`BOSS_FURY`)
    son lo que quita la monotonía: la oleada pide lo mismo y dura lo mismo.
  - **Barras**: las pompas, siempre listas para la repetición siguiente (`BarField.pace`: lo que tarda la persona) y se revientan con la cabeza
    (`TOUCH`, 6 cm); antes contaba media dominada si la pompa estaba a mano. Colgado se cuentan segundos y la ronda se guarda (`HOOKS.hangSec`).
    La cuerda resbala a los 2,8 s de parar (`ROPE.slideAfter`), no en cada remo.
  - **Subir o bajar de rango** (`rankfit.ts`, `GameSystem.rankAsk`, `endMenu`): el usuario eligió el resumen, con un botón más que solo sale
    cuando toca. En Barras colgado no hay perfectas: vale como tal ganar sin soltarse.
  - **Los voladores del parapente y de la Travesía volando** cogen carrerilla: antes, una vez lanzados, no había forma de esquivarlos de lado.
  - **Ajustes que no hacían nada**: «Los rayos iluminan» (`SHOT_FLASH`) y «La música manda» (`rushIn`, `gateGlow`, `BEAT` para todos) ya
    funcionan; los de lo aplazado no se ofrecen (`SOON`, `rules.ts`; lo guardado no se toca). Las fichas de Rivales, solo las de quien sale.
  - **La página**: `index.html` y `pick.ts` puestos al día; `page-pick.test.ts` comprueba que cada ejercicio tiene su ficha.
  - **Las cortinillas `trek-curl`, `trek-curl2`, `trek-frontsq` y `trek-jsquat`** se quedan dibujadas y con su texto (`EX_DRAWN`,
    `catalog.ts`) aunque esos cuatro ejercicios ya no se ofrecen en la Travesía: nunca se pudieron jugar.
  - **Jugar solo en el navegador**: `window.__rx.game` da acceso a la partida; el cuerpo simulado son la cabeza y las manos puestas en cada
    fotograma, justo antes del paso del mundo, con los movimientos de `tests/unit/exercises.test.ts` (`GOOD`). En Combate, la física va en otro
    hilo: hay que ceder el paso entre fotogramas (`await`), o los enemigos no andan. El rango y los ajustes de cada ejercicio se recuerdan
    entre rondas: ponlos **después** del ejercicio.
  - **La memoria de la tarjeta gráfica crecía sin parar**: con la reserva de dibujos de los menús llena (a los pocos menús), cada dibujo nuevo
    se tiraba de la lista nada más nacer y ya nadie lo soltaba: unos 10 MB por ronda (el resumen) y unos 25 por cada paseo por las pestañas,
    y se repintaba todo cada vez. Ahora la reserva es `TexKeep` (`src/ui/ra/tex-keep.ts`, pura, con su prueba): lo recién pintado entra en uso
    y se va lo más viejo. Y de cada enemigo que salía se quedaba la tabla de sus huesos: `freeBones` (`flesh.ts`) al quitarlo. Puede ser parte
    de los tirones que se quedaban hasta salir de la app (el vuelo de pie sobre el mapa): *sin confirmar en las gafas*. Se comprueba con
    `renderer.info.memory.textures` al acabar varias rondas iguales: desde la segunda o la tercera no debe subir (los seis modos, probados; el
    montón de JavaScript tampoco crece). El diagnóstico dice cuántas hay («Memoria: …»).
  - **Lo que se prepara en el menú se perdía**: los modos piden sus copias (`warmKeep`) al arrancar, antes que la partida, que es quien
    engancha la lista (`warmHook`): hasta entonces `warmKeep` no hacía nada. El primer arco, el primer biombo, la primera cuchilla, los
    objetivos de Toques, las pompas, la cuerda, el cielo, el mar… se compilaban al aparecer, en plena ronda (un tirón cada uno). Ahora
    esperan en `early`: el menú deja hechos 82 sombreadores en vez de 54 y, al empezar la primera ronda, hay 133-139 en vez de 112 (en las
    gafas se compilan casi todos ahí, con la carátula en negro: puede durar algo más). Lo que se hacía al necesitarlo, también en el menú: el
    cofre del descanso (`Rewards.chestMake`), el río de los abdominales y uno de cada reto suyo (`RiverScene.samples`), los tentáculos del
    charco, y el suelo y el lago de la montaña de la cuerda. Y al empezar la ronda, antes de compilar lo que falte, se le pone el cómic a lo
    recién hecho (`comicScan` en `warmHook`): sin él se compilaba otra versión y la buena, segundo y medio después. Cómo se ha comprobado:
    una ronda pintada con cada ejercicio, apuntando en `renderBufferDirect` quién añade un programa a `renderer.info.programs` pasada la
    carátula: ninguno.
  - **El grupo de esas copias no se recorre** (`updateMatrixWorld` vacío y `noComic`): Three recoloca en cada fotograma también lo escondido, y
    ahí hay unos 3.200 objetos (casi todo, huesos), más que en el resto de la escena. Recolocarla pasa de 1,95 a 0,70 ms por fotograma, y el
    repaso del cómic, de 1,3 a 0,7 ms (medido en el ordenador, en el menú; en las gafas, varias veces más).
  - **La partida simulada** (`tests/e2e/run.mjs`): quien no dispara ya no ve salir al siguiente (el ritmo): entre los dos jefes se quita el
    primero. Nuevo: la ronda colgado se guarda y el resumen propone subir de rango, sube solo al pulsarlo y se deshace.
  - **Medido con el Chromium sin gafas** (dibujos y miles de triángulos por imagen): el bosque de Combate de noche, 111-122 y 293-295; las tres
    compuertas abriéndose a la vez, 124 y 74 en la fortaleza y 157 y 290 en el bosque; dominadas, 60-63 y 83-85; remo, 62-72 y 64-68; la
    Travesía con su jefe, 84-138 y 249-316. El tope sigue siendo 217 y 401 000. *Falta verlo en las gafas.*
- **Los sonidos de serie, rehechos** (PR 209). Lo que hay que saber:
  - **Lo que se encontró**: los 66 fabricados al vuelo eran pitidos y ruido filtrado, cada uno a un volumen; seis o siete hacían de comodín
    (el golpe de chapa valía para la roca, el cristal, el barril y el escudo; la bocina, para cambiar de brazo); siempre el mismo archivo,
    con el tono al azar también en los avisos (desafinaban entre ellos); los continuos cortaban en seco (un chasquido) y el primero de cada
    clase llegaba tarde (IWSDK lo cargaba al pedirlo).
  - **Los MP3 del usuario (`sounds/*.mp3`) no se tocan**, y mandan. Los nuevos, 210 archivos `.ogg` en `sounds/de-serie/`, salen de las
    recetas de `tools/sonidos/` (con su `LEEME.md`; licencias en `sounds/CREDITOS.md`), al volumen de los suyos.
  - **Versiones** (`soundUrls`: `nombre`, `nombre-2`…): cada fuente lleva la suya y se turnan. **`cue`** en `SOUNDS`: a su tono. **Carga por
    adelantado**: `warmList(modo)`, tres a la vez desde el primer toque; la partida simulada falla si algo llega tarde (`SOUND.cold`).
  - **Continuos** (`loopSound`): entran y salen en 0,12 s, `mix(volumen, tono)` mientras suenan y, en pausa, callan solos. Nuevos en el juego:
    el láser de Arcos, el remolino, el haz de la espada láser, y cada volador con el suyo (`FLY_LOOP`).
  - **No se han podido oír al hacerlos**: se han comprobado midiendo (volumen, picos, arranque, empalme) y con un clasificador de sonidos.
    Lo que diga el usuario al oírlos en las gafas, manda.
- **Las cortinillas, rehechas** (PR 208; encargo del usuario del 24/12/2026: «haz una auditoría de las cortinillas del juego y mejora su
  estética, la claridad de la información que presentan y las caricaturas que contienen»). Lo que hay que saber:
  - **Lo que se encontró**: 7 de los 39 ejercicios enseñaban la cortinilla de otro (con su nombre y su figura: el press de pecho, la
    zancada lateral, el patinador, los abdominales de Arcos, las flexiones de la Travesía y los dos de Flow); textos equivocados o a
    medias («DISPARO AUTOMÁTICO CADA SEGUNDOS», «SI CAES, EL REMOLINO SE CIERRA»); datos que ya no eran verdad (el charco, la cuerda, el
    parapente y el vuelo salían como si no existieran); letras pequeñas, torcidas y borrosas (la imagen llegaba a 15 px por grado; las
    gafas dan unos 25); figuras que cambiaban de persona y de proporciones, y a menudo solo una postura; faltaban las repeticiones, el
    aparato y cómo saltársela.
  - **El dibujo, sin letras**: `node tests/cortinillas-xr.mjs` pinta los 45 (y las 39 fichas del menú) con una sola figura
    (`tests/cortinillas/atleta.bin`: 195 KB, de MakeHuman, CC0; `pose.mjs` la dobla con las manos y los pies clavados donde toca), los
    aparatos y los enemigos del juego. Los textos los escribe el juego: `cortinilla-textos.ts` (qué), `cortinilla-ahora.ts` (con qué
    ajustes) y `cortinilla.ts` (cómo).
  - **Los números, como en el marcador** (`cortRound`): si un modo cambia en qué cuenta (repeticiones, metros, segundos, remos), también ahí.
  - **Pasos seguidos** (número y punta), **lo que puede venir** («o») y **además** («+»): `links`. En Toques, solo los movimientos
    elegidos (`TOUCH_MOVES`; sus láminas llevan las viñetas debajo del fondo: `cortSlot`).
  - **Se carga en el menú** y, si al empezar aún no ha llegado, se la espera en negro 1,5 s como mucho; luego, la carátula del duelo. Si
    falla, se vuelve a pedir a los 15 s. Al acabar, su textura se suelta (8 MB que antes se quedaban toda la ronda).
  - **La carátula del duelo** decía mal los segundos de colgarse (30 siempre) y sigue ahí, a la medida del panel nuevo (1600 × 900).
  - El ajuste se llama ahora «Cortinilla antes de cada ronda» (la misma clave, `intro`).
  - Los 64 `.jpg` de antes, fuera; pesan lo mismo que los de ahora (unos 3,5 MB).
  - **Probado** en la VR simulada (cinco rondas seguidas de modos distintos, y saltándosela con el pulgar arriba y con un botón del mando) y
    con el dibujo a tiempo, tarde y sin él; la partida simulada comprueba que sale la de cada ejercicio en dos rondas seguidas. *Falta
    verlo en las gafas.*

- **Los enemigos, más reales, más dramáticos y más agresivos** (PR H; pedido del usuario a mitad del encargo del 23/12/2026: «ahora parecen
  todos muñecos articulados muy simples»). Las mismas criaturas, sobre los mismos modelos. Lo que hay que saber:
  - **El taller** (`tests/enemigos-glb.mjs`, `tests/enemigos/`): los modelos de `public/models/` ya no se tocan a mano. Parte de los originales
    (`git show BASE:…`), los alisa y esculpe, les añade lo que les faltaba (párpados, dientes, garras, brazos y patas donde había muñones), les
    hornea en cada vértice `_HIDE` y el tinte, sus gestos (`gestos.mjs`, los de los monstruitos; `biblioteca.mjs`, los del diablillo y el
    puglin; `robots-gestos.mjs`) y una malla de lejos. Todos los enemigos, un solo dibujo cada uno (más su contorno).
  - **La piel** (`src/style/hide.ts`): un material `piel:<especie>` y una textura de relieve para todos (`tex/piel.webp`). El cómic la pone
    sola. **El cuerpo vivo** (`src/style/flesh.ts`): encima de la animación, la mirada, el peso, la respiración, los muelles de lo que cuelga,
    el temblor de rabia, los párpados y el golpe con su quemadura. Lo mueve `FleshSystem`, detrás de todos los modos.
  - **Nada se atraviesa a sí mismo**: lo pidió el usuario al ver un brazo saliendo de una boca (lo causaban gestos nuevos de este mismo PR, y el
    puglin y el diablillo ya lo hacían de antes). `roce.mjs` lo mide en cada gesto y `foe-selfhit.test.ts` lo vigila.
  - **«Tiempo llegada» es de verdad**: el rozamiento de la física les quitaba 0,25 m/s y nadie contaba el túnel de la compuerta: con 14 s
    tardaban de 20 a 36; ahora, de 13 a 17. En los rangos bajos se nota: aprietan más (el usuario puede subirlo en Ajustes).
  - **Lo cerca que llega cada golpe**, medido en los 21 enemigos y sus jefes: ni bocas, ni manos, ni armas a menos de 23 cm del ojo (antes, las
    garras del zombi a 12, el bastón del mago a 13 y el jefe cangrejo, dentro). Ver `room()` en `enemies.ts`.
  - **Pruebas que cambiaron de umbral**: `flight-sky.test.ts` (los voladores del press de pecho muerden a menos de 0,5 m, no de 0,4: ya no
    entran en la cara).
  - **Fallos que había y ya no**: el cíclope y el demonio de la Travesía flotaban 1,2 m sobre la hierba (ahora, en su tablado); tras derrotar a un
    jefe de la cuerda, los siguientes no salían nunca; la abeja y la piedra de la cuerda venían del techo, donde no se mira; las abejas de
    Barras volaban de espaldas y se te metían en la cara; los voladores caídos rodaban como pelotas o quedaban en el aire; los jefes y casi
    todos los enemigos de la Travesía no tenían voz; el combate en el cielo pasaba del tope de dibujos con el dragón oriental (219-264; ahora,
    36-101); las copias hechas en el menú se compilaban sin el cómic y daban un tirón al salir.
  - **Medido con el Chromium sin gafas** (dibujos y miles de triángulos por imagen): Combate con un grupo, 111-170 y 75-205; la cuerda, 56-78 y
    156-240 (antes pedía 475-522 000); Travesía con enemigos o jefe, 31-86 y 230-374; el cielo del parapente, 36-101 y 313-362; volando con
    jefe, 104-161 y 135-172; el río, 73-130 y 261-290; las abejas, 48-74 y 75-108. El tope sigue siendo 217 y 401 000. *Falta verlo en las gafas.*

- **Toques, Flow y los ejercicios de suelo** (PR F del encargo del 23/12/2026). Se jugaron uno a uno en el navegador con un cuerpo
  simulado en su postura (tumbado, en plancha, de lado, en la silla). Lo que hay que saber:
  - **Los avisos, por postura** (`src/ui/view-slots.ts`, puro): `viewPose()` dice cuál es (`up`, `prone`, `supine`, `sky`, `side`) y de
    ahí salen los huecos del aviso del centro, del breve, del logro y del panel entre oleadas. La colocación y la caricatura van
    juntas (`pairOf`); de lado, una sobre otra. Se apartan de los paneles por su **silueta** (`rectOf`), no por un círculo.
  - **Los avisos «doblados» al calibrar los abdominales**: el aviso se quedaba con el giro del instante en que salió, a medio tumbarte.
    `lazyAt` lo endereza ya mientras acabas de echarte (`V.lie`). El arreglo anterior (el panel de la izquierda del río) no era la causa.
  - **En la pausa** no corre la partida: lo que se vea y no deba, se esconde en la rama `GAME.paused` de `GameSystem.update` (el aviso
    del suelo y el rojo del golpe se quedaban encima del menú; y la cuenta «SEGUIMOS · 3, 2, 1» no se pintaba).
  - **Toques** (`touch-look.ts`): los objetos salen de un montón (`TouchLook`; nada se crea en la ronda) y todo —el tubo, las flechas, la
    carcasa de acero, la tinta, los trozos— va en un solo sombreador (`neonMaterial`, `touch.scene-asset.ts`): un objetivo es uno o dos
    dibujos. Cerca de los ojos se desvanece (un aro por el que metes la cabeza no puede tener nada opaco).
  - **Las compuertas y las trampillas**, fundidas (`src/scene-assets/lib/site.ts`): de 30 a 10 dibujos por compuerta y de 28 a 5 por
    trampilla. El inchworm, con las tres compuertas y las trampillas, pedía 234 (más que el tope): ahora, 79 como mucho.
  - **Medido con el Chromium sin gafas**, dibujos y triángulos por imagen, antes → ahora: Combate con las compuertas a la vista, bosque
    134 y 279 000 → 78 y 279 000, fortaleza 101 → 45, cementerio 128 → 72; las trampillas en plancha, bosque 185 y 280 000 → 88 y
    294 000, cementerio 179 → 82; Toques de pie (Slam), 109-151 → 50-70; Travesía en plancha, 113-201 y 260 000-266 000. *Falta verlo en
    las gafas.*

- **El bosque de noche de Barras (colgarse) y del taichí, de nuevo** (PR E del encargo del 23/12/2026; `src/modes/bars/grove.ts`, puro,
  `grove-look.ts` y `pit-look.ts`; lo une `hang-scene.ts`). Eran más de 500 cilindros y bolas sueltos sobre un suelo de un color.
  - **El reparto** (`groveLayout(semilla, wide)`): el claro mira a −Z, con una abertura delante por la que se ve la luna y por la que
    llegan las cintas del taichí. Lo alto, a 7 m o más (5,2 a tu espalda) y nunca delante del marcador; `wide`, con el marcador en
    «Compuertas». La semilla 0, siempre el mismo; con «Entorno distinto», otra en cada ronda.
  - **El suelo** (`groveGround`, `GroveMap`): una malla polar con dos corros en el centro que mueve el sombreador (la boca del remolino)
    y un mapa de 192 × 192 con la luz de la luna ya calculada (no hay sombras de verdad). Se hace a trozos (`step`): de una vez, son 50 ms.
  - **Sin tirones**: en el menú, un paso por fotograma; al empezar, el cambio con todo en negro; si no dio tiempo, se acaba mientras no se
    ve; y, como al colgarse aparece en plena ronda, antes se pinta un par de fotogramas encogido en un punto (sube mallas y dibujos).
    `warm.ts` sube ya también las texturas de los sombreadores propios (`texOf`).
  - **La luz**: `GROVE_LIGHT` y `GROVE_DIR` (`daylight.ts`); la niebla, `GROVE_FOG` (con el bosque, `EnvSystem.arenaFog` no la toca).
  - **El marcador de Barras va con el aparato** (`BarsSystem.front()`, `frontTurn` en `equip.ts`): antes se ponía respecto a la arena y,
    según cómo estuviera la barra en la habitación, quedaba a la espalda. El aro turquesa de tu sitio se esconde colgado (flotaba sobre el
    remolino), y también en la cuerda y en el parapente.
  - Medido con el Chromium sin gafas, dibujos y triángulos por imagen, antes → ahora: colgado, 145-160 y 28 000 → 56-67 y 250 000-272 000;
    taichí con sus cintas, 156-171 y 10 000 → 73 y 251 000 (el tope, el bosque de Combate de antes: 217 y 401 000). *Falta verlo en las gafas.*

- **La hora, las sombras, el viento y el sonido, en todos los modos** (PR D del encargo del 23/12/2026). Lo que hay que saber para lo
  que venga después:
  - **La luz** (`src/style/daylight.ts`, puro): el cómic no hacía caso de las luces de la escena, así que de noche solo cambiaba el
    cielo. Ahora hay dos juegos de uniformes con el mismo sombreador: `COMIC.land` (los materiales con `asLand`, puesto **antes** de
    que el cómic los prepare) y `COMIC.fig` (todo lo demás). `EnvSystem.stepLight` los llena en cada fotograma: nada recompila.
    `finalLight` junta la hora con la tormenta roja (`COMIC.uTint`), el eclipse (`COMIC.uK`) y el relámpago. Con foto de fondo, la luz
    de la foto (`photoLight`). El mapa lleva la de mediodía (`own`) y el bosque de noche de Barras, la suya (`GROVE_LIGHT`). El cielo de la fortaleza, `arenaSky`.
  - **Las sombras** (`src/style/foot-shadow.ts`): `foeShadow` y `bodyShadow`; no son sombras de verdad (la escena las tiene apagadas),
    son manchas que se piden en cada fotograma y se pintan de una vez. `SHADE.on` es el ajuste «Sombras».
  - **El viento** (`src/style/wind.ts`): `sway(material, cómo)`; el contorno de tinta se dobla con ello. Un material copiado pierde su
    `onBeforeCompile` y sus `defines`: hay que volver a ponérselos.
  - **El sonido** (`src/audio/ambience.ts`, puro): `AROUND` dice dónde estás y `bedMix` reparte los fondos. Los sonidos de fondo
    grabados eran muy flojos: `levelGain` los iguala al cargarlos.
  - **La textura de los kits**: `stony` (roca), `woody` (madera, con `aGrain`) y `leafTone` (hojas, con `aLeaf`), en el sombreador, sin
    imágenes nuevas. Los modelos del bosque, aligerados (`tests/aligerar-modelos.mjs`: de 3,9 a 1,8 MB) y con versión de lejos
    (`src/env/far-models.ts`, `Part.far`), que usa la Travesía a partir de 20 m.
  - **Las luces de noche** (`src/env/lamps.ts`): los faroles, las velas y las calabazas del cementerio y las ventanas de las casas. Una
    pieza nueva con luz, en `LAMPS`.
  - **Las piezas sueltas, juntas** (`src/env/join.ts`): las de pocas copias que comparten material van en una sola malla
    (`Scenery.place`); las que mece el viento y las que Arcos quita de la pasarela, no.
  - **El río de los abdominales** usa el cielo del bosque (`Scenery.open`) y tiene orillas con lomas (`river-bank.ts`: `bankY`).
  - **Fallos que había y ya no**: los mares de la isla, el risco, las islas del cielo, la Travesía y la cuerda llevaban la tormenta roja
    puesta siempre (un `new Vector4()` nace con `w` = 1); el mar de la costa y el agua de la cuerda salían casi negros (sin
    `#include <colorspace_fragment>`); las hojas y la hierba, del revés y amarillentas (`modelTexture`); manchas blancas en las hojas
    (`matte`); los dos renglones del mensaje del marcador se pisaban; el tiempo del marcador empezaba en negativo; el panel de
    indicaciones de los abdominales se quedaba puesto al acabar la ronda; las compuertas se veían en el río al venir de otro modo; el
    barco pequeño de la isla iba por encima del agua; los pájaros y los búhos no se oían; en la Travesía, lo lejano salía rosa.
  - Medido con el Chromium sin gafas, dibujos y triángulos por imagen, antes → ahora: bosque de Combate, 217 y 401 000 → 213 y 314 000;
    isla, 235 y 344 000 → 195 y 343 000; cementerio, 260 y 199 000 → 207 y 199 000; aldea, 221 y 346 000 → 211 y 264 000; risco, 215 y 278 000 → 197 y 245 000;
    Travesía por el bosque, 98 y 481 000 → 124 y 258 000; por el risco, 66 y 884 000 → 70 y 307 000; el combate en el cielo del parapente, 99 y 821 000 → 89 y
    315 000. Ningún sitio pide más que el bosque de Combate de antes. *Falta verlo en las gafas* (sobre todo, que los enemigos se lean
    de noche, el volumen de cada fondo y que el viento no maree).

- **Los robots de Arcos caen del cielo** (pedido del usuario: corrían de espaldas; `src/modes/arcs/thrower-drop.ts`, puro, y
  `throwers.ts`): el robot no decide cuándo lanza. La cuchilla sale de su mano a la hora de antes (`bladeHold` s después de que
  le toque en la cola) y el robot se llama `DROP_LEAD` (1,74 s) antes; con música, `arxBeatEta` dice en qué pulso saldrá de
  verdad, y si aun así se retrasa, aguanta el gesto. `ArcsSystem.stepBlade` la coge de `Thrower.at` y la lleva a su vuelo en
  `TOSS_EASE` s. En `anims.glb` no hay ni caer ni saltar: esas posturas son `robotPose` (`src/combat/robots.ts`), números en
  `POSES`; para retocarlas, mirarlas de cerca con el mundo parado. Las sombras, el polvo y los sonidos van con su suelo
  (`vfx().floor`: el del paisaje está 50 cm más bajo que la pasarela). **Los voladores del río** miran con `lookAt(eye)`, con la
  altura de los ojos (antes, solo giraban a los lados), y `AbsBugs` los pone a la derecha del panel. La partida simulada
  comprueba las dos cosas. Medido en el mismo instante, justo antes de soltar: en la fortaleza, 122 dibujos y
  71 000 triángulos (antes, con los dos robots siempre puestos, 129 y 77 000); por el lago, 53 y 286 000 (antes, 60 y 291 000). *Falta verlo en las gafas.*

- **Sin el juego antiguo** (pedido del usuario: RepArena XR es el único juego): fuera `tests/compare`, su configuración, la
  orden `test:compare` y `tests/sonidos.mjs` (los sonidos ya grabados se quedan). Con ellas se va el código que solo existía
  para compararse: los interruptores `classic` del vuelo, Toques, Barras y Arcos, `XR_ONLY_EX`, `xrOpts` y el aviso
  `plan.notice` de los Arcos (que ya no se enseñaba). El almacén en memoria de las pruebas (`Mem`) está en
  `tests/unit/mem.ts`. **Los voladores**: al quitar los números al azar del vuelo antiguo salió que el pulpo volador, con el
  vuelo errático al máximo, se iba a 49° del frente, y que el dragón podía quedarse casi quieto 1,8 s: ahora, de cerca,
  ninguno pasa de 37° a un lado (`SIDE_ANG`, `flight.ts`) y todos se mecen un poco con su aleteo (`BOB`); la prueba
  (`flight-smooth.test.ts`) lo mira con 24 semillas por volador en vez de 4.

- **Arcos por el paisaje de la foto, sin compuertas** (`src/modes/arcs/land.ts`, puro, y `land-look.ts`; RepArena: `arcScenic`):
  con un fondo realista, la pasarela es un camino largo (`ROAD`), el terreno y lo que crece corren con ella y los arcos se
  levantan del camino (`ArcsSystem.rise`). `LANDVIEW` manda: se pone en `ArcsSystem.stepLand`, antes que los demás modos, para
  que las compuertas se devuelvan antes de que la Travesía o Barras las escondan con sus listas. Si se añade otra foto
  a «Fondo realista» (`pano`, en `src/core/schema.ts`), hay que darle su sitio en `LAND_LOOKS` (una prueba mira que estén las siete); la hierba verde del kit necesita
  su propio tono (`blade`) para secarse. Medido: de 160 000 a 380 000 triángulos por imagen según la foto y unos 50 dibujos
  (antes, con las compuertas y el bosque, 317 000 y 183). Estrena las **sombras de contacto** (`src/style/foot-shadow.ts`), de
  momento solo en los robots de Arcos. *Falta verlo en las gafas* (sobre todo, si los arcos que se levantan se leen a tiempo).

- **La tormenta de la fiebre y la fortaleza natural** (Arcos; `src/env/storm.ts`, `storm-look.ts`, `desert.ts`,
  `src/scene-assets/comic-valley.scene-asset.ts` y `arena.scene-asset.ts`): la tormenta va en una cúpula pegada al infinito,
  después de cualquier cielo (también la foto) y antes de lo demás; entera, el cielo de debajo se esconde. Lo dibujado se tiñe
  con un uniforme de todo el juego, `COMIC.uTint` (nada recompila); lo que no lleva cómic (la arena, las sierras, el mar), a mano
  en `EnvSystem.stepStorm`. `__rx.STORM` la enseña a las pruebas, y la partida simulada comprueba que, al acabar la fiebre, la
  niebla, la arena y las sierras quedan como estaban. El suelo de la fortaleza es un `MeshBasicMaterial` con su propio dibujo: si
  se cambia, que siga teniendo `#include <common>`, `<project_vertex>` y `<fog_fragment>` (los usa `DomeFade`). Medido en la
  fortaleza vacía: 127 dibujos por imagen (antes, 134) y 76 000 triángulos (antes, 40 000; el bosque, 383 000). Se quitaron las
  rocas que flotaban (regla «nada flota»). *Falta verlo en las gafas* (sobre todo, que el suelo nuevo vaya fluido).

- **Arcos, más real: la pasarela, los marcos y la compuerta** (`src/modes/arcs/track-look.ts`, puro; `arc-pool.ts`;
  `src/scene-assets/arc*.scene-asset.ts`): lo que llega sale del túnel de la compuerta del centro (1,65 m por dentro,
  `EMERGE`), que se abre 0,55 s antes (`GATE_LEAD`) y se cierra cuando ha salido (`gateClear`). La pasarela es una malla con
  todo en el sombreador (tablas o chapa, rayas de luz, charcos de luz y sombra de las farolas) y las farolas, instancias; por
  imagen, menos dibujos que antes (fortaleza, con tres arcos: de 240 a 182; bosque: de 282 a 232). Las farolas del lado del
  marcador son bajas (`lamps(scroll, low)`). «Distancia de las compuertas» mueve ya de verdad las compuertas
  (`GateSystem.layout`). **Arreglos de paso**: con música, todos los orbes contaban «en el pulso ×2» (a `ArcOrbCore.update` no le
  llegaba el compás); la huella de la mano del semipuente era un cuadro amarillo; los contornos de todo el juego salían
  rojizos (el zombi, al ponerse su paleta, repintaba el material de tinta, que es uno para todos: la partida simulada lo
  comprueba ya). *Falta verlo en las gafas.*

- **Las compuertas de cada sitio** (`src/env/gate-look.ts`, puro): `GATE_LOOKS[sitio].skin` da el material de cada parte
  (`GATE_PARTS`, en ese orden) y `light`, la luz. `setGateLook` (`gate.scene-asset.ts`) solo cambia uniformes: `GATE_SKIN`
  (un `Vector4` por parte: color lineal y dibujo, 0 = tal cual), `GATE_WEAR` y `GATE_LIGHT`, que GateSystem copia cada
  fotograma en los haces, sus manchas y la lámpara. El dibujo (tablas, vigas, sillares, hierro, barrotes) se hace en el
  sombreador del desgaste con las coordenadas de la pieza (`vGl`, `vGn`): cambiar de sitio o cruzar un portal no recompila.
  Los adornos (`GATE_DECO`, en el marco de cada compuerta, sobre los bloques y a su pie, nunca en la boca) los pone `Scenery`
  con el resto del entorno (`gateDecoPuts`). La fortaleza no lleva ni lo uno ni lo otro. *Falta verlo en las gafas.*

- **Combate, más real** (`src/env/gate-look.ts`, puro): el desgaste de las compuertas va en el sombreador de sus materiales
  (`wear` en `gate.scene-asset.ts`, puesto al crearlos, antes del cómic, que lo envuelve; en el mundo: `vGw`) con dos
  uniformes compartidos, `GATE_WEAR.dirt` y `.wear`, que `EnvSystem.gateLook` cambia con el sitio que toca (también al cruzar
  un portal). La tierra pisada es una malla más por compuerta (`gate-ground`, `alphaMap` hecho con `groundAt`: el límite de
  mallas de `scene-assets.test.ts` sube a 19). La hierba de `Scenery` usa `groundLook(mat, false)` (sin el fundido de la
  Travesía, con la neblina de la escena) y `Scenery.place` añade las sombras de contacto (`blobR`, más las palmeras). *Falta
  verlo en las gafas.*

- **El parapente, más real** (combate en el cielo, `sky-scene.ts`, con lo puro en `sky-shade.ts`): las sombras de las islas
  van en el sombreador del mar de nubes (`SEA_FN`, que comparten el disco y el cielo por debajo del horizonte), con un
  `uniform vec4 uIsl[ISLE_SHADE.n]` (x, −z, radio y altura sobre el mar) que rellena `placeIsles` con `isleShades`; si hay
  más islas, sube `ISLE_SHADE.n` (lo comprueba `sky-shade.test.ts`). Las nubes sueltas: una lámina de 2 × 2 dibujos en gris
  (la luz) que colorea `PUFF_FRAG`; qué dibujo lleva cada una va en la escala vertical de su instancia (`puffCode`), que el
  sombreador no usa para el tamaño. La vela (`para-look.ts`): perfil en `PROFILE`, costuras y centro (`SEAM`, `BULGE`) y
  líneas en cascada (`CASCADE`). *Falta verlo en las gafas.*

- **La Travesía, más real** (`src/modes/trek/haze.ts`, puro, y `ground-look.ts`): `groundLook` añade al material del césped
  (antes del cómic, que lo envuelve) manchas grandes con ruido sobre `vMapUv` (corren con el mundo), el verde menos saturado
  (`GRASS_SAT`) y, tras `colorspace_fragment`, el fundido con el horizonte de la foto (`PANO_HAZE`, medido en
  `public/fondos/*.jpg`; el césped va sin la neblina de la escena). `setBiome` pone la neblina con `hazeFog` (70 % hacia ese
  horizonte). Sombras de contacto: `TrekSystem.blobs` (una `InstancedMesh`, `blobR` por modelo) bajo el paisaje del suelo de
  tablas. Las texturas de hojas y flores (`public/models/tex/nature/`) se rehicieron con el color de la hoja en los huecos
  transparentes (si se cambian, que sigan así: lo prueba `trek-haze.test.ts`). *Falta verlo en las gafas.*

- **Cada subida, otra montaña** (Barras con la cuerda, `rope.ts`): `RopeCourse` saca la forma de la montaña de un segundo azar
  de la semilla (`V`, para no cambiar los sorteos de antes): las ondas del relieve (`bump`), el río (`rB`, `rA`, `rK`), el lago
  (sitio, tamaño y lo apartado) y de cero a dos arroyos del bosque al río, cada uno con su manantial (`w` 1,3). `BarsSystem`
  pasa una semilla al azar con «Entorno distinto en cada partida» y 1 sin él. `tests/unit/bars-rope.test.ts` prueba el cable y
  la montaña con 8 semillas (y que cada arroyo nace y acaba en algo). *Falta que el usuario lo vea en las gafas.*

- **Retos que se adaptan a ti** (`src/core/adapt.ts`, ajuste `adaptMoves`): `MoveLog` apunta cuándo te apartaste, bajaste hondo
  y saltaste (con un reloj que solo corre jugando) y `need()` da lo más atrasado. En Arcos, `ArcsSystem.fit` cambia un
  `single` corriente de la cola al salir (inclinado, `drop` alto o `jump`) y `paceK` multiplica `spawnInterval` en
  `startWave` (cuenta retos y golpes de la oleada en `feel`; el pulso, `pulse().bpm()`). En la Travesía, `PlatEnv.favor()` →
  `CourseEnv.favor` (`trekFavor`, `FAVOR_OF` en `course.ts`): uno de más al principio de la cola y la mitad de los sorteos
  cuando se agota; sin favoritos no se gasta azar (la misma ruta con la misma semilla). *Falta que el usuario lo pruebe.*

- **El paisaje de la Travesía, otro cada vez, y la ruta del día** (`plat/daily.ts`): `TrekSystem.begin` elige la semilla del
  paisaje (`scapeFor`: la del día, una al azar con «Entorno distinto en cada partida» o 0) y la pone con `setScape`
  (`pieces.ts`: todos los `*DecoPuts` la mezclan con `scaped`; las cuestas, con `PlatEnv.scape`). Con «Ruta del día»
  (`trekDaily`), `PlatEnv.reseed(i)` pone el azar de la marcha en `tramoSeed(día, i)` antes de montar cada tramo, y el
  fantasma va en `DAY_GHOST` con su día. *Falta que el usuario lo pruebe en las gafas.*

- **Biombos, orbes y curl con un brazo cada vez** (pedido del usuario tras probarlo en las gafas): los biombos de la cola
  (`screenRun`) llevan `aim`: `StandXCore` se desliza a tu tercio (`thirdOf`) y se fija a `SCREEN.lock` s de llegarte; en fila,
  `follow` con el de delante y no se fija mientras sigas en su tercio (`SCREEN.next`: lo mínimo entre dos de la fila, en
  `ArcsSystem.spawn`). Los orbes (y el orbe alto) se cogen también con los puntos de `ArcHands.pts` —muñeca, puntas y nudillo;
  perdida, lo último visto 0,3 s— con `reachTouch` (radio `ORB_REACH`, retraso `ORB_LAG`); la muñeca de RepArena sigue igual
  (lo comparan las pruebas). El curl: `curlAlt`/`curlAltReps` → `StandCfg.alt`; el brazo que no toca, `armIdle`; el suceso
  `swap` (en la caja negra, `w`). *Falta que el usuario lo pruebe en las gafas.*

- **La pausa con cuenta atrás**: la tira rápida para la ronda (`RaMenuSystem.openQuick` pone `GAME.paused` y `quickPause`);
  `HOOKS.resume(true)` no la quita al momento: pone `GAME.resumeT` = 3 y la partida (`GameSystem`) enseña «SEGUIMOS · 3, 2,
  1» en `VIEW.center` hasta quitar la pausa. `HOOKS.resume()` sin cuenta, para acabar o recalibrar. Lo que tenga que
  parar en pausa, que mire `GAME.paused` (sigue en pausa durante la cuenta).
- **Los voladores y el marcador**: `Flight.step` recibe `FlyEnv.board` (`VIEW.board` de lado y a la vista) y, tras
  `gateKeep`, `boardKeep` desliza al volador al borde de dentro del marcador visto desde la cabeza (`flight-board.test.ts`).
- **Los abdominales del río**: el puente es la viga con `len` (`ABS.bridgeLen`: se juzga en todo su largo), la ola del río
  es una fruta-premio (`AbsCore.prize`: fallar solo rompe la racha) y la liana (`'liana'`, `ABS.lianaF`) pide la cabeza por
  encima de `lowY`; sus hormigas (`RiverLook.liana`/`stepAnts`, dos tandas de instancias) y la liana se hicieron aquí (no hay
  modelos). El panel de la izquierda y las letras I/D salen de `abs-hints.ts` (`ABS_HINT`, `absHand`) y los pinta
  `AbsHintsLook` (se repinta solo al cambiar lo que dice). La remada se mide al subir (`rowPow`, la fuerza 0-1 a
  `RiverLook.update`: la proa sube con ella). El explosivo con bichos, la onda (`AbsPlusLook.blast`, `BLAST`): lo que
  queda dentro de su radio cae. La cascada del jefe (`bigFall`) sale a 48 m en cuanto la cola se vacía y viene con el río. Por dónde pasar la cabeza,
  la cabeza fantasma (`ghost-head.ts`: una geometría y un material para todas, `GhostKit.tick` para el parpadeo; se apaga
  sola cerca de los ojos con `cameraPosition`), colocada y girada en `ArcsSystem.frameFor` (`GhostHead.place`).
- **El menú grande y la tira de la muñeca** (modelos «A + 3» del usuario): en las gafas, `openMenu` decide el sitio por el tipo
  de menú: los de `NEAR_KINDS` (`perks`, `quick`) salen de la muñeca; los que llevan `anchor` o `low`, donde digan (el
  asistente del vuelo y la tira en plancha, en el suelo: `lowAnchor`); todos los demás son el grande (`Menu.far`), en
  `UI.far` (`farAnchor`: se queda en su sitio de la habitación mientras te quede delante; `farRecall` lo trae) y escalado con
  `farScale` (la bandeja de 90 cm, a 2,5 m, mide 2,25 m: el mismo tamaño a la vista que antes al alcance de la mano). El
  atril y «Menú en» ya no se usan (`menuWhere` y `menuDist` siguen en el esquema, escondidos, por RepArena; en el ordenador el
  menú sale como siempre). El rayo (`RaMenuSystem.rayAt`, `raySet`, `inMagnet`): imán de 3 cm y, al apretar, la tecla de
  0,15 s antes si era una tecla. El botón MENÚ: en plena ronda, la tira (`quickMenu`); fuera o en pausa, trae el grande. En
  plancha (cabeza a menos de 95 cm), la palma izquierda hacia la cara medio segundo abre la tira en el suelo. Las fichas de
  los ejercicios, con `public/cortinillas/fichas` (un ejercicio nuevo, también su ficha: lo comprueba `cortinilla.test.ts`).
  Lo de cada ejercicio: `comboKeysXr` (lo de RepArena XR de los grupos de siempre y todo el grupo `travesia`, menos
  `XR_COMBO_SKIP`) se guarda en `reparenaxr-combos`, que también se sincroniza.

- **Retos en la cuerda, parte 3 (un jefe en cada zona)**: `RopeBoss` admite otro jefe (`kind`, `at`, `throws`, `hits`;
  `nThrows`, `nHits`) y `ropeBosses(C)` da los de la ronda por orden (el demonio, el cíclope y el yeti en `MINI.at`, si la ronda
  mide 50 m o más y no quedan a menos de 12 m de otro, y el dragón); `BarsSystem.bosses`, con `boss`, el que toca (derrotado, el
  siguiente). Los del cable, de pie en él a 3,5 m por delante, los pinta `rope-mini-look.ts` (el dragón sigue en
  `rope-boss-look.ts`). Los retos a menos de 6 m de un jefe se quitan. Con esto, «Retos en la cuerda» está entero; falta que el
  usuario lo vea en las gafas.

- **Retos en la cuerda, parte 2 (agarre y fuerza)**: `onehand` (la mano de su lado suelta; `TrialEnv.rep`, cada remo), `reach`
  (un premio: la muñeca de su lado, `TrialEnv.wrist`, en el marco de la cuerda, llega a la gema; `RopeTrials` recibe el recorrido
  para saber dónde queda), `midhold` (la cabeza entre el 30 % y el 80 % de la subida) y `slow` (`TrialEnv.descent`: lo que
  tarda cada bajada, de más del 85 % a menos del 15 % de la subida; `RopeScene.shake` tiembla el cable). Los que duran lo que
  tardes (`HELD`) no dejan empezar otro. Ahora hay un premio y dos retos por turnos (`gap` de 4,5 a 7 m). Lo que se ve, también
  en `rope-foes-look.ts`. Falta la parte 3 (un jefe en cada zona).

- **Retos en la cuerda, parte 1 (esquivar y turbo)**: el usuario eligió de «Retos en la cuerda» todos menos la persecución (9) y
  los cofres con sorpresa (12); van en tres PR. Este: `bats`, `crab`, `shooter` y `bee` en `rope-trials.ts` (con `side`, `n`,
  `k` y `shot` en cada `Trial`; `TrialEnv.free`, qué mano está suelta: `BarsSystem.handFree`, la muñeca separada de la barra o
  sin ver; `handSide`, qué mano va a cada lado), por zonas (`ZONE_TRIALS`, `trialZone`: por lo que llevas de la ronda); lo que
  se ve, `rope-foes-look.ts` (monstruitos del catálogo; las bolas, `Missile`); y el turbo en `RopeRun` (`TURBO`, suceso
  `turbo`; `GAME.ptsK`, el marcador y las luciérnagas). Falta: la parte 2 (remo a una mano, coger con una mano, aguantar a media
  altura, remos lentos) y la 3 (un jefe en cada zona).

- **La cuerda, rehecha (opción A e idea 1 del usuario)**: `RopeCourse` es ahora un solo cable (su cuesta, `pitchOf`, crece
  de `p0` a `p1` con lo subido de la montaña; tabla cada 0,25 m; `sAt` es su inversa), con las estaciones del valle (s = −8) y
  de la cima (`top`, el final del último tramo; el cable acaba en `len`) y `ends[i]`, el cofre de cada tramo (`chestAt`,
  colgado; el último, en la estación). La montaña (`mount`, como poco 110 m) va por zonas (`rope-worlds.ts`: `zoneNo`,
  `zoneWeight`, con `f = s / mount`): el terreno (`base`, que nunca baja al subir; `rawGround`, con las paredes de la garganta y
  la cresta de la cima; `ground`, con el lago, el cauce del río y los de los arroyos) y el agua (`river`, `lake`, `falls`,
  `streams`, `springs`) se calculan al crear el recorrido. Lo pinta `RopeScene` (el suelo con colores por vértice y estratos en
  la roca; el agua, `rope-water.ts`; las cascadas). Ya no hay torres, subidas verticales (`verts`, `chimney`), plataformas ni
  mundos con portal (`setWorld`, el destello, la costa y el barco). El suceso `zone` avisa al entrar en otra zona. Para mirarla
  en el ordenador sin gafas: con la ronda empezada, `bars().ropeScene.place(…)` y `bars().rope.s` (la cámara del ordenador se
  puede girar con `world.camera.rotation`). Pendiente: que el usuario la vea en las gafas.

- **Las barras, en su sitio; la cuerda, a tirones** (el usuario, tras probar la cuerda): (1) los aparatos de Barras se
  guardaban en local-floor, cuyo origen cambia en cada sesión, y lo de las anclas de RepArena (`equip.ts`) estaba portado
  pero sin conectar. Ahora, con la solución de IWSDK: `sceneUnderstanding` y `xr.features.anchors` en `iwsdk.config.json`, una
  entidad con `XRAnchor` (`BarsSystem.anchorProbe`; IWSDK la cuelga del grupo de su ancla persistente, la misma en todas las
  sesiones) y cada aparato respecto a ella (`EqPose.a`, en `reparenaxr-equip-anchor`; `equipAnchorFrame`). Solo con el
  jugador de IWSDK sin mover (en Barras, siempre). *Cambiado en el PR 131*: puesta en la configuración, el ancla cerraba la
  sesión de VR en las gafas; ahora va detrás de «Barras: recordar el sitio en la habitación» (ver Fallos de IWSDK). (2) `RopeRun`: cada remo, un tirón (`pull(f)`: lo que llevas subido el pecho te sube un 70 % del remo pegado a los
  brazos; `rep`, el resto con inercia, `PULL.glideT`); ya no hay marcha continua ni ritmo (`v0`, `vMax`, `repT` quitados).
  Pendiente: la cuerda continua sin pliegues, las plataformas y los mundos (a, b y d del usuario), con propuestas.

- **La cuerda, hacia los pies** (vídeo del usuario en las gafas: subía hacia lo alto de la cabeza y había que mirar atrás para
  ver adónde ibas): `BarsSystem.placeRope` pone la cuerda subiendo hacia los pies (lo contrario de la coronilla al colgarte),
  como lo demás de Barras en el remo (`barFront`). Todo lo de la cuerda (retos, frutas, dragón, foto de fondo) sigue al marco
  (`RopeScene.yaw`, `LookFrame.fwd`), así que se gira con ella. En ese vídeo salía además el mapa de la Travesía: ya lo quitó
  #120 («solo en la Travesía»).

- **La cuerda, PR 3 (mundos y jefe)**: el plan de la cuerda está entero (`docs/PLAN-BARRAS-CUERDA.md`). Los mundos se eligen
  por tramo (`rope-worlds.ts`) y se cambian al llegar a la plataforma (`BarsSystem.enterWorld` → `RopeScene.setWorld`: rehace el
  paisaje con el estilo del mundo; la foto la pone `EnvSystem` con `ropePano`, que ahora es la del mundo). El dragón
  (`RopeBoss`) para la cuerda con `RopeRun.hold` y le da `strikeRep` (un remo explosivo o una onda ×2+). **El emulador sin
  tarjeta gráfica se cae** con muchos árboles con hojas transparentes a la vista: la densidad del paisaje se dejó como el bosque de
  Combate (unos 50 árboles y 50 plantas a la vez). **Pendiente con el usuario**: probar la cuerda entera en las gafas (es la
  primera vez que la ve: mareo, ritmo, si se leen los retos y el dragón tumbado, y con una sola paralela).

- **La cuerda, PR 2 (retos y premios)**: `RopeTrials` (`src/modes/bars/rope-trials.ts`, lógica pura) recibe cada fotograma
  lo que mira de ti (`TrialEnv`: por dónde vas, lo subida y lo apartada que llevas la cabeza —en el marco de la cuerda, desde
  donde te colgaste: `headAt0`—, si estás arriba y si acabas de hacer un remo explosivo, `o.fast` del detector) y devuelve
  sucesos; `BarsSystem.stepTrials` los aplica (fallar: `RopeRun.stumble`, la racha a 0 y el aviso de cómo se hace) y
  `RopeTrialsLook` los pinta (las abejas, `getGLTF('foe-bee')`; la piedra y las frutas, de los kits; lo quieto, colgado del
  recorrido). El cofre de la plataforma se abre al llegar (`RopeScene.openChest`: `Chest_Gold` y `HOOKS.prize`). Para mirar
  los retos sin gafas: «Probar en el ordenador», la cámara tumbada a mano y la pausa (`GAME.paused`) en el momento justo.

- **Nada flota** (pedido del usuario al ver la cuerda: «los árboles nunca están flotando; creo que se repite también en
  Travesía»): los árboles de los kits tienen bien su pie (las raíces, 24 cm bajo su origen), pero se colocaban a ojo encima de
  las rocas: los pinos de la pared del risco a una altura al azar, las palmeras y los huesos en el borde redondeado de los
  islotes de la costa, los árboles de las islas del cielo (y en Combate, los de las islas lejanas, en lo alto de su caja, que no
  siempre está en el medio). Ahora `src/env/rock-tops.ts` (hecho con `node tests/rock-tops.mjs` de los .glb) guarda la cara de
  arriba de cada roca y lo que va encima se apoya en la más alta en ese punto (las vecinas se solapan: la pared del risco, las
  islas y los islotes se calculan también para los trozos de al lado, con su propio azar), en un sitio llano, o no se pone.
  Lo comprueba `tests/unit/no-float.test.ts`. El paisaje del risco, las islas y la costa sale algo distinto (otro azar).

- **La aventura en la cuerda del remo invertido, PR 1** (`docs/PLAN-BARRAS-CUERDA.md`): con `barRope` (solo RepArena XR, de
  serie apagado: *en pruebas*), `BarsSystem` crea al empezar la ronda un `RopeCourse` con todos los tramos (cada uno,
  `waveReps(i) × ROPE.perRep`) y un `RopeRun`; el detector de siempre le pasa los remos y las ondas (`ropeHits` en vez de las
  pompas de `BarField`) y la oleada se supera al llegar a la plataforma (`RopeRun.reached`). La cuerda se coloca al colgarte la
  primera vez (`placeRope`: a lo largo de las paralelas con dos; cruzada a ella con una; hacia lo alto de tu cabeza). La
  escena es la A de los bocetos (el usuario rechazó el cañón): `RopeCourse` hace cables rectos (`ROPE.pitch`, comba `sag`) y la
  subida vertical (`verts`) con las esquinas redondeadas, y el suelo (`ground`) de pie de torre a pie de torre; `ropeDecoPuts`
  pone pinos y piedras en él (`standPole`, `tiltPole`, `put` y `rockFit` de `pieces.ts`) y las torres (`TOWER`). `RopeScene`
  hace la malla de la ladera al empezar la ronda y esconde la arena; `EnvSystem` aparta el entorno de serie mientras se ve
  (`BarsSystem.ropeShown`). Visto en el emulador tumbado bajo dos paralelas (al empezar, en el cable y en la subida vertical);
  los fondos realistas según la altura (`ropePano`, girados con `EnvSystem.ropeYaw`, su bruma `ROPE_HAZE`) y, en el valle, el
  mar de nubes del risco (`CloudSea` con `edge` más alto) para que no se vea el suelo de la foto. **El emulador de gafas se cae
  con fondos realistas y con una malla grande que recibe sombras** (sin tarjeta gráfica; también en el modo de pompas con
  «Fondo realista»): para mirar la escena, el modo «Probar en el ordenador» poniendo la cámara a mano en cada fotograma (la
  ladera, ya sin sombras). **Pendiente con el usuario**: probarlo en las gafas.

- **El press de pecho, desde el cielo, y las cuchillas más pequeñas** (pedido del usuario: tumbado no se ven las compuertas, la
  bola quedaba entre las piernas y las cuchillas de Arcos eran descomunales). Con `skyFoes()` (`src/core/rules.ts`) los
  voladores no salen por las compuertas: `skySpawn` los saca a 13-17 m sobre tu cabeza, casi en la vertical (hacia los pies y
  los lados, como mucho `SKY.tiltLow`), y `Flight.toSky` los baja frenando hasta 2-3 m sobre tu cara (`skyStep`): esperan
  `SKY.wait`, muerden y vuelven a subir; el empujón los sube y, derribados, caen a un lado (`FlyerSystem.kill`); miran a tus
  ojos con la cabeza hacia +Z. Hacia los pies, por orden: la bola (`GAME.head` + 0,38 m hacia los pies y 0,85 m arriba), los
  avisos (`SKY_C`, `SKY_T` en `view-panels.ts`, con el camino como amenaza: `SKY_LANE`) y el marcador (`FP_BOARD_EL`, a 40°
  del suelo y 2 m). Visto en el emulador mirando al cielo (abejas bajando, la bola y el aviso breve a un lado). Las cuchillas:
  `BLADE_R` 0,42 (hojas de 85 cm, antes 1,4 m) y a lo ancho ×1,3 (antes ×1,7). **Pendiente con el usuario**: probarlo en las
  gafas (si el marcador, al borde de la vista hacia los pies, se lee bien; si bajan a buen ritmo; y el tamaño de las
  cuchillas).

- **El asistente del vuelo** (elegido por el usuario: «paso a paso con preguntas»; sustituye a la práctica, que empezaba sola
  en pleno vuelo; **ya sustituido por el asistente de calibración**, abajo): `FlyCoach` (borrado) corría en
  el corredor ya calibrado y antes del primer tramo (o en el descanso de un cofre, con «Ajustar el
  vuelo» de la pausa: `HOOKS.flyCoach`); la partida espera (`TrekSystem.holding`: ni cuenta atrás ni caricatura). Su
  pregunta es un menú de tipo `coach` (`HOOKS.openScreen(…, { low: true })`): en el suelo delante de las manos (`lowAnchor`),
  más tumbado, nunca en la muñeca, sin «✕ Cerrar», que no aligera la escena ni lo cierra la partida. Cada respuesta cambia el
  ajuste de siempre (suceso `set` → `setSetting`); ya no se guarda lo medido aparte (`reparenaxr-fly2` ya no se usa).
  **Pendiente con el usuario**: probarlo en las gafas (si las teclas quedan a mano en plancha y si los pasos de 3 cm son
  buenos). Con su primera caja negra del asistente: empezaba a medio deslizarse el mundo al calibrar y tomaba el centro
  a 60 cm (escorarse no movía nada); ahora espera `COACH_WAIT` y centra donde estás, y en el aire, si la cabeza está más de
  `FLY_FAR` del centro un rato, se vuelve a centrar (sale en el diagnóstico). Con su vídeo: sin sacudidas (lo que pide la
  cabeza se suaviza, `FLY.sideIn`, y la altura, `MID.tau`) pero deprisa cuando te mueves deprisa (`fastK`, como el filtro
  «1 €»); aros más grandes (`RING_R`) que al pasar se abren y se desvanecen (`TrekSystem.ringPop`); frutas del aire algo más
  fáciles (`BERRY_R`); y el asistente, solo la primera vez o cuando se pida (`flyPractice` se apaga solo). Después: aterrizas
  tú (`FlyIn.zone`, `LAND_HELP`, `LAND_TOUCH`; el marco del suelo, `FlyLook.pad`), el portal volando a tu altura
  (`TrekSystem.portalY`) y las frutas con sonido (`SND.orb` en `pick` y en `pass` de la fruta). **Los meteoritos**: su sombra en el suelo (`Rocks.throw(…, mark)`) y sin ellos con la vista en la pesa
  (`GUIDE_TOAST_EX`).

- **El vuelo sobre el mapa** (pedido del usuario; vía A, Cesium ion): `src/modes/trek/map/` — la lógica pura
  (`map-route.ts`: las ciudades y sus rutas de monumentos, `MapFlight`: virar escorándote, la altura y la velocidad a escala de
  ciudad, los aros; `tests/unit/map-route.test.ts`), la clave del jugador (`map-key.ts`, `reparenaxr-cesium`; la pone en la
  página, `src/page/map-page.ts`) y `MapSystem` (los mapas con `3d-tiles-renderer`: `CesiumIonAuthPlugin` con el recurso
  2275207, `GLTFExtensionsPlugin` con Draco de `public/draco/`, `ReorientationPlugin` en el centro de la ciudad; el mapa cuelga
  de `root`, girado y desplazado para que donde vuelas quede en tu cabeza; el suelo se mide con un rayo; sin cómic,
  `userData.noComic`, ni niebla; la cámara pinta hasta 25 km). El corredor, con `Runner.mapMode`: el recorrido solo con sus
  cofres y sin aterrizajes. **Pendiente con el usuario**: probarlo en las gafas (aquí la red no llega a Cesium: solo se ha
  visto que lo pide); el rendimiento (`ERROR_TARGET`, `CACHE_BYTES`), el mareo al virar y la altura de los aros. La sincronización
  (`src/services/hub.ts`, `SYNC_KEYS`) lleva además lo de RepArena XR que tiene que llegar a los otros aparatos: sus ajustes
  (`reparenaxr-settings`) y la clave de Cesium (`reparenaxr-cesium`); `XFER_KEYS` sigue siendo el de RepArena (lo compara
  `tests/compare/xfer.compare.test.ts`).
  **En las gafas no salía el mapa** («no carga» a los 12 s, sin ningún error de la librería): aquí, con un mapa falso
  (Playwright sirviendo el punto de Cesium y un trozo), el juego lo pide y lo carga en unos 2 s, también en VR con el
  emulador; así que el atasco está en la red de verdad (Cesium o Google). Para saber dónde, el registro del mapa
  (`mapLog`, `reparenaxr-maplog`: cada paso —empieza, índice recibido, pidiendo trozos, primer trozo, errores con su
  servidor— y, mientras no carga, cómo va cada 15 s: la raíz, los trozos en cola, bajando, procesando, cargados y fallidos)
  sale en la página («Volar sobre el mapa») y en la cabecera del diagnóstico. Y hasta medir el suelo, cada ciudad trae su
  altura (`City.h`: Madrid está a unos 700 m sobre el elipsoide y se empezaba bajo tierra); el aviso, a los 20 s.
  **La causa** (con ese registro, de las gafas: «raíz 4 · en cola 20 · bajando 0»): el índice llegaba, pero los trozos se
  quedaban en cola para siempre. Las colas de `3d-tiles-renderer` avanzan con `requestAnimationFrame` de la página, que el
  navegador de las Quest para dentro de la VR (el emulador no: por eso aquí cargaba). Se arregla con su `Scheduler.setXRSession`
  (la sesión de VR cuando se está en ella; en `MapSystem.update`, antes de `tiles.update()`).
  **Ya se ve, pero a saltos y borroso** (con lo de Barras: el mapa salía también ahí, porque el corredor se quedaba con
  `mapMode`): solo en la Travesía (`settings.mode`); el suelo, la más baja de las últimas medidas (`GROUND_N`, cada
  `GROUND_T`) y seguido suave (`GROUND_TAU`, `GROUND_V`: antes se medía cada 0,35 s con un rayo que daba en los tejados y la
  ciudad subía y bajaba a golpes); el detalle, `flyMapDetail` (el `errorTarget`, puesto al recibir el índice: el de Google
  pone 20); las fotos, con filtro anisótropo; los cambios de detalle, fundidos (`TilesFadePlugin`); y de dos en dos al
  prepararlos (`parseQueue.maxJobs`). Sin mundos sobre el mapa (`Runner.worldAt` da 0) y el marcador y el panel de cada tramo,
  con lo de la ciudad (`MapSystem.hud`).
- **El vuelo, con la línea de las manos** (propuesta del usuario): `HandLine` (`fly.ts`, con `HL`; pruebas en
  `tests/unit/hand-line.test.ts`): con las dos muñecas apoyadas (bajo `HL.floor`) y a la vista, lo que adelanta la cabeza la
  línea que las une respecto a como estaba al calibrar (suavizado `HL.tau`). Delante, `push` sube la marcha hasta
  `1 + HL.boost` la máxima (en el corredor, tras el picado y la pica); detrás, es `FlyIn.back` (la pica). Sin manos, el centro
  del vuelo (`FlyBody.fwd`), como antes. Se toma de nuevo con cada `FlyBody.set` (calibrar, el asistente, el centro vuelto a
  poner). Sobre el mapa, la velocidad tope pasa a 60 m/s (`MAP.speedMax`) para que se note.
- **El vuelo, natural** (pedido del usuario: bruscos los lados y a veces arriba y abajo; «la idea es que la sensación de
  vuelo sea natural»). El planeador (`fly.ts`): el muelle del lado, más blando y algo menos amortiguado (`uW` 3, `uZ` 0,8:
  con inercia), más fino cerca del centro (`sideCurve` 1,9), y lo que se aviva con la cabeza deprisa, como mucho ×1,6
  (`fastMax`: con ×3 era un latigazo); subir y bajar, `MID.tau` 0,7 y casi sin avivarse (`MID.fast`).
- **El vuelo sobre el mapa, libre** (`map-route.ts`, `MapFlight`, rehecho; pruebas en `tests/unit/map-route.test.ts`):
  - **El este y el norte estaban al revés**: la librería deja el mapa con +x al oeste y +z al norte (comprobado con sus
    números); se había puesto x este y z sur, así que los aros salían al otro lado de la ciudad, dentro de edificios.
  - Altura absoluta (la del mapa) y sin techo; el ladeo sigue a lo que te escoras (`bankTau`) y vira; subir, bajar y la marcha,
    con su inercia y más deprisa con la altura (`scale`); el suelo o el tejado de debajo sostiene (`ground`, `floor`) y lo que
    hay por delante frena (`ahead`, `stopAt`). Lo miden rayos de `MapSystem` (`topAt`, `aheadOf`, `measureRing`: el aro, sobre lo
    más alto de su centro y su borde). Lejos del ancla, se vuelve a anclar debajo de ti (`reanchor` y
    `ReorientationPlugin.transformLatLonHeightToOrigin`: la Tierra es redonda).
  - Sin tramos: el corredor no avanza sobre el mapa (`tk.dist` se queda; el planeador, en su altura: solo dice lo que subes o
    bajas, `vAlt`) y los metros son los volados (`Runner.mapFlown`).
  - Solo el cielo y el mapa: `MAPVIEW` (`src/core/state.ts`) → `EnvSystem` quita la foto, el valle y las luciérnagas y pone el
    cielo según la altura (`stepMapSky`, el `DomeGradient` del nivel); `TrekSystem` esconde el viento, el mar y las reglillas;
    `MapSystem`, la plataforma de los pies. Lo lejos que se pinta crece con la altura (hasta el horizonte), a saltos.
  - La nitidez: `flyMapSharp` (el `errorTarget`: 8 de serie; sustituye a `flyMapDetail`, para que el de serie nuevo llegue a
    quien ya lo tenía guardado) y más memoria para los mapas (600 MB: con 260, menos que lo de serie de la librería, se llenaba
    y la ciudad se quedaba borrosa); el registro del mapa apunta la memoria y la nitidez cada 45 s. Probado aquí con un mapa
    falso (un suelo y un edificio): el aro queda sobre el tejado, la pared para a unos 16 m y pasar por dentro cuenta.
    **Pendiente con el usuario**: si con «Alta» va fluido y cómo se ve; si el ladeo marea.
- **El mapa, con la caja negra del usuario** (`f8b9ca7e…`: «la calidad sigue siendo deficiente»; no subía ni picaba; sin
  marchas; girar la cabeza desviaba):
  - **Iba a 17 imágenes por segundo** (las filas de la caja negra, a 54-62 ms) con la cola saturada («procesando» siempre por
    encima de 1.000, «cargados» unos 600, la memoria clavada en su mínimo): se pedía la ciudad hasta el horizonte, con todos
    los niveles de cada sitio y de lejos a cerca (`loadAncestors`, lo de serie), a 8-16 píxeles de error sobre 2.640 de alto.
    Ahora: `loadAncestors = false` (solo lo que se ve, lo cercano primero); el ajuste vale × `ERR_K` (20 píxeles en «Alta») y
    se afloja con la cola (`errK`, hasta × `ERR_MAX`); se ve hasta `FAR_K` veces la altura (`FAR_MIN`), con la niebla de la
    escena de calima (`MAPVIEW.haze`: `EnvSystem.arenaFog` la deja en paz sobre el mapa); menos rayos (lo de delante solo en
    marcha y cerca del suelo; los aros, un punto cada vez y de cerca). El registro apunta las imágenes por segundo.
  - **Los edificios, «fundidos» un par de minutos** (el usuario, con buena conexión; su registro: «procesando 215-241» y
    nitidez 57 → 49 → 30 → 20 a los 6, 51, 96 y 141 s, a 22 imágenes por segundo): aflojar la nitidez de **todo** el mapa con
    la cola (`errK`) hacía que la ciudad se cargara hasta tres veces, cada vez con más detalle, y lo de cerca no llegaba al
    suyo hasta vaciarse la cola. Ahora (`map-detail.ts`, lógica pura con pruebas): lo de cerca se pide a la nitidez del
    ajuste desde el primer momento (los trozos ya van del más cercano al más lejano) y solo se afloja volando muy deprisa
    para la altura (`nearRelax`); lo lejano pide menos detalle con lo de serie de la librería (`errorFalloff` y
    `errorFalloffDensity`, como el «dynamicScreenSpaceError» de Cesium: `farFactor`, × 2 y, con mucha cola, hasta × 4;
    `fallDist`, a 12 veces la altura); y 6 trozos procesándose a la vez (`PARSE_JOBS`; la cola arranca como mucho esos por
    imagen). El registro apunta los trozos cargados por segundo y la nitidez de cerca y de lejos, más a menudo al principio.
    Por confirmar en las gafas (las imágenes por segundo dependen sobre todo de lo que se pinta: con menos trozos lejanos
    deberían subir).
  - **Huecos de cielo y nada más cargaba** (el vídeo y el registro del usuario tras el PR 131: «cargados 703 (0.0 por s) ·
    memoria 631 MB (llena)» desde los 18 s hasta el final, visibles de 16 a 477). Con lo de cerca a su nitidez, Nueva York
    pide más memoria que los 600 MB de la caché de la librería, y la librería con la caché llena **se bloquea**: rechaza los
    trozos nuevos (`isFull`) y no suelta los viejos, que da por «en uso» mientras no lleguen los que los sustituyen
    (`recursivelyMarkPreviouslyUsed`). Reproducido aquí con un árbol de trozos de pega y la caché pequeña (los 64 trozos
    del principio, «en uso» para siempre, volando a 5 km de ellos). Ahora la caché no se llena nunca: su tope queda lejos
    (`MEM.hardMB`, 950 MB; si aun así se llenara, sube de 100 en 100 y se apunta) y se controla **lo que se pide**
    (`squeezeStep`, `map-detail.ts`): lo que está en uso (la suma de `usedSet`) contra un presupuesto (`MEM.budgetMB`, 540 MB)
    da un apretón de 0 a 2 que afloja primero lo lejano (hasta × 4) y luego lo cercano (hasta × 2), deprisa al pasarse y
    despacio al volver; con menos de 30 imágenes por segundo sin estar cargando, aprieta solo lo lejano. El filtro de las
    fotos vistas de lado, de 16 a 4 (`ANISO`). El registro apunta lo que hay en uso y el apretón. El cambio de nitidez ya se
    aplicaba al momento: no se notaba porque no cargaba nada. Las imágenes por segundo (21-29, también con 16 trozos a la
    vista: no las manda el número de trozos) siguen por explicar: sobre el mapa la foveación va al máximo (la periferia con
    menos resolución; la capa no se cambia) y el registro apunta las piezas y los triángulos que se pintan.
  - **Los mandos frenaban solos**: `HandLine` tomaba su referencia una vez (al calibrar o al volver a poner el centro, en la
    postura que fuera) y, recolocado un palmo, leía «atrás»: la pica, frenando del todo (`bk` 1000 más de la mitad del
    tiempo), y en pica no se sube ni se baja. Ahora la referencia sigue despacio (`HL.adapt`) y da el impulso (`kick`).
  - **Los mandos del mapa, propios** (`MapFlight.pilot`): la altura, de lo alta que va la cabeza entre el suelo y arriba de la
    plancha (afinada sola, `top`: el usuario calibró a 0,70 m y estirado llega a 0,84), con el picado; la marcha, acumulativa
    (`gear`: impulsos, aguantar adelante, frenar atrás). Ya no usan el planeador (`vAlt`) ni `flyDown` (el asistente lo había
    dejado en 4 cm). Pasada la caja negra del usuario por ellos (a mano, con una prueba de quita y pon): sube al estirar,
    baja abajo y la marcha responde.
  - **El cuello** (`PlatEnv.head.px`/`pz`: 10 cm por detrás y 7 por debajo de las gafas, girado con la cabeza): de lado y
    adelante se mide ahí; girar la cabeza no mueve la lectura.
  **Pendiente con el usuario**: las imágenes por segundo de verdad (en el registro), si los impulsos salen cuando quiere y
  no cuando no, y si frena sin querer al bajar en la flexión.
- **El mapa, desde cualquier lugar** (elegido por el usuario: «1 y 2»): `map-place.ts` (lógica pura, `parsePlace`: coordenadas
  con punto o a la española, grados-minutos-segundos y enlaces largos de Google Maps —`!3d…!4d…`, `@lat,lon`, `?q=`—;
  `tests/unit/map-place.test.ts`); en `map-key.ts`, el lugar del jugador (`reparenaxr-mapplace`, que viaja con la
  sincronización: `SYNC_KEYS`), donde lo dejó (`reparenaxr-maplast`: se guarda cada 5 s en vuelo) y `mapStart()`, de dónde
  se sale según «Volando: sobre el mapa» (una ciudad, `place` o `last`). Un lugar es una `City` sin ruta: `MapFlight` vuela
  sin aros (ni flecha ni haz) y `setGround` te pone, la primera vez que se mide el suelo, a tu altura de salida sobre él (el
  de un lugar cualquiera no se sabe de antemano). La página lo pone en «Volar sobre el mapa» → «Tu lugar»
  (`src/page/map-page.ts`) y elige `flyMap = place` al guardarlo.

- **El vuelo, arreglado con la caja negra del usuario** («los movimientos de la cabeza no se correspondían con el vuelo»):
  el centro del vuelo (`FlyBody`, y `BodyMoves.x0`) se tomaba al calibrar **antes** de que el mundo se deslizara 0,8 s para
  dejarte en (0, 0) mirando a −Z: quedaba desplazado (2,2 m en su diagnóstico) y girado (hasta 135°), y el lado y la pica
  iban a tope todo el rato. Ahora la partida le dice a la Travesía si te recoloca (`calibrated(y, turned)`) y el centro es el
  de después. «De canto» se leía de hacia dónde mira la cara y salía al levantar la cabeza (`headRoll`, la línea de las
  orejas). El muelle del lado, amortiguado justo (`FLY.uW`). El «tonel» se llama giro (se confundía con los barriles) y la
  práctica numera sus pasos; lo medido antes (`reparenaxr-fly`, `reparenaxr-flytuto`) se descarta: claves con «2».
  **Pendiente con el usuario**: probarlo en las gafas con la tabla de equilibrio apagada (la tenía puesta, y con ella echar
  la cabeza adelante te baja) y los recorridos de serie; si su flexión es muy honda (la cabeza le baja 30-50 cm), quizá
  «Vuelo: recorrido para bajar» más largo.

- **Variedad (pedido del usuario: «que nunca tenga la sensación de pasar siempre por el mismo entorno y los mismos
  enemigos»; eligió todo menos las oleadas temáticas y, de ejercicios, solo el press de pecho en el suelo)**. Hecho: el viaje
  por portales y la fauna de cada entorno (`src/combat/journey.ts`, `travel-system.ts`; `Scenery` guarda montados los del
  viaje); los enemigos de élite y el jefe errante (`src/combat/elite.ts`); los sucesos de las oleadas (`wave-events.ts`); el press de pecho en el suelo (`fpress`, `FloorDetector.fpress`: las manos con `VertDetector`; boca arriba, con los voladores). **Pendiente**: que el usuario lo pruebe en las gafas (sobre todo el press: la bajada y si los voladores se ven bien mirando al techo); y, con los paquetes que
  elija el usuario, entornos y enemigos nuevos (KayKit se puede bajar desde las sesiones: está en GitHub; Quaternius y
  Kenney, no: el proxy bloquea sus webs). **Hecho con KayKit (el usuario: «Sí, KayKit»)**: el cementerio y los esqueletos
  que salen del suelo (`tests/kaykit-glb.mjs`, `cemeteryLayout`, `FoeDef.rise`). Quedan propuestos, si los quiere: la
  mazmorra (Dungeon Remastered), la colonia alienígena (Space Base Bits) y los aventureros (caballero, bárbaro…).

- **Arcos y los robots** (pedido del usuario: cuchillas, plancha y burpee más duros, orbes y «trae a los robots de
  RepArena»): las cuchillas (`src/modes/arcs/blades.ts`, lógica pura: `BladeCore`, `bladeMix`; lo que se ve, `blade-look.ts`;
  «Cuchillas que vuelan», `arcBlades`) se añaden a la cola de RepArena sin tocarla; lo que se endurece con la dificultad
  (`arxHard`, `arxPlankSpeed`, el tiempo tras el arco de plancha) va tras `ArcsEnv.classic` para compararlo con RepArena. Los
  robots (`src/combat/robots.ts`) son las piezas de `src/40_models.js` de RepArena con su esqueleto (`Rig`) y las animaciones
  de `anims.glb` pasadas a él (`bakeRigClips`); salen en Combate donde RepArena pedía robots (`xrFoe`: scout, heavy, titan) y
  en Arcos, dos Destructores lanzan las cuchillas. **Pendiente con el usuario**: que los vea en las gafas (si pesan, que los
  robots compartan geometría; si la animación prestada no le convence, buscar otra de la biblioteca).

- **Arcos de pie: cinco retos nuevos** (el usuario: «del 1 al 5, pero modificando el carril de lava» por los biombos):
  `src/modes/arcs/stand-plus.ts` (lógica pura: `StandXCore` para el techo, `roof`; el orbe alto, `leap`, y el biombo, `screen`,
  en tercios con `thirdX`; `screenRun`, `slalomRun` y `standMix`, que va tras `bladeMix` y solo cambia arcos `single` rectos,
  nunca dos seguidos) y `stand-plus-look.ts` (los cuatro biombos lacados pintados en lienzo, `ScreenLooks`, que los hace una
  vez, los pone en `warmKeep` y reparte copias; el techo, con `fieldMaterial`). El hueco que se mueve es la reja de RepArena
  con `ArcObsCore.setSlide` (`slide` a 0, como siempre). Ajustes `arcRoof`, `arcLeap`, `arcScreens`, `arcSlide` y `arcSlalom`
  (`xr: true`, solo de pie). Pruebas en `tests/unit/arcs-stand-plus.test.ts`. **Pendiente con el usuario**: verlos en las
  gafas (el techo, si el campo de fuerza se lee como techo; las distancias de los biombos en fila).

- **El vuelo, afinado con `docs/PLAN-VUELO.md`** (el usuario: «aplica todas tus sugerencias»; los siete bloques hechos de
  una vez): la caja negra del vuelo (`src/core/flybox.ts`, `reparenaxr-flybox`; su reproducción, `tests/replay/fly-replay.test.ts`:
  las capturas del usuario, en `tests/replay/capturas/vuelo-*.txt`), el centro fijo en el aire (`FlyBody`), el lado por
  posición (y **el mundo se desplaza a tu lado**: antes el lado no se veía, `uShift`), la pica sobre el picado, los dos mandos
  de altura (`flyModel`: P en la suave, A en la dura), la práctica (`FlyPractice`; `reparenaxr-fly`, `reparenaxr-flytuto`), lo
  que se ve (`src/modes/trek/fly-look.ts`: sombra, ventanas y reglillas; las alas del vuelo se quitaron, ver abajo) y los retos
  a medida (`FLY_GAP`, `FLY_FROM`, `platFlyGap`). **Pendiente con el usuario**: que lo pruebe y elija mando de altura (se quita
  el otro), si las reglillas se quedan, si los recorridos le van (o los de la práctica) y si dedica más a la tabla. Si algo
  no va, pídele la caja negra del vuelo (pausa › «Guardar diagnóstico»; la página la descarga) y afina con la reproducción.
  **Tras su primer vídeo** («desastroso»): las alas se quitaron (pegadas a la cabeza tapaban la vista), la práctica ya no
  congela el mundo ni pide volver al centro, antes de empezar estás posado y sin flexiones no se pierde altura esperando
  (en la dura se quedaba a 2 m y parado). Si vuelve a ir mal, pide la caja negra del vuelo antes de tocar nada.

- **El vuelo de la Travesía** («Volando», `trekFly`; con tabla, `flyBoard`): el planeador es `Glider` (`plat/fly.ts`, lógica
  pura: lado, altura, picado, aletazo, pica, corriente, posarse); `Runner.fly`, `flyStep` (lo que manda el cuerpo, con
  `boardTilt` de las muñecas) y `judgeFly`; el recorrido, `CourseEnv.fly` (solo `FLY_KINDS`, sin premios del suelo ni jefe);
  `TrekSystem` baja el mundo `Runner.flyAlt`, quita la pasarela salvo junto a los cofres (`FLY_PAD`) y pinta los aros
  (`flyRings`) y las corrientes (`drawFly`); lo demás, en `pieces.ts`. Lo prueba `plat-fly.test.ts`. Los umbrales, una
  primera estimación: con las gafas se ajustan (y la tabla, con su caja negra).

- **El manotazo** (plancha con un brazo): `HatchFoe.slap` (`hatch.ts`: contacto, `SLAP_R`; golpe, `SLAP_V` y hacia él) y las
  palmas de las manos de verdad en `HatchSystem.palms` (`hatch-foes.ts`). Lo prueba `hatch-slap.test.ts`.
- **Un entorno distinto en cada partida** («Entorno distinto en cada partida», `envVary`): la semilla (`EnvSystem.seed`, se
  elige al acabar cada partida) llega a cada colocación (`…Layout(…, seed)`; con 0, la de siempre), al terreno (`hillH`:
  llano hasta `HILL_IN`, en el bosque y la aldea; el suelo, un anillo con alturas), al sol (`Scenery.sunYaw`) y a la hora de
  empezar (`wavePlan(…, off)`).

- **Los entornos de Combate nuevos** (`scenery`: `cliff`, `sky`, `village`, marcados en `xrOpts` para que las comparaciones se
  los salten): su colocación en `placement.ts` (`cliffLayout`, `skyLayout`, `villageLayout`; los peñascos del kit miden 6-7 m a
  escala 1: lejos de ti), los dos kits juntos en `Scenery.load` y el mar de nubes de la Travesía (`CloudSea`) en el risco y
  las islas. **La hora y el tiempo**: el plan, `src/env/sky-plan.ts` (`wavePlan`, `skyLook`, `lerpLook`); lo aplica
  `EnvSystem.stepSky` (el cielo con `Scenery.setLook`, las luces con `tintLights` —la Travesía tiñe las suyas—, la lluvia y la
  nieve con `Weather`, `src/env/weather.ts`, y el relámpago); se apaga con «Hora y tiempo con las oleadas» (`envCycle`).

- **Los de glúteos** (`slunge`, `skater`): en `StandingDetector` (`slungeStep`, con su `VertDetector` `sl` y lo que se aparta
  la cabeza, `lateral`; `skaterStep`, con su altura de pie `sk.ref`), sus ajustes `xr` (`slungeDepth`, `slungeSide`,
  `skaterWidth`, `skaterDip`), en `XR_ONLY_EX.combat` (las comparaciones con RepArena se los saltan: `RA_MODE_EX` y
  `xrOnlyEx`, `tests/compare/ra.ts`) y su caricatura vista de frente. Llevarlos a la Travesía o a Toques: pendiente.

- **Toques desde las compuertas**: `TouchEnv.gateFrom` (lo da `TouchSystem` con las compuertas de delante) pone el `from` de
  cada objetivo en su boca (`MoveSpec.gate`; suave, `smoothstep`) y salen `TCH_GATE_K` veces antes (`gateLead`); con
  `classic`, como RepArena.
- **Los premios de los cofres** salen flotando (`HOOKS.prize(boca, premios)`, `PrizeSystem`, `src/ui/prize-system.ts`; el
  vuelo, `prize-path.ts`; el dibujo, `prize-draw.ts`). El cofre de la Travesía dice lo que lleva en su suceso (`chest`: `key`,
  `gem`, `pts`, `treasure`); el del descanso de Combate, en `RewardSystem.chestOpen`. Un cofre nuevo, con su `HOOKS.prize`.

- **Los movimientos de brazos en plancha** (apartado 5 del plan, menos remar): las piezas `tilt`, `wave`, `slit`, `reach`,
  `paw`, `slap` y `grip` (`ARMS_KINDS`, types.ts), tres por tramo por turnos (`proneExtra`, runner.ts, en `CourseEnv.extra`);
  se juzgan en `Runner.judgeArms` con los gestos nuevos de `BodyMoves` (la ola, `waveT`/`diving`; de canto, `roll`, que da
  `TrekSystem` en `env.head.roll`; trepar, `climb`) y las muñecas (`handAt`, con su plan B de la cabeza). Trepar no es una
  pieza: en la dura, con cuestas empinadas (`CLIMB_SLOPE`), cada vaivén es una flexión. Los umbrales son una primera
  estimación: con la caja negra de la plancha (aún sin hacer) se ajustarán los de las manos.

- **La ergonomía, aplicada** (el usuario: «aplica todas tus propuestas», `docs/ERGONOMIA.md`): lo de RepArena sigue tras
  `classic` para compararlo (`TouchEnv.classic`: lo alto de Toques, las flexiones desde 2,5 m, los abdominales que bajan del
  aire y el mínimo de 2 s en el suelo, `TCH_FLOOR_GAP`; `BarsEnv.classic`: el remo, desde arriba; y el superman de
  `Flight.classic`). El panel de indicaciones según la postura (`guideSpot(…, ex)`: `GUIDE_TOAST_EX`, sin panel; los fondos,
  más bajo); sin aviso del suelo colgado (`HANG_EX`); la bola sin salto (game.ts); la plancha lateral, solo con la mirada
  (`bodyDir(…, true)`, `bodyYaw(true)`) y con los avisos ladeados (`VIEW_FRAME.roll`); los marcadores (`placeBoard`: 3,2 m;
  el atril de la plancha lateral y el superman; el techo boca arriba). Lo comprueba `ergonomia.test.ts`. El aviso «un
  objetivo antes» del combinado no se hizo: va contra «no se avisa de lo que viene».
- **La caricatura del menú** se guarda en dibujos (`DemoFrames`, `src/ui/demo-frames.ts`): 40 por vuelta, cada uno pintado y
  subido una vez; el colgado, como antes (su cuenta de segundos no se repite). Si se cambia el dibujo de la caricatura, la
  clave de `frame` tiene que cambiar con lo que la cambie.
- **Lo que se coge con la cabeza en la Travesía** (frutas, barriles) se encoge cerca de los ojos (`put(…, near)`,
  `EYE_FADE`/`EYE_GONE`); el desprendimiento, con su sombra en el suelo (`falls[].shade`).

- **Lo que eligió el usuario al final del plan**: la pared de los inclinados de Arcos es el campo de fuerza (`fieldMaterial`,
  `wall-looks.ts`; también en la cortina de encima de la barra); sin avisos de texto en Arcos (`plan.notice` sigue para
  compararlo) ni del lanzador; el cofre de la Travesía dice lo que lleva al marcador; superman con las manos apoyadas no
  cuenta (`handsPlanted`, `SUP_FLOOR`); el paso lateral en plancha es la pieza `lane` (`CourseEnv.extra`, `LANE_NEED`). Las
  cuestas, apagadas de serie («en pruebas») hasta que el usuario las vea.

- **Las cuestas** (bloque 3.F): el perfil de cada tramo sale de `buildGrade` (`plat/grade.ts`, al montar el tramo en
  `Runner.addTramo`, con «Sendero con cuestas»); `Runner.heightAt`/`slopeAt` lo leen y el avance se multiplica por `gradeK`.
  En `TrekSystem`, todo lo que va sobre el sendero suma `gy(s)` a su altura (algo nuevo que se pinte en el sendero, también),
  el suelo cabecea (`put(…, pitch)`), el césped ondula (`groundHills`) y el mar se queda a su altura. Lo llano está siempre
  a la altura 0.

- **Arcos** (bloque 3.H): el láser de la partida te busca (`ArcObsCore.track`, lo pone `arcs-system`; sin él, el de RepArena
  que compara `arcs-extras.compare`; lo comprueba `arcs-laser.test.ts`). Los cuatro modelos propuestos para la pared de los
  inclinados están en `src/modes/arcs/wall-looks.ts` (`WALL.look`, de serie `solid`, la de siempre): cuando el usuario elija,
  se pone el suyo de serie y se quita el resto (y la regla de `REGLAS.md` › Arcos de las paredes).

- **Luciérnagas y balizas** (bloque 3.G): las luciérnagas salen de `moteLayout` (`env-system.ts`: 480; las 180 de RepArena con
  su azar, apartadas con `moteFit` si estorban) y no pueden estar donde dice `moteAllowed` (lo comprueba `motes.test.ts`); el
  compás, por sectores y con la ola de luz, en su sombreador. Las balizas: `beamMaterial` (un `ShaderMaterial`: `uA`, lo
  encendido) y las manchas del suelo (`beacon-floor`, `beacon-spot`), que mueve `GateSystem`.

- **Las indicaciones** (bloque 3.E): `message(…, true)` (y con él `HOOKS.say(…, true)`) va, de pie, al **panel de
  indicaciones** (`guideSpot`, `src/ui/guide-spot.ts`; `drawGuide`; `GameSystem.stepGuide`), y tumbado al aviso breve. No se
  avisa de lo que viene: en la Travesía, `ASK_AHEAD` (types.ts) a `false` (`ask()` solo habla en la pelea con el jefe); en
  Arcos, la ráfaga de vallas sin texto. Los avisos de la Travesía pasan por `formText` (`texts.ts`): en plancha y en zancada
  dicen lo de esa forma (lo comprueba `trek-texts.test.ts`, que lee los literales de `runner.ts`). Pendiente del usuario: los
  avisos grandes del arco de plancha, el burpee y el semipuente, el lanzador y los cofres.

- **El vuelo suave** (bloque 3.C): `Flight` vuela de serie sin bandazos (`wander`: una elipse que se recorre sin parar con un
  muelle amortiguado, velocidad y aceleración limitadas; `turnCap`: visto desde la cabeza, no más de 40°/s; ya cerca, se
  pone delante). El vuelo de RepArena (a saltos, `dartT`) sigue tras `Flight.classic`, solo para `flight.compare.test.ts`.
  Lo comprueba `tests/unit/flight-smooth.test.ts`.

- **Superman, «aguante que protege»** (bloque 3.B del plan): el detector lo hace con `FloorCfg.supGuard` (encendido en la
  partida; apagado, el de RepArena, que es el que compara `floor.compare.test.ts`); los voladores, con `FlyEnv.sup.rest` y
  `restMax` (sin ellos, los de RepArena, que compara `flight.compare.test.ts`). La bola del superman va entre las manos
  (`supBallAt`) y crece con el aguante (`EnergyBall.update`, su `size`). **Hacia dónde mira el cuerpo** sale de `bodyDir`
  (`src/input/body-dir.ts`: mirando al suelo manda la coronilla): lo usa `GAME.fwd`. Lo que solo tiene RepArena XR (la
  Travesía con flexiones) va en `XR_ONLY_EX` y las comparaciones de ajustes se lo saltan; la caricatura del superman,
  cambiada a propósito, en `XR_CHANGED` de `demo.compare.test.ts`.

- **Plan de ergonomía y cuestas, bloque 3.A** (`docs/PLAN-ERGONOMIA-Y-CUESTAS.md`): **el negro del final** ya no es una esfera
  con radio (lo cercano quedaba dentro y el resumen, fuera): mientras está en negro, del nivel solo se pinta lo que lleve
  `keepInBlack` (`src/ui/black-out.ts`: el menú, los guantes, los avisos del centro y breve, el logro dorado); lo nuevo que
  deba verse sobre el negro, con su `keepInBlack`. **El marcador de la Travesía**, con `trekBoardSpot` (`src/modes/trek/
  board-spot.ts`): en el risco, a la derecha; en los demás, más alto, y el paisaje de su lado (`decoPuts`, `skyDecoPuts`,
  `coastDecoPuts`, con `clear`) no pone nada alto más cerca que `BOARD_CLEAR_U` (lo comprueba `trek-board.test.ts`). **El
  ritmo de los enemigos** sale de `repTimeOf` (`waves.ts`, todos los ejercicios, como RepArena; lo compara
  `waves.compare.test.ts`): no uses `REP_TIME` a pelo, que solo tiene los de pie.

- **Los tramos de cada mundo** salen de `worldLenFor(trekWorld, tramos de la partida)` (`worlds.ts`): en una partida que no da
  para pasar de mundo, se reparten. Lo usan la marcha (`Runner.worldLen`) y el panel entre tramos (`game.ts`); no leas
  `trekWorld` a pelo.

- **Avisos cortos** (`src/ui/short-msg.ts`): un aviso nuevo largo, con su forma corta en `EXACT` (o en `RULES`, si lleva un
  dato); los detectores no se tocan (los comparan con RepArena). El aviso del suelo no sale con la cabeza a menos de 0,9 m
  (`FLOOR_WARN_MIN_Y`) ni con un menú abierto; el breve mide `TOAST_W × TOAST_H` (`src/ui/view-panels.ts`).
- **Los modelos de los kits** (`kitParts`, `src/env/scenery.ts`): cada pieza se queda con su copia de los vértices
  (`natFloat`); antes se colocaban sobre los del modelo cargado y las que los compartían se descolocaban unas a otras (la
  sandía salía como un trocito diminuto repetido).
- El diagnóstico apunta cada repetición (con su carga y su lado), lo que sale a medias y los avisos del detector.

- **Travesía: los mundos** (`src/modes/trek/plat/worlds.ts`): un mundo nuevo es una fila de `WORLDS` (suelo, paisajes, el
  paisaje de los lados, jefe y sus retos propios, `extra`/`without`). Las islas en el cielo y la costa pirata van en sus PR. El
  suelo se elige por trozos entre portales (`TrekSystem.draw`, cortado en `ends[j] + PORTAL_AT`); el paisaje del tramo nuevo se
  pone al cruzar el portal (`pendingBiome`), no al empezar el tramo. El risco: la losa es la meseta de `Cliff1` aplanada (lo
  único casi plano del Pirate Kit: estiradas a lo alto, las rocas salían como agujas), la pared, `Cliff4` sin girar (su pico,
  del lado del camino), y el vacío, un mar de nubes al infinito (`CloudSea`): las fotos de fondo están hechas de pie en una
  loma y, sin él, a la derecha parecía haber una llanura. En las capturas (SwiftShader va a pocos fotogramas por segundo y se
  recorta el paso), el destello del portal tarda medio minuto en irse: ponle `flashT = 0`.
- **Las islas en el cielo** (tercer mundo): el islote que sube y baja es un hueco (`bob`) con el islote detrás (`BOB_ISLE`) y
  una grieta (`BOB_CRACK`) que lo separa del camino; lo alto, `bobY(p, Runner.time)` (el mismo reloj en la lógica y en lo que
  se ve) y, al despegar, el suceso `settle` lo deja quieto a ras. El dragón es la pieza `fire` con `n = 1` (la pone
  `buildCourse` en las islas). Los trozos de roca no se alargan junto a un hueco (`rockSegs`): si no, la losa lo tapaba.
- **La costa pirata** (cuarto mundo): el mar es un plano con su sombreador (`sea.ts`) cuyo dibujo corre y gira con el mundo
  como el césped (`uOff` y el giro del plano); su altura, `SEA_Y` (pieces.ts). El cañonazo (`cannon`, `n` 0 alta, 1 baja) se
  juzga como una viga o un tronco; la bala va del barco hacia ti al paso al que llega la pieza (`stepBalls`), así que llega
  justo cuando se juzga. Los piratas reutilizan el picado (`dive`, `n` 2/3: el tiburón pirata) y el de un lado (`side`, `n` 1:
  el esqueleto, que no escupe); sus animaciones y las del Capitán se llaman distinto (`Sword`, `HitReact`): `CLIP_ALIAS`.
- **La Travesía en plancha** (`ex === 'pushup'`): todo el recorrido es el mismo; lo que cambia es cómo se lee el cuerpo
  (`BodyMoves.prone`, con la altura de referencia de la plancha arriba: la da la calibración de los de suelo, que ahora también
  llama a `TrekSystem.calibrated`) y, en la suave (`trekAuto`), el avance (`Runner.auto`: `tk.want` y `tk.push` cada fotograma,
  sin tocar `path.ts`). Lo que obliga a bajar la cabeza se rehace a la altura de la flexión al montar el tramo (`addTramo`). En el
  ordenador, con flexiones siempre se está en plancha; la flecha abajo es la flexión, Espacio la explosiva y W el peso adelante.
  La cortinilla `trek-pushup` era la de Combate (hoy tiene la suya: ver la nota de las cortinillas, arriba del todo).
- **La Travesía en zancada** (`ex === 'lunge'`): de pie, como la de sentadillas, con tres cambios en la marcha: el lado pide
  menos (`LUNGE_SIDE_K`), el tronco adelante da el acelerón (`LUNGE_FWD`) y el recorrido sale sin túneles ni burpees
  (`CourseEnv.skip`). El cambio de pierna lo avisa la marcha (`legRep`/`legStep`/`legSwap`), no el detector de pie (que lo
  sigue diciendo tras cada zancada en Combate, como RepArena: `StandCfg.legSay`, falso solo en la Travesía).

- **`.npmrc` con `onnxruntime-node-install-cuda=skip`** (desde el 18/11/2026): `onnxruntime-node` (lo trae `@iwsdk/reference`, para
  el ordenador del desarrollador; el juego no lo usa) intentaba descargar al instalarse su versión para tarjetas NVIDIA desde
  GitHub, que da 404: `npm ci` fallaba en la comprobación y en la publicación. No lo quites mientras siga así.

- Curl a un brazo, segunda caja negra → lo siguiente: en `armRobust` y `barRobust`, al reaparecer `low` vuelve a NaN (se
  puede subir y cargar desde donde reaparece; la comprobación de subir va antes de actualizar `low`), en `armRobust` una
  mano perdida más de 0,5 s fuera de «arriba aguantando» o «en el aire» vuelve a «abajo» (como `armStep`), y llegar arriba y
  empezar a bajar pasan por `confirmed` (dos imágenes seguidas y `RB.confirm` s). La captura, en `tests/replay/capturas`
  marcada `'antes'` en `BEFORE` (se grabó con el filtro anterior: no se compara con lo grabado). **Con la mano escondida nunca
  dispara** (opción 1 del usuario): sin la regla «perdida aguantando arriba > 0,25 s, dispara»; `hid` apunta que se escondió
  aguantando y, al dispararse al verla más abajo, se pasa a «abajo» desde ahí (si no, con lo más bajo sin ver, se quedaba
  «arriba»); sin verla `RB.airMax` s subiendo, a «arriba aguantando» con su bola (`charge` + `top`), no `rep`.

- Curl con barra, fase 3 (curl a un brazo) → lo siguiente: con «Manos: filtro nuevo», el curl a un brazo va por `armRobust`
  (`src/exercise/standing.ts`; `armStep`, lo de siempre, sin tocar): usa las mismas manos de confianza que el curl con barra
  (`rbHands`, `rb.q`: estable `RB.settle` tras reaparecer o un salto imposible), su lo más bajo por tiempo y solo con ellas,
  la opción A para la mano perdida subiendo (`arm.air`) y la subida nueva con `RB.hyst` (`arm.low`). `resume()` (antes
  `barResume`) pone de cero los dos curls al quitar la pausa. La caja negra apunta `aireI`/`aireD`. Su captura,
  `tests/replay/capturas/curl-mancuerna-rayo-al-llegar-arriba.txt` (grabada con el filtro encendido cuando aún no valía para el
  curl a un brazo: `BEFORE` en `replay.test.ts` la reproduce sin él), y sus pruebas, `tests/replay/curl-robusto.test.ts` y
  `tests/unit/curl-robusto.test.ts`. Lo siguiente: la elevación frontal (`fraiseStep`) y los de dos tiempos (`chainStep`),
  con una caja negra de cada uno; y, cuando el usuario lo dé por bueno, encenderlo de serie (fase 4).

- **Los caídos** (pedido del usuario): al morir, `EnemySystem.toCorpse` pasa el modelo a un caído (`Corpse`, `CORPSES` hechos
  al empezar) y quita la entidad con su cuerpo de física (su cápsula lo dejaba a media altura); `stepCorpses` lo lleva hasta
  el suelo, con la animación `death` si la tiene o, sin ella, quieto y volcado de espaldas, y lo desvanece (`fadeCopy`).
- **Avisos sin solaparse** (pedido del usuario): `VIEW.trophy` y `VIEW.intro` (`src/core/state.ts`) dicen dónde están el aviso
  dorado y el panel entre oleadas; `ViewSystem.collectThreats` los suma (con el marcador y el menú, también fuera de la ronda)
  para que el del centro y el breve se aparten, y el breve se aparta además del del centro. El dorado (`stepTrophy`), a
  `TROPHY_Y` sobre la vista; con un menú abierto, encima de él (`UI.menu`). La cresta de la onda del cíclope, rocas de
  `looks().geo.meteor` en `stepWaves` (`WAVE_ROCKS` por fila).
- **Lo que lanzan los enemigos** (pedido del usuario: realista): las partículas de todo el juego, `vfx()` (`src/style/vfx.ts`:
  dos montones, la luz y la materia, con una textura de humo con ruido; `flames`, `puffs`, `bits`, `explode`, `shockRing`, y
  `PAL` con las paletas), que mueve `VfxSystem`. `Missile` (`src/style/missile-fx.ts`): la bola y lo que suelta según su
  clase (`MissileKind`: fuego, fuego verde, nieve, baba, plasma, meteoro); `charge`, `fly`, `coast`, `hit` y `update`. Lo
  usan `Rocks` (Combate) y, en `TrekSystem`, los escupitajos, las bolas de fuego y lo del jefe (`bossFx`, `LOOK_BOSS[n]`);
  las bolas, de `looks()` (`src/style/missile-look.ts`: formas con bultos —`lumpy`— y sus sombreadores con ruido y la luz del
  sol: roca fundida, plasma, nieve y baba; `looksTick` pone su tiempo), que también usa la piedra de `Rocks`;
  la onda del cíclope y el aterrizaje del jefe, con `vfx()` directamente (`stepWaves`, `drawBoss`). Las **alas** de planear,
  `Wings` (`src/modes/trek/wings.ts`): plumas de luz cuyos vértices se colocan cada fotograma con las muñecas.
- Travesía, **5 enemigos nuevos** (hecho; con esto, las cinco ideas elegidas): `dive` (abeja o murciélago por `n`; se juzga como
  la viga, con `h`), `skull` (como el tronco, andando), `quake` (el cíclope a un lado, `ASIDE_U`: al estar a `QUAKE_AT` m
  golpea, `slam`, y su onda corre por `Piece.fx`; se juzga en el aire cuando pasa) y `fire` (el demonio: a `FIRE_AT` m lanza
  su bola, que va por `Runner.spits` como el escupitajo y se juzga en `burn`). Los que llegan andando, `WALKERS` (salen
  `FOE_WALK` más allá). `minGap` deja libre `QUAKE_AT`/`FIRE_AT` antes de ellos. `TrekSystem`: `FOE_LOOK` (un puñado de cada
  uno, `pool`), `lookOf`, la onda (`waves`) y las bolas de fuego (`fires`, como los escupitajos con más arco).
- Travesía, **4 jefe del mundo** (hecho): la pieza `boss` (en `HALT`, antes del cofre de los tramos con `bossTramo`: cada
  `BOSS_EVERY`; `Piece.n`, cuál de `BOSSES`; `Piece.got`, los golpes; `BOSS_*` en types.ts). `buildCourse` la pone antes del
  cofre (alarga el tramo corto lo que pida). La pelea es `Runner.fight` (`bossHalt`, `bossStep`: lanza `BOSS_THROWS` con
  `bthrow`/`bdodge`, se marea `BOSS_DIZZY` s; con `M.takeoff` y sentadilla honda, `bossHop`: un `Hop` con `boss` que en lo
  alto llama a `bossHurt`, que adelanta la pieza `BOSS_STEP` —el jefe salta hacia atrás— y, al tercero, lo derrota).
  `TrekSystem` pinta un jefe de cada (`bossRigs`, `buildBoss`) y la piedra (`shotFx`); el marcador, «¡jefe! Le quedan n».
- Travesía, **3 trampolín y bifurcaciones** (hecho): el trampolín es la pieza `spring` (en `JUMPS`; `SPRING_*` en types.ts;
  desde el tramo 1, como premio en la cola de `buildCourse`): con `BodyMoves.deepT` a menos de `SPRING_DEEP` s al pisarla,
  `Runner.springLaunch` (un `Hop` largo: el mundo baja `SPRING_LIFT`, velocidad como poco `SPRING_V`, y sus `Piece.n` frutas en
  el arco, como las del hueco); sin sentadilla, `ok=false` sin choque. La bifurcación es `fork` (desde el tramo 2): sus ramas
  son piezas con `Piece.lane` (−1 izquierda, 1 derecha), puestas por `buildCourse` dentro de `fork.len`; al llegar, la cabeza a
  `FORK_PICK` a la derecha elige la derecha (`Runner.fork`), y `forkStep` lleva `Runner.uShift` (lo que te apartas del centro:
  `FORK_U`, en `FORK_RAMP` m) que `TrekSystem` resta a todo lo que pinta. Las piezas de la otra rama no se juzgan.
  `courseRules` mira la separación por rama (`lastLane`).
- Travesía, **2 planear** (hecho): el barranco es la pieza `glide` (en `JUMPS`; `GLIDE_*` en types.ts; desde el tramo 2). Los
  brazos en cruz, `Runner.armsOpen` (`armsStep`: con las muñecas de `PlatEnv.hands`, que pone `TrekSystem` sin las
  calculadas): al llegar al borde, `glideStart` (como el salto del hueco, con `Hop.glide`: el mundo baja `GLIDE_LIFT` con
  `glideArc`; brazos bajados más de `GLIDE_DROP` s, `Hop.bad`: aterrizas frenando). Sus frutas, en `glideU` (a un lado u
  otro) y `Piece.mask` (las comidas: con la cabeza a menos de `GLIDE_CATCH`). El suelo deja el hueco como en `gap`.
- Travesía, ideas elegidas por el usuario (un PR cada una, en este orden): **1 premios** (hecho), 2 planear con los brazos en
  cruz sobre los huecos largos, 3 trampolín y bifurcaciones, 4 jefe al final de cada mundo, 5 enemigos nuevos (abeja o
  murciélago en picado: agacharse; calavera que bota: saltar; cíclope con su onda: saltar; demonio con bola de fuego en
  arco: paso a un lado). Nada que te persiga por detrás (no lo quiere). **Premios**: el barril sorpresa es una pieza
  (`box`, en `JUMPS`: se juzga como el tronco, pero fallarlo no es choque); las frutas en arco, `Piece.n` del hueco (`got`,
  las comidas: `Runner.stepHop` se las come según pasa la cabeza si el salto es bueno; `pick`); las doradas, `Piece.gold`
  (una `fruit` en el centro, alta, `GOLD_Y`; o una `step`, la de encima), `GOLD_N` por tramo como mucho, en la cola de
  `buildCourse` detrás de los retos (en un tramo corto, las que quepan); `Runner.golds[tramo]`, en el marcador («★ n/3») y en
  el aviso del cofre. Lo que se ve: el barril (`Barrel` del kit pirata, no hay cajas) gira y flota; las frutas que se comen
  dejan de pintarse por su `Put.tag`; el brillo dorado, `goldGlow`.

- Curl con barra, fase 2 → la 3 (`docs/PLAN-CURL-BARRA.md`): **«Manos: filtro nuevo»** (`handsNew`, `xr: true`, grupo
  ejercicio, solo con `curl2`; también una fila en la pausa, `pauseMenu`) pone `StandCfg.robust` (`readCfg`, y otra vez al
  quitar la pausa) y el detector va por `barRobust` en vez de `barStep` (que sigue igual: lo comparan `tests/compare`). Lo nuevo
  usa `det.rb` (cada mano, `rb.q`; tu separación, `rb.sep`; la última altura de confianza; `rb.air`) y escribe en `HF[s].ok`
  si la mano vale (solo para la caja negra). Al quitar la pausa, `GameSystem` llama a `st.barResume()` y `BB.markResume()`;
  el reproductor lo hace también con un hueco de más de 1 s si la captura es de antes. La caja negra apunta del curl con
  barra también `aire` y `separación`. **Lo que dijeron las capturas** (en el plan): las gafas del usuario no repiten
  posturas ni las dan «calculadas» ni cambian a mando: la fase 3 es sobre todo llevar `rbHands`/`rbRead` a los demás
  ejercicios con pesas. **Antes**, el usuario lo prueba en las gafas (encendido y apagado, con la caja negra); una captura
  nueva, a `tests/replay/capturas` con su prueba.

- **El plano gris** (vídeo del usuario, en la Travesía): era el fundido entre oleadas o tramos (`GameSystem.veil`), un plano de
  14 × 9 m colocado «delante de donde mirabas al empezar» (`VIEW_FRAME.fix`). Al recalibrar (al calibrar o con «Recalibrar»
  en la pausa), el mundo se recoloca (`recenter`/`stepGlide`) pero ese «delante» se quedaba en el sitio viejo: el plano salía
  a un lado como una pared, y los avisos fijos (el panel de la oleada, los logros) mal girados. Ahora, mientras el mundo se
  recoloca, `VIEW_FRAME.fix` se vuelve a tomar, y el fundido es una esfera alrededor de la cabeza (`VEIL_R`, sin bordes, antes
  que el panel de la oleada). Cualquier panel nuevo que se quede «fijo en la partida», con `VIEW_FRAME.hudLocal`/`hudQ`.

- Curl con barra, fase 1 → la 2 (`docs/PLAN-CURL-BARRA.md`): **la caja negra** (`src/core/blackbox.ts`) graba, en partida y
  con un ejercicio con pesas, cada fotograma de lo que entra en `StandingDetector` y lo que decide (la llama
  `GameSystem.blackBox` justo después de `st.update`; `st.reset` va por `stReset`, que lo apunta; los ajustes, al empezar cada
  oleada, `BB.markCfg`). Lo que dicen las gafas de cada mano (postura nueva o repetida, `emulatedPosition`, si hay fuente) lo
  mira `probeSide` (`src/input/hand-probe.ts`) sin tocar `HandSystem`. `barStep` deja en `bar.y` y `bar.clasp` la altura usada y
  si iban juntas (solo para la caja negra). Se guarda con el diagnóstico en `reparenaxr-blackbox` (`bbSave`, las 3 últimas);
  la página: «Descargar la caja negra». **El reproductor** (`tests/replay/replay.ts`: `replay`, `mismatches`, `table`) la pasa
  por el detector; `npm test` reproduce `tests/replay/capturas/*.txt` (deben dar lo mismo que se grabó) y `CAPTURA=archivo
  npm run replay` la imprime. Para el camino nuevo, `replay(captura, { cfg: (c) => ({ ...c, robust: true }) })`. **Los fallos
  de hoy**, en `tests/unit/curl2-fallos.test.ts` (afirman el defecto; al arreglarlo, se les da la vuelta). **Antes de la fase
  2**, pide al usuario las capturas (pausa › «Guardar diagnóstico» justo tras un disparo raro; barra ancha o kettlebell) y
  mira con ellas el ritmo de las posturas (marca 4), las congeladas, `emulatedPosition` (marca 8) y si la mano pasa a mando.

- Tras el PR E (pedidos del usuario al probar en las gafas): **cortinillas** (hoy, rehechas: ver su nota, la de arriba del todo; entonces, imágenes en
  `public/cortinillas/<modo>-<ejercicio>.jpg`, una por cada ejercicio de `MODE_EX`): en la
  carátula del duelo (`ViewSystem.duelDrawPlates`: si la imagen está cargada, la pinta con su franja, `cortInfo`, en vez de la
  ilustración; también en la Travesía, que no tenía duelo); la caricatura (`stepDemo`, `demoPage`) sigue como estaba
  (corregido por el usuario: al principio se puso la cortinilla en su sitio, y no era eso). **Pompas** de Barras con la película
  de jabón de RepArena (`createBubble(big)`, `bars.scene-asset.ts`: `uTime`/`uOpacity` cada fotograma, el ojo de la grande
  mira a la cabeza). **Luciérnagas**: 180, con `aTint` (algunas de color) y `uHype` (destello), que sigue a `SPECIAL.on`
  (`src/core/state.ts`: lo pone la partida con la fiebre, el relámpago, el turbo o la supervelocidad). **La maza** de Arcos
  ya no lleva un plano cuadrado de brillo (el «plano gris» del vídeo del usuario): un brillo redondo (`Sprite`). **El
  marcador de suelo**, a 45° (`BOARD_TILT`, `placeBoard`); los avisos de la vista se apartan del marcador (`VIEW.board`) y
  del menú abierto (`collectThreats`). **El escupitajo del cangrejo** (`Runner.spit`, `SPIT_*` en types.ts; lo pinta
  `TrekSystem.stepSpits`): una vez, desde lejos y si no hay otro reto cerca; se esquiva apartando la cabeza `SPIT_R`.
  **La pausa nunca se queda sin menú**: en ella no se recoge con el puño ni la palma y, si aun así no hay menú a la vista,
  vuelve el de la pausa (`pauseLostT`, con `diagEvent`). Era la sospecha del congelón al poner Spotify desde Pausa → Sonido →
  Música; **sin confirmar**: si vuelve, pide al usuario el diagnóstico. Pendiente: el plano gris tras el marcador y los
  avisos (el usuario solo grabó la maza).

- Travesía de plataformas, PR E → los siguientes: **la dificultad de la Travesía va por rango** en la tabla del
  desarrollador: seis ajustes solo de RepArena XR (`xr: true`, grupo `travesia`, pestaña «Modo Travesía»): `platSpace`
  (separación entre retos, %), `platGap` (el hueco más corto, cm), `platDuck` (lo que hay que agacharse bajo la viga más
  alta, cm), `platHigh` (la plataforma más baja, cm), `platTunnel` (el túnel más corto, m) y `platFoeV` (el paso de la seta y
  el cangrejo, m/s). Sus valores por rango, en `RANK_VALS_XR` (`src/core/catalog.ts`; el cabo, el de serie, da lo mismo que
  antes de la tabla); `devBase`, `rankVals` y `devRowOn` los leen como los de `RANK_VALS`, pero no van en lo guardado de cada
  ejercicio (`comboKeys` deja fuera los `xr`: es de RepArena) y se guardan en `reparenaxr-settings`. El jugador no los ve
  salvo que el desarrollador les marque el ojo. `buildCourse` los recibe en `CourseEnv.tune` (`platTune`, types.ts) y
  `courseRules(…, tune)` comprueba cada medida entre la de la tabla y ella más `TUNE_UP` (lo que crece tramo a tramo); el
  rango ya no entra a mano en esas medidas (sí en el largo de las plataformas y en el burpee). En `dev.compare` se dejan
  fuera las filas `xr` (RepArena no las conoce). **Repaso del código** (una revisión aparte): las estelas del turbo y los
  enemigos se precompilan como se pintan (instanciadas; con sombra), `getGLTF(…, { shared: true })` para ver si ya hay
  modelo sin copiarlo, sin funciones nuevas en cada fotograma en `Runner.step`, y los enemigos no andan entre tramos.
  **Falta el repaso con el diagnóstico de las gafas**: pídeselo al usuario (Travesía jugada en las gafas: «Guardar
  diagnóstico» en la pausa) antes de tocar umbrales o tiempos. Lo que queda del plan: el PR C (correr con los brazos),
  aplazado por el usuario.
- PR E, lo que pidió el usuario al probar el PR D: el **supersalto vale desde antes del borde** (`STEP_EARLY_S`/`STEP_EARLY_MIN`:
  si es bueno y no hay otro reto en medio, `Runner.leap` te lleva en el aire hasta encima, `STEP_LAND` pasado el borde, y el
  suelo sube mientras; un salto normal ahí es un salto sin más y la plataforma se juzga al llegar). El **fondo gira con las
  curvas** (`PANO_FOLLOW`, un cuarto de lo que gira el mundo: la rotación del `DomeTexture`, con `_needsUpdate`, solo si
  cambia más de `PANO_STEP` y si IWSDK no está cargando otro fondo). **El PR D no se había publicado**: en la máquina de
  GitHub la prueba de los 5.000 recorridos pasaba de los 5 s de serie; las dos pruebas pesadas llevan su propio tiempo (30 s).
  Si una publicación falla, el usuario sigue con la versión anterior en las gafas: tras fusionar, mira «Publicar en GitHub
  Pages». **Pendiente**: un plano gris oscuro detrás del marcador y de los avisos (y en la bola colgante de Arcos) cuando la
  calibración del principio cambia mucho tu sitio; sin causa clara en el código (los menús se llevan su pantalla invisible al
  cerrarse): se le ha pedido al usuario una foto.

- Travesía de plataformas, PR D → el E (tabla del desarrollador y repaso): **enemigos** (elegido por el usuario: la seta se
  pisa; el cangrejo se esquiva a un lado; a un lado, solo enemigos). Son piezas como las demás: `foe` (la seta, por el
  centro, en `JUMPS`: se pisa estando en el aire cuando llega a tus pies, `Runner.stomp`, con rebote `BOUNCE_LIFT`) y `side`
  (el cangrejo, pegado a su lado a `CRAB_U`: se juzga como el barril de antes, apartando la cabeza al otro). Llegan
  andando: salen `FOE_WALK` m más allá de su sitio (`Piece.walk`) y, a `FOE_WAKE` m, andan hacia ti a `FOE_V` hasta él (y
  esperan); por eso `minGap` suma `FOE_WALK` tras ellos y se juzgan en `at + walk`. Si fallas, te muerden (`hit`: la mitad
  de la velocidad y la racha, sin vidas) y se apartan a un lado. Entran con `courseKinds`: la seta desde el tramo 2, el
  cangrejo desde el 3. **No son instancias**: `TrekSystem` hace `FOE_POOL` de cada uno al cargarse sus modelos (`foe-mushroom`,
  `foe-crab`), con sus animaciones (`Idle`, `Walk`, `Bite_Front`, `Death`), y los reutiliza (`takeRig`/`freeRig`); en
  `piecePuts` no dan nada. **Paisaje por tramo** (`setBiome`): el fondo realista (`TrekSystem.pano`, que pone el entorno),
  la niebla y la luz de la escena (el sol y la de relleno, teñidos con el bioma respecto al bosque y devueltos al salir) de
  `TREK_BIOMES`; los árboles van con el sendero (`decoPuts(c, out, biome)` con `DECO_BIOMES`; `biomeAt` dice de qué tramo
  es cada trozo). La aldea no tiene casas (no hay pack de aldea en `public/models`) ni el lago agua: si el usuario los
  quiere, hace falta un pack (el Medieval Village de las reglas). **El cofre** dice qué hay dentro cuando se ve (o al empezar
  el tramo si ya se veía) y al llegar se abre (`Chest_Gold`): una llave (con tres, el tesoro, +1500) y una gema
  (`reparena3-gems`, la de la clásica), con su aviso dorado (`trophy`). **Fantasma y medalla**: `Runner.tl` apunta dónde vas
  cada `GHOST_DT` s; al acabar (`TrekSystem.end`), si llegaste más lejos que nunca y no es la campaña, se guarda en
  `reparenaxr-trekghost`, y el marcador dice «tu mejor ±N m» (`ghostDiff`). La medalla, por las piezas superadas sin chocar
  (sin contar frutas), como en Arcos; el resumen la enseña con «¡Más lejos que nunca!» y las frutas. **Turbo**: el de
  `Trek` (ya estaba) con sus estelas de viento (RepArena: `TREK_WIND`, `stepWind`). **Misiones**: las de variedad piden
  también la Travesía (`moreModes` del entorno de la carrera: sin él, como en RepArena; `career.compare` sigue igual). La
  campaña ya valía (es por modo y ejercicio). Lo siguiente, el PR E (la tabla del desarrollador por rango y el repaso con el
  diagnóstico de las gafas).

- Travesía de plataformas, PR B2 → los siguientes (lo que pidió el usuario al probar el B; ver docs/REGLAS.md): el túnel ya
  no para ni pide flexiones (en plancha, con la inercia y como poco `CRAWL_V`; de pie bajo el techo, choque); el muro se
  quitó: el burpee es un túnel y, `BURPEE_GAP_S` después, una plataforma con `burpee` (salto normal; las demás, altas, con
  supersalto); el único paso que para es el cofre. Echado, `TrekSystem` pone `VIEW.prone` y los avisos van al suelo bajo
  la cara siguiendo la mirada. Los obstáculos a un lado ya no salen (`side` sigue en el código, para los enemigos del PR D):
  en su lugar, frutas (`fruit`) que llenan la energía y dan supervelocidad. Lo siguiente del plan: el PR D (enemigos,
  paisajes por tramo, cofre); el C (correr con los brazos) queda aplazado por el usuario.

- Travesía de plataformas, PR B → los siguientes: **plataforma** (`step`: se sube de un salto en marcha al llegar a su
  borde; sin salto, a trompicones; al acabarla se baja sola; `Runner.lev` y `onStep`), **túnel de flexiones** (`crawl`) y
  **muro de burpee** (`burpee`): los pasos de suelo frenan suave (`HALT_BRAKE`) hasta 1 m, con aviso grande; el túnel pide
  plancha y `n` flexiones (`BodyMoves.plank`, `pushups`: cada una sube el techo, `roofLift`, que pinta `TrekSystem` en las
  piezas con `lift`), luego de pie; el muro, al suelo, de pie y un salto que te lleva por encima. Al salir, sigues con la
  velocidad que traías al empezar a frenar; a los 60 s se rodea sin puntos. Lo que toca, en el marcador (`Runner.task`).
  Clases por tramo (`courseKinds`): 0, tronco, viga y hueco; 1, más barril y plataforma; 2, más túnel y muro. En el
  ordenador, `P` mantenida = plancha (con `P`, la flecha abajo es una flexión). El muro está hecho con cofres (el Pirate Kit
  no trae cajas): pendiente de que el usuario elija otro aspecto.

- Travesía de plataformas, PR A → los siguientes (B a E del plan): **la Travesía es la de plataformas** (modo `trek`, con
  sentadilla). `TrekSystem` (`src/modes/trek/trek-system.ts`) la engancha como Arcos (`begin`, `startWave`, `waveLeft`,
  `rep`, `hud`, `end`, `clear`, `calibrated`); en `game.ts`, la repetición de la Travesía no dispara (`trekRep`: empuja si no
  estás parado ante un paso ni en el aire; las de una parada no cuentan para el tramo). **Tras probarlo en las gafas, el
  usuario pidió**: más velocidad (`PLAT_SPEED`, `PLAT_ACCEL`), que el avance nunca se pare ante un obstáculo (el hueco, en
  marcha; fallar frena a la mitad, `HIT_KEEP`), que cada salto se note (`JUMP_LIFT`) y la inercia en el aire (ver
  docs/REGLAS.md › Travesía de plataformas) y no hay bola (sin `charge` ni `power`). Cada tramo
  acaba en su cofre (`Runner.atChest`); el siguiente se monta al empezar el anterior para verlo llegar de lejos. Mientras
  dura, `TrekSystem` esconde la arena (compuertas, suelo, valle y nubes) y pone la niebla del bosque; el fondo realista lo
  pide al entorno (`TrekSystem.pano`). Una pieza nueva: su clase en `PieceKind` (types.ts), cuándo entra en `courseKinds`,
  su separación en `minGap`, su juicio en `Runner` y su aspecto en `piecePuts`. En el ordenador: flecha abajo, sentadilla;
  Espacio, salto; C, agacharse; A/D, paso a un lado. `__rx.snapshot().trek` da la marcha y la pieza siguiente.

- PR 37 → los siguientes: **las imágenes por segundo de las gafas** se piden con `applyRate` (`menu-system.ts`, RepArena:
  `xrRate`) al entrar y al cambiar «Fotogramas por segundo en las gafas» (`xrHz`, 72 de serie). Sin él, las Quest iban a 90
  (11 ms por imagen) y el juego tardaba 16-20 ms sin tocar nada: al mover la cabeza, todo iba a saltos. Si a 72 (14 ms) aún
  no llega, lo siguiente es la nitidez (de serie, «Alta ×1,4»: el doble de píxeles que ×1) o una foveación que suba sola
  cuando se pierden imágenes (RepArena: `QUAL`). Las teclas, a 2 mm de la bandeja (`KEY_H`).

- PR 36 → los siguientes: **el menú no pinta nada al rehacerse** (ideas 1 y 2 del usuario). La bandeja es de formas de color
  liso (`plate`, `ring`, `kit.ts`; se liberan con el menú: `userData.own = 'all'`) y cada texto suyo es un dibujo guardado por
  su firma (`cachedQuad`/`cachedTex`, `btn.ts`; `tq` en `openMenuNow`): un menú igual reutiliza los mismos dibujos y no sube
  nada a la tarjeta gráfica. Lo nuevo de la bandeja, igual (nada de pintar en un lienzo del menú). Una tecla con dibujo propio
  (`paint`) que diga qué dibuja con `psig` también se guarda (las metas de hoy); la columna HOY, por la firma de tu carrera.
  Teclas sin relieve (modelo A). **Escena ligera** (idea 4): con un menú abierto en las gafas, `LITE.on` (`src/core/state.ts`)
  esconde los árboles, rocas y plantas (`Scenery.lite`) y los enemigos. **Paneles informativos**: el marcador
  (`src/ui/board-draw.ts`), el aviso del centro, el breve, el del suelo, la carga, la oleada y el logro (`src/ui/info-draw.ts`)
  son lienzos como en RepArena, del mismo tamaño que los de UIKit (que siguen en la escena, escondidos: se pueden quitar de
  `public/scenes` y de `src/assets.ts`); cada texto se encoge hasta caber (`tests/unit/info-draw.test.ts`). Se repintan solo
  si cambia lo que enseñan (el marcador, como mucho cuatro veces por segundo).

- PR 35 → los siguientes: **compuertas**: `GateSystem` no cierra una compuerta con un enemigo vivo en su túnel (`occupied`; como
  mucho 10 s más). **Sin contorno**: un enemigo con `noInk` en su fila de `FOE_DEF` (el diablillo y el lanzador). **Spotify**:
  `ours` apunta lo que puso el juego; Play reanuda solo si lo que suena es suyo (`isOurs`); si no, pone las elegidas (o tus
  listas). La comparación con RepArena (`spotify.compare.test.ts`) prueba ese paso sin elegidas, donde coinciden. **Barras**: la
  paralela única va a lo largo de Z, como en RepArena y como la tratan la detección y los objetivos
  (`tests/unit/bars-place.test.ts`).
  **Pendiente de que el usuario elija**: el menú sin relieve (modelos A plano, B solo texto, C lista grande) y pasar los
  paneles informativos (marcador, avisos, oleada, trofeos, carga, aviso del suelo) de UIKit a los lienzos de RepArena, con su
  letra y su ajuste de líneas (en UIKit el texto se sale del panel).

- PR 34 → los siguientes: **el juego descansa con la página a la vista** (fuera de las gafas y sin «Probar en el ordenador»,
  como RepArena): `pageWorld` (`src/page/page.ts`) envuelve `world.update` y `renderer.render` y, con la página a la vista, da
  un paso cada medio segundo (`idleStep`, `src/page/idle.ts`) y calla el sonido (`soundSleep`, `src/audio/sound.ts`). Lo que
  tenga que pasar al salir de las gafas, con `visibilityState.subscribe` (no en `update`, que ya va a ratos). Al salir de las
  gafas en plena ronda, `GameSystem` llama a `HOOKS.toLobby()` (se guarda lo hecho); con el menú de Meta, `HOOKS.pause()`.
  **Menús**: cada tecla tiene su lienzo propio solo si se pinta en él (`lazyPanel`, `kit.ts`: las planas llevan el dibujo
  guardado); el fondo de un menú y la columna HOY salen de `poolPanel` (`menu-core.ts`), que reutiliza el del menú anterior si
  mide lo mismo: un panel de fondo nuevo, con `poolPanel` y no con `makePanel`. Lo pesado de fondo (precompilar enemigos)
  espera mientras tocas el menú o se abre uno (`menuBusy`, como RepArena).

- PR 33 → los siguientes: **nada se sube a la tarjeta gráfica con la imagen de las gafas abierta**. En las gafas, el Three de
  IWSDK aparca los dibujos que cambian mientras pinta y los sube justo después (ver Fallos de IWSDK); eso hacía que el menú
  desapareciera a trozos (se veía el fondo a través) al mover un deslizador, que se repintaba en cada paso y al pasar el rayo.
  Ahora `texUploadHook` (`src/style/tex-upload.ts`, puesto al crear el mundo) apunta cada lienzo o imagen marcado con
  `needsUpdate` y lo sube al empezar el fotograma siguiente (`scene.onBeforeRender`). Aun así, **no repintes un lienzo en cada
  fotograma ni al iluminar algo**: muévelo o cambia el color de su material (como las teclas planas y ahora el deslizador,
  `Slider` en `btn.ts`: la ranura se pinta una vez; el relleno rosa y la bolita son planos que se mueven, y la bolita se pone
  amarilla con el color de su material). En el diagnóstico, «peor ms +N» dice cuántos dibujos se subieron en esa muestra.

- PR 32 → los siguientes: **lo que cambia en Spotify ya no rehace el menú a ciegas**. `HOOKS.spChanged` lo reparte un solo
  manejador fijo (`spSync`, `src/ui/screens/music-screens.ts`, puesto por `RaMenuSystem`): la pantalla de la música se rehace
  solo si cambia su firma (`musicSig`, `src/services/music-sig.ts`: lo que suena, dónde, las listas, los errores y el ritmo) y
  si sigue a la vista (`MUSIC.menu`; desde «Listas y canciones» ya no salta de vuelta); el menú principal, al día sin
  rehacerse (el rótulo y Play/Pausa) salvo al conectar o desconectar Spotify; con el teclado de números abierto, nada. Una
  pantalla nueva que dependa de Spotify: su firma y su sitio en `spSync`, no otro `HOOKS.spChanged`. Los menús, el teclado de
  números y la «?» suben sus texturas al hacerse (`upTex`, `menu-core.ts`, con `ENV.renderer`); lo que se repinte después
  (una tecla, el rótulo), igual. Los ejercicios de suelo y sentado recolocan tu espacio al calibrar como los de pie, pero
  hacia donde apunta el cuerpo (`bodyYaw`: en plancha, la coronilla): la arena diminuta sale en (0, 0) con delante hacia −Z
  (`recenterPose`/`floorOrigin`, `src/combat/recenter.ts`). En la plancha con un brazo, el rayo sale de la muñeca levantada
  (nunca de la bola) y la bola va a esa mano en cuanto la levantas. En el simulador, `window.__rx.spotify()` deja fingir
  Spotify conectado (cambiando sus métodos) para probar el reproductor sin red.

- PR 31 → los siguientes: **los menús son los de RepArena enteros** (`src/ui/ra/`; ver AGENTS.md › Menús). Se portaron de
  `src/60_ui.js` (Btn, Slider, flatKeys y su caché, pokeWidgets, openMenu, el teclado de números, la «?», el atril, la
  muñeca y su botón MENÚ), `src/70_game.js` (lobbyMenu, optionsMenu, los rivales y las armas, la dificultad, la pausa y el
  resumen), `src/73_career.js` (Progreso, las metas de hoy, la columna HOY y la carátula «METAS DE HOY») y `src/79_perks.js`
  (las cartas). Los paneles de UIKitML de los menús se quitaron (siguen los avisos: marcador, centro, breve, suelo, carga,
  oleada y trofeo). Lo propio de RepArena XR se conserva: la nitidez (Opciones → Entorno), «Guardar diagnóstico» (en la
  pausa), el rayo de IWSDK con la pinza (además del dedo de RepArena), cerrar con la palma abajo o el puño, «Entrar en VR» en
  el ordenador y lo que aún no hay (Travesía, Sesiones) en gris. Una pantalla nueva: `HOOKS.openScreen(rows)` con las filas de
  `openMenu`. En el simulador, `window.__rxMenu` (UI, WM, POKE, fingers) deja leer el menú y pulsar con `onPress`.
- PR 30 → PR 31: **el usuario eligió la opción B**: con lo de serie de IWSDK las manos y los menús iban peor que en
  RepArena, así que se traen los de RepArena enteros. Las manos ya están (`src/input/hand-filter.ts`, comparado con
  `src/80_main.js` y el `HF` de `src/70_game.js`): el juego usa `J.p`/`J.q`/`tip`; lo que se pinta y lo que pulsa los menús,
  `J.s`/`J.sq`/`tipS`; una mano con `h.est` (calculada al perderla) no se pinta, no pulsa menús, no saca el botón de la muñeca ni
  coloca barras; `h.back`, el fotograma en que reaparece (no es sacudida ni puñetazo). El cuerpo (`body-tracking`) se pide al
  entrar (`askBodyTracking`, `src/input/hand-system.ts`: IWSDK no tiene opción). Falta el PR 31: los menús de RepArena
  (`src/60_ui.js`: `openMenu`, `Btn`, `flatKeys`, `keyCached`, `pokeWidgets` con `fingers` = las `tipS`, el menú de muñeca, el
  atril, `menuOccluder`, el teclado; y los menús de `src/70_game.js`), que sustituyen a los de UIKitML.
- PR 29 → los siguientes: **antes de arreglar algo de las manos, el rayo, las teclas o los tirones, pide al usuario el registro
  de diagnóstico** (`src/core/diag.ts`, `src/ui/diag-system.ts`): se guarda solo al salir de la VR o al abrir el menú de las
  gafas, y con «Guardar diagnóstico» de la pausa; en la página, «Copiar el último» o «Descargar todos». Lleva cada 0,1 s la
  cabeza, las dos manos (muñeca, punta del índice, pellizco), a qué tecla apunta el rayo y dónde, sobre qué tecla está el
  toque de IWSDK y a qué distancia, el puntero activo de IWSDK y lo que hace el dedo con el panel (`SolidKeysSystem.P`); y los
  sucesos: teclas que se iluminan y se pulsan (y quién: IWSDK con el rayo o el dedo de las teclas sólidas), pulsaciones
  repetidas que no cuentan, manos que se pierden, pellizcos, menús, tirones y avisos de la consola. Lo nuevo que convenga
  seguir, con `diagEvent`. `tests/unit/glyphs.test.ts` avisa de los caracteres que no están en las letras.
- **Lo que trae IWSDK para el toque y las manos** (consultado en su código y documentación al hacer el PR 29; en npm, la última
  sigue siendo la 1.1.0-rc.2): `RayInteractable` y `PokeInteractable` no tienen opciones; las distancias del toque son fijas
  (`TOUCH_DEFAULTS`: se ilumina a 20 cm, pulsa a 2 cm; con histéresis de 15/20 cm, las de la guía de Meta) y la pulsación es
  una esfera sin lado (`@pmndrs/pointer-events`: por eso pulsa también desde detrás); lo que impide que el dedo atraviese
  (`getTouchSurfaceVisualOffset`) solo actúa pulsando y en una mano. Meta (guías de toque y de la Interaction SDK) pide que
  solo cuente la punta que entra por delante, que el dedo que se ve se pare en la superficie («touch limiting»), que la
  pulsación se mantenga aunque la mano resbale un poco («position pinning») y teclas de al menos 22 mm. En `main` de IWSDK, sin
  publicar: `PokeInteractable` con `hand` (que pulse solo una mano) y arreglos del pellizco para agarrar. Por eso
  `src/ui/solid-keys.ts` completa lo de IWSDK como pide Meta, y se revisará cuando IWSDK publique una versión nueva.
- PR 28 → los siguientes: **las letras se ajustan solas** (`src/ui/fit.ts`, `FitTextSystem`): un texto que no cabe en su caja o
  en su botón encoge (la fila de botones, a la vez); un panel nuevo se añade a `PANELS` de `src/ui/fit-text.ts`. A las letras de
  `public/fonts` se les añadieron `− ▸ ◀ ◂ › ‹ ✔` como copias de `– ▶ ← ← » « ✓` (no los tenían: salía un punto). **Precompilar**
  (`src/style/warm.ts`): las copias que se guardan con `warmKeep` se compilan de una en una mientras estás en el menú (los
  enemigos, `EnemySystem.warmNext`, una cada 0,12 s); al empezar la ronda solo se compila lo que falte, con la carátula del duelo
  ya en negro (`warmSoon(30)`): nada pesado en el fotograma de EMPEZAR. **El negro del final** (`stepOutcome`, como el
  `OUT.veil`/`OUT.black` de RepArena): un velo pegado a los ojos mientras funde, con «¡VICTORIA!» o «DERROTA» encima (el aviso
  del centro), y ya en negro una esfera opaca que se pinta la primera, con el radio justo para dejar dentro el resumen y tus
  manos. Las cajas y rocas del prototipo se quitaron (RepArena no las tenía): lo sólido que rodean los enemigos son las
  compuertas y la bola.
- PR 22/23 → PR 19 y siguientes: los servicios están en `src/services/` (`spotify.ts`, `bpm.ts`, `xfer.ts`, `pulse.ts`: lógica sin IWSDK, con
  su comparación contra RepArena y mismas claves guardadas) y `src/core/dev.ts`, `src/core/beat.ts`. `src/services/hub.ts` los crea con
  el navegador de verdad (`spotify()`, `bpm()`, `xfer()`, `sync()`, `pulse()`, `exSongsStart`). **El pulso de la música**
  (`src/core/beat-hub.ts`: `BEAT`, `MOTES`) lo mueve `GameSystem` y lo leen Combate (los enemigos salen en el pulso), Arcos
  (`beatP`, cada arco llega en un pulso), Toques (`beat0`) y las luciérnagas (que bailan). **Pantalla genérica del menú**
  (`src/ui/screen.ts`, `HOOKS.openScreen(rows)`, como `openMenu` de RepArena): la usan la música, pasar datos, la sincronización y
  el teclado de números (`src/ui/screens/`); se abren desde los botones de acceso de Opciones (Sonido: «Música y ritmo»; Ajustes:
  «A otro aparato» y «Sincronización»). Las sesiones (PR 19) llevan canciones por bloque: `spotify().blockMusic`.
- PR 20 → PR 21 y siguientes: los entornos viven en `src/env/` (`EnvSystem`: el fondo realista, las luciérnagas y qué entorno toca;
  `scenery.ts`: carga, instancias, cielo, suelo y mar del bosque y la isla; `placement.ts`: dónde va cada modelo, de RepArena,
  con prueba). **El fondo realista es el `DomeTexture` de IWSDK** puesto en la raíz del nivel (`activeLevel`): al elegir uno se
  esconden el valle y las nubes dibujados y sale el bosque de día delante. El entorno de día cambia la niebla de la escena (y la
  devuelve al salir). Cuando entra la realidad mixta (PR 21), hay que esconder `Scenery` y las luciérnagas (RepArena: `!arMode`).
- PR 20 → PR 22: las luciérnagas ya tienen sus uniformes sin el baile; con la música (`uBeat`, `uDance`, `uSwing`) añade el
  compás (ver `src/56_motes.js`, `motesBeat`).
- PR 17a → PR 17b y siguientes: Barras sigue la receta de Arcos y Toques (`src/modes/bars/`: `detect.ts`, `targets.ts`, `place.ts`
  y `equip.ts` son la lógica de RepArena, comparada con su código; `bars-system.ts` pinta, suena y puntúa; los objetos, en
  `src/scene-assets/bars.scene-asset.ts`). Lo que añade: **antes de cada oleada hay que colgarse** (la cuenta atrás de 3 s la
  lleva `BarDetector`; al acabarla, `HOOKS.barWave(i)` hace que `GameSystem` empiece la oleada) y, si te sueltas, se vuelve a
  la barra sin perder la oleada. El aparato se coloca con las manos (`Placer`: «Colocar barra» en el menú, o al empezar si
  aún no está; el botón de la muñeca pasa a CANCELAR) y se guarda en `reparena3-equip` (el mismo guardado que RepArena). El
  aviso del centro de la vista (`VIEW.center`) lo lleva `BarsSystem.center()`. Lo de debajo del que cuelga (el charco con tentáculos, el remolino y el bosque nocturno, solo colgado) lo lleva `HangScene`
  (`hang-scene.ts`); al caerse, `fall` avisa
  (`door: true` es el charco: `HangScene.grab`). La arena es el mundo (no se mueve al colgarte, `arenaFromHead` no hace nada).
- PR 16 → PR 17 y siguientes: Toques sigue la receta de Arcos (`src/modes/touch/`: lógica pura en `targets.ts`/`wave.ts` con su
  `TouchEnv`, comparada con RepArena; `touch-system.ts` pinta, suena y puntúa; sus objetos, en `touch.scene-asset.ts`). Cada
  toque cuenta como una repetición por `HOOKS.arcRep(perfect)` (es el `registerRep` sin disparo; sirve a cualquier modo sin
  bola). La partida llama a `begin`, `calibrated(y)`, `startWave(i, intro)`, `waveLeft` y `clear` del sistema del modo.
  Para jugar un ejercicio en un modo: `PLAY_MODE_EX` (`src/core/playable.ts`). El pulso (BPM) del modo es el ajuste `bpm`:
  la música (PR 22) lo dará.
- PR 15 → PR 16 y siguientes: cada modo tiene su carpeta `src/modes/<modo>/` con la lógica pura (sin IWSDK; recibe un `…Env` con
  lo de fuera: ajustes, cabeza, azar, reloj) y su sistema (`arcs-system.ts`), que pinta, suena y avisa. Un modo nuevo: su
  sistema en `src/index.ts` (antes de `GameSystem`), su entrada en `PLAY_MODES`/`PLAY_MODE_EX` de `src/core/playable.ts` (con eso
  el menú, las misiones y la página lo ofrecen), quitar su línea de `SOON_MODE` (`src/ui/menu.ts`) y las ramas de
  `GameSystem` (`startWave`, `exercise`, `refreshBoard`, `endRound`). Los puntos de las repeticiones pasan por `GAME.ptsK`
  (fiebre y turbo ×2). Las partidas guardan los metros (`dist`) en el historial (`RunRecord`). Los objetos de escena del
  modo, en `src/scene-assets/`.
- PR 14 → PR 15 y siguientes: la página tiene sus apartados en `index.html` (los de RepArena que aún no están —Spotify
  y la música, las sesiones, la sincronización «Pasar a otro dispositivo», el pulsómetro y la tabla del desarrollador— se
  añaden con su PR: su `<section class="…" id="…" data-toc="…">` en `.main`, tomada de `src/page.html` de RepArena, y su
  parte en `src/page/`; la app del móvil ya los coloca en su grupo, ver `APP_SECS` en `src/page/app.ts`). Cada modo nuevo:
  su ficha ya está en la página (en `#secMode`), solo hay que encenderlo en el menú de VR (`SOON_MODE`) y quitar lo de gris.
  Los ajustes del formulario salen de `SCHEMA`: uno nuevo sale solo. La escena (IWSDK) está en `#stage`.
- PR 12b → PR 13: los avisos de la vista ya están (`ViewSystem`, `src/ui/view-panels.ts`): lo que pide hacer algo ya, con
  `message(texto, s, color, true)` o `HOOKS.say(…, true)` (el breve); las celebraciones, sin `true` (al marcador). Los
  logros grandes (`GameSystem.trophy`) salen derechos con `VIEW_FRAME`. La carátula «METAS DE HOY» de RepArena al entrar en
  las gafas (8 s, o cualquier botón) puede ir como la del duelo (`ViewSystem`: `duelStart`, `stepDuel`, el negro `veil` y
  `padMask`/`thumbsUp` para saltarla). El historial se guarda en `reparena3-history` (lo lee también RepArena); la
  carrera leerá de ahí.
- PR 12a → PR 12b: los menús tienen ya cinco vistas (`GAME.menu`: lobby, options, summary, pause, none) y el botón de la
  muñeca (`stepWrist` en `src/ui/menu.ts`). La ronda acaba con `endRound(win, manual)` (fundido a negro: `stepOutcome`).
- PR 11b → PR 11c: el inchworm también es de la batalla diminuta (RepArena: `isTiny`, con los bichos más lentos: `IW_SLOW`
  en `walkT` de `HatchFoe`) y tiene su onda que los manda a su trampilla (`HatchFoe.flung`: el modo `recoil` ya lo
  admite; falta `sendHome`). La arena diminuta (`HatchSystem.layout`, origen donde te colocas) y el marcador del suelo
  (`placeBoard`) ya están.
- PR 11a → PR 11b: `FloorDetector` ya hace las flexiones (`pushup`) y la plancha con un brazo (`plank1`, con su carga ×N
  para el brazo que se levanta: el suceso `rep` trae `side`); falta la batalla diminuta (RepArena: `isTiny`, `HATCH_KIND`,
  `HatchBeast`, las trampillas, los voladores a 0,42 y `Flight` con `push`). Para que se puedan elegir, añádelos a
  `PLAY_EX` (`src/ui/fields.ts`). La colocación antes de empezar (`calibStep` en `game.ts`) ya admite cualquiera de
  `FLOOR_EX` (en RepArena, flexiones: cabeza entre 0,15 y 1 m).
- PR 10c → PR 11: el marcador (`refreshBoard`) y los avisos ya están; los de suelo usan el mismo flujo de oleadas, puntos
  y premios. El marcador tumbado en el suelo de RepArena (flexiones, planchas, inchworm), sólido para los bichos, falta.
  Las letras de los paneles no tienen ♥, ★, ∞, ▲, ⚡ ni el signo menos (−): o se dibujan con formas de UIKit (las vidas,
  círculos) o se evitan (`minus()` cambia «−» por «-»); para tenerlos, hay que volver a generar las letras
  (`public/fonts/LEEME.md`).
- PR 10b → PR 10c: lo que el marcador tiene que enseñar de los premios: el relámpago (`rw.rush`: `on` y `left`, la mecha
  de RepArena), la carrera contra tu récord (`rw.ghostText()`) y las mejoras que tienes (`rw.perks.has`). Los avisos de los
  premios (cofre, dorado, récord) van ahora al hueco de mensajes; en RepArena, los grandes son trofeos (`trophy`).
- Para preparar pruebas en la VR simulada: `tests/vr/eval.mjs` ejecuta en la página lo que pongas en `RX_EVAL` (con
  `__rx`), con el servidor arrancado con `--allow-browser-automation` (ver Cómo probar).
- PR 8d → PR 10: cada enemigo de tierra lleva su marcha (`rt.gait`: `Gait`, con su `plan` de velocidades y su `pace`); su
  reloj (`Foe.timer`) corre a su ritmo en todo menos andando (como el `st` de RepArena). Los jefes (PR 10) van algo más
  pausados (`paceOf(…, true)`). La dificultad creciente de la oleada, en `GAME.ramp` (la lee `dv` en los enemigos). En
  desarrollo, la consola apunta la marcha de cada uno, sus amenazas y sus esquivas (`rxdbg marcha`, `amenaza`, `esquiva`).
- Los voladores tienen su `Foe` (y `Flyer`), pero no `PhysicsBody` mientras vuelan: no entran en la consulta de
  `EnemySystem`. Los blancos (`targets`) son de todos: cada uno, un `FoeTarget` con su vida al salir y la altura de sus
  cuentas de vida; el disparo y el puñetazo se reparten en `EnemySystem.hit`/`shove`.
- PR 8c → PR 10: el dragón solo sale de jefe (RepArena: `isBossWave`, el jefe de los voladores; si no lo has elegido, la
  nodriza, que era geométrica). Está en la tabla (`FOE_DEF.dragon`) y en `FLYER_KIND` (`boss`: el empujón, a un 30 %).
- PR 8c → PR 11: el vuelo de los voladores diminutos (flexiones) y bajos (superman, plancha lateral) no está portado: en
  RepArena, `isTiny()` y `lowFly()` dentro de `Flyer`.
- Sonidos en bucle que siguen a algo: `loopSound(nombre, volumen, tono)` (`src/audio/sound.ts`) devuelve uno que se
  coloca con `set(p)` y se para con `stop()` (las fuentes se reutilizan).

- PR 7 → PR 8: el menú (`src/ui/menu.ts`, ver AGENTS.md › Menús). Decisiones del usuario en el PR 7: los modos y Sesiones
  que aún no hay, en gris (`SOON_MODE`; cada PR los enciende en `wireLobby`/`refreshLobby`); los ejercicios de suelo,
  igual (`SOON_EX`, PR 11); las metas de hoy y la columna HOY, en el PR 13 (su sitio: el elemento `goals` del principal,
  escondido); sin la pantalla invisible detrás de los menús (se mide en las gafas); y la nitidez, solo la del juego nuevo
  (`QUALITY`, en Opciones → Entorno; la «Calidad de imagen» de RepArena no sale: `NOT_HERE`).
- PR 8b → PR 8c: los voladores no van a puestos (`foeSlot`): vuelan con su propio movimiento (RepArena: `Flyer`). Los
  modelos de los monstruitos voladores están en RepArena (`models/monstruitos/bee.glb`, `bat.glb`, `cthulhu.glb`,
  `yellowdragon.glb`), con la animación `Flying`. Los avisos de las piedras usan `HOOKS.say` y `HOOKS.sparks`.
- PR 8a → PR 8b: la tabla (`FOE_DEF`) y el sistema (`EnemySystem`) ya admiten cualquier enemigo con su modelo y sus
  animaciones por nombre; los que necesitan animaciones de otro archivo (diablillo, puglin) piden pasarlas a su esqueleto
  antes de añadir su fila. `foeReady(k)` dice cuáles hay; las fichas de Rivales (`c-*` en `options.uikitml`) se encienden
  solas al añadirlos. Los puestos (`foeSlot`) son los de RepArena; los voladores no los usan.
- Para el PR 12: tras la ronda sale el principal con una línea de cómo fue (`HOOKS.showMenu(texto)`): el resumen de
  RepArena (opción A) va antes. El menú de la muñeca, la caricatura (hasta entonces, el principal dice cómo se hace el
  ejercicio con `HOW`) y la pausa, también.
- Al pulsar EMPEZAR (o elegir Combate), si lo guardado es otro modo o un ejercicio que aquí aún no hay, se pasa a
  Combate con la sentadilla (`curEx`, `src/ui/fields.ts`).
- Los ejercicios de pie: `StandingDetector` (sucesos) y `readCfg` (lo que pide cada uno, leído al empezar cada oleada).
  Los del suelo (PR 11) van en otro detector con la misma forma: `vertical.ts` sirve para las flexiones y los fondos.
- Avisos en el suelo: `floorWarn(texto, color)` y `chargeFloor(texto, color)` (paneles `warn-panel` y `charge-panel` de
  la escena, que el juego tumba delante de ti al enseñarlos). Mirando hacia arriba (remo, abdominales) RepArena los ponía
  por encima de la cara: falta, para el PR 11 o el 17.
- La puntería con pesas: `aimNow` hace lo de RepArena (`aimSources`): sin las manos libres (curl, swing…), la mirada; con
  la barra flexible, automática.
- La partida simulada (`tests/e2e/run.mjs`) juega la sentadilla; para el aviso en el suelo sube un momento la
  profundidad pedida (`__rx.game.stCfg`). El estado (`__rx.snapshot()`) trae el ejercicio, el aviso y la carga del suelo.

- PR 5 → PR 6: cada efecto, con su nombre de RepArena: `SND.bolt(pos, L)`, `SND.door(pos)`… (`src/audio/sound.ts`).
  (Al día en AGENTS.md: «Un efecto de sonido».) Uno nuevo: `playSound('nombre', pos, volumen, tono)`, con su fila en `SOUNDS` (`src/audio/catalog.ts`), su archivo de
  serie en `sounds/de-serie/` y su línea en `sounds/LEEME.md` (la prueba lo exige). Los de Combate se preparan al arrancar
  (`PRE_FLAT`/`PRE_POS`); un modo nuevo, que prepare los suyos. Los bucles que siguen a algo que se mueve (zumbidos de los
  voladores, espada láser, remolino, arcos) ya están grabados (`sounds/de-serie/*.ogg`); su función, `loopSound` (PR 8c). En desarrollo, la consola apunta cada sonido (`rxdbg sonido`).
- Estilo Cómic: todo lo que aparece en la escena se prepara solo (`ComicSystem`): los materiales estándar
  (`MeshStandardMaterial`) se pintan en cómic y reciben su contorno de tinta. Para que algo nuevo se vea en cómic, dale un
  material estándar con colores claros y lisos (sin texturas de relieve). `userData.noInk` en una malla: sin contorno;
  `userData.comicSoft` en un material: degradado suave (orbes, diamantes). Los paneles de UIKit no se tocan.
- Objetos de escena nuevos: con la habilidad `iwsdk-build-model` (en `src/scene-assets/`, deterministas, registrados en
  `src/assets.ts`) y colocados en `public/scenes/main.iwsdk.scene.json` con `iwsdk-compose-scene`. Un id de recurso nuevo
  no lo ve el editor de IWSDK hasta `npx @iwsdk/cli dev restart --headless`. En el JSON de la escena, los colores de la
  neblina van como texto (`"#f6dfe4"`). `tests/unit/scene-assets.test.ts` comprueba que salen iguales cada vez.
- Las manos, en `hands.left/right` y `head` (`src/input/hand-model.ts`), que llena `HandSystem` con lo que da IWSDK. Lo que
  se lanza: `throwCharge`/`throwStep` (`src/input/throw.ts`); los enemigos como `Target` (`EnemySystem.targets`); la
  diana, `LockLines` (`src/combat/lockline.ts`).
- Los ajustes se leen con `num('clave')`, `str('clave')` u `on('clave')` (`src/core/values.ts`), con `dv('clave',
  oleadas)` si les afecta la dificultad creciente, y se cambian solo con `setSetting` (guarda donde RepArena: lo verá
  también RepArena). Para enterarse de un cambio, `onSettingsChange` (`src/core/settings.ts`).
- El juego es siempre Combate con sentadillas, pero con los ajustes del modo y ejercicio que tenga elegidos el usuario
  (los últimos de RepArena). Se arregla al portar los ejercicios (PR 6) y el menú (PR 7). No elijas el ejercicio por
  código con `setSetting` antes: cambiaría también el de RepArena.
- La nitidez se guarda aparte (`reparenaxr-quality`), como decidió el usuario en el PR 7: solo la del juego nuevo.

- PR 26: una tecla nueva de un panel se escucha con `onPress` (`src/ui/press.ts`), nunca con `addEventListener('click')`: le
  llegan dos pulsaciones (la de IWSDK y la del dedo) y solo debe contar una. De pie también se calibra (quieto 2 s tras la
  carátula, como en RepArena); entonces el mundo se coloca delante de ti (`recenter`).
- PR 24: un ejercicio nuevo necesita su prueba con movimientos de persona en `tests/unit/exercises.test.ts` (cinco bien hechas
  cuentan cinco, quieto no cuenta nada, lo mal hecho avisa): la última prueba falla si alguno de los que se pueden jugar no la
  tiene. Lo que pueda congelar la imagen, que marque `HITCH.f` (`src/core/hitch.ts`) para que el registro de tirones lo diga.
- PR 24a: los ajustes que solo tiene RepArena XR llevan `xr: true` en el esquema y se guardan aparte, en
  `reparenaxr-settings` (`XR_STORE_KEY`): no tocan `reparena3-settings`, que sigue igual que el de RepArena (lo comprueban las
  comparaciones, que los dejan fuera). Por ahora, «Manos que se ven» (`handLook`) y «Tamaño del menú» (`menuSize`).
- PR 24a: al empezar la ronda y al recalibrar, el mundo se coloca delante de ti (`GameSystem.recenter`: gira y mueve
  `world.player` para que tu cabeza quede en el centro mirando hacia las compuertas, en 0,8 s); en Barras, el mundo vuelve a su
  sitio (los aparatos están donde los pusiste: `HOOKS.rigHome`).
- PR 24a: lo que se pinta por primera vez en plena partida da un tirón en las gafas (se compila su sombreador). Lo que pueda
  salir, que esté en la escena (aunque escondido) o en `warmKeep` (`src/style/warm.ts`) antes de la ronda; para copiar
  materiales en plena partida, `fadeCopy` o `comicPatch` (Three no copia el sombreador propio al clonar).
- PR 24a: un rayo se lanza con `GameSystem.launch` (viaja con `Lightning`, `src/combat/bolt.ts`); lo que pasa al llegar, en
  `arrive`. No apliques daño al dispararlo: llega unas décimas después, como en RepArena.
- PR 24a: la mano que se ve se aparta lo de `HOLD` (`src/input/hold.ts`) para apoyarse en los paneles; lo que pinte manos nuevas
  (armas del PR 9…), que lo sume.

- **El asistente de calibración de los mandos** (propuesto por el usuario; en plancha, de pie y en el parapente): el motor,
  `MoveCal` (`src/core/move-cal.ts`, lógica pura), lleva los pasos (`CalMove`: `begin`, `feed`, `ready`, `fit`), sus teclas
  (`CalKey`; las filas, `calRows`) y el vuelo de prueba; cada vuelo pone sus movimientos y lo que cambian en un borrador que
  solo se guarda con «Todo bien» (`reparenaxr-movecal`: `plank`, `stand`, `para` y `seen`): `plank-cal.ts` (la explosiva,
  `BodyMoves.tunePop` → `UpBurst`; el impulso, `HandLine.kickV/kickD`; el freno, `Glider.pikeOn/pikeOff/pikeHold` y, sobre
  el mapa, `MapIn.brakeOn/brakeHold`; y los ajustes «Vuelo: recorrido de lado / para bajar», que se ponen al empezar el vuelo
  de prueba), `stand-cal.ts` (`tuneStand` sobre `StandPilot.k`, una copia de `STAND`; lo lee sin volar `StandPilot.sense`) y
  `bars/para-cal.ts` (`BurstJudge.tune`, `ParaPilot.sideFull/brakeFrom`, `DropWatch.dropT`). En la Travesía lo lleva el
  corredor (`Runner.calStep`: `coaching` hace esperar a la partida, `calHold` deja quieto el mapa, `calTesting` lo deja volar
  aunque no haya empezado la ronda); en el parapente, `ParaFlight.calStep` (midiendo, planea solo y los remos no cuentan).
  Las teclas: un menú `coach` con su ancla (`HOOKS.openScreen(…, { at })`: `lowAnchor` en plancha, `nearAnchor` de pie y
  `hangAnchor` colgado, de cara hacia abajo con `Anchor.tilt` negativo y más pequeño, `Anchor.k`). Desde la pausa y la tira,
  «Calibrar los mandos» (`HOOKS.flyCoach`, `HOOKS.paraCal`). Pruebas: `tests/unit/move-cal.test.ts`. Con él: frenar pide
  aguantar (`FLY.pikeHold` 0,8 s y `MAP.brakeHold`; tras un impulso, `Glider.kicked` no deja frenar `pikeAfterKick`), la
  explosiva con media flexión es una subida brusca de verdad (`FLY.jolt`, suave en `joltT`), volando se aprende de tus
  flexiones (`UpBurst`, `FLY_POP`; sobre el mapa, la misma: `MapIn.pop`), el remo explosivo, algo más fácil (`PARA.fastT`
  0,27, `fastRel` 0,52), y el diagnóstico apunta cada flexión, cada remo y lo que pedía. **Pendiente con el usuario**: probarlo
  en las gafas (si las teclas quedan a mano en los tres vuelos —sobre todo la del parapente, entre las paralelas—).
- **Arcos con abdominales** (RepArena XR; `arcs: ['squat', 'abs']` en `MODE_EX`, `PLAY_MODE_EX` y `XR_ONLY_EX`): la lógica,
  `src/modes/arcs/abs.ts` (`AbsCore`: la viga, la ola, el inclinado, el túnel, el orbe y las dianas del giro; `AbsBody`: tumbado
  —`ArcsSystem.calibrated`, que llama la calibración boca arriba de la partida— y sentado, que se afina solo y se guarda en
  `reparenaxr-absrise`; `buildAbsWave`, que empieza siempre por la ola), con `tests/unit/arcs-abs.test.ts`. `ArcsSystem` lleva su
  cola aparte (`absQueue`, `spawnAbs`, `stepAbs`, `absOutcome`: la diana sin tocar es `miss`, que rompe la racha con `arxHit`
  sin `playerHit`) y la pinta con las piezas de Arcos (`createArc`: la viga; con `jump`, la ola; inclinado con su campo de
  fuerza; el túnel, tres pares; los toques, `createOrb`). Con él no salen los orbes de los arcos ni los robots. El arco de
  RepArena (`ArcCore`) no se toca. En el ordenador, `absD` en `GameSystem` (tumbado, C, Espacio, A/D); la partida simulada
  juega una ronda corta. **Pendiente con el usuario**: probarlo en las gafas (si se ven llegar tumbado mirando hacia los
  pies, las alturas de la viga, la ola y el túnel, y si el orbe y las dianas quedan a mano).
- **Abdominales más dinámicos** (las siete propuestas, «haz todas»): la lógica, `src/modes/arcs/abs-plus.ts`. Contiene:
  - `SitUps`: cuenta los abdominales y los rápidos.
  - `absTier`/`absTempo`: el tramo de la racha, con su hueco y su velocidad.
  - `AbsSnake`, `AbsMeteor` y `AbsShield`: estos dos últimos esperan con `wait` para llegar cuando llegaría lo que sale con
    ellos.
  - `AbsBugs`: los bichos.
  - `AbsRow`: el remo.
  - `AbsBoss`: el jefe del final de cada oleada.

  Sus pruebas, en `tests/unit/arcs-abs-plus.test.ts`. Lo que se ve está en `abs-plus-look.ts`:
  - las perlas;
  - los meteoritos, con `Missile` y su sombra;
  - el plasma y el escudo, con `fieldMaterial`;
  - los bichos del catálogo como blancos `AbsBugTarget`;
  - el jefe (cíclope, yeti o demonio verde) con su `Missile`;
  - el río, un `Sea` en franja (su constructor admite ahora el tamaño), y la balsa, el `Dock` de la isla.

  `buildAbsWave(…, extra)` mete los retos nuevos con su probabilidad; sin ellos, ni tira el dado, así que la cola es la de
  siempre. En `ArcsSystem`:
  - `spawnX` y `stepX`; si falta con qué pintarlo, sale una viga.
  - `stepAbsPlus`: el remo, la racha y la carga del rayo.
  - `stepBoss`. `waveLeft` espera al jefe (`bossDone`).
  - `flowK` (el remo por la racha) acelera la cola, la pista y los metros.

  El rayo, en `GameSystem`: con bichos, `env.targets` son los suyos (`bugsOn`, `bugTargets`) y `fireBug` pinta el rayo y llama
  a `bugFire`; en el ordenador, sin manos, el abdominal rápido dispara solo. Los siete ajustes, `abs*` (`xr: true`). **Pendiente
  con el usuario**: probarlo en las gafas (si el jefe y los bichos se ven bien tumbado, si el escudo se pone fácil y si el remo
  se nota).
- **El asistente, hecho solo al guardarlo**: `calDone` (`move-cal.ts`) mira que haya `seen` y lo medido de ese vuelo.
  `ParaFlight` y `Runner.calStep` lo usan en vez de `seen`, y ya no se marca como visto al empezar (`seenCal` se quitó).
  Lo que el usuario tenía «visto» sin acabar vuelve a salir.
- **Los rápidos del río** (propuesta A del usuario para los abdominales): en `src/modes/arcs/river-look.ts`.
  - `RiverScene` monta el agua (un `Sea` en franja, que ahora acepta `tint`) y las orillas: un trozo de bosque repetido, con
    instancias; corre el grupo entero. También monta la balsa.
  - Los retos con piezas de los kits (`putMeshes` de un `Put` de `pieces.ts`): `branch`, `log` (rueda), `rocks`, `fall`,
    `fruit` y `bigFall` (el jefe se planta en su roca: `stepBoss(…, standY)`).
  - `ArcsSystem.stepRiver` lo enseña jugando a los abdominales (`RIVERVIEW.on`): EnvSystem aparta el entorno, el suelo de la
    arena y el valle, y el sistema, las compuertas y la plataforma de los pies.
  - En el río no hay pista. `spawnAbs` usa las piezas del río si están cargadas (si no, las de Arcos).
  - `freeAbs` no tira lo compartido: solo las cortinas de agua.
- **Los arreglos del río tras probarlo el usuario** (a–f de su mensaje):
  - Lo que subes, medido: `SitCal` (`abs-plus.ts`, con pruebas) pide incorporarse del todo y aguantar dos veces; en las gafas,
    una vez por sesión, tras calibrar tumbado (`ArcsSystem.calibrated`). `ArcsSystem.holding()` hace esperar la cuenta atrás
    (`GameSystem`, como el asistente del vuelo). `AbsBody.reset` admite desde 20 cm. `ABS.waveF` baja a 0,36.
  - El explosivo: `ABSX.upF` 0,65 y `fastT` 0,6 (el tramo del medio). Con bichos, dispara solo (`zapFrom` y
    `AbsPlusLook.zap`, con los `Bolts` de Combate); `throwCharge` ya no se usa aquí. Al jefe mareado, también su rayo
    (`bossAt`).
  - Los marcos: `WinFrame` y `winMaterials` se exportan de `fly-look.ts` (con `k`, lo grueso). `ArcsSystem.frameFor` pone
    uno a cada reto de esquivar, de un montón que se reutiliza.
  - Las orillas: `bankX` (`river-bank.ts`, pura y con prueba) se repite cada trozo de 40 m. El ribazo (`bankStrip`) y el
    bosque corren con el grupo y siguen la orilla; el agua hace la misma cuenta en su sombreador.
  - La balsa: troncos (`layPole`) fijos bajo la cabeza (`RAFT`), sin seguir los ojos. La palada (`SURGE`): al empezar cada
    una, el río corre más, la balsa cabecea, salpica (`HOOKS.sparks`) y crece la espuma.
  - El agua: `RiverWater` (`river-water.ts`) sustituye al `Sea` en franja (a `Sea` se le quitó `tint`). Un mapa de Perlin
    que se repite, con mipmaps (`waterTexture`), y tres capas que corren con la corriente; el desplazamiento se calcula en el
    procesador, sin perder precisión. Las cascadas, `fallMaterial` (el mismo mapa). **Pendiente con el usuario**: verlo en
    las gafas.
- **Tras el vídeo del usuario (abdominales, Flow, menú, dragón del mapa)**:
  - Abdominales: las sierras de la ola, tumbadas (`spawnAbs` les quita el giro de `createArc` y las escala ×1,6).
    `ABS.speedK` pasa a 1 y el hueco entre retos, a ×1,05 (mínimo 1,9 s).
  - Bastones: `BatRun.sweep` también prueba el capirote (`BAT.capC`, `BAT.capR`). Con el bastón del otro color, el suceso
    `other`. La dorada, `rPower` = `r`. Los puntos por fuerza, hasta ×3 (`BAT.fast` 2). `FlowSystem.forceTag` pinta la palabra
    de la fuerza (`FORCE`). Los avisos de lo que no rompe salen cada vez (con 1,2 s entre uno y otro) y van al diagnóstico.
  - Se comprobó que el capirote apunta bien: el giro es alrededor de −Z.
  - Taichí sin oleadas: `TaiRun.more` alarga la coreografía y olvida lo pasado, y `FlowSystem.waveLeft` sigue mientras
    haya ronda. El bosque, `BarsSystem.calmForest` → `HangScene.calm` (fuera de Barras, centrado donde estás). El choque,
    `RibbonLook`: resplandor `glowSp` y gotas en corona.
  - El botón ≡ del mando izquierdo: `h.btnOpt` (`InputComponent.Menu`, botón 7 del perfil de los Touch Plus) →
    `ENV.onOptions`. Si el navegador no lo diera, no pasa nada: siguen X/Y.
  - Dragón sobre el mapa: si te dan, `F.speed` ×0,8 y una marcha menos, como mucho cada 1,5 s (`hurtCool`).
- **El mapa, más ligero y todo suelto al acabar** (con el diagnóstico del usuario: tras volar de pie sobre Nueva York, el
  parapente y los menús iban a saltos hasta salir de la VR):
  - El presupuesto, lo que se guarda y los topes, más justos: `MEM` 380/400/680/1000 MB, antes 540/560/950/1300. La librería
    cuenta lo de la gráfica y el navegador guarda además su copia.
  - `MapSystem.end` cierra además el `DRACOLoader`, con `dispose`, que termina sus trabajadores: cada uno se quedaba con la
    memoria del edificio más grande que había abierto. También suelta el `ReorientationPlugin`.
  - `MapSystem.end` apunta en el registro las geometrías y texturas de la gráfica antes y después, y la memoria de JavaScript
    (`jsHeap`, `src/core/mem-info.ts`).
  - La cabecera del diagnóstico lleva siempre una línea «Memoria».
  - No se ha podido demostrar aquí cuál de las dos cosas era. Si vuelve a pasar, esa línea dirá si algo se queda ocupado.
- **Vuelo de pie, tras el vídeo y el diagnóstico del usuario**: `StandPilot` sigue tu sitio y tu frente (`home`: sin zancada
  y quieto, el centro en `centerTau`; el frente hacia la mirada, `yawTau`, con `step(…, yaw)`; desplazado y quieto más de
  `driftAfter`, el centro en `driftTau`); la brújula del suelo, `MapSystem.stepCompass` (un lienzo pintado una vez, en el mundo
  y no en el grupo de la sala, que va contigo); y `GameSystem.exercise` no enseña los avisos del detector de pie volando de
  pie. La chuleta con «Aceptar»: `GameSystem.cardStep` (la cuenta atrás espera; en Barras, `GAME.cardWait` y `BarsSystem` no
  deja colgarse). El asistente de pie: textos con la postura de partida y la de destino, y `OutBack` cuenta al volver a la
  partida (tomada quieto; el salto, `fixed`, sobre tu altura de pie); el vuelo de prueba, con su lista (`Runner.testOpen`,
  `testMark`). El mapa: `applyDetail` a saltos (`DETAIL_STEP`) y `FAR_MAX`; el diagnóstico apunta el asistente (empieza,
  guardado). **Pendiente con el usuario**: el «todo va a saltos» tras el asistente no se ve en el diagnóstico (el mapa ya iba
  a 12-16 imágenes por segundo antes; en Nueva York, 4-8, con 600 mil triángulos y unos 250 trozos procesándose): con lo de
  ahora (sin parpadeo y con tope de distancia), pedirle otro diagnóstico si sigue.
- **Lo que entiende el mando, en el suelo**: `src/core/ctrl-echo.ts` (`echo`, `EchoTrack`: solo los cambios, con margen) y
  `src/ui/echo-system.ts` (`EchoSystem`: un lienzo que se repinta solo al cambiar el texto; de pie, en plancha o colgado).
  Lo dicen `MapSystem` (de pie y en plancha sobre el mapa; `MapFlight.braking`), el corredor sobre el recorrido (suceso
  `echo`, que pasa `TrekSystem`) y `ParaFlight`. **Abdominales**: el oblicuo es la reja de Arcos (`createWalls` y su base,
  `ABS.gapX/gapW/sillF`) con el orbe lateral detrás (`grab`, en `buildAbsWave` siempre tras `tilt`); el túnel, la ola y las
  hélices de Arcos en horizontal a `tunnelHi` 0,68 (sin sus modelos, los arcos); `freeAbs` no tira las hojas compartidas.
  **Flow, bastones**: `arcPoint` más abiertas (hasta 1,2 × tu medida) y bajas, y alguna baja suelta; la bola, con claroscuro
  (`lit`, del `SUN`).
- **Taichí, la vibración**: `taiBuzz` (`tai.ts`, `HAPTIC`): dentro del margen, seguida y fuerte (0,9); en los `HAPTIC.fade`
  (5 cm) de fuera, latidos; más lejos, nada.

- Fase 0 cerrada (PR 1-5 + el cierre de la comprobación del sonido en la VR simulada): `window.__rx.snapshot().steam`
  cuenta el vapor de las compuertas (lanzado y visto a la vez) y la partida simulada lo exige.

## Fallos conocidos

- PR G: **sin confirmar en las gafas**. Lo que más conviene mirar: si las perfectas salen con naturalidad en los curls (ni imposibles ni
  regaladas), si los enemigos salen a tu paso y no te quedas mirando, si las pompas esperan donde llega la cabeza y si el botón de subir de
  rango se entiende. El relámpago con la frase de la canción solo se ha probado con un pulso marcado, sin Spotify de verdad. Los tirones que
  se quedan tras el vuelo de pie sobre el mapa siguen a la espera del diagnóstico del usuario: aquí no se puede volar sin su clave.
- PR 36: **sin confirmar en las gafas**. Rehacer el menú principal ya no crea ningún dibujo (medido en el ordenador: 0
  lienzos y 0 píxeles por pulsación; antes, 65 y 11 millones). El marcador se repinta (y se sube) una vez por segundo por el
  reloj; si en las gafas se nota, se puede pintar el reloj aparte. Los paneles de UIKit de la escena siguen cargándose
  (escondidos).
- PR 34: **sin confirmar en las gafas**. Al pulsar una tecla del menú principal, el menú se rehace entero (RepArena hace
  igual): ahora sin crear 65 lienzos (11 millones de píxeles) cada vez y repintando el fondo en el mismo lienzo; aún se
  repinta y se sube el fondo (unos 4 millones de píxeles) y las teclas que se pintan solas (las metas de hoy, los
  deslizadores). Si la imagen aún se congela al pulsar, el siguiente paso es no rehacer el menú entero en cada pulsación
  (cambiar solo lo que cambia). Con la página a la vista, el juego pinta dos veces por segundo (para terminar de cargar y
  precompilar); si las gafas aún se congelan fuera del juego, se puede parar del todo.
- PR 33: **sin confirmar en las gafas** (la VR simulada no tiene la tarjeta gráfica de las Quest). En el vídeo del usuario, el
  menú de Ajustes perdía trozos (se veía la foto del fondo a través) al mover un deslizador, y el diagnóstico daba fotogramas de
  33-42 ms con el rayo o el dedo en un deslizador (11 ms es lo normal; sin tocar el menú, 16-20 ms, que también es mucho y queda
  por mirar). Si vuelve a pasar, el diagnóstico dice ya si coincide con dibujos subidos («peor ms +N»).
- PR 32: **los saltos del menú al mover la cabeza, sin confirmar en las gafas**. Se ha quitado lo que se vio en el vídeo (el menú
  de música rehecho cada 5 s, con un fotograma pálido) y los menús suben ya sus texturas al hacerse; si al mover la cabeza
  sigue saltando con el menú quieto, hace falta el registro de diagnóstico (pausa → «Guardar diagnóstico») para ver si son
  tirones de la imagen o de la posición de la cabeza. En la batalla diminuta (suelo), al calibrar el mundo se desliza 0,8 s
  hasta quedar delante de ti; en realidad mixta también (como ya pasaba de pie). La VR simulada solo prueba posiciones: que
  el rayo y las trampillas se sientan bien tumbado, en las gafas.

- PR 27: el entorno cambia en cada ronda solo con «Alternar» (Opciones → Entorno → Entorno; el ajuste se comparte con
  RepArena): con «Fortaleza», siempre el mismo. El marcador, como en RepArena: a un lado a 5 m y 4,2 m de ancho («Compuertas»:
  encima de la del centro); en la batalla diminuta, tumbado en el suelo.
- PR 25: pulsar los menús con el dedo es la pulsación de RepArena sobre el punto de toque de IWSDK (pulsa al tocar, sólida,
  pegada y hay que retirar el dedo); **sin el imán** de RepArena (la tecla que se ilumina no atrae al dedo). Con mandos, el punto
  de toque es la punta del mando (lo de IWSDK), no la del dedo del guante. Probado en el emulador; falta en las gafas.
- PR 24: **el rendimiento no se ha medido en las gafas** (el emulador va sin tarjeta gráfica). Con el medidor encendido se ve
  si se pierden fotogramas; si se pierden, lo primero que pesa es el bosque (unos 340 000 triángulos con sus contornos de
  tinta). Tras jugar, la página dice cuántos tirones hubo y de qué.
- PR 24: la versión clásica (`clasica.html`) pide Spotify con su propia dirección: para usar Spotify allí, añade
  `…/reparena/clasica.html` en «Redirect URIs» de tu panel de Spotify.
- PR 24a: los rayos son los de RepArena (`src/combat/bolt.ts`) y el golpe llega al alcanzar al enemigo, pero **sin su luz**: en
  RepArena el rayo encendía una luz que iluminaba lo de alrededor y movía las sombras; en Cómic la escena no se ilumina con luces
  puntuales (tampoco lo hacía RepArena en Cómic). Sin el estallido que alcanza a los de alrededor con carga ×3 o más (RepArena,
  `fireOrb`), que llegará con el repaso del Combate.
- PR 24a: **el tirón al hacer la sentadilla, sin confirmar en las gafas**. La causa más probable (y la que vio RepArena) es que lo
  nuevo se compila al pintarse por primera vez: ahora, al empezar cada ronda, con la carátula del duelo en negro, se compila todo
  lo de la escena y una copia de cada enemigo de tierra y de su versión al desvanecerse (`src/style/warm.ts`); el desvanecerse
  ya no compila nada nuevo (`fadeCopy`). Sin precompilar: los bichos de las trampillas y la sombra de los que tienen esqueleto
  (RepArena pintaba una sombra diminuta fuera de la vista). Si el tirón sigue, el siguiente paso es portar el registro de
  tirones de RepArena (`HITCH`, `reparena3-hitch`) para ver qué pasa en ese fotograma.
- PR 24a: las teclas sólidas son solo de la mano que se ve (la pulsación es la de IWSDK, con el dedo de verdad: pulsa al
  llegar a 2 cm de la tecla). Sin el imán ni las teclas pegadas de RepArena. Con mandos como manos, la mano que agarra el
  mando se apoya igual; los guantes son solo para las manos desnudas (con mando, la mano lisa).
- PR 24a: el menú, al 75 % de su tamaño en las gafas («Tamaño del menú», Opciones → Ajustes); en el ordenador, a su tamaño.
- PR 22/23: **sin probar contra Spotify de verdad** (hace falta tu Client ID y Premium): el servicio se ha comparado con el código de
  RepArena con un Spotify falso. Hay que añadir en tu panel de desarrollador de Spotify la dirección nueva de la página (la que
  sale en la página, «Redirect URIs»). La música suena en la página (Web Playback SDK) o en otro dispositivo tuyo.
- PR 22: sin el reproductor pequeño del menú principal ni el rótulo que se desplaza (solo la pantalla «Música y ritmo» de Opciones →
  Sonido); sin los minimandos de la pausa. El ritmo («Al compás», «Encajar el pulso», «Ritmo de cada canción») está ahí. Los
  enemigos que esperan **no bailan al compás** todavía, ni la luz de las compuertas late con el pulso (Combate solo saca los
  enemigos en el pulso); el relámpago y las mejoras que siguen la música (`musicLead`) tampoco.
- PR 23: la tabla del desarrollador **solo en la página** (cinco toques en el título: sale y se esconde); en las gafas se ve su efecto
  (el ojo decide lo que ves en el menú) pero no se edita. Sin la carátula del pulso dibujada en el marcador (el número sale en
  su color). Pulsómetro y sincronización: probados con Bluetooth y Firebase falsos.
- PR 20: **el bosque y la isla no tienen compuertas de piedra** (RepArena las cambiaba por cuevas con pilares, dovelas y
  puertas de tablones): siguen las metálicas de siempre. **Los troncos, rocas y arbustos no frenan a los enemigos** (RepArena
  les marcaba círculos sólidos: `Scenery.solids` ya los calcula, pero no están conectados a la física). **Sin el viento** que
  mecía árboles, hierba y flores, y sin la luz de cada sitio (sol cálido, rebote de la arena): solo la niebla clara y el cielo; la
  luz de IWSDK no se toca. Sin el sonido de ambiente del bosque ni de la isla (sí los pájaros y las gaviotas).
- PR 20: **las luciérnagas no bailan** (llegan con la música, PR 22) ni se quedan atrás al avanzar (Arcos por el paisaje y la
  Travesía). El estilo **Realista** es el que ya traía `ComicSystem` (Entorno → «Estilo visual»).
- PR 17b: **el bosque nocturno** es más sencillo que el de RepArena: el cielo con luna y estrellas, el suelo de musgo, unos 70 árboles
  hechos de troncos y copas, matorrales y la niebla oscura; **sin la rama gruesa y el árbol enorme del que cuelga la barra**, sin
  las luciérnagas ni la niebla baja, sin las setas que brillan ni los búhos y crujidos. De noche se esconde la arena de siempre
  (compuertas, cajas, rocas, suelo, valle y nubes). Las luces del juego no cambian de color (la luz de luna llega con el PR 20, los
  entornos de IWSDK).
- PR 17b: **el charco** es un disco oscuro con borde verde y los cinco tentáculos de `tentaculo.glb` (reposo, pinchazo, latigazo
  y barrido al caerte); sin las ondas del agua, las burbujas ni los ojos amarillos. **El remolino** es el embudo con sus estrías en
  espiral, que se cierra según aguantas y te traga si te sueltas; sin las hojas que giran, la luz rosa ni el túnel que ves al
  tragarte (sí el sonido, la vibración y el aviso).
- PR 17a: los aparatos se recuerdan por su **pose** (`reparena3-equip`), **sin anclas de WebXR ni el suelo del guardián** (las
  anclas y la realidad mixta, con el PR 21): si el origen de la sesión cambia, hay que volver a colocarlos. Sin los ajustes
  finos con menú (mover y girar el aparato): se vuelve a colocar con las manos. Sin sesión de prueba en el ordenador.
- PR 17a: **los bichos** (avispas, zánganos, la reina, el portador) **salen con la abeja del catálogo** (los de RepArena eran
  hechos a mano: regla del usuario de no crear enemigos de cero); sin el aguijón que se dobla ni sus amagos pintados. Las
  pompas son una esfera de cristal sencilla (sin la película irisada). Sin el rastro de luz entre la cabeza y el objetivo.
- PR 16: **Toques sin espadas**: hasta el PR 9 no hay espada (los bloques que se cortan salen como diamantes, como en RepArena
  sin mandos). Abdominales (boca arriba) y Combinado se encendieron después, a petición del usuario: la calibración boca arriba
  (`calibStep`: la cabeza entre 3 y 60 cm del suelo, como en RepArena) y el combinado calibra según su postura (`comboBase`);
  sus pruebas con movimientos, en `touch.test.ts`. Hay que revisarlos en las gafas (los avisos encima de la cara, el marcador).
  Los aros no llevan los filamentos eléctricos ni el zumbido que traía RepArena (el aro de neón, sus flechas y su estallido
  de chispas, sí); el icono de la mano sobre el diamante es un dibujo sencillo con la inicial (D o I).
- PR 16: la realidad mixta (los objetivos a 4 m en vez de 6,5) llega con el PR 21 (`ar: false` en el sistema).
- PR 15: **Arcos más sencillo de adorno que en RepArena**: sin la rejilla de la arena, los postes laterales, la tormenta roja del
  cielo ni el zumbido continuo de los láseres (lo tienen desde el PR 209); la pared sin franjas y sin la apertura de las compuertas. Los números (velocidades,
  huecos, láser, fiebre, orbes, fantasma, medalla) son los de RepArena, comparados con su código (`tests/compare/arcs-*`). Los
  arcos se miden en las gafas: ver si hace falta más adorno o si el rendimiento aguanta.
- PR 15: Arcos solo se juega con sentadilla de momento (`PLAY_MODE_EX.arcs`); con cada ejercicio de pie nuevo se amplía.
- PR 13a: **el color de las manos** (Progreso → Nivel → Manos) se guarda y se desbloquea como en RepArena, pero aquí no se ve:
  las manos son las de IWSDK (criterio del usuario). Propuestas para decidir con él: tintar la punta de los dedos de las
  manos de IWSDK, o el halo de la carga en la muñeca. El color del rayo normal sí se ve.
- PR 13a: **las misiones de variedad solo piden lo que se puede jugar aquí** (`playMode`/`playEx` del hub: hoy, Combate y los
  ejercicios de `PLAY_EX`); con cada modo nuevo (PR 15 a 18) se amplía. En RepArena pueden salir Arcos o Toques: si la lista de
  hoy ya la hizo RepArena, se respeta (es la misma guardada).
- PR 13a: probado en la VR simulada: la franja de metas y la columna HOY a los lados del menú principal, Progreso → Nivel,
  Misiones y Semana pulsados con el rayo, y una ronda ganada con las tres misiones (salen «¡TRES DE TRES!» y «¡COFRE DEL
  DÍA!» y el resumen trae el cofre con el color desbloqueado). En las gafas, por mirar: que las letras de la franja y de la
  columna se lean (son pequeñas) y que la columna no estorbe al caricatura (que sale al otro lado).
- PR 14: probado en un navegador de ordenador (1280 × 900: la página, el índice, el formulario —cambiar un número lo guarda en
  los ajustes de RepArena—, «Probar en el ordenador») y estrecho (390 × 800: la app del móvil con su inicio). En las gafas y
  en un móvil de verdad, por mirar: que «Entrar en VR» funcione desde la página (con la IWSDK ya no sale su botón
  «Enter XR»: `offer: none`), que la página se ponga al día al salir de las gafas y que la app se instale con el logotipo.
- PR 14: la realidad mixta (el botón sale en gris) llega con el PR 21; Spotify, sesiones, sincronización, pulsómetro y la tabla del
  desarrollador, con los suyos. El título de «Sonido» no lleva «y música» hasta el PR 22.
- PR 13b: probado en la VR simulada: Progreso → Campaña (el mapa, el nivel elegido), jugar el nivel 1, ganarlo (tres estrellas, «¡Nivel 5!», el resumen con «Nivel 2», «Repetir» y «Mapa»), volver al mapa y jugar el nivel 2; y la carátula «METAS DE HOY» al entrar. En las gafas, por mirar: que el mapa y los botones se pulsen cómodos. El entorno de la región (bosque, isla) llega con el PR 20: por ahora, todas en la arena.
- PR 13a: el resumen aún no propone subir o bajar de rango (RepArena: `rankFitAdd`); el colgado (`hang`) y los modos con
  metros (Arcos, Travesía) llegan con sus PR.

- PR 8c: los drones y los avispones no salen (eran geométricos, como los robots); si solo eliges esos, abejas y
  murciélagos. El dragón, solo de jefe (PR 10). En la VR simulada se han visto la abeja y el murciélago saliendo por las
  compuertas, zumbando, lanzándose a morder (silbido y golpe) y cayendo al derribarlos; el Cthulhu, el dragón y el vuelo de
  cerca, por mirar en las gafas.
- PR 8c: al morir, los voladores estallan en baba y caen al suelo con la física (en RepArena desaparecían en el sitio).
- PR 8c: el mordisco aún no se para con la guardia ni se esquiva (PR 9).
- PR 8b: los robots no salen (eran geométricos: decisión del usuario); si solo eliges robots, salen zombis verdes.
- PR 8b: las piedras se paran con la mano (muñeca o dedos); con la espada, en el PR 9. El lanzador se ha probado en la
  VR simulada (tira desde la mano y la piedra da si no te apartas); esquivarla y pararla, por mirar en las gafas.
- PR 8d: las esquivas se hacen con la física (de lado, pidiendo velocidad): si chocan con algo, se paran contra ello (en
  RepArena la esquiva se cortaba sin moverse). La voltereta, solo el diablillo, el puglin y el lanzador (los que la traen
  en su biblioteca de animaciones). En la VR simulada se han visto la amenaza (diablillo, puglin, velociraptor), las
  esquivas con voltereta y las formas de moverse elegidas; el zigzag y las paradas en guardia, por mirar en las gafas.
- PR 8d: con la «rapidez de gestos» de serie (150 %), el golpe se prepara y se da algo más deprisa que en el PR 8a (como en
  RepArena: antes iba al 100 %).
- PR 10a: los jefes no se derriban con un disparo cargado (RepArena: `knockDown`, que aquí aún no está: con las armas,
  PR 9) y su tamaño se ha probado en el navegador (el zombi verde a lo grande y el dragón); en las gafas, por ver que
  quepan bien por la compuerta. Los robots, drones, avispones y la nodriza (geométricos) no salen: en su lugar, zombis
  verdes, abejas y el dragón.
- PR 12b: probado en la VR simulada: la caricatura a la derecha del menú principal; al pulsar EMPEZAR con el rayo, la
  carátula del duelo (en negro alrededor, 7 s) y saltada con un botón del mando; tumbado en plancha, el aviso de
  calibración en el suelo bajo la cara, derecho hacia la cabeza, con la barra que se llena. En las gafas, por mirar: el
  pulgar arriba para saltar la carátula y que la caricatura se lea bien. La carátula sale hacia donde miras al pulsar
  EMPEZAR (como en RepArena): si miras al menú, algo baja. Sin gafas (en el ordenador) no sale, como en RepArena.
- PR 12b: con «Avisos breves en la vista» se ven delante lo que pide hacer algo ya («Más controlado», la pierna que toca
  en la zancada, lo que se hace mal…); las armas de la caricatura (espada y pistola) siguen apagadas hasta el PR 9.
- PR 12a: en la VR simulada, la pausa se abrió con el botón X del mando izquierdo y se cerró con «Continuar» (el rayo);
  el resumen sale al terminar la ronda y la ronda queda en el historial (partida simulada). En las gafas, por mirar: el
  botón MENÚ al mirarte la muñeca con las manos, pulsarlo con la otra mano, y recoger el menú con la palma hacia abajo o
  el puño (el sentido de «palma hacia abajo» se ha supuesto con el giro de la muñeca de WebXR; si recoge el menú al
  revés, se cambia). Con mandos, el botón sale con el mando izquierdo cerca y por debajo de la cabeza (como en RepArena).
- PR 12a: el resumen aún no trae lo de la carrera (nivel, misiones, racha de días, cofre del día: PR 13) ni la propuesta
  de subir o bajar de rango (RepArena: `rankFitAdd`).
- PR 11c: probado en la VR simulada (llegar a la línea carga, una flexión allí da ×2, al volver y ponerse de pie dispara
  y sale la onda con su sonido, que manda a los bichos a su trampilla). El polvo de la onda de RepArena (nubes que se
  hinchan y columnas que suben) aquí son chispas de colores a su paso; por mirar en las gafas si hace falta más.
  RepArena dejaba fijar con la mirada a quién va el rayo en el inchworm (con su diana); aquí va al más cercano.
- PR 11b: las arañas de RepArena (geométricas) no salen: en su lugar, cangrejos y setas (y la calavera si la eliges). En la
  VR simulada se han visto las trampillas, el marcador tumbado, cangrejos, setas y abejas diminutas saliendo, y una
  flexión que cuenta y dispara; la plancha con un brazo, comparada con RepArena y por probar en las gafas. La arena
  diminuta mira siempre hacia las compuertas (en RepArena, hacia donde mirabas al colocarte).
- PR 11a: probado en la VR simulada el superman (elegido y empezado con el mando; tumbado, la postura se toma sola; los
  voladores vienen bajos; subir el tronco y aguantar dispara solo al más cercano, perfecta). Los fondos y la plancha
  lateral, comparados con RepArena; en las gafas, por probar los tres. Cómo colocarse lo dicen el aviso del centro y la
  caricatura (PR 12b).
- PR 11a: los avisos de lo que se hace mal en grande en el suelo, tumbado, salen en el suelo delante (como de pie); en
  RepArena, mirando arriba (remo, abdominales) salían por encima de la cara: con esos ejercicios.
- PR 10c: el marcador de RepArena se pintaba entero en un lienzo; aquí, con los paneles de UIKit (letras nítidas) y solo el
  rosco en un lienzo. Diferencias: la mecha del relámpago es una barra que se consume en el borde de arriba (en RepArena,
  todo el borde); las vidas, círculos rosas (las letras no tienen ♥); el rango, su nombre (sin el escudo con galones); en
  «Marcador: Compuertas» y «Columna» lo dejan a la izquierda.
- PR 10c: en la VR simulada se han visto el marcador (con el relámpago, las vidas, el rosco y el rango) y un trofeo dorado
  arriba, por encima de las compuertas; en las gafas, por ver que se lea bien de lejos.
- PR 10b: en la VR simulada se han pulsado las cartas con el rayo del mando y se ha abierto el cofre saltando (con las
  gafas emuladas: la cabeza sube deprisa); el dorado, el relámpago, la escarcha y la onda, en la partida simulada y por
  mirar en las gafas. Con ritmo marcado, el relámpago de RepArena esperaba a la frase de la canción (32 pulsos) con cuenta
  atrás y la luz de la compuerta latía con el pulso: llega con la música (PR 22).
- PR 10b: el halo del dorado se ve a través del cuerpo (como en RepArena: «también por delante del cuerpo»).
- PR 10a: entre oleadas, mientras descansas, las repeticiones no cargan la bola (como antes); en RepArena sí contaban.
- PR 8a: el baile al compás, con el ritmo
  marcado (Opciones → Sonido); el de la canción de Spotify, con el PR 22.
- PR 8a: el golpe no se puede parar todavía (la guardia y las espadas, PR 9).
- PR 8a: en la VR simulada se han visto el capitán, el yeti, el zombi y el velociraptor saliendo, yendo a su puesto,
  golpeando y con su voz; el baile al compás y las bolitas de vida de cerca, por mirar en las gafas.

- PR 7: los menús se han pulsado en la VR simulada con el rayo del mando y con el dedo (la pulsación de IWSDK: contactos
  de medio segundo, que cuentan); en las gafas, por ver que se pulsa cómodo y sin tocar dos teclas.
- PR 7: los números se cambian con − y + (paso a paso); RepArena tenía además el deslizador y el teclado numérico.
- PR 7: algunos ajustes de Opciones aún no hacen nada aquí (los guarda y los usa RepArena): los del entorno (escenario,
  fondo, luciérnagas, fotogramas), el ritmo de la música, «Manos con el cuerpo», los de las pistolas y espadas… Se
  encienden con su PR.
- PR 7: los galones de los rangos son su nombre abreviado (RepArena los dibujaba); «Restablecer» una pestaña, «A otro
  aparato» y la sincronización, con el PR 23.
- PR 6: el filtro de las manos de RepArena (`HF`) no se portó entonces (IWSDK de serie); desde el PR 30 sí (opción B del
  usuario: las manos de RepArena enteras).
- PR 6: en las gafas, por probar todos los ejercicios de pie; en la VR simulada se han probado la sentadilla (con el aviso
  en el suelo y la carga hasta ×4) y el curl (carga arriba, chasquido, ×2-×4 y el rayo al bajar), elegidos en el
  selector con el mando. En el emulador, al pasar a manos, aparecen a media altura: cuenta un curl que no se ha hecho
  (en las gafas las manos aparecen donde están).
- PR 6: el aviso del suelo sale delante y se queda quieto; RepArena lo volvía a poner delante si te girabas mucho (más de
  65°). En Combate no hace falta (se mira hacia las compuertas).
- PR 6: al pulsar EMPEZAR con otro modo guardado (Arcos, Toques…) se guarda Combate también para RepArena (comparten
  los ajustes): es lo único que se puede jugar aquí por ahora.
- PR 6: en el ordenador solo se prueban los ejercicios de la cabeza (flecha abajo); los de brazos, en la VR simulada.
- Sin pistolas ni espadas todavía (PR 9): si el usuario las tiene puestas en RepArena, aquí se lanza con las manos.
- «Manos con el cuerpo» no hace nada aquí: IWSDK no pide el seguimiento del cuerpo (criterio de usar IWSDK de serie).
- Las 72 imágenes por segundo del estilo Cómic y la arena no se han podido medir (el emulador no tiene tarjeta gráfica):
  hay que mirarlo en las gafas. Para aligerar: sin sombras en tiempo real y lo fijo de cada compuerta en pocas mallas.
- Los zombis no tienen sombra (sin sombras en tiempo real; la de contacto de IWSDK pide el origen a ras de suelo, y el de
  los zombis está en el centro de su cuerpo): por ver en las gafas si hace falta.
- Los avisos «Missing glyph info» de la consola (tildes y ×) salen una sola vez, al cargar, antes de que los paneles
  reciban Rubik y Bungee (con el panel aún oculto): son inofensivos, no vuelven durante la partida.
- Los sonidos del usuario suenan sin el eco de sala que les añadía RepArena (IWSDK no lo tiene); los de serie lo llevan.

- **Las barras, en su sitio sin anclas: el suelo del guardián** (el usuario: «el problema de la colocación de las barras
  persiste: tengo que recolocarlas cada vez que entro»). El ancla de IWSDK está apagada de serie desde el PR 131 y, sin
  ella, los aparatos seguían en local-floor (su origen cambia en cada sesión). `equip.ts` traía de RepArena lo del suelo del
  guardián (`EqPose.b`, `EQ.b2l`, `eqToBounded`/`eqFromBounded`, `equipFrame`, `equipSessionStart`, `equipRefReset`), pero
  nada le decía dónde estaba: ahora `BarsSystem.stepGuardian` pide a la sesión el espacio `bounded-floor` (IWSDK ya lo
  ofrece de serie al entrar y las gafas del usuario lo conceden), lee en cada fotograma dónde está respecto al espacio de
  referencia (`frame.getPose`) y llama a `equipFrame`; al recentrar, `equipRefReset`. Sin anclas ni nada que crear: una pose
  por fotograma. `equipChanged` sin guardián borra `b` (era de otro sitio). El diagnóstico dice «aparatos: suelo del
  guardián a … de donde entraste» y qué aparato vuelve a su sitio. Pruebas: `tests/unit/bars-guardian.test.ts` (dos
  sesiones con el origen en otro sitio) y la VR emulada (ahí el guardián coincide con local-floor: solo prueba el cableado).
  **Por confirmar en las gafas**: que el suelo del guardián no cambie entre sesiones (en RepArena era así). El ancla de
  IWSDK sigue aparte, en pruebas; si está en marcha, manda ella.

- **Las espadas y los puños** (PR 9, en parte; el usuario elegía espadas y le salían las manos). La lógica de las espadas,
  de RepArena (`src/76_sword.js`), en `src/combat/sword-logic.ts` (pura: `SwordCharge`, `cutOf`, `blockHolds`, `segSeg`;
  pruebas en `tests/unit/swords.test.ts`); lo que se ve, `src/combat/swords.ts` (`Swords`: la hoja de rombo y la láser en la
  postura del mando, los tajos contra la cápsula de cada enemigo de tierra con
  `EnemySystem.hit`, el choque y la marca del bloqueo). El bloqueo, con `EnemySystem.block` (al preparar el golpe, `start`; al
  llegar, `strike`: si lo para, queda aturdido). Los puños, `fistsOn` (`rules.ts`, ajuste `fists`, solo de RepArena XR): la
  repetición carga las dos manos con `throwCharge` (sin lanzar: `ThrowEnv.on` apagado) y `onPunch` gasta la carga de esa mano
  con `EnemySystem.hit`. Probadas sin gafas forzando el mando (`Swords.held`); en las gafas, por ver.
  - Tras probarlas el usuario: **empuñadas** y **sólidas**. La mano del mando se ve con el puño cerrado: `WEAPON_GRIP`
    (`skin-hand.ts`) hace que `ControllerHand.update` (`src/input/controller-hand.ts`) le pase a la mano de IWSDK un mando con
    todo apretado (`FIST`), y la espada va en el hueco de ese puño, no en la postura del mando (`fistFrame`: el centro de los
    cuatro dedos doblados, la hoja del meñique al índice y el filo hacia los nudillos, respecto al mando; si no hay mano del
    mando a la vista, la postura del mando). Las hojas, `BladeContact` (`sword-logic.ts`: de qué lado estaba cada una y cuánto
    se han metido) y `Swords.clash`, que gira cada hoja sobre su mano (`pushAngle`) hasta apoyarlas; más de `PUSH_MAX`, se
    dejan pasar. Comprobado en el emulador con los mandos (`IWER_DEVICE.controlMode = 'programmatic'`): con las manos
    cruzándose 30 cm más, las hojas se quedan apoyadas.
  - Después: **la carga se ve y se lanza**. `SwordCharge` guarda el daño de cada carga (con ×2-×4, `onRep(…, dmg)`), la hoja
    cargada se tiñe (`steel`), lleva filamentos (`stepArcs`: cintas cruzadas que se rehacen 20 veces por segundo, sin crear
    nada), zumba (`loopSound('espada-cargada')`, de serie en `sounds/de-serie/espada-cargada.ogg`, fabricado aquí) y vibra
    cada 0,14 s. El lanzamiento, `SwordThrow` (puro, con pruebas: rápido, hacia delante, al menos 20 cm, y sale al frenar un
    instante) y `Swords.throwBolt`, que elige el blanco con `throwTarget` (fuera del alcance de la hoja) y dispara con
    `SwordEnv.bolt` (`fireFromHand`). Con espadas, `GameSystem` no enciende la bola. Comprobado en el emulador: una estocada
    hacia un enemigo a 12 m le lanza el rayo y gasta una carga.
  - Después (el usuario: errático y no siempre salía): `SwordThrow` mide la **punta** (no la mano) hacia fuera de los ojos, y
    el blanco es la diana de `swordAim` (el enemigo al que miras, pegajoso; la enseña `SwordEnv.lock` con la diana de
    Combate), no la dirección del gesto. Con espadas, la diana de la mirada de la partida no se pone. Comprobado en el
    emulador: mirando a uno de dos enemigos, una sacudida de muñeca le lanza el rayo a ese.
- **La chuleta del vuelo** (pedido del usuario: la caricatura era «demasiado genérica» para volar): `src/ui/fly-card.ts`
  (`flyCardOf`, pura, con `tests/unit/fly-card.test.ts`; `flyCardDraw`) la pinta una vez en el lienzo de la caricatura
  (`ViewSystem.stepDemo`) en la Travesía volando (recorrido o mapa: `mapWanted`) y en el parapente (`paraWanted`).
- **El vuelo de la Travesía, en curvas** (pedido del usuario: «líneas rectas, a saltos»): en `Glider.step` (`fly.ts`) la
  velocidad de lado pasa por dos suavizados (`vA` y `vU`), sin `fastK` (daba tirones), frena cerca del borde (`edgeSoft`) y
  da `bank`, con el que `TrekSystem.draw` ladea `root` alrededor de los ojos (`bankRoll`, con «Volando: ladearse al virar»,
  `flyMapBank`, que ahora vale también sin mapa).
- **El vuelo de la Travesía, de vuelo y no de flotar** (el usuario: «muy lento… los objetivos demasiado cerca»): `FLY_V`
  (`types.ts`, 3): `Runner.flyV` multiplica lo que avanzas volando sobre el recorrido (el `Trek` de `path.ts`, sin tocarlo:
  se escala lo que avanza tras su paso), el largo del tramo y la `vmax` con la que `buildCourse` separa los retos (el mismo
  tiempo, el triple de metros), y la zona de aterrizaje (`LAND_D`, `LAND_HELP`); `Runner.v` da lo que corre el mundo.
- **Volando: las marchas, el canto y el marco de aterrizaje** (el usuario, tras probarlo): `HandLine.kick` (`fly.ts`) es ahora
  un empujón brusco de la cabeza hacia delante en el plano de la flexión, desde donde estés (`kickD`, `kickV`, `kickFlat`; la
  lectura sin suavizar), para el recorrido (`Runner.flyGear`: `FLY_GEARS`, `GEAR_K`, `GEAR_LOSS`; sustituye a acelerar por
  estar por delante de la línea, `HL.push`, y al acelerón de la plancha, `dashStep`, volando) y para el mapa; la pica pide
  aguantarse `FLY.pikeHold`. De canto (`moves.roll` > `ROLL_LOCK`), `I.side` = 0 (el desliz es por velocidad: cero es
  quedarse). El marco de aterrizaje (`FlyLook.pad`), a la altura de la pasarela (`PAD_Y`), no de la hierba.
- **La segunda caja negra del vuelo** (acelerones y parones sin querer): el picado (`Glider.diving`) ya no pone de golpe
  `tk.v = vmax` (solo con el aleteo, `flyIn.model === 'flap'`, y poco a poco); `HandLine.step(…, hold)` deja la referencia
  donde estás posado, despegando o fuera del tramo; `HL.adapt` de 8 a 4 s. **El portal, en un muro de nubes**
  (`portalWall`, `PORTAL_WALL_W/H` en `trek-system.ts`: un plano de 90 × 70 m con nubes de ruido, opaco en el camino y con
  un hueco del aro; el remolino, opaco). Ojo en los sombreadores: `smoothstep` con el primer borde mayor que el segundo no
  vale en todas las tarjetas (en el emulador el muro salía transparente): `1.0 - smoothstep(a, b, x)` con a < b.
- **Las cuchillas de Arcos, con estela**: `blade-look.ts` cambia el disco liso por `trailGeometry` (un anillo con la
  transparencia en cada vértice: `vertexColors` de 4 componentes, sin sumar luz, que sobre la arena no se veía), hijo de
  `spin` (gira con la hoja) y en espejo según `BladeCore.dir`; `BLADE_SPIN` 9 → 13 rad/s.
- **El parapente, la subida brusca y el picado, más explosivos** (el usuario: «siguen interpretándose siempre como subida y
  caída en picado»): `PARA.fastT` 0,3 → 0,22 s y `fastRel` 0,6 → 0,45 (`BurstJudge`), y `PARA.dropT` 0,5 → 0,25 s
  (`DropWatch`). El diagnóstico dice lo que tardó cada subida («parapente: remo… subida en … s») para afinarlo.
- **Los orbes de Arcos, con sentido** (el usuario: salían sobre una reja o un láser, o con la ronda acabada): `orbFits`
  (`obstacles.ts`, pura, `tests/unit/arcs-orbs.test.ts`) mira cuándo te llega cada arco, obstáculo y cuchilla y el siguiente
  de la cola (`spawnT`); `ArcsSystem.tryOrb` saca el orbe solo si cabe (si no, `arx.orbT` vuelve a 1e-4 hasta `ORB_SAFE` s) y
  `dropOrbs` quita los que quedan entre oleadas y al acabar la ronda. Cambia lo de RepArena (`arxStep` sigue igual: lo comparan
  sus pruebas).
- **Los voladores enemigos del vuelo** (el usuario: «enemigos volantes… el dragón oriental de barras el jefe final… la misma
  dinámica que en plancha a un brazo»): `plat/fly-foes.ts` (lógica pura, `tests/unit/fly-foes.test.ts`): `FlyFoes` en el marco
  del vuelo (`u`, `a` como `Glider`, `z` por delante), con sus estados (`in`, `hold`, `wind`, `go`, `back`, `fall`, `leave`) y
  bolas (`FfShot`), y `ArmShot` (el brazo levantado de `plank1` en `src/exercise/floor.ts`). `Runner.ffStep` (con `flyGate`)
  los saca repartidos por el tramo (`flyFoes`, `xr: true`), el jefe en `ffBossAt` (te para: `ffBossHold`), lee el brazo y
  pasa sus sucesos como `PlatEv` `ff` (los golpes, como `hit`: sin vidas). Lo que se ve, `fly-foes-look.ts` (`FlyFoesLook`:
  los modelos de `FOE_DEF`, el dragón con `SerpentLook` de Barras, `LockLines`, `Missile` y `Bolts`), con `toRoom` de la
  Travesía (`world3`). El portal (`judgeGate`) los despide (`leaveAll`). **Ojo**: el mundo de la Travesía (`TrekSystem.root`)
  volando baja `flyAlt` y se ladea; la diana, los rayos, las bolas y las cuentas de vida (`LifeBeads`, con su tamaño `k` por
  la distancia) van en la sala (`FlyFoesLook.fx`, `life.points`, con `createTransformEntity`) y sus sitios pasan por
  `root.localToWorld` (`toWorld`): dentro del mundo, la diana salía descolocada y el rayo lejos de la mano.
- **El modo Flow** (el usuario: el Flow de Supernatural/FitXR/FunFitLand; elegido un modo nuevo con Bastones y Taichí, al
  ritmo): `src/modes/flow/`. Lógica pura: `bat.ts` (`batChart`, la coreografía por compases con sus figuras; `BatRun`, el
  barrido del bastón de cada fotograma contra cada diana, la velocidad de la punta, la fuerte y el triángulo;
  `tests/unit/flow-bat.test.ts`) y `tai.ts` (`TAI_MOVES`, `taiChart`, `taiAt` con Catmull-Rom, `TaiRun`;
  `tests/unit/flow-tai.test.ts`). Lo que se ve, `flow-look.ts` (`realMat`, el sombreado «real» de metal, goma y fibra de
  carbono; `orbMat`, el cristal con núcleo y la coraza de la fuerte por Voronoi; `makeBat`, `makeTri`, `Shards`) y
  `ribbon-look.ts` (el tubo de energía y la perla). **El taichí, a tu medida y tranquilo** (el usuario: «calibración inicial de la
  envergadura», «relajarse, estirar y respirar»): `SpanCal` (en cruz y arriba; si no ve las manos, `reparenaxr-taispan` o tu
  altura), `TaiFit` (`fitFrom`, `taiAt(…, fit)`: el brazo, `armOfSpan` × media envergadura, y lo de arriba hasta tus manos),
  `TAI.beats` 4 y `speed` 1,6, los estiramientos que se aguantan (dos pasos iguales) y la respiración (`breathOf`, el suceso
  `breath`, `TaiRun.phase`: las perlas crecen y menguan); `HOOKS.arcRep(perfect, calm)` sin el aviso ni el sonido del combo.
  `FlowSystem` (`flow-system.ts`, prioridad 5, como Toques): `begin`, `calibrated`,
  `startWave` (la primera nota en un pulso: `BEAT.beat0`), `waveLeft`, `hud`, `clear`; cada acierto, `HOOKS.arcRep` y
  `HOOKS.score`; el bastón con `fistFrame` y `WEAPON_GRIP` (como la espada) y, con la mano desnuda, de los nudillos del
  índice a los del meñique; esconde las compuertas (`gate-*`) mientras el modo es Flow. Alta del modo: `MODE_NAMES`,
  `MODE_EX`, `XR_ONLY_EX`, `BODY_ZONES`, el grupo `flujo` (`GROUP_NAMES`, `GROUP_TAB`, `COMBO_G`), `PLAY_MODES`,
  `PLAY_MODE_EX`, `MODE_DEF` (sin «Al fallo»), `speedKey` (el ritmo), `beatAny` (siempre al compás: `FLOW_BPM`), `bpm` con
  `flow`, `repTimeOf`, `EX_MET`, `GameSystem` (`flow()`, `startRound`, `startWave`, sin detector, `waveCleared`, marcador,
  `guideIdle`, `calibrated`, `endRound`), `duelBoss`/`duelScene`, `MODE_COL`, `lastLines` (sin vidas), el ritmo en Sonido,
  `CALIB_LINES`, `IDLE`, `DEMO` (como el Slam y la sentadilla), la página (`index.html`, `APP_MODE`, `form.ts`, `pick.ts`) y
  `cortInfo` (sin vidas). Cortinillas provisionales, las de Toques (hoy, las suyas). Las comparaciones con RepArena dejan fuera
  el modo (`demo.compare`, `dev.compare`). (Las 15 comparaciones de `settings.compare`, `dev.compare` y `view.compare` que
  fallan con el RepArena de esta máquina ya fallaban antes.)
  **Tras probarlo en las gafas** (el usuario): la diana es una gota (`makeOrb`: la bola y el capirote, `capGeometry` con
  `CAP_TIP` y `CAP_RIM`, `capMat` escarchado con nervios; la franja, `BAND_GEO`; sin `trail`), que apunta a `BatNote.dx/dy`
  (`arcPoint`: la tangente del arco) y se rompe solo hacia la punta (`BAT.dirMin`; si no, el suceso `wrong`); `BEATS` por rango
  (menos dianas) y la fuerte y el triángulo, uno cada tres compases como mucho; el golpe, `makeFlash` (el aro que se abre) y
  más esquirlas; el triángulo, `makeTri(w, h, ax)` con la base quieta (un montón por forma en `FlowSystem`). El taichí: la
  estela de hebras (`ribbon-look.ts`: `STRANDS` tiras de cara a los ojos, `strandMat` con `uScroll`, el estirón hacia la mano
  `PULL`, sin perla: las chispas y los filamentos salen de la mano; colores `TAI_COL`), `TAI.stepS` (2, 4 u 8 pulsos,
  `taiStep`), `speed` 2,4, `ahead` 5 y la ondulación (`TAI.wave`, en `taiAt`); medida solo la primera vez
  (`reparenaxr-taispan`). El picado de pie: `STAND.lowY` 0,55 (la sentadilla al máximo no es burpee), `diveHold` 0,5 y el
  diagnóstico «mapa de pie: abajo…» si bajas sin picar.
- **Tras el segundo vídeo del usuario** (Flow y el vuelo de pie): el golpe del bastón, tolerante (`BAT.slack`, nueve puntos
  del bastón, la dirección con la punta suavizada `tipU`/`tipY` y `dirMin` 0; `r` 0,19 y `rPower` 0,29); el triángulo, en
  todo su paso (`triFrom`/`triTo`); la medida en cruz una vez por sesión de gafas en los dos modos (`SpanCal.reset(true)`, `spanSession`, que se olvida al salir,
  `FlowSystem.stepSpan`, `spanDone` hace la coreografía) y las dianas a tu alcance (`BatBody.arm`, `REACH`). El vuelo de pie,
  con la postura (`STAND.ski`, `skiDead`, `upFull`, `lungeDrop`; sin aletazos: `rep` ya no sube), la zancada atrás frena
  (`backNeed`, `brake`, `StandOut.braking`); los voladores, por encima de los tejados (`FfFoe.minA`/`minS`, `FlyFoes.floor`,
  `MapSystem.foeFloors` con `TrekSystem.ffRoom`).
- **Tras el tercer intento del usuario** (Flow y el vuelo de pie): el taichí vibra según lo cerca del flujo (`taiBuzz`,
  `HAPTIC`, `TaiRun.dist`), las hebras cambian de grosor, llegan más deprisa (`TAI.speed` 3,6, `ahead` 4) y la mano echa
  chispas de tamaños distintos (`sparkMat`, con su atributo `size`). Los bastones: `BAT.slack` 0,12, `minV` 0,6, `dirMin`
  −0,25 con `dirPlane`, el barrido con la pelota moviéndose y `BatLive.near` (el diagnóstico «Flow: pelota … perdida»); los
  triángulos, `TRI_W` 2,4 y su punta a `ref − 0,2 × bajada`. El vuelo de pie por posturas (`StandPilot.pose`: `upIn`/`upOut`,
  `downIn`/`downOut`, `hold`, `ski` 0,7 de tu altura; `diveAfter`; viraje y subida con `steerRate`/`climbRate`).
- **Tras el cuarto intento del usuario**: los aros de la Travesía sobre el mapa, con `PARA_RING_AT` (200 m alrededor, 40 m por
  encima); `GripFix.blindT` solo sin ver las manos y el sitio guardado solo bajo él (`BarsSystem.near`), con su diagnóstico; el
  bastón como un bate (`BAT_R`, `BAT.len` 0,79, `thinR`/`tipR`/`thickFrom` y `batR` en el golpe); el taichí con `WIDTH` 0,024, el
  latido de la música (`TAI.pulseMin`, `uPulse`), `TAI.slack` 0,06, `need` 0,45 y «Flow: margen» de 20 cm; y el vuelo sobre el
  recorrido, `FLY_V` 4,5, `FLY_GAP` × 1,4 y `RING_R`/`BERRY_R`/`CRACK_W`/`UPDRAFT_W`/`GATE_R`/`PORTAL_R` más grandes. Volando, sin
  cofres: `Runner.flyCleared` (el tramo se acaba al cruzar su portal, `atChest`), `nextHalt` no para en el cofre y la partida
  no descansa entre tramos (`waveCleared`).
- **Barras: el aparato, al colgarte** (el usuario: la barra se desplazaba entre sesiones; elegido «al colgarte, cada vez»):
  `GripFix` y `gripOk` (`src/modes/bars/place.ts`, puros, en `tests/unit/bars-place.test.ts`): en la fase `place` de
  `BarDetector.mountStep`, `BarsSystem` espera a las dos manos agarradas y quietas `GRIP.hold` s y llama a
  `Placer.fromHands` (como colocarlo a mano, sin los 5 s); sin verlas `GRIP.wait` s, el sitio guardado. `placed()` ya no
  pide colocarlo antes de jugar; `mountAgain` al empezar, entre oleadas y tras una caída.
- **El vuelo de pie sobre el mapa** (el usuario: sentadilla, «a los lados» y zancada como mandos; «la zancada lateral es lo
  que permite virar»): `map/stand-pilot.ts` (`StandPilot`, puro, `tests/unit/stand-pilot.test.ts`) lee la cabeza respecto a
  donde calibraste (`FlyBody`: centro y frente) y da `steer`, `climb`, `dive`, `gear` y `jolt` (`STAND`). `Runner.stand` (se
  calibra con `calibrate`), `Runner.standMap` (= `mapMode` sin plancha), `standDeep` y `rep` (cada repetición, `stand.rep`:
  el aletazo); sobre el mapa el salto ya no hace `takeoff`. `MapSystem`, una tercera rama (junto al parapente y la plancha)
  que pasa `MapIn.ctl` con `raw` (las inercias de la flexión, no las del parapente), `ctl.dive` y `MapIn.jolt` (subida
  brusca de fuera: salto 1, cohete `STAND.rocket`), y `standCues` (vibración, golpe de aire y avisos). Los ajustes
  `standFly` (lo que lo enciende: `flyMap` se guarda con cada ejercicio y una sentadilla guardada con una ciudad no debe
  echarse a volar sola) y `flyStandBank`; `mapWanted` y las condiciones del esquema (`flyMapOk`). **El rayo con la
  sacudida**: `game.ts` (`trekRep` → `throwCharge`; en el bloque de `throwStep`, `env.targets` = `TrekSystem.ffTargets` y
  `env.on` de pie sobre el mapa); `ThrowEnv.fire`/`lockShow` con un `FfTarget` (`ffId`) van a `TrekSystem.ffFire`
  (`Runner.ffShootAt` → `FlyFoes.shootAt`) y `ffAim` (la diana, `FlyFoesLook.aim`). En plancha, el brazo levantado sigue
  igual (`ArmShot` solo con `prone`). La chuleta, `flyCardOf` (de pie, con `flyMap`). **Las paradas en azoteas**:
  `map/roof-stop.ts` (`RoofStop`, puro, `tests/unit/roof-stop.test.ts`: el combustible, el helipuerto, posarse, la tanda y el
  despegue; `ROOF`). `MapSystem.roof`: en la rama de pie, posado (`grounded`) no se llama a `F.step` (lo mueve `RoofStop`),
  `StandPilot.power` (vacío, la mitad) y `quiet` al despegar (con `joltNext`); `stepPad` mide la altura del helipuerto
  (`topAt`) y lo pinta (`padLook`), la flecha va a él y `roofCues` lo avisa; `RoofStop.shift` al volver a anclar el mapa;
  `hud()` da `fuel` y `roof` al marcador y `GameSystem.guideIdle` la tanda.
- **El juego del vuelo libre sobre el mapa** (el usuario pidió propuestas y eligió la recomendación, «A + B + D»; solo la
  Travesía: `new MapFlight(city, rnd, game)`, con `game` = no es el parapente). `map-route.ts` (puro, `map-route.test.ts`):
  **A**, con `free` (un lugar sin ruta) dos aros procedurales (`seedRings`, `ringFrom`, `freeD` según la altura: `MAP.free*`)
  que corren al pasar uno (`judge`) o al alejarte (`freeLost`), y los puntos por llegar pronto en todos (`lastPts`,
  `ringClock`, `ringPts`/`fastPts`/`fastLoss`); **B**, `fruity`: `fruits` (una hilera de `fruitN` por delante, `fruitStep`),
  `energy` y `turboT` (×`turboK` a la velocidad), y lo que pasa en el fotograma en `ev`. `MapSystem` mide la altura de cada
  fruta (una cada `FRUIT_T`, `topAt` + `fruitUp`), las pinta con `kitParts('food')` (`buildFruits`, `stepFruits`) y suena;
  `hud()` da `fruity`, `energy` y `turbo` al marcador (`game.ts`). **D**: `Runner.ffMap` (sin tramos: un volador cada
  `60 / flyFoes` s y el dragón cada `MAP_FF.boss` s, sin `ffBossHold`) con tu sitio en su marco (`ffU`, `ffA`: lo que te
  desvías del rumbo y de la altura que llevabas, con referencias que te siguen en `MAP_FF.tau`); `MapSystem` lo llama tras
  `F.step` y, con cada golpe (`ffHurt`), frena a la mitad y quita una marcha. Lo que se ve, el mismo `FlyFoesLook`, ahora en
  `TrekSystem.ffSpace` (en la sala, con `createTransformEntity`): volando sobre el recorrido copia la matriz del mundo de la
  Travesía; sobre el mapa (con el mundo escondido), la identidad, y `ffAt` los coloca delante según `flyBody` y `ffU`/`ffA`.
- **Volando sobre el recorrido, sin cofres: el portal de cada tramo** (el usuario: «no hará falta bajar ni abrir cofres,
  sino únicamente pasar por el portal»): `buildCourse` pone con `env.fly` una pieza `gate` (en `u` y `h`, `GATE_*` de
  `types.ts`) justo antes del cofre, que se queda (sin verse: `TrekSystem` le da `looks` vacíos) como la parada del final del
  tramo. `Runner.judgeGate`: por dentro (`GATE_R`), al tramo siguiente; si no, `hit`, `tk.v = 0` y `tk.dist` atrás
  `GATE_BOUNCE` (la pieza sigue sin juzgar), y tras `GATE_HELP` choques se acerca sola. `Runner.flyGate` quita el aterrizaje
  (`I.zone`, `I.land` como sobre el mapa) y el marco (`FlyLook.pad`); `Runner.gateS`/`gates` dicen dónde está el portal de
  cada tramo (a pie, `ends + PORTAL_AT`): `worldAt` y `TrekSystem.stepWorld` los usan, y el cambio de mundo se mira tras
  juzgar (chocar te deja antes del portal). La frenada ante la parada, entre `flyV` (sin parón en seco). **El letrero de la
  Travesía, delante del muro de nubes**: `guideSpot(…, wall)` con `TrekSystem.wallAhead()`.
- **El vuelo de la Travesía, tan vivo como sobre el mapa** (el usuario: «no es tan responsivo… ni a los lados ni al subir y
  bajar»): `FLY.slideV` 2,2 → 4,5, `slideTau` 0,2 → 0,12, `sideIn` 0,15 → 0,08, `uMax` 2,4 → 3, `edgeSoft` 0,7 → 1,
  `bankRoll` 0,12 → 0,16 (el `roll` del mapa); `MID` sube 4 y baja 5 m/s (antes 2,2 y 3), `tau` 0,2 y `dead` 0,12. `flyModel`
  no mira «Avance solo» (lo comprueban las pruebas «responsivo como sobre el mapa»). **Las corrientes de aire** (las
  «humaradas»): una columna de luz alargada (`TrekSystem.flyCols`, con la textura de las térmicas, ahora en
  `thermal-tex.ts`, que comparte `map-system.ts`) en vez de `vfx().puffs`; su largo, 12 m (`course.ts`). **Las estelas de
  vapor** (`vapor.ts`, `Vapor`: una malla instanciada de dos tiras cruzadas, en la habitación, con el brillo por instancia en
  `instanceColor` y mezcla aditiva; `VAPOR.glow` 0,08 lo tenue); volando, `stepWind` ya no enciende las del turbo.
- **7 tramos de serie en la Travesía**: `MODE_DEF.trek.waves` (`settings.ts`: solo en ese modo) y, una vez
  (`reparenaxr-tramos7`), los ejercicios de la Travesía guardados con los 5 de antes pasan a 7 (`tramosMigrate`).
- **El remo explosivo del parapente, menos sensible** (el usuario hacía la subida brusca con remos normales): `BurstJudge`
  (`para.ts`) compara la subida con lo que sueles tardar (`fastRel`, aprendido de tus remos normales) y con `fastT` (0,3 s).
- **El vuelo de la Travesía, más ágil** (pedido del usuario: «reducir al menos un 50 % la inercia», rasantes y subidas
  bruscas, el lado «como el mapa» y la pared del risco «más lejos»). Sobre el mapa (`map-route.ts`): `MAP.bankTau`,
  `vsTau` y `speedTau` a la mitad (el parapente de Barras, con su `MapIn.ctl`, las de antes con `slowK` y `ctlRate`), subir
  y bajar el doble (`climb`, `sink`) con zonas más anchas (`upFrom`, `upFull`, `downFrom`, `downFull`) y la flexión de golpe
  (`MapFlight.jolted`, `MAP.jolt*`: la velocidad de la cabeza en flexiones enteras por segundo; `MapSystem` lo hace notar).
  En el recorrido (`fly.ts`): el lado deja de ser posición y pasa a velocidad (`FLY.slideV`, `slideTau`; `tgtU` sigue siendo
  lo que pide la cabeza, que es lo que vira sobre el mapa) y la mitad de inercia (`sideIn`, `altTau`, `MID.tau`). El risco
  volando, `cliffDecoPuts(…, fly)` con `CLIFF_FLY_OFF`.
- **El combate en el parapente: las islas del cielo** (Barras, en pruebas; `barPara` = 'sky'; elegidas por el usuario todas
  las recomendaciones). La lógica, pura y con pruebas (`tests/unit/sky-fight.test.ts`), en `src/modes/bars/sky-fight.ts`:
  `SkyFight` (el vuelo en el cielo con lo que decide `ParaPilot`; los voladores por oleadas, que se quedan delante en tu marco
  y te siguen al virar, atacan de uno en uno tras echarse atrás —`SKY.windup`— y apuntan al punto de encuentro si sigues
  igual, `meet`; `shoot` al más cercano a la mirada dentro de `SKY.cone`; `blast`, la onda) y `SkyIsles` (las islas, por
  debajo de `ISLES.top`, con los árboles apoyados con `placedTop`). Lo que se ve, `sky-scene.ts` (`SkyScene`): el cielo (una
  esfera con su sombreador: la tarde, el sol y el mar de nubes por debajo), las islas en instancias, los voladores del catálogo
  con sus animaciones, las bolas de `Missile`, los rayos de `Bolts` y la onda; el cielo va en un grupo girado como el mapa
  (`MAPPILOT.yaw`, `pitch`). Mientras se ve, `MAPVIEW.on` (fuera la arena), su niebla y la cámara hasta 2,2 km (la de serie
  llega a 200 m); al acabar, como estaban. `ParaFlight` lo une: los remos (`hits.rep`) disparan, la carga (`hits.blast`)
  suelta la onda (`BarsEnv.noPower` solo apaga la carga sobre el mapa), `startWave(need, i, boss)` con `isBossWave`, y lo que
  pasa (`onSky`: te dan, `ParaPilot.hurt`; esquivas; derribas, `HOOKS.foeDown`). El marcador, `BarsSystem.hud().paraSky`. Los
  números de esquivar se afinaron simulando (`SKY.turn`, `shotV`, `hitR`): sin cambiar de rumbo te dan siempre y virando al
  oír el rugido se esquiva casi todo. Probado sin gafas forzando el colgarse.
  *Tras verlo el usuario* («buena pinta, pero…»): (a) en el menú, las opciones del parapente (8 en una fila) salían con la letra
  diminuta: `grid: 3` y nombres cortos (también las de «Volando: sobre el mapa»); (b) las islas, blancas y sin relieve (la
  niebla, 0,0028, las lavaba a 100 m: ahora 0,0011) y el cielo, vacío: `SkyIsles` con 18 cercanas y 5 enormes a lo lejos y lo
  de encima del kit de naturaleza (`SkyDeco`: árboles, arbustos, hierba, flores…; con `placedTop`/`placedFlat`), el mar de nubes
  como un disco de verdad bajo tus pies con sus nubes quietas en el cielo (corren al volar: `SEA_*`), nubes sueltas
  (`SkyPuffs`, cuadros de cara a cada ojo) y gaviotas (`SND.gull`); (c) no se veía ningún disparo: el rayo de `Bolts` necesita
  que quien lo lanza lo haga avanzar (`Lightning.k`) y llamar a `arrive`, como `GameSystem.stepProjs`; ahora `SkyScene.stepBolts`
  lo lleva hasta el blanco (siguiéndolo) y el golpe llega con él (`SkyFight.pick` y `hit`); la diana, la de Combate
  (`LockLines`, con `LockTarget.lockScale` para verla a 20-30 m), en el que da la mirada. **Por confirmar en las gafas**: el tamaño y la
  distancia de los voladores, los tiempos para esquivar y lo que cansa.
  *Con su vídeo de las gafas* (islas sin color, nada que ver y «una franja gris sólida en el horizonte»): (a) las islas eran
  siluetas rosas lisas porque la niebla de la escena (rosa, 0,011, la de `main.iwsdk.scene.json`) volvía al colgarte (la
  escena de colgado la guarda y la repone): `SkyScene.keepFog` pone la suya (y el alcance de la cámara) en cada fotograma
  mientras se ve; en el ordenador no se veía porque las pruebas cuelgan sin pasar por ahí; (b) la franja: por debajo del
  horizonte el cielo era un gris liso más allá del disco del mar de nubes; ahora el cielo pinta el mismo mar (`SEA_FN`:
  donde corta tu mirada su plano, con la calima hacia `uHor` y menos detalle lejos), igual que el disco, sin costura; (c) las
  islas, con su material de colores por vértice (`isleColors`: hierba lo que mira arriba, roca a capas) y un tono por isla
  (`ISLE_TINTS`, `setColorAt`); las cascadas (`SkyIsle.fall`, del borde de la losa hacia fuera, `ISLES.fall*`) en una sola
  pieza con instancias y su sombreador (como las de la cuerda, con la calima hecha a mano); las hojas, en una copia con
  `alphaToCoverage` (de lejos los árboles se quedaban en palos). La escena se monta en cuanto los kits están cargados, antes
  de colgarte.
  *Más emoción* (pedido del usuario; elegidos el picado y la subida brusca, los corazones con golpes que quitan vida y el
  dragón oriental por piezas, que va aparte): `SkyFight.jolt(±1)` (`SKY.jolt*`: 12 m en 0,7 s con arranque y frenada suaves,
  sin pasar del suelo de nubes ni del techo; los voladores apuntan sin contar con él); el picado lo detecta `DropWatch`
  (`para.ts`: de lo alto de la subida, `PARA.dropFrom`, a los brazos estirados en menos de `PARA.dropT`, con lo subido sin
  recortar que le pasa `BarsSystem`) y la subida brusca es el remo explosivo. Los golpes llaman a `HOOKS.playerHit` (en
  Barras, el parapente no quitaba vidas). El corazón, `SkyFight.heart` (uno a la vez, solo con `hearts`: lo pone
  `ParaFlight` si te falta alguna vida y no es «Al fallo»), y al cogerlo `HOOKS.lifeUp` (nuevo: suma una vida si hay
  sitio). Se ve con `heartModel` (`sky-scene.ts`: la figura extruida con su halo y su aro).
  *El dragón oriental* (opción A del usuario: por piezas, como los robots): `SkyKind` 'serpent' (desde la segunda oleada) y
  el jefe, los dos con `SkyKindDef.len` (su cuerpo; `size`, su cabeza): su sitio hace eses más grandes (`stationOf`) y al
  lanzarse ondula de lado (`SKY.wob*`). Lo que se ve, `src/modes/bars/serpent-look.ts` (`SerpentLook`): la cabeza de piezas
  (`g`, la que coloca `SkyScene.drawFoes` y la que lleva la diana) y el cuerpo, un tubo de anillos que se rehace en cada
  fotograma sin crear nada (el camino de la cabeza respecto a ti, guardado en un anillo, estirado lejos de ti con `DRIFT` y
  con una onda que lo recorre); su contorno de tinta empuja por las mismas normales (`aOutN` = `normal`). Las aletas, en
  instancias; las patas, grupos que dan zarpazos. Verde jade (`SERPENT_SMALL`) o rojo y oro (`SERPENT_BOSS`).

- **El parapente del remo invertido sobre el mapa** (Barras, en pruebas; pedido del usuario, postura 1 y mandos aprobados).
  La lógica, pura y con pruebas, en `src/modes/bars/para.ts` (`ParaPilot`: el impulso de cada remo que se pierde, la marcha,
  frenar aguantando arriba, virar con lo que te vas a un lado); `para-flight.ts` la une a la escena (al colgarte fija el punto
  del vuelo en tu cabeza y la dirección hacia tus pies, como `placeRope`; lee el remo del detector de las paralelas con sus
  `BarHits`) y se lo pasa al mapa por `MAPPILOT` (`src/core/state.ts`). `MapSystem` ya no depende solo de la Travesía: con
  `MAPPILOT.on` en Barras vuela con `MapIn.ctl` (lo que sube y la marcha, ya decididos; `MapFlight.pilot` no cuenta), gira el
  mapa con `MAPPILOT.yaw` y pone los créditos de pie hacia los pies. `paraWanted()` (`map-key.ts`): Barras, remo, `barPara`
  (de dónde salir: las mismas opciones que `flyMap`) y la clave; con él, ni pompas ni cuerda (`ropeOn`). Cada oleada, sus
  remos (`waveReps`); en el descanso planea solo. Probado sin gafas con la ciudad de pega forzando el «colgarse» (en el
  ordenador nadie se cuelga): por confirmar en las gafas los signos (hacia qué lado vira) y los números (`PARA`). Segunda
  entrega: lo que se ve y se oye (vela, líneas, sombra, viento, térmicas).
  *Tras probarlo el usuario* (vídeo y diagnóstico del 26/11): (1) no veía el mapa: boca arriba se mira al techo y el mapa
  quedaba hacia los pies y abajo; ahora `MAPPILOT.pitch` (`PARA.viewPitch`, 115°) lo levanta girándolo sobre tu derecha
  (`MapSystem`), con el cielo de un solo color (`MAPVIEW.flat`: su horizonte ya no es el de la sala) y los créditos abajo en
  lo que ves; (2) «murió» y el parapente no respondía: al mirar hacia los pies las gafas perdían las manos, `HandSystem` las
  colocaba con el cuerpo (`est: 'body'`) por debajo del suelo (muñecas a −26 cm), `handsLow` las contaba y `BarDetector`
  daba «te soltaste» (una vida y a colgarse otra vez, quieto 1 s: mientras, planeaba solo). Ahora `handsLow`/`handsOnBar`
  se saltan las manos con `est` (en todo Barras: la regla ya lo pedía), en el parapente `BarsEnv.lenient` no mira las manos
  y la caída no quita vidas. El diagnóstico apunta las caídas con su motivo y, del parapente, cada remo y cómo va cada 4 s.
  *Tras el segundo vídeo* (26/11): el mapa levantado 115° daba por hecho que boca arriba se mira al techo; el usuario cuelga
  mirando hacia los pies, unos 30° por encima del suelo, y lo veía del revés. `PARA.viewPitch` se quita: `MAPPILOT.pitch` es
  ahora el ajuste «Parapente: inclinación del mapa» (`barParaTilt`, 0-90°, 30 de serie, respecto al suelo y hacia los pies),
  leído en cada fotograma por `ParaFlight.step` (suave, `PARA.tiltTau`; también en pausa: se nota al cambiarlo) y a 0 con la
  cabeza por encima de las paralelas (`PARA.standUp`: de pie, derecho). `ParaFlight` guarda la mirada de colgado
  (`gazeDeg`, suavizada; `MAPPILOT.gaze`) y «Ajustar a mi mirada» (pausa y tira rápida, `menus.ts`) pone el ajuste con ella
  (`tiltOfGaze`). Los créditos, 34° por debajo del horizonte del mapa, hacia los pies. `MAPVIEW.flat`, siempre en el
  parapente. Probado sin gafas con la cámara tumbada mirando a 30° (el horizonte, en el centro) y de pie (derecho).
  *Tras el tercer vuelo* (26/11, «muchísimo mejor», dos problemas): (1) no sabía bajar (cada remo subía unos 20 m y en
  planeo se bajaban 1,8 m/s: remando no se paraba de subir) y, aguantando arriba, salía «CARGA» (la del remo de las pompas):
  elegido por el usuario, **brazos estirados, bajas**: `ParaIn.low` (la cabeza a menos de `PARA.lowUp` del recorrido de la
  referencia de abajo, `BarsSystem.stepPara`), `ParaPilot.dive` (tras `diveAfter`, hasta `diveMax` en `diveRamp`; un remo
  lo corta), `climbK` a la mitad, y `BarsEnv.lenient` también quita la carga y la onda (`detect.ts`). El marcador dice lo
  que bajas (`MapSystem.hud().vs`). (2) Los aros quedaban entre edificios: en el parapente, `measureRing` mira una rejilla de
  30 m hasta 200 m (`PARA_RING_AT`, lo de cerca primero y corrida media casilla en cada pasada) y el borde de abajo, 40 m por
  encima de lo más alto (`PARA_RING_CLEAR`). Probado sin gafas: con una torre de 300 m a 150 m, el aro a 380 m; bajando, a
  unos 17 m/s.
  *Y para subir* (el usuario: «cuando subo con los dos brazos solo aumento la velocidad»): cada remo daba 10 m de altura (y
  se perdían 5 m planeando hasta el siguiente: no se notaba) y media marcha. Elegido por el usuario, **el remo sube y el
  explosivo acelera**: `climbK` 0,33 (unos 15 m por remo; uno cada 12 s mantiene), sin `gearRep` ni `liftFast`, y la marcha
  solo con el explosivo (`gearFast`, `ParaPilot.boosted`). Explosivo es la subida en menos de `PARA.fastT` (0,4 s): el
  detector pasa ahora lo que tardó (`BarHits.rep`, `dur`), porque su `fast` (un cuarto de «Duración mínima de una
  PERFECTA», 0,3 s) casi nunca salía. El diagnóstico apunta lo que tarda cada subida, para afinar el 0,4 con el usuario.
  Además, en ese diagnóstico la imagen iba a 3072×3457 por ojo (antes, 2520×2640): a 72 imágenes por segundo el navegador
  de las Quest da un lienzo mayor y «Alta ×1,4» lo multiplica; sobre el mapa, 16-26 imágenes por segundo. Propuesto al
  usuario un tope de píxeles.
  *Segunda entrega* (lo que se ve y se oye): `para-look.ts` (la vela, una tira en arco de celdas de colores, y las líneas
  a las manos que se ven de verdad, en el marco del vuelo: `MAPPILOT.yaw`/`pitch` y el ladeo); en el mapa, lo que pide el
  piloto por `MAPPILOT`: `cols` (las térmicas, columnas de luz que giran) y `shadow` (la sombra de la vela, por delante,
  apoyada en lo que haya: un rayo cada medio segundo); `Thermals` (`para.ts`, lógica pura con pruebas: salen por delante y
  a un lado, dentro suben `THERMAL.lift` y unos segundos más); el viento, un sonido en bucle nuevo (`viento`, de serie en
  `sounds/de-serie/viento.ogg`, sintetizado: ruido filtrado con ráfagas; su volumen, por lo cerca que se pone de la cabeza).

## Fallos de IWSDK

- **Con manos y mandos a la vez, se queda con lo que no es** (contado por el usuario: «al entrar en flow y coger los mandos, la app ha
  dejado de detectar que los he cogido»). Con los mandos cerca, el navegador de las Quest puede dar a la vez la mano y el mando de cada
  lado. `XRInputManager.updateActiveInputSources` recorre `session.inputSources` y se queda con **el último** de cada lado; no mira
  `session.trackedSources` (donde el navegador pone lo que no es lo principal) y toma por mano desnuda todo lo que traiga `hand`,
  aunque sea un mando con sus dedos. Arreglo mínimo: `pickSources` (`src/input/sources.ts`) sustituye ese método y elige con `SidePick`
  (`source-pick.ts`): el mando que se mueve con la mano o que se aprieta; el de la mesa, no. `HandSystem` pide además
  `tracked-sources` al entrar. **Por confirmar en las gafas.**

- **El ancla del mundo, puesta en la configuración, cierra la sesión de VR** (confirmado por el usuario: al quitarla, «ahora
  sí entra»). Con `features.anchors` y `sceneUnderstanding` en `iwsdk.config.json` (el ancla persistente de los aparatos de
  Barras, PR 127), en las Quest 3 la sesión se cerraba sola al segundo de entrar, en todos los modos: un solo fotograma,
  ninguno más y «al salir de la VR», sin ningún error apuntado (diagnóstico del usuario del 25/11; en el emulador no pasa).
  Así, IWSDK pide `anchors` en todas las sesiones y `SceneUnderstandingSystem` crea su ancla (`frame.createAnchor`) en el
  primer fotograma, se juegue a lo que se juegue. Arreglo mínimo (PR 131, **por confirmar en las gafas**): el ancla sale de
  la configuración y vuelve como ajuste, «Barras: recordar el sitio en la habitación» (`barsAnchor`, *en pruebas*, apagado
  de serie), en `src/modes/bars/room-anchor.ts`: apagado, ni se pide `anchors` ni se registra el sistema (todo como en el
  PR 130); encendido, `anchors` se añade a lo que pide IWSDK al entrar (como el seguimiento del cuerpo) y el sistema de
  IWSDK se registra **parado**: `BarsSystem.stepAnchor` lo echa a andar solo en Barras y con la sesión asentada (3 s). Va
  vigilado (`anchor-guard.ts`, `reparenaxr-anchor-try`): antes de cada paso (entrar con las anclas pedidas; crear o
  recuperar el ancla) se apunta, y se borra cuando la sesión lo aguanta; si al volver a entrar el apunte sigue ahí, el
  ajuste se apaga solo y la página lo cuenta. Cada paso sale en el diagnóstico (`ancla: …`): si vuelve a cerrarse, dirá en
  cuál (pedir la característica, recuperar la guardada o crearla) y habrá que hacer ese paso de otra forma.

*(Desde el PR 31, los menús son los de RepArena y no usan `PokeInteractable` ni los paneles de UIKitML: los apaños de abajo
para el toque, la mano que atraviesa y la letra se quedan apuntados por si se vuelve a lo de IWSDK.)*

Los que se han encontrado en la versión que usamos (`@iwsdk/core` 1.1.0-rc.2) y cómo se sortean. Si una versión nueva los
arregla, se quita el apaño.

- **Pulsar con el dedo** (`PokeInteractable` y su punto de toque): pulsa al acercarse a 2 cm **por cualquier lado** (también
  desde detrás o por debajo del panel: al mover las manos cerca del menú se pulsaban teclas solas) y solo cuenta si se suelta
  en menos de 0,8 s sobre la misma tecla. Apaño (PR 27): su pulsación con el dedo se apaga (`clickThresholdMs`; la del rayo, con
  la pinza, sigue) y la hace `src/ui/solid-keys.ts` con las teclas medidas en cada panel (las que escuchan la pulsación; los
  elementos de UIKit están «invisibles» para Three: se mira `isVisible`), solo con el dedo que llega por delante. Cada tecla
  atiende una pulsación cada vez (`onPress`, `src/ui/press.ts`).
- **El rayo de apuntar no lleva cámara y rompe con los sprites** (visto con el navegador de las Quest 157, el 22/11/2026): el
  rayo de IWSDK (pmndrs/pointer-events) busca lo que toca con un `Raycaster` sin `camera`; el `Sprite` de Three la necesita,
  avisa («Raycaster.camera needs to be set…») y lanza un error. En pleno fotograma, ese error paraba el bucle de dibujo de Three
  (pide el fotograma siguiente después de pintar) y la imagen se quedaba congelada al entrar en VR, en cuanto el rayo pasaba por
  el destello que señala el botón MENÚ de la muñeca. Apaño: `src/input/sprite-ray.ts` (sin cámara, el rayo no toca sprites:
  ninguno es una tecla). Y, para cualquier otro error, `src/core/guard.ts`: cada sistema y el pintado van protegidos, el error
  se apunta en el diagnóstico («ERROR en …», con dónde pasó) y el juego sigue.
- **La mano «aplastada» del navegador de las Quest 157** (no es de IWSDK, pero va aquí con lo demás de la entrada): al perder
  de vista una mano, a veces sigue mandándola con sus 25 articulaciones en el mismo punto, delante de la cara. Se pintaba un
  muñón (el guante aplastado o la mano de IWSDK, con el destello rosa del botón MENÚ encima) y contaba como un pellizco
  continuo. Apaño: `src/input/hand-collapse.ts` (con la muñeca y las puntas del índice y del meñique a menos de 2 cm, la mano
  se toma por perdida; `COLLAPSE` esconde también la mano de IWSDK, `skinShown`).
- **IWSDK vuelve a enseñar su mano en cada fotograma** (pone `model.visible`): para esconderla bajo los guantes, se esconde su
  piel por dentro, y solo mientras se pinta el guante de ese lado (`GLOVE_ON`).
- **Los dibujos que cambian se suben con la imagen de las gafas abierta.** Con las dos vistas a la vez (multiview, en las
  Quest), su Three (super-three 0.185) no sube las texturas mientras pinta: las aparca y IWSDK las sube justo después de
  pintar (`runtime/deferred-texture-uploads.js`), cuando la imagen aún no se ha entregado. Con un deslizador que se repintaba en
  cada paso, el menú perdía trozos y se veía el fondo a través. Apaño (PR 33): `src/style/tex-upload.ts` sube los lienzos e
  imágenes marcados al empezar el fotograma siguiente, antes de borrar la imagen (así la cola de IWSDK llega vacía).
- **La mano desnuda es un fantasma** (`AnimatedHand`: transparente por dentro, con un borde blanco); en las gafas se veía a
  través de ella. No es un fallo, es su diseño; aquí se cambia por una opaca (`src/input/skin-hand.ts`) o por los guantes.
- **Su mano solo se apoya en las teclas mientras pulsa** (`getTouchSurfaceVisualOffset`): fuera de una tecla, o en el fondo del
  panel, el dedo lo atravesaba. Se completa con lo mismo de IWSDK (`applyVisualOffsetWorld`) en `src/ui/solid-keys.ts`.
- **La mano que agarra el mando** (`AnimatedControllerHand`, para «Mandos como manos») no funciona tal cual: recibe los
  datos en otro orden del que le pasa IWSDK (cogía la escena entera y fallaba al crearse), le carga el modelo del mando en
  vez del de la mano, compartiría el modelo con la mano desnuda y, si una imagen tarda más de 0,1 s, los dedos se le
  disparan (planos blancos enormes y luego la mano desaparece). Apaño: `src/input/controller-hand.ts`.
- **El toque del dedo ilumina desde 20 cm** (el puntero de toque, `hoverRadius`): con la mano a esa distancia del menú
  iluminaba la tecla más cercana a la punta del dedo aunque el rayo señalara otra (el «puntero invisible» que veía el
  usuario). Apaño (PR 28): su radio baja a 3 cm (`src/ui/solid-keys.ts`), lo justo para cuando el dedo ya va a tocar.
- **UIKit no encoge la letra**: una palabra más ancha que su botón se sale y pisa a las vecinas. Apaño (PR 28): `src/ui/fit.ts`
  la ajusta en los paneles que se ven (`FitTextSystem`, `src/ui/fit-text.ts`), como RepArena al pintar cada tecla.
- **El sonido suelto** (`AudioUtils.createOneShot`) no se coloca donde se le dice ni se borra al acabar. Apaño: cada sonido
  tiene unas pocas fuentes fijas que se colocan al tocarlas (`src/audio/sound.ts`).
- **AudioSource no cambia el tono**: se les pone a sus voces (`AudioPool`, que IWSDK deja usar para casos así).
- **Fuera de la VR, el sonido no se abre** (IWSDK solo lo abre al entrar): en el ordenador, con el primer toque o tecla.
