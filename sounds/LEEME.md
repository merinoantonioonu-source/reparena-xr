# Sonidos propios

Pon aquí archivos de audio con estos nombres y el juego los usará en lugar de los de serie. Vale `.mp3`, `.ogg` o
`.wav` (por ejemplo `rayo.mp3`; con dos del mismo nombre, vale el `.mp3`). Si un archivo no está, suena el de serie
(carpeta `de-serie/`): si quitas el tuyo, vuelve a sonar ese.

Los que se repiten mucho tienen varias versiones que se turnan, para que no suene siempre el mismo golpe. Tú también puedes:
`rayo.mp3`, `rayo-2.mp3`, `rayo-3.mp3`… (con el tuyo puesto, solo suenan los tuyos).

## Disparos y golpes

| Archivo | Cuándo suena |
| --- | --- |
| `rayo` | Cada disparo (el rayo sale de la mano o la pistola). |
| `rayo-cargado` | Disparos cargados (×2, ×3, ×4). |
| `impacto` | Cuando el rayo alcanza al enemigo. |
| `chispazo` | Descarga eléctrica: segundo latigazo de un rayo fuerte, o te da un arco o una valla en Arcos. |
| `explosion` | Explota un robot o un dron. |
| `impacto-metal` | Le das a un robot sin derribarlo, o su chapa revienta. |
| `golpe-recibido` | Te golpean (lo oyes tú, sin posición). |
| `punetazo` | Un puñetazo que da (con los puños, o el golpe de un enemigo que te llega). |
| `golpe-aire` | El brazo de un enemigo que corta el aire al pegar. |
| `golpe-piedra` | Una piedra que te da, que paras o que se rompe (el lanzador, los derrumbes, el islote que se hunde). |
| `zumba` | Algo pasa muy cerca sin darte: una piedra, las cuchillas y la maza de Arcos, lo que esquivas en la Travesía. (Solo el aire que aparta, corto.) |
| `barril` | Rompes de un cabezazo el barril sorpresa (Travesía). |
| `cristal-roto` | Rompes un cristal en Flow. |
| `cristal-golpe` | Le das a un cristal de Flow y no se rompe, o se te pasa un aro en Toques. |
| `fuego` | Una llamarada: el dragón que escupe, la onda de fuego del jefe de los abdominales. |
| `escudo` | Un escudo de energía para un golpe (el tuyo o el del enemigo que lo lleva). |
| `escudo-roto` | El escudo del enemigo se rompe. |
| `tropiezo` | Chocas con algo del camino (Travesía, y las paredes y la maza de Arcos). |

## Enemigos

| Archivo | Cuándo suena |
| --- | --- |
| `rugido-robot` | Un robot ruge (al salir, al cargar o al prepararse para golpear). Solo los robots: cada monstruo tiene el suyo (abajo). |
| `paso-robot` | Cada paso de un robot. |
| `paso-pesado` | Cada pisada de un monstruo grande. |
| `cuerpo-cae` | Un enemigo derribado cae al suelo. |
| `chatarra` | Un robot derribado cae hecho chapas. |
| `tierra` | Un esqueleto sale de la tierra. |
| `servo` | Un robot levanta el brazo para golpear (avisa del golpe). |
| `compuerta` | Se abre una compuerta de acero (la fortaleza). |
| `compuerta-madera` | Se abre una compuerta de madera (el bosque, la aldea, la isla y las islas del cielo). |
| `compuerta-hierro` | Se abre una compuerta de hierro sobre piedra (el risco y el cementerio). |
| `reja` | Un bicho abre de un golpe la reja de su trampilla. |
| `siseo-arana` | Una araña sisea (al acercarse, al amenazar y al picarte). |
| `patas-arana` | Una araña corretea o salta. |
| `ataque-arana` | Una araña salta a por ti. |
| `aplastar` | Revientas una araña o un avispón (chapoteo viscoso). |
| `ataque-volador` | Un avispón se lanza a picarte (o, en Barras, una avispa o un dron). |
| `lobo-aullido` | Travesía: los lobos aparecen a lo lejos (aúlla el primero; se oye desde lejos). |
| `lobo-grunido` | Travesía: un lobo gruñe al acercarse (cada vez más a menudo y más fuerte). |
| `lobo-ataque` | Travesía: un lobo te alcanza y muerde (rugido y dentellada). |
| `bandido-lanza` | Travesía: un bandido lanza una piedra (su esfuerzo: «¡ja!»). |
| `bandido-dolor` | Travesía: le has esquivado una piedra a un bandido (un quejido: «¡uh!»). |
| `bandido-muere` | Travesía: un bandido cae derrotado (su lamento). |
| `lanzamiento` | El lanzador te tira una piedra. |
| `desenvainar` | El robot de Arcos se saca el arma de la espalda, justo antes de lanzarla. |
| `arco-pasa` | Has pasado bien un obstáculo de Arcos: el toque de una copa de cristal, breve y flojo. |
| `campana` | Le das a la campana del muelle, en Arcos de pie: cuanto más cargada (×2, ×3, ×4), más aguda. |
| `percu-bombo` | Flow con bastones, sin música: el bombo del compás (el primero y el tercer pulso). |
| `percu-caja` | Y la caja (el segundo y el cuarto). |
| `onda-expansiva` | En el inchworm, al acabar la vuelta: la onda que lanza a los bichos a su trampilla. (Un golpe grave, un soplido que barre el suelo y un retumbar.) |
| `siseo-avispa` | Un avispón carga antes de picar; en Barras, las avispas y la reina amenazan o te pican. |
| `ameba` | Revientas una ameba de agua (Toques). |
| `pompa` | Revientas una pompa (Barras). |
| `tentaculos` | Un tentáculo del charco se lanza hacia ti. |
| `caida-foso` | Caes al charco (se suma al chapoteo). |
| `chapoteo` | La zambullida al caer al charco. |
| `remolino-engulle` | El remolino te engulle (Barras). |
| `remolino-cierra` | El remolino se cierra al acabar el tiempo. |

### La voz de cada monstruo

Cada uno con su archivo (y sus versiones); si falta, suena el suyo de serie, no el de los robots. Los jefes, con la misma voz, más grave.

| Archivo | Quién |
| --- | --- |
| `rugido-diablillo` | El diablillo (Imp) y su jefe: al salir, al amenazar, al prepararse para golpear y al morir. |
| `rugido-puglin` | El Puglin, en los mismos momentos. |
| `rugido-zombi` | El zombi y su jefe (un gruñido grave). |
| `rugido-velociraptor` | El velociraptor y el jefe (el velociraptor enorme). |
| `rugido-zombi-verde` | El zombi verde y su jefe. |
| `rugido-zombi-gordo` | El zombi gordo y su jefe. |
| `voz-demonio` | El demonio (monstruito) y su jefe. |
| `voz-demonio-verde` | El demonio verde y su jefe. |
| `voz-ciclope` | El cíclope y su jefe. |
| `voz-yeti` | El yeti y su jefe. |
| `voz-calavera` | La calavera, andando o saliendo de las trampillas. |
| `voz-alien` | El alien y su jefe. |
| `voz-alien-alto` | El alien alto y su jefe. |
| `voz-cangrejo` | El cangrejo de las trampillas (al salir, al amenazar y al morderte). |
| `voz-seta` | La seta de las trampillas. |
| `voz-esqueleto` | El esqueleto pirata y su jefe. |
| `voz-capitan` | El capitán Barbarroja (y el capitán jefe). |
| `voz-tiburon` | Sharky, el tiburón, y su jefe. |
| `voz-tiburon-gris` | Mako, el tiburón gris, y su jefe. |
| `voz-abeja` | La abeja, al lanzarse a picarte. |
| `voz-murcielago` | El murciélago, al lanzarse a morderte. |
| `voz-cthulhu` | Cthulhu, al lanzarse a por ti. |
| `voz-dragon` | El dragón (jefe de los voladores), al lanzarse a por ti. |

Los que vuelan tienen además cada uno su vuelo (`vuelo-abeja`, `vuelo-murcielago`…, más abajo) y los tentáculos, `tentaculos`.

## Espadas

Para cada uno puedes poner además una versión `-laser` (por ejemplo `espada-golpe-laser.mp3`): suena con la
espada láser y la normal con la metálica. Si solo pones la normal, suena con las dos.

| Archivo | Cuándo suena |
| --- | --- |
| `espada-aire` | La hoja corta el aire en un tajo rápido. |
| `espada-choque` | La hoja rebota (sin carga, o choca con algo). |
| `espada-golpe` | Un tajo cargado le da a un robot. |
| `espada-bloqueo` | Paras un golpe con la espada. |
| `espada-corte` | Partes un bloque en Toques. |

## Lo que coges y cómo te mueves

| Archivo | Cuándo suena |
| --- | --- |
| `orbe` | Coges un orbe o tocas una diana en Arcos; cuentas una repetición en las paradas del mapa. |
| `moneda` | Coges un orbe dorado de una oleada, una perla (abdominales) o un premio que sale flotando. |
| `monedas` | Cae el enemigo dorado, coges la fruta dorada de la Travesía o rematas la oleada con el aro dorado (Toques) o la pompa dorada (Barras). |
| `gema` | Coges una gema. |
| `cofre` | Se abre un cofre (Combate, Travesía y la cuerda de Barras). |
| `fruta` | Coges una fruta. |
| `aro` | Cruzas un aro (Travesía, el mapa), un triángulo de Flow o entras en una térmica. |
| `vida` | Ganas una vida. |
| `portal` | Se abre el portal del viaje, o cruzas uno en la Travesía. |
| `impulso` | Un impulso: la zancada o la flexión que te empuja, el acelerón. |
| `rafaga` | Un golpe de viento, el picado, la frenada en vuelo. |
| `aleteo` | Aleteas (Travesía volando). |
| `despega` | Despegas del helipuerto, o el cohete (mapa de pie). |
| `salto` | Saltas un hueco o a una plataforma. |
| `supersalto` | El supersalto de la Travesía, o un robot que salta (Arcos). |
| `trampolin` | El trampolín. |
| `aterriza` | Caes de pie. |
| `tablas` | Los arcos se levantan de las tablas del camino (Arcos por el paisaje). |

## Avisos del juego (sin posición, suenan «en tu cabeza»)

Son los sonidos que te cuentan cómo va tu ejercicio y la partida, no los de los enemigos. Los avisos y las notas suenan siempre
a su tono; los de serie están todos en la misma escala (Re mayor), para que no choquen entre ellos.

| Archivo | Cuándo suena |
| --- | --- |
| `carga` | La bajada ya es suficiente: la repetición cuenta y el disparo queda cargado (en la sentadilla, al llegar abajo). También al recargar las pistolas y al colocar la barra. |
| `carga-nivel` | Aguantando en la postura, cada nivel de la carga: ×2, ×3, ×4 (el de serie, por las tres notas de un acorde). |
| `perfecta` | Repetición PERFECTA: completa y al ritmo pedido. |
| `a-medias` | Repetición a medias: no bajaste o no subiste lo suficiente («¡Baja más!» o similar); se corta el combo. |
| `fallo` | Un rayo apuntado no da a ningún enemigo, se te escapa una diana de Flow o una pompa de Barras. |
| `combo` | Cada 10 repeticiones seguidas sin fallar (×10, ×20…) y el racimo de pompas entero (Barras). |
| `pitido` | La cuenta atrás de segundos (volver de la pausa, aguantar, colocar el equipo, el «3, 2, 1» del relámpago con música) y el aviso de que llega una valla en Arcos; el de serie, una nota más aguda en cada paso. |
| `oleada` | Empieza una oleada. |
| `victoria` | Ganas la ronda o superas una oleada con descanso. |
| `derrota` | Pierdes la ronda (al quedarte sin vidas). |
| `clic` | Pulsas un botón de un menú. |
| `tic` | Mueves un deslizador o algo pequeño del menú; tocas una marca en la inchworm. |
| `menu-abre` | Sale un menú o una explicación. |
| `menu-cierra` | Se recoge un menú. |
| `logro` | Un logro: el trofeo dorado, un récord, un mundo nuevo, un jefe vencido. |
| `marca-delante` | Te pones por delante de tu mejor ronda (tu marca), después de ir por detrás. |
| `marca-cerca` | En la última oleada, tu marca ya está a tiro: «¡A 300 puntos de tu marca!». |
| `listo` | Listo: calibrado, un paso del asistente hecho, el depósito lleno, un buen aterrizaje. |
| `cambio` | «¡Cambia al brazo…!» (curl con una mancuerna). |
| `tope` | Has llegado arriba del todo (curl y elevación frontal). |
| `aviso` | Arcos: llega algo que pide colocarse ya (la plancha, el semipuente, la ráfaga de vallas). |
| `jefe` | Sale el jefe (abdominales). |
| `turbo` | Vas más deprisa: el turbo, la supervelocidad, el ritmo que sube y el relámpago de Combate. |
| `mejora` | Eliges una carta de mejora. |

## Ambiente

| Archivo | Cuándo suena |
| --- | --- |
| `trueno` | Los truenos: tras cada rayo, algo flojo y más o menos según lo cerca que caiga (las oleadas con tormenta de todos los sitios y la tormenta roja de la fiebre de Arcos); el que abre la fiebre, a toda fuerza. También con Spotify. |
| `metal-lejano` | Golpes metálicos lejanos: solo en la fortaleza, cada 5 a 13 segundos. |
| `buho` | Un búho, de noche y en vez de los pájaros, donde hay árboles: el bosque, la aldea, el risco, las islas del cielo, el cementerio, el río y el bosque de noche (colgado de la barra y en el taichí). |
| `gaviota` | Una gaviota que grita sobre el mar, de día (la isla pirata y la costa de la Travesía), cada pocos segundos y desde un sitio distinto. |
| `pajaro` | Un pájaro que canta, de día y si no llueve, en todos los sitios al aire libre menos la fortaleza y la isla, cada pocos segundos y desde un sitio distinto. |
| `crujido` | El cable de la cuerda (Barras) cuando se tensa. |

## Sonidos continuos (se repiten en bucle)

Que el final empalme con el principio sin corte. Pueden durar varios segundos.

| Archivo | Cuándo suena |
| --- | --- |
| `ambiente-arena` | Fondo de la fortaleza, y solo de ella. |
| `ambiente-bosque` | Los grillos y el viento de la noche: el cementerio y el bosque de noche (colgado de la barra y en el taichí), siempre; los demás sitios con árboles, cuando anochece. |
| `ambiente-isla` | Las olas que rompen y se retiran, y la brisa: la isla pirata y la costa de la Travesía. |
| `ambiente-naturaleza` | La brisa entre las hojas: el bosque, la aldea, el risco, las islas del cielo, la Travesía, el río, con un fondo realista y volando sobre el mapa. Más fuerte cuanto más viento hace. |
| `rio` | El agua que corre, en los rápidos del río (los abdominales de Arcos). |
| `lluvia` | La lluvia, en las oleadas en que llueve y en las de tormenta. También mientras suena Spotify, bajita. |
| `vuelo-abeja` | La abeja, mientras vuela. |
| `vuelo-murcielago` | Las alas del murciélago, a su ritmo. |
| `vuelo-cthulhu` | Las alas de Cthulhu. |
| `vuelo-dragon` | Las alas del dragón. |
| `zumbido-avispa` | El enjambre que cruza en la cuerda (Barras). |
| `espada-laser-zumbido` | Zumbido de la espada láser, mientras la llevas (sube de tono y volumen al moverla). |
| `espada-cargada` | Zumbido eléctrico con chisporroteo de la espada cargada, mientras lleva la carga (en bucle). |
| `remolino` | El remolino que chupa bajo tus pies (Barras): más fuerte y más grave cuanto más abierto. |
| `viento` | El viento en la cara volando en parapente (Barras, sobre el mapa): más fuerte cuanto más deprisa vas. |
| `arco-zumbido` | El láser vertical de Arcos: se oye por dónde va. |

Consejos: los efectos, cortos (menos de 2 s, salvo `caida-foso`, `victoria` y `derrota`), sin silencio al
principio y en mono. Cada vez que suena un golpe, una voz o un paso se varía un poco su tono, para que no se repita igual. Ajusta tú el
volumen del archivo: el juego lo pone tal cual (con su posición en el espacio, si la tiene).

Los fondos (los `ambiente-*` menos el de la fortaleza, `rio` y `lluvia`) y el pájaro, la gaviota y el búho, en cambio, los
iguala el juego para que todos se oigan parecido: da igual lo fuerte que estén grabados. Al cambiar de sitio o de hora, uno se
funde con el otro en un par de segundos; con Spotify, callan todos menos la lluvia, que se queda bajita.

El juego no les añade eco (RepArena se lo ponía): si lo quieres, que lo lleve el archivo (los de serie lo llevan
grabado). Y todos pasan por el compresor de la mezcla, como en RepArena: lo flojo se oye algo más fuerte y lo fuerte no
satura.

## Escucharlos, elegir cuál suena y apagarlos

En la página del juego, apartado «Sonidos: escuchar y cambiar». La lista de allí sale de las tablas de este archivo.

## Cómo subirlos desde el navegador

1. En GitHub, abre el repositorio `reparena-xr` y entra en la carpeta `sounds`.
2. Pulsa **Add file → Upload files** y arrastra los archivos (con los nombres de arriba).
3. Abajo, pulsa **Commit changes**. En unos minutos GitHub vuelve a construir la página con tus archivos y el juego los
   usa.

## Los de serie

En `sounds/de-serie/`. Los `.ogg` están hechos para este juego (grabaciones de licencia libre y síntesis, con las recetas de
`tools/sonidos/`) y puestos al volumen de tus MP3; los `.mp3` son los que RepArena fabricaba al vuelo, y casi todos están detrás de uno
tuyo. De dónde sale cada cosa y con qué licencia: `CREDITOS.md`.
