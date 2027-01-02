# Reglas de diseño de RepArena XR

Las ha ido fijando el usuario mientras jugaba, primero al juego anterior (RepArena) y luego a este: **no las cambies sin
preguntarle**. Las rutas `src/NN_*.js` que citan algunas son del juego anterior, que ya no se consulta: solo dicen de dónde
venía cada regla.

Algunas eran soluciones a problemas del motor viejo (Three.js r128 hecho a mano) y van marcadas **[A REVISAR]** con el PR
en que se decide: puede que con IWSDK ya no hagan falta, pero eso lo decide el usuario (con propuestas), no la IA.

**Lo que resuelve IWSDK, como lo resuelve IWSDK** (pedido del usuario en el PR 3): si IWSDK resuelve algo de forma
distinta a como lo hacía RepArena, se usa su solución de serie y no se fuerza la de RepArena: la migración es precisamente
para ver si las soluciones de IWSDK resuelven los problemas que tenía RepArena (por ejemplo, los rayos al azar del curl con
barra, que salían porque RepArena detectaba mal las manos; los movimientos del cuerpo; la física de pulsar los menús; y
cómo se pintan las estructuras, las formas y los elementos de la escena: si IWSDK trae compuertas, armas… o las piezas para
hacerlas, primará IWSDK). Primarán siempre las soluciones de IWSDK de serie, en todo. Los apaños de RepArena para esas
cosas (van marcados **[Con IWSDK, de serie]**) no se portan; si en las gafas vuelve el problema, se busca primero lo que
ofrezca IWSDK y, si no hay nada, se le proponen al usuario.

**Excepción decidida por el usuario (PR 30, opción B): las manos y los menús, los de RepArena enteros.** IWSDK no especifica
cómo deben comportarse (no tiene opciones para el toque ni para la mano) y con lo de serie iban peor que en RepArena: se
traen su lectura de las manos (suavizado, saltos, mano perdida, pellizco, `HF`) y sus menús (paneles, teclas pintadas y su
pulsación sólida, pegada y con imán).

## Lecciones del motor viejo que siguen valiendo

- Dianas y marcas en las gafas: tiras planas de cara al jugador (como los corchetes y las líneas de enfoque). Las de
  silueta (stencil y copias de la figura del enemigo) dejaban planos de basura blancos y azules pegados a la vista en
  cuanto salía la primera diana.
- En las gafas, no cambies la capa de imagen (`XRWebGLLayer`) a menudo: cada una ocupa otra memoria de vídeo y, con
  muchos cambios, las gafas pintan planos de basura blancos y azules. La resolución se elige una vez al entrar y no cambia
  en la partida: para aligerar, solo foveación y sombras (si no, la nitidez se quedaba baja y las letras, borrosas). El
  navegador de las Quest 3 da como «nativa» ×1 (1680×1760 por ojo, menos que la pantalla): para que se vea nítido hay que
  pedir más (Alta ×1,4). (En RepArena XR: `QUALITY`, `src/combat/game.ts`.)
- Las chispas y partículas no se pintan pegadas a los ojos (se veían como cuadrados enormes blancos, morados y azules):
  se apagan a menos de 45 cm y desaparecen a menos de 12 cm.
- Ajustes: todos en un esquema, con grupo, condición, explicación y si cambian qué otros campos se ven; el formulario de
  la página y los menús del juego salen de ahí (en RepArena, `SCHEMA` de `src/00_core.js`; aquí, desde el PR 2).
- Los modelos 3D, con su licencia (cada pack en su `LEEME.md`); los sonidos, sustituibles con archivos (lista en su
  `LEEME.md`).

## Apaños del motor viejo que no se portan

- ~~Las teclas pintadas en texturas y su caché~~: desde el PR 31 sí se portan (opción B del usuario: los menús de RepArena
  enteros, `src/ui/ra/`).
- Los módulos concatenados en una sola función, Three.js r128 desde CDN, los simulacros de las pruebas (`three-mock`,
  `env-mock`) y el cuidado con `//` en mitad de una línea.

## Reglas de diseño

No las cambies sin preguntarle.

**Estilo**
- **Nada flota** (pedido del usuario: «los árboles nunca están flotando»): cada árbol, palmera, piedra o adorno se apoya en el
  suelo o en la roca que tiene debajo (su pie, en ella o un poco hundido; nunca en el aire). Lo que va encima de una roca se
  coloca con la altura real de su cara de arriba (`src/env/rock-tops.ts`), no a ojo, y una prueba lo comprueba
  (`tests/unit/no-float.test.ts`).
- **Todo se diseña para el estilo Cómic** (`src/38_comic.js`), que es el de serie: en Realista, con la resolución alta, las
  gafas no llegan y va a saltos. Lo nuevo se prueba y se mira en Cómic; Realista queda como opción.
- **Las frutas, de verdad, en todo el juego** (pedido del usuario: «las frutas en todo el juego, que son horrorosas y poligonales»): las
  mismas diez de siempre, redondas (sin caras a la vista, ni de cerca ni de lejos) y cada una con su piel: las estrías, los puntitos y el
  brillo de cera de la manzana; los hoyuelos de la naranja y del limón; la pera, satinada y con su óxido junto al rabillo; el plátano,
  una mano con sus aristas y sus pecas; la fresa, con las pepitas en su hoyo; la piña, con sus ojos y su penacho; la sandía, rayada y
  con un trozo cortado que enseña la pulpa y las pepitas; las cerezas, brillantes; y las uvas, un racimo de granos con su velo. Con su
  hoja o su rabillo, y la luz que las atraviesa un poco. Su contorno de tinta, fino (con el de lo demás, los rabillos, las hojas y las
  uvas eran un borrón negro).

**Travesía** (`src/75_trek.js`)
- **Retos que se adaptan a ti** (Arcos y Travesía, de serie; `src/core/adapt.ts`; propuesta aceptada por el usuario): el juego
  mira tu cabeza y, si llevas rato sin apartarte a un lado (12 s), sin bajar hondo (15 s) o sin saltar (25 s), lo siguiente te
  lo pide: en Arcos, un arco corriente se cambia por uno inclinado hacia el otro lado, uno a lo más bajo de tu rango o una
  valla (sin avisar: el marcador no anuncia lo que viene; nunca dos vallas o plancha y valla seguidas; tras pedir algo, 6 s sin
  pedir nada); en la Travesía, el tramo siguiente trae de más esos retos (no con la ruta del día, que es la misma para todos;
  ni volando, en plancha o con zancadas). En Arcos, además, **el ritmo de salida se ajusta de una oleada a otra** (nunca
  dentro): con más de un 30 % de golpes o el pulso por encima del 90 % del máximo, un 5 % más despacio; sobrado (menos de un
  10 % y el pulso por debajo del 80 %), un 3 % más deprisa; como mucho un 10 % arriba o abajo.
- **Travesía: ningún paisaje igual** (pedido del usuario: «que ningún escenario sea siempre el mismo»; `plat/daily.ts`): con
  «Entorno distinto en cada partida» (de serie), cada Travesía reparte de otra forma lo de los lados del sendero (árboles,
  casas, rocas, flores; las islas, el risco y la costa) y las cuestas, con los mismos modelos y las mismas reglas (nada flota,
  nada tapa el marcador). **«Ruta del día»** (Travesía, apagado de serie): todo el día, el mismo recorrido y el mismo paisaje
  (mañana, otros), para repetirlo y batir tu marca; su fantasma va aparte y solo vale ese día. En la campaña y sobre el mapa,
  sin ruta del día.
- **Travesía de plataformas** (RepArena XR, `src/modes/trek/plat/`; fijado por el usuario al probar el PR A): el avance
  **nunca se para ante un obstáculo** (se entrenan los reflejos): el hueco se salta en marcha al llegar a su borde y, si no,
  se tropieza al cruzarlo; chocar o tropezar frena a la mitad y rompe la racha, y sigues. **Cada salto se nota**: el mundo
  baja y sube bajo los pies (unos 45 cm), y en el aire llevas tu inercia (al aterrizar, la velocidad que traías). Va **más
  deprisa** que la clásica (un 35 % más con la misma «Velocidad de avance») y acelera antes.
- Travesía de plataformas, tras probar el PR B (fijado por el usuario):
  - **El túnel** se pasa en marcha, en plancha, sin flexiones: echado, la velocidad que traías se mantiene (inercia) y pasas
    por debajo sin sentadillas; luego, de pie. Es un túnel cubierto de verdad, de roca por dentro.
  - **El burpee** son dos obstáculos: un túnel (plancha) y, unos 2 s después, una plataforma que hay que saltar.
  - En plancha, **los avisos salen delante, en el suelo de la pasarela** (arriba no se leen).
  - **Plataformas altas**: se suben con un supersalto (sentadilla honda y salto); en el mundo, un salto enorme.
  - **Nada de muros de cofres**: lo que sea pared, de roca.
  - **Frutas en vez de obstáculos a un lado** (los obstáculos laterales volverán con los enemigos): flotan a la altura de
    la cabeza, a un lado; se cogen llevando la cabeza hacia ellas. Llenan una **barra de energía**; llena, supervelocidad.
    De vez en cuando, una especial (la piña, la más grande de todas) que la llena de golpe.
- Travesía de plataformas, PR D (elegido por el usuario): **los enemigos llegan andando por la pasarela** (los monstruitos
  de Quaternius que ya hay): **la seta**, por el centro, **se pisa** saltando cuando llega a tus pies (se chafa y rebotas);
  **el cangrejo**, pegado a un lado, **se esquiva** con un paso al otro. Si no, te muerden: frenas a la mitad y se rompe la
  racha, sin quitar vidas. Lo que hay que esquivar a un lado son **solo enemigos** (nada quieto).
- Travesía de plataformas, tras probar el PR D (fijado por el usuario): **el supersalto hecho cerca de la plataforma ya te
  sube a ella** (aunque sea antes del borde: el salto te lleva hasta arriba; nada de un salto normal y luego subir solo).
  **El fondo realista gira con las curvas** del sendero, en el mismo sentido y algo menos que el mundo de cómic (un 60 %:
  quieto del todo, o con un 25 %, parecía una foto fija alrededor del jugador).
- Travesía de plataformas (pedido del usuario): **el cangrejo escupe**, una vez y solo desde lejos (entre 10 y 15 m), rápido y
  con aviso (se encabrita y suena), hacia tu cabeza; se esquiva **apartando la cabeza** (a un lado o agachándote; una
  sentadilla en el momento justo también vale). Si te da, frenas a la mitad y se rompe la racha, sin quitar vidas.
- Travesía de plataformas, premios (elegidos por el usuario de las ideas para hacerla más divertida, al estilo de los juegos
  de plataformas pero con el cuerpo): **barriles sorpresa** flotando que se rompen de un cabezazo saltando debajo (dan
  fruta; uno de cada cuatro, un racimo que llena la energía), **frutas en arco sobre los huecos** que se comen saltando a
  tiempo, y **tres frutas doradas por tramo** (altas en el centro, se cogen saltando; o encima de una plataforma, subiendo
  de un supersalto), con su cuenta en el marcador y en el cofre. Fallar un premio no frena ni rompe la racha.
- Travesía de plataformas, **planear** (elegido por el usuario): los barrancos (6–10 m, con pedregal abajo) se cruzan
  llegando a su borde con **los brazos abiertos en cruz** (a los lados, a la altura de los hombros): planeas (el mundo sube y
  baja despacio, con estelas de viento) y, ladeando la cabeza, coges las frutas del aire. Bajar los brazos en pleno vuelo:
  aterrizas frenando y sin racha; sin abrirlos, a trompicones. Nunca se cae. Una mano que las gafas pierden estando abierta
  cuenta como abierta.
- Travesía de plataformas, **trampolín y bifurcaciones** (elegidos por el usuario): el **trampolín** es una seta gigante en la
  pasarela; si haces una **sentadilla honda** justo antes de pisarla, te lanza lejos y alto (un vuelo de 8–11 m con frutas en
  el arco); sin ella, se pasa de un salto normal (no frena: es un premio). En la **bifurcación** la pasarela se abre en dos
  ramas: con un **paso a la derecha** al llegar, la difícil (más retos y más premios: un tronco, un barril y a veces una
  dorada); si no, la izquierda, la tranquila (frutas a los lados). Luego las dos se juntan.
- Travesía de plataformas, **el jefe del mundo** (elegido por el usuario): en el último tramo de cada mundo, antes del cofre, un
  jefe grande te corta el paso (el de ese mundo: el Demonio verde en el bosque, el Yeti en el risco, el Alien alto en las islas,
  de Quaternius, y el Capitán en la costa pirata) y te para delante. Lanza piedras con
  aviso: **la alta, agacharse; la baja, rodando, saltar; la que va al cuerpo, apartarse**. Tras tres, se marea (estrellas):
  con un **supersalto** (sentadilla honda y salto) le caes encima, pasando por arriba, y él salta hacia atrás para quedarse
  delante (nunca detrás); **a la tercera, derrotado**. Si te da una piedra, se rompe la racha, sin vidas; si no saltas mientras
  está mareado, se recupera y vuelve a lanzar (tras dos veces, vale un salto sin más: la pelea siempre se acaba). **Cada vez que le
  das, se enfurece** (encargo del usuario del 23/12/2026): ojos encendidos, humo negro a los lados de la cabeza y
  lanzamientos más seguidos (siempre con su aviso). Y **antes de él, siempre un trecho con retos** (unos 48 m): en las rondas
  cortas salía a los dos pasos.
- Travesía: **mientras esquivas, el juego no te corrige la repetición** (encargo del usuario del 23/12/2026): agacharte
  bajo una viga, saltar o apartarte no es una sentadilla ni una flexión a medias, así que ahí no sale «¡Baja más!» (ni, volando,
  «¡Más abajo!»). La pasarela y el muelle, con sus postes a los dos lados.
- Travesía de plataformas, **enemigos nuevos** (elegidos por el usuario, de los monstruitos de Quaternius): **la abeja o el
  murciélago en picado** bajan hacia tu cabeza mientras llegan (agacharse, como bajo una viga); **la calavera** llega botando
  por la pasarela (saltarla); **el cíclope**, a un lado, golpea el suelo al acercarte y su onda (un muro bajo de luz) corre por
  la pasarela hacia ti (saltarla cuando llega); **el demonio**, a un lado, lanza una bola de fuego en arco hacia ti (un paso a
  un lado). Si no, te dan: frenas a la mitad y se rompe la racha, sin vidas. Picado y calavera desde el segundo tramo;
  cíclope y demonio, desde el tercero. **La onda del cíclope se ve** (pedido del usuario: solo con humo no se sabía cuándo
  saltar): una cresta de rocas al rojo que revientan las tablas y corre por la pasarela hacia ti, con polvo detrás; se salta
  cuando llega a tus pies.
- Travesía: **7 tramos de serie** (pedido del usuario; en los demás modos, las 5 oleadas de siempre). La Travesía que ya tenías
  con los 5 de antes pasa a 7 una vez; si los habías cambiado, se quedan.
- Travesía de plataformas, **los mundos** («pasar de pantalla», decidido por el usuario): cada mundo dura **«Tramos por mundo»**
  (un ajuste del usuario, de 1 a 10; 3 de serie) y se **empieza siempre en el primero** (pasado el último, vuelta a empezar).
  El jefe sale en el último tramo de cada mundo y, tras su cofre, se pasa al siguiente cruzando un **portal de luz** (un aro
  brillante con un remolino; al cruzarlo, destello blanco y el aviso «MUNDO 2 · El risco»). **El portal, en un muro de nubes**
  (pedido del usuario: detrás del aro se veía seguir el mismo mundo; «el portal debería estar en una pared de roca, nube o lo
  que sea para que quede claro que el escenario cambiará»): un banco de nubes espeso cruza todo el camino, de lado a lado y de
  arriba abajo, con el aro como única puerta, teñido de la luz del portal cerca del aro; el remolino, opaco (no se ve a
  través). Vale en los cuatro mundos y volando (allí, uno al final de cada tramo: «Sin cofres ni aterrizar»). Cada mundo, su suelo, sus paisajes,
  sus retos propios y su jefe. El orden lo eligió la IA (el usuario le dejó elegir): **el bosque** (la pasarela de siempre),
  **el risco**, las islas en el cielo y la costa pirata.
  **En una partida corta** (opción A del usuario, en todos los ejercicios): si la partida no tiene más tramos que «Tramos por
  mundo» (acabaría en el cofre del jefe, antes del portal, y nunca se pasaría de mundo), los tramos se reparten para ver
  varios mundos, hasta los cuatro (con 3 tramos, uno por mundo: bosque, risco e islas, cada uno con su jefe).
- Travesía de plataformas, **el risco** (el segundo mundo, propuesto y aprobado): un sendero de roca pegado a una pared de
  montaña, con el vacío a la derecha y un mar de nubes muy abajo (los riscos lejanos salen de él; la foto de fondo, de montaña).
  **Volando, la pared, más lejos** (pedido del usuario: «la pared de roca de la izquierda llega a ser un poco molesta»;
  elegido «más lejos»): se aparta 5 m del camino (más de lo que te puedes apartar volando), con sus pinos y la montaña.
  Sus retos: la **cornisa** (el camino se estrecha: pegarse a la pared, a la izquierda, mientras dure), las **rachas de viento**
  (polvo que cruza el camino: inclinarse contra el viento y aguantar mientras sopla) y los **desprendimientos** (rocas que caen
  de lo alto a un lado del camino, con aviso: apartarse al otro). Si no, frenas a la mitad y se rompe la racha, sin vidas. Sin
  bifurcaciones (se abrirían sobre el vacío). Su jefe, el Yeti.
- Travesía de plataformas, **las islas en el cielo** (el tercer mundo, propuesto y aprobado): islotes de roca flotando sobre un
  mar de nubes, al atardecer y al ocaso, con otras islas alrededor (algunas con árboles); casi todo son saltos, supersaltos y
  planeos. Sus retos: el **islote que sube y baja** (al otro lado de un hueco: hay que saltar cuando está a ras; si está
  arriba, chocas con él, y si está abajo, no llegas) y el **islote que se hunde** (tiembla y se hunde al pisarlo: cruzarlo
  sin pararse; si dejas de hacer repeticiones en él, se te hunde). El demonio que lanza la bola de fuego es aquí un **dragón**
  que vuela a un lado. Sin túneles, cangrejos, cíclopes ni bifurcaciones (no hay suelo a los lados). Si fallas, frenas a la
  mitad y se rompe la racha, sin vidas. Su jefe, el Alien alto.
- Travesía de plataformas, **la costa pirata** (el cuarto mundo, propuesto y aprobado): el muelle de tablas sobre el mar
  (realista: olas, rizos a rachas, reflejo del cielo y destellos), roto a trozos, con islotes de palmeras (alguno con huesos o
  calaveras), barriles y botellas flotando y barcos piratas a lo lejos; fondo del lago (y otro tramo, al atardecer). Sus retos:
  los **cañonazos** desde un barco a un lado (fogonazo, humo y estampido; la bala alta, a la cabeza: agacharse; la baja, a ras
  del muelle: saltarla). Los enemigos son **piratas** (de Quaternius): el **tiburón pirata** llega corriendo por el muelle y
  tira un tajo alto (agacharse) y el **esqueleto pirata**, a un lado, tira un tajo (apartarse; no escupe); además, la calavera y
  el cangrejo. Sin setas, demonios, cíclopes, túneles ni bifurcaciones. Su jefe, el Capitán (lanza balas de cañón en llamas).
  *Cambio sobre la propuesta*: los «tiburones que saltan entre muelles» no se pudieron hacer (no hay modelo de tiburón pez: los
  tiburones del juego son piratas con cabeza de tiburón y no se crean enemigos de cero); son el tiburón pirata que llega
  corriendo.
- Travesía de plataformas, **en plancha** (pedido del usuario: un modo para brazos; elegido de las propuestas): se juega con
  «Flexiones» en los cuatro mundos, con sus jefes, y tiene **dos formas**: la **dura**, en la que cada flexión te empuja (sin
  flexiones te paras), y la **suave** («En plancha, avance solo»), en la que el recorrido viene solo y los movimientos son solo
  para esquivar y los premios. En las dos, los movimientos son: **abajo en la flexión**, agacharse (vigas, picados, tajos, la
  bala alta) y, aguantando abajo, el túnel y el barranco (en vez de planear); **escorarse** a un lado, apartarse (y coger las
  frutas, la cornisa, el viento); **una flexión explosiva**, saltar (huecos, troncos, calaveras, la seta, la bala baja); **dos
  explosivas seguidas**, el supersalto (plataformas altas, trampolín y el jefe mareado); y **el peso adelante**, un acelerón
  corto (cada 4 s como mucho). Lo que pasa por encima de la cabeza sale a la altura de la flexión. Se calibra en plancha, con
  los brazos estirados.
- Travesía de plataformas, **lo que se ve en plancha** (pedido del usuario: con la cabeza hacia el suelo no se veía salir la
  bola alta del jefe): en plancha, lo que lanza el jefe **sale de abajo, de sus pies**, y da más tiempo para esquivar (1,7 s
  desde el aviso; en zancada, 1,45 s; de pie, 1,1 s); mareado, sus estrellas giran también a sus pies; el picado llega
  rasante todo el camino. Regla: en plancha, lo que hay que ver nace y viaja a ras de suelo, por delante de las manos.
- Travesía de plataformas, **el paso lateral en plancha** (elegido por el usuario entre los movimientos de brazos, «solo
  caminar con las manos, no con los pies»): rocas que ocupan tu lado de la pasarela unos metros; hay que caminar con las
  manos al otro lado (la cabeza, a unos 26 cm del centro: más que escorarse) y aguantar ahí hasta pasarlas. Si no, chocas:
  frenas a la mitad y se rompe la racha, sin vidas. Solo en plancha (las dos formas).
- Travesía de plataformas, **los demás movimientos de brazos en plancha** (pedido del usuario: «y demás movimientos de brazos
  en plancha»; los del plan, menos remar): salen tres por tramo, cada tramo otros, además del paso lateral; solo en plancha.
  Sin avisos de lo que viene: al fallar se dice cómo se hace.
  - **La viga inclinada** (flexión arquera): baja de un lado; se pasa abajo en la flexión con la cabeza hacia el lado alto.
  - **La valla baja y larga** (la ola): un enrejado de barras bajas; se pasa con la ola: la pica (la cabeza atrás), zambullirse
    por debajo y salir en cobra (arriba y adelante).
  - **La rendija** entre dos rocas altas (giro abierto): de canto, como en la plancha lateral, todo su largo.
  - **Las frutas lejanas** a ras de las tablas: caminar con las manos hacia delante para alcanzarlas.
  - **Las uvas** a un lado (zarpazo): se cogen con la mano; **la seta** a un lado (palmada): se chafa bajando la mano de golpe
    encima. Si las gafas no ven ninguna mano, vale llevar la cabeza hacia ellas.
  - **Manos juntas** (la pasarela se estrecha entre rocas bajas) y **manos anchas** (una fila de rocas en medio): solo se
    juzga si se ven las dos muñecas; si no, se da por buena.
  - **Trepar**: en la dura, en una cuesta empinada (con «Sendero con cuestas»), cada vaivén de la cabeza al ir mano a mano
    empuja como una flexión.
  Los retos (viga, valla, rendija, manos), si fallas: frenas a la mitad y se rompe la racha, sin vidas; los premios (frutas,
  uvas, seta), no frenan.
- Travesía de plataformas, **volando** (elegido por el usuario de las propuestas: A, B y C; «Volando», con «Flexiones»): vuelas
  por encima del recorrido (unos 6 m; los árboles, debajo) como un planeador, sin pasarela salvo al salir. Lo que hay que ver va **por debajo de ti o sube desde abajo** (en plancha se mira al suelo). **De vuelo, no
  de flotar** (pedido del usuario: «el vuelo es muy lento en comparación con el de los mapas… los objetivos están demasiado
  cerca… sensación de vuelo y no meramente de flotación»): volando, el mundo pasa **4,5 veces más deprisa** que a pie con las
  mismas flexiones (hasta unos 50 km/h; antes el triple, y el usuario lo seguía viendo «poco emocionante, por ser más bien
  lento»), y los retos, el tramo y la zona de aterrizaje se separan lo mismo. **Más separados y más grandes** (pedido del
  usuario: «muy próximos entre sí… aumentar de tamaño dichos elementos y también las frutas, para que pueda volar a más
  velocidad y acertar»): entre reto y reto, un 40 % más de tiempo; el aro (1,8 m de radio), la grieta, la corriente, el
  portal de cada tramo y las frutas del aire, más grandes.
  - **A, en plancha** (la base; afinado con `docs/PLAN-VUELO.md`, «aplica todas tus sugerencias»): **la cabeza es la palanca**,
    respecto a un centro que no se mueve en el aire. **De lado, como sobre el mapa** (elegido por el usuario: «la mecánica
    del vuelo es distinta a la de los mapas: una ligerísima inclinación hacia izquierda o derecha hace que el vuelo cambie
    bruscamente»; antes, «tanto te escoras, tanto te apartas»): lo que te escoras es **lo deprisa que te deslizas** a ese
    lado (una escora pequeña, un desliz lento; del todo, unos 4,5 m/s) y, al volver al centro, **te quedas donde estás**; el
    mundo se desplaza a tu lado. **La mitad de inercia** (pedido del usuario: «reducir al menos un 50 % la inercia… dificulta
    mucho el vuelo»): de lado, al subir y al bajar, todo responde el doble de pronto. **Sin sacudidas** (pedido del usuario: costaba alinearse con las frutas): lo que pide la cabeza se suaviza y el vuelo
    arranca y frena suave, a los lados y al subir y bajar; las frutas del aire, algo más fáciles de coger. **Con inercia**
    (pedido del usuario: «un ligero movimiento lateral me aparta bruscamente de la hilera de frutas… el giro es una sacudida
    que se frena en seco»): el vuelo va hacia donde pide la cabeza como un ala, no como un cursor: arranca suave, al volver
    al centro sigue un instante y se asienta pasándose apenas; y cerca del centro es más fino (un poco de cabeza, un poco de
    vuelo). **Deprisa, deprisa** (pedido del usuario: para esquivar algo rápido): moviendo la cabeza deprisa lee antes el
    gesto (hasta un 60 % más vivo; con el triple de antes, cada gesto era un latigazo). **En curvas, como sobre el mapa**
    (pedido del usuario: «va como en líneas rectas, a saltos, en vez de suave como con mapas»): el desliz no da quiebros (traza
    curvas, como un ala; lo rápido de la cabeza ya no lo acelera de golpe), cerca del borde del recorrido frena poco a poco en
    vez de pararse en seco, y **el horizonte se ladea** con lo que te deslizas (unos 9°, girando alrededor de tus ojos, como
    al virar sobre el mapa; «Volando: ladearse al virar» lo quita si marea). **Suave cerca del centro** (corregido por el usuario:
    «hipersensible»): 2,5 cm sin efecto y del todo a un lado con lo que diga «Vuelo: recorrido de lado» (15 cm de serie, de 8
    a 30: más, menos sensible); el asistente lo cambia a tu gusto. **La sensibilidad de cada eje, en los ajustes** (pedido del
    usuario como desarrollador): «Vuelo: recorrido de lado», «Vuelo: recorrido para bajar» (13 cm de serie), «Vuelo: recorrido
    para subir» (la pica, 18 cm), «Vuelo: fuerza del aletazo» (100 %) y «Vuelo: velocidad al subir y bajar» (100 %).
    **Tan vivo como sobre el mapa** (pedido del usuario: «no es tan responsivo como en el caso de los mapas, ni a los lados ni
    al subir y bajar»; «Avance solo» no tiene que ver: solo cambia lo que avanzas): de lado, el doble de deprisa (escorado del
    todo, a más de 3 m/s en medio segundo) y con menos inercia; el sitio de lado, de 2,4 a 3 m por cada lado; el horizonte se
    ladea algo más al deslizarte (unos 9°, como sobre el mapa); y subir y bajar, casi el doble de deprisa (con los brazos
    estirados, más de 2,5 m en un segundo; con el pecho abajo, más de 3), con poco más de media inercia.
    **Estelas de vapor** (pedido del usuario: «para darle sensación de velocidad… una muy tenue estela como de vapor blanco,
    como el que dejan los aviones»): volando sobre el recorrido, hilos blancos muy tenues pasan a tu alrededor (por delante,
    arriba, abajo y a los lados; nunca a menos de 1,6 m de la cabeza), nacen lejos y corren a la velocidad del vuelo, más
    visibles cuanto más deprisa vas. Sustituyen, volando, a las estelas verdes del turbo.
    **La altura, como un ave** (de serie desde el 28/12/2026; pedido del usuario: «mira… la mecánica del vuelo en flexiones»; `wing.ts`). Con la media flexión,
    descansar con los brazos estirados te subía sin fin, ir recto pedía aguantar una postura quieta y hacer flexiones solo te bajaba: el ejercicio no servía para
    volar. Ahora **con los brazos estirados planeas recto**; **cada flexión es un aletazo**: subes a la vez que tu pecho, tanto como hayas bajado (la altura
    responde a la cabeza, no solo al acabar la flexión), y a buen ritmo corres más; **bajar el pecho** desciende enseguida, pero el **picado** crece al
    **aguantar abajo** (una flexión seguida, rápida o de tres segundos, siempre acaba más arriba); al empujar remontas buena parte de lo caído y, si **estiras los
    brazos despacio, te quedas a esa altura**. A buen ritmo te mantienes arriba sin irte al techo. La explosiva sigue siendo la subida brusca y la pica, el freno.
    Se elige en «Vuelo: cómo subes y bajas». Los otros mandos:
    **Media flexión** (el de antes; elegido entonces por el usuario entre tres: la reglilla de altura no respondía a la cabeza con el
    aleteo): **aguantando a media flexión vuelas recto**; con los brazos estirados (la cabeza arriba), **subes**; con el pecho
    más abajo de la mitad, **bajas**, más deprisa cuanto más lejos (la mitad, la de «Vuelo: recorrido para bajar»). Al
    despegar subes solo hasta la altura de vuelo. **La pica frena** (y manda: en pica ni subes ni bajas). **Una explosiva,
    una subida brusca** de unos 2,5 m (pedido del usuario: «hago la flexión desde la mitad del recorrido hacia arriba de
    forma brusca y no subo»; antes era un empujón que se apagaba en menos de un metro): vale **desde la mitad de la flexión**
    y sin estirar del todo, y se compara con **lo deprisa que suben tus flexiones normales** (lo aprende el juego o lo mide
    el asistente); con vibración fuerte y «¡Arriba!» las primeras veces; de canto, un **giro** (se llamaba «tonel» y, con los barriles de los premios,
    se entendía como un barril que no estaba). Y, en el mismo ajuste, **posición** (tu altura sale de tu pecho; la pica sube) y **aleteo** (cada flexión, un aletazo; abajo quieto,
    el picado).
  - **Acelerar con marchas y frenar con la línea de las manos** (propuesto por el usuario: «las gafas detectan las manos que
    están en el suelo»): con las dos manos apoyadas y a la vista, **la cabeza por detrás de la línea que las une frena** (la
    pica también, porque echa la cabeza atrás), **aguantándolo casi un segundo** (pedido del usuario: «para parar tengo que
    quedarme atrás un tiempo prudencial, pero cuando retrocedo para dar el empujón hacia adelante, también se para»; con un
    cuarto de segundo, el retroceso para coger impulso ya frenaba), y **tras cada impulso, el retroceso y la vuelta no
    frenan**; con el asistente, lo que tarda tu retroceso, con margen. Sobre el mapa, igual. **Para acelerar, las marchas** (propuesto por el usuario: con la cabeza por delante de la
    línea había que retrasarse para coger impulso y el juego lo leía como frenar; «un empujón brusco hacia delante manteniendo
    el plano de la flexión, sin bajar ni subir demasiado, para acumular marchas»): **cada empujón brusco de la cabeza hacia
    delante** (al menos 7 cm, deprisa y sin subir ni bajar casi: una flexión no cuenta), **desde donde estés**, es **una
    marcha más** (hasta 5; «¡Impulso! Marcha 3», con un golpe de aire y vibración): cada marcha, un 15 % más que la máxima,
    sin necesidad de flexiones; se van perdiendo despacio (una cada 8 s más o menos) y de golpe al frenar. Sobre el mapa, el
    mismo empujón es su marcha. Volando ya no hay acelerón de la plancha (el peso adelante): el empujón es la marcha. **Sin
    acelerones ni parones que no pidas** (segunda caja negra del usuario: «cada cierto tiempo el vuelo da acelerones y parones
    que no corresponden a ningún movimiento»): con la media flexión, bajar el pecho es solo bajar (el picado ya no da un
    acelerón de golpe a la máxima; con el aleteo, aguantar abajo quieto sigue ganando marcha, poco a poco); posado,
    despegando o entre tramos, lo que te muevas no cuenta como echarte adelante o atrás (al despegar se leían 30 cm adelante
    que tardaban medio minuto en olvidarse); y la referencia te sigue en unos 4 s (con 8, recolocarte un poco hacia atrás
    frenaba varios segundos). **Se lee lo que te echas adelante o
    atrás respecto a como sueles estar** (con la caja negra del usuario: con una referencia tomada una sola vez, bastaba
    recolocarse un palmo para que el juego leyera «atrás» y frenara del todo durante minutos, sin dejar subir): la referencia
    te sigue despacio (unos 8 s), así que recolocarte se olvida solo y un gesto se lee siempre. El vaivén de cada flexión no
    acelera (se suaviza y hay 5 cm sin efecto). Si las gafas no ven las dos manos, se mide respecto al centro del vuelo. **De
    lado y adelante se mide el cuello, no las gafas** (pedido del usuario: «girar la cabeza no debería hacer que el vuelo
    gire»): girar la cabeza para mirar no te desvía; te desvía mover el cuerpo a un lado. Vale también sobre el mapa.
  - **Que se vea lo que haces**: tu **sombra** de ave en el suelo, con el pico hacia delante (se ladea con la escora, se pliega al picar, se abre en pica
    y bate en cada aletazo); **sin alas** (corregido por el usuario con su vídeo: pegadas a la cabeza salían delante y detrás
    y tapaban la vista); el viento al picar, un golpe de aire al aletear y un siseo al frenar; la **ventana de cada reto**: un **marco verde brillante con flechas que señalan hacia
    dentro**, «pasa por aquí» (opción A del usuario: las franjas de luz se veían azul pálido y no se entendían), bajo el
    puente, al lado libre de la columna y en la raja de la grieta; y **dos reglillas** en el suelo, por delante de las manos (dónde vas de lado y
    a qué altura, con la ventana del reto que viene en verde: «Vuelo: instrumentos», de serie sí).
  - **El asistente de calibración de los mandos** (propuesto por el usuario: «un asistente que te pida hacer todos los
    movimientos y que el usuario, al hacer cada movimiento, diga si está bien o no… tras hacer todos los movimientos, hará
    un vuelo de prueba»; sustituye al de «Demasiado · Bien · Poco»): en el vuelo en plancha (sobre el recorrido y sobre el
    mapa), **en el vuelo de pie** (pedido del usuario: «quiero que el asistente también aparezca en vuelo de sentadillas») y
    en el parapente. Sale **la primera vez y cuando quieras** (elegido por el usuario; **en cada vuelo, el suyo**, y **hasta que
    se acaba y se guarda una vez**: el usuario, «¿por qué no sale el asistente en parapente?… debería salir al menos una
    vez»; antes contaba como visto en cuanto empezaba y, si se cortaba, no volvía a salir): «Vuelo: asistente en la próxima
    partida» o, desde la pausa y la tira de la muñeca, **«Calibrar los mandos»** (sobre el recorrido, tras el próximo portal;
    sobre el mapa y en el parapente, ya). Paso a paso, te pide un movimiento (las veces que haga falta, contadas), lo mide y
    te dice lo que ha entendido («Explosivas a 0,62 m/s; normales, hasta 0,31 · la subida brusca, desde 0,44»), y contestas
    **soltando una mano y pulsando** (elegido por el usuario): **Bien** o **Repetir**; si no lo ha notado (o lo que haces
    no se distingue, como unas explosivas igual de rápidas que las normales), **Repetir** o **Saltar**. Al acabar, **el vuelo
    de prueba** con todo lo medido, hasta «Ya está», y **¿Todo responde bien?**: «Todo bien» lo guarda; «Calibrar otra
    vez», desde el principio. Midiendo, el vuelo se queda en el sitio (sobre el recorrido, con el mundo esperando; sobre el
    mapa, quieto en el aire; en el parapente, planea solo y los remos no cuentan para la oleada).
    - **En plancha**: escorarte a cada lado («Vuelo: recorrido de lado»), sobre el recorrido bajar el pecho («para bajar»),
      tres flexiones normales y dos explosivas desde la mitad (la subida brusca pide algo menos que tus explosivas y bastante
      más que tus normales), dos impulsos adelante (la marcha) y frenar con la cabeza atrás (desde dónde y cuánto aguantar:
      más que tu retroceso para coger impulso). Las teclas, en el suelo delante de las manos.
    - **De pie**: de esquiador y agachado, aguantando (las posturas se separan a medio camino entre lo que haces), la zancada
      lateral a cada lado (en zancada, el tronco), adelante y atrás, y el salto. Las teclas, delante del pecho, al alcance.
      **Cada paso dice de qué postura se parte y a cuál se va** (pedido del usuario: «el juego parte de la idea de que el
      usuario está SIEMPRE en la posición de esquiador»): «De esquiador → zancada lateral a la derecha → vuelve a esquiador»,
      «De pie y derecho → salta → vuelve a quedarte de pie». **Cada vez cuenta al volver a la postura de partida** (tomada
      donde estés quieto un momento; el salto, sobre tu altura de pie): pasar de pie a esquiador no cuenta como un salto (con
      un solo salto se daba por hecho el paso de dos).
    - **El vuelo de prueba, con su lista** (pedido del usuario: «el vuelo de prueba no tiene nada»): el panel lista cada mando
      (subir, bajar, virar, marcha, frenar, subida brusca; en plancha, de lado, subir, bajar, la explosiva, la marcha y frenar)
      y lo marca con ✓ al hacerlo, con un aviso y un sonido; con todos, «¡Todo probado!» y «Ya está».
    - **En el parapente**: tres remos normales y dos explosivos (explosivo, entre medias), tirar más de cada brazo, aguantar
      arriba y, en el combate, dejarse caer de golpe. Las teclas, entre las manos que agarran las paralelas, de cara a ti.
  - **Los retos, a la medida de los gestos**: el tiempo antes de cada uno es el de su gesto (la grieta, 4 s; el puente y el
    aro, 3 s; lo demás, 2,4 s; en el primer tramo, un 40 % más; «Volando: tiempo entre retos» y el rango); dos seguidos que
    piden ir arriba y abajo, el doble; el primer tramo, solo premios (aros, corrientes y frutas); columnas y puentes desde el
    segundo; grietas desde el tercero; y cada ventana se alcanza con medio gesto.
  - **B, con la tabla de equilibrio** («Volando: con tabla de equilibrio»): inclinarla a un lado (una muñeca más baja) se suma
    a escorarte (solo con las dos muñecas a la vista y estables, y pasados unos 2°) y echar el peso adelante baja en proporción.
  - **C, la pica**: subir la cadera (la cabeza atrás) frena en el aire y remonta, en proporción.
  - Los retos: **aros de luz** que flotan bajos (por dentro, en picado; **grandes, y al pasar por uno se abre a tu alrededor y
    se desvanece, con chispas doradas delante, sonido y vibración**: pedido del usuario, era poco satisfactorio), **columnas** de roca (escorarse al otro lado),
    **puentes** de roca (picar para pasar por debajo), **grietas** en una pared de roca (de canto, por la raja; **de canto, el
    vuelo sigue recto**: corregido por el usuario, «al ponerme de canto la cabeza siempre se desplaza y nunca se mantiene la
    trayectoria recta»: mientras ladeas la cabeza y un instante después, no te deslizas de lado), **corrientes
    de aire** (te suben sin aletear; **una columna de luz turquesa en espiral**, como las térmicas del parapente, de 12 m a lo
    largo del camino: antes eran remolinos de polvo blanco que, de lejos, el usuario veía como «humaradas» sin sentido) y **frutas en fila**. Las columnas, los puentes y las grietas, si fallas: frenas a la mitad
    y se rompe la racha, sin vidas; los aros, las corrientes y las frutas son premios. Sin barriles.
  - **Los voladores enemigos** (pedido del usuario: «añadamos también enemigos volantes, siendo el dragón oriental de barras el
    jefe final… la misma dinámica que en plancha a un brazo: cuando el usuario levante el brazo salga un rayo… solo un par por
    tramo, configurable»): en cada tramo salen **«Volando: enemigos por tramo»** (2 de serie, de 0 a 6), repartidos por él y
    como mucho dos a la vez: la abeja y el murciélago y, desde el segundo tramo, el pulpo volador (los del catálogo). Se te
    ponen **delante y algo por debajo** (en plancha se mira al suelo) y te siguen a tu lado; **de uno en uno, se echan atrás y
    rugen** (el aviso) y atacan: los pequeños **se lanzan a por ti** y el pulpo **escupe plasma**, adonde vas a estar si sigues
    igual. **Se esquiva cambiando de lado o de altura al verlos lanzarse o escupir** (al echarse atrás todavía te apuntan). Si
    te dan, frenas a la mitad y se rompe la racha, sin vidas; esquivado, unos puntos. **Tu rayo, como en la plancha a un
    brazo**: levantar una mano (más de 18 cm sobre donde se apoya, un tercio de segundo, con la otra apoyada) lanza un rayo
    desde ella al que va a atacar o, si no, al más cercano (con la diana de Combate encima); con las dos arriba, no. La abeja y
    el murciélago caen de uno; el pulpo, de dos. **Como en la plancha a un brazo de Combate** (corregido por el usuario: «ni
    la diana está bien colocada alrededor del enemigo, ni aparecen las vidas que le quedan, ni el rayo sale de la mano»): la
    diana, rodeándolo; encima, **sus cuentas de vida** (las bolitas doradas de Combate, más grandes cuanto más lejos: a 10 m,
    las de siempre eran un punto); y el rayo, con su fogonazo, desde la mano que levantas hasta él. Al cruzar el portal, los que quedan se van. **El jefe, el dragón oriental de
    Barras** (rojo y oro, algo más pequeño que el del cielo): en el último tramo de la partida (sin fin, cada cinco), a media
    altura del tramo, **te corta el paso** (el mundo espera) y escupe ráfagas de tres bolas de fuego, algo abiertas; con ocho
    rayos, derrotado («¡DRAGÓN DERROTADO!») y sigues hasta el portal. En la chuleta, «Levanta un brazo → rayo a los voladores».
    **Se pueden esquivar de verdad** (encargo del usuario del 23/12/2026): antes de lanzarse cogen carrerilla hacia
    atrás; apartarse al verlos venir ya vale (antes te alcanzaban igual).
  - **Sin cofres ni aterrizar: el portal de cada tramo** (pedido del usuario: «no hará falta bajar ni abrir cofres, sino
    únicamente pasar por el portal»; sustituye a aterrizar ante cada cofre): cada tramo acaba en un **portal en su muro de
    nubes**, en un sitio fijo (a un lado y a una altura distintos en cada tramo: hay que apuntar a él, con la ventana verde de
    las reglillas). Por dentro, «¡Por el portal!», un destello y puntos: **ese es el logro del tramo** (pedido del usuario: «quita los
    cofres, que no tienen sentido e interrumpen el flujo del vuelo: el logro será simplemente cruzar el umbral al siguiente
    entorno»): sin cofre, sin premios flotando, sin descanso ni parada, **el vuelo sigue** y empieza el tramo siguiente (el del
    último tramo de cada mundo lleva al mundo nuevo). **Si no atinas, chocas** con el muro de nubes: un reventón de nubes, frenas en seco, se rompe la
    racha (sin vidas) y el choque te echa unos 14 m atrás para que vuelvas a intentarlo (el aviso dice hacia dónde: «El
    portal, más arriba»). A la tercera, el portal viene a ti (la pelea siempre se acaba). **Las frutas suenan al cogerlas**
    (pedido del usuario: sin sonido no se sabía si se habían cogido), también en la Travesía a pie.
  - **Sobre el mapa** (pedido del usuario: «volar por Google Maps 3D» con los movimientos del vuelo; vía A, Cesium ion, con su
    cuenta gratuita): con una ciudad en «Volando: sobre el mapa» (Madrid, París, Nueva York o Roma) y la clave de Cesium ion del
    jugador en la página («Volar sobre el mapa»: cada jugador, la suya; no va dentro del juego publicado), en vez del recorrido
    se vuela sobre el mundo de verdad (los mapas 3D de Google). **Vuelo libre** (pedido del usuario: «explorar con su cuerpo
    volando, sin límites»): sin tramos, cofres, mundos ni portales (la ronda no se acaba sola: se acaba desde la pausa), y por
    todo el mundo, empezando en la ciudad elegida.
    - **Solo el cielo y el mapa** (pedido del usuario: se mezclaba un campo alrededor de Nueva York): sin foto de fondo, valle,
      luciérnagas, estelas de viento ni la plataforma de los pies; el cielo, azul y, cuanto más alto, más oscuro, hasta el negro
      del espacio.
    - **Sin techo** (pedido del usuario: «incluso a la estratosfera»): cuanto más alto vas, más deprisa subes y más deprisa
      avanzas (a ras de ciudad, como un ave; desde el espacio, países enteros).
    - **La altura, como un ave** (de serie, igual que sobre el recorrido): cada flexión, un aletazo de unos 40 m (más cuanto más alto vas) que además te hace
      correr hasta casi la mitad más si llevas buen ritmo; con los brazos estirados planeas, bajando muy despacio; **aguantar abajo es el picado**, que gana
      velocidad y la gasta poco a poco al remontar; dejarte caer de golpe y quedarte abajo, el picado brusco. Una flexión seguida, por rápida que baje, no es un
      picado. Con «Vuelo: cómo subes y bajas» en cualquier otra opción, lo de antes:
    - **La altura, con la flexión entera** (pedido del usuario: «elevarme al estirar los brazos… una caída en picado bajando al
      suelo en la flexión»): con **los brazos estirados, subes**; a **media flexión** (la cabeza de un palmo a un palmo y medio
      por debajo), **recto**; **más abajo, bajas**, más deprisa cuanto más bajo; y con **el pecho en el suelo, el picado**
      (bajas a toda velocidad y ganas marcha). Aquí no cuentan «Vuelo: recorrido para bajar» ni la pica: cuenta lo alta que va
      la cabeza entre el suelo y arriba de tu plancha, que **se afina sola** (si calibraste algo encogido, en cuanto estiras
      los brazos de verdad esa es la nueva altura de arriba). **Vuelo rasante**: el suelo y los tejados te sostienen a 7 m.
      **Rasantes y subidas bruscas** (pedido del usuario: «sigo viendo complicado hacer vuelos rasantes y elevaciones bruscas,
      ni siquiera cuando hago una bajada brusca en la flexión»; elegidas «las dos cosas»): subir y bajar va **el doble de
      deprisa** y con zonas más anchas, y **la flexión de golpe** es una maniobra: **subir de golpe** (una flexión explosiva) es
      una **subida brusca** de unos 30 m y **dejarte caer de golpe** al suelo, un **picado** de otros tantos (más cuanto más alto
      vas), arrancando y frenando suave, con vibración fuerte, un golpe de aire y «¡Arriba!» o «¡Picado!» las primeras veces;
      una flexión a ritmo normal no lo hace. **La mitad de inercia** al virar, al subir y bajar y con la marcha (el parapente de
      Barras, con su mando, sigue como estaba).
    - **La marcha, acumulativa** (pedido del usuario): **cada impulso brusco hacia delante es una marcha más** (hasta 8; con su
      vibración, su golpe de aire y «¡Impulso! Marcha 3») y **se mantiene** aunque vuelvas a tu sitio; echado adelante y
      aguantando, sube poco a poco; **echado atrás, frenas** (aguantándolo casi un segundo, como sobre el recorrido; más cuanto más atrás, hasta pararte: «Frenado · un impulso
      adelante para arrancar»). Empiezas en la primera.
    - **Con inercia, como un ave** (pedido del usuario: «el giro es una sacudida que se frena en seco»): escorarte te ladea y el
      ladeo te hace virar; entra y sale del viraje suave y, al enderezarte, sigues virando un poco. El horizonte se ladea al
      virar (unos 9°; «Volando: ladearse al virar» lo quita si marea). Subir, bajar y la marcha, igual: sin
      tirones.
    - **No se atraviesa nada** (pedido del usuario: «si me tropiezo con un edificio, entro dentro de él»): el suelo y los
      tejados te sostienen (nunca a menos de 7 m) y ante una pared frenas hasta pararte a unos metros («¡Un edificio! Vira o
      sube»).
    - **Los aros, por encima de los monumentos** (el usuario los veía enterrados en edificios: estaban al otro lado de la
      ciudad, con el este y el norte al revés): cada aro, grande (40 m de radio), con su borde de abajo **40 m por encima de lo
      más alto que tenga alrededor** (200 m a la redonda, como en el parapente: pedido del usuario, salían entre edificios y
      con los mandos de pie costaba pasar), de cara a ti (se entra por donde vengas) y con un haz de luz hacia arriba que se ve de lejos.
      Solo cuenta si pasas por dentro (su nombre, puntos, sonido y vibración); no hay aros fallados: el que viene espera. El
      marcador dice a cuánto está y si hay que subir o bajar. **La flecha verde y los créditos, sin estorbar** (pedido del
      usuario: molestaban, grandes y justo delante de la cara al mirar abajo): la flecha, pequeña y más adelante en el suelo,
      **solo sale cuando el aro no te queda de frente** (yendo hacia él no hace falta); los créditos del mapa, pequeños y
      hacia los pies, bajo el cuerpo.
    - **La nitidez** («Volando sobre el mapa: nitidez»: Fluido, Normal, Alta de serie y Máxima) y empiezas a 260 m del suelo
      (desde más alto la ciudad se ve mejor: de cerca, los edificios de Google se ven algo derretidos). **Primero lo de cerca**
      (con el registro del usuario: pidiendo la ciudad entera hasta el horizonte había siempre más de 1.000 trozos esperando,
      lo de debajo llegaba lo último y el juego iba a 17 imágenes por segundo): solo se pide lo que se va a ver, lo más
      cercano primero; se ve hasta unas 30 veces tu altura (a 260 m, unos 8 km), con **calima** al fondo. **Lo de cerca,
      nítido desde el primer momento** (pedido del usuario: los edificios se veían «fundidos» un par de minutos y luego
      bien, porque mientras había cola se aflojaba la nitidez de todo el mapa y la ciudad se cargaba hasta tres veces): lo
      de debajo de ti y alrededor se pide ya a la nitidez elegida; **lo lejano, con menos detalle** (la mitad al fondo, entre
      la calima; con mucha cola, menos todavía, solo lo lejano); y solo volando muy deprisa para tu altura se afloja algo
      lo de cerca (pasa tan rápido que no se aprecia). **Nunca quedan huecos sin mapa** (el usuario, con su vídeo: trozos de
      cielo donde faltaba ciudad, lo demás sin afinarse y cambiar la nitidez en la partida no hacía nada; su registro: la
      memoria del mapa se llenaba a los 18 s y desde ahí no se cargaba ni un trozo más): la memoria del mapa no se llena
      nunca; si la ciudad pide más de la que hay, el detalle se afloja solo, primero lo lejano y, si no basta, lo de cerca,
      y vuelve poco a poco cuando hay sitio. **La nitidez se cambia en plena partida** (desde la pausa) y se nota al momento.
      **Sin parpadeos** (vídeo del usuario: muy alto, los edificios parpadeaban): la nitidez solo cambia a saltos claros (no
      un poco cada medio segundo, que hacía que los trozos del borde cambiaran de detalle una y otra vez), y se ve y se pide
      mapa como mucho a 40 km (muy alto se pedía hasta 186 km y el juego iba a 4-8 imágenes por segundo). **Al acabar,
      todo suelto** (con el diagnóstico del usuario: tras volar de pie sobre Nueva York, el parapente y hasta los menús
      iban a saltos hasta salir de la VR): el mapa guarda menos «por si vuelves»; al acabar la partida se queda solo con el
      sitio de salida (por si hay «Otra ronda») y, al elegir otro modo o empezar otra cosa, lo suelta todo y cierra lo que
      abría los edificios; el diagnóstico apunta lo que se ha soltado y lo que ocupa la memoria.
      **Se ve antes** (pedido del usuario el 28/12/2026: «mira los mapas, que siguen tardando bastante en cargarse»):
      **primero, el boceto** (la ciudad entera con poco detalle, en un par de segundos) y encima, de cerca a lejos, la nitidez
      elegida: ya no hay huecos de cielo mientras llega; lo mismo a los lados y detrás, para cuando giras la cabeza; **desde
      el menú**, con el vuelo elegido, el sitio de salida se va bajando solo; «Otra ronda» no lo baja todo otra vez; y,
      hasta que se ve el suelo, no se echa a volar (unos segundos como mucho, con «Cargando el mapa…»).
    - **Desde cualquier lugar del mundo** (elegido por el usuario: «1 y 2»; «¿por qué hay que limitar a ciudades concretas?»):
      en «Volando: sobre el mapa», además de las cuatro ciudades, **«Tu lugar»** (unas coordenadas o un enlace largo de Google
      Maps pegados en la página, en «Volar sobre el mapa» → «Tu lugar»; viaja con la sincronización) y **«Donde lo dejaste»**
      (donde acabó tu último vuelo, a la altura y con el rumbo que llevabas). Empiezas a 260 m sobre lo que haya debajo, sea
      una playa o el Everest. (En el parapente de Barras, desde un lugar no hay aros ni flecha: el marcador dice por dónde
      vas.)
    - **Algo de juego en el vuelo libre** (pedido del usuario: «meter elementos que le den sentido al viaje libre»; elegida
      la recomendación de la IA, «A + B + D»), solo en la Travesía:
      - **Aros por todas partes, sin prisa** (A): desde un lugar cualquiera, los aros salen solos por delante, uno tras otro
        (más lejos cuanto más alto vas: a 260 m, unos 400 m), algo torcidos, numerados («¡Aro 3!»), con la flecha y el haz de
        luz; si te alejas mucho, salen otros delante de ti. En las ciudades, la ruta de monumentos de siempre. **El aro
        espera**, pero llegar pronto da más puntos (de 400 recién salido a 200 pasados 40 s).
      - **Frutas a ras de tejados** (B): cada 18-30 s, una hilera de seis frutas grandes (con un resplandor suave detrás) por
        delante, en curva, flotando 14 m por encima de lo que tengan debajo; se cogen pasando a través (sonido, chispas,
        vibración, puntos). Cada una llena la **energía** (el marcador la dice); llena, **turbo**: 8 s un 60 % más deprisa
        («¡TURBO!»). Invitan a bajar a ras de ciudad.
      - **Los edificios, sólidos para los enemigos** (pedido del usuario: «los enemigos no pueden meterse dentro y atravesarlos»):
      cada volador mira lo que tiene debajo y, si es un edificio más alto, sube suave hasta pasarle por encima (3 m; el
      dragón, 8).
    - **Voladores y el dragón** (D): los de la Travesía volando (abeja, murciélago y, tras derribar dos, el pulpo volador), con
        «Volando: enemigos por tramo» (aquí, uno cada 60 s entre ese número: con 2, uno cada 30 s; como mucho dos a la vez; con
        0, ninguno); delante y algo por debajo, te siguen; se echan atrás, rugen y atacan, y **se esquivan virando, subiendo
        o picando** al verlos lanzarse. Tu rayo, levantando un brazo (como volando sobre el recorrido). Si te dan, vas algo
        más despacio, pierdes una marcha y se rompe la racha, sin vidas, como mucho una vez por ráfaga. **El dragón no te
        para** (el usuario: «cuando sale el dragón no hay avance, ¿tiene sentido?»; sobre el mapa no hay paso que cortar):
        antes, cada bola te dejaba a la mitad y sus ráfagas de tres te dejaban casi parado. **El dragón oriental**, cada 4 minutos (no te corta el paso:
        no hay paso), con sus ráfagas de fuego y ocho rayos para derribarlo. En la chuleta, «Pasa por frutas → energía» y
        «Levanta un brazo → rayo a los voladores».
    - **De pie: las piernas son el motor** (pedido del usuario: «el movimiento del cuerpo en sentadilla —normal y a los
      lados— y también zancada como mandos en el vuelo»; elegida la propuesta recomendada, con un cambio suyo: «la zancada
      lateral es lo que permite virar de forma natural a un lado y a otro, no virajes bruscos»): con «Sentadillas» o
      «Zancada» y «De pie: volar sobre el mapa» (y la ciudad o el lugar de «Volando: sobre el mapa»). **Las posturas, bien
      marcadas** (pedido del usuario: «la posición de esquiador sea la de avance normal…», y luego: «demasiado sensibles: la
      calibración inicial se hará con el usuario de pie… y calcular cuándo se agacha, cuándo salta y cuándo está más o menos a un
      70 % de su altura (el esquiador). El cambio de una postura a otra tiene que ser bien marcado»; sustituye a «cada sentadilla,
      un aletazo»): se calibra **de pie y derecho** (tu altura de los ojos) y, de ahí, **de pie** (más del 88 %) **subes**; **de
      esquiador** (hacia el 70 % de tu altura) **vuelas recto**; **agachado** (menos del 60 %) **bajas**. Entre una y otra hay
      margen, y un cambio solo vale aguantándolo un cuarto de segundo: moverte un poco o un instante no cambia nada; y subir,
      bajar y virar arrancan suaves, sin latigazos. **La zancada lateral
      vira** hacia ese lado, tanto como te apartas (la cabeza: del todo a unos 45 cm; 13 cm no cuentan), aguantándola sigues
      virando y al volver al centro te enderezas. En zancada, **inclinar el tronco a un lado**
      (del todo a unos 22 cm). Lo que la zancada te baja la cabeza no cuenta como bajar. **El salto, una subida brusca** (unos
      30 m); **agachado un rato** (más de un segundo; la sentadilla al máximo no se toma por el burpee: solo es burpee con la
      cabeza a menos de 55 cm del suelo), **el picado**, cada vez más deprisa (al levantarte, se acaba); **la
      zancada adelante** (en zancada, el tronco adelante), **una marcha más** (se van perdiendo despacio, una cada 12 s, hasta
      la primera; la cabeza, 30 cm adelante); **la zancada atrás** (25 cm atrás), **frenas hasta pararte** (parado, otra zancada adelante arranca); y **el burpee, el cohete**
      (unos 100 m de golpe y la marcha máxima). Cada repetición, además, **carga un rayo en cada mano, como en Combate: una
      sacudida hacia un volador lo lanza** (con su diana). **Tu sitio y tu frente te siguen** (pedido del usuario: «es probable
      que el usuario gire levemente durante el juego… cuando se ha desplazado ya no controla el vuelo, porque es incapaz de
      llevar su cuerpo al punto de partida exacto»): quieto en tu sitio (sin zancada), el centro te sigue en un par de
      segundos y el frente gira poco a poco hacia donde miras, así que las zancadas son siempre a tu lado y hacia tu frente de
      ahora; y si te quedas quieto fuera de tu sitio un rato (unos 8 s: desplazado sin darte cuenta), el centro también te
      sigue, despacio (una zancada lateral aguantada más de eso se va suavizando). **La brújula del suelo** (la propuesta del
      usuario): a tus pies, tenue, tu sitio (un círculo turquesa), «MARCHA» delante, «FRENO» detrás y «VIRA» a cada lado,
      girada hacia tu frente, y un punto donde estás tú (turquesa en tu sitio; naranja fuera). **Sin «¡Baja más!»**: volando
      de pie, las posturas son sentadillas a medias a propósito y el juego no corrige la sentadilla. De pie el horizonte no se ladea al virar (marea más):
      «De pie: ladearse al virar», apagado de serie. Con todo lo demás del vuelo libre (aros, frutas, voladores y el dragón).
      La chuleta, «VOLAR DE PIE». *En pruebas*.
      **Las paradas en azoteas** (de la misma propuesta): el **combustible** se gasta volando (lleno, unos 4 minutos; el
      marcador lo dice); con poco (35 %), «¡Poco combustible!» y sale un **helipuerto** por delante (un disco con la H sobre
      lo más alto que haya debajo, una azotea o el suelo, con un aro naranja y un haz de luz que se ve de lejos; la flecha del
      suelo, naranja, señala hacia él). Pasando por encima, cerca y bajo, **te posas** en él y el vuelo se para; toca una
      **tanda**, por turnos: **10 flexiones** (al suelo), **5 burpees** y **10 sentadillas con salto**, contadas en el aviso
      («3 de 10 flexiones»). Hecha, **el depósito se llena** y +300 puntos; **un salto, y despegas**. Sin combustible no te
      caes: se sube la mitad de deprisa. Si el helipuerto se queda muy atrás o tardas mucho, sale otro por delante.
    Los créditos del mapa («Google», lo exigen) se ven hacia los pies, al mirar atrás. Solo en la Travesía (en Barras no sale). Sin clave o
    sin de dónde salir, la Travesía de siempre. *En pruebas* hasta que el usuario lo dé por bueno en las gafas.
  - En la dura, sin flexiones un rato vas perdiendo altura poco a poco (nunca te caes); en la suave, el vuelo la mantiene. La
    caja negra del vuelo (`reparenaxr-flybox`, con el diagnóstico) graba los últimos 40 s para afinar los números con tu vuelo.
- Travesía de plataformas, **el desprendimiento** (pedido del usuario, para la plancha: mirando al suelo no se veían las rocas):
  donde van a caer, una **sombra en el suelo** que crece y se oscurece mientras caen. Y **lo que se coge con la cabeza**
  (frutas, barriles) se encoge al llegar a los ojos y desaparece a menos de 12 cm, como las chispas.
- Travesía de plataformas, **las cuestas** (elegido por el usuario: «el terreno entero ondula», para esforzarse más o menos):
  el sendero, el suelo, el césped y el paisaje suben y bajan juntos entre los retos; **cuesta arriba cada repetición te lleva
  menos lejos y cuesta abajo más**, con más inercia (sin repeticiones te sigues parando, también bajando). Lo que pide suelo
  llano (el cofre, el jefe, los huecos, las plataformas, los túneles, los islotes, el trampolín, la bifurcación) queda llano
  y a ras; cada colina sube y vuelve a bajar (la ronda no se alarga). El risco, lo más escarpado. El horizonte no se inclina
  nunca. *En pruebas*: «Sendero con cuestas» las pone (apagado de serie hasta que el usuario lo vea en las gafas y lo dé por
  bueno).
- Travesía de plataformas, **en zancada** (pedido del usuario; elegido de las propuestas): se juega con «Zancada», de pie con
  una pierna delante, en los cuatro mundos y con sus jefes, con **dos formas** (el mismo ajuste «Avance solo»): la **dinámica**,
  en la que cada bajada (sin dar pasos) te empuja, y la **estática**, en la que el recorrido viene solo. Bajar, agacharse;
  inclinar el tronco a un lado (algo menos que un paso), apartarse; un salto corto, saltar; bajada honda y salto, el supersalto;
  los brazos en cruz, planear; el tronco adelante, un acelerón. Sin túneles ni burpees. **El cambio de pierna** (opción 1 del
  usuario): las gafas no ven las piernas, así que el juego avisa («¡Cambia de pierna!») cada **«Zancada: bajadas con cada
  pierna»** (ajuste del usuario, 10 de serie) y confía en ti; en la estática, también si pasa un rato sin bajadas.
- Siempre en Cómic. Cada repetición empuja por un sendero del bosque; sin repeticiones, te paras. La velocidad sale del
  ritmo de las repeticiones y de lo hondo que se baja (más rápido e intenso, más deprisa). Más deprisa que al
  principio (es una prueba física: hasta 2 m/s por la «Velocidad de avance», de 60 a 200 %, 130 % de serie; con el turbo, un 20 % más), sobre una plataforma quieta bajo los pies.
  Turbo por racha: seis repeticiones seguidas a buen ritmo lo encienden (más deprisa, puntos ×2, estelas de viento); una floja,
  3 s sin ninguna o chocar lo apagan. El
  sendero serpentea (el mundo gira despacio a tu alrededor; «Sendero con curvas» lo quita si marea). Detrás, siempre paisaje.
- Cada oleada, un tramo con su paisaje (bosque, aldea, pradera del lago, pinar al atardecer), y se llama tramo (panel «TRAMO
  2 DE 5 · Aldea», las repeticiones que faltan en el marcador). El tramo no acaba a mitad de una parada, y las repeticiones
  hechas en una parada no cuentan para él. Los retos salen a lo lejos, entre la niebla (88 m), no de golpe cerca; la roca o
  el cofre que no se superan se apartan del sendero (nunca se atraviesan). Los retos piden **otro movimiento**
  que el que hace avanzar: con las piernas, troncos que saltar; con curl, ramas bajas para agacharse (frenan y rompen la
  racha, sin quitar vidas). Todo apoyado en el suelo, con su sombra.
- Paradas: el cofre con cadenas (se rompen con repeticiones de otro ejercicio; dentro, una llave —con tres, el tesoro— y
  una gema), el derrumbe (la roca, sólida —nunca se entra en ella; te paras a 1 m de su cara—, se embiste con zancadas: no se mueve con
  la zancada, y cada embestida —al llegar abajo y adelante, no al volver— la hace temblar y retumbar, y en la última se hace añicos que saltan por los aires), el arroyo sinuoso (de piedra en piedra con
  saltos; cada salto, el mundo baja y sube como si te elevara), el desfiladero que se desmorona (cada salto, al pilar siguiente; el de atrás se hunde) y los bandidos (solo
  esquivar: lanzan piedras con aviso largo —la alta, agacharse; la baja, saltar; la que va al cuerpo, apartarse— y, con 5
  esquivadas (6 desde el tercer tramo; encima, una bolita de vida por cada una que falta), caen muertos; cada esquivada les
  duele (gesto y quejido); al lanzar, voz de persona (nunca el siseo de las arañas), con su animación a su velocidad, la
  piedra desde su mano y en parábola; nada de puñetazos, que con el retraso de las manos en las gafas
  no daba tiempo; con la cabeza del personaje base y sin contorno). Lobos que te cortan el paso: salen a lo lejos, delante y a un
  lado (siempre a la vista: flecha roja encima, que se ve a través de rocas y árboles), y corren en diagonal a un punto del
  sendero por delante de ti; si llegas antes (con margen: basta con ir a su paso a buen ritmo; muerden a menos de 0,8 m),
  cruzan por detrás y se quedan atrás; si llegan antes, muerden. Se oyen: aúllan al salir, gruñen más fuerte según se
  acercan y rugen al morder. Sin enjambres.
- **No crear de cero enemigos ni elementos**: se usan los modelos que da el usuario (en `models/`); si no hay, se cambia
  el elemento. Las casas se montan con las piezas del Medieval Village.
- El marcador, siempre flotando a un lado (nada de columnas que vayan contigo). **En el lado despejado y más alto**
  (elegido por el usuario: el paisaje lo atravesaba y en el risco quedaba dentro de la pared): en el risco, siempre a la
  derecha, sobre el vacío; en los demás mundos, en el lado elegido, con el borde de abajo a 2 m (por encima de arbustos y
  rocas), y de ese lado el paisaje no pone nada alto (árboles, islotes, palmeras) que pase por él.
- El paisaje se dibuja todo junto, una pieza por modelo: que no pida más a la gráfica que el bosque de Combate.
- **Una sola agua para toda la app** (pedido del usuario: «aplica el diseño del agua de abdominales a todas las aguas, está muy bien lograda»): el mar de la costa pirata y el lago y los ríos de la cuerda usan el mismo mapa de ondas (tres capas que se cruzan y se alisan a lo lejos), reflejo del cielo, destello del sol y espuma en hebras (`WATER_GLSL`, `src/modes/arcs/river-water.ts`).
- El agua, realista (no una mancha azul): ondas que el viento eriza a rachas, reflejo del cielo y destellos; en el río,
  corriente con espuma y estelas en las piedras.
- **Entornos de Combate** (elegidos por el usuario de las propuestas: «1 y 2»): además de la fortaleza, el bosque y la isla
  pirata, **los mundos de la Travesía**: el **risco** (una meseta de roca con la pared y los pinos a un lado y, al borde, el
  mar de nubes con agujas de roca), las **islas en el cielo** (una isla de hierba que flota, con su borde de rocas y otras islas
  a lo lejos) y **la aldea** (una plaza con casas alrededor, barriles a su puerta y el bosque detrás), con los kits que ya hay;
  «Alternar» pasa por todos. Y **la hora y el tiempo cambian con las oleadas** («Hora y tiempo con las oleadas», de serie): de
  día, por la tarde, al ocaso, de noche (con estrellas) y al alba, por turnos; a veces niebla, lluvia o (en el risco y la aldea)
  nieve; la oleada del jefe, con **tormenta** (relámpagos y truenos). El cielo, la luz y la niebla cambian suave entre oleadas.
  La lluvia y la tormenta, también en la fortaleza; con fondo realista, solo el tiempo (la foto no cambia de hora).
  **Un entorno distinto en cada partida** (pedido del usuario, «Entorno distinto en cada partida», de serie): otro reparto de
  árboles, rocas, casas e islas, otros desniveles a lo lejos (colinas y hondonadas pasadas las compuertas; donde se juega,
  siempre llano), el sol por otro lado y otra hora para empezar. Se prepara al acabar la partida anterior (en el menú), no al
  empezar.
- **Paisajes con lejanía y con vida** (pedido del usuario: «aún más realismo… en los paisajes, que querría que fueran más
  inmersivos»): el campo acababa en una raya contra el cielo. Ahora, en todos los entornos de día y en el cementerio, **el horizonte
  nunca está vacío**: montañas nevadas, colinas y bosque, cada capa más azulada que la de delante; en el risco y las islas del
  cielo, cordilleras que salen del mar de nubes; en la isla pirata, costas al fondo; en el cementerio, colinas oscuras. **Hierba** a
  corros por todo el prado, que se mueve con el viento, y **tierra pisada** de cada compuerta a donde estás; en la Travesía, la misma
  hierba corre con el sendero. **Nubes con volumen** (blancas al sol, grises por debajo), que dejan pasar su sombra por el campo; un
  azul de cielo más claro. **Bandadas de aves** a lo lejos (gaviotas en la isla; de noche o con lluvia, ninguna), siempre altas y
  nunca encima de ti, y **bruma baja** entre las tumbas, al alba y con niebla. Todo cambia con la hora, el tiempo y la tormenta roja.
- **La fortaleza, un desierto de verdad** (pedido del usuario: «Mejora el realismo de los escenarios de Arcos»; es también el
  sitio de serie de Combate y Toques): antes, un suelo liso de un color, conos de colores apilados y rocas flotando en el aire.
  Ahora, **barro seco partido en placas** y, donde el viento la ha traído, **arena peinada en ondas**, con piedrecitas y el
  polvo que corre a ras de suelo; dunas bajas pasadas las compuertas (donde se juega, siempre llano); **mesetas de arenisca** con
  sus capas, sus grietas, churretes y su talud; ruinas de columnas estriadas (las rotas, con los trozos en el suelo) y arcos de
  sillares, un arco natural y rocas en equilibrio (**nada flota**), y dos sierras al fondo entre la calima. Cada cosa, donde
  estaba, y sin acercarse al sitio de juego.
- **Combate, más real** (pedido del usuario: «mejora el realismo de los distintos escenarios de Combate, sobre todo en
  aquellos ejercicios en los que hay compuertas»): **las compuertas, gastadas y con el barro de cada sitio** (antes, limpias
  y de un solo color, iguales en todos): manchas que rompen los planos lisos, churretes de óxido que bajan desde arriba y,
  desde el suelo, salpicaduras que suben irregulares hasta media pierna (polvo de arena en la fortaleza, tierra con musgo en
  la hierba, arena mojada en la isla, polvo de roca en el risco, tierra oscura en el cementerio); **apoyadas en el suelo**:
  una sombra oscura a lo largo de su base y, desde cada boca, **la tierra pisada** por los que salen, que se ensancha y se
  pierde a unos 5 m (antes parecían pegadas encima). **La hierba**, como la de la Travesía: menos chillona y con manchas
  grandes más verdes y más secas que no se repiten; y **sombras de contacto** bajo cada árbol, arbusto, palmera y roca de
  alrededor (las de verdad solo llegan a lo de cerca: lo demás parecía flotar). La forma de las compuertas no cambia.
- **Cada escenario, sus compuertas** (pedido del usuario: «prepara modelos de compuertas para cada escenario» y luego
  «implementa sin presentarme modelos previos»): la misma forma y el mismo funcionamiento (las hojas se deslizan, la boca es
  oscura, la baliza gira y avisa, sólidas igual), vestidas con lo del sitio: **la fortaleza**, las industriales de siempre;
  **el bosque, la aldea y las islas del cielo**, de madera (pilares y hojas de tablas, dintel de viga, herrajes de hierro) con
  bloques de piedra con musgo, y la baliza, un farol de luz cálida; **la isla pirata**, de madera blanqueada por el sol, con
  hierro oxidado, bloques de arenisca y barriles y un cubo; **el risco**, de piedra labrada con hojas de hierro; **el
  cementerio**, de piedra vieja con verjas de hierro negro, velas sobre los bloques, una calabaza y luz verdosa. Los adornos,
  de los kits del sitio (helechos, hierba y setas en la hierba), sobre los bloques y a su pie, nunca en la boca. **Al abrirse**
  (encargo del usuario del 23/12/2026: soltaban unas bolas blancas de dibujo que de noche deslumbraban): en la
  fortaleza, vapor de verdad que sale de sus cilindros; en los demás sitios, el polvo de su suelo, a ras del umbral.
- **Tus disparos iluminan lo que hay alrededor** un instante («Los rayos iluminan», de serie; no hacía nada): de noche, el suelo, los
  árboles y las compuertas se aclaran con cada rayo, bastante menos que con un relámpago, y más cuanto más fuerte es la carga.
- **El cementerio** (elegido por el usuario: «Sí, KayKit», la propuesta de los paquetes gratuitos; en Combate y Toques, en
  «Entorno (en VR)» y en el viaje por portales): de noche siempre (estrellas, niebla azulada y el cómic algo más oscuro), con
  una verja de hierro en corro abierta hacia las compuertas y su arco detrás, tumbas y lápidas a los lados y detrás, la cripta,
  farolas con calavera, faroles, velas, calabazas, árboles secos y, fuera de la verja, un bosque de otoño; y búhos. Del pack
  **Halloween Bits de KayKit** (CC0), que se baja desde las sesiones (está en GitHub).
- **Los esqueletos de KayKit salen del suelo** (de la misma propuesta): el **esbirro** (con hacha), el **guerrero** (espada y
  escudo) y el **mago** (bastón; ataca con un hechizo), del Character Pack: Skeletons de KayKit (CC0). No salen por las
  compuertas: **aparecen delante, a 5,5-8 m, saliendo de la tierra** (con su animación y un reventón de tierra) y, al acabar,
  echan a andar. Son la fauna del cementerio (con los zombis y los murciélagos) y se pueden elegir en Rivales; van con los
  ajustes de los zombis («Zombis: rapidez de gestos…»).
- **Viaje por portales** (elegido por el usuario: «que nunca tenga la sensación de pasar siempre por el mismo entorno»; en
  Combate y Toques, «Viaje por portales», de serie): cada **«Oleadas en cada entorno»** (2 de serie), al empezar la oleada, un
  aro de luz con su remolino llega desde el frente, te pasa por encima y, con un destello blanco, estás en otro entorno (la
  fortaleza, el bosque, la aldea, el risco, las islas del cielo y la isla pirata), en un orden distinto en cada partida y
  empezando en el elegido; el panel de la oleada dice adónde llegas. Los entornos del viaje se montan en el menú (cruzar no
  da tirones). Con fondo realista, no hay viaje.
- **Enemigos de cada entorno** (elegido por el usuario; Combate, «Enemigos de cada entorno», de serie): cada entorno trae su
  fauna en lugar de los marcados en Rivales: robots y diablillos en la fortaleza; zombis verdes, puglins, raptores y el
  demonio verde en el bosque; piratas en la isla; calaveras, demonios, yetis y cíclopes en el risco; aliens y demonios en las
  islas del cielo; zombis, calaveras y el lanzador en la aldea; y sus voladores. «Qué enemigos salen» sigue mandando.
- **La hora, las sombras, el viento y el sonido, en todos los modos** (encargo del usuario del 23/12/2026):
  - **La hora y el tiempo se notan en todo lo dibujado** («Hora y tiempo con las oleadas»; antes, de noche solo cambiaba el
    cielo): por la tarde y al ocaso, los árboles, la hierba, el suelo y las compuertas se doran; de noche, azul de luna, con
    luna y estrellas; nublado, gris y sin sombras duras; con tormenta, casi a oscuras, y cada relámpago lo aclara todo un
    instante. **Los enemigos, los obstáculos, lo que se coge y los avisos se leen tan bien como de día**: toman algo del tono de
    la hora, casi no se oscurecen y, de noche, llevan un filo de luna que los recorta. También en **la fortaleza** (su cielo
    era siempre de mediodía), en Flow con bastones, en Arcos y en los rápidos del río. Con un fondo realista la foto no cambia
    de hora: lo dibujado toma la luz de la foto (dorada, en las del sol bajo). A la luz de la luna, los colores del paisaje se
    apagan (la hierba verde vivo y las calabazas chillonas en plena noche no se creían).
  - **Al oscurecer se encienden las luces**: en el cementerio, los faroles, las farolas, las velas y las calabazas talladas, cada
    uno con su resplandor, que tiembla un poco, y su charco de luz cálida en el suelo; en la aldea y en la isla, las ventanas de
    las casas. También en el eclipse y con tormenta.
  - **Cada enemigo, su sombra en el suelo** (también los que salen de las trampillas, los de la Travesía y los caídos): bajo sus
    pies; en los que vuelan, redonda, justo debajo y más tenue y más ancha cuanto más alto, que así dice dónde está. Con el sol
    bajo se alargan; nublado, no. «Sombras» las quita.
  - **El viento mece las hojas, la hierba y las palmeras**, a rachas que cruzan el campo; más en el risco y en las islas del
    cielo, más con lluvia y mucho más con tormenta. En pausa, quieto. Lo que es un reto no se mece.
  - **Cada sitio suena a lo que es**: la isla y la costa, a olas (y gaviotas); los demás sitios al aire libre, a brisa y
    pájaros; de noche —y siempre en el cementerio y en el bosque de noche—, a grillos y viento, con búhos en vez de pájaros; el
    río, a agua que corre; y los golpes metálicos, solo en la fortaleza. **La lluvia se oye.** Al cambiar de sitio o de hora, un
    sonido se funde con el otro. Con Spotify, el ambiente sigue a cero, menos la lluvia, que se queda bajita.
  - **La roca, la madera y las hojas, con textura** (antes, de un color liso): la roca, con estratos, musgo en lo llano y
    grietas de cerca; las tablas, con su veta y sus nudos, cada una de un tono; las copas de los árboles, oscuras por dentro y
    claras por fuera, y cada árbol de un verde algo distinto. El arbusto rojo, de otoño.
  - **El río de los abdominales, con su bosque**: la orilla de barro, la hierba en lomas que suben, un bosque detrás y el cielo de
    la hora (antes, el de la fortaleza sobre una franja verde).
- Fondos realistas (fotos de Poly Haven en `models/fondos/`, ver su `LEEME.md`): en la Travesía, uno por tramo; en los
  demás modos, «Fondo realista» (Opciones → Entorno, 7 para elegir). Solo paisajes abiertos, al fondo con el bosque de cómic
  delante: los de bosque por dentro, ciudad y playa se quitaron (lo cercano se veía plano, de cartón). En Arcos, con
  fondo, sin compuertas: avanzas por el paisaje de la Travesía. (Hecho.) La pasarela es un camino de tablas que viene del
  horizonte y sigue detrás de ti; a los lados, lomas con el suelo del color de la foto y lo que crece en ella (prado y
  flores en el valle alpino, hierba seca y piedras en la meseta, pinares al atardecer…), que corren contigo. **Los arcos se
  levantan del camino**: vienen tumbados en las tablas y se alzan, bisagra en los pies, a la distancia de siempre (se
  entrenan los reflejos: ni antes ni después), con un crujido y algo de polvo. Los robots caen del cielo en la hierba del
  borde, lanzan su cuchilla y se van de un salto (abajo, en «los robots lanzan las cuchillas»; antes corrían de espaldas
  delante de ti: quitado por el usuario). Los árboles, por detrás del marcador. Cada partida, otro sitio («Entorno distinto en
  cada partida»); el paisaje no salta entre rondas.
- Su caricatura no habla de rayos: cada repetición empuja por el sendero.
- Los cofres (también el de Combate) dicen al aparecer qué hay dentro (en el marcador: no es un aviso de lo que viene); el de
  la Travesía, abierto, se esfuma con humo (no se aparta). **Al abrirse, lo que llevan sale flotando de su boca** (pedido del
  usuario: no se sabía qué contenían): un medallón por premio, con su dibujo y lo que es en grande (la llave n.º de 3, la gema,
  los puntos, las doradas del tramo, el tesoro; en Combate, la mejora, la vida o los puntos), uno tras otro, que sube en
  vertical y, arriba, se esfuma en chispas: recibido. **Sin el aviso grande de «¡Cofre abierto!»** (pedido del usuario: que se
  abre ya se ve y su letra pequeña no se leía). Medallones dibujados, no modelos: no hay llave ni gema en los kits.
- El césped del suelo gira y corre con el mundo (en las curvas, lo apoyado no patina sobre la hierba).
- **Más real** (pedido del usuario: «mejorar la estética y el realismo de las travesías»; `haze.ts` y `ground-look.ts`): el
  césped, de un verde natural como el de las fotos (no un verde puro), con manchas grandes de hierba más fresca y más seca que
  no se repiten, y a lo lejos fundido con el horizonte de la foto del tramo (sin raya entre el césped y el fondo); la neblina
  tira hacia ese horizonte (no azul claro); cada árbol, arbusto y roca del paisaje, con su sombra suave en el césped; y las
  hojas y flores, sin bordes ni copas blanquecinas de lejos (sus texturas, con el color de la hoja en los huecos
  transparentes: vale para todos los modos).


**Flow** (RepArena XR; pedido del usuario: «el ejercicio flow de apps como FitXR, Supernatural o FunFitLand»; elegido un modo
nuevo, «Flow», con sus dos modalidades, al ritmo de la música)
- **Al ritmo de la música**: el de la canción de Spotify o el de «Ritmo de la música»; sin ninguno, 100 pulsos por minuto.
  La primera nota de cada oleada cae en un pulso. Campo abierto, como en Supernatural: **sin compuertas**. **No quita vidas.**
  Cada oleada, como una canción corta (un compás por cada repetición pedida, 12 como poco).
- **Bastones** (elegido por el usuario: «la del bastón, más enérgica, con haptics en los mandos al golpear, con algunas dianas
  que requieren más fuerza en el golpe»; con **triángulos**): un bastón en cada mano (con mandos, empuñado en el puño cerrado,
  como la espada; con las manos desnudas, a lo ancho del puño): pomo y virola de metal, empuñadura de goma, caña de fibra de
  carbono y la punta, un tubo de luz del color de su mano (**azul la izquierda, naranja la derecha**). Llegan **dianas** de
  frente, al pulso, que pasan por delante de ti a medio metro: cada una **se rompe solo con el bastón de su color** y con un
  **golpe** de verdad (la punta, a más de 0,9 m/s: apoyarlo no vale); **más deprisa, más puntos y más vibración** (con
  mandos); se hacen añicos (esquirlas de cristal, chispas y sonido). **La diana fuerte** (dorada, más grande, con coraza de
  placas y vetas de luz) pide **un golpe fuerte** («Flow: fuerza de las dianas fuertes», 3,2 m/s de serie): floja, se
  agrieta (las vetas se abren y laten) y hay que volver a darle; rota, estalla con vibración fuerte. Las dianas siguen
  **arcos amplios** (los brazos barren de arriba abajo y de dentro afuera), **abiertas y bajas** (pedido del usuario: «aparecen
  todas muy cerca del cuerpo… algo más de apertura… y algo más abajo, para que tuviera que agacharse un poco»): de unos 10 cm
  a algo más de un metro a cada lado (a la medida de tu envergadura) y desde encima de la cabeza hasta poco más de la cadera,
  con alguna baja de vez en cuando. **Con su luz** (pedido del usuario: el brillo no cambiaba con la luz): la bola tiene su
  lado del sol claro y el contrario en sombra, y el brillo del sol se mueve por ella según llega. **Los triángulos** (un marco de acero con un tubo
  de luz): al pasar por ti, **la cabeza dentro**: el derecho, **en sentadilla**; el ladeado, **en zancada a su lado**; detrás,
  dos dianas bajas. **La base del triángulo, siempre paralela al suelo y en el centro** (pedido del usuario): en el de
  zancada, lo que se aparta a su lado es **la punta**. **Menos dianas** (pedido del usuario: «no deberían llegar tantísimas,
  son muy seguidas»): de dos a cuatro por compás según el rango, y la fuerte y el triángulo, de media, uno cada tres compases o más.
  **La coreografía, con la música y con orden** (pedido del usuario el 28/12/2026: «el patrón de aparición y colocación no parece
  seguir la música y un orden racional para ejercitar el cuerpo»; antes, todo era al azar compás a compás):
  - **Por frases de cuatro compases, que empiezan con las de la canción** (se cuentan desde su principio). Lo que más pesa —el triángulo, la
    fuerte, las dos a la vez— cae siempre en el **primer pulso** del compás; el cuarto compás es el **remate** (las dos manos a la vez, y a
    respirar). Con canciones muy rápidas, un paso cada dos pulsos.
  - **Cada frase es un ejercicio**, con el mismo gesto de ida y vuelta (donde acaba un golpe empieza el siguiente de esa mano), y siempre en
    este orden: **brazos → tronco → piernas → brazos → tronco → piernas → fuerza**. Son «Abrir y cerrar», «De arriba abajo», «Cruzados»,
    «Leñador», «Sentadillas», «Zancadas» y «Fuerza»; se empieza abriendo los brazos, que calienta, y la oleada siguiente sigue por donde iba.
  - **Igual a un lado que al otro**: las manos se turnan, las zancadas van una a cada lado y cada frase la empieza la otra mano.
  - **El marcador dice el ejercicio y lo que trabaja** al empezar cada frase («Leñador · oblicuos y espalda»). Un aro de luz en el suelo, a tus
    pies, se abre en cada paso (más en el primero del compás) y las dianas laten con él.
  - **No se desfasa**: el ritmo de cada canción se guarda con sus decimales y el pulso se corrige con lo que dice Spotify; tras una pausa o con
    otra canción, las que aún no han salido vuelven a caer en el compás. Vale para todo el juego.
  - **Sin música**, un bombo y una caja suaves marcan el compás («Flow: percusión sin música», de serie, sí).
  **Acertar sin ser exacto** (pedido del usuario: «solo se acierta si el usuario golpea exactamente la pelota como se pide…
  el requisito es que golpee cualquier parte de la pelota y que la trayectoria sea más o menos como indica el capirote»):
  vale darle con cualquier parte del bastón a cualquier parte de la diana (y unos centímetros más), y la dirección, más o
  menos (hasta unos 105° de desvío, medida con el gesto de las últimas décimas, no con un instante; si el bastón va sobre todo
  hacia delante, no se mira). Insistido por el usuario («sigue siendo muy difícil acertar»): con más margen alrededor de la
  pelota, un golpe más flojo vale (0,6 m/s en la punta) y el barrido mira también cómo se mueve la pelota en ese instante
  (un golpe rápido ya no la «atraviesa»); el diagnóstico apunta, de cada pelota perdida, lo cerca que pasó el bastón.
  Insistido otra vez («les doy y no se revientan… ¿hay algún problema con la mecánica?»): **el capirote también cuenta** (antes
  solo la bola, y el capirote, que se ve y se golpea, sobresale casi otro tanto); y lo que no rompe se dice **cada vez** (antes,
  solo las primeras): con el bastón del otro color, «¡Con el bastón azul!» (o naranja), y hacia otro lado, «¡Hacia la punta!»,
  con un golpe seco y vibración; el diagnóstico lo apunta todo, también la fuerza de cada golpe que rompe.
  **La fuerza del golpe** (pedido del usuario: «si la app puede detectar la fuerza con la que se asesta el golpe… más puntos»):
  se mide lo deprisa que va la punta del bastón; donde rompe, sale su palabra («Flojo», «Bien», «¡Fuerte!», «¡Brutal!») y
  los puntos suben con ella, hasta el triple.
  **El bastón, como un bate** (pedido del usuario: «algo más grueso de la mitad al final, como un bate de béisbol, y un 10 %
  más largo»): de 79 cm, fino hasta la mitad y cada vez más grueso hasta la punta (9 cm de grosor), y lo grueso también
  golpea. **El triángulo**, en todo su paso: basta con estar dentro un momento mientras pasa (bajando algo menos que antes); **más
  grande** (pedido del usuario): unos 2,6 m de base y la punta apenas por debajo de tu cabeza de pie.
  **La que se escapa se nota** (encargo del usuario del 23/12/2026): silba al pasar, un aro apagado se cierra donde había que
  darle y el marcador dice «Se escapó».
  Racha: cada 8 seguidas, el multiplicador sube uno (hasta ×4); una perdida o un triángulo fallado la rompe
  (al fallar el triángulo se dice cómo: «¡Agáchate al triángulo!»). Más denso con el rango.
  **Se nota si pasas el triángulo** (pedido del usuario: «no sé cuándo he pasado bien un triángulo y cuándo no»): en cuanto
  estás dentro, el triángulo se pone **verde**, suena, vibran los dos mandos y sale «¡Dentro!»; fallado, un golpe seco, una
  vibración corta y «Triángulo fallado · agáchate» (o la zancada a su lado), **cada vez**. **La palabra de la fuerza** (Flojo,
  Bien, ¡Fuerte!, ¡Brutal!) se apaga sola, también al salir al menú (se quedaba quieta).
- **Las dianas, realistas** (pedido del usuario: «como las de FitXR o Supernatural, la que veas mejor, pero que sean
  realistas»): **cristal oscuro y pulido con un núcleo de energía del color de su mano** que se arremolina dentro, el borde
  encendido, el brillo del sol, el reflejo del cielo y un halo. Con su propio sombreado (no el de cómic, que las aplanaba), y
  los bastones y los triángulos también.
  - **La gota con capirote** (elegida por el usuario de los modelos, con su captura: «una bola con un capirote que indica la
    dirección del golpe… semitransparente y con su relieve»): la bola, más grande (un 20 %, y luego otro 20 %, pedido del usuario: 38 cm; **la dorada, del mismo tamaño**: pedido del usuario, «el color es lo que las diferencia y exigen un golpe más fuerte»), con
    **su capirote de cristal escarchado semitransparente, con nervios en relieve**, que sale de encima de su ecuador hasta la
    punta, y una franja de luz donde empieza. **Se golpea hacia la punta** (elegido por el usuario): el bastón tiene que ir
    hacia donde apunta (más o menos: vale hasta unos 70° de desvío); hacia otro lado no la rompe y, las primeras veces, se
    dice «¡Hacia la punta!». La punta sigue el arco de la coreografía (los brazos barren). **Sin estela** (se veían como rayos
    azules).
  - **Romperla se nota más** (pedido del usuario): más esquirlas y más grandes, más chispas, **un aro de luz que se abre** en
    su sitio, dos sonidos a la vez y una vibración más larga y fuerte (la fuerte, del todo y un cuarto de segundo).
- **Taichí** (elegido por el usuario: «otra modalidad taichí»; con **brazos y piernas**): **dos cintas**, una por mano
  llegan hacia ti al ritmo. **La estela de hebras** (elegida por el usuario de los modelos, la B, «como la del vídeo»; antes,
  seda con tramos oscuros quietos y luego un tubo de energía): cada cinta son **muchas hebras de luz finas y sueltas** que se
  trenzan y ondulan mientras corren hacia ti (el trenzado viaja con la cinta), abiertas a lo lejos y juntas en tu mano, con
  pulsos de luz que corren por ellas, y curvas suaves; **cada hebra se hincha y adelgaza** mientras corre (pedido del usuario:
  más dinamismo). **Más gruesas y con latido** (pedido del usuario: «más gruesos los flujos… un aspecto más pulsátil, que se
  hinchen y deshinchen»): todas las hebras se hinchan, se abren y brillan a la vez **al ritmo de la música, pero despacio**
  (un latido cada 2, 4 u 8 pulsos, de al menos segundo y medio: relaja aunque la canción vaya deprisa). **Llegan más deprisa** hacia ti (pedido del usuario: la aproximación, «no la de la ondulación»: los gestos
  que piden son los mismos, solo que la estela viene antes y más estirada). **Los colores, para relajarse** (pedido del usuario): **amarillo** la
  izquierda y **malva suave** la derecha. **Se estira hacia tu mano** (pedido del usuario: «se adapta algo a los movimientos de
  las manos sin dejar de marcar el camino correcto»): cerca, la estela se dobla hacia donde llevas la mano, como algo elástico,
  y lo que viene por delante sigue en su camino; con la mano lejos (más de unos 22 cm), no la sigue. **Sin bolas** (pedido del
  usuario: «el punto de contacto será la mano virtual, sin bolas de ningún tipo»): la estela acaba en tu mano y, mientras la
  llevas encima, **la mano echa chispas de muchos tamaños** (muchas pequeñas y vivas, alguna gorda y lenta, que titilan y
  se apagan encogiéndose) **y filamentos**. **La vibración del mando** (pedido del usuario: «cuando tiene la mano bien colocada,
  el mando debe vibrar de forma persistente y relativamente intensa, y si la va separando del flujo, el movimiento será más
  pulsátil y se va ralentizando hasta desaparecer»): **encima, seguida y fuerte**, mientras la mano cuente como encima (todo
  el margen); **latidos solo casi fuera** (corregido por el usuario: «sigo notando que los mandos vibran poco cuando la mano
  está tocando en su mayor parte el flujo; solo debe hacer movimiento pulsátil cuando ya está prácticamente fuera del flujo,
  no antes, y parar si la separa a unos 5 cm mínimo»): en los 5 cm de fuera del margen, latidos cada vez más espaciados y
  flojos; más lejos, nada. **Más vivas** (pedido del usuario: «extremadamente lentos…
  ligeramente más rápido y con más ondulaciones»): llegan más deprisa y, entre postura y postura, **ondulan** (una ese suave;
  en los estiramientos, apenas); **cada mano va encima de su estela** (más viva mientras la llevas encima). **Indulgente** (pedido del usuario: «parece que
  exige una precisión máxima»): «Flow: margen de las cintas», 20 cm de serie, más 12 cm que se perdonan (insistido por el usuario: «para que empiece a
  pulsar el mando, la mano tiene que estar ya casi fuera del flujo»; antes, 6), medido desde **la palma** (lo que se ve
  encima de la cinta; antes, la muñeca), y cada paso cuenta con llevar las manos encima casi la mitad del paso. Figuras del taichí que se
  encadenan suaves: las manos como nubes, los círculos grandes, abrazar el árbol (bajando en sentadilla), abrir la crin del
  caballo y el arquero (en zancada a un lado), empujar la montaña, la grulla blanca y tres estiramientos (estirar hacia el
  cielo, el lateral y abrir el pecho); el marcador dice la figura. **Cada paso cuenta** si las dos manos fueron encima casi la mitad; en los bajos, además, **bajando con las piernas**. Una mano que las gafas no ven se da por buena. «Flow:
  taichí con piernas» (de serie, sí) quita las figuras de piernas.
  - **Los brazos en cruz una vez por sesión, en los dos modos** (pedido del usuario: «no veo que se pida calibrar en
    ninguno de los dos modos»; elegido «vale con brazos en cruz», y luego «no será en cada ronda, sino en cada sesión»): en la
    primera ronda de cada vez que entras en las gafas, el panel pide **«Brazos en cruz y quieto»** y, quieto un segundo, vibra
    y empieza; las rondas siguientes empiezan ya con esa medida. Con tu envergadura, las dianas de los bastones se abren a tu alcance (con brazos largos, más
    abiertas) y las cintas del taichí, a tu medida. Si las gafas no ven las manos en 9 s, sigue con lo de la última vez.
  - **A tu medida** (pedido del usuario: «una calibración inicial de la envergadura de brazos para saber cuánto tienen que
    abrirse los raíles»): con los brazos en cruz de cada ronda (de mano a mano, tu envergadura), las cintas se abren a lo que
    da tu brazo (sin estirarlo del todo); lo de encima de la cabeza llega hasta donde llegan tus manos arriba (de tu altura o
    de lo que se midió antes).
  - **Para relajarse** (pedido del usuario: «la idea en taichí será relajarse, estirar y respirar, soltar músculo»): **tranquilo**
    (un paso de unos 2,6 s: 2, 4 u 8 pulsos, los que más se acerquen); **los estiramientos se
    aguantan** (la postura se queda quieta un paso: la cinta va recta); **la respiración, marcada**: al empezar cada paso,
    «Toma el aire…» (al abrir y subir), «Suelta el aire…» (al cerrar y bajar) o «Aguanta y estira… respira», y **las hebras
    respiran contigo** (se abren al tomar el aire y se juntan al soltarlo). **Sin ruido de juego**: ni racha ni multiplicador en el
    marcador (la figura y los pasos), ni el aviso ni el sonido del combo, ni sonido en cada paso; lo que no sale, dicho con calma (en azul claro) y de vez en cuando.
- **El taichí, sin oleadas** (pedido del usuario: «no tiene sentido que haya oleadas, porque no hay nada que ganar; debe ser
  continuo»): la coreografía sigue sin fin, figura tras figura, hasta que lo acabas desde la pausa. **En el bosque de noche**
  (pedido del usuario: «el bosque de barra colgado, algo nemoroso que incite a la relajación»): el de Barras colgado (abajo), con su
  luna, sus árboles y su niebla, a tu alrededor. **El choque con la mano, como un chorro de agua** (pedido del usuario: «más
  luminoso, como si fuera un chorro de agua que choca contra la mano»): un resplandor que late en la mano y gotas de luz que
  salen en corona y caen.

**Barras**
- **Colgado de la barra, el bosque de noche** (encargo del usuario del 23/12/2026: los troncos eran cilindros, las copas bolas con
  manchas blancas y el suelo, de un solo color; es también el del taichí de Flow): un claro entre árboles, pinos, helechos y rocas de
  verdad (los del kit de naturaleza), con **la luna llena delante**, entre las copas, sus rayos entrando a los lados, **niebla baja** que
  corre entre los troncos, setas que lucen al pie de los árboles y hojas que caen de vez en cuando; el suelo, de tierra con musgo y
  **hojarasca**, claro donde da la luna y oscuro bajo los árboles. **El charco y el remolino, parte de ese suelo**: el charco, agua
  oscura de pantano con su orilla de barro, algas y burbujas, de la que salen los tentáculos (con sus ondas alrededor); el remolino, un
  agujero de bordes rotos en la tierra, con barro que se escurre hacia dentro. Lo que hacen los tentáculos y el remolino, y cuándo, no
  cambia. Con «Entorno distinto en cada partida», cada ronda, otro bosque.
- **El marcador, siempre a un lado de donde miras** (Barras entero): colgado, a la izquierda de la barra (o a la derecha, lo que hayas
  elegido); en el remo, a un lado de los pies. Antes iba con la arena y, según cómo estuviera la barra en la habitación, podía quedarte
  a la espalda.
- **Las pompas de las dominadas y del remo, a tu ritmo** (encargo del usuario del 23/12/2026): siempre hay una lista para la
  repetición siguiente, a la velocidad a la que vas tú, y **se revientan con la cabeza, a la vista** (a buen ritmo, la mitad
  reventaban lejos, sin verse). Salen **sueltas, de dos en dos o en racimo** (tres pequeñas delante de ti: aguantando arriba caen
  una a una; «¡RACIMO ENTERO!»), nunca dos racimos seguidos, y **la última de cada oleada es dorada** y vale el triple. **Media
  dominada no cuenta**, tampoco si la pompa estaba a mano: hay que llegar a la altura pedida (con 6 cm de margen si la revientas
  con la cabeza). Al acabar la oleada, el juego lo dice: «¡Oleada superada! Suéltate y descansa».
- **El brillo de la barra virtual, suave**, y se apaga cerca de los ojos (del mismo encargo: en las dominadas, con la barbilla en la
  barra, cruzaba la cara una banda verde de bordes duros).
- **Las rondas colgado cuentan** (del mismo encargo: no se guardaban): lo que aguantas, en segundos, va al historial, a la racha, a la
  meta del día y a los récords, y el resumen dice «48 segundos colgado».
- **La aventura en la cuerda del remo invertido** (pedido del usuario; elegido de las propuestas: «A con tramos de B»; plan en
  `docs/PLAN-BARRAS-CUERDA.md`): una opción de Barras («Remo invertido: aventura en la cuerda», *en pruebas*), con **una
  paralela o dos**. Cuelgas boca arriba de un cable y **cada remo es un tirón** (corregido por el usuario: «no un movimiento
  constante»): subes mientras tiras, pegado a los brazos, y al bajar te lleva un poco la inercia, que se apaga; más remos, más
  deprisa. Si dejas de remar, **resbalas un poco** («mínimamente»: nunca más abajo del final del tramo anterior), y solo tras casi
  tres segundos parado (antes, en cada remo, también a buen ritmo).
  **Un solo cable, del valle a la cima** (opción A del usuario, tras verla en las gafas: la cuerda «hacía pliegues
  antinaturales», como si tuviera anclajes suspendidos en el aire, y las plataformas no tenían sentido): un cable tenso, como el
  de un teleférico, de la estación del valle a la de la cima, sin torres ni apoyos por el medio y **sin pliegues** (su cuesta
  crece poco a poco, de unos 25° abajo a unos 48° arriba). **Cada tramo acaba en un cofre colgado del cable**, a un lado de las
  paralelas (no tropieza con las manos), que se abre al llegar; el último, en la plataforma de la estación de la cima. **La
  cuerda sube hacia tus pies** (corregido por el usuario con su vídeo: subía hacia lo alto de la cabeza y había que mirar hacia
  atrás para ver adónde ibas): tumbado, lo que se acerca se ve sin echar la cabeza atrás. El cielo sigue arriba (el mundo no se
  inclina: subir es que la montaña baje y venga hacia ti). Con dos paralelas, dos cables; con una, un cable por encima y la barra
  colgada de una polea.
  **Una montaña, de abajo arriba** (los mundos, en la opción A): según lo que llevas subido, debajo pasan **el valle** (prados con
  flores, el lago y bosquecillos), **el bosque** (pinares con claros, helechos y setas), **la garganta** (el río entre paredes de
  roca, con sus cascadas) y **la cima** (roca, peñas y hierba rala); se ven llegar y cambian poco a poco (al entrar en cada una,
  su nombre; sin portales ni destellos). Por zonas, no salpicado: los árboles, en bosquecillos. La montaña mide como poco 110 m
  de cable: en una ronda corta se sube solo su principio y la estación de llegada queda en un mirador. **Todo nace de algo**
  (idea 1 del usuario: las cascadas «parecían emerger de ninguna parte»): un manantial en la cima da un arroyo que cae en cascada
  por la pared de la cabecera de la garganta; cada cascada de sus paredes viene de un arroyo que corre por lo alto desde su
  manantial y, al pie, su agua corre hasta el río; el río baja siempre cuesta abajo por la garganta y el bosque hasta el lago del
  valle (sin garganta en la ronda, un arroyo del bosque llena el lago). **Cada subida, otra montaña** (propuesta aceptada por el
  usuario; con «Entorno distinto en cada partida», de serie; apagado, siempre la misma): otro relieve, el lago en otro sitio y de
  otro tamaño, el río por otro lado y serpenteando de otra forma, otras cascadas y, en el bosque, de cero a dos arroyos más que
  bajan al río desde su manantial; siempre con las mismas reglas (todo nace de algo, nada flota). El agua, realista (corriente, espuma en las orillas y al
  pie de las cascadas, reflejo y destellos; el lago, más claro en la orilla) y con bruma al pie de cada cascada. **Nada flota**:
  el suelo es la ladera de la montaña con el cauce del río y la cubeta del lago, y cada árbol y cada roca se apoyan en él (nunca
  en el agua, en una pared ni bajo la cuerda). **Fondo realista según la altura** (elegido por el usuario: «sigue tus
  propuestas», con la lógica del mundo real: «no pongas el fondo en el cielo»): la foto de la zona de cada tramo (el valle, la
  montaña, la cumbre), que cambia en el descanso; solo pone lo lejano (el cielo y las montañas del horizonte, siempre derecho y a
  la altura de los ojos, girada hacia donde subes); por debajo del horizonte, la montaña del juego y, más allá, **un mar de nubes
  en el valle** (las fotos están hechas de pie en un prado: sin él, se veía su hierba enorme). La bruma, del color del horizonte
  de cada foto. La pared rocosa vertical, para las dominadas.
  **Retos y premios** (los del plan, «sigue tus propuestas»): piden **otro movimiento que el remo** y llegan por donde se ven
  tumbado (desde lo alto o por el cable), sin aviso antes (al fallar, se dice cómo se hace): **el enjambre** baja por el cable
  hacia tu cara (**quédate abajo**, brazos estirados); **la ráfaga** cruza el cielo (**aguanta arriba**, pegado al cable);
  **la piedra** cae de lo alto hacia tu cara (**aparta la cabeza** a un lado); **el cable deshilachado** se pasa con **un remo
  explosivo**. Si fallas, frenas a la mitad y se rompe la racha, sin vidas. Premios: **frutas** junto al cable, que se cogen
  **subiendo el pecho** al pasar (se encogen al llegar a los ojos), y **el cofre de cada tramo**, que se abre al llegar y suelta
  sus premios flotando (los puntos y una gema).
  **Más emocionante** (pedido del usuario: «enemigos que esquivar colgado, colgarse de una mano…»; elegidos de «Retos en la
  cuerda»: todos menos la persecución y los cofres con sorpresa): **los murciélagos** pasan en bandadas de dos o tres pasadas
  rozándote la cara, cada una por un lado (**aparta la cabeza al otro**); **el cangrejo** baja andando por el cable hacia una de
  tus manos (**suéltala** cuando llega, colgado un instante de la otra, y vuelve a agarrar); **el tirador**, un cíclope (o el yeti
  en la cima) de pie en el suelo, a un lado y por delante, se echa atrás y lanza **a la cara** (aparta la cabeza), **rasante por
  encima** (quédate abajo) o **baja** (sube del todo); **la abeja** se te planta delante de la cara (**un remo explosivo** la
  aparta). **Agarre y fuerza**: en **el remo a una mano** la barra de un lado echa chispas y arde (**suéltala** y haz tres remos con
  la otra; el siguiente, con la contraria; si la agarras más de un segundo, te quemas); **la gema** a un lado, fuera del cable, se
  coge **soltando una mano y estirando el brazo** (un premio, como la fruta); en **las ramas heladas**, una por encima y otra por
  debajo, **aguanta a media altura** con los brazos doblados por la mitad (3 s); y en **los remos lentos** el cable cruje y
  tiembla: **baja despacio**, al menos 2,3 s, tres remos (una bajada de golpe lo sacude). **Un premio y dos retos**, por turnos.
  **Cada zona, sus retos** (la subida va a más): el valle, el enjambre y la ráfaga; el bosque, murciélagos, cangrejo, abeja y
  piedra; la garganta, tiradores, remo a una mano, el cable roto, remos lentos y murciélagos; la cima, tiradores, media altura,
  piedra, remo a una mano, ráfaga y cangrejo (por lo que llevas de la ronda: en una ronda corta también se ven); la gema sale
  más en el valle. **El turbo por racha**: seis remos seguidos a buen ritmo (como mucho
  3,8 s entre uno y otro) lo encienden; cada remo sube un 25 % más, los puntos valen el doble, te pasan estelas de viento a los
  lados y el marcador lo dice; un parón de 3,5 s o un reto fallado lo apagan.
  **Un jefe en cada zona** (reto 10 elegido por el usuario), además del dragón: al final del bosque, **el demonio** (bolas de
  fuego); al final de la garganta, **el cíclope** (piedras); en la cima, **el yeti** (bolas de nieve). Llegan de un salto y se
  plantan **de pie en el cable, unos 3,5 m por delante** (tumbado, a la vista, hacia los pies), te cortan el paso y pelean como
  el dragón, pero más corto: **dos lanzamientos** por ronda de ataque (a la cara, aparta la cabeza; rasante, quédate abajo), se
  marean, y con **dos golpes** (un remo explosivo o la carga) quedan derrotados y caen del cable. Solo en rondas de 50 m o más
  y nunca pegados a otro jefe (12 m como poco); los retos, lejos de donde cortan el paso.
  **El jefe** (el dragón, en el último tramo, antes de la estación de la cima; con un solo tramo, sin jefe): te corta el paso (ni subes
  ni resbalas) y, casi encima de ti, escupe bolas de fuego con aviso (se echa atrás y ruge): **a la cara, aparta la cabeza**;
  **rasante por encima del cable, quédate abajo**. Tras tres, **se marea** y baja hasta encima de ti: **un remo explosivo o bajar
  con la carga aguantada (×2 o más)** le da; a la tercera, derrotado y se va. Si no le das mareado, se recupera; tras dos veces,
  vale cualquier remo (la pelea siempre se acaba). Si te da una bola, se rompe la racha, sin vidas. **El paisaje, ligero**: lo
  que se ve a la vez no pide más que el bosque de Combate (unos 50 árboles y 50 plantas).
  **Lo que va hacia tu cara sale de donde miras** (24/12/2026): colgado no se mira al techo, sino hacia los pies, algo por encima del
  horizonte; el juego aprende hacia dónde miras y de ahí vienen la piedra (con su reguero de polvo) y la abeja; los jefes del cable se
  inclinan hacia ti (antes solo se les veía la barriga).
- **El parapente del remo invertido** (pedido del usuario: «una mezcla de barra y travesía: el uso de las paralelas para
  emular que el usuario va en una especie de parapente y va volando por los mapas en función de qué brazo flexiona»; elegidos
  la postura 1 y estos mandos; «Remo invertido: parapente sobre el mapa», *en pruebas*): cuelgas boca arriba de las paralelas,
  inclinado como en la silla de un parapente, y vuelas sobre el mundo de verdad (los mapas 3D de Google, con la clave de
  Cesium ion del jugador; el mismo vuelo que en la Travesía: con inercia, sin atravesar nada, con aros en las ciudades). **El
  mapa, inclinado a tu mirada** (corregido dos veces por el usuario con sus vídeos: primero «no veo nada… el mapa queda
  totalmente abajo»; luego, con el mapa levantado como si mirase al techo, «lo veo como si estuviera colgando bocabajo… la
  cabeza no está orientada al techo, las gafas se caerían: el usuario suele mirar hacia adelante con una ligera inclinación
  hacia arriba, de unos 30 grados respecto al plano del suelo»): el mapa se inclina hacia tu vista lo que diga
  **«Parapente: inclinación del mapa»**, medido respecto al suelo y hacia tus pies (de 0° a 90°, de 5 en 5; **30° de serie**):
  con 0° va derecho; con 30°, su horizonte queda 30° por encima del suelo, en el centro de la vista de quien cuelga mirando
  así (el cielo arriba, la ciudad abajo); más grados suben el horizonte (más ciudad por delante) y menos lo bajan (más
  cielo). Se cambia en Ajustes → Modo Barras, en la pausa y en la tira de la muñeca, y **se nota al momento**. En la pausa y
  en la tira, **«Ajustar a mi mirada»** pone los grados a los que mirabas colgado (lo que mira tu cabeza por encima del
  suelo mientras remas, de 5 en 5). **De pie, el mapa se pone derecho** (la cabeza por encima de las paralelas; al volver a
  tumbarte se inclina otra vez, suave): nunca se ve del revés. El cielo, de un solo color. Los mandos:
  - **Tirón con los dos brazos** (un remo): **sube** (elegido por el usuario: «el remo con los dos brazos suba la altura»;
    antes daba altura y marcha a la vez, y solo se notaba la velocidad): un impulso de altura que se va perdiendo, unos 15 m
    por remo a ras de ciudad (más cuanto más alto vas); uno cada 12 s, más o menos, mantiene la altura. Se nota: vibración y
    un golpe de aire.
  - **Remo explosivo** (subir de golpe: en menos de 0,27 s y bastante más deprisa que tus remos de siempre —un 52 % de lo
    que sueles tardar, que el juego aprende de tus remos normales; con el asistente, entre tus explosivos y tus normales—;
    corregido tres veces por el usuario: «con una flexión más o menos normal hago una elevación brusca», con 0,3 s y seis
    décimas «la flexión y la caída tienen que ser bastante más explosivas», y con 0,22 s y menos de la mitad, «no se está
    reconociendo la subida brusca»; antes bastaba con menos de 0,4 s): **acelera** (elegido por el usuario entre tres: «no se me ocurre
    cómo aumentar la velocidad»; como el acelerador de pie de un parapente de verdad, pero con los brazos): sube lo mismo y,
    además, **una marcha más** (hasta 8), con una vibración más fuerte y «¡Acelerón! Marcha 3». La marcha se va perdiendo
    despacio hasta la de crucero (un remo normal no acelera).
  - **Tirar más de un brazo** (el pecho y la cabeza se van hacia esa barra): viras hacia ese lado, más cuanto más te vas (3 cm
    no cuentan; del todo, con 14 cm).
  - **Aguantar arriba** (más de medio segundo): frenas, como con los dos frenos, y te quedas casi en el sitio («Frenas», las
    primeras veces); al soltar, vuelve la marcha que llevabas. **Sin carga ni onda** (el usuario veía «CARGA» sin saber qué
    era: es la del remo de las pompas, que aquí no sirve).
  - **Brazos estirados, bajas** (elegido por el usuario: «no veo cómo puedo bajar»; abajo en el cuerpo, abajo en el aire):
    un momento con los brazos estirados es planeo de descanso, perdiendo altura despacio (unos 2 m/s); **aguantando así más
    de segundo y medio, bajas, cada vez más deprisa hasta un picado** (unos 15 m/s a ras de ciudad, más desde lo alto; con
    algo más de marcha y de viento; «Bajas · un remo lo corta», las primeras veces, y el marcador dice lo que bajas). El
    siguiente remo lo corta. Nunca te caes: el suelo y los tejados te sostienen.
  - **Los aros, siempre por encima de los edificios** (pedido del usuario: «se colocan entre edificios y es muy difícil
    maniobrar para pasar por ellos… tienen que quedar siempre encima de los edificios, para que no tenga que pasar entre
    ellos salvo que yo quiera»): cada aro mira todo lo que tiene alrededor (200 m) y su borde de abajo pasa 40 m por encima
    de lo más alto. (Y también en la Travesía, pedido del usuario: «es mejor que los aros salgan del edificio».)
  **Soltarte no quita vidas** (el usuario «murió» sin saber por qué: las gafas dejaron de ver sus manos al mirar hacia los
  pies y el juego contó tres caídas): en el parapente, soltar una mano o que las gafas no las vean no es soltarse; solo irte
  de las paralelas (o la cabeza en el suelo), y entonces planea solo hasta que vuelves, sin perder vidas.
  Cada oleada pide sus remos; **en el descanso el parapente planea solo** (recto y sin perder altura) y sigue cuando te
  vuelves a colgar. Hasta que te cuelgas la primera vez se ve la arena de siempre; luego, solo el cielo, el mapa y tus
  paralelas. Los créditos del mapa, pequeños, hacia los pies. Sin clave o sin de dónde salir, el remo de siempre.
  **Lo que se ve y se oye** (segunda entrega, «adelante con la segunda parte»): **la vela**, de celdas rosas, blancas y
  turquesas, encima de ti en el vuelo (hacia lo alto de tu cabeza: se ve echando la cabeza atrás, como un piloto que mira su
  ala; no tapa lo que miras) y **cuatro líneas de cada mano** a su mitad de la vela, que se ladea al virar; **tu sombra**,
  con la forma de la vela, corriendo sobre los tejados por delante de ti (más grande cuanto más alto vas: dice lo alto que
  estás); **el viento** en la cara, más fuerte cuanto más deprisa; y **las térmicas**: columnas de aire que sube (una espiral
  de luz turquesa) que salen de vez en cuando por delante y algo a un lado: virando hacia ellas y pasando por dentro subes
  sin remar, y unos segundos más al salir (un premio, con sus puntos: no pasar no cuesta nada). Las otras posturas
  propuestas (dominadas en la barra, fondos), sin hacer.
- **El combate en el parapente: las islas del cielo** (pedido del usuario: «además del mapa, una modalidad de lucha con
  dragones o enemigos volantes que hubiera que esquivar; los mandos, los mismos que con mapa»; elegidas todas las
  recomendaciones: disparar con el remo, la carga y el explosivo, y las islas en el cielo; «Remo invertido: parapente» →
  «Combate en el cielo», *en pruebas*, sin mapa ni clave; las opciones del parapente, en rejilla de tres y con nombres cortos:
  en una fila, la letra salía diminuta). Se vuela igual que sobre el mapa (el remo sube, el explosivo
  acelera, un brazo vira, aguantar arriba frena, los brazos estirados bajan; la inclinación y «Ajustar a mi mirada», igual),
  sobre **un mar de nubes al atardecer con islas flotando por debajo** (siempre por debajo de lo más bajo que se vuela: no
  hay con qué chocar; cuando una queda atrás, sale otra por delante). **Más adornado** (pedido del usuario tras verlo: «los
  islotes aparecen en blanco, sin relieve, y el entorno está demasiado desprovisto»): menos calima (las islas, con su roca y
  su relieve), más islas y más grandes, cada una con sus árboles, arbustos, hierba, flores, helechos y setas del kit de
  naturaleza (apoyados en la roca), y unas pocas enormes a lo lejos; **el mar de nubes corre bajo tus pies** al volar (y la
  panza de las islas se pierde entre sus nubes); **nubes sueltas** a tu altura que pasan a tu lado (se atraviesan) y
  gaviotas que se oyen. **Con color y hasta el horizonte** (pedido del usuario con su vídeo: «no veo que los islotes tengan
  color… se ve una franja gris sólida en el horizonte que no tiene sentido visual»): cada isla, con **hierba verde arriba y
  roca cálida a capas** (arenisca, más oscura hacia abajo; unas algo más rojizas, otras más doradas o más verdes), y en
  muchas una **cascada** que cae de su borde y se deshace en bruma hasta perderse en el mar de nubes (las grandes de lo
  lejos, siempre); los árboles no se clarean de lejos; y **el mar de nubes llega hasta el horizonte**, cada vez más suave y
  del color de la tarde (dorado hacia el sol), sin franja. (En las gafas, al colgarte volvía la niebla rosa de la arena y las
  islas se veían como siluetas rosas lisas: ya no.) **Más real** (pedido del usuario: «mejorar la estética y el realismo… de
  barra - parapente»): **las nubes sueltas son cúmulos** (cuatro formas, también del revés: bultos que se apilan sobre una base
  casi plana), **blancos arriba y gris lila por debajo** (el color de las hondonadas del mar de nubes), con **un ribete dorado
  del lado del sol** que brilla más a contraluz, y **lejos se funden con el horizonte** (antes, bolas de algodón blancas y
  borrosas); **cada isla deja su sombra en el mar de nubes**, suave, alargada hacia el lado contrario al sol y más clara cuanto
  más alta va; y **la vela tiene perfil y relieve**: abombada hacia delante, cada celda inflada (clara en el centro, más oscura
  en las costuras), las bocas de aire oscuras en el borde de ataque y **las líneas, en cascada** (de cada mano, cuatro que a
  media altura se abren en dos: al borde de ataque y hacia atrás). Igual de ligero: todo en los mismos dibujos.
  - **Disparar**: **cada remo es un disparo hacia donde miras** (el rayo de Combate, al volador más cercano a tu mirada, sin
    apuntar exacto; **el que vas a darle lleva la diana de Combate**, más grande cuanto más lejos, y **el rayo sale de delante
    de tu cara y va hasta él**: pedido del usuario, que derribaba sin ver ningún disparo); **el remo explosivo, el disparo fuerte** (quita el doble; y sigue acelerando); **aguantar arriba carga**
    ×2, ×3 y ×4 (y frena) y, al bajar, **una onda** que da a todos los que tengas cerca (unos 35 m) con esa fuerza.
  - **Los voladores** (los del catálogo, de Quaternius: abeja, murciélago, pulpo volador y dragón; con cada oleada, más
    grandes) se te ponen delante, a la vista, y te siguen al virar; **de uno en uno, se echan atrás y rugen** (el aviso) y
    atacan: los pequeños **se lanzan a por ti** y los grandes **escupen** (el pulpo, plasma; el dragón, fuego). Apuntan adonde
    vas a estar si sigues igual: **se esquiva cambiando de rumbo** al oír el rugido (virar, lo que más; también subir con un
    remo, bajar o cambiar de marcha). Si te dan, se rompe la racha, frenas a la mitad y **pierdes una vida** («¡Te ha
    dado!»; con vidas infinitas, no; elegido por el usuario con los corazones); esquivado, unos puntos. **Se pueden esquivar de
    verdad** (encargo del usuario del 23/12/2026: una vez lanzados, virar no servía de nada): cogen carrerilla de lejos
    antes de lanzarse (en cada oleada, desde algo más cerca) y, al ladearte, te deslizas a ese lado enseguida.
  - **El picado y la subida brusca** (pedido del usuario: «picadas o subidas bruscas para esquivar las embestidas»; elegidos
    los dos de las propuestas, sin el tonel): **dejarte caer de golpe** desde arriba hasta estirar los brazos (soltándote de
    verdad: de arriba a abajo en un cuarto de segundo o menos; la bajada de acabar un remo o bajando controlado no cuenta:
    con medio segundo, el usuario hacía picados sin querer) es un **picado**: bajas de golpe unos 12 m; y **el remo explosivo**, además
    del disparo fuerte y la marcha, es una **subida brusca** de unos 12 m. Los dos arrancan y frenan suave (sin tirones), con
    vibración fuerte y un golpe de aire, y hay que esperar un instante entre uno y otro. Se esquiva sobre todo al verlos
    **lanzarse o escupir** (al echarse atrás todavía te apuntan).
  - **Los corazones** (elegido por el usuario: «corazón + golpes con vida, pero que el usuario pudiera también elegir Al
    fallo, en cuyo caso no habría corazones ni nada»): si te falta alguna vida, de vez en cuando (cada 20-34 s) flota por
    delante un **corazón** rojo con su halo y su aro de luz, algo a un lado y a otra altura: se coge **pasando a través** y
    devuelve una vida («¡+1 vida!»); si se escapa, no pasa nada. **«Al fallo»**, con vidas infinitas o con las vidas llenas,
    no sale ninguno.
  - **El dragón oriental** (pedido del usuario: «dragones con un movimiento más estilizado, como los dragones chinos, que
    serpenteen por el cielo… los voladores no dejan de ser muy poligonales»; elegida la opción A: **hecho por piezas**, como
    los robots de RepArena, porque no hay un modelo libre: excepción a «no crear enemigos de cero»): un cuerpo largo de
    escamas (unos 16 m) con la barriga dorada, una cresta de aletas naranjas, cuatro patas con garras y la cola en penacho;
    la cabeza, **feroz** (pedido del usuario: «un aspecto más feroz»): hocico largo con una cresta de púas y la nariz chata
    con los orificios abiertos, la boca siempre entreabierta gruñendo (del todo al atacar) con sus colmillos largos arriba y
    abajo, ojos amarillos rasgados que brillan con pupila de reptil bajo un ceño fruncido en V, púas en las mejillas, cuernos
    largos hacia atrás, bigotes finos que se mecen y melena. **Serpentea**: el cuerpo sigue el camino de la cabeza, estirado hacia atrás por el viento de tu vuelo, con una
    onda que lo recorre de la cabeza a la cola, y hace grandes eses de lado a lado y arriba y abajo; se lanza a por ti
    ondulando. Verde jade, desde la segunda oleada.
  - **Cada oleada**, tantos voladores como remos pide (su vida, entre todos); se acaba al derribarlos. **El jefe**, el dragón
    oriental grande (unos 40 m, **rojo y oro**), en la última oleada (y, sin fin, cada cinco), con ráfagas de tres bolas de
    fuego; el marcador dice lo que le queda. El marcador: lo que queda por derribar, lo que corres y a qué altura vas, y los derribados.
- **En Barras, las manos que el juego calcula no cuentan** (con el diagnóstico del usuario: tumbado, las manos colocadas
  con el cuerpo al perderlas salían por debajo del suelo y el juego decía «te soltaste»): para saber si te has soltado solo
  valen las manos que las gafas ven de verdad.

**Repeticiones y disparo**
- Cada repetición (sentadilla, zancada…) carga **un disparo por mano**, como mucho uno por mano y sin acumular.
- Con las manos desnudas no se dispara pellizcando. Se lanza con una **sacudida de la mano hacia el enemigo**: puede
  salir de la cadera y hacerse subiendo o bajando en la sentadilla. Sin sacudida, la carga se queda en la mano. El rayo
  va al enemigo más cercano a la dirección de la sacudida, sin exigir puntería exacta.
- El curl con kettlebell del usuario es con la pesa agarrada por el asa con las dos manos (los puños juntos, la bola
  colgando debajo): es el «Curl con barra o kettlebell». Las gafas confunden las manos pegadas: el curl y el press con
  barra siguen las dos manos como una sola pesa, y todo lo que se hace con las dos manos juntas en una pesa (elevación
  frontal, swing, sentadilla con press y con elevación) descarta los saltos imposibles de una mano (`HF`). En el
  curl y el press con barra, dos manos juntas se confirman entre sí, y si se ven separadas vale la que se mueve (las gafas
  dejan quieta la que pierden).
- **Curl con barra o kettlebell con «Manos: filtro nuevo»** (en pruebas, RepArena XR; decidido por el usuario con su caja
  negra de las gafas, `docs/PLAN-CURL-BARRA.md`): una mano que reaparece no cuenta hasta verse estable un instante; una mano
  que no casa con la otra (otra altura o mucho más separada que de costumbre: la que vuelve de pulsar la pausa) no está en
  la pesa; **si se pierden las dos subiendo (opción A)**, el rayo no sale al perderlas: si reaparecen arriba, cuenta y sale al
  bajar; si reaparecen abajo antes de 1 s, no cuenta; si no reaparecen en 1,5 s, cuenta; y **al quitar la pausa** la pesa
  empieza de cero (no dispara lo que llevaba antes de pausar). Apagado, como arriba.
- **Curl a un brazo (mancuerna) con «Manos: filtro nuevo»** (lo mismo, con su caja negra: un rayo al llegar arriba en dos
  partidas): la mano que reaparece o da un salto imposible no cuenta hasta verse estable un instante (ni para el rayo ni
  para lo más bajo del recorrido); perdida subiendo, la opción A, como en el curl con barra; y al quitar la pausa, de cero.
- **Con la mano escondida nunca dispara** (opción 1 del usuario, con la segunda caja negra de la mancuerna; con «Manos: filtro
  nuevo», en los dos curls): aguantando arriba, si las gafas pierden la mano, la carga se guarda y el rayo sale al volver a
  verla bajando o ya abajo (sustituye a «arriba, junto a la cara, también sale con la carga que llevaba»); perdida subiendo
  más de 1,5 s, cuenta —sale la bola— y el rayo, igual, al verla bajar. Así cada curl da un solo rayo y siempre al bajar.
- **Curl con un brazo cada vez** («Curl: un brazo cada vez», en Ejercicio; pedido del usuario: «a veces el usuario no tiene
  más que una sola mancuerna»): solo cuenta el brazo que toca (empieza el izquierdo; el otro no cuenta, ni al pasar la pesa) y,
  tras las repeticiones de «Curl: repeticiones con cada brazo» (5 de serie), el juego avisa **claramente** del cambio: «¡Cambia
  al brazo DERECHO!» delante y en grande en el suelo, con la bocina y la vibración; el brazo nuevo empieza bajando la pesa. El
  marcador y el panel de indicaciones dicen siempre el brazo y cuántas llevas («Brazo izquierdo · 3 de 5»).
- **Press de pecho en el suelo** (elegido por el usuario de las propuestas: «solo press de pecho en el suelo»; solo RepArena
  XR, en Combate): boca arriba con una mancuerna en cada mano. Se siguen **las manos** (boca arriba las cámaras las ven muy
  bien), como la cabeza en la sentadilla: con los brazos estirados arriba (la postura de partida, donde se calibra), bajar las
  pesas al pecho («Bajada en el press de pecho», 28 cm de serie) carga; aguantando abajo, ×2, ×3 y ×4; al subirlas, el rayo
  sale hacia el cielo, al volador más cercano (los enemigos son los voladores, que llegan por arriba). Una mano que las gafas
  pierden no se inventa.
  **Los voladores bajan del cielo** (pedido del usuario: tumbado no se ven las compuertas): salen muy alto, casi encima de ti,
  y bajan despacio, frenando, hasta quedarse sobre tu cara (a 2-3 m); pasado un momento se lanzan a morderte y, tras morder
  o con un disparo, vuelven a subir; derribados, caen a un lado. **Nada tapa su camino**: lo que hay encima de ti queda
  libre; hacia los pies van, por orden, **la bola** (sobre el pecho, por encima de las pesas: se ve mirando arriba; antes
  quedaba entre las piernas), los avisos y, más abajo, **el marcador** (a 40° del suelo, de cara a ti), y por ese lado los
  voladores no bajan.
- **Glúteos** (elegidos por el usuario de las propuestas; solo RepArena XR, en Combate): la **zancada lateral** (paso largo a
  un lado y bajar sobre esa pierna: cuenta si la cabeza baja lo pedido y se aparta a un lado, con carga ×2-×4 aguantando
  abajo como la zancada; luego, al otro lado) y el **patinador** (saltos de lado de una pierna a la otra: al salir de un lado,
  la carga; al caer en el otro flexionando la pierna, el disparo; andando o cayendo tieso no cuenta).
- **Las repeticiones perfectas se pueden hacer en todos los ejercicios** (encargo del usuario del 23/12/2026: en los curls, la
  elevación frontal, los antebrazos, el swing, la sentadilla con salto y el patinador no salía ninguna, y en Toques y Barras,
  casi ninguna). Se juzgan con la repetición acabada, no al pasar por lo pedido: en los de brazos, sin prisa (al menos la mitad de
  «Tempo de perfecta» de que empieza a subir a que empieza a bajar) y 3 cm más de lo pedido; en el swing y la sentadilla con salto,
  que son explosivos, con la mitad de tiempo; el patinador, por lo que se flexiona al caer; en Toques, la cabeza por el centro del
  aro; en Barras, 2 cm más de lo pedido. Lo que hace falta para que una repetición **cuente** no ha cambiado.
- El press de hombro, el press con barra y la flexión en pica se quitaron (no se detectaban bien en las gafas); el leñador,
  porque no aportaba nada.
- **El manotazo en la plancha con un brazo** (pedido del usuario: obliga también a hacer el ejercicio): la mano levantada
  aparta a los bichos que se acercan, pero solo **si los toca de verdad y a golpe** (deprisa, hacia ellos o de arriba abajo
  encima): rozarlos, apoyar la mano o pasar cerca no vale. Sale despedido y deja de atacar (no le quita vida); a cada uno, un
  manotazo cada poco.
- Cargas ×2/×3/×4 aguantando la postura más dura, como en la sentadilla: fondos (abajo, codos a 90°), elevación frontal
  (arriba), antebrazos (la barra escurrida), dominadas y remo (arriba; al bajar, onda que con ×4 revienta también a los
  cercanos) y la plancha con un brazo (una flexión aguantada abajo carga ×2/×3/×4, con la bola a la vista; el brazo que se
  levanta después lanza esa carga: la bola se va a esa mano y el rayo sale siempre de la mano levantada, nunca de la bola).
- **Superman, «aguante que protege»** (elegido por el usuario: no le daba tiempo a hacer las repeticiones antes de que
  llegaran los voladores): el mismo movimiento. Al subir el tronco, la bola sale **entre las manos** (tumbado se mira al
  suelo) y crece mientras aguantas; cumplido el aguante, la bola se llena y, si sigues arriba, carga ×2, ×3 y ×4; **el rayo
  sale al bajar** (con ×4, además, una onda que alcanza a los cercanos). **Mientras aguantas arriba no te pueden tocar**: el
  que ya venía rebota. Tumbado, los voladores esperan a la vista el descanso («Superman: descanso antes de que piquen», de
  6 s en Recluta a 3,5 s en el rango más alto) y, si sigues sin subir, pican de uno en uno. Los voladores salen al ritmo de
  una repetición (lo que se aguanta más 3 s). **Esperan bajos, a ras de suelo y a 1-1,5 m por delante de las manos** (boca
  abajo se mira al suelo), y el marcador va delante, pasadas las manos, como el atril de la plancha (ergonomía, aplicada por
  el usuario: «aplica todas tus propuestas»; `docs/ERGONOMIA.md`).
- Superman: **con las manos apoyadas en el suelo no cuenta** (decidido por el usuario con su diagnóstico: el tronco tiene que
  subir solo): si las gafas ven una mano a menos de 9 cm del suelo, el aguante se para y avisa «Despega las manos». Sin ver
  las manos, solo cuenta el tronco.
- En Toques, **los objetivos salen de las compuertas** (pedido del usuario: aparecían a medio camino, poco realista): de la boca
  de la de su lado (en el centro, la del centro), arrancan despacio, cogen velocidad y llegan suaves, a su paso de siempre
  (salen antes). Boca arriba siguen bajando del aire (las compuertas quedan hacia los pies).
- En Toques, entre un toque y el siguiente hay que **volver a la postura de partida**. Un toque vale aunque el objetivo
  aún venga de camino. El oblicuo es un diamante a un lado, junto a la rodilla, que se toca con la mano contraria
  (cruzando: gira el tronco); «Manos a rodillas», un diamante delante de las rodillas (las gafas no ven las rodillas).
- En Toques, **los objetivos vienen en series** (encargo del usuario del 23/12/2026: uno al azar cada tantos segundos era un
  metrónomo): a un lado, al otro y al primero; tres cada vez más exigentes; abajo del todo y, de ahí, un salto; los dos pulsadores a
  la vez; el aro que se queda dos segundos… con su respiro detrás. La oleada pide los mismos y dura lo mismo (en el suelo, nunca más
  seguidos que antes). **El último de cada oleada es dorado** y vale el triple. El combinado conserva los movimientos y el orden
  elegidos.
- Con espadas no hay diana ni láser, y los enemigos van directos a por el jugador.
- Inchworm: se sigue la **cabeza**, no las manos. Llegar con la cabeza a la línea luminosa del suelo (donde queda en la
  plancha, según la altura) carga el rayo; volver andando con las manos hasta la salida y ponerse de pie dispara y saca la
  onda, que se ve y se oye bien y lanza a los bichos por el aire. Una barra en el suelo enseña lo que avanza la cabeza.
  Cada flexión en la plancha, al final del recorrido, da más fuerza a la onda (×2, ×3, ×4: más lejos, más fuerte y con
  daño); la onda, de colores vivos y levantando polvo a su paso. Los bichos que mueren en el aire caen al suelo. **Lo que se ve**
  (encargo del usuario del 23/12/2026): el carril es una regla de luz que se llena de flechas según avanzas y, a la vuelta, doradas y
  hacia ti; la línea lleva un aro donde va la cabeza, que destella al llegar; y la onda son dos frentes de colores que corren por el
  suelo con su muro de luz y su polvo (antes, sobre la arena, una mancha blanca).
- **Las trampillas de la batalla diminuta** (flexiones, plancha con un brazo e inchworm; encargo del usuario del 23/12/2026: parecían
  tapas de alcantarilla pintadas): un pozo de verdad con su brocal de piedra y su reja de hierro, vestido con lo de cada sitio como
  las compuertas; los bichos la abren de un golpe (rebota, chirría y levanta polvo) y dentro se ve hondo y con luz.
- **Flexiones: tú eres el gigante** (encargo del usuario del 1/1/2027: «quiero que mejores Combate - Flexiones para que al usuario le
  parezca aún más lúdico el ejercicio y le entren ganas de volver: … los retos, el realismo de los movimientos de los enemigos, la dinámica
  del propio ejercicio»; vale también para la plancha con un brazo y el inchworm):
  - **Cada flexión, al llegar abajo, sacude el suelo de los bichos**: una onda corre desde debajo de tu cara, el suelo se agrieta con la luz
    dentro, saltan las piedrecitas y las rejas, y los que tienes cerca salen por los aires y caen patas arriba, mareados un momento, con sus
    estrellitas. Más lejos y más fuerte cuanto más deprisa bajas. **No les quita vida** (eso es del rayo). Si pillas al que iba a atacarte, se
    le va el ataque: «¡A TIEMPO! +100».
  - **Salen con teatro**: primero asoman los ojos bajo la reja, mirando a un lado y a otro, y luego la abren de un golpe y saltan fuera; el
    jefe la aporrea tres veces desde abajo, cada una más fuerte, y la revienta.
  - **Cada uno anda a su manera**: el cangrejo corretea de lado, a rachas; la seta va a saltos, aplastándose al caer; la calavera se desliza
    ladeándose en las curvas. Te provocan, amagan, se encogen al ver bajar tu pecho, les impone la bola cargada y, si cae uno a su lado, unos
    reculan y otros se encaran.
  - **Atacan de uno en uno, por turnos** (también las abejas y los murciélagos pequeños), más a menudo cuanto más alto el rango y siempre con
    un aviso que se ve: se agazapan, se alzan hinchados y temblando, y saltan a tu cara (sin meterse nunca en los ojos).
  - **Todo, a su tamaño**: la diana, el halo del dorado (tapaba media vista) y las sombras; los voladores, algo más pequeños y por debajo de
    la cara, que es donde miras (tapaban el marcador y a los del suelo).
  - **El suelo de cerca, nítido** (en plancha se mira a dos palmos; era una mancha borrosa): arenilla y piedrecitas y, a los lados, lo que
    crece o queda en cada sitio, en pequeño (tréboles, setas, flores, huesecillos, calabazas…); nada donde corren ni bajo tus manos.
  - **El aro de la perfecta** (RepArena XR, «Aro de la perfecta», de serie): un aro en el suelo, alrededor de la bola, enseña a clavarla sin
    palabras: el de fuera se cierra según bajas, el fijo se llena con el tiempo y, con las dos cosas, todo se pone dorado: arriba. Si no lo ha
    sido **por poco, lo que ha faltado se queda en ámbar** y el marcador lo dice en corto («2 cm más», «Un poco más despacio»). **Tres perfectas
    seguidas, terremoto** (seis en la plancha con un brazo, que son más cortas): la flexión siguiente los tumba a todos y les arranca los
    cascos (+250; no quita vida). Cómo se cuenta una
    repetición o una perfecta no ha cambiado.
  - **Cuando te vayan a atacar, ¡baja!**: si bajas mientras te saltan a la cara o pican, pasan por encima («¡ESQUIVADO! +100»).
  - **Retos dentro de la oleada** («Retos con los bichos», de serie), y cada uno pide hacer la flexión de otra manera: **el del casco** (un cubo;
    en el cementerio, una calabaza: los disparos sueltos lo abollan; **aguantando abajo**, con la carga ×2, sale volando), **el corro de setitas**
    (se te meten debajo del pecho: **baja hondo** y las chafas todas), **la bomba** (rueda hasta tus manos con la mecha encendida: **baja a
    tiempo** y el golpe la devuelve) y **el ladrón dorado** (cruza corriendo: **una flexión antes de que se escape**, y vale el triple). Uno en la
    primera oleada, dos o tres después, nunca el mismo dos veces seguidas. **Dan puntos, nunca más daño**, y la oleada pide las mismas
    repeticiones. No se anuncian; cómo se hacen se dice al fallar, dos veces por ronda como mucho.
  - **El jefe pelea de verdad**: sale escupiéndote una bomba (se la devuelves y le estalla en la cara, +500), da pisotones que mandan una onda de
    fuego por el suelo (**estate arriba** cuando pase), te salta a la cara y, a media vida, llama a las setitas. Se lleva casi la mitad de la
    oleada (las mismas repeticiones, menos bichos antes). Tus disparos lo retrasan, pero lo que le quita el ataque es el golpe de la flexión.
- **Con la vista en el suelo, el disparo no se pierde** (los ejercicios de manos ocupadas; encargo del usuario del 23/12/2026): si no
  miras a nadie, el rayo va al enemigo más cercano (antes salía «Fallo» y rompía el combo por hacer bien la flexión). Sin ningún
  enemigo a la vista, la repetición no se penaliza. En flexiones y en el inchworm, la bola, por delante de las manos, a la vista.
- Arcos de semipuente (`arcLow`): inclinados tan bajos que hay que apartarse al lado alto y bajar hasta apoyar una mano en
  el suelo; llegan más despacio, con su bocina y la huella de la mano en el suelo (sin aviso de texto: decidido por el usuario).
- El marcador de los ejercicios de suelo (flexiones, planchas, inchworm) es sólido: los bichos lo rodean. Va apoyado en el
  suelo como un atril, de cara al jugador y con el borde de arriba levantado a **45°** (elegido por el usuario: tumbado, los
  avisos del suelo lo tapaban). **La plancha lateral**, igual: el atril delante, bajo la línea a las compuertas. **Boca arriba**
  (los abdominales de Toques), en el techo, sobre la cara (ergonomía: a un lado no se veía; `docs/ERGONOMIA.md`).
- **[PR 30: portado de RepArena (opción B del usuario: con lo de serie de IWSDK las manos iban peor): la mano perdida sigue su gesto o la coloca el cuerpo, que se pide al entrar con «Manos con el cuerpo»; no se pinta ni pulsa menús (`src/input/hand-filter.ts`)]** Manos perdidas (solo manos desnudas): la que iba deprisa sigue su gesto un instante (`h.est = 'pred'`) y, con «Manos
  con el cuerpo» (Ajustes → Menú, de serie) y si el navegador da el cuerpo, la perdida se coloca en la muñeca del
  cuerpo con su última forma (`h.est = 'body'`). Ninguna mano con `h.est` se pinta (salían volando hacia delante o delante
  de la cara): la que se ve se queda donde se la vio 0,3 s y desaparece. Un salto imposible de la muñeca (más de 30 cm entre
  dos posturas, `HSM.jump`) no se pinta hasta que lo confirma la postura siguiente. Una mano con `h.est` no pulsa menús ni coloca
  barras: lo que necesite la mano de verdad tiene que saltársela; al volver a verla, `h.back` (ese fotograma). En los
  ejercicios que se hacen con las manos (`handEx`: los de pesa —curl, curl con barra, elevación frontal…— y la plancha
  con un brazo) no se inventa ninguna mano: con los brazos abajo las gafas las pierden a menudo, y la inventada subía sola
  y contaba curls y disparos que no se habían hecho. Fuera de la partida (menús), tampoco.
- **[PR 30: portado de RepArena (opción B del usuario): los guantes se pintan con la mano suavizada (`J.s`, `J.sq`) y la que se pierde se queda 0,3 s donde se la vio; con «Mano lisa», la de IWSDK opaca (esa la pinta IWSDK, sin suavizar)]** La mano que se pinta usa la posición suavizada (`J.s`) y también el giro suavizado (`J.sq`, mismo filtro): con el giro
  tal cual, la palma y las falanges temblaban. Solo para pintar: el juego sigue con lo que dan las gafas.
- **[PR 30: todo como en RepArena (opción B del usuario): la lectura, el suavizado, el pellizco (las puntas del pulgar y el índice a menos de 2 cm) y el filtro `HF`; la sacudida y el puñetazo, desde el PR 3]** La lectura de las manos (suavizado, filtro `HF` de las dos manos juntas, lanzamiento, puñetazo, pellizco) está como antes
  de la auditoría externa: sus cambios (solo posturas nuevas, pellizco con puño, salto de la mano recuperada) empeoraron
  mucho los dos curls en las gafas y el usuario pidió quitarlos. No vuelvas a tocarla sin probarlo con él en las gafas.
- Espada: corta solo con el brazo (la mano también a ≥ 0,6 m/s, `SWORD_ARM`); el bloqueo, con la hoja en la marca en los
  últimos 0,35 s (`BLOCK_LATE`), y la marca se pone turquesa al cubrirla. Arriba del curl y la elevación frontal, chispa y
  chasquido (`topCue`); el disparo sigue al bajar (por las cargas). Puñetazo y tajo empujan también hacia el lado del golpe.
- **Las espadas, por fin en RepArena XR** (el usuario elegía «Espadas: dos» y le salían las manos: nunca se habían pasado;
  elegido «sí, como en RepArena»): en Combate, con los mandos, una o dos, de acero o láser, **empuñadas**: la mano del mando se
  ve con los dedos cerrados alrededor de la empuñadura, que pasa por dentro del puño, la hoja por encima del índice y el filo
  hacia los nudillos (corregido por el usuario: «no puede quedar abierta, los dedos tienen que cerrarse en torno al mango»),
  aprietes o no los botones; con los guantes, igual. Cada repetición carga la hoja (el filo brilla); se derriba a tajos amplios y rápidos con el brazo;
  sin carga, rebota; el golpe del enemigo se para con la hoja en su marca (los medios y bajos, agachado) y queda aturdido: el
  contraataque hace el doble. **Las dos hojas son sólidas** (pedido del usuario: «no debería poder atravesarlas»): al
  juntarlas se quedan apoyadas una en la otra, cada una girando un poco sobre su mano aunque las manos sigan; al chocar
  deprisa, chispas, sonido y vibración, y apoyadas y empujando, un roce suave en los mandos. Solo si cruzas las manos mucho
  (haría falta torcerlas más de unos 35°) se dejan pasar. En Toques, aún no.
- **Espadas elegidas y manos desnudas: se juega con la bola y el rayo** (el usuario: «en combate - zancadas, por más que baje, no
  se carga nada, no aparece la bola y no sale ningún disparo»; la carga se iba a una espada que no estaba). La espada sale solo en
  la mano que lleva el mando; sin mandos, el juego lo dice una vez por ronda («Sin los mandos no hay espada: lanza el rayo»).
- **La zancada, también sin juntar los pies**: la «Bajada en la zancada» se mide siempre desde tu altura de pie, y dispara al subir
  la mayor parte de lo bajado, aunque no te pongas de pie del todo entre una y otra (la bola se quedaba cargada sin disparar).
- **Las espadas, cargadas** (pedido del usuario): **se ve, se oye y se nota que están cargadas**: la hoja se tiñe del color de
  su mano (azul la izquierda, naranja la derecha) y le brillan los filos, la recorren **filamentos eléctricos** que
  chisporrotean y saltan fuera de ella (más cuanto más fuerte la carga), con alguna chispa; suena un **zumbido eléctrico**
  (`espada-cargada`, sustituible) y los mandos **zumban** con una vibración suave y seguida. Aguantando abajo (×2-×4), la
  carga quita más, como el rayo. **Lanzar el rayo con la espada** (para no esperar a que lleguen): con carga, **una sacudida de
  la hoja hacia fuera** (basta una de muñeca: se mide en la punta) saca el rayo de la punta y gasta esa carga. **Va siempre a
  la diana** (corregido por el usuario: «el rayo es errático y no siempre sale aunque haga una sacudida; ha de golpear al
  enemigo que tenga la diana, no de forma aleatoria»): con la espada cargada, la diana se pone en el enemigo al que miras
  (fuera del alcance de la hoja) y no cambia mientras lo sigas mirando; sin diana, la sacudida no lanza (vibra flojo y
  avisa «Mira al enemigo»). Con un enemigo al alcance de la hoja, la sacudida es un tajo y no gasta la carga en un rayo; un
  tajo de lado por delante tampoco lanza. **Sin la bola roja**: con espadas, la carga va en la
  hoja.
- **Los puños** (pedido del usuario: «cuando uso los mandos el puñetazo sí es preciso y exacto»; elegido «cargas y
  golpeas»; «Puños», en Rivales y armas): en Combate y solo con los brazos libres (sentadilla, zancada, zancada lateral y
  patinador; nunca agarrado a una barra, en flexiones ni en plancha). **Cada repetición carga los dos puños** (una bola de luz
  en cada uno); **un puñetazo rápido al enemigo con el puño cargado le quita vida** (la perfecta, el doble) y gasta esa
  carga; sin carga, solo lo aparta, como «Apartar a golpes». Sin rayos ni diana: se pelea a puñetazos.
- **[PR 3: la mano que agarra el mando es la de IWSDK (`AnimatedControllerHand`, arreglada en `src/input/controller-hand.ts`); las armas, en el PR 9]** Mandos como manos: con mandos se ven manos en todo el juego (en la partida, con pistolas o espada, el arma). En
  sentadillas y zancadas: gatillo + agarre = puño; el rayo se lanza
  apuntando con la mano y con el gatillo. Con mando, la puntería por defecto es «con las manos».
- **Al coger los mandos, el juego los ve siempre** (pedido del usuario: «al entrar en flow y coger los mandos, la app ha dejado de
  detectar que los he cogido, y eso no debería pasar»), también si las gafas siguen dando a la vez las manos desnudas: el mando que
  cuenta es el que se mueve con tu mano o el que aprietas, no el que está en la mesa. Al dejarlo, vuelve la mano desnuda.

**Dificultad**
- Sube **poco a poco de una oleada a otra**, no dentro de cada oleada: que se note un poco, pero que sea real.
- Las mejoras, sorpresas y demás premios (`src/79_perks.js`) nunca dan más cargas ni más daño: cambian el ritmo, la
  defensa o los puntos, pero las oleadas piden las mismas repeticiones.
- **Para animar a volver: una meta, un cofre y una racha** (`src/core/career.ts`, `src/core/days.ts`; elegido por el usuario el 27/12/2026: «sigo
  sin entender muy bien el sistema de premios… me aparece un cofre… y no sé qué hacer con él ni cómo acceder a él. Necesito que se
  simplifique»):
  - **Una meta**: los minutos que quieras entrenar al día (20 de serie, «Meta diaria»), en lo que te apetezca; un anillo se va llenando.
  - **Un cofre**: al llegar a la meta brilla en la columna HOY (y sale su botón en el resumen) y **lo abres tú, tocándolo**. Dentro, siempre algo
    que se ve: un color nuevo para las manos o el rayo, que se pone solo (hay ocho, en orden); con todos, +100 de experiencia. Uno al día;
    el que no abras te espera. Siempre dice cómo está: «Faltan 8 min», «¡ÁBRELO!» o «Abierto · mañana, otro»; tocarlo antes de tiempo dice lo
    que falta.
  - **Una racha**: los días que entrenas, con **dos descansos por semana** (de lunes a domingo) sin perderla y sin tener que ganar nada antes.
  - **El nivel** sube solo con cada repetición y cambia tu título. Nada que gestionar: ya no da colores.
  - **Quitado de la vista**: las tres misiones del día, los escudos de racha, la lámina «Metas de hoy» que tapaba la vista al entrar y la
    campaña (escondida: `CAMPAIGN`; lo que tuvieras sigue guardado). No añadas otra moneda, otra lista de tareas ni otro sitio donde mirar premios.
  - Siguen igual los récords, la medalla del resumen y lo de dentro de la partida (cartas, cofre del descanso, llaves de la Travesía).
- **Tu marca: compites contigo, en todos los modos** (encargo del usuario del 1/1/2027: «Quiero que la app envicie y el usuario quiera volver una
  y otra vez para superarse a sí mismo… presente en toda la app»; `src/core/marks.ts`). No es otra moneda ni otro sitio donde mirar premios: es
  el número que ya se veía, con el que se compara la ronda de ahora.
  - **Qué es**: los puntos de tu mejor ronda **igual que esta** (el mismo modo, ejercicio, forma de jugarlo, rango y largo); colgado de la barra, los
    segundos. La ronda pide las mismas repeticiones, así que más puntos es **hacerlas mejor**: más perfectas y sin romper la racha.
  - **La carrera**: en cada décima parte de la oleada se compara lo que llevas con lo que llevabas ahí en tu mejor ronda. Por lo hecho, no por el
    reloj: bajar despacio y bien no es ir perdiendo. El marcador lo dice en una línea («215 por delante de tu marca», turquesa; «630 por detrás de
    tu marca», naranja) y la muesca de su rosco es tu mejor ronda.
  - **Se celebra** adelantarla («¡Vas por delante!»), tenerla a tiro en la última oleada («¡Tu marca, a tiro!») y superarla: «¡NUEVA MARCA!», en el
    aviso dorado. Lo que la partida pide o celebra en ese momento va antes. Al acabar, debajo de «¡VICTORIA!» o «DERROTA», cómo ha quedado; y,
    superada, es el logro del resumen.
  - **Anima, no riñe**: quedarse cerca se dice («te faltaron 140»); quedarse lejos, no. Terminar la ronda a medias no cuenta.
  - **Dónde se ve**: en el menú, debajo de «Como la última vez»; en la cortinilla («A batir»); en el panel de cada oleada; en Progreso → «Meta,
    racha y marca», tus últimas doce rondas iguales con la raya de tu marca; y en la página (el resumen de la ronda, la frase de «Hoy» y, en tu
    progreso, las veces que te has superado).
  - El taichí no tiene marca (se juega para relajarse). Colgado, si ya aguantaste todo lo que pide la ronda, no hay carrera: el menú propone
    «Al fallo». Se quita con «Carrera contra tu marca» (en Progreso sigue estando) y viaja con la sincronización: de dos aparatos, la mejor.
- El resumen de la ronda, lo esencial (opción A elegida): dónde acabó y el ejercicio, el número grande, la medalla y las
  perfectas, tres casillas (puntos, tiempo y kcal), un solo logro (el más importante) y dos botones, «Otra ronda» y «Menú
  principal» (y, **solo cuando toca, uno más encima: subir o bajar de rango**, elegido por el usuario; abajo). Nada de nivel,
  semana, mejor ronda, derribados, precisión ni combo.
- **Proponer otro rango** (encargo del usuario del 23/12/2026; `src/core/rankfit.ts`): se cuenta por modo y ejercicio. **Subir**,
  tras tres rondas ganadas seguidas con un 70 % de perfectas o más; **bajar**, tras dos derrotas seguidas. Se ofrece en el
  resumen con un botón («Subir a Sargento», «Bajar a Soldado») y **nunca cambia solo**: pulsado dice «Ya en Sargento», y
  pulsándolo otra vez se deshace. Una vez propuesto (o si cambias tú de rango), la cuenta empieza de cero. No cuentan las rondas
  que terminas tú, las que acaban sin repeticiones, los niveles de la campaña ni las rondas «Al fallo» o sin fin. Colgado de la
  barra no hay perfectas: allí vale como tal ganar la ronda sin soltarse.
- **Los enemigos de Combate salen a tu ritmo** (del mismo encargo; `src/combat/pace.ts`): el juego mide lo que tardas de verdad en
  cada repetición (lo recuerda por ejercicio; cambia de una oleada a otra, nunca dentro) y los saca **en tandas de uno a tres**, con
  su respiro. Nadie sale mientras no dé tiempo a derribar a los que hay y a él antes de que lleguen: quien no pierde el ritmo no
  se ve rodeado; y si no queda nadie delante, el siguiente sale enseguida (con las piernas, que dan dos rayos por repetición, se
  pasaba media oleada esperando). El margen se acorta con el rango. La oleada pide las mismas repeticiones, y el ajuste de cada
  cuánto salen, si se pone, manda.
- Con cartas de mejora por elegir, la oleada siguiente **espera a que el jugador elija**. Salen como mucho **cada tres oleadas** y solo
  si se las gana (pocos golpes en esas tres).
- Entre oleadas: fundido leve (sin que desaparezca la escena) y panel grande con la oleada que empieza y los puntos;
  mientras se ve, no sale nada (ni enemigos ni orbes).
- Arcos: el arco de plancha llega más despacio (velocidad propia), con su bocina (sin aviso de texto: decidido por el
  usuario) y sin que lo adelante nada.
- Arcos: la fiebre se ve muy roja (columnas de luz, pista y arena) y con tormenta roja en el cielo de todos los entornos
  (nubarrones, niebla roja y cerrada, relámpagos); empieza de golpe con un relámpago enorme y un trueno, también con música,
  y un velo rojo tiñe toda la vista (por debajo de los paneles). Con música, el compás se ve (♪ y destellos en cada pulso).
  **La tormenta, de verdad** (pedido del usuario: «Mejora el realismo de los escenarios de Arcos»): los nubarrones se cierran
  delante del cielo que haya —también de la foto— y corren con el viento; los relámpagos encienden las nubes por dentro y se ve
  **el rayo quebrado**, con sus ramas, bajar al horizonte, a un lado de lo que llega; el resplandor aclara un instante la arena,
  los árboles, el agua y las compuertas. La hierba no se queda verde ni la foto clara: todo enrojece. De cada farola sube una
  columna de luz (a tu lado se apaga: no tapa nada). **Cada rayo trae su trueno** (pedido del usuario: «deberían oírse al caer el
  rayo, pero algo leve»; antes, uno de cada dos, y ninguno con Spotify): flojo, y algo más fuerte y más pronto cuanto más cerca cae;
  también con Spotify; el que abre la fiebre, a toda fuerza. Igual en la oleada de tormenta de todos los sitios. Al acabar la fiebre,
  todo vuelve a ser como era. El compás: el marcador pone «♪ 128» junto a los metros, y la cinta, las farolas y la luz de los arcos
  destellan en cada pulso (en la fiebre, más).
- Arcos: **la fiebre es un rato de intensidad alta** (pedido del usuario: «¿el modo fiebre no termina nunca? ¿No se supone que es un
  modo temporal de especial alta intensidad?»; antes, sin fallar, no se acababa): tras 10 seguidos sin que te den, dura **30 segundos**
  («Fiebre: cuánto dura», de 15 a 90) y se acaba sola, o antes si te dan. Mientras, todo llega más deprisa, como siempre, y además
  **más seguido** (de 14 a 22 por minuto con el rango de serie; lo que ya venía pegado no se junta más), y los puntos valen el doble.
  El marcador dice los segundos que quedan y su borde es una **mecha roja** que se consume. Aguantada entera, «¡Fiebre superada!», con
  sus puntos (300 la primera, 600 la segunda…), y la siguiente hay que ganársela con otros 10 seguidos. Su tiempo solo corre mientras
  llegan cosas: ni en la pausa ni entre oleadas.
- Arcos: **la pasarela y los marcos, de verdad** (pedido del usuario: «Mejora el realismo de los escenarios de Arcos»): los
  arcos y los obstáculos llegan sobre una **pasarela que corre hacia ti** (arranca y se para como una cinta), hecha con lo
  de cada sitio —chapa de acero y franjas de peligro en la fortaleza, planchas remachadas en el risco y tablones de madera en
  los demás—, con sus rayas de luz, su plataforma bajo tus pies y farolas a los lados que pasan contigo. **Salen de dentro de la
  compuerta del centro**, que se abre para cada tanda y se cierra detrás (entre dos seguidos sigue abierta, con la baliza floja para no confundir; en la
  fiebre, a tope): asoman por la boca, se encienden y crecen a su
  tamaño en un metro. Cada uno es un marco con pies, ruedas y cruceta, del material del sitio, con su sombra y su luz en el
  suelo (el láser corre por sus raíles; la maza cuelga de una cadena con eslabones). Nada flota: ni un biombo sin su sombra.
  **Las farolas del lado del marcador van bajas**, como balizas, para que nunca lo tapen. La hierba no atraviesa la pasarela.
- Arcos va **«Al fallo» de serie** (reto de aguante).
- Arcos: el marcador **no anuncia lo que viene** (derecha, izquierda, salta, plancha, maza, baja…): despistaba, y se
  entrenan los reflejos.
- Arcos: entre dos vallas seguidas, al menos 1,1 s (si no, había que volar).
- Arcos: las vallas tienen su propia altura del salto (6 cm de serie, en «Tu cuerpo (recorridos)», a la vista del jugador),
  aparte de la de Toques. Hay ráfagas de vallas (3 o 4 seguidas) y burpees (arco de plancha y, enseguida, una valla).
- Arcos inclinados: agacharse en el centro no vale; hay que apartarse hacia el lado alto (pared de energía bajo el lado
  bajo hasta pasado el centro) y bajar sobre esa pierna.
- Arcos: cuanto más difícil (el rango), el láser oscila más amenazante (más pista, más deprisa, con amagos), pero a una
  velocidad que se pueda sortear (como mucho unos 2,5 m/s de lado). **Te busca** (pedido del usuario: los láseres no
  obligaban a esquivar nada): al empezar a frenarse (el último segundo y medio) se fija donde está tu cabeza —quedarse
  quieto ya no vale nunca: hay que apartarse a tiempo— y, ya frenado, se mece un poco hasta el último medio segundo.
- Arcos, burpee: tras el arco de plancha, la valla llega con tiempo para levantarse (3 s; **con la dificultad, cada vez
  menos, hasta 2,3 s**: más esfuerzo, pedido del usuario).
- Arcos: **el arco de plancha se endurece con la dificultad** (pedido del usuario: «siempre llega igual de lento»): con el
  rango y la dificultad creciente llega hasta un 60 % más deprisa, **nunca a más de 6,5 km/h** (nunca tan rápido como los
  láseres de las sentadillas), y tras él hay algo menos de tiempo para levantarse (de 2,5 s a 2 s).
- Arcos: **las cuchillas** (pedido del usuario: «hachas o cuchillas de cierto tamaño… su vuelo no puede ser ni simple ni
  totalmente impredecible»; «Cuchillas que vuelan», 15 % de serie): hojas de 85 cm (con 1,4 m, el usuario las veía
  descomunales) de los kits que ya hay (no hay hachas: el
  sable del Capitán, la espada del tiburón y el ancla de la isla pirata, elegidas por el usuario) girando hacia ti. **La
  hélice**, en horizontal a la altura de la cabeza: agacharse. **La rueda**, de canto cerca del centro: apartar el tronco a
  un lado. **La rasante**, a ras del suelo: saltarla. **Vuelan como algo lanzado: una sola curva y un solo arco** (corregido por el
  usuario el 27/12/2026: «la trayectoria que describen hasta colocarse en la pasarela es muy poco realista, ya que hace una especie de
  quiebros que jamás ocurrirían en la realidad»): desde la mano del robot, siempre girando hacia el mismo lado y cada vez menos, sin
  serpentear, sin amagos ni cambios de carril; medio segundo antes ya se ve por dónde te llegan. La rueda llega por el lado de su robot
  o, más a menudo cuanto más difícil, cruza al otro. Con la dificultad llegan en ráfagas de dos o tres. Si te dan, como un arco (vida y racha).
  Mientras sus modelos no han cargado, en su lugar sale la maza. **Armas de verdad** (pedido del usuario: «mejorar la posición,
  realismo, movimientos (desde el momento en que sacan el arma hasta el que va volando y llegando al usuario)… hay una espada
  que viaja volando al usuario sin que su hoja pudiera cortar, sino que es como si fuera a golpear con la parte plana»): son las
  mismas tres, forjadas de nuevo (la hoja con su bisel y su filo claro, el puño con su cuero, la guarda dorada; el ancla, de
  hierro con óxido y las uñas afiladas); **giran en el plano de su hoja, siempre con el filo por delante, y te llegan de punta**.
  Salen de la garra, donde y como la tenga el robot, disparadas, y el aire las frena un poco; se inclinan en la curva; **el último
  segundo vienen de frente, a la vista**; y el ancla, que pesa, da un bote en el suelo. Pasan entre las farolas, no a través. **Si
  te dan, rebotan delante de tu cara y caen** con ruido de hierro (nunca te atraviesan); si no, pasan de largo. **Su giro, con la estela de su barrido** (pedido del usuario:
  «la trayectoria del movimiento circular se renderiza como un círculo blanco sólido, lo que no da un efecto de movimiento»):
  detrás de cada punta, un abanico blanquecino que se desvanece hacia atrás, más vivo hacia la punta y con rayitas de
  velocidad, que gira con la hoja; y giran algo más deprisa (unas dos vueltas por segundo). **Nunca parten lo que va junto**
  (encargo del usuario del 23/12/2026): ni un burpee (la plancha y su valla) ni una ráfaga de vallas.
- **Arcos con abdominales** (pedido del usuario: «además del modo que ya tenemos, uno que obligue a esquivar elementos, más o
  menos como en los arcos, pero estando tumbado, mediotumbado y sentado… esquivar los obstáculos haciendo abdominales,
  oblicuos, etc.»; elegidos los cuatro grupos de retos propuestos; RepArena XR): en Arcos, el ejercicio «Abdominales».
  Tumbado boca arriba, con las rodillas dobladas y **los pies hacia las compuertas**, lo que llega viene por encima de las
  piernas hacia tu cara y se juzga por dónde va tu cabeza (de tumbado a sentado, y a un lado). Cada reto pasado, una
  repetición; los de esquivar, si te dan, una vida y la racha, como los arcos (con su fiebre); al fallar se dice cómo se hace
  (no se avisa de lo que viene: queda el pitido del peligro).
  - **Vigas y suelo**: la **viga** pasa a media altura (túmbate: por debajo); la **ola**, unas sierras a ras de suelo
    (incorpórate: por encima); y el **abdominal completo**, una viga y enseguida una ola (o al revés), más a menudo con la
    dificultad.
  - **Las sierras de la ola, tumbadas** (corregido por el usuario con su vídeo: «giran en perpendicular con el suelo y llegan
    frente a la cara»): discos planos que giran en paralelo al suelo, como una sierra de mesa, un poco por debajo de tu cabeza
    al incorporarte. **Todo, algo más deprisa** (pedido del usuario): llega a la velocidad de los arcos de pie y más seguido.
  - **Oblicuos, a partes iguales y girando de verdad** (elegido por el usuario el 27/12/2026 entre las propuestas de mejora): salen **los mismos a
    la derecha que a la izquierda** (siempre al lado que va de menos; antes, al azar, un lado podía salir el doble), y son **un tercio de los
    retos** (35 %; ajuste «Oblicuos», de 10 a 70 %). Las gafas solo ven la cabeza y las manos: para saber que el tronco gira, **la mano contraria
    cruza al otro lado** (la piña de detrás de las rocas, las uvas, la liana de la peña larga y, en el zigzag, para la perfecta). El hueco de las
    rocas, más apartado (28 cm: con 22 bastaba con ladear la cabeza). Y dos retos, en el río:
    - **Los rápidos en zigzag** (ajuste, sí de serie): de **cuatro a seis rocas** seguidas, cada 1,6 s (1,3 con la dificultad; con música, en su
      pulso), con el hueco a un lado y al otro, **en ventana**: con roca por encima y por debajo, se pasan **medio tumbado y sin volver al
      centro**. Con la mano contraria cruzada, perfecta; entero y sin fallo, +300. Un golpe quita una vida; las que quedan de ese zigzag, ya no.
    - **La peña larga** (ajuste, sí de serie): una hilera de peñascos con el paso a un lado: **inclínate, agarra la liana con la mano contraria**
      (se enciende y vibra) **y aguanta** dos o tres segundos; la siguiente, hacia el otro lado. Un descuido de 0,3 s se perdona (pita antes). Sin
      cruzar la mano (si las gafas la ven), se rompe la racha, sin quitar vida. Si te da, se hunde: nunca te quedas dentro de la roca.
    Las dos salen del agua al fondo, con la cabeza fantasma y la letra de la mano. *En pruebas* hasta que el usuario los vea en las gafas.
  - **El paso entre rocas**: **la reja de Arcos con un hueco claro a un lado** (corregido por el usuario: el arco inclinado con su campo
    de fuerza y la ola «es muy confuso, se mezclan muchísimos elementos»): por el hueco se pasa **sentado e inclinado o
    girando el tronco hacia ese lado** (la reja cierra el hueco por abajo hasta media altura: tumbado no se pasa); y justo
    detrás, del mismo lado, **un orbe que se coge cruzando la otra mano** (antes, con la de su lado: no pedía girar).
  - **Aguante a media altura**: el **túnel** (unos 2,4 m de largo): la ola abajo y, arriba, **cuchillas en horizontal**
    (las hélices de Arcos, girando) **por debajo de tu cabeza sentado** (corregido por el usuario: en vertical «habrían
    destrozado la cabeza»): medio tumbado, sin subir ni bajar, mientras pasa.
  - **Tocar con las manos**: el **orbe dorado sobre las rodillas** (se para a tu alcance: incorpórate con los brazos estirados
    y tócalo con cualquier mano) y las **dianas turquesas junto a la cadera**, a un lado y luego al otro, que se tocan con
    **la mano contraria, cruzando** (el giro ruso). Sin tocarlas, solo se rompe la racha (sin quitar vida); si las gafas no
    ven ninguna mano, vale llevar la cabeza hacia ellas.
  Las alturas, a tu medida: tumbado, la de la calibración; sentado, **lo que subes, medido por un asistente antes de empezar**
  (pedido del usuario: «el tronco que me obliga a incorporarme está demasiado alto… la app tendría que calibrar mi altura
  antes de empezar»; antes se suponía que subías 55 cm): tras calibrar tumbado, el aviso pide **«Incorpórate del todo y
  aguanta»** dos veces (y «Túmbate otra vez» entre medias), vibra al tomar cada medida y dice lo que subes («¡Listo! Subes
  38 cm»); la cuenta atrás espera. Una vez por sesión de gafas (lo medido se recuerda para la próxima); si no se hace en 40 s,
  sigue con lo de la última vez. Luego se sigue afinando solo al sentarte. **El tronco que rueda, algo más bajo** (al 36 % de
  lo que subes; antes, al 42 %).
  **Por dónde pasar la cabeza** (pedido del usuario: «no tengo ni idea de por dónde tengo que pasar la cabeza cuando viene»):
  cada reto de esquivar (el puente, la fruta, la liana, el paso entre rocas y la cascada) llega con **una cabeza fantasma**
  (pedido del usuario: «en lugar de un recuadro verde… una cabeza de ser humano fantasmal que parpadeara ligeramente»;
  sustituye al marco verde de las ventanas del vuelo), puesta **donde tiene que pasar tu
  cabeza y con su postura**: tumbada bajo el puente, medio tumbada en la cascada, incorporada en la fruta y sobre la liana, e
  incorporada y ladeada en el hueco de las rocas. Al llegar a tu cabeza se desvanece (de cerca no llena la vista). **Una persona
  de verdad** (pedido del usuario: «el dibujo es muy poco realista y tosco»; antes, una cabeza lisa con los ojos y la boca en
  sombra): de cristal de luz azul pálido, con sus rasgos, sus cejas, sus orejas y el pelo corto a mechones, la cara iluminada
  como en un retrato y la silueta encendida; **te sigue con los ojos y parpadea** cada tres segundos y pico, nunca a compás, con
  los párpados; el cuello se esfuma y, de vez en cuando, una franja tiembla, como en un holograma. Ni hombre ni mujer ni de un
  sitio concreto (es la media de todos). Sale de MakeHuman (CC0). Todo llega algo más despacio que los arcos de
  pie y más espaciado; sin los orbes de los arcos ni las cuchillas que lanzan los robots. En el ordenador: tumbado; C, medio tumbado; Espacio, sentado;
  A/D, inclinarte. *En pruebas* hasta que el usuario lo dé por bueno en las gafas.
  **Los rápidos del río** (el usuario, con su vídeo: «sigue siendo muy aburrido y sin sentido»; elegida la propuesta A): los
  abdominales se juegan **bajando un río del bosque en una balsa**. Las orillas, **irregulares como las de un río de verdad**
  (pedido del usuario: nada de líneas rectas; cada lado, la suya, con su ribazo de barro), con su bosque (árboles, arbustos,
  rocas, hierba y flores del kit de naturaleza) siguiéndolas, pasan a tu lado. **La balsa, de troncos atados** (los postes
  del muelle, juntos, con dos travesaños debajo), **quieta y firme bajo ti** (el usuario: la de antes «se hunde y
  desaparece»): su cara de arriba, a ras del suelo de la sala, medio hundida en el agua. **Cada abdominal, una palada que se
  nota** (pedido del usuario): el río corre más deprisa un momento, la balsa cabecea, salpica a los lados y la espuma
  alrededor crece. **El agua, realista** (pedido del usuario: «tremendamente pixelado y la ondulación es muy artificial»):
  ondas que corren con la corriente, estiradas a lo largo del río y en tres capas que se cruzan (sin cuadros ni parpadeos de
  cerca ni de lejos), el reflejo del cielo y, rasante, de los árboles de las orillas, el brillo del sol, lo hondo verde y la
  orilla más clara y terrosa, con espuma donde el agua lame la orilla y alrededor de la balsa y hebras de espuma que bajan
  con la corriente; las cascadas, hebras de agua que caen a dos pasos, con los bordes deshechos y espuma al pie. Sin la arena, sus compuertas ni la pista de luz. Los retos, con piezas de los kits:
  - **el puente de piedra** (la viga; pedido del usuario: «los troncos no tienen mucho sentido»): una losa larga de orilla a
    orilla (unos 1,9 m), apoyada en sus estribos: **túmbate y aguanta debajo** todo su largo;
  - **la fruta a la cabeza** (la ola, en lugar del tronco que rueda): una manzana flotando a la altura de la cara
    incorporada (a la de la boca de la cabeza fantasma, que va justo detrás: así se ven las dos): **incorpórate y llévale la cabeza**. Es un premio: fallarla rompe la racha, sin quitar vida; **cogida, desaparece enseguida** (en una décima de segundo, pedido del usuario; también los orbes y las perlas);
  - **la liana con hormigas** (una subida mayor, pedida por el usuario): una liana de orilla a orilla, más alta, por la que
    corren afanosas **hormigas caníbales rojo oscuro** (que corren despacio, pedido del usuario: «van muy rápido»): **apoya las manos atrás, a los lados de la cadera, estira los brazos y
    sube la cabeza por encima**; si no, muerden (una vida y la racha). *Hechas aquí* (excepción a «no crear de cero»,
    pedida por el usuario: no hay liana ni hormigas en los kits): un tubo verde con unos helechos colgando y hormigas de tres
    bolitas;
  - **el paso entre rocas** (el oblicuo), unas peñas con un hueco a un lado: inclínate hacia él;
  - **la cascada** (el túnel), una losa de roca por encima, cortinas de agua a los lados y troncos abajo: medio tumbado;
  - **las frutas que saltan del agua** (los toques): sandía, piña y uvas. *Cambio sobre la propuesta*: no hay modelo de pez,
    así que el elemento se cambió por frutas (regla del usuario);
  - **el jefe** de cada oleada, plantado en una roca **al pie de una gran cascada** que cae de un risco. **La cascada se ve
    desde lejos** (pedido del usuario: «no puede aparecer de repente de la nada»): sale a lo lejos, al fondo del río, y se
    acerca con la corriente hasta donde espera el jefe; derrotado, se queda atrás. **Derrotado, el jefe se va y la cascada se aleja** (pedido del usuario: tras vencerlo en el primer tramo se quedaban delante: el reloj del jefe caído no corría).
  - **I y D junto a las frutas de los oblicuos** (pedido del usuario): una letra en un círculo de color dice con qué mano
    se coge (**I**, azul, la izquierda; **D**, naranja, la derecha); en el giro ruso, la contraria, cruzando.

  La racha tiñe el agua.
  **Qué hacer, a tu izquierda, más cerca** (pedido del usuario: «las indicaciones quedan muy lejos de la vista, ponerlas más delante, manteniéndolas a la izquierda»; el panel, a unos 50 cm a la izquierda y 1,25 m por delante hacia las compuertas, derecho y sin doblarse (solo girado hacia ti); pedido inicial: «no se sabe qué tiene que hacer para sacar el escudo, a veces le
  golpean cosas que caen del cielo y no se sabe qué son»; *excepción a «no se avisa de lo que viene»*, pedida por él): un
  panel pequeño, a la izquierda y algo por delante (se ve tumbado de reojo), dice en dos o tres palabras lo que llega ahora y
  qué hacer («Puente · túmbate y aguanta», «Escudo · medio tumbado, brazos arriba»…), con su
  color; lo del jefe, también («Piedra alta · túmbate», «¡Mareado! · abdominal explosivo»). Solo cuando hay algo; si no, se
  apaga.
  **Más dinámicos** (el usuario: «los abdominales son algo aburridos… sugiéreme cosas»; de las siete propuestas, «haz
  todas»; cada una con su ajuste en Ajustes → Modo Arcos, todas de serie):
  - **El ritmo sube con la racha**: cada cinco retos seguidos sin fallar, todo llega algo más seguido y deprisa y la pista
    cambia de color (turquesa, azul, lima, oro y rosa), con «¡Sube el ritmo!»; con música, todo sale a compás.
  - **El jefe al final de cada oleada**: no hay modelo de gólem, así que es un monstruito del catálogo, grande, al fondo de
    la pista (el cíclope, el yeti o el demonio verde, por oleadas). Lanza por turnos una piedra **alta** (túmbate), una
    **baja que rueda** (incorpórate) y una **a un lado de la cara** (aparta la cabeza al otro lado: un oblicuo). Tras tres,
    se marea y **un abdominal explosivo** (subir entero en menos de 1,7 s, más o menos) le da, con un rayo desde tu mano. Dos golpes, o tres en la última
    oleada, y está derrotado. Si no le das mareado, se recupera; tras dos veces, vale cualquier abdominal. Si te da, una vida
    y la racha.
  - **Los bichos**: dos o tres abejas o murciélagos se plantan sobre tus piernas; **cada abdominal explosivo suelta una
    onda**: una esfera de campo de fuerza (turquesa, con panal de hexágonos) que nace de ti y se expande unos 3,4 m,
    reventando a los bichos que alcanza (pedido del usuario; antes, un rayo desde cada mano); uno lento avisa «¡Más deprisa!
    El explosivo dispara». Si no los derribas a tiempo, muerden: el primero quita una vida y la racha. **Te miran a los ojos**,
    también tumbado (corregido por el usuario: «parecen mirar hacia arriba en lugar de hacia el usuario»), y se ponen de frente
    y a tu derecha (a la izquierda, el panel de indicaciones tapaba a uno).
  - **La serpiente de orbes**: una fila de ocho perlas doradas **talladas** (con caras que atrapan la luz y giran: pedido del
    usuario, «no tienen relieve») que sube, baja y va de lado a lado; se cogen con la cabeza al
    pasar. Todas, perfecta; seis o más, vale; menos, se rompe la racha (sin quitar vida).
  - **Sin meteoritos** (pedido del usuario: «mejor quitar los meteoritos»; antes caían hacia la cara y no se sabía qué eran).
  - **El escudo**: tres bolas de plasma seguidas hacia la cara; se paran **aguantando medio tumbado con los brazos arriba,
    delante de la cara**, y entonces sale un escudo hexagonal de luz entre las manos. Si las gafas no ven las manos, solo
    cuenta la altura.
  - **El remo en barca**: vas en una balsa de troncos por un río que corre bajo ti. Cada
    abdominal es una palada, **al subir** (pedido del usuario: se notaba poco y al bajar), con chapoteo, salpicadura y
    vibración, más fuertes cuanto más deprisa subes, y **la proa se levanta** con la fuerza de la subida; te lleva más deprisa, así que todo llega antes (hasta un 25 % más,
    y la rápida empuja más). Sin remar, la corriente te lleva despacio (un 15 % menos).
- Arcos: **los robots lanzan las cuchillas** (pedido del usuario: «que volvieras a traer a los robots de RepArena») y **caen del
  cielo justo antes** (corregido por el usuario: esperaban a los lados y, por el paisaje, «van corriendo hacia atrás, lo cual no
  tiene sentido. Prefiero que caigan del cielo hasta el suelo justo antes de lanzar sus armas, y que luego den un salto y
  desaparezcan en el cielo»). Un Destructor baja a plomo con rayas de velocidad, a un lado del fondo
  de la pista, por fuera de las farolas; se clava en el suelo doblando las rodillas (el golpe, un anillo de polvo y tierra que
  salta, un rugido metálico); la lanza **con la garra** (en el otro brazo lleva el cañón); se agacha y
  salta hasta perderse en el cielo. **Cómo la saca y la lanza** (del mismo pedido): cae con el arma a la espalda y la garra ya en
  su puño; la **desenvaina** por encima del hombro (suena el acero), la **alza** para que se vea cuál es, coge impulso con todo el
  cuerpo, da un paso y la suelta, cada una a su manera: el machete, por encima del hombro; el sable, de revés; el ancla, agachado
  y a ras de suelo. El arma nunca atraviesa su cuerpo ni el suelo. Del golpe al lanzamiento, menos de un segundo; en todo, unos tres y medio. La cuchilla te
  llega a la misma hora de siempre (con música, al compás). Si van seguidas, un robot por cuchilla, uno a cada lado por turnos.
  **Entre cuchilla y cuchilla no hay robots a la vista.** Solo con «Cuchillas que vuelan» por encima de 0.
- Arcos de pie, **cinco retos nuevos** (pedido del usuario: «¿se te ocurre algún obstáculo más para arcos de pie?»; elegidos
  «del 1 al 5, pero modificando el carril de lava»; cada uno con su ajuste en Ajustes → Modo Arcos, de serie; sustituyen a
  arcos sueltos y rectos de la cola, nunca dos seguidos, así que la oleada pide lo mismo):
  - **El techo que baja** («Techo que baja», 10 %): un techo largo de campo de fuerza a la altura de la sentadilla, con su
    marco de entrada y de salida, que llega de la compuerta; hay que **meterse debajo y aguantar abajo todo su largo** (de
    1,8 a 3,2 s, más con la dificultad). Levantarse antes de salir es chocar («¡Aguanta abajo hasta el final!»).
  - **Salta y coge** («Salta y coge», 10 %): un orbe turquesa alto, con un haz de luz, por encima de tu alcance de pie; se
    coge **saltando con el brazo estirado** (o la cabeza). Es un premio: +150 puntos y cuenta como repetición; si se escapa,
    no quita vida ni racha.
  - **Los biombos** (en lugar del carril de lava; «Biombos», 15 %): el ancho del carril se divide en tres partes y llegan
    biombos chinos de tres hojas, de suelo a por encima de la cabeza, que **tapan cada uno un tercio**: hay que apartarse al
    tercio libre. Vienen **sueltos o en fila** (más en fila con la dificultad; hasta cuatro) y **van a por tu tercio**
    (pedido del usuario: al azar, quieto en el centro podían pasar uno a cada lado sin moverse): mientras llegan se deslizan
    hasta donde estás y, a poco más de un segundo de llegarte, se quedan quietos; en fila, el siguiente no se fija hasta que
    te has apartado del anterior (y llega al menos 1,2 s detrás), así que cada biombo obliga a moverse, de un lado a otro. Los cuatro modelos lacados (elegidos por el usuario de los modelos A: rojo con
    grullas y el sol, negro con montañas doradas y el sol rojo, celosía dorada con medallón y granate con un dragón dorado)
    **salen al azar**.
  - **El hueco que se mueve** («Hueco que se mueve», 10 %): la reja con hueco, pero el hueco **se desliza de lado** mientras
    llega (más ancho y más deprisa con la dificultad): hay que seguirlo («¡Sigue el hueco!»).
  - **El eslalon** («Eslalon», 10 %): una ráfaga de cuatro a seis arcos inclinados alternos, muy seguidos: apartarse a un
    lado y al otro, como entre palos.
  Los que hacen daño, si te dan, como un arco (vida y racha). *En pruebas* hasta que el usuario los vea en las gafas.
- Arcos de pie, **tres retos de fuerza** (elegidos por el usuario el 27/12/2026 entre las propuestas para «los arcos de sentadilla, que están muy
  bien pero seguro que se podría mejorar»; `src/modes/arcs/stand-force.ts`; cada uno con su ajuste, 10 % de serie, sustituyen a arcos
  sueltos y rectos como los cinco de antes):
  - **El muelle** («Muelle y campana»): un arco bajo y, un segundo detrás, una campana de bronce en lo alto de un pórtico. **Cuanto más hondo y más
    rato se aguanta bajo el arco, más se carga** (×2, ×3, ×4: lo dice un cartel bajo la campana, con su nota y su vibración); al salir, se
    salta y se golpea con la mano: 100 puntos por cada carga. El arco, si te da, quita vida, como todos; la campana, si se escapa, **no**.
  - **La prensa** («Prensa»): un techo con pistones que **se para contigo debajo y baja despacio**, unos tres segundos (hasta 3,6 con la
    dificultad), hasta una sentadilla de verdad; abajo **se retira de golpe** para que subas deprisa. Yendo a su ritmo (la cabeza, a menos de un palmo
    del techo) pasa de ámbar a turquesa: +150, y +250 si además subes de golpe. Tirarse abajo antes de tiempo vale, sin premio. Solo quita
    vida pararlo con la cabeza.
  - **Las aspas** («Aspas»): un poste se planta a un metro delante de ti y despliega dos brazos que giran: **el de arriba (rosa), a la altura de la
    cabeza: agacharse; el de abajo (amarillo), por los tobillos: saltar.** De cuatro a seis pasadas alternas, a 1,5 s una de otra (1,15 con la
    dificultad); con música, cada una en su pulso. Cada pasada cuenta como una repetición. Un golpe y se acaba (nunca seis golpes). Al
    acabar pliega los brazos y se hunde en la pasarela: no atraviesa a nadie.
  Lo que viene detrás de la prensa y de las aspas espera a que acaben. Como siempre en Arcos, no se anuncian. *En pruebas* hasta que el usuario
  los vea en las gafas.
- Arcos: **los orbes, gemas doradas talladas** (pedido del usuario: «más atractivos, más relieve, más sombreado»): con caras
  de varios tonos que giran y atrapan la luz, un núcleo de luz, un halo con destello y sus dos aros; al cogerlos, muchos más
  destellos (oro, blanco y turquesa) y el sonido más fuerte. «¡En el pulso! ×2» es solo para el que se coge en el pulso de la
  música (como en RepArena): por un fallo, con música, lo decían todos.
- Arcos: **los orbes, también con los dedos** (pedido del usuario: «solo computa un orbe cogido cuando la mano ha llegado de
  plano, y no solo los dedos… a veces la cámara tarda en detectar la mano»): vale tocarlos con la muñeca, la punta de cualquier
  dedo o los nudillos (también el orbe alto de «Salta y coge»); si las gafas tardan en ver la mano, la que aparece donde el orbe
  estaba hace un instante (0,2 s) también lo coge, y lo último que se vio de una mano perdida vale 0,3 s.
- Arcos: **los orbes, solo donde se pueden coger** (pedido del usuario: «a veces aparecen sobre una de las rejas o de los
  láseres, cuando el usuario tiene que estar agachado… y cuando ha terminado la ronda»): un orbe solo sale si te llega en un
  hueco de verdad, con al menos tres cuartos de segundo libres antes y después (ni a la vez que un arco, un láser, una reja o
  una cuchilla, ni pegado al arco de plancha, que va más despacio); si no cabe, espera un instante al hueco y, si no lo hay, no
  sale. Tras el último arco de la oleada no sale ninguno (llegaría con la oleada acabada), y al acabar la oleada o la ronda,
  los que quedaban se esfuman con unas chispas.
- Arcos: las paredes de los obstáculos con hueco, rojas casi opacas con franjas, y el canto del hueco en verde: que no haya
  duda de hacia dónde volcar el cuerpo. **La de los arcos inclinados, un campo de fuerza** (elegido por el usuario entre cuatro
  modelos: el rojo liso era «horrible»): una lámina translúcida con panal de hexágonos y una onda que la recorre, bajo el lado
  bajo y también por encima de la barra (arriba parecía hueco); metiéndote en él, parpadea. El hueco bueno, con su canto verde.

**Enemigos y física**
- Los enemigos **nunca atraviesan** compuertas, piedras, cajas ni otros sólidos. La bola de energía también es un
  obstáculo: la rodean.
- Se mueven con naturalidad y agresividad, sin chocar entre ellos.
- **Los que caen se quedan quietos y en el suelo** (pedido del usuario: el zombi seguía andando tumbado y quedaba algo
  elevado): al morir salen despedidos y caen a ras del suelo; con su animación de morir, se desploman; sin ella (el zombi),
  quietos en la postura del golpe y de espaldas. Al rato se desvanecen.
- Parados esperando su turno, bailan al compás (el marcado o el de la canción de Spotify), también los robots. **Todos en el mismo
  pulso, el de la canción**, y golpean con él (encargo del usuario del 23/12/2026: cada uno iba con su reloj).
- El lanzador tira algo más deprisa (y más a menudo) cuanto más difícil, poco a poco (como mucho un 40 %).
- **Enemigos de élite** (elegidos por el usuario; Combate, «Enemigos de élite», de serie): desde la segunda oleada, algunos de
  los de tierra salen con un rasgo, cada vez más a menudo (como mucho uno de cada tres; nunca dos seguidos), y se distinguen
  por un **aro de color a sus pies** que late: **rápido** (rojo: se mueve y golpea mucho más deprisa), **gigante** (naranja:
  más grande, lento y pesado; quita una vida más), **con escudo** (turquesa: una burbuja que para los disparos; se rompe con
  tres o, de golpe, con una carga ×3, que además le da), **que se divide** (verde: al caer salen dos pequeños de una bolita
  de vida) y **que parpadea** (violeta: de vez en cuando se esfuma un instante y reaparece a un lado). El escudo y los
  pequeños piden algo más de esfuerzo; la primera vez que el escudo para un disparo, el aviso breve dice cómo romperlo.
- **Jefe errante** (elegido por el usuario; Combate, «Jefe errante», de serie): desde la tercera oleada, a veces sale un jefe
  de los de esa oleada a mitad de una oleada normal (nunca en la del jefe), con el aviso «¡JEFE ERRANTE!»; su vida sale de
  los que quedaban por salir al final: la oleada pide las mismas repeticiones.
- **Sucesos en las oleadas** (elegidos por el usuario; Combate, «Sucesos en las oleadas», de serie): desde la segunda oleada,
  a veces una oleada trae uno (nunca dos oleadas seguidas ni en la del jefe), y su panel lo dice: **eclipse** (todo a oscuras,
  con estrellas: se ve lo que brilla, las cuentas de vida, los aros y los rayos), **lluvia de meteoritos** (rocas en llamas
  que caen desde lo alto hacia donde estás: apartarse o pararlas con la mano, como las del lanzador; **donde va a caer cada
  una, una sombra en el suelo** que crece y se oscurece, y un silbido al acercarse: basta con salirse de ella; pedido del
  usuario, que no las veía caer. No sale con la vista en la pesa —los curls, la elevación frontal, los antebrazos, el swing y
  el peso muerto—), **niebla cerrada** (los
  enemigos aparecen de golpe) y **lluvia de oro** (al empezar la oleada, orbes de oro bajan flotando a tu alcance: se cogen
  con la mano o la cabeza y dan puntos). Tumbado, en plancha o sentado, solo el eclipse y la niebla.
- Travesía: la roca del derrumbe se queda quieta del todo al embestirla (el golpe se ve en su cara). Una zancada hacia
  delante empuja a los bandidos y hace recular a los lobos cercanos. Los bandidos no se quedan plantados: cambian de
  sitio entre lanzamientos y a veces provocan.
- Al abrirse una compuerta, su interior es oscuro.
- Toques: las «amebas» son aros de neón (tubo de luz con flechas que giran hacia el hueco; estallan en chispas), elegidos
  por el usuario en vez de los aros de agua (se leían mal y no casaban con Cómic). En los textos del juego se llaman aros.
- **Toques: acertar y fallar se distinguen al momento** (encargo del usuario del 23/12/2026; antes, fallar teñía de rojo toda la vista,
  igual que el golpe de un enemigo): **acertado**, el aro (o el diamante) estalla hacia fuera con un aro de luz que se abre delante de
  ti; **fallado**, se apaga de golpe, se rompe y cae hecho trozos grises, y **el filo de la vista se enciende un instante en ámbar**,
  sin voz de golpe, con el aviso de cómo se hace («¡Agáchate hasta el aro!»). El rojo es solo de lo que te da un enemigo: entra por
  los bordes y deja libre lo que miras. Lo que cuesta fallar no cambia. Los aros llevan su carcasa de acero y su relieve; **mientras
  esperan, el tubo se va vaciando** (se ve lo que queda); cada objetivo deja **su luz en el suelo** (dice dónde está) y, en plancha,
  un carril de flechas corre por delante de él hacia donde va a llegar.
- Pulsómetro (`src/57_pulse.js`): reloj o banda Bluetooth con el servicio estándar de pulso; el pulso, en el marcador. El
  navegador de las Quest no tiene Bluetooth para páginas: el móvil lo pasa a las gafas por la sincronización (cifrado con
  el código, en otro hueco de Firebase con la forma `meta` + `blob`, uno por segundo como mucho; las gafas lo escuchan).
- Luciérnagas: **el doble que en RepArena** (180), **de colores bien distintos** (tres de cada cuatro: rosa, turquesa,
  violeta, verde, naranja, azul y amarillo; el centro, apenas más claro, que si no todas parecían iguales) y, en los momentos
  especiales (la fiebre, el relámpago, el turbo, la supervelocidad), **un destello más vivo y se hinchan y deshinchan**, cada
  una a su ritmo (pedido del usuario). **Un 60 % más grandes** (pedido del usuario: «al menos la mitad más grandes para que
  resulten más visibles»).
- **Luciérnagas en la periferia, al compás** (pedido del usuario: al menos 2,5 veces más, sin tapar las compuertas, los
  enemigos ni el entorno inmediato, y que su movimiento haga sentir el ritmo de la música): 480; nada a menos de 4,5 m de ti
  ni en el pasillo de juego (±35° del frente, hasta las compuertas, por debajo de 4,6 m): alrededor, detrás, a los lados y
  por encima, hasta 20 m, y se ven de lejos. Con música, se columpian **por grupos** (sectores del anillo alrededor de ti,
  los vecinos al revés: el anillo entero «respira» con cada pulso), más amplio cuanto más lejos, y en el primer pulso de
  cada compás una **ola de luz** da la vuelta al anillo.
- **Las balizas de las compuertas, de luz** (pedido del usuario: los conos «tenían una proyección irreal»): un haz blando,
  brillante en su eje y desvanecido hacia los bordes (no se le ven caras ni la boca del cono), que barre el suelo de delante
  de la compuerta con una mancha de luz y, cuando te apunta, la lámpara deslumbra un instante; gira algo más despacio.
- Pompas de Barras: **de jabón, como en RepArena** (película irisada con brillos, más opaca en el borde; la grande, con un ojo
  dentro): las de color liso no tenían relieve (pedido del usuario).
- Luciérnagas (`src/56_motes.js`, Entorno → «Luciérnagas»): puntitos de luz con vuelo sereno y sinuoso de insecto (se
  ciernen y siguen; sin temblor de alas ni retrocesos, que daban una sacudida sin sentido), en la tarjeta gráfica; nada de
  sprites que giren en círculo (las de antes, toscas). Con música, bailan a su compás: vaivén con un extremo en cada pulso
  (a medio tiempo si la canción es rápida), destello en cada pulso y algo más deprisa cuanto más rápida; sin saltos.
- Los contornos de tinta: finos de lejos (grosor fijo en el mundo pasados 2,5 m) y solo en el borde de verdad (sin
  parpadeos al mover la cabeza).
- Los personajes geométricos hechos a mano gustaron poco: para enemigos nuevos, mejor modelos de Quaternius. **Salvo los
  robots de RepArena** (pedido del usuario, que los había aplazado): vuelven tal cual (el Segador, el Destructor y el Coloso
  de jefe), hechos de piezas como allí y con las animaciones de la biblioteca, en Combate y como lanzadores en Arcos.
  **De máquina de verdad** (24/12/2026, con el pedido de más realismo en los enemigos): los mismos tres y con la misma figura, de
  chapa gastada, con cilindros, cables, bulones y óxido, y con gestos de máquina (secos, con retemblor) en vez de los de persona.
- **Los enemigos, de verdad** (pedido del usuario: «dieras más realismo a los enemigos, tanto en aspecto como en movimiento. Ahora
  parecen todos muñecos articulados muy simples, y no sé si tú sabrías cómo darles más dramatismo, agresividad y realismo»). Son las
  mismas criaturas, sobre los mismos modelos y en estilo Cómic: ninguna es nueva.
  - **El aspecto**: piel con poros, arrugas y escamas, hueso con vetas, tela arrugada, metal rayado y chapa desconchada; ojos con
    párpados y pupila; dientes sueltos y encías, garras, cuernos con anillos; y brazos y piernas donde los monstruitos tenían muñones.
    Los robots (abajo), la misma figura con cilindros, cables y óxido. El dragón oriental, un solo cuerpo de escamas.
  - **El movimiento**: te miran a la cara (la cabeza y los ojos), respiran, pesan al arrancar, frenar y girar, las orejas y las colas van
    detrás, los pies pisan y levantan polvo, y el disparo los sacude y los quema donde les da.
  - **El genio**: al salir te ven y rugen; se encorvan y aprietan el paso; a media distancia algunos amagan; se enfurecen (ojos
    encendidos, temblor, grietas de brasa) cuando los hieres, cuando cae uno a su lado o cuando es el último; pegan con un brazo, con el
    otro o con los dos, echándose encima. **Pisan de verdad** (pedido del usuario el 28/12/2026: «aún más realismo en los movimientos de
    los enemigos, sobre todo en Combate»): el pie apoyado se queda donde pisó, sin resbalar, al arrancar, frenar, girar o echársete encima;
    si el cuerpo se va lejos, dan un paso, un pie y luego el otro. **Cada uno lleva su paso** (antes salían todos con el mismo pie, como
    soldados) y, para cambiar de rumbo, primero se giran, los pesados más despacio. **Los que esperan detrás acechan**: van y vienen delante de ti, de medio
    lado y sin quitarte ojo, y se paran a mirarte (con música, bailan como siempre). **Malheridos, cojean** (las máquinas, no). **Llegan cuando dice «Tiempo llegada»** (antes, de 1,4 a 2,5 veces más tarde).
  - **Nada atraviesa su propio cuerpo** (pedido del usuario: «en una captura veo que el brazo sale de la boca (como si atravesara su
    cuerpo), lo cual es antinatural»; «ten cuidado con… todos los bichos y enemigos en general»): ni un brazo, ni una pata, ni un ala, ni
    un arma; una prueba lo mide en cada gesto (`tests/unit/foe-selfhit.test.ts`).
  - **Ni se te mete en la cara**: ninguna boca, mano ni arma pasa por dentro de tu cabeza al golpear; se quedan delante de los ojos (los
    más grandes, un palmo y medio), y los voladores muerden ahí mismo y se apartan volando.
  - **Los voladores llevan el cuerpo como al volar**: se tumban al avanzar, levantan el morro al subir y al frenar, se encabritan al coger impulso
    y se tiran de cabeza al picar; cada aletazo los sube un poco; un disparo los descompone y dan tumbos hasta que se recuperan.
  - **Caen de verdad**: con peso, golpe, un giro y un rebote corto, y polvo; los voladores, dando una voltereta y estrellándose contra el suelo; los robots, a
    chispazos y echando humo negro. Lo que muere se queda tendido en el suelo y se deshace.
  - Igual en todos los modos: Combate, las trampillas, la Travesía a pie y volando, el río, la cuerda, el parapente y las abejas de
    Barras (que te miran, vienen de donde miras colgado y pican delante de los ojos).
- **Lo que lanzan los enemigos y sus ondas, realistas** (pedido del usuario: primero «muy básico», luego «tosco: mucho más
  realista»): partículas con textura de humo que giran, crecen y cambian de color con la edad (el fuego, de blanco a
  amarillo, naranja y rojo; el humo, de oscuro a gris claro), no puntos de luz. Las piedras del lanzador (Combate), meteoros
  en llamas con humo; el escupitajo del cangrejo, una bola de baba brillante que gotea y salpica; el demonio, una bola de
  fuego que estalla (llamas, humo y pavesas); cada jefe, lo suyo (el Yeti, una bola de nieve que se deshace en polvo y
  copos; el Demonio verde, fuego verde; el Alien alto, plasma violeta). La onda del cíclope es polvo de verdad: su puñetazo
  levanta un anillo de polvo y piedras, y la onda corre por la pasarela como un muro bajo de polvo que salta del suelo; el
  jefe, al caer tras cada salto, también. Lo que estalla al darte, a más de un metro (pegado, llenaba la vista).
  **Las bolas, con relieve, claroscuro y movimiento de verdad** (pedido del usuario: «una bola sin relieve»): la de fuego,
  roca fundida (costra oscura y rugosa iluminada de un lado, con grietas al rojo que fluyen y laten); la piedra del
  lanzador, roca con aristas y grietas encendidas; el plasma, un orbe con remolinos, núcleo blanco y dos anillos que giran;
  la nieve, una bola con grumos, sombras azuladas en los huecos y escarcha que destella; la baba, una gota que tiembla, se
  estira al volar y brilla húmeda. La roca, la nieve y el fuego van dando vueltas sobre sí mismos en el aire.
- **Alas al planear** (pedido del usuario): planeando con los brazos en cruz, un abanico de plumas de luz sale de cada
  hombro, sigue el brazo hasta pasada la mano y se tiende hacia atrás, **casi paralelo al suelo** como un ave que planea
  (colgando en vertical parecía que frenaban), ondeando; aparece y se apaga suave.
- Los voladores baten las alas siempre rápido, a su ritmo, sin depender de lo deprisa que avancen.
- **Los voladores no se esconden tras el marcador** (pedido del usuario: «a veces vuelan detrás del panel izquierdo y se
  pierden de vista»): si su vuelo los llevaría detrás del marcador (visto desde ti), se quedan en su borde de dentro, a la
  misma distancia y altura; al lanzarse a morder, no.
- **El vuelo de los voladores, suave** (pedido del usuario: se paraban y, de golpe, hacían una diagonal rapidísima hacia un
  lado y se perdían de vista): se mueven siempre, en curvas amplias y continuas, sin parones ni bandazos; vistos desde tu
  cabeza nunca giran más de 40° por segundo mientras van a su aire (solo al lanzarse a morder, al huir y al recibir un
  golpe), y ya cerca se van poniendo delante de ti. Lo errático manda en lo lejos que se desvían y lo vivos que son. Su
  mordisco se sigue anunciando igual (se echan atrás y se lanzan). De cerca, ni el más errático se va a más de unos 37° a un
  lado (alguno llegaba a 49° y había que girar la cabeza para verlo), y los lentos nunca se quedan quietos: se mecen con su
  aleteo.
- Cada enemigo tiene resistencia, fuerza y dureza en la tabla del desarrollador; los nuevos entran solos en ella.
- En el menú, cada enemigo es una ficha con su retrato (de su modelo), su nombre, su resistencia y su fuerza. Un enemigo
  nuevo: añádelo a `FOE_PIC` (`src/core/catalog.ts`) y hazle el suyo con `node tests/retratos-xr.mjs nombre`. **Solo los que salen
  de verdad** (encargo del usuario del 23/12/2026): los drones, los avispones y las arañas no salían nunca; quien los tuviera
  marcados tiene la abeja, el murciélago, el cangrejo y la seta.

**Paneles y avisos en las gafas**
- Ningún panel puede tapar lo que viene hacia el jugador. Los avisos tampoco tapan el marcador ni los menús (pedido del
  usuario): se apartan de ellos como de lo que llega.
- **Los avisos nunca se solapan** (pedido del usuario: el cofre, las metas del día y el resumen del final se pisaban): los
  logros dorados salen de uno en uno, arriba, y el panel entre oleadas (o tramos), justo debajo sin tocarse; con un menú
  abierto (el resumen, la pausa…), el logro sale encima del menú, de cara como él. El del centro y el breve se apartan de los
  logros, del panel entre oleadas, del menú y del marcador, y el breve, también del del centro.
- **Cortinillas** (elegidas por el usuario: «Modelo 2», estilo HUD holográfico, una por modo y ejercicio): son la pantalla
  grande de antes de cada ronda (en lugar de la ilustración de la carátula del duelo; también en la Travesía), quietas.
  Rehechas a petición suya («haz una auditoría de las cortinillas del juego y mejora su estética, la claridad de la información
  que presentan y las caricaturas que contienen»). Lo que no se pierde al tocarlas:
  - **La figura es siempre la misma persona**, bien proporcionada, con su ropa de deporte, y hace **el ejercicio de verdad**, con
    su aparato (la kettlebell, por el asa con las dos manos): se ven **los dos o tres momentos** que lo componen, con los
    músculos que trabajan encendidos y los enemigos del juego. Ningún ejercicio enseña la cortinilla de otro.
  - **De arriba abajo**: el modo (en su color), el ejercicio en grande y la dificultad; en cada viñeta, **qué hago** y **qué
    consigo**; después, cómo se carga ×2, ×3 y ×4, lo que conviene saber y **el aparato que necesitas**; y, abajo, los números de
    la ronda y cómo saltársela.
  - **Dice lo que hoy es verdad**: todos los textos los escribe el juego con lo que tienes puesto (cómo sale el rayo, los segundos,
    la cuerda o el parapente, el vuelo, los movimientos de Toques que has elegido), y cuenta cada cosa como el marcador (los tramos
    de la Travesía y la cuerda, en metros; colgado, en segundos; el parapente, en remos). El dibujo no lleva letras.
  - **Pasos seguidos y lo que puede venir no se confunden**: los pasos llevan número y flecha; lo que puede venir (Arcos, Toques,
    el vuelo), una «o»; lo que se hace además, un «+».
  - **Se lee en las gafas**: las letras del juego, derechas, y ninguna por debajo de 30 px (algo más de 1°).
  **La caricatura animada se queda** junto al menú principal, antes de calibrar y en la página (corregido por el usuario:
  las cortinillas no la sustituyen). **Volando, la chuleta** (pedido del usuario: «antes de empezar cada partida, una pantalla
  resumen de los movimientos, o en la caricatura, que ahora es demasiado genérica»): en la Travesía volando (sobre el
  recorrido o sobre el mapa) y en el parapente (sobre el mapa o el combate en el cielo), en el sitio de la caricatura (junto
  al menú principal y mientras te preparas) sale una tarjeta con cada gesto y lo que hace («Escórate a un lado → vas a ese
  lado», «Remo explosivo → subida brusca»…), con los de esa forma de jugar. **Hasta que pulses «Aceptar»** (pedido del
  usuario: «no da tiempo a leerlo»): antes de la primera oleada, la chuleta sale además en un panel a mano con su botón
  «Aceptar» (en plancha, en el suelo delante de las manos; de pie, delante del pecho; en el parapente, antes de colgarte), y
  la cuenta atrás (o colgarte, en el parapente) espera a que la aceptes.
  **Lo que entiende el mando, en el suelo** (pedido del usuario: «que en el suelo aparezca el resultado de cada movimiento:
  giro a la izquierda, acelerón 1, acelerón 2, frenada 1…, para entender qué movimientos de su cuerpo se traducen en mando y
  están bien hechos»): en los vuelos con asistente (de pie, en plancha y en el parapente), un letrero tenue dice cada cambio
  del mando («◄ Giro a la izquierda», «▲ Subes», «Recto», «Acelerón · marcha 2», «Frenada», «¡Subida brusca!», «▼▼ Picado»…)
  y se apaga a los 2,5 s: de pie, en el suelo por delante de los pies; en plancha, por delante de las manos; colgado, entre
  las manos. **La calibración se queda** (pedido del usuario): hecha una vez, el asistente no vuelve a salir solo y el vuelo
  usa siempre lo último que calibraste, hasta que lo abras tú desde la pausa («Calibrar los mandos») o con «Vuelo: asistente
  en la próxima partida».
- Cuentas de vida (opción A elegida; `LIFE`, `src/70_game.js`): encima de cada enemigo, desde que sale, una fila de bolitas
  doradas de cara al jugador, una por disparo normal; las que pierde **desaparecen** (no se quedan huecas) y las demás se
  juntan; los que aguantan más de 8, bolitas grandes de 5. Sustituyen a la barra de vida. Un solo dibujo (puntos).
- La diana (la única, líneas de enfoque): rayas que se mueven (giran, corren hacia fuera y ondulan), gruesas y con el centro
  claro, en un marco de al menos 32 cm (en los voladores pequeños apenas se veían). Las demás se quitaron.
- Cada ajuste con explicación lleva una tecla «?» que enseña su explicación al lado del menú.
- El marcador se ve siempre, también al mirarlo de frente, y sin texto de más.
  - Por defecto (VR), a un lado (izquierda o derecha, configurable), grande y siempre a la vista, por fuera de las
    compuertas. **3,2 m de ancho a 5 m, a unos 48° del frente** (ergonomía, aplicada por el usuario: con 4,2 m quedaba a
    53-69° y había que girar mucho la cabeza; antes, «el doble de grande»).
  - Siempre, bajo los puntos, lo que llevas entrenando (la ronda; en una sesión, la sesión entera) y, discreta, la hora.
  - Diseño elegido (C): rosco doble (fuera, la oleada con la muesca del récord; dentro, la racha en 10 tramos), oleadas en
    puntos, un solo hueco para mensajes a 48 px o más. En el relámpago, el borde es una mecha. Nada de cargas ni escudo en
    el marcador: se ven en el juego (bola en la mano, celdas del bláster, brazalete del escudo en el antebrazo).
- Las celebraciones (`cheer`) van solo al marcador; delante de la cara, solo lo que pide hacer algo ya o colocarse. Los
  logros importantes (meta del día, lo que sale de su cofre, nivel, récord al fallo y cada
  récord de la ronda: repeticiones, tiempo, puntos, combo, perfectas, metros, en cuanto se baten) salen además en grande, en
  su propio aviso dorado (`trophy`, `src/60_ui.js`), sin tapar lo que llega. **Los récords que caen a la vez, en un solo aviso, y a
  partir de algo que celebrar** (encargo del usuario del 23/12/2026: con «2 repeticiones» de marca salían cuatro
  carteles seguidos): diez repeticiones, segundos colgado, perfectas o de combo, un minuto, mil puntos o cien metros.
- Los avisos de la vista (los del centro, PERFECTA, las indicaciones para colocarse, la caricatura) **nunca se ladean
  con la cabeza**: siempre derechos de pie y colgado.
  - Tumbado y en plancha: en el suelo bajo la cara o en el techo, de cara a los ojos, con lo de arriba del texto hacia la
    cabeza y fijos (ladearla no los gira). Igual para todos los avisos de la vista.
  - **Salvo en la plancha lateral** (ergonomía, aplicada por el usuario): de lado, con la cabeza tumbada y la vista al frente,
    se ladean con la cabeza (derechos en el mundo se leían girados 60-90°); y el mundo y la bola se orientan solo con la
    mirada (la coronilla apunta a lo largo del cuerpo).
- Los avisos de lo que se hace mal salen impresos en el suelo, durante unos 4 s, **de tamaño medio** (corregido por el usuario:
  en plancha llenaban la vista y tapaban el menú, los enemigos y el marcador). **Tumbado o en plancha no salen en el suelo**
  (está a un palmo de la cara): basta el aviso breve de la vista.
- **Los avisos, cortos y de tamaño medio** (pedido del usuario): lo que pide hacer algo ya, en dos a cuatro palabras
  («¡Barranco! Brazos en cruz», «Apoya la otra mano»), con el aviso breve de la vista algo más grande que antes (los de la
  Travesía se leían mal). Los detectores dicen lo mismo que RepArena; se acortan al enseñarlos (`src/ui/short-msg.ts`).
- **No se avisa de lo que viene** (decidido por el usuario: se entrenan los reflejos, como en Arcos): ni en la Travesía (el
  hueco, la seta, el cañonazo, el túnel…) ni la ráfaga de vallas de Arcos; lo que viene se entiende por su forma, su gesto y
  su sonido. Sí se dice **cómo hacer bien el ejercicio** (bajar más, estirar los brazos…), **lo que hiciste mal ante un reto**
  («¡Te ha mordido! Písala»: sin avisos previos, es como se aprende) y las órdenes de **la pelea con el jefe**. Tampoco el
  aviso grande del arco de plancha, del burpee y del semipuente de Arcos (queda su bocina y la huella de la mano) ni el del
  lanzador de Combate (avisa con su gesto y su voz); lo que hay dentro de los cofres, en el marcador. **Excepción, los
  abdominales del río** (pedido del usuario): el panel de la izquierda dice lo que llega y qué hacer (ver Arcos con
  abdominales).
- **El panel de indicaciones** (pedido del usuario: los avisos de lo que hay que hacer salían y se iban sin dar tiempo a
  leerlos): de pie, lo que pide hacer algo ya sale en un panel grande y fijo, al menos 4 s: con compuertas, encima de la del
  centro (con el marcador en «Compuertas», en su hueco de mensajes); en la Travesía, un letrero sobre el sendero, alto y lejos (**siempre por delante del muro de nubes de un portal**: pedido del usuario, al llegar al cofre quedaba detrás de las nubes y no se leía; con el muro cerca, el letrero se acerca, más bajo y más pequeño, y se ve igual de grande).
  Arriba, tenue, lo que hay que hacer en ese ejercicio; abajo, grande, la corrección o la orden. Tumbado y en plancha, en el
  aviso breve de la vista (en el suelo bajo la cara). En plancha y en zancada, los textos dicen lo de esa forma (nada de
  sentadillas ni brazos en cruz en plancha). Según la postura (ergonomía, aplicada por el usuario; `docs/ERGONOMIA.md`):
  **sentado** (los fondos), el panel más bajo, a unos 14° sobre los ojos; con **la vista en la pesa o en el suelo** (los dos
  curls, la elevación frontal, los antebrazos, el swing y el peso muerto), sin panel: en el aviso breve, justo bajo la
  mirada; y **colgado** en Barras, sin aviso en el suelo (no se ve), solo el breve.
- **Antes de empezar**, la colocación y la caricatura van juntas y centradas delante de ti, y vienen a tu mirada enseguida
  (antes quedaban a un lado, hacia donde estaba el menú). **Nunca bajo el suelo** (pedido del usuario: preparándose en
  plancha o tumbado, «se entierran en el suelo y desaparecen»): mirando al suelo, los avisos de la vista (la colocación, la
  caricatura, el breve, el logro, el panel de la oleada y la carátula) se acercan hasta él por tu mirada,
  encogiéndose en proporción (se ven igual de grandes) y de cara a tus ojos; si así quedarían a menos de 60 cm, se adelantan
  por el suelo hacia lo alto de tu cabeza.
- **Con un menú abierto, nada lo tapa**: ni los avisos del suelo ni el breve ni la carga del suelo (pedido del usuario), ni el rojo
  de un golpe.
- **Cada aviso, entero desde su postura** (encargo del usuario del 23/12/2026; cada ejercicio, repasado en la suya): **de pie y
  sentado**, delante (en los fondos en silla, el panel pasa por delante del dintel de la compuerta, que lo cortaba); **boca abajo**,
  en el suelo por delante de la cara, por debajo del atril; **boca arriba**, hacia los pies, que encima de la cara está el marcador (o
  el camino de los voladores); y **de lado**, por encima del atril, con la colocación y la caricatura una sobre otra. Al echarte, el
  aviso que ya estaba a la vista se endereza contigo (al calibrar los abdominales se quedaba doblado). Ninguno tapa la bola, el
  marcador ni lo que llega. Los textos de la caricatura caben siempre (se cortaban en 14 ejercicios).
- **El aro de tu sitio, pintado en el suelo** (encargo del usuario del 23/12/2026: era una banda turquesa lisa, flotando): una marca
  gastada, con sus rayas y su flecha hacia delante.
- Al empezar cada ronda, la **cortinilla del ejercicio** (antes, la carátula del duelo, `src/64_intro.js`: tú, con tu rango y tu récord,
  contra el jefe de la ronda; hoy, solo si el dibujo no llega): 7 s, grande, a 2,5 m, con todo lo demás en negro y sin la caricatura (sale
  después, hasta calibrar). Se salta con cualquier botón del mando o con el pulgar arriba. Si el dibujo aún está llegando, se le espera en
  negro un segundo y medio como mucho.
- Al perder todas las vidas: fundido en negro, aviso claro de derrota y resumen automático con «Otra ronda» y «Menú
  principal».
- **El negro del final, negro del todo** (pedido del usuario: al agacharse se veía el suelo y el aro turquesa y, al apartarse,
  el resumen desaparecía): en negro solo se ven el resumen, tus manos y los avisos, se mueva uno como se mueva.

**Menús**
- **El menú grande y la tira de la muñeca** (elegido por el usuario de los modelos visuales: «A + 3»; sustituye al menú de
  muñeca de antes y al atril):
  - **El menú grande** (modelo A, «la pantalla»): lo que se elige antes de jugar (el principal, Opciones, Sesiones, la pausa
    y el resumen) sale en una pantalla grande **fija en la habitación**, delante, a la altura de los ojos de pie y a
    «Distancia del menú grande» (2,5 m de serie; del mismo tamaño a la vista que el de antes al alcance de la mano). No sigue
    la cabeza. Se pulsa **con el rayo** de la mano (pellizcando) o del mando (gatillo); si te acercas, también con el dedo.
    El rayo tiene **imán** (la tecla iluminada no se suelta hasta que el punto sale de ella más de 3 cm) y, al pellizcar,
    cuenta la tecla de un momento antes (al juntar los dedos el rayo se desvía). Se cierra con «✕ Cerrar» (la palma hacia
    abajo no lo cierra: está lejos).
  - El principal: arriba, las pestañas (Jugar, Rivales y armas, Progreso, Sonido, Entorno y Ajustes); a
    la izquierda, el modo y **los ejercicios en fichas con sus dos momentos** (la figura de su cortinilla, en grande y sin fondo); a la
    derecha, **EMPEZAR**, siempre a la vista,
    con cómo será la ronda y la dificultad; abajo, Spotify; y, a la izquierda del menú, la columna HOY (la meta, el cofre —una tecla—, la racha y el nivel).
  - **La tira de la muñeca** (modelo 3): en plena ronda, el botón MENÚ de la muñeca izquierda (o X/Y del mando) abre una tira
    pequeña, quieta delante del pecho, **y la partida se para** (pedido del usuario: «debería parar para que el usuario pueda
    reajustar los parámetros»; antes seguía): la música y «Esta partida» (lo que se puede cambiar sobre la
    marcha en lo que juegas: la nitidez del mapa, ladearse al virar, los instrumentos, el sendero con curvas, el ambiente…),
    Recalibrar y **PAUSA** (que abre el menú grande). Otra vez MENÚ, la palma hacia abajo o el puño la recogen. **Al seguir**
    (desde la tira o con «Continuar» de la pausa), **una cuenta atrás de 3** («SEGUIMOS · 3, 2, 1» delante) con la ronda
    todavía parada, para volver a la postura. **En
    plancha**, sale con la palma izquierda hacia la cara medio segundo, en el suelo delante de las manos, y se pulsa con una
    mano (se va sola a los 12 s sin tocarla o al ponerte de pie). **En Barras no** (con el vídeo del usuario: colgado de las
    paralelas, la mano que agarra la barra mira hacia la cara y la tira salía una y otra vez): allí, solo con el botón MENÚ. La «Nitidez en las gafas» nunca va aquí (se elige al entrar).
  - **El botón de opciones (≡) del mando izquierdo abre el menú** (pedido del usuario: «la función que tiene en prácticamente
    todos los juegos»): en la ronda, la pausa (el menú grande); otra vez, sigue la ronda; fuera, el menú delante de ti.
  - Fuera de la ronda (o en la pausa), el botón MENÚ trae el menú grande delante de ti. Las cartas de mejora siguen saliendo
    de la muñeca y quedándose quietas delante; el asistente del vuelo, en el suelo delante de las manos.
- **Cada menú sale donde estaba el anterior**: el menú grande, siempre en su sitio de la habitación (si ya no te queda
  delante —más de 70° a un lado—, sale delante de ti); «Volver», «Menú principal» y el resumen no se mueven.
- **Lo de cada ejercicio, como la última vez** (pedido del usuario: «que la app recuerde las opciones elegidas para cada
  ejercicio y las mantenga, y que al elegir el ejercicio siempre aparezca la tecla EMPEZAR»): cada modo con cada ejercicio
  guarda todo lo de su partida (el rango, las oleadas o tramos, las vidas, los enemigos, las armas, los ajustes del modo y
  del ejercicio y, en la Travesía, el vuelo, el mapa, las cuestas, el avance solo…): al elegirlo vuelve como lo dejaste y
  EMPEZAR juega con eso. Lo común no cambia con el ejercicio (el entorno, el sonido, el menú, tu perfil, la nitidez del mapa y
  el sitio de las barras).
- **[PR 31: la pulsación de RepArena entera (opción B del usuario), con el dedo de cualquier mano y con el rayo de IWSDK y la pinza (`src/ui/ra/poke.ts`)]** Los botones de los menús se pulsan con **las dos manos** (el botón MENÚ de la muñeca izquierda, con la derecha). Las
  teclas son **sólidas**: al llegar al fondo, la mano que se ve se queda apoyada en ella y no la atraviesa; el panel
  también (el fondo y los huecos entre teclas). Y tienen **imán** (opción B elegida): la iluminada sigue iluminada hasta que
  el dedo sale de ella más de 1 cm, la mano que se ve se acerca a ella y, al tocarla, se queda clavada donde tocó; decide la
  punta suavizada (la que se ve) y el barrido de lado se juzga por el movimiento de ~0,1 s, no por un fotograma.
- **[PR 36: modelo A elegido por el usuario: sin relieve de ningún tipo —color liso, sin luz ni sombra ni borde de tinta, sin sombra en la bandeja— y la bandeja, de color liso sin trama; los textos y las teclas, dibujos guardados que no se repintan al pulsar]** **[PR 31: las teclas planas de RepArena enteras, con su caché (opción B del usuario; `src/ui/ra/btn.ts`)]** Las teclas son **planas** (opción B del usuario; `flatKeys`, `src/60_ui.js`): cada una, un solo panel con su cara de
  color, su borde y su texto, que flota un poco sobre la bandeja con su sombra. **No se hunden** (pedido del usuario: al
  pulsar, el menú se rehace y la tecla nueva salía sin hundir, con el dedo dentro): con el dedo delante se aclara, tocada
  brilla y, al pulsar, destella con un fogonazo de luz donde está el dedo; nada de eso repinta el panel (solo su color).
  Las de relieve (una malla con laterales y contorno de tinta, y la etiqueta encima) pesaban demasiado.
- **[PR 31: como en RepArena (opción B)]** **Pegadas** (pedido del usuario): la tecla pulsada retiene el dedo que se ve hasta que lo apartas por delante; aunque la
  mano de verdad resbale de lado (hasta `POKE_KEEP`, 7 cm), la punta sigue sobre ella y no se desliza por el panel ni
  ilumina las vecinas. En las planas, la punta se queda en el punto exacto que tocó (`pinW`, en el candado `POKE.lock`),
  también cuando la pulsación rehace el menú con teclas nuevas en el mismo sitio.
- **[PR 31: puesto, con los menús de RepArena enteros (opción B del usuario; `menuOccluder`, `src/ui/ra/menu-core.ts`)]** Detrás del fondo de cada menú (y de la columna HOY), una pantalla invisible que solo escribe profundidad y se pinta la
  primera (`menuOccluder`, `src/60_ui.js`): así no se pinta el paisaje tapado por el menú. Sin ella, el menú principal, que
  cubre casi toda la vista, iba a saltos al mover la cabeza (el resumen, pequeño, no). Un panel de menú nuevo, con la suya.
- **[PR 31: como en RepArena (opción B)]** Tras pulsar un botón, hay que **retirar el dedo** antes de que cuente otra pulsación, para que no se toquen dos
  opciones ni el menú siguiente.
- Menús compactos (el grande, a distancia: «El menú grande y la tira de la muñeca», arriba):
  - lo poco usado va en submenús (Sonido, Entorno, Ajustes…);
  - el menú principal, simple (el usuario lo complica si quiere, en Opciones; modelo A del usuario): arriba, las pestañas
    (**Jugar** y las de Opciones: Rivales y armas, Progreso, Sonido, Entorno y Ajustes); a la izquierda del menú, la columna «HOY»: el anillo de la
    meta, el cofre, la racha y el nivel (ver «Para animar a volver»). Luego, en dos cajas: a la izquierda, el **modo** (Combate,
    Arcos, Barras, Toques, Travesía, con su color, y **Sesiones**) y sus ejercicios **en fichas con sus dos momentos**; a la
    derecha, **EMPEZAR** (con Sesiones, EMPEZAR SESIÓN), «Como la última vez» (cómo será la ronda: el rango, las oleadas o
    tramos, las vidas y lo que cambia la forma de jugar, como volar sobre un mapa), la dificultad (galones, «Al fallo» y lo
    del ojo) y Salir; abajo, Spotify. En Ajustes, las pestañas de los modos se llaman «Modo Arcos», «Modo Barras» y «Modo
    Toques»;
  - el jugador solo ve lo que el desarrollador marca con el ojo en su tabla de dificultad (`src/67_dev.js`); el menú
    completo y la tabla son del modo desarrollador, que está escondido; ya no hay estrellas de favoritos;
  - las canciones de cada ejercicio son del jugador (también se ponen de serie desde la tabla); las elegidas, las de cada
    ejercicio y las de cada bloque suenan en un orden al azar distinto cada vez;
  - cada parte tiene su color.
- Solo se ofrecen los ejercicios que valen para el modo elegido.
- **Los menús y la página no ofrecen lo que todavía no hace nada** (encargo del usuario del 23/12/2026; `SOON`, `src/core/rules.ts`): las
  pistolas, la defensa con gestos, los cortes de Toques y la habitación escaneada, aplazados, no salen hasta que se hagan, y lo
  que alguien tuviera puesto no cuenta (se conserva). En la Travesía, solo los tres ejercicios que se juegan.

**Sonido**
- **Los sonidos de serie, de estudio** (encargo del usuario del 25/12/2026: «a veces son horrorosos, siempre que no sean los MP3 subidos por
  mí, porque esos están bien; crea sonidos más profesionales y adecuados para cada caso»). **Los MP3 del usuario (`sounds/*.mp3`) no se
  tocan**: ni se cambian ni se recortan, y mandan sobre los de serie. Los de serie se rehicieron con grabaciones y síntesis:
  - **cada cosa suena a lo que es**: el metal a metal, la piedra a piedra, un puñetazo a puñetazo, la compuerta de madera a madera y la de
    hierro a hierro; cada monstruo, con su voz; cada volador, con sus alas o su zumbido. Un mismo sonido no vale para cosas distintas (antes, un
    golpe de chapa servía para el cristal, la roca, el barril y el escudo, y la bocina de la oleada, para cambiar de brazo);
  - **lo que se repite mucho, con dos o tres versiones** que se turnan;
  - **los avisos y las notas, siempre a su tono** y en la misma escala (Re mayor); los golpes, las voces y los pasos, un poco distintos cada vez;
  - **nada chasquea ni llega tarde**: los continuos entran y salen poco a poco, y los del modo elegido se cargan por adelantado;
  - los continuos dicen algo: el láser de Arcos se oye por dónde va, el remolino de Barras ruge más cuanto más se abre y la espada
    láser zumba más cuanto más deprisa se mueve.
- **Pasar bien un obstáculo de Arcos suena a una copa de cristal que se toca con suavidad** (pedido del usuario: el de antes era «como
  el sonido de una moto que pasa rápido, y es horroroso»; «algo más breve y sutil»): medio segundo, flojo, con tres notas de la misma
  escala que se turnan. Y lo que te pasa rozando (las cuchillas, la maza, una piedra), solo el aire que aparta: corto y sin zumbido de
  motor.
- Mientras suena Spotify, el sonido ambiente se pone a 0 %, **menos la lluvia** (elegido por el usuario: «Oír la lluvia»), que se queda
  bajita: por debajo de la canción, algo más fuerte en una tormenta. Va también con «Sonido ambiente»: a 0 %, no se oye. (El trueno de un
  rayo que se ve caer sí se oye: es un efecto.)
- **«La música manda»** (encargo del usuario del 23/12/2026; no hacía nada), con ritmo marcado o de Spotify: el relámpago
  (×2) empieza con una frase de la canción, con su «3, 2, 1» al compás; cada canción nueva trae uno (nunca con el jefe); y las
  luces de las compuertas laten en cada pulso.
- **El ritmo se puede marcar también desde Arcos**, en Sonido (solo se podía desde los demás modos).
- En las sesiones, entre bloques sigue la canción del bloque que acaba (sin ambiente) y se funde con la del siguiente.

**Realidad mixta**
- Puede usar la habitación escaneada o colocarse a mano. Lo colocado (y las barras y paralelas) se recuerda entre
  sesiones: **en el mismo sitio de la habitación** (pedido del usuario: tenía que recolocarlas en cada partida), aunque las
  gafas pongan su origen en otro sitio al entrar. **De serie, respecto al suelo del guardián** (insistido por el usuario:
  «tengo que recolocarlas cada vez que entro a RepArena, como si nunca recordara las coordenadas respecto al room scale. Eso
  no debería pasar»): el límite de la habitación que dibujan las gafas es el mismo en todas las sesiones, y cada aparato se
  guarda respecto a él, sin anclas; lo ya colocado de antes se recoloca **una vez** y desde entonces vuelve solo. Si se
  vuelve a dibujar el límite (o es el fijo, sin habitación), hay que recolocar. Además, *en pruebas*, el ancla persistente de
  IWSDK: «Barras: recordar el sitio en la habitación» (apagado de serie: al estrenarlo, la sesión de VR se cerraba sola al
  entrar); el ancla solo se crea jugando a Barras y, si la sesión se cerrara otra vez por ella, el ajuste se apaga solo.
- **Las barras y las paralelas, al colgarte, cada vez** (pedido del usuario: «sigo teniendo problemas para colocar la barra,
  porque se desplaza entre una sesión y otra… que el usuario, al colgarse de ella al comienzo del ejercicio, durante la
  calibración, fuera el que determinara dónde va»; elegido «al colgarte, cada vez»): no hay que colocarlas antes de jugar.
  Cada vez que te cuelgas (al empezar, entre oleadas y tras soltarte), **con las dos manos agarradas y a la vista y quieto un
  segundo**, el aparato virtual se pone donde están tus manos (su sitio, su giro y su altura; con dos paralelas, lo que las
  separa) y sigue la cuenta de colgarse. Hay que **mirarse las manos** al agarrarse. **Espera a tus manos** (el usuario:
  «no se colocan solas al agarrarme»; acercándote con las manos abajo, el juego tomaba enseguida el sitio de la última vez):
  solo si las gafas no ven tus manos en 4 s y ya estás bajo el aparato de la última vez, vale ese sitio; el diagnóstico apunta,
  cada pocos segundos, si ve tus manos y si las ve agarradas. «Colocar a mano» sigue en el menú de Barras para quien quiera.

**Página web**
- En el ordenador y en el navegador de las gafas, lo primero que se ve son los botones de entrar (realidad mixta, VR,
  ordenador); luego el modo y el ejercicio en fichas compactas, y después las opciones.
- El panel de la izquierda es un índice: cada apartado (`<section>` de `.main` con `id` y `data-toc`) y, debajo del que se
  ve, sus subapartados (los `h3` a la vista); a la derecha, solo ese apartado (`pageNav`, `src/68_prefs.js`). Un apartado
  nuevo: con su `id` y su `data-toc` (y su fila en `APP_SECS`, `src/63_app.js`; si no, sale en «Más»).
- **En el móvil no se juega** (el juego es solo en las Quest 3): la página es un panel de control con forma de app
  (`src/63_app.js`, `html.app` = estrecho y fuera de las gafas), modelo C elegido por el usuario, como los Ajustes del
  teléfono: inicio con el logotipo, lo de hoy y listas agrupadas (Entrenar, Ajustes, Tú, Ayuda) con icono de color, valor y
  flecha; cada apartado, una pantalla con «‹ RepArena» (y la vuelta atrás del teléfono); cada ajuste, una fila (Sí/No con
  interruptor; los demás, su valor y una pantalla con las opciones o el número, y la explicación debajo). Sin botones de
  entrar ni índice. Los iconos, dibujos de línea del mismo estilo (`APP_I`), nada de emojis.
- Se instala como app con su logotipo (la R rosa de la letra del juego con un rayo turquesa, elegido por el usuario):
  `icons/logo.svg` es el original y los PNG se rehacen con `node tests/iconos.js`; `manifest.webmanifest`, a pantalla
  completa.
- **Sonidos: escuchar y cambiar** (pedido del usuario: «en algún momento existió una sección para la escucha y selección de sonido, y
  debería incluirse en esta versión también»; vista en el juego antiguo solo para esto, con su permiso): la página tiene la lista de
  todos los sonidos con lo que es cada uno, ▶ para oírlo, «Cambiar» para elegir cuál suena (el tuyo, el de serie, una sola de sus
  versiones u otro del juego, escuchándolos antes) y un interruptor para apagarlo. Lo elegido viaja con la sincronización.
- Las estadísticas del día, con color, animación y la racha, son un incentivo para volver.
- **La página dice lo que hay hoy** (encargo del usuario del 23/12/2026): cada ejercicio que se puede jugar tiene su
  ficha (faltaban la zancada lateral, el patinador y el press de pecho), con lo que necesitas en una etiqueta; el resumen de cómo
  será la ronda acierta en los seis modos; y la ayuda explica el juego modo por modo.

Cuando una petición sea ambigua o haya varias formas razonables de hacerla, **dale al usuario propuestas** (o modelos
visuales) y deja que elija. Cuando el usuario pregunte «¿entiendes lo que te digo?», resúmele lo que has entendido.
