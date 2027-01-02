# RepArena XR — léelo primero

Juego de ejercicio físico para **Meta Quest 3**, en el navegador de las gafas, hecho con el Immersive Web SDK de Meta
(IWSDK). Cada repetición bien hecha es un disparo; el objetivo es **hacer ejercicio**: cada mecánica tiene que pedir
movimiento real del cuerpo, no solo de los dedos.

- **Antes de nada**, lee [`MIGRACION.md`](MIGRACION.md) (el plan, en qué PR vamos, cómo se trabaja y cómo se prueba) y
  [`docs/REGLAS.md`](docs/REGLAS.md) (las reglas de diseño que ha fijado el usuario: no se cambian sin preguntarle).
- **RepArena XR es el único juego** (decidido por el usuario). El antiguo (RepArena) ya no se consulta: ni se lee su
  repositorio, ni se porta nada de él, ni se compara con él, aunque lo pida un comentario del código, un plan o una nota
  vieja. Lo que vale es lo que hace hoy RepArena XR y lo que dice `docs/REGLAS.md`. Donde el código o los documentos dicen
  «como en RepArena» o citan sus archivos (`src/70_game.js`…), es historia: de dónde salió cada cosa. Las claves del
  navegador `reparena3-*` **no** son restos: guardan los ajustes y el progreso del usuario; no se les cambia el nombre ni el
  formato.
- Con el usuario, en **español**; también los textos del juego, los comentarios del código, los commits y los PR. El
  usuario no programa: explícale los cambios por lo que se ve y se siente en las gafas, no por el código.
- Cuando algo sea ambiguo o haya varias formas razonables de hacerlo, dale propuestas (o modelos visuales) y deja que
  elija. Cuando pregunte «¿entiendes lo que te digo?», resúmele lo que has entendido.
- **Lo que resuelve IWSDK, como lo resuelve IWSDK** (lo pidió el usuario: primarán siempre las soluciones de IWSDK de
  serie): si IWSDK hace algo de forma distinta a como lo hacía RepArena (leer y pintar las manos y los mandos —RepArena, en
  el curl con barra, a veces disparaba rayos al azar porque detectaba mal las manos—, los movimientos del cuerpo, la física
  de pulsar los menús, el pellizco, los rayos de apuntar, la física, las letras…, y también cómo se pintan las estructuras,
  las formas y los elementos de la escena: compuertas, armas… o las piezas para hacerlas, como sus objetos de escena, el
  JSON de la escena, su entorno, luces y sombras y sus habilidades `iwsdk-*`), se usa su solución de serie. IWSDK prima en
  todas las soluciones; lo que no trae (la lógica del juego) se hace aquí. Si en las gafas un problema vuelve, se busca
  primero lo que ofrezca IWSDK y, si no hay nada, se le proponen soluciones al usuario; si la solución de IWSDK tiene un
  fallo, se arregla lo mínimo y se apunta en `MIGRACION.md` › Fallos de IWSDK. **Excepción (PR 30,
  decidida por el usuario: opción B): las manos y los menús son los de RepArena enteros** (IWSDK no especifica cómo deben
  comportarse y lo de serie iba peor).

## Dónde está cada cosa

| Ruta | Qué es |
| --- | --- |
| `src/index.ts` | Arranca el mundo y registra los sistemas (detrás de la física: leen las posiciones ya calculadas) |
| `src/assets.ts`, `src/components.ts`, `src/scene-assets/` | Los catálogos de IWSDK: recursos, componentes y objetos hechos en código |
| `src/core/` | Lo común: el estado compartido de la partida y los ajustes (los de RepArena: esquema, guardado, rangos) |
| `src/input/` | Manos, mandos y gestos, como en RepArena (opción B del usuario): leídos en `hands` y `head` (`hand-system.ts`), su suavizado, la mano perdida y el filtro `HF` (`hand-filter.ts`), y la sacudida, la mirada y el puñetazo, con pruebas |
| `src/exercise/` | Los detectores de repeticiones (`StandingDetector`: los de pie): lógica pura (sin IWSDK), con pruebas y comparados con RepArena |
| `src/combat/` | El modo Combate: la partida, los enemigos, las compuertas, los efectos y sus componentes |
| `src/style/` | El estilo Cómic: sombreado, contornos de tinta y efectos (se aplica solo a lo que aparece en la escena); la luz de la hora, el viento, las sombras y el dibujo de la roca, la madera y las hojas |
| `src/ui/` | Paneles y letras |
| `src/audio/` | El sonido: el de IWSDK (AudioSource) con los efectos de RepArena (`SND`), el catálogo por nombre y lo que se oye de fondo en cada sitio (`ambience.ts`) |
| `sounds/` | Los sonidos: los del usuario (por nombre, ver su `LEEME.md`) y los de serie (`de-serie/`; créditos en `CREDITOS.md`) |
| `tools/sonidos/` | Las recetas de los sonidos de serie (Python; su `LEEME.md`) |
| `public/` | Escena (`scenes/`), paneles (`ui/`), modelos, letras y manos (cada carpeta con su `LEEME.md` y licencia) |
| `tests/unit/` | Pruebas de la lógica pura (Vitest: `npm test`) |
| `tests/e2e/` | La partida simulada en un navegador sin gafas (`npm run test:e2e`) |

Los demás modos, en `src/modes/<modo>/` (Flow, solo de RepArena XR: `src/modes/flow/`, Bastones —`bat.ts`; la coreografía, `batChart` con `BAT_FOCUS` y `batPlan`, y `flow-system.ts` la tiene enganchada a la canción con `follow`— y Taichí —`tai.ts`—, lógica pura, con lo que se ve en `flow-look.ts` y `ribbon-look.ts` y su sistema, `flow-system.ts`, al ritmo de `BEAT`; Barras: la aventura en la cuerda del remo invertido, con `barRope`, en `rope.ts` —lógica pura: `RopeCourse` (un solo cable del valle a la cima, el terreno y el agua: el río, el lago, las cascadas y sus arroyos; otra montaña con cada semilla, que `BarsSystem` sortea con «Entorno distinto en cada partida»), `RopeRun`, `ropeDecoPuts`— y `rope-scene.ts`, con su agua en `rope-water.ts`; sus retos y premios, `rope-trials.ts` y `rope-trials-look.ts` (los de bichos —murciélagos, cangrejo, tirador y abeja— y el turbo, `rope-foes-look.ts`); las zonas de su montaña (valle, bosque, garganta y cima), `rope-worlds.ts`; sus jefes, `rope-boss.ts` (`ropeBosses`: uno en cada zona y el dragón) con `rope-boss-look.ts` (el dragón) y `rope-mini-look.ts` (los del cable), plan en `docs/PLAN-BARRAS-CUERDA.md`; el parapente del remo invertido sobre el mapa, `para.ts` (lógica pura: el piloto y las térmicas), `para-flight.ts`, que pilota el mapa de la Travesía por `MAPPILOT`, y `para-look.ts` (la vela y sus líneas); el mapa se inclina a tu mirada con `barParaTilt` (`MAPPILOT.pitch`); el combate en las islas del cielo (`barPara` = 'sky': voladores que esquivar y disparos con el remo), `sky-fight.ts` (lógica pura) y `sky-scene.ts` (lo que se ve; el dragón oriental, `serpent-look.ts`, con su espinazo en `serpent-spine.ts`, puro; las sombras de las islas y los dibujos de las nubes sueltas, `sky-shade.ts`); las espadas de Combate, `src/combat/sword-logic.ts` (pura) y `swords.ts`, y los puños, `fistsOn`; los aparatos se colocan al colgarte, cada vez, donde están tus manos (`GripFix`, `place.ts`; sin verlas, el sitio guardado: `BarsSystem.stepGuardian`, `equip.ts`); Arcos: `arcs-system.ts` pinta lo que la lógica de `arc.ts`/`patterns.ts`/`state.ts` decide; las cuchillas, solo de RepArena XR, en `blades.ts` (se añaden a la cola con `bladeMix`, sin tocar la de RepArena) y sus hojas en `blade-look.ts`; los retos nuevos de pie (el techo, el orbe alto, los biombos en tercios —van a por tu tercio: `aim`, y en fila `follow` con el de delante— y el eslalon; el hueco que se mueve, `ArcObsCore.setSlide`), en `stand-plus.ts` (`standMix`, tras `bladeMix`) y `stand-plus-look.ts`; los orbes se cogen también con los dedos y con el retraso de las gafas (`reachTouch` con `ArcHands.pts`, que llena `ArcsSystem.handsNow`); lo que llevas rato sin hacer (apartarte, bajar hondo, saltar) y el ritmo de oleada en oleada, `src/core/adapt.ts` (`ArcsSystem.fit` y `paceK`; en la Travesía, `PlatEnv.favor` → `CourseEnv.favor`); Arcos con abdominales (tumbado, medio tumbado y sentado: la viga, la ola, el inclinado, el túnel y los toques), solo de RepArena XR, en `abs.ts` (lógica pura: `AbsCore`, `AbsBody`, `buildAbsWave`), con su cola aparte en `ArcsSystem` (`spawnAbs`), y lo que los hace más dinámicos (el ritmo con la racha, el jefe, los bichos con el rayo de la mano, la serpiente, el escudo y el remo) en `abs-plus.ts` (lógica pura; lo que subes lo mide `SitCal` antes de empezar) y `abs-plus-look.ts` (la onda del explosivo, `blast`); por dónde pasar la cabeza, la cabeza fantasma (`ghost-head.ts`, `ArcsSystem.frameFor`); qué hacer ante cada reto, a tu izquierda, y la mano I/D de las frutas, `abs-hints.ts` (puro) y `abs-hints-look.ts`; el río, `river-look.ts` (su cielo, el del bosque: `Scenery.open`), sus orillas y sus lomas, `river-bank.ts`, y su agua, `river-water.ts`; lo que se endurece con la dificultad, `arxHard`; la fiebre, un rato (`arxFeverStep`, `arcFeverSecs`; en ella se acorta la espera, `arxWait`); qué modos y ejercicios se pueden jugar, `src/core/playable.ts`; los metros, `dist` en el historial); Spotify, el compás, la sincronización y el pulsómetro, en `src/services/` (los crea `hub.ts`; el pulso del juego, `src/core/beat-hub.ts`; las pantallas del menú, `HOOKS.openScreen` con las filas de `openMenu` (`src/ui/ra/menu-core.ts`)). La
tabla de `README.md` dice qué hace cada archivo.

## Cómo está hecho

- TypeScript estricto. Comentarios cortos en español que explican el porqué. Nada de crear objetos en `update()`.
- La lógica que no necesita IWSDK (detectores, ajustes, carrera…) va en módulos aparte, sin importar `@iwsdk/core`, y
  con pruebas en `tests/unit`. Si necesita cálculo en 3D (`Vector3`, `Quaternion`), lo importa de `'three'`: es el mismo
  paquete que reexporta `@iwsdk/core` (super-three, uno solo en `node_modules`) y así se prueba sin arrancar IWSDK.
- **Manos y mandos**: el juego lee `hands.left/right` y `head` (`src/input/hand-model.ts`): si se ve, la muñeca, las 25
  articulaciones (tal como las dan las gafas), el pellizco, el gatillo, el agarre, el rayo de apuntar y si el mando va
  como una mano (`virt`). Cuál de las dos cosas lleva cada mano —desnuda o con mando— lo decide `pickSources`
  (`src/input/sources.ts`, sobre `SidePick` de `source-pick.ts`, puro), no IWSDK, que se quedaba con la última de la lista. Los llena `HandSystem` (`src/input/hand-system.ts`, justo detrás de la entrada de IWSDK) en cada
  fotograma, como RepArena (`src/input/hand-filter.ts`): lo que se pinta y pulsa menús va con la mano suavizada (`J.s`,
  `J.sq`, `tipS`); una mano calculada al perderla (`h.est`) no se pinta ni pulsa; `h.back`, el fotograma en que reaparece. La vibración, con `haptic(lado, fuerza, ms)`. Los mandos que se ven son los de IWSDK; las manos desnudas, los guantes de
  RepArena (`GloveSystem`) o la mano de IWSDK opaca (`SkinHand`), según «Manos que se ven»; la que agarra el mando, la de IWSDK
  opaca. La mano que se ve se apoya en los paneles (`HOLD`, `src/ui/ra/poke.ts`): lo que pinte manos nuevas, que lo sume.
- **Travesía de plataformas** (`src/modes/trek/plat/`, plan en `docs/PLAN-TRAVESIA-PLATAFORMAS.md`): el paisaje de los lados sale de la semilla de la partida (`setScape`, `daily.ts`: con «Entorno distinto», otra cada vez; la ruta del día, la de la fecha, y `PlatEnv.reseed` da a cada tramo su azar; lo nuevo de paisaje que use azar, con `scaped`); el recorrido viene hacia
  ti a fuerza de repeticiones (el impulso es el `Trek` de `path.ts`). La
  lógica pura decide (`Runner`, `buildCourse`, `BodyMoves`) y devuelve sucesos (`PlatEv`) que `TrekSystem` aplica en orden;
  cada pieza es un `Piece` y lo que se ve de ella sale de `pieces.ts` (modelos de los kits ya cargados: `kitParts`). Fluidas
  (se pasan sin parar, también el hueco, que se salta en marcha: el avance nunca se para ante un obstáculo, pedido del
  usuario; fallar frena a la mitad y rompe la racha, sin vidas, y nunca se cae) y el cofre (el único paso: el mundo frena suave, `HALT_BRAKE`,
  hasta 1 m). El túnel se pasa en plancha con la inercia (`BodyMoves.plank`; echado, los avisos van al suelo: `VIEW.prone`);
  la plataforma alta, con un supersalto (sentadilla honda, `deepT`, y salto; `Runner.lev`, el suelo bajo los pies), y se
  baja sola; el burpee, un túnel y su plataforma (`Piece.burpee`). Las frutas (`fruit`, modelos de `frutas.glb`) llenan
  la energía (`Runner.energy`); llena, supervelocidad (`superT`). Los enemigos (PR D) son piezas: la seta (`foe`, se pisa) y el
  cangrejo (`side`, a un lado), el picado (`dive`) y la calavera (`skull`) llegan andando (`Piece.walk`, `WALKERS`: se juzgan en `at + walk`); el cíclope (`quake`) y el demonio (`fire`), a un lado, atacan al acercarte; en el último tramo de cada mundo, el jefe (`boss`, `Runner.fight`) y los pinta `TrekSystem` animados
  (`FOE_POOL` de cada uno, reutilizados); cada tramo, su paisaje (`setBiome`, `decoPuts(…, biome)`); los mundos (`worlds.ts`: cada «Tramos por mundo», `trekWorld`,
  otro suelo, paisajes, retos y jefe; se pasa por un portal tras el cofre, `PORTAL_AT`, y `Runner.world` avisa con el suceso
  `world`; el risco, `cliffFloorPuts`/`cliffDecoPuts` y el mar de nubes, `cloud-sea.ts`; las islas, `skyFloorPuts`/`skyDecoPuts`, con los
  islotes que suben y bajan, `bobY`, y los que se hunden: el suelo que se mueve lleva `Put.seg` y lo mueve `TrekSystem.islandY`;
  la costa, `coastFloorPuts`/`coastDecoPuts`, el mar, `sea.ts`, los cañonazos, `cannon`, y los piratas, `isPirate`: el picado
  con `n` 2 o 3 y el de un lado con `n` 1; sus animaciones, con el nombre de los monstruitos, `CLIP_ALIAS`); en plancha, con «Flexiones» (`Runner.prone`;
  la suave, `trekAuto`: `Runner.auto`), `BodyMoves.prone` lee lo mismo de otra forma (abajo, agacharse; explosiva, saltar; dos,
  supersalto; escorarse, a un lado; adelante, el acelerón, `dashT`), y los movimientos de brazos de plancha (`ARMS_KINDS`,
  `proneExtra`, `Runner.judgeArms`: la ola, de canto con `env.head.roll`, las muñecas y trepar) y **volando** (`trekFly`: el
  planeador `Glider` de `fly.ts`, su centro fijo `FlyBody`, la línea de las manos `HandLine` (adelante acelera, atrás frena), los mandos de altura `flyModel` (de serie, como un ave: `plat/wing.ts`, `Wing` y `Lift`, que comparten el recorrido y el mapa) y el asistente de calibración de los mandos (`MoveCal`, `src/core/move-cal.ts`, con los movimientos de cada vuelo: `plank-cal.ts`, `map/stand-cal.ts` y `bars/para-cal.ts`; `Runner.calStep`: antes del primer tramo, con el mundo esperando, `TrekSystem.holding`); `Runner.flyStep`/`judgeFly`, `CourseEnv.fly`, `FLY_KINDS`, `FLY_GAP`; sin cofres ni aterrizar, el portal de cada tramo (`gate`, `Runner.judgeGate`, `flyGate`); los voladores enemigos y el rayo al levantar un brazo, `plat/fly-foes.ts` (`FlyFoes`, `ArmShot`; `Runner.ffStep`) y `fly-foes-look.ts`, con el dragón oriental de jefe; el mundo baja `Runner.flyAlt` y se desplaza `uShift`; lo que se ve, `fly-look.ts`; la caja negra, `src/core/flybox.ts`; plan, `docs/PLAN-VUELO.md`; **sobre el mapa**, `src/modes/trek/map/` con `Runner.mapMode`: vuelo libre (sin tramos: el corredor no avanza) sobre los mapas 3D de Google por Cesium ion con `3d-tiles-renderer`, que IWSDK no trae; el mapa tiene +x al oeste y +z al norte; solo cielo y mapa, `MAPVIEW`; se sale de una ciudad (con aros), del lugar del jugador (`map-place.ts`) o de donde lo dejó (`mapStart`); lo que le pasa al cargar, en su registro, `mapLog` (`reparenaxr-maplog`), que enseñan la página y el diagnóstico; para que se vea antes, `map/map-load.ts` (el boceto, la alfombra, el menú: `MapSystem.warm`, que lo deja listo o lo suelta con `release`); de pie, con sentadillas o zancadas y `standFly`, lo pilota `StandPilot` (`map/stand-pilot.ts`, `Runner.standMap`) y el rayo es la sacudida de Combate contra `TrekSystem.ffTargets`); en zancada (`Runner.lunge`, la estática con `trekAuto`),
  lo de pie con el lado más corto y el acelerón, sin túneles (`CourseEnv.skip`), y el aviso de cambio de pierna cada
  `trekLegReps` (`legSwap`; el detector no lo dice en la Travesía: `StandCfg.legSay`); el cofre da llave y gema
  y lo lejos que llegaste, en `reparenaxr-trekghost`. Su dificultad por rango (separación, huecos, vigas, plataformas, túneles y
  paso de los enemigos: los ajustes `plat*`, `xr: true`) sale de `RANK_VALS_XR` (`src/core/catalog.ts`) y de la tabla del
  desarrollador; `buildCourse` la recibe en `CourseEnv.tune` (`platTune`). Un ajuste solo de RepArena XR que mande el rango,
  ahí (no en `RANK_VALS`, que es de las dos versiones). Cada salto se nota (el mundo baja `JUMP_LIFT` bajo los pies) y en el aire llevas tu inercia. Las reglas de separación (`minGap`) las comprueba `plat-course.test.ts`; los guiones
  de cabeza, `plat-runner.test.ts` con `plat-sim.ts`. Todo con instancias y sin crear objetos en cada fotograma.
- **Datos**: lo del usuario (ajustes, historial, carrera, rangos…) está en el navegador con claves `reparena3-*`: no se les
  cambia el nombre ni el formato. Lo nuevo, con `reparenaxr-*` (un ajuste nuevo lleva `xr: true` en el esquema y se guarda en
  `reparenaxr-settings`).
- **Ajustes**: se leen con `num`, `str` u `on` (`src/core/values.ts`), con `dv` si les afecta la dificultad creciente, y
  se cambian solo con `setSetting` (`src/core/settings.ts`). `initSettings()` se llama una vez al arrancar.
- **Ejercicios**: el detector (`StandingDetector`, `src/exercise/standing.ts`) recibe la cabeza y las manos tal como las da
  IWSDK y devuelve sucesos (`charge`, `power`, `rep`, `partial`, `top`, `say`); la partida (`src/combat/game.ts`) les pone
  la bola, el sonido, el rayo y los avisos. Lo que se hace mal (los `partial` y los `say` naranjas, `WARN_COL`) sale además
  en grande en el suelo (`floorWarn`). Lo que pide cada ejercicio (`StandCfg`) se lee de los ajustes al empezar cada
  oleada. El curl con un brazo cada vez (`StandCfg.alt`, «Curl: un brazo cada vez»): el detector solo mueve el brazo que toca
  (`alt`), avisa con el suceso `swap` y la partida lo enseña (`armSwap`, `idleText`). Un ejercicio nuevo: su paso en el detector, su prueba de movimientos en
  `tests/unit/exercises.test.ts` y sus líneas en `src/exercise/how.ts`. Los de suelo y sentado, en `FloorDetector`
  (`src/exercise/floor.ts`, misma forma); los que se pueden elegir, en `PLAY_EX` (`src/ui/fields.ts`).
- Los campos de un componente con `min` no admiten valores por debajo: `setValue` lanza un error y para el sistema
  entero (pasó con la vida de los zombis).
- La física (Havok) manda en la posición de los cuerpos dinámicos y cinemáticos: no se mueven escribiendo en su
  `object3D` (se pisa en cada paso). Los zombis se mueven pidiendo velocidad (`PhysicsManipulation`); la bola y tu
  cuerpo, teletransportándolos (`setBodyTransform`). Una `PhysicsManipulation` con todo a cero significa «no cambies».
- **Menús** (los de RepArena enteros, opción B del usuario: `src/ui/ra/`): cada menú es una lista de filas (`Row`: título,
  texto, dibujo, botones, pestañas, fichas, opciones, ajustes del esquema o columnas en cajas) que pinta `openMenu`
  (`menu-core.ts`) en una bandeja de 90 cm con teclas planas (`btn.ts`). Se pulsan con el dedo de cualquier mano (`poke.ts`:
  sólidas, pegadas, con imán y retirar el dedo) y con el rayo de IWSDK y la pinza o el gatillo (`RayInteractable` en el grupo
  de los menús; con imán, `RAY_KEEP`, y la tecla de antes del pellizco, `RAY_PINCH`). En las gafas, el **menú grande** (modelo A
  del usuario): fijo en la habitación a «Distancia del menú grande» (`farAnchor`, `UI.far`; `farRecall` lo trae delante),
  escalado (`farScale`), para el principal, Opciones, las pantallas, la pausa y el resumen; de la muñeca (`NEAR_KINDS`) solo
  las cartas y la **tira rápida** (`quickMenu`, tipo `quick`: el botón MENÚ en plena ronda; en plancha, `low`, en el suelo); el
  asistente del vuelo, en el suelo (`low`). Las fichas de los ejercicios, con sus dos momentos (`ex-cards.ts`, `public/cortinillas/fichas`). Los
  ajustes de cada modo y ejercicio se recuerdan solos (`comboSave`/`comboLoad`, en `reparena3-combos` los de RepArena y en
  `reparenaxr-combos` los de RepArena XR y la Travesía: `comboKeysXr`). Los menús concretos, en `menus.ts` (`lobbyMenu`,
  `optionsMenu`, `pauseMenu`, `endMenu`, `perkMenu`, `quickMenu`); lo que pasa
  en cada fotograma, en `RaMenuSystem` (`menu-system.ts`). La partida y el menú se avisan con `HOOKS.startRound`,
  `HOOKS.showMenu`, `HOOKS.hideMenu`, `HOOKS.showSummary`, `HOOKS.pause`/`resume`, `HOOKS.perksOpen`/`perksClose` y
  `HOOKS.openScreen` (una pantalla de filas: la música, pasar datos…); `GAME.menu` dice cuál se ve (en pausa, `GAME.paused`
  para a todos). Un panel de menú nuevo, con su `menuOccluder` y sus texturas subidas al hacerlo (`upTex`). La bandeja es de
  formas de color liso (`plate`, `ring`) y sus textos, dibujos guardados (`cachedQuad`; la reserva, `TexKeep`, `tex-keep.ts`, pura; se
  sueltan con `keyFree`): rehacer un menú no pinta ni sube nada;
  las teclas, sin relieve (modelo A del usuario), no crean lienzo si no se pintan (`lazyPanel`). Con un menú abierto en las
  gafas, `LITE.on` aligera la escena (sin bosque ni enemigos). Lo que cambia en
  Spotify lo reparte `spSync` (`HOOKS.spChanged`): pone al día sin rehacer el menú si no cambia lo que enseña (`musicSig`).
- **Enemigos**: cada uno sale de su fila en `FOE_DEF` (`src/combat/foes.ts`: su modelo del catálogo, tamaño, nombres de sus
  animaciones —`idle`, `walk`, `run`, `attack`, `hit`, `death`, `dance`—, cuándo empieza y llega su golpe, su voz); su
  resistencia y su fuerza, de `devFoe` (la tabla del desarrollador). Uno nuevo: su fila, su modelo en `src/assets.ts`
  (`foe(...)`, que IWSDK carga después de arrancar) y en `public/models/` con su licencia, y su retrato en
  `public/retratos/`. Los que salen del suelo (los esqueletos de KayKit, `public/models/kaykit/`) llevan `rise` en su fila: aparecen delante, sin compuerta, y no se mueven hasta acabar su animación (`FoeRuntime.riseT`). Los robots llevan `machine` en su fila (chispas, sonido de chapa y humo al herirlos) y sus propios gestos. La prueba `tests/unit/foes.test.ts` comprueba que sus animaciones están en el modelo. Los voladores, con `fly` en su
  fila: los saca `FlyerSystem` (`src/combat/flyers.ts`) con su vuelo (`Flight`, `src/combat/flight.ts`, de RepArena) y su
  número en `FLYER_KIND`; en el press de pecho (boca arriba) bajan del cielo en vez de salir por las compuertas (`skyFoes`, `skySpawn`, `Flight.toSky`: lo de encima de la cara queda libre; la bola, los avisos y el marcador van hacia los pies); sin cuerpo de física mientras vuelan; su vuelo es el suave (sin bandazos: `wander` y `turnCap`). Los blancos (`EnemySystem.targets`) son de todos. Los de élite y el jefe errante (`src/combat/elite.ts`: `spiceWave` tras `buildWave`, sin tocar la de RepArena) llevan `elite`/`roam` en su `WaveSpec`; `EnemySystem.spawn(…, elite)` les pone su fila (`eliteDef`), su aro y su escudo.
  Los de tierra andan con su marcha (`Gait`, `src/combat/gait.ts`: forma de moverse, velocidades, amenaza y esquivas, de
  RepArena) pidiendo velocidad a la física (que les quita un poco en cada paso por el rozamiento: `GRIP` y `DAMP` se lo devuelven, o llegan tarde); su reloj de gestos va a su `pace`; sin contorno de tinta, `noInk` en su fila.
- **El aspecto de los enemigos se cambia en su taller, no a mano** (`tests/enemigos-glb.mjs` y `tests/enemigos/`): parte de los modelos originales
  (en el historial: el commit `BASE`), los esculpe y hornea en cada vértice lo que lee la piel (`_HIDE`: huecos, relieve, grosor y de qué es;
  `COLOR_0`, el tinte), sus gestos y una malla de lejos, y escribe `public/models/`. `node tests/enemigos-glb.mjs [nombre…]`; luego, sus retratos
  (`node tests/retratos-xr.mjs [nombre…]`). El material se llama `piel:<especie>`: el cómic, al verlo, le pone la piel (`hideInto`,
  `src/style/hide.ts`) y el cuerpo vivo (`embody`, `src/style/flesh.ts`), que mueve `FleshSystem` detrás de todos los modos. A quien los saca
  le toca decirle qué hace (`Flesh.act`, `rage`, `wounds`, `roar()`, `hit()`) y preguntarle dónde tiene la boca o las manos (`muzzle()`, `hands()`),
  no moverle los huesos. Sus piernas, `src/style/feet.ts` (`Feet`): clava el pie apoyado; si a uno lo lleva un suelo que se mueve, díselo en
  `Flesh.ground` (si no, no pisa) y, en una voltereta, `grip = false`. Un esqueleto nuevo con piernas: sus nombres, en `LEGS`. Al quitar uno para siempre, `freeBones`: su tabla de huesos ocupa sitio en la tarjeta gráfica.
- **Las frutas y la cabeza fantasma tienen también su taller**: `node tests/frutas-glb.mjs` (la forma, en `tests/frutas/frutas.mjs`; escribe
  `frutas.glb` y su textura) y `node tests/cabeza-glb.mjs <assets de ara3d-data>` (MakeHuman). Cada fruta es un nodo con su nombre, de una
  sola malla, con `lejos` colgando; `kitParts('food')` da las dos con el mismo material, `fruitSkin()` (`src/style/fruit-skin.ts`: la piel de
  cada una, por `FRUIT_TYPE`), compilado en el menú para todos los modos (`FleshSystem`). **El contorno de tinta** se puede afinar por
  vértice: su grosor es el largo de `aOutN` (en las frutas, de 0,3 a 0,6; en lo demás, 1). La cabeza (`ghost-head.ts`; su parpadeo,
  `ghost-pulse.ts`, puro) son dos dibujos de la misma malla, el primero solo la profundidad.
- **Ningún enemigo se atraviesa a sí mismo** (pedido del usuario): si tocas un gesto o un cuerpo, `node tests/enemigos/roce.mjs modelo.glb` (cuánto de
  cada brazo, pata o arma queda dentro del cuerpo) y `tests/unit/foe-selfhit.test.ts`.
- **Ni se te mete en la cara**: cuánto puede acercarse el cuerpo al pegar lo dice `EnemySystem.room()` (la cara y el hocico, `FACE`; las manos y los
  codos, `PALM`, con `Flesh.arms`); los voladores, `FlyerKind.jaws`; lo que pasa rozándote, `skim` y `standOff` (`src/combat/skim.ts`). El que se
  inclina para pegar lleva consigo su centro (`FoeTarget.lean`): los puños, los tajos y la diana van a donde se ve el cuerpo.
- **El genio de los de tierra** (`src/combat/drama.ts`, puro): la furia (`Temper`), el amago (`Feint`), el acecho (`Prowl`), la cojera (`limpAt`),
  el golpe (`pickBlow`, `lungeAt`) y las pisadas. En el aire, `Poise` (`flight.ts`).
  «Tiempo llegada» es lo que tardan de verdad en llegar: `gaitPlan` descuenta el túnel (`TUNNEL`) y el rozamiento. Lo que se ve al derribar a un
  volador (la voltereta, el golpe contra el suelo y cómo queda tendido), `sprawl` en `flyers.ts`; la física solo dice dónde.
- **Enemigos fuera de las compuertas**: con `Mob` (`src/combat/mob.ts`) y, si vuelan, `Winged` (`src/combat/winged.ts`): el modelo, sus gestos, su voz
  (`SND.cry(sitio, quién)`) y su cuerpo vivo, iguales en todos los modos. Hechos en el menú y reutilizados (`warmKeep`). Los de la Travesía a pie,
  `src/modes/trek/trek-foes.ts`; los que esperan a un lado del bosque, en su tablado (`asidePuts`).
- **Oleadas** (`src/combat/waves.ts`, de RepArena): `buildWave` da la cola de cada oleada con los nombres de RepArena
  (`impthrow`, `zombieboss`…); `xrFoe` dice cuál es aquí y si es jefe (`bossDef`). Los puntos y el combo, en `GAME`.
- **Cuándo sale cada uno** (`src/combat/pace.ts`, puro): `PaceMeter` mide lo que tarda de verdad la persona en cada repetición (por
  ejercicio, en `reparenaxr-pace`; cambia entre oleadas), `spawnPlan` reparte la cola en tandas (`WaveSpec.wait`) y `fits` —con
  `GameSystem.roomFor`— no deja salir a nadie mientras no dé tiempo a derribar a los que hay y a él. **En una prueba en la que nadie
  dispara no sale el siguiente**: quita a los que haya (`enemies.clear()`). Con «Segundos entre apariciones» puesto, manda él.
- **La perfecta** se juzga con la repetición **acabada** (`grade`, `OVER` y `ChainDef.quick` en `standing.ts`; `meets` en
  `touch/targets.ts`; `BAR_OVER` y el suceso `better` en `bars/detect.ts`): al pasar justo por lo pedido no se puede haber pasado ya de
  ello. Un ejercicio nuevo, con su prueba de que a buen ritmo sale (`exercises.test.ts`).
- **Las series de Toques** (`src/modes/touch/series.ts`, puro; `TouchSpec.wait/lvl/hold/gold`) y **las figuras de Barras** (`dos`,
  `racimo` y la dorada, en `bars/targets.ts`; su paso, el de la persona: `BarField.pace`): una serie nueva, en `SERIES`, con su respiro.
- **Lo aplazado por el usuario no se ofrece** (`SOON`, `src/core/rules.ts`: pistolas, guardia, cortes de Toques y habitación): sus
  ajustes se esconden con su `cond` y sus reglas dicen que no aunque estén guardados. Al hacer uno, quítalo de ahí.
- **Paneles informativos** (el marcador, `src/ui/board-draw.ts`; el aviso del centro, el breve, el del suelo, la carga, la
  oleada y el logro, `src/ui/info-draw.ts`): lienzos como en RepArena (no UIKit: el texto se salía), que se repintan solo si
  cambia lo que enseñan; cada texto, con `fitFont`.
- **Avisos de la vista** (`ViewSystem`, `src/ui/view-panels.ts`; cómo siguen la mirada, `src/ui/view.ts`; en qué huecos, según la postura
  —`viewPose()`—, `src/ui/view-slots.ts`; el marcador del suelo, `src/ui/board-spot.ts`): siguen la mirada
  sin ladearse nunca; tumbado, en el suelo por delante de la cara; en partida, fijos; sin prueba de profundidad y apartándose de lo
  que viene y de los demás paneles, por su silueta (`Threat.rect`; un panel nuevo que no deban tapar, un `PanelSpot` de `VIEW`; lo que
  llega en un modo, en `VIEW.coming`). Un aviso grande nuevo, con `placeBig`. Lo comprueba `tests/unit/view-pose.test.ts` en cada postura. Lo que pide hacer algo ya va al aviso breve (`message(…, true)`, `HOOKS.say(…, true)`, `HOOKS.toast`); las
  celebraciones, al marcador. El del centro lo llena la partida en `VIEW.center` (calibración, «¡PREPÁRATE!»); la carátula
  del duelo (`HOOKS.duel`, `VIEW.duel`: mientras, la ronda espera). Lo que no es texto (la caricatura, la carátula) se
  pinta en un lienzo (`src/ui/canvas-kit.ts`, con las letras de `public/fonts`). Con un menú abierto, nada de lo de la partida se
  queda encima (en la pausa la partida no corre: lo que haya que esconder, en la rama `GAME.paused` de `GameSystem.update`).
- **Cortinillas** (la pantalla de antes de cada ronda; `ViewSystem.duelDraw`): el dibujo (`public/cortinillas/`, sin letras) lo hace
  `node tests/cortinillas-xr.mjs`; lo que dice, `src/ui/cortinilla-textos.ts` (puro: `cortOf` con un `CortIn`); lo de ahora,
  `src/ui/cortinilla-ahora.ts` (`cortIn`, los ajustes; `cortRound`, los números, contados como en el marcador). Un ajuste nuevo que
  cambie **cómo se hace** un ejercicio, también en `CortIn` y en su texto; un ejercicio o un modo nuevos, con su lámina, su ficha y su
  texto (lo comprueba `tests/unit/cortinilla.test.ts`; los dibujados que no se juegan, en `EX_DRAWN`, `catalog.ts`). Los textos, cortos: a
  30 px como mínimo (el generador avisa).
- **Que algo te dé o se te escape** (`HitEdge`, `src/ui/hit-edge.ts`; `HOOKS.playerHit(fuerza, callado, suave)`): el golpe de un
  enemigo, rojo por los bordes y con su quejido; lo que se te escapa (Toques), ámbar en el filo, sin voz (`suave`). Las dos cuestan
  lo mismo: solo cambia lo que se ve y se oye.
- **Tu progreso** (`src/core/career.ts`; en el juego, `career()` de `src/combat/career-hub.ts`): una meta, un cofre y una racha, más el
  nivel; se guarda en `reparena3-career`. `chest()` solo mira cómo está el cofre (lo usa también la página: que no guarde nada, o la
  sincronización lo tomaría por lo más nuevo); `chestEarn` lo gana y `openChest` (hub) lo abre y pone el color. La partida le pasa cada ronda al
  acabar (`GameSystem.saveRun` → `career().run`) y cada segundo lo que llevas (`recLive`: los récords). La racha, `streakOf` (`days.ts`,
  `REST_DAYS`). La columna HOY, `goalSide` (`menus.ts`), con el cofre como una tecla más del menú (`m.widgets`) y su resplandor en `Menu.tick`. La campaña, escondida (`CAMPAIGN`; `src/core/campaign.ts`:
  `campBegin`, `campEnd`; `HOOKS.campPlay`) pone los ajustes del nivel por encima de los tuyos con `OVERLAY`: no se guardan.
  Colgado de la barra se cuentan segundos (`HOOKS.hangSec` → `GAME.reps`, `RunStats.falls`). **Subir o bajar de rango**: `fitAdd`
  (`src/core/rankfit.ts`, puro; `reparena3-rankfit`, un renglón por modo y ejercicio) desde `GameSystem.rankAsk`; el botón, en `endMenu`
  si hay `Summary.fit`. Al deshacer, `setSetting('rank', …)` devuelve los valores de ese rango.
- **Tu marca** (todos los modos menos el taichí; `reparenaxr-marks`): la lógica, pura, en `src/core/marks.ts` (`markId`, qué rondas son la misma;
  `MarkRace`, la carrera en `STEPS` puntos por oleada; `markEnd`, lo que se guarda; `marksMerge`, dos aparatos; y los textos); con lo que hay
  puesto, `src/core/mark-now.ts` (`roundSpec`, `markNow()` para el menú, la cortinilla y la página, y `RACE`, la de la ronda en marcha). En la
  partida, `RaceHud` (`src/combat/race-hud.ts`): `GameSystem` le dice lo que queda de la oleada (`raceLeft`) y él, al marcador, cómo vas
  (`line`, `notch`). **Una forma de jugar nueva que cambie lo que se pide**, en `how()` y `HOW` de `mark-now.ts`; un modo nuevo, además, en `raceLeft`.
  Lo que dé puntos fuera de las repeticiones, con medida: todo cuenta para la marca.
- **La página web** (`index.html`, `src/page/`; la de RepArena, con su CSS en `page.css`): lo primero que se ve en el ordenador y
  en el navegador de las gafas. Cada apartado es una `<section>` de `.main` con `id` y `data-toc` (el índice y la app del
  móvil salen de ahí); el formulario de ajustes sale de `SCHEMA` y todo cambio pasa por `setSetting`. La escena de IWSDK
  vive en `#stage`, escondida tras la página; «Probar en el ordenador» y VR la enseñan. En el móvil (`html.app`, que pone
  el `<head>`), la página es una app (`src/page/app.ts`). Lo que llega con PR posteriores (Spotify, sesiones, sincronización,
  pulsómetro, tabla del desarrollador) añade su apartado con su `id`. Las fichas de los ejercicios, en `index.html`; lo que dicen de más
  (lo que necesitas) y cómo será la ronda, en `src/page/pick.ts`; `page-pick.test.ts` comprueba que está cada uno que se puede jugar.
- **Dibujos que cambian** (lienzos): `texUploadHook` (`src/style/tex-upload.ts`) los sube al empezar el fotograma (en las
  gafas, IWSDK los subía con la imagen abierta y el menú perdía trozos). Aun así, no repintes un lienzo en cada fotograma ni
  para iluminar algo: mueve piezas o cambia el color del material (las teclas planas, el deslizador).
- **Fuera del juego**: con la página a la vista, el juego da un paso cada medio segundo y no suena (`src/page/idle.ts`); lo
  que deba pasar al salir de las gafas, con `world.visibilityState.subscribe` (al salir, la ronda se acaba y se guarda).
- **Tirones**: lo que se pinta por primera vez compila su sombreador y la imagen se para un instante en las gafas. Antes de cada
  ronda, lo de `warmKeep` (`src/style/warm.ts`) se compila de uno en uno en el menú y lo que falte, con la carátula del duelo
  ya en negro; nada pesado en el fotograma de EMPEZAR (la imagen se congelaba y seguía a la cabeza). No crees materiales en
  plena partida (para copiar uno, `fadeCopy` o `comicPatch`). **Lo que un modo hace «la primera vez que hace falta» es un tirón en plena
  ronda**: hazlo en el menú, en cuanto estén sus modelos, y deja uno de cada en `warmKeep` (vale desde cualquier `init`), como el cofre
  (`chestMake`), el río (`RiverScene.samples`) o los tentáculos. Lo que se quita para siempre, suéltalo (`dispose`, `freeBones`).
- **Casa**: RepArena XR es la única; la dirección vieja (`…/reparena/`) trae aquí.
- La letra que trae IWSDK (Inter) no tiene tildes: los paneles usan las de `public/fonts` (ver su `LEEME.md`), que se
  ponen al cargar (`src/ui/fonts.ts`). En el UIKitML solo se pueden nombrar letras de IWSDK: los títulos llevan la clase
  `display` y el código les pone Bungee. Las letras se encogen solas si no caben (`src/ui/fit.ts`; un panel nuevo, en `PANELS`
  de `src/ui/fit-text.ts`); un carácter que no esté en las letras sale como un punto (ver su `LEEME.md`).
- **Diagnóstico** (`src/core/diag.ts`, `src/ui/diag-system.ts`): los últimos 30 s de las manos, el rayo, las teclas y los
  tirones; se guarda al salir de la VR y desde la pausa, y la página lo copia. Para un fallo de las gafas, pídeselo al usuario
  antes de arreglar nada; lo nuevo que convenga seguir, con `diagEvent`. Un error en un fotograma no congela el juego: cada sistema y
  el pintado van protegidos (`guardWorld`, `src/core/guard.ts`) y el error sale en el diagnóstico («ERROR en …»). Con él se guarda la **caja negra** de los ejercicios
  con pesas (`src/core/blackbox.ts`: los últimos 25 s del detector, fotograma a fotograma; la reproduce `tests/replay`, ver
  `docs/PLAN-CURL-BARRA.md`): un cambio en el detector de pie, probado también con las capturas de `tests/replay/capturas`.
  El curl con barra y el de un brazo tienen un camino nuevo en pruebas, «Manos: filtro nuevo» (`handsNew` → `StandCfg.robust`
  → `barRobust`, `armRobust`): lo de siempre (`barStep`, `armStep`) no se toca mientras el usuario no lo dé por bueno.
- Los modelos de las manos y los mandos se sirven desde el juego (`public/input-profiles`, `src/input/input-models.ts`).
- **Arcos, la pasarela** (`src/modes/arcs/track-look.ts`, puro: `ARCS_LOOKS`, `TRACK`, `EMERGE`, `gateClear`, `lampAt`): los
  materiales de cada sitio van por partes (`aPart` en cada vértice y `wearOwn` de `src/scene-assets/lib/wear.ts`), así que
  `setArcsLook` y `ArcTrackParts.look` solo cambian uniformes (`PLACE.now` dice el sitio; no recompila). **Nada se crea en la
  ronda**: `ArcPool` hace los arcos, vallas, obstáculos, techos, orbes, paredes y huellas en el arranque (`comicScan` + `warmKeep`) y
  los da y recoge (`take…`/`give…`); para otra altura o anchura se mueven los vértices de la misma malla (`shapeArc`, `setQuad`:
  la tinta comparte la geometría, no la cambies por otra). Lo que sale nace a `EMERGE.in` m dentro del túnel (`env.arenaDepth`) y
  `GateSystem.openCenter` abre la compuerta del centro (las armas no salen por ella: las lanzan los robots). La distancia de las
  compuertas, siempre con `gateDist()` y `gateSpot()`. Al repintar los materiales de un modelo, sáltate `userData.isOutline`: la tinta es
  un material para todo el juego.
- **La batalla diminuta** (flexiones, plancha con un brazo e inchworm): lo que piensa cada bicho, `HatchFoe` (`src/combat/hatch.ts`, puro: sus
  modos, de `peek`, asomado, a `dying`), cómo anda, `hatch-gait.ts`, y quién ataca ahora, `Turns` (uno cada vez; los voladores diminutos piden
  el suyo con `FlyEnv.turn`). `HatchSystem` (`hatch-foes.ts`) les pone el gesto de lo que hacen, casi siempre llevando el reloj del gesto a mano
  (`hold`), y el polvo, el sonido y la sombra de lo que ha pasado en ese paso (los `ev…`). El golpe de cada flexión, `tremor()` (lo llama
  `GameSystem.tremor` al cargar), no quita vida. Lo que se ve de él y las estrellitas, `hatch-look.ts`; el suelo de cerca, `tiny-floor.ts` y,
  dónde va cada cosa, `tiny-puts.ts` (puro). **Todo lo de un enemigo diminuto va a su tamaño**: su diana y su halo, `FoeTarget.lockScale`; los
  voladores, `TINY_K`. **La flexión, al milímetro**: `src/exercise/tempo.ts` (puro) saca de la altura de la cabeza cuánto has bajado, cuánto
  llevas y qué ha faltado (`tempo`, que llena `FloorDetector.readPush`; no cuenta nada, solo lo enseña), y lo pinta `TempoRing`
  (`tempo-ring.ts`). **Los retos** (`tiny-dares.ts`, puro: `darePlan`, cuándo sale cada uno; `Bomb`, `Cubs`, `Surge`; `bossWave` y `bucketWave`,
  que retocan la cola sin cambiar lo que pide) los lleva `HatchSystem` (`dare`, `daresOff`) y cuentan a la partida lo que pasa (`told` →
  `GameSystem.onDare`: los puntos, `DARE_PTS`, y los avisos). Lo que se ve, `DareLook` (`tiny-dares-look.ts`), hecho en el menú. Un reto nuevo:
  que se lea de la altura de la cabeza, que no cuente para la oleada (`aliveCount`) y que `daresOff` lo quite.
- **Lo construido en cada sitio** (las compuertas, `gate.scene-asset.ts`, y las trampillas, `hatch.scene-asset.ts`): las piezas se
  funden en una malla por material (`fuse`, `src/scene-assets/lib/site.ts`) y se pintan con uno solo, `siteMaterial()`, que mira en
  cada punto su parte (`aPart`, vestida por `GATE_SKIN`) y su color de serie (`aBase`): `sitePaint(geometría, {part, color})`. Pieza a
  pieza eran 30 dibujos por compuerta. Lo que solo se ve abierto o encendido (el velo del túnel, el haz de la baliza), con `visible`.
  Lo que sueltan al abrirse (vapor en la fortaleza, el polvo del sitio en los demás), `GateSystem.opened` en `vfx().matter`.
- **Arcos por el paisaje** (con un fondo realista, sin compuertas; `src/modes/arcs/land.ts`, puro, y `land-look.ts`): `LANDVIEW`
  (`src/core/state.ts`) lo pone `ArcsSystem.stepLand` al principio de cada fotograma —también en el menú— y lo leen la pasarela
  (`trackSize(…, road)`: larga, `ROAD`), `EnvSystem` (sin suelo de la arena ni entorno; su niebla) y lo que sale (`rise` en vez de
  `emerge`). Todo va en metros recorridos (`scroll`): las filas del terreno están clavadas al mundo y solo se calcula la que
  entra; lo que crece se recoloca al cambiar de trozo (24 m). Lo de cada foto, en `LAND_LOOKS` (los tonos multiplican en lineal).
- **Las armas de los robots de Arcos** (`src/modes/arcs/blades.ts`, puro: cuánto vuelan, por dónde y si te dan; `blade-look.ts`: lo que se
  ve): giran en el plano de su hoja con **el filo por delante** (`ang` siempre baja) y llegan **de punta** (−π/2: hacia ti);
  `bladePlan` reparte el tiempo entre lo que esperan en la mano (`hold`) y lo que vuelan (`fly`), para llegar a la hora de lo que
  saldría por la compuerta; `fit` busca, entre unos cuantos caminos, el que pasa entre las farolas (`ArcsSystem.postsAt`); si te
  dan, `knock` y `fall`. Sus modelos (`piratas/armas.glb`: `Sable`, `Espada`, `Ancla`) los forja `tests/enemigos/armas.mjs`: a lo
  largo de X con la punta en +X, el filo hacia +Z y el giro en Y, alrededor de su centro de masas; el tamaño, en `BLADE_SIZE`.
- **Los robots que las lanzan** (`src/modes/arcs/thrower-drop.ts`, puro: de la caída al salto; `throwers.ts`: tres Destructores hechos
  en el menú que se turnan): la hora la manda el arma, no el robot. `ArcsSystem.callThrowers` llama a uno `DROP_LEAD` s antes de que
  tenga que soltarla (también a la siguiente de la cola: `arxBeatEta`, `state.ts`, dice con música en qué pulso saldrá) y le va
  diciendo lo que falta (`Thrower.rel`). Cada arma tiene su gesto entero, de la caída a la suelta (`lanzar_rueda`, `lanzar_helice`,
  `lanzar_rasante`: `tests/enemigos/robots-gestos.mjs`; la suelta, a los `THROW` s, que es `DROP.toss`); caer, agacharse y saltar,
  aparte. Cómo va el arma en la garra, `HELD` y `PALM` (los mismos números que el taller); que no atraviese su cuerpo ni el suelo y
  que salga con el filo por delante lo comprueba `tests/unit/foe-selfhit.test.ts`. Las armas, de una reserva (`takeBladeLook`,
  `giveBladeLook`).
- **La hora en todo lo dibujado** (`src/style/daylight.ts`, puro): el cómic no usa las luces de la escena; `EnvSystem.stepLight` pone en cada
  fotograma el color del sol y el de la sombra de la hora y del tiempo en dos juegos de uniformes: `COMIC.land`, el paisaje (los
  materiales con `asLand`, antes de que el cómic los prepare: cambia del todo), y `COMIC.fig`, lo demás (enemigos, obstáculos, armas:
  se leen como de día). Un reto hecho con un material de paisaje, con `asFigure`. `COMIC.uTint` sigue siendo de la tormenta roja y
  `COMIC.uK`, del eclipse y del cementerio: `finalLight` los combina para no oscurecer dos veces. `matte` quita el brillo duro (hojas,
  tierra, hierba). De noche y con tormenta, el paisaje pierde color (`Daylight.sat`). Lo que da luz (faroles, velas, calabazas,
  ventanas), en `src/env/lamps.ts`: una pieza nueva con luz, en `LAMPS` (dónde está su llama). El cielo de la fortaleza, `arenaSky` (`src/env/arena-sky.ts`). Un `ShaderMaterial` nuevo (agua, nubes, cielo) se tiñe con
  `COMIC.land.sun`, acaba en `#include <colorspace_fragment>` y nace sin tormenta (`new Vector4(0, 0, 0, 0)`: sin números, `w` vale 1).
- **El viento** (`src/style/wind.ts`): `sway(mat, 'low' | 'bush' | 'leaf' | 'bark' | 'palm'…)` mece lo que crece; un solo reloj y una sola fuerza
  (`GUST`), que mueve EnvSystem y se paran en pausa. **Copiar un material (`clone`) pierde `onBeforeCompile` y `defines`**: hay que volver a
  ponerle `sway`, `stony`, `woody` o `leafTone` (lo hacen `swayCopy` y `asFigure`).
- **Los kits** (`kitParts`, `src/env/scenery.ts`): la roca lleva su grano (`stony`), la madera su veta (`woody`, con `aGrain`) y las hojas su tono
  (`leafTone`, con `aLeaf`). `Part.far` es la versión de lejos (`src/env/far-models.ts`): lo que se ve a más de unos 20 m, con ella.
  En un sitio, las piezas de pocas copias que comparten material se pintan juntas (`joinPieces`, `src/env/join.ts`).
- **Un efecto de sonido**: `SND.loquesea(pos)` (`src/audio/sound.ts`); el que suene a lo que es, no uno parecido (hay para metal, piedra,
  cristal, madera, carne, tierra…). Uno nuevo: su fila en `SOUNDS` (con `cue` si es un aviso o una nota: siempre a su tono), su archivo
  en `sounds/de-serie/` (`nombre`, `nombre-2`…: se turnan), su línea en `sounds/LEEME.md` y, si es de la partida, en `warmList`
  (se carga por adelantado). Continuo: `loopSound` (`set`, `mix`, y `stop` al quitar lo que suena).
- **Qué archivo suena** lo dice `resolve(n)` (`src/audio/picks.ts`, puro): lo que el usuario ha elegido en la página («Sonidos: escuchar y
  cambiar», `src/page/sounds-page.ts`), el suyo o el de serie. La lista de la página sale de `sounds/LEEME.md`: un sonido nuevo, con su línea.
- **Lo que se oye de fondo** (`src/audio/ambience.ts`, puro): `EnvSystem` dice dónde estás, si es de noche, si llueve y cuánto sopla (`AROUND`);
  `bedMix`, a qué volumen va cada fondo (con Spotify, solo la lluvia), y `callOf`, quién canta.
- **Sombras de contacto** (`src/style/foot-shadow.ts`): lo que anda pide la suya en cada fotograma con `footShadow(x, y, z, radio, k)`, y un
  enemigo con `foeShadow` (con su altura: más tenue cuanto más alto vuela) o `bodyShadow` (caído); se alargan con el sol (`SHADE`);
  se pintan todas de una vez (`VfxSystem`, detrás de los modos).
- **La lejanía, la hierba y el aire** (entornos de día): las capas del horizonte, en `RIDGES` (`src/env/far-land.ts`; un sitio nuevo, con las suyas: de atrás adelante, cada una con menos `air`).
  Se pintan en el infinito justo delante del cielo (renderOrder −9), con `COMIC.land` y el horizonte del cielo. La hierba, `MEADOW` (`src/env/meadow.ts`), una sola malla; la de la Travesía
  (`TrekMeadow`) es un dibujo que se repite cada 8 m y va colgado del césped: su malla solo se mueve dentro de una baldosa. Las aves y la bruma, `src/env/low-air.ts`. La tierra pisada y las
  sombras de las nubes, `GroundScene` (`ground-look.ts`). Con foto de fondo no hay lejanía, aves ni bruma. Lo que se pone siempre lejos, con `Put.far` (modelo de lejos).
- **Entornos** (`src/env/`): la fortaleza (la escena de IWSDK) es un desierto hecho en código: el suelo (`arena.scene-asset.ts`: `sandLook` dibuja en metros el barro en placas, las ondas, las piedrecitas y el polvo sobre un `MeshBasicMaterial`, que `DomeFade` clona; `SAND`, su reloj, lo mueve `EnvSystem`), las dunas (`duneH`, `desert.ts`: 0 hasta 15 m y nunca negativo, para que lo apoyado se hunda y no flote) y el valle (`comic-valley.scene-asset.ts`: una malla con `aRock`, 1 roca viva y 0 piedra labrada; `loft` levanta mesetas, columnas y arcos a base de anillos, y con `flip` si salen del revés). La tormenta roja de la fiebre de Arcos: `STORM` (`storm.ts`, puro) la pide `ArcsSystem.setFever` y la mueve y aplica `EnvSystem.stepStorm`, lo último de cada fotograma (`unStorm` devuelve antes la niebla de quien la pone): la cúpula `StormDome` (`storm-look.ts`), la niebla, el degradado del cielo (con él se funde la arena lejana), la arena y las sierras (que no llevan cómic), el mar y el mar de nubes (`Scenery.storm`) y `COMIC.uTint`, el tinte de todo lo dibujado (color y cuánto se apagan verdes y azules). Las compuertas de cada sitio —su material por partes, su luz, sus adornos, el barro, el desgaste y la tierra pisada— (`gate-look.ts`, puro; `EnvSystem.gateLook` lo aplica con `setGateLook` de `gate.scene-asset.ts`; los adornos, `Scenery` con `gateDecoPuts`); la hierba de los entornos, con `groundLook(mat, false)` como la de la Travesía, y sombras de contacto bajo árboles, arbustos y rocas (`Scenery.place`). `EnvSystem` pone el fondo realista como `DomeTexture` de IWSDK en la raíz del nivel (`ajustes pano`) y las luciérnagas (`motes`); `Scenery` pinta el bosque, la isla, el risco, las islas en el cielo, la aldea o el cementerio (`scenery`; el cementerio, con el kit de KayKit, `cemeteryLayout`, siempre de noche) con instancias; dónde va cada modelo, `placement.ts`; la hora y el tiempo de cada oleada, `sky-plan.ts` (lo aplica `EnvSystem.stepSky`; la lluvia y la nieve, `weather.ts`). El fondo realista y el entorno de día esconden el valle, las nubes y el suelo de cómic; Barras colgado (de noche, `nightForest`) los aparta. El viaje por portales (Combate y Toques: `src/combat/journey.ts`, `TRAVEL` en `src/core/state.ts`): EnvSystem pone el orden en el menú y monta sus entornos (`Scenery.prepare`, uno por fotograma; montados, cambiar es enseñar uno y esconder otro); la partida pide el tramo (`TRAVEL.want`) y `TravelSystem` lo cruza (`TRAVEL.leg`); la fauna de cada entorno, `faunaOf` en `startWave`. Los sucesos de las oleadas (`src/combat/wave-events.ts`): la partida pone `WAVE_EV.kind` al empezar cada oleada; EnvSystem oscurece o espesa el cielo (`eventLook`; en el eclipse baja `COMIC.uK`, que el cómic no usa las luces) y `WaveEventSystem` saca los meteoritos (las piedras del lanzador) y los orbes de oro.
- **El bosque de noche** (Barras, colgado, y el taichí de Flow; `src/modes/bars/grove.ts`, puro, y `grove-look.ts`): el claro mira a −Z contigo
  en el centro y lo coloca `HangScene` (con la barra, de cara a donde miras). `groveLayout` reparte los árboles y las plantas del kit;
  `GroveMap` dibuja el mapa del suelo (en sus cuatro canales, la luna que entra, lo oscuro al pie de los troncos, el musgo y la luz de
  las setas) y `groveGround`, su malla, con la boca del remolino abierta en el centro: la coloca el sombreador (`uHole`; `lipR`, su
  borde comido, nunca pasa de 1 o asoma el embudo). Se hace en el menú, un paso por fotograma (`Grove.prepare`), se cambia con todo en
  negro (`take`) y, para colgarse, se pinta antes encogido en un punto (así no hay tirón al aparecer). Su luz, `GROVE_LIGHT`; con un
  menú abierto, sin árboles (`lite`). Lo comprueba `tests/unit/grove.test.ts` (nada flota, nada alto delante del marcador).
- **En Barras, «delante»** es `BarsSystem.front()`: hacia donde miras colgado o, tumbado, hacia los pies (`frontTurn`, `equip.ts`; se
  mira al colgarte). El mundo no se recoloca (el aparato está en tu habitación), así que lo que tenga que quedarte a la vista va con
  él, como el marcador (`GameSystem.boardToBar`). **Colgado, lo que va hacia tu cara sale de donde miras**: en la cuerda, `LookFrame.eye` y
  `gazeAxis` (`para.ts`: tantos grados por encima de la mirada, que se aprende sola); las abejas del remo, desde `ROW_FROM`, y las de las
  compuertas, solo por las que tienes delante (`gateAhead`, `targets.ts`).
- **Nada flota** (regla del usuario): lo que va encima de una roca de los kits se apoya en su cara de arriba de verdad
  (`putTop`/`topOf` de `pieces.ts` en la Travesía; `placedTop`/`placedFlat` de `src/env/rock-top.ts` en el resto), que sale de
  `src/env/rock-tops.ts` (lo rehace `node tests/rock-tops.mjs` si cambian los modelos); lo comprueba `tests/unit/no-float.test.ts`.
- **Estilo Cómic** (el de serie): `ComicSystem` (`src/style/`) prepara todo lo que aparece con material estándar: su
  sombreado de cómic y su contorno de tinta. Lo nuevo, con `MeshStandardMaterial` de colores claros y lisos; sin contorno,
  `userData.noInk`. Los objetos de escena, con las habilidades de IWSDK (`iwsdk-build-model`, `iwsdk-compose-scene`).

---

# IWSDK project

A Vite + TypeScript or JavaScript app, but several things do **not** work the way
a normal Vite project works. Read this section before assuming anything.

Deeper material is installed in each selected harness's native path-scoped rule
format. Harnesses that use `AGENTS.md` also receive equivalent nested files near
the code they govern. Read the applicable scoped instructions before working in
that area.

Explain immersive terms in plain language when they first matter instead of
assuming the reader knows them. In particular, introduce XR (an immersive
session), IWER (IWSDK's browser-based XR emulator), ECS (entity-component
system), and controller target-ray versus grip poses with a link to the
applicable IWSDK guide or concept page.

## What is not standard Vite

**`iwsdk.config.json` is the project authority, not `vite.config.ts`.** It selects
the active scene, the asset module, the component module, and all XR/world
features. `vite.config.ts` only wires the plugin. Editing `iwsdk.config.json`
restarts Vite in place; the managed window remains open and its command bridges
reconnect automatically. Wait for `npx @iwsdk/cli dev status` to report
`browserCommandReady: true` before issuing browser-backed commands.

**`virtual:iwsdk-project` is a virtual module**, not a file. `src/index.ts` or
`src/index.js` imports it and passes it whole to `World.create()`. Do not
hand-build that options object.

**The dev server is CLI-managed.** Use `npx @iwsdk/cli dev up` (or `npm run dev`), not
`vite`. It launches a managed browser that hosts the MCP command bridge.
`--no-open` starts the server with managed-browser launch disabled. Server status
and explicitly paired physical targets remain available. A targetless managed
browser command then fails with `browser_not_launched`; it never falls through
to a physical page. Commands default to the managed browser. One managed
window hosts the editor and application roles. Browser failure leaves Vite and
HMR running. `runtime status`, `runtime targets`, and `runtime wait` do not recover
or launch a browser; `runtime recover` explicitly retries after a failure.

Pair a headset using `runtime pair-headset --input-json '{"headsetId":"ADB_SERIAL"}'`,
open the returned URL on that exact device through ADB reverse, then copy its
`runtimeTarget` from `runtime targets`. Include deviceClass, headsetId, pageId, and
tabGeneration on every physical command. Reload is supported through the page
bridge; screenshot, snapshot, interaction, profiling, console capture, and the
managed editor are host-only. Rediscover after reload to get the new generation.

The developer owns whether that managed window is headed or headless. Do not
change modes silently: announce the change before restarting. In a visible
collaboration session, use the Runtime/Editor toggle in the single managed
Chromium window. Its expected unsupported-flag banner comes from
`--ignore-certificate-errors` for the local development certificate. Playwright
may add separate sandbox-related flags in constrained environments.

**`src/assets.ts`/`src/assets.js` is evaluated twice, in two different JS
realms** — once by the app runtime, once by the editor. It must be deterministic
and side-effect free: no `World`, no DOM, no timers, no reliance on shared object
identity.

**Static geometry lives in TypeScript, composition lives in JSON.** Scene JSON
never declares URLs, geometry or materials — only manifest IDs.

**Components must be declared in a system-free module** and exported from
`src/components.ts`/`src/components.js` via `defineComponents()`. The editor
imports that same manifest to build its inspector, so a component that is not in
it cannot be authored in scenes.

**Import Three.js from `@iwsdk/core`, never from `three`.** `@iwsdk/core`
re-exports all of Three; importing `three` directly creates a duplicate instance
and subtle breakage. Exception: `import type { GLTF } from 'three/addons/...'`.

## Traps that produce silent failures

| Trap                                                           | Symptom                                                                  | Fix                                                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `locomotion: true` with no `LocomotionEnvironment` on a floor  | player falls through the world                                           | add the component to a walkable surface                                                  |
| Scene origin left occupied                                     | player spawns inside your geometry                                       | the player origin is `0,0,0` unless the scene authors `player.transform`                 |
| Scene JSON with `imports`                                      | authoring preview works, but editable open and runtime load are rejected | run `npx @iwsdk/cli scene flatten` once, then edit the flat output                       |
| `entity.destroy()`                                             | GPU memory leaked                                                        | use `entity.dispose()`                                                                   |
| `setValue` on a Vec2/Vec3/Vec4/Color field                     | throws in elics 3.4.x                                                    | use `entity.getVectorView(...)`                                                          |
| Environment component on a non-root entity                     | silently ignored                                                         | `DomeGradient`/`IBLGradient` go on the level root only                                   |
| `DomeFade` with no `DomeGradient` on the level root            | no fade; the floor keeps its hard edge                                   | add a `DomeGradient` (render stats report the DomeFade `inactiveReason`)                 |
| `DomeTexture`/`IBLTexture` prop changed without `_needsUpdate` | change ignored                                                           | set `_needsUpdate` after writing; `DomeGradient`/`IBLGradient` apply edits without it    |
| `ScreenSpace` given numbers                                    | clamped with a console warning                                           | it takes CSS strings: `'400px'`, `'25vw'`                                                |
| `@iwsdk/reference` MCP tools in an old or `--no-install` app   | queries report warmup required                                           | run `npx @iwsdk/cli reference warmup`; fresh installed scaffolds do this during creation |

## Verify before you claim it works

**Always `npm run --if-present typecheck` before testing.** Type errors stop systems
initialising without necessarily logging anything in the browser.

For a new multi-file procedural model, finish the initial asset module and manifest
registration before `npx @iwsdk/cli dev up`; do not keep the browser live while its import
graph is half-written. Typecheck first, then launch the managed editor for inspection.

Then check the right status for the task — these are not interchangeable:

- scene/editor work → `scene_get_state`
- XR device or session actions → `xr_get_session_status`
- server readiness → `npx @iwsdk/cli dev status` (XR availability is not a server signal)

When something is missing but the console is clean: call
`browser_get_console_logs` with only `count` (a `level` filter hides errors), then
`ecs_find_entities` to confirm the entity exists and carries the components you
expect.

The non-obvious part is which observation proves what: the **editor** render does
not run application systems, so anything driven by a system must be verified with
`browser_screenshot` (runtime), not `scene_screenshot` (editor).

Pose, controller/hand alignment, and immersive interaction claims require an
active XR session (`npx @iwsdk/cli xr status`). A flat runtime screenshot taken
outside XR can prove that the app renders, but it cannot prove immersive pose or
interaction correctness.

For a physical headset smoke test, run `npx @iwsdk/cli dev status`, open a URL from
`data.runtimeUrls.network` on a headset connected to the same Wi-Fi network,
and accept the expected local certificate warning. To run or automate the app
on a Quest connected over USB, invoke `iwsdk-native-xr-test` instead. See
[Testing Your Experience](https://iwsdk.dev/guides/02-testing-experience.html)
for the complete workflow.

**Meta VR Glasses are not a Quest.** Their view is much narrower (37° left and
right, 25° up, 43° down) and their main input is gaze plus a pinch. Before
claiming an app works on the glasses, or when it uses gaze or eye tracking,
invoke `iwsdk-glasses-test`: it sets the `metaVRGlasses` emulator device, checks
that content fits that view, and drives gaze and pinch from the CLI. A Quest
screenshot or the editor view cannot show that fit.

## MCP and CLI are one surface, not two

Nearly every capability exists both ways — `scene_render_file` and
`npx @iwsdk/cli scene render-file`, `ecs_find_entities` and `npx @iwsdk/cli ecs find`,
or `ui_inspect` and `npx @iwsdk/cli ui inspect`.
Discover CLI actions with the bare domain or domain help (`npx @iwsdk/cli scene` or
`npx @iwsdk/cli scene --help`); both list that domain's actions.

**CLI and MCP share the same target resolver and recovery policy.** A managed
command can recover a missing managed browser; it then returns
`browser_relaunched` with `outcome: "not_executed"`. Inspect the new state and issue
a fresh command. `outcome_unknown` means a dispatched mutation may have executed;
inspect state before retrying. Requests are never broadcast or replayed on
reconnect. Host browser tools can remain usable while a runtime bridge is loading.

Choose by the shape of the call, not by availability:

- **MCP** for one-off calls. Screenshot tools persist the PNG locally and return
  `screenshotPath`; read that file only when visual inspection is needed.
- **CLI** when you need to loop or script — rendering six views, or sampling a
  value twice to measure a rate — or when the response is big enough to be worth
  filtering before it reaches context. A render of a scene containing an
  instanced pattern returns an id for every expanded instance.

For screenshot-producing CLI commands, the default response writes the image to a
temporary file and returns a normal envelope with metadata under `data.result` and
the path at `data.screenshotPath`. `--output-file <path>` selects the destination and
keeps that same metadata, including hashes and render statistics. `--raw` instead
prints the raw runtime result, including base64 `imageData`; when both flags are
present, `--output-file` takes precedence and image bytes are omitted.

## Skills

Invoke `iwsdk-dev` first for any request that builds, extends, fixes, tunes,
or polishes the app. It privately selects the greenfield planner path or the
bounded established-app iteration path; do not look for those paths as separate
public skills.

The selected playbook routes work to the narrowest owning specialist:

- creating or materially changing one glTF or procedural 3D asset →
  `iwsdk-build-model`;
- arranging existing assets, scene JSON, cross-asset contacts, lighting,
  environment, or cameras → `iwsdk-compose-scene`;
- a mixed build → finish every new or changed model, including support and set assets,
  with `iwsdk-build-model`, then compose the scene with `iwsdk-compose-scene`;
- a model-local defect found during composition routes back to `iwsdk-build-model`;
  a placement or lighting defect stays in `iwsdk-compose-scene`.

UI authoring, physics, depth occlusion, grab and ray interaction testing, ECS
frame-stepping, and debugging have their own project skills. Use them only when
the selected `iwsdk-dev` playbook calls for the matching specialty.
Two device-testing skills are invoked directly: `iwsdk-native-xr-test` whenever
the user wants to run, automate, or debug the app on a connected Quest, and
`iwsdk-glasses-test` whenever the user targets Meta VR Glasses or asks for gaze
input.

The failure worth guarding against is improvising a domain that already has a
skill because the naive approach looks tractable. Before hand-authoring scene
JSON, a 3D model, a UIKitML panel, or a physics body, invoke the owning skill.

## Layout

```
iwsdk.config.json      project authority: scene, assets, components, world, dev
src/index.ts|js        World.create() + explicit system registration
src/assets.ts|js       defineAssets() — shared runtime/editor catalog
src/components.ts|js   defineComponents() — shared runtime/editor catalog
src/scene-assets/      *.scene-asset.ts|js — parentless Object3D prototypes
public/scenes/         *.iwsdk.scene.json — composition only
public/ui/             *.uikitml — runtime-loaded panels
```

No barrel `index.ts` files. Keep component declarations free of system, DOM and
renderer imports; systems import the declarations, never the reverse.

## Conventions

- Systems use queries, never manually tracked entity arrays.
- Never allocate in `update()`. Allocate in `init()` as class properties.
- Prefer `queries.x.subscribe('qualify', ...)` over polling state each frame.
- Register every subscription teardown in `this.cleanupFuncs`.
- Use `signal.peek()` in `update()`; `.value` adds per-frame subscription overhead.
- Load assets through `AssetManager` / the manifest, never a raw `GLTFLoader`.
- Create entities with `world.createTransformEntity(...)`, never `scene.add()`.
- Use the `RayInteractable` component, never a manual `Raycaster`.
- VR targets 72–90 fps: 11–14 ms per frame. Treat per-frame allocation as a bug.

## Deep reference

Harness-native scoped rules cover `public/scenes/**`, `public/ui/**`,
`src/assets.ts`, `src/scene-assets/**`, and `src/**/*.ts`. `AGENTS.md`-based
harnesses receive nested instruction files; Cursor and Copilot receive their
native rule formats. Skill procedures live in the selected harness's project
skill directory and state when they apply.
