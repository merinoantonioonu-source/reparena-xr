# RepArena XR

Juego de ejercicio para **Meta Quest 3**, en el navegador de las gafas, hecho con el
[Immersive Web SDK](https://iwsdk.dev) de Meta (IWSDK), sobre la base que Meta ha preparado para WebXR (física de verdad,
manos y paneles nítidos). Cómo se trabaja y el diario, en [`MIGRACION.md`](MIGRACION.md); las reglas de diseño, en
[`docs/REGLAS.md`](docs/REGLAS.md). (Donde se dice «como en RepArena», es el juego anterior, del que viene este: ya no se
consulta.)

**Jugar:** https://merinoantonioonu-source.github.io/reparena-xr/ (abre la página en el navegador de las Quest 3 y pulsa
«ENTRAR EN VR»).

## Qué hay

Por ahora, Combate con los ejercicios de pie, como en RepArena:

- **Los ejercicios de pie**: sentadilla,
  zancada (cada una, la otra pierna delante), sentadilla con salto, con press y con elevación frontal, swing con
  kettlebell, peso muerto, curl (cada brazo por su cuenta), curl con barra o kettlebell (las dos manos, como una sola
  pesa), elevación frontal y antebrazos con la barra flexible. Se elige en el menú principal (es el mismo ajuste que en
  RepArena). Los recorridos, los tuyos de «Tu cuerpo (recorridos)» de cada ejercicio (por ejemplo, 26 cm de bajada en la
  sentadilla); PERFECTA si dura lo pedido (1,2 s de serie) y vas 3 cm más allá.
- **La bola roja de energía**, a un metro del pecho: aparece al cargar (al bajar en la sentadilla, al subir la pesa al
  hombro en el curl…) y, aguantando en la postura más dura, sube a **×2** (1,5 s), **×3** (2 s más) y **×4** (2,5 s
  más), con su número encima y un destello al llegar a ×4. La carga se escribe también **en el suelo**, delante
  (aguantando, es lo que ves), y a ×4 dice «¡ARRIBA!». Arriba del curl y de la elevación frontal, un chasquido de luz en
  las manos (la repetición ya vale; el disparo sale al empezar a bajar).
- **Lo que haces mal** («¡Baja más!», «Sube hasta el hombro», «¡Salta al subir!»…) sale en grande, **impreso en el
  suelo** delante de ti, unos 4 s.
- **El rayo**, como en RepArena: al completar la repetición, la bola estalla y la carga pasa a **las dos manos** (un orbe
  en cada muñeca, uno por mano y sin acumular). Cada mano lanza el suyo con una **sacudida hacia el zombi** (la de
  RepArena: puede salir de la cadera y hacerse subiendo o bajando; si las gafas pierden la mano a medias, sale igual).
  Con **«El rayo va al que miras»** (de serie) va al zombi que llevas un momento mirando, marcado con su **diana** (líneas
  de enfoque rojas); si no, al más cercano a la dirección de la mano. Con mandos, apuntando con la mano y con el
  **gatillo** (gatillo y agarre a la vez es el puño: no dispara). Pellizcar no dispara. Daño de RepArena: 1 el normal, 2
  el perfecto, y la carga suma (×2 +1, ×3 +2, ×4 +4). Con la puntería automática (o con la mirada), la repetición
  dispara sola. Con pesas en las manos no se lanza con la mano: el rayo va al zombi que miras; con la barra flexible,
  sale solo.
- **Puñetazo**: un golpe rápido al zombi que tienes delante lo aparta y lo aturde un momento (sin quitarle vida).
- **Estilo Cómic** (el de serie, como en RepArena): sombreado plano con un corte duro entre luz y sombra (la sombra,
  violácea), contornos de tinta finos, colores claros y vivos, cielo de dibujo con nubes de borde entintado, neblina clara
  rosada y un valle de dibujo alrededor (mesetas de colores, ruinas, rocas que flotan y montañas lavanda); al acertar,
  líneas de impacto y, al derribar, una estrella. «Estilo visual: Realista» lo quita.
- **La arena**: suelo de arena con grietas a tinta y tres **compuertas** en arco a 11 m: cada zombi sale por una (se abre,
  su interior es oscuro y la baliza gira); son sólidas y los zombis las rodean.
- **Los enemigos de las compuertas**, los que elijas en Opciones → Rivales y armas (cada uno, una ficha con su retrato,
  su nombre, su resistencia y su fuerza): zombi, zombi verde, zombi gordo, velociraptor, los piratas (esqueleto, capitán
  Barbarroja, Sharky y Mako) y los monstruitos (demonio, demonio verde, cíclope, yeti, calavera, alien y alien alto), de
  Quaternius, con su voz, y el diablillo y el puglin (de tres colores). Todos, **esculpidos sobre su modelo** (relieve, ojos
  con párpados que te siguen, colmillos, garras, escamas, tela y metal gastados) y con **el cuerpo vivo**: te miran a la cara,
  respiran, pesan al arrancar y al frenar, pisan sin resbalar, cojean malheridos, tiemblan de rabia, encajan el disparo donde les da y ningún brazo se les mete en el
  cuerpo. El **lanzador**, un diablillo, se queda lejos y te tira piedras en
  parábola: apártate («¡Esquivada!») o párala con la mano («¡Parada!»); si te da, pierdes una vida. Salen repartidos entre
  los elegidos; su resistencia (disparos que aguantan) y su fuerza (vidas que quitan), las de la tabla del desarrollador
  de RepArena. **Los robots** (el Segador, el Destructor y, de jefe, el Coloso), con la figura de siempre, de chapa
  gastada, con sus cilindros, sus cables y gestos de máquina; echan chispas y, heridos, humo negro.
- **Los voladores**: la abeja, el murciélago y el Cthulhu (de Quaternius, con sus animaciones y su voz) salen volando por
  el hueco de las compuertas y vienen hacia ti con el **vuelo errático** de RepArena (bandazos al azar y un vaivén suave,
  más o menos según «Vuelo errático»), batiendo las alas siempre a su ritmo y **zumbando**. Cerca de tu cara, se echan
  atrás, **se lanzan a morderte** (con su voz y un silbido) y se alejan; un disparo los empuja hacia atrás y les quita el
  impulso. Al derribarlos, estallan en baba y **caen al suelo**. Con los de tierra, uno de cada; se eligen en sus fichas
  de Rivales (el dragón, el jefe).
- **Su forma de moverse**, la de su clase (Ajustes → Cada enemigo), como en RepArena: cada uno elige una de las marcadas
  (recto, zigzag de lado a lado, a rachas con paradas en guardia, o con **esquivas**: se aparta de golpe hacia un lado,
  el diablillo y el puglin con una voltereta, de vez en cuando y a veces al recibir un disparo). Acechan andando y cargan
  corriendo los últimos metros, llegando cuando pide «Tiempo llegada»; con más «velocidad al desplazarse», lo que les
  sobra lo gastan en zigzags o paradas. A media distancia, una vez, **se plantan y te amenazan** con un rugido. Sus gestos
  (amenazar, preparar y dar el golpe, retroceder, encajar) van a su «rapidez de gestos».
- **Con física de verdad** (motor Havok): cada uno es un cuerpo que choca con el suelo, las cajas, las rocas, la bola y
  los demás. Van a **su puesto de ataque**, en un arco delante de ti (como en RepArena): **rodean la bola**, las cajas y
  las rocas y se apartan entre ellos; si la primera fila está llena, **esperan en la de atrás** y, con ritmo marcado
  (Opciones → Sonido), **bailan al compás**. En su puesto preparan el golpe y golpean (con ritmo, en el pulso); luego
  retroceden un paso. Un rayo los hace **retroceder**; el que los mata los **lanza por el aire dando vueltas** y caen
  tumbados al suelo; luego se desvanecen. Encima de cada uno, sus **cuentas de vida**: bolitas doradas, una por disparo
  normal que le queda (los que aguantan más de 8, bolitas grandes de 5), que desaparecen al perderlas.
- **Oleadas**, como en RepArena: cada una pide sus repeticiones («Repeticiones por oleada», y unas más en cada una): los
  que salen aguantan justo eso entre todos. Salen **a tu ritmo** (el juego mide lo que tardas en cada repetición), de uno a tres
  cada vez (con ritmo, en el pulso) y sin pasar de «Máximo a la vez»; nadie sale mientras no dé tiempo a derribar a los que hay.
  Con la **escalera**, en las primeras oleadas solo los fáciles, y cada pocas entra uno más duro. Al superar una,
  «¡Oleada superada!» y el **descanso**; luego, el **panel de la oleada** que empieza («OLEADA 3 DE 5», «¡ÚLTIMA
  OLEADA!»), con tus puntos y quién entra en juego, grande delante de ti y la escena algo oscurecida detrás; mientras se
  ve, no sale nadie. La **dificultad creciente** solo sube si la superas con soltura. La última trae un **jefe** (el de tu
  clase a lo grande, el capitán Barbarroja si está, o el dragón si son voladores); **«Al fallo»**, oleadas sin fin con
  jefe cada cinco. **Puntos** por cada repetición (más con combo y perfecta) y cada derribo (el jefe, 1500), y **combo**
  (cada 10 seguidas, ¡COMBO!; un golpe o un fallo lo rompe). Superada la última, **¡Victoria!**; sin vidas, se acaba la
  ronda; en los dos casos vuelve el menú con **OTRA RONDA** y cómo fue.
- **Premios** (Ajustes → Partida), como en RepArena, sin pedir menos ejercicio: cada tres oleadas superadas con pocos
  golpes, en el descanso salen **tres cartas de mejora** (escudo, escarcha, onda, corazón, doble o nada, combo de hierro,
  calma) y eliges una con el dedo o el rayo; la oleada siguiente espera a que elijas. **Sorpresas**: a veces un enemigo
  **dorado** (con su halo, ×3 puntos), un **relámpago** (20 s en los que llegan seguidos y todo vale el doble) y, en el
  descanso, un **cofre** (el del Pirate Kit) que se abre **saltando**: una mejora más, una vida o 300 puntos.
- **Tu marca** (en todos los modos menos el taichí): los puntos de tu mejor ronda igual que esta —el mismo ejercicio, rango y oleadas; colgado
  de la barra, los segundos—. El menú y la cortinilla te la enseñan antes de empezar; jugando, el marcador dice cuánto vas por delante o por
  detrás de ella en cada punto, y al superarla salta **«¡NUEVA MARCA!»**. En Progreso, tus últimas doce rondas con la raya de tu marca.
- **Manos**: las de IWSDK tal cual (los modelos oficiales de Meta, con contorno). Con mandos y «Mandos como manos» (de
  serie), la mano de IWSDK que agarra el mando: el índice se dobla con el gatillo y los demás dedos con el agarre.
- **El menú principal**, como el de RepArena: en las gafas sale delante de ti y a tu alcance («Distancia del menú»),
  colgando a la altura del pecho e inclinado hacia ti; se pulsa con el dedo o con el rayo de la mano o del mando (la
  pulsación de IWSDK). Arriba, **EMPEZAR** (tras una ronda, **OTRA RONDA**, con cómo fue); el **modo** (Combate; Arcos,
  Barras, Toques, Travesía y Sesiones, en gris hasta su PR), los **ejercicios** de Combate (los de suelo, en gris hasta
  el PR 11) con cómo se hace el elegido, la **dificultad** (los siete rangos, «Al fallo», la ficha de la ronda y lo que el
  desarrollador deja ver con el ojo), **Opciones ▸** y **Salir**. A la izquierda del
  menú, la columna **HOY**: el anillo de tu meta de minutos, el **cofre** (al llegar a la meta brilla: tócalo y se abre, con un color
  nuevo dentro), la **racha** (con dos descansos por semana) y tu nivel.
- **Opciones**, en pestañas con su color: Rivales y armas, Progreso (llega con el PR 13), Sonido, Entorno (con la
  **nitidez en las gafas**: Normal ×1, Alta ×1,4 de serie o Máxima ×1,7, que se aplica al entrar en VR) y Ajustes (una
  pestaña por grupo). Los ajustes salen del esquema de RepArena, cada uno con − y + o sus opciones, y la tecla **«?»**
  enseña su explicación al lado del menú. Cada menú sale donde estaba el anterior.
- **El botón MENÚ** de la muñeca izquierda (como en RepArena): sale al mirarte la muñeca y se pulsa con la otra mano (con
  mandos, también X/Y del izquierdo). En plena ronda, la **pausa** (cómo vas, tus mejoras, los últimos avisos; seguir,
  recolocarte, terminar la ronda o ir al menú principal); fuera, trae el menú delante. El menú se recoge con la palma
  izquierda hacia abajo o con el puño.
- **Al acabar la ronda**, todo funde a negro y sale el **resumen** (la opción A de RepArena): dónde acabó y el ejercicio,
  el número grande, la medalla y las perfectas, puntos, tiempo y kcal, el logro más importante y «Otra ronda» o «Menú
  principal». Cuando toca (tres rondas ganadas con soltura, o dos derrotas seguidas), además, un botón para **subir o bajar de
  rango**: nunca cambia solo. La ronda se guarda en tu historial (el mismo que RepArena).
- **El marcador** (el diseño C de RepArena), a un lado (Entorno → «Marcador»: a la izquierda o a la derecha): arriba, la
  oleada en puntos, los puntos (en el relámpago, «×2» y una mecha que se consume) y las vidas; debajo, lo que llevas
  entrenando y la hora; a la izquierda, el **rosco doble** (fuera, lo que llevas de la oleada —en el descanso, la cuenta
  atrás— con la muesca de tu marca; dentro, la racha en 10 tramos; en medio, tus repeticiones); a la derecha, un solo
  hueco grande para lo que pasa ahora (celebraciones, el descanso con la oleada siguiente) y cómo vas frente a tu marca; abajo, tu rango.
  Los **logros importantes** (una marca nueva, un récord, el cofre) salen además en grande, en un **trofeo dorado**
  arriba, por encima de lo que llega. Letras de RepArena (Rubik y Bungee), con tildes.
- **Sonido** con el de IWSDK (en 3D: se oye de dónde viene): tus archivos de `sounds/` (sustituibles por nombre) y, donde no
  hay uno tuyo, los de serie: más de cien sonidos hechos para el juego, los que más se repiten con varias versiones que se
  turnan, con la voz de cada enemigo, el vuelo de cada volador, la compuerta que suena a lo que es (acero, madera o hierro)
  y echa vapor al abrirse y el ambiente de cada sitio (mientras suena Spotify, solo la lluvia, bajita).

- **Ejercicios de suelo y sentado**: **fondos en silla** (baja doblando los
  codos: como la sentadilla, con su carga ×2-×4), **plancha lateral** (cada pocos segundos aguantados con la cadera
  arriba, un disparo; si cae la cadera, vuelve a empezar) y **superman** (boca abajo, sube el tronco y aguanta: el rayo
  sale solo al más cercano). Antes de empezar, el marcador dice cómo colocarte y, quieto dos segundos en la postura, la
  toma. Tumbado, los **voladores vienen bajos**, a la altura de tu cabeza; en el superman esperan a la vista y no pican
  mientras aguantas arriba.
- **La batalla diminuta** (flexiones y plancha con un brazo): eres un gigante. Bajo tu cara, cuatro **trampillas** en el
  suelo de las que asoman y saltan **cangrejos, setas y calaveras** de unos 20 cm (y abejas y murciélagos pequeños) que
  corretean de lado, a saltos o deslizándose hacia tus manos y atacan por turnos, con aviso (bajando a tiempo los esquivas); **cada flexión sacude su suelo**
  y tira patas arriba a los que tienes cerca. Un **aro en el suelo** enseña a clavar la perfecta (tres seguidas, terremoto) y hay **retos**
  que piden cada uno su flexión: cascos que reventar aguantando abajo, setitas que chafar bajando hondo, bombas que devolver y un ladrón
  dorado; el **jefe** escupe bombas y da pisotones. El **marcador, en el suelo como un atril** delante de tus manos, y lo rodean. En la plancha con un brazo salen a los lados y cada brazo dispara a su lado; una flexión aguantada
  abajo carga ×2-×4 para el brazo que levantes. **Inchworm**: de pie, te doblas y caminas con las manos
  hasta que la cabeza llega a la **línea luminosa** del suelo (carga; una barra enseña lo que avanzas); cada flexión allí
  da más fuerza (×2-×4); vuelve andando hasta la salida y ponte de pie: dispara y sale la **onda expansiva**, que lanza a
  los bichos por el aire hasta su trampilla (desde ×2, también hace daño). Los bichos van mucho más despacio.

En el ordenador (sin gafas) también se puede probar lo que se hace con la cabeza (sentadilla, zancada, peso muerto…):
flecha abajo (o S) para agacharse (al subir, el rayo sale solo al
zombi más cercano) y Enter para empezar.

## Construir y probar

```bash
npm install
npm run dev          # servidor de pruebas de IWSDK con el emulador de las Quest 3 (https://localhost:8081)
npm run typecheck    # siempre antes de probar: un error de tipos puede parar los sistemas sin avisar
npm test             # pruebas de la lógica (Vitest)
npm run test:e2e     # construye y juega una partida simulada en un navegador sin gafas
npm run build        # la versión publicable, en dist/
```

Más detalles (el emulador, el Chromium de Playwright…) en [`MIGRACION.md` › Cómo probar](MIGRACION.md#cómo-probar).

Al fusionar en `main`, GitHub Actions construye el juego y lo publica en GitHub Pages (`.github/workflows/pages.yml`).
Otra acción comprueba los tipos, pasa las pruebas y juega la partida simulada (`check.yml`): solo a mano, en Actions → Comprobar → Run workflow, eligiendo la rama. La primera vez hay que activar Pages: Settings → Pages →
Build and deployment → Source: **GitHub Actions**.

## Estructura

| Archivo | Qué es |
| --- | --- |
| `MIGRACION.md` | El plan de la migración: cómo se trabaja, cómo se prueba, los PR y en cuál vamos |
| `docs/REGLAS.md` | Las reglas de diseño que ha fijado el usuario (traídas de RepArena) |
| `AGENTS.md`, `CLAUDE.md` | Instrucciones para las IA (`CLAUDE.md` incluye las otras dos) |
| `iwsdk.config.json` | El proyecto: escena, recursos, componentes, VR con seguimiento de manos y física |
| `src/index.ts` | Arranca el mundo y registra los sistemas del juego |
| `src/combat/game.ts` | La partida: el ejercicio elegido, carga ×2-×4, la carga en las manos, rayos y daño, puñetazos, oleadas, vidas, paneles (y los avisos en el suelo) y nitidez |
| `src/combat/sword-logic.ts` | Las espadas, la lógica (pura): la carga, el tajo, el bloqueo y las dos hojas sólidas (`BladeContact`) |
| `src/combat/swords.ts` | Las espadas, lo que se ve y se nota: la hoja empuñada, el choque, los tajos y la marca del bloqueo |
| `src/combat/lockline.ts` | La diana: líneas de enfoque alrededor del zombi apuntado |
| `src/combat/gates.ts` | Las compuertas: abrirse para sacar a un zombi, la baliza y sus cuerpos de física |
| `src/style/comic.ts`, `src/style/comic-system.ts` | El estilo Cómic: el sombreado, los colores y los contornos de tinta, y el sistema que lo aplica a todo |
| `src/core/hitch.ts`, `src/ui/perf-system.ts` | El registro de tirones (de RepArena) y el medidor de fotogramas: qué congela la imagen y cuántos fotogramas se pierden |
| `src/style/warm.ts` | Precompilar los sombreadores: en el menú, de uno en uno; lo que falte, al empezar la ronda con la carátula ya en negro (que nada nuevo dé un tirón en plena partida ni al pulsar EMPEZAR) |
| `src/ui/info-draw.ts`, `src/ui/board-draw.ts` | Los paneles informativos pintados como en RepArena: el aviso breve, el del centro, el del suelo, la carga, la oleada, el logro y el marcador (antes, paneles de UIKit con el texto saliéndose) |
| `src/style/tex-upload.ts` | Los dibujos que cambian (lienzos e imágenes) se suben a la tarjeta gráfica al empezar cada fotograma, no con la imagen de las gafas abierta (el menú perdía trozos al mover un deslizador) |
| `src/style/daylight.ts` | La luz de cada hora y de cada tiempo en lo dibujado: el paisaje cambia del todo; las figuras (enemigos, obstáculos, armas) se leen como de día (puro, con prueba) |
| `src/style/wind.ts` | El viento en lo que crece: qué se mece y cuánto, su reloj y su fuerza (con prueba) |
| `src/style/rock-grain.ts`, `src/style/wood-grain.ts`, `src/style/leaf-tone.ts` | El grano de la roca, la veta de la madera y el tono de las hojas de los kits, sin texturas nuevas (con pruebas) |
| `src/style/foot-shadow.ts` | Las sombras de contacto de lo que anda (robots, enemigos de tierra y voladores, caídos): una mancha suave en el suelo, todas de una vez; se alargan con el sol de cada hora, y el ajuste «Sombras» las quita (con prueba) |
| `src/style/comic-fx.ts` | Los efectos de cómic: líneas de impacto y estrella al derribar |
| `src/scene-assets/gate.scene-asset.ts` | La compuerta (hecha en código) |
| `src/scene-assets/comic-valley.scene-asset.ts`, `src/scene-assets/comic-sky.scene-asset.ts` | El desierto de alrededor de la fortaleza (mesetas de arenisca, ruinas, arcos y sierras, en una malla) y las nubes |
| `src/scene-assets/lib/hardsurface.ts` | Piezas de IWSDK para construir modelos (cajas biseladas…) |
| `src/scene-assets/lib/wear.ts`, `src/scene-assets/lib/pieces.ts` | El desgaste y los dibujos de los materiales (tablas, vigas, piedra, hierro, chapa con franjas), hechos en el sombreador, y las piezas con su veta para montar con ellos una sola malla: las compuertas, los arcos y la pasarela |
| `src/scene-assets/lib/site.ts` | Lo construido en cada sitio (las compuertas y las trampillas), junto: cada punto dice de qué parte es y de qué color es de serie, y todo se pinta con un solo material que viste lo del sitio |
| `src/combat/foes.ts` | La tabla de los enemigos (modelo, tamaño, animaciones, golpe, voz), su resistencia y fuerza, el reparto y los puestos de ataque, sin IWSDK |
| `src/combat/drama.ts` | El genio de los de tierra (puro, con pruebas): la furia, el amago a medio camino, el acecho de los que esperan, la cojera, con qué te pegan (un brazo, el otro o el mazazo), la embestida y las pisadas |
| `src/combat/mob.ts`, `src/combat/winged.ts` | Un enemigo del catálogo fuera de las compuertas (la cuerda, el parapente, la Travesía, el río, las abejas de Barras): su modelo, sus gestos y su cuerpo vivo; y, si vuela, cómo se ladea, se encabrita, pica y cae |
| `src/combat/skim.ts` | Que nada se te meta en la cara: lo que se lanza a por ti pasa rozándote o se planta delante de los ojos (puro, con pruebas) |
| `src/style/fruit-skin.ts` | La piel de las frutas (el sombreador: estrías, hoyuelos, pepitas, ojos de la piña, rayas de la sandía, hojas…) |
| `src/style/hide.ts`, `src/style/flesh.ts`, `src/style/flesh-system.ts` | La piel de los enemigos esculpidos (el sombreador: poros, escamas, tela, chapa, ojos) y su cuerpo vivo (los pies que pisan sin resbalar —`src/style/feet.ts`—, la mirada, el peso, la respiración, lo que cuelga, cómo encajan) |
| `tests/enemigos-glb.mjs`, `tests/enemigos/` | El taller de los enemigos: los esculpe a partir de los modelos originales, les hornea la piel, los gestos y la versión de lejos, y escribe los archivos de `public/models/`. `node tests/enemigos/roce.mjs` dice si alguno se atraviesa a sí mismo |
| `tests/frutas-glb.mjs`, `tests/frutas/` | El taller de las frutas: las esculpe (la de cerca y la de lejos), les hornea la piel y escribe `public/models/frutas.glb` y `tex/fruta.webp` |
| `tests/cabeza-glb.mjs` | La cabeza fantasma de los abdominales, a partir del cuerpo de MakeHuman (`npm pack ara3d-data`; CC0) |
| `tests/retratos-xr.mjs` | Los retratos de las fichas del menú, hechos con los modelos y la piel del juego |
| `tests/cortinillas-xr.mjs`, `tests/cortinillas/` | El taller de las cortinillas y de las fichas de los ejercicios (`public/cortinillas/`): la figura (`atleta.bin`, `atleta.mjs`), cómo se dobla (`pose.mjs`), las posturas de cada ejercicio, los aparatos, los sitios y los enemigos del juego. `VISTA=carpeta/` las deja ahí con sus textos, para mirarlas |
| `src/combat/rocks.ts`, `src/combat/rock-path.ts` | Las piedras del lanzador: la parábola, la parada con la mano y lo que pasa al llegar |
| `src/combat/recenter.ts` | Recolocarte en la arena al calibrar (de pie, hacia donde miras; en el suelo, hacia donde apunta el cuerpo) y el centro de la batalla diminuta, sin IWSDK |
| `src/combat/hatch.ts`, `src/combat/hatch-gait.ts`, `src/combat/hatch-foes.ts` | La batalla diminuta: lo que piensan los bichos de las trampillas y sus turnos para atacar, cómo anda cada uno (sin IWSDK las dos) y la partida, con las trampillas y el temblor de cada flexión |
| `src/combat/hatch-look.ts` | Lo que se ve del golpe de cada flexión en el suelo (la onda y las grietas) y las estrellitas de los mareados |
| `src/exercise/tempo.ts`, `src/combat/tempo-ring.ts` | Cómo va la flexión (cuánto has bajado, cuánto llevas, qué ha faltado para la perfecta; sin IWSDK) y el aro del suelo que lo enseña |
| `src/combat/tiny-dares.ts`, `src/combat/tiny-dares-look.ts` | Los retos de la batalla diminuta: los cascos, el corro de setitas, la bomba, el ladrón, la onda del jefe y cuándo sale cada uno (sin IWSDK), y lo que se ve |
| `src/combat/tiny-floor.ts`, `src/combat/tiny-puts.ts` | El suelo de cerca de la batalla diminuta (la arenilla, las piedrecitas que saltan y lo que crece en cada sitio) y dónde va cada cosa (sin IWSDK) |
| `src/scene-assets/hatch.scene-asset.ts` | La trampilla del suelo (hecha en código) |
| `src/combat/inch-look.ts` | Lo que se ve del inchworm en el suelo: el carril de luz con su regla, la línea adonde llega la cabeza y la onda expansiva |
| `src/combat/waves.ts` | Las oleadas (de RepArena): quién sale en cada una, la escalera, los jefes, cada cuánto salen, la dificultad creciente y los puntos, sin IWSDK |
| `src/combat/pace.ts` | El ritmo al que salen los enemigos, a la medida de quien juega: mide lo que tarda en cada repetición, reparte la oleada en tandas y no deja salir a nadie mientras no dé tiempo a derribar a los que hay (puro, con pruebas) |
| `src/combat/perks.ts`, `src/combat/rewards.ts` | Los premios (de RepArena): cartas de mejora, dorado, relámpago y cofre; su lógica, sin IWSDK, y en la partida |
| `src/core/marks.ts`, `src/core/mark-now.ts`, `src/combat/race-hud.ts` | Tu marca: qué rondas son la misma, la carrera contra tu mejor ronda y lo que se guarda (puro); con lo que hay puesto, para el menú, la cortinilla y la página (sin IWSDK); y lo que dice en la partida |
| `tests/vr/eval.mjs` | Para preparar pruebas en la VR simulada (ejecuta algo en la página) |
| `src/combat/gait.ts` | Cómo andan los de tierra (de RepArena): el ritmo de la marcha, recto, zigzag, rachas, la amenaza y las esquivas, sin IWSDK |
| `src/combat/flight.ts` | El vuelo de los voladores (el de RepArena: acercarse, bandazos, lanzarse a morder, empujones, salir por la compuerta; en el press de pecho, bajar del cielo: `skySpawn`, `Flight.toSky`), sin IWSDK |
| `src/combat/journey.ts`, `src/combat/travel-system.ts` | El viaje por portales de Combate y Toques: el orden de los entornos de cada partida, cuándo se cruza un portal y la fauna de cada entorno (lógica pura, con pruebas); y el aro de luz que te pasa por encima con su destello |
| `src/combat/elite.ts` | Los enemigos de élite (rápido, gigante, con escudo, que se divide, que parpadea) y el jefe errante: cuántos, cuáles y dónde en la cola de la oleada (lógica pura, con pruebas); los hace `enemies.ts` (su aro, la burbuja, los pequeños y el parpadeo) |
| `src/combat/wave-events.ts`, `src/combat/wave-event-system.ts` | Los sucesos de las oleadas (eclipse, lluvia de meteoritos, niebla cerrada y lluvia de oro): cuándo sale cada uno (lógica pura, con pruebas) y, en la arena, los meteoritos y los orbes de oro; el eclipse y la niebla, en `EnvSystem` (`eventLook`, y el brillo del cómic) |
| `public/models/kaykit/`, `tests/kaykit-glb.mjs` | Los modelos de KayKit (CC0): el cementerio y los esqueletos, preparados con su script |
| `src/combat/flyers.ts` | Los voladores: su modelo, el aleteo, el mordisco, el zumbido y la caída al morir |
| `src/combat/life.ts` | Las cuentas de vida sobre cada enemigo (bolitas doradas, en un solo dibujo) |
| `src/combat/enemies.ts` | Los enemigos: cuerpos de física, marcha a su puesto rodeando obstáculos, ataque con su fuerza, baile al compás, retroceso y muerte |
| `src/combat/fx.ts` | La bola de energía, la carga en cada mano, las chispas y los destellos |
| `src/combat/bolt.ts` | Los rayos (los de RepArena): descargas que viajan hasta el blanco, con su cabeza, su estela, sus filamentos y el segundo latigazo |
| `src/combat/components.ts`, `src/components.ts` | Los componentes `Foe` (un enemigo), `Flyer` (vuela), `Obstacle` (lo que rodean) y `Gate`, y su catálogo |
| `src/exercise/vertical.ts` | El detector de bajar y subir con la cabeza (carga, ×2-×4, PERFECTA), sin IWSDK |
| `src/exercise/standing.ts` | Los ejercicios de pie de RepArena (zancada, en dos tiempos, peso muerto, curl —también con un brazo cada vez, para una sola mancuerna—, curl con barra, elevación frontal, antebrazos), sin IWSDK |
| `src/exercise/floor.ts` | Los ejercicios de suelo y sentado de RepArena (fondos, flexiones, plancha lateral, superman, plancha con un brazo) y el press de pecho en el suelo (solo RepArena XR: sigue las manos), sin IWSDK |
| `src/exercise/how.ts` | Cómo se hace cada ejercicio de pie (lo que dice el menú principal y el recordatorio del marcador) |
| `src/core/run.ts` | Al acabar la ronda: lo que se guarda en el historial (el formato de RepArena), las calorías y el resumen |
| `src/core/rankfit.ts` | Proponer subir o bajar de rango al acabar la ronda: cuándo, por modo y ejercicio (puro, con pruebas; el botón, en el resumen) |
| `src/core/career.ts`, `src/core/days.ts`, `src/core/today.ts` | Tu progreso (guardado en `reparena3-career`): la meta del día y su cofre con los colores, la experiencia, el nivel y el título, y los récords en plena ronda; los días, la racha con sus descansos y lo de hoy. Sin IWSDK |
| `index.html`, `src/page/page.css` | La página web (la de RepArena): botones de entrar, índice, modo y ejercicio, lo de hoy, progreso e historial y los ajustes; en el móvil, la app (modelo C). El logotipo y el manifiesto para instalarla, en `public/icons` y `public/manifest.webmanifest` |
| `src/page/page.ts`, `src/page/pick.ts` | Arranque de la página (entrar en VR, «Probar en el ordenador», que se ponga al día al volver) y lo elegido con su explicación, lo que suma la ronda y la caricatura |
| `src/page/idle.ts` | Con la página a la vista (fuera de las gafas y sin «Probar en el ordenador»), el juego descansa: un paso cada medio segundo y sin sonido (antes, en el navegador de las gafas, la imagen de las Quest se congelaba fuera del juego) |
| `src/page/form.ts`, `src/page/nav.ts`, `src/page/today.ts`, `src/page/today-html.ts`, `src/page/app.ts` | El formulario de ajustes (sale del esquema), el índice de la página, «Hoy» con el progreso y el historial, y la app del móvil |
| `src/core/adapt.ts` | Retos que se adaptan a ti (Arcos y Travesía): lo que llevas rato sin hacer —apartarte, bajar hondo, saltar— y el ritmo de la oleada siguiente según los golpes y el pulso. Sin IWSDK, con pruebas |
| `src/core/campaign.ts` | Jugar un nivel de la campaña (escondida: `CAMPAIGN`, `career.ts`): los ajustes del nivel (rango y oleadas) por encima de los tuyos, y devolverlos al acabar |
| `src/combat/career-hub.ts` | Tu carrera en el juego: dónde se guarda, tu meta y tu peso, qué modos y ejercicios se pueden jugar ya y los trofeos |
| `src/modes/arcs/` | El modo Arcos: `arc.ts`, `patterns.ts`, `obstacles.ts` y `state.ts` son la lógica (sin IWSDK, con pruebas; en `obstacles.ts`, además, `reachTouch`: los orbes se cogen también con los dedos); `blades.ts`, las armas que lanzan los robots de RepArena XR (su vuelo, con el filo por delante, y su juicio, con pruebas) y `blade-look.ts`, lo que se ve de ellas y su estela; `thrower-drop.ts`, los robots que las lanzan —caen del cielo, la desenvainan, la lanzan y se van de un salto— (cuándo hace cada cosa, con pruebas) y `throwers.ts`, lo que se ve de ellos; `stand-plus.ts`, los retos nuevos de Arcos de pie de RepArena XR (el techo que baja, el orbe alto, los biombos en tercios, que van a por tu tercio, el eslalon y la mezcla en la cola, con pruebas) y `stand-plus-look.ts`, los biombos lacados y el techo; `stand-force.ts`, los retos de fuerza (el muelle y su campana, la prensa y las aspas, con pruebas) y `stand-force-look.ts`, lo que se ve de ellos; `abs.ts`, Arcos con abdominales de RepArena XR (los retos tumbado, medio tumbado y sentado, los oblicuos con los lados repartidos, el zigzag y la peña larga, tu cuerpo en el suelo y la cola de cada oleada, con pruebas); `abs-plus.ts`, lo que los hace más dinámicos (el ritmo con la racha, el jefe, los bichos, la serpiente, el escudo y el remo, con pruebas) y `abs-plus-look.ts`, lo que se ve de ello (y la onda del abdominal explosivo); `ghost-head.ts`, la cabeza fantasma que dice por dónde pasar la cabeza en cada reto (una persona de cristal de luz; su parpadeo, `ghost-pulse.ts`, con pruebas); `abs-hints.ts`, qué hacer ante cada reto (el panel de la izquierda y la mano I/D de cada fruta, con pruebas) y `abs-hints-look.ts`, su panel y sus letras; `track-look.ts`, la pasarela, los marcos y las farolas de cada sitio y cómo salen de la compuerta (con pruebas); con un fondo realista, `land.ts`, el paisaje por el que se avanza sin compuertas (las lomas, qué crece en cada foto y cómo se levantan los arcos del camino, con pruebas) y `land-look.ts`, que lo pinta; `arc-pool.ts`, los arcos y los obstáculos hechos de antemano y reutilizados; el río de los abdominales, `river-look.ts` (las orillas, la balsa y los retos con piezas de los kits), `river-bank.ts` (dónde va cada orilla, con pruebas) y `river-water.ts` (el agua y las cascadas); `arcs-system.ts` los pinta, suena y avisa. Los objetos, en `src/scene-assets/arc*.scene-asset.ts` |
| `src/modes/trek/` | La Travesía (más real: el horizonte de cada foto, la neblina y las sombras de contacto en `haze.ts`; el césped que no se repite y se funde con el fondo, `ground-look.ts`): `path.ts`, `halts.ts`, `env.ts`, `bandits.ts`, `wolves.ts` y `env-foes.ts` son la lógica de la Travesía clásica (aquí se usa su impulso, `Trek`); `plat/` es la **Travesía de plataformas** (sin IWSDK, con pruebas): `types.ts` (las piezas, los sucesos y la tabla de dificultad, `platTune`), `course.ts` (el recorrido de cada tramo y sus reglas de separación), `moves.ts` (salto, sentadilla honda, agacharse, plancha y paso a un lado, por la cabeza; y en plancha, con flexiones: abajo, explosiva, escorarse y el peso adelante), `fly.ts` (el vuelo: el planeador, su centro fijo y los mandos de altura), `plank-cal.ts` (el asistente de calibración en plancha: cada movimiento que se mide y lo que cambia; el motor, `src/core/move-cal.ts`; de pie, `map/stand-cal.ts`; en el parapente, `bars/para-cal.ts`), `burst.ts` (la explosiva que se aprende de tus flexiones), `map/` (el vuelo sobre el mapa: las ciudades y sus rutas, con los aros de un lugar cualquiera, las frutas y el turbo, `map-route.ts`; el vuelo de pie —la sentadilla sube, la zancada lateral vira—, `stand-pilot.ts`; la clave del jugador y el registro de lo que le pasa al cargar, `map-key.ts`; y `map-system.ts`, que pinta los mapas 3D de Google con `3d-tiles-renderer` y Cesium ion), `runner.ts` (la marcha, el juicio de cada pieza —huecos, vigas, troncos, plataformas, túneles, frutas, la seta que se pisa y el cangrejo que se esquiva—, el cofre con su llave y su gema, el fantasma y la medalla) `pieces.ts` (qué modelo va dónde y el paisaje de cada tramo; el sendero y la pared del risco, los islotes flotantes y el muelle y los islotes de la costa) y `worlds.ts` (los mundos: cuántos tramos dura cada uno, su suelo, paisajes, retos y jefe); `fly-look.ts`, lo que se ve del vuelo para orientarse (la sombra, las ventanas de los retos y las reglillas); `vapor.ts`, las estelas de vapor del vuelo; `fly-foes-look.ts`, los voladores enemigos del vuelo (su lógica, `plat/fly-foes.ts`, con el rayo al levantar un brazo); `thermal-tex.ts`, la espiral de las corrientes y las térmicas; `cloud-sea.ts`, el mar de nubes bajo el risco y las islas; `sea.ts`, el mar de la costa pirata; `trek-system.ts` la pinta con instancias (el muelle, las piezas y el paisaje de los lados), con los enemigos animados (un puñado de cada uno, reutilizados), el fondo, la niebla y la luz de cada tramo y las estelas del turbo, el portal de luz entre mundos, las rachas de viento y las rocas que caen, y aplica sus sucesos El detalle del mapa (lo de cerca, nítido desde el principio; lo lejano, con menos): `map/map-detail.ts` (lógica pura, con pruebas); y que se vea antes (el boceto primero, lo de alrededor y lo que se baja en el menú): `map/map-load.ts` (lógica pura, con pruebas) y `map/map-plugins.ts`. |
| `src/modes/trek/trek-foes.ts` | Los enemigos y los jefes de la Travesía sobre el recorrido: cómo se ven y se mueven (lo que hacen lo decide `plat/runner.ts`) |
| `src/modes/trek/plat/daily.ts` | El paisaje distinto en cada partida (la semilla del paisaje, `setScape` de `pieces.ts`) y la ruta del día de la Travesía (la semilla de la fecha, el azar de cada tramo y su fantasma, aparte), sin IWSDK y con pruebas |
| `src/modes/flow/` | El modo Flow (RepArena XR): `bat.ts` (Bastones: la coreografía por frases y ejercicios, con la música, el golpe, la diana fuerte y el triángulo) y `tai.ts` (Taichí: las figuras, las cintas y si vas encima), lógica pura con pruebas; `flow-look.ts` (las dianas de cristal, la coraza de la fuerte, los bastones, los triángulos y las esquirlas, con sombreado realista), `ribbon-look.ts` (las cintas de seda y su perla) y `flow-system.ts`, que los junta con la partida. |
| `src/modes/touch/` | El modo Toques: `targets.ts` y `wave.ts` son la lógica (sin IWSDK, con pruebas); `touch-system.ts` pinta los aros de neón, diamantes y pulsadores, suena y puntúa. Los objetos, en `src/scene-assets/touch.scene-asset.ts` |
| `src/modes/touch/series.ts` | Las series de Toques: los objetivos en frases (péndulo, escalera, resorte, a dos manos, aguante…) y el dorado del final (puro, con pruebas) |
| `src/modes/touch/touch-look.ts`, `src/modes/touch/floor-light.ts` | Lo que se ve de Toques, de un montón que se reutiliza: cómo acaba cada objetivo (estalla al acertar; al fallar se apaga, se rompe y cae) y la luz que deja en el suelo, con el carril de flechas en plancha |
| `src/modes/bars/` | El modo Barras: `detect.ts`, `targets.ts`, `place.ts` y `equip.ts` son la lógica (colgarse, subidas, objetivos, colocar y recordar los aparatos; sin IWSDK, con pruebas); `bars-system.ts` pinta, suena y puntúa; `bug-look.ts`, las abejas; `hang-scene.ts`, lo de debajo del que cuelga (el charco con tentáculos —su agua y su orilla, `pit-look.ts`— y el remolino); el bosque de noche, que es también el del taichí de Flow, `grove.ts` (dónde va cada árbol, el suelo y su mapa de luz de luna; lógica pura, con pruebas) y `grove-look.ts` (lo que se ve); `rope.ts` y `rope-scene.ts`, la aventura en la cuerda del remo invertido (lógica pura con pruebas, y lo que se ve; otra montaña en cada subida, con su semilla; su agua, `rope-water.ts`; las zonas de su montaña, `rope-worlds.ts`). Los objetos, en `src/scene-assets/bars.scene-asset.ts` El ancla de la habitación (en pruebas, «Barras: recordar el sitio en la habitación»): `room-anchor.ts` (la de IWSDK, pedida al entrar solo con el ajuste y creada solo en Barras) y su vigilante, `anchor-guard.ts` (lógica pura, con pruebas). El parapente del remo invertido sobre el mapa (en pruebas): `para.ts` (lógica pura, con pruebas: el impulso de cada remo, la marcha, frenar y virar) y `para-flight.ts` (lo une a la escena y pilota el mapa por `MAPPILOT`); la vela y sus líneas, `para-look.ts`; las térmicas, `Thermals` en `para.ts`; el combate en las islas del cielo (voladores que esquivar y disparos con el remo), `sky-fight.ts` (lógica pura) y `sky-scene.ts` (lo que se ve; el dragón oriental, `serpent-look.ts`, con su espinazo en `serpent-spine.ts`, puro y con pruebas; las sombras de las islas en el mar de nubes y los dibujos de las nubes sueltas, `sky-shade.ts`, puro). |
| `src/env/` | Los entornos: `env-system.ts` (el fondo realista con el `DomeTexture` de IWSDK, las luciérnagas y qué entorno toca), `scenery.ts` (el bosque de día, la isla pirata, el risco, las islas en el cielo y la aldea: modelos con instancias, cielo, suelo, mar y mar de nubes; el cielo del bosque también para el río de los abdominales), `arena-sky.ts` (el cielo de la fortaleza a cada hora: puro, con prueba), `shore-sea.ts` (el mar de la isla), `far-models.ts` (la versión de lejos de los modelos que más pesan; la rehace `node tests/aligerar-modelos.mjs`, con prueba), `placement.ts` (dónde va cada modelo, con prueba), `far-land.ts` y `far-land-look.ts` (la lejanía: montañas, colinas, bosque y costas del horizonte; la forma, pura), `meadow.ts` y `meadow-look.ts` (la hierba de alrededor y la de la Travesía; dónde va, puro), `low-air.ts` (las aves lejanas y la bruma baja), las tres con prueba, `gate-look.ts` (las compuertas de cada sitio: su material —madera, piedra, hierro—, su luz, sus adornos, su barro, su desgaste y la tierra pisada delante de la boca; puro, con prueba), `desert.ts` (las dunas de la fortaleza: puro, con prueba), `storm.ts` (los tiempos y colores de la tormenta roja de la fiebre: puro, con prueba) y `storm-look.ts` (sus nubarrones y sus rayos), `sky-plan.ts` (la hora y el tiempo de cada oleada) y `weather.ts` (la lluvia y la nieve) |
| `src/services/` | Los servicios con la red y el Bluetooth (sin IWSDK): `spotify.ts` (conectar, listas, reproductor, fundidos), `bpm.ts` (el compás de cada canción), `xfer.ts` (pasar datos por código y sincronizar), `pulse.ts` (pulsómetro), `music-sig.ts` (lo que enseña la pantalla de la música, para no rehacerla si no cambia) y `hub.ts` (los crea con el navegador de verdad) |
| `src/core/beat.ts`, `src/core/beat-hub.ts`, `src/core/dev.ts` | El reloj de pulsos de la música (y el baile de las luciérnagas), el pulso del juego y el modo desarrollador (tabla de dificultad y canciones de cada ejercicio) |
| `src/ui/screens/` | Lo que se abre como pantalla del menú (filas de texto o botones, con `HOOKS.openScreen`): la música, pasar datos, sincronizar y el teclado |
| `src/page/music-page.ts`, `xfer-page.ts`, `pulse-page.ts`, `dev-page.ts` | La página: Spotify, pasar datos y sincronizar, pulsómetro y la tabla del desarrollador |
| `src/core/playable.ts` | Qué modos y ejercicios se pueden jugar ya (lo leen el menú y la página) |
| `src/core/state.ts` | Lo que comparten los sistemas (fase, cabeza, bola, marcador) |
| `src/core/schema.ts` | Los 186 ajustes de RepArena (claves, valores de serie, límites, grupos, condiciones y explicaciones) |
| `src/core/settings.ts` | Cargar, guardar y cambiar los ajustes (los mismos datos que RepArena), cada modo con cada ejercicio, los rangos con su tabla y la dificultad creciente |
| `src/core/values.ts`, `src/core/rules.ts` | Los valores de ahora y lo que se deduce de ellos (de pie, en el suelo, qué enemigos salen, cómo se apunta…) |
| `src/core/catalog.ts`, `src/core/dev-state.ts` | Ejercicios, modos, enemigos y rangos; el modo desarrollador y su tabla |
| `src/audio/sound.ts` | El sonido sobre el de IWSDK (AudioSource): los efectos de RepArena (`SND`), volumen, ambiente y compresor |
| `src/audio/catalog.ts` | Los sonidos por nombre: los archivos de cada uno (los tuyos o los de serie, con sus versiones), a qué distancia se oye y cuáles se cargan por adelantado en cada modo |
| `src/audio/picks.ts`, `src/page/sounds-page.ts` | Lo que has elegido para cada sonido (cuál suena, o apagado) y la sección de la página para escucharlos y cambiarlos |
| `src/env/lamps.ts` | Las luces de los sitios cuando oscurece: los faroles, las velas y las calabazas del cementerio (su llama, su resplandor y su charco de luz, en un solo dibujo) y las ventanas de las casas (con prueba) |
| `src/env/join.ts` | Las piezas sueltas de un sitio que comparten material, en una sola malla: la isla y el cementerio pedían más dibujos que el bosque (puro, con prueba) |
| `src/audio/ambience.ts` | Lo que se oye de fondo en cada sitio y a cada hora: olas, brisa, grillos, el río, la lluvia, y quién canta (puro, con prueba) |
| `sounds/` | Tus sonidos (la lista, en su `LEEME.md`) y los de serie (`de-serie/`; de dónde salen y con qué licencia, `CREDITOS.md`) |
| `tools/sonidos/` | El taller: las recetas con las que se hacen los sonidos de serie (Python; no hace falta para jugar) |
| `src/ui/board-ring.ts` | El rosco doble del marcador (la oleada, la muesca de tu marca y la racha), pintado en un lienzo |
| `src/ui/view.ts` | Dónde salen los avisos de la vista: siguen la mirada sin ladearse; tumbado, en el suelo bajo la cara; no tapan lo que viene |
| `src/ui/view-slots.ts`, `src/ui/board-spot.ts` | Dónde va cada aviso y el marcador en cada postura (de pie, boca abajo, boca arriba, con los voladores bajando del cielo y de lado), para que se lean enteros: puro, con prueba |
| `src/ui/hit-edge.ts` | El borde de la vista cuando algo te da (rojo) o se te escapa (ámbar): entra por los bordes y deja libre lo que miras |
| `src/ui/view-panels.ts` | Los avisos de la vista (el del centro y el breve), la caricatura del ejercicio y la cortinilla de antes de cada ronda (o la carátula del duelo) |
| `src/ui/cortinilla-textos.ts`, `src/ui/cortinilla-ahora.ts`, `src/ui/cortinilla.ts` | La cortinilla de cada ejercicio: qué dice (los pasos, cómo se carga, el aparato), de qué ajustes y números de la ronda sale, y cómo se pinta sobre su dibujo; sin IWSDK, con pruebas |
| `src/ui/demo-art.ts` | La caricatura del ejercicio (el monigote que lo hace, el rayo y el texto), pintada en un lienzo |
| `src/ui/fly-card.ts` | La chuleta del vuelo (cada gesto y lo que hace), en el sitio de la caricatura al volar en la Travesía y en el parapente |
| `src/ui/prize-system.ts` | Los premios de los cofres: salen de su boca, suben flotando y se esfuman (`prize-path.ts`, el vuelo; `prize-draw.ts`, el medallón) |
| `src/ui/demo-frames.ts` | Los dibujos de la caricatura, guardados: cada uno se pinta y se sube una vez (sin tirones en el menú) |
| `src/ui/duel-art.ts` | La ilustración de la carátula del duelo (tú contra el jefe, el VS y las placas), pintada en un lienzo; sale si el dibujo de la cortinilla no llega |
| `src/ui/canvas-kit.ts`, `src/ui/canvas-panel.ts` | Lo común de lo que se pinta en un lienzo: las letras, el tamaño que cabe y el cartel |
| `src/combat/duel.ts` | Quién es el jefe de la ronda y tu récord, para la carátula del duelo |
| `src/input/thumbs.ts` | El pulgar arriba y los botones del mando recién pulsados (saltar la carátula) |
| `src/ui/fonts.ts` | Pone las letras de RepArena (con tildes) en los paneles |
| `src/core/diag.ts`, `src/ui/diag-system.ts`, `src/ui/key-name.ts` | El registro de diagnóstico: los últimos 30 s de las manos, el rayo, las teclas y los tirones; se guarda al salir de la VR o desde la pausa, y la página lo copia o descarga |
| `src/core/guard.ts` | Que un error no congele el juego: cada sistema y el pintado, protegidos; el error va al diagnóstico («ERROR en …») y se sigue |
| `src/ui/short-msg.ts` | Los avisos, cortos: la forma corta de cada aviso largo que se conoce, justo antes de enseñarlo (los detectores siguen como RepArena) |
| `src/ui/fit.ts`, `src/ui/fit-text.ts` | Que las letras quepan en sus botones y cajas: encoge la que no cabe (la fila entera a la vez) en los paneles que se ven |
| `src/ui/ra/` | Los menús de RepArena enteros (opción B del usuario): `kit.ts` (los paneles pintados y sus dibujos; el de cada tecla, solo si se pinta en él), `btn.ts` (las teclas planas y el deslizador, que se mueve sin repintarse), `tex-keep.ts` (la reserva de dibujos ya pintados: cuál se guarda y cuál se suelta, pura), `poke.ts` (pulsar con el dedo: sólidas, pegadas, con imán), `menu-core.ts` (openMenu, los fondos que se reutilizan, el teclado de números, la «?», el menú grande a distancia, la muñeca y su botón MENÚ), `menus.ts` (el principal, Opciones, la pausa, el resumen, las cartas y la tira rápida de la muñeca), `ex-cards.ts` (las fichas de los ejercicios con su cortinilla), `career-draw.ts` y `summary-draw.ts` (los dibujos de la carrera y del resumen) y `menu-system.ts` (cada fotograma, el rayo de IWSDK y la nitidez) |
| `src/ui/fields.ts` | Lo que enseñan los menús de cada ajuste y lo que hace tocarlo, las pestañas y la ficha de la ronda, sin IWSDK |
| `src/input/hand-system.ts` | Las manos y los mandos en cada fotograma (leídos como en RepArena, en `hands` y `head`), el cuerpo para las manos perdidas, la vibración y «Mandos como manos» |
| `src/core/blackbox.ts`, `src/input/hand-probe.ts` | La caja negra de los ejercicios con pesas: los últimos 25 s del detector, fotograma a fotograma (lo que entra, lo que dicen las gafas de cada mano y lo que decide), guardada con el diagnóstico |
| `src/core/flybox.ts` | La caja negra del vuelo de la Travesía: los últimos 40 s volando (la cabeza, las muñecas, lo leído, el planeador y el reto siguiente), guardada con el diagnóstico, y su reproducción con otros números (`flyReplay`) |
| `src/input/source-pick.ts`, `src/input/sources.ts` | Qué lleva cada mano, desnuda o con mando, cuando el navegador da las dos cosas a la vez (la decisión, pura y con pruebas; y las listas del navegador y lo que ve IWSDK) |
| `src/input/hand-filter.ts` | La lectura de las manos de RepArena: el suavizado para pintarlas, los saltos imposibles, la mano perdida (su gesto o el cuerpo) y el filtro `HF` de las dos manos en la pesa |
| `src/input/sprite-ray.ts` | Fallo de IWSDK: su rayo de apuntar no lleva cámara y rompía con los sprites (la imagen se congelaba); sin cámara, el rayo no los toca |
| `src/input/hand-collapse.ts` | La mano «aplastada» (el navegador de las Quest 157 la manda así al perderla): no se pinta ni pellizca; se toma por perdida |
| `src/input/hand-model.ts` | Lo que el juego sabe de cada mano (muñeca, articulaciones, pellizco, gatillo, agarre, rayo) y el puño |
| `src/input/throw.ts` | La sacudida que lanza el rayo y el gatillo con mandos como manos (los de RepArena), sin IWSDK |
| `src/input/gaze-lock.ts`, `src/input/punch.ts`, `src/input/target.ts` | La mirada que fija al enemigo, el puñetazo y lo que ven de cada enemigo (de RepArena, sin IWSDK) |
| `src/input/controller-hand.ts` | La mano de IWSDK que agarra el mando, con sus fallos de esta versión arreglados; con espada, el puño cerrado y su hueco (`fistFrame`) |
| `src/input/skin-hand.ts`, `src/input/glove-system.ts`, `src/scene-assets/glove.scene-asset.ts` | Las manos que se ven («Manos que se ven»): los guantes robóticos de RepArena (de serie) o la mano de IWSDK, opaca |
| `src/input/hold.ts` | Las teclas sólidas: cuánto se aparta la mano que se ve para quedarse apoyada en la tecla o en el panel |
| `src/input/input-models.ts` | Sirve desde el juego los modelos de las manos y los mandos (sin descargarlos de internet) |
| `src/assets.ts`, `src/scene-assets/arena.scene-asset.ts` | Los recursos: suelo de arena, aro del jugador, cajas, rocas, compuertas, valle, nubes, zombis y paneles |
| `public/scenes/main.iwsdk.scene.json` | La escena: cielo, neblina, suelo, compuertas, valle, nubes, cajas y rocas con su física, paneles y luces |
| `public/ui/*.uikitml` | Los paneles: menú principal, Opciones, explicación de un ajuste, marcador, los dos del suelo (avisos y carga) el de entre oleadas, las cartas de mejora, la columna HOY, el trofeo dorado, el resumen, la pausa y el botón MENÚ de la muñeca |
| `public/models/` | Los enemigos: zombis, velociraptor, piratas, monstruitos (también los que vuelan), diablillo y puglin, y las animaciones de la biblioteca (Quaternius; ver su `LEEME.md`) |
| `public/retratos/` | El retrato de cada enemigo para su ficha en Rivales, hecho con su modelo (`tests/retratos-xr.mjs`) |
| `public/fonts/` | Las letras (Rubik y Bungee, OFL) |
| `public/input-profiles/` | Las manos y los mandos (MIT) |
| `tests/unit/` | Pruebas de la lógica (Vitest) |
| `tests/aligerar-modelos.mjs`, `tests/rock-tops.mjs` | Se pasan a mano si cambian los modelos de los kits: los aligera (y hace su versión de lejos) y mide la cara de arriba de cada roca |
| `tests/e2e/run.mjs` | La partida simulada (Playwright), sobre la versión construida servida en una subcarpeta |
| `tests/replay/` | El reproductor de la caja negra: pasa una captura de las gafas por el detector (`CAPTURA=archivo npm run replay`; con `ROBUSTO=1`, con «Manos: filtro nuevo»); las capturas del usuario, en `capturas/`, con sus pruebas |
