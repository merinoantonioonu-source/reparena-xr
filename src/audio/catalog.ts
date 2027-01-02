/**
 * Los sonidos del juego, por su nombre de archivo: los de RepArena (la lista, con cuándo suena cada uno, en
 * sounds/LEEME.md). Cada uno suena con tu archivo de sounds/ (<nombre>.mp3, .ogg o .wav) si lo has puesto y, si no, con
 * el de serie de sounds/de-serie/. Un sonido que se repite mucho tiene varias versiones (nombre, nombre-2, nombre-3…), que suenan por
 * turnos: así no se oye siempre el mismo golpe. Qué archivo es cada uno lo decide Vite al construir la página, leyendo las dos carpetas: basta con subir uno a sounds/.
 *
 * Sin IWSDK (se prueba en el ordenador): el catálogo de recursos (src/assets.ts) los registra para que los cargue IWSDK.
 */

/** Cómo suena desde un sitio: a toda fuerza hasta `ref` metros y, de ahí, cada vez más flojo (más deprisa cuanto más
 * `roll`). `loop`: se repite en bucle; `amb`: es del ambiente (va con el volumen del sonido ambiente);
 * `cue`: es un aviso o una nota, que suena siempre a su tono (los demás, cada vez a uno un poco distinto). */
export interface SoundSpec {
  ref: number;
  roll: number;
  loop?: boolean;
  amb?: boolean;
  cue?: boolean;
}
const S = (ref = 1.5, roll = 1): SoundSpec => ({ ref, roll });
const Q = (ref = 1.5): SoundSpec => ({ ref, roll: 1, cue: true });
const FLY: SoundSpec = { ref: 2, roll: 1, loop: true };
const LOOP: SoundSpec = { ref: 1, roll: 1.2, loop: true };
const AMB: SoundSpec = { ref: 1.5, roll: 1, loop: true, amb: true };
const FAR = (ref: number): SoundSpec => ({ ref, roll: 1, amb: true }); // (del ambiente, desde un sitio: un pájaro, un golpe a lo lejos)

/** La voz de cada uno (RepArena, VOICE_FILES): su rugido, su siseo y su ataque al lanzarse. */
export const VOICE: Record<'roar' | 'hiss' | 'whoosh', Record<string, string>> = {
  roar: { robot: 'rugido-robot', imp: 'rugido-diablillo', puglin: 'rugido-puglin', zombie: 'rugido-zombi', raptor: 'rugido-velociraptor', zgreen: 'rugido-zombi-verde', zchubby: 'rugido-zombi-gordo', demon: 'voz-demonio', greendemon: 'voz-demonio-verde', cyclops: 'voz-ciclope', yeti: 'voz-yeti', skull: 'voz-calavera', alien: 'voz-alien', alientall: 'voz-alien-alto', skeleton: 'voz-esqueleto', captain: 'voz-capitan', sharky: 'voz-tiburon', mako: 'voz-tiburon-gris', bee: 'voz-abeja', bat: 'voz-murcielago', cthulhu: 'voz-cthulhu', dragon: 'voz-dragon' },
  hiss: { spider: 'siseo-arana', wasp: 'siseo-avispa', crab: 'voz-cangrejo', mushroom: 'voz-seta', skull: 'voz-calavera' },
  whoosh: { flyer: 'ataque-volador', spider: 'ataque-arana', throw: 'lanzamiento' },
};
/** El tono de cada voz (de RepArena: BEAST_PITCH; los que no están, 1,4; los robots, 1) y el de los siseos: a ese tono, el
 * archivo suena tal cual; por debajo, más grave y más grande (los jefes). */
export const VOICE_PITCH: Record<string, number> = { skeleton: 1.3, captain: 0.8, sharky: 1.0, mako: 1.1, puglin: 1.9, zombie: 0.75, zgreen: 0.85, zchubby: 0.65, raptor: 1.6, yeti: 1.0, cyclops: 1.15, demon: 1.5, greendemon: 1.5, skull: 1.7, alien: 1.8, alientall: 1.6, bee: 2.4, bat: 2.2, cthulhu: 1.2, dragon: 0.9, robot: 1, imp: 1.4 };
/** El vuelo de cada volador: su zumbido o sus alas, al ritmo al que las bate (FLAP_HZ, src/combat/flight.ts). */
export const FLY_LOOP: Record<string, string> = { bee: 'vuelo-abeja', bat: 'vuelo-murcielago', cthulhu: 'vuelo-cthulhu', dragon: 'vuelo-dragon' };
export const HISS_PITCH: Record<string, number> = { spider: 1, wasp: 0.9, crab: 1, mushroom: 1, skull: 1 };

/** Cada sonido, con la distancia a la que se oía en RepArena (la de su sintetizado: sout y Loop de src/10_audio.js). */
export const SOUNDS: Record<string, SoundSpec> = {
  // disparos y golpes
  rayo: S(2), 'rayo-cargado': S(2), impacto: S(2), chispazo: S(), explosion: S(3), 'impacto-metal': S(2), 'golpe-recibido': S(),
  punetazo: S(), 'golpe-aire': S(), 'golpe-piedra': S(2), zumba: S(), desenvainar: S(), barril: S(), 'cristal-roto': S(1.2), 'cristal-golpe': S(1.2), fuego: S(2),
  escudo: S(), 'escudo-roto': S(2), 'cuerpo-cae': S(2), chatarra: S(2), tierra: S(2), tropiezo: S(),
  // enemigos
  'paso-robot': S(2), 'paso-pesado': S(2), servo: S(), compuerta: S(3), 'compuerta-madera': S(3), 'compuerta-hierro': S(3), reja: S(1.2), 'patas-arana': S(0.5), aplastar: S(0.6),
  'lobo-aullido': S(16), 'lobo-grunido': S(3), 'lobo-ataque': S(2), 'bandido-lanza': S(2.5), 'bandido-dolor': S(2.5), 'bandido-muere': S(2.5), 'onda-expansiva': S(3),
  ameba: S(0.8), pompa: S(0.8), tentaculos: S(1.2), 'caida-foso': S(1.2), chapoteo: S(1.2), 'remolino-engulle': S(), 'remolino-cierra': S(), portal: S(2),
  // moverte: saltos, impulsos y vuelo
  impulso: S(), rafaga: S(), aleteo: S(), despega: S(), salto: S(), supersalto: S(), trampolin: S(), aterriza: S(), tablas: S(2), crujido: S(3),
  // lo que coges, y lo que pasas bien en Arcos
  'arco-pasa': Q(), orbe: Q(1), moneda: Q(1), monedas: Q(1.5), gema: Q(1), cofre: Q(), fruta: Q(1), aro: Q(1), vida: Q(1), campana: Q(2), 'percu-bombo': Q(), 'percu-caja': Q(),
  // avisos del juego (suenan «en tu cabeza»)
  carga: Q(), 'carga-nivel': Q(), perfecta: Q(), 'a-medias': Q(), fallo: Q(), combo: Q(), pitido: Q(), oleada: Q(), victoria: Q(), derrota: Q(), clic: Q(), tic: Q(),
  'menu-abre': Q(), 'menu-cierra': Q(), logro: Q(), listo: Q(), cambio: Q(), tope: Q(), aviso: Q(), jefe: Q(), turbo: Q(), mejora: Q(), 'marca-delante': Q(), 'marca-cerca': Q(),
  // ambiente
  trueno: S(), 'metal-lejano': FAR(6), buho: FAR(6), gaviota: FAR(5), pajaro: FAR(4),
  // en bucle
  'ambiente-arena': AMB, 'ambiente-bosque': AMB, 'ambiente-naturaleza': AMB, 'ambiente-isla': AMB, rio: AMB, lluvia: AMB,
  'vuelo-abeja': FLY, 'vuelo-murcielago': FLY, 'vuelo-cthulhu': FLY, 'vuelo-dragon': FLY, 'zumbido-avispa': FLY,
  'espada-laser-zumbido': LOOP, 'espada-cargada': LOOP, remolino: { ref: 2, roll: 1, loop: true }, 'arco-zumbido': { ref: 1.2, roll: 1.4, loop: true }, viento: LOOP,
};
// las voces: los rugidos se oyen a 3 m; los siseos, a 0,6; el ataque al lanzarse, a 0,8 (la calavera, con su rugido)
for (const n of Object.values(VOICE.roar)) SOUNDS[n] = S(3);
for (const n of Object.values(VOICE.hiss)) SOUNDS[n] ??= S(0.6);
for (const n of Object.values(VOICE.whoosh)) SOUNDS[n] = S(0.8);
// las espadas: la metálica y, con -laser, la láser
for (const [n, ref] of [['espada-aire', 0.8], ['espada-choque', 0.8], ['espada-golpe', 1], ['espada-bloqueo', 1], ['espada-corte', 0.8]] as const) SOUNDS[n] = SOUNDS[n + '-laser'] = S(ref);

// ---------------------------------------------------------------- qué archivo es cada uno

type Files = Record<string, string>;
const OWN_FILES = import.meta.glob<string>('../../sounds/*.{mp3,ogg,wav}', { eager: true, query: '?url', import: 'default' });
const DEF_FILES = import.meta.glob<string>('../../sounds/de-serie/*.{mp3,ogg,wav}', { eager: true, query: '?url', import: 'default' });
const EXT = ['mp3', 'ogg', 'wav'];

/** Los archivos, por su nombre (sin la carpeta ni la terminación). Con dos del mismo nombre, el .mp3; si no, el .ogg
 * (como en RepArena). */
export function byName(files: Files): Files {
  const out: Files = {}, rank: Record<string, number> = {};
  for (const [path, url] of Object.entries(files)) {
    const m = /([^/]+)\.(mp3|ogg|wav)$/i.exec(path);
    if (!m) continue;
    const r = EXT.indexOf(m[2].toLowerCase());
    if (!(m[1] in rank) || r < rank[m[1]]) {
      out[m[1]] = url;
      rank[m[1]] = r;
    }
  }
  return out;
}
/** Tus archivos (sounds/) y los de serie (sounds/de-serie/). */
export const OWN = byName(OWN_FILES);
export const DEFAULT = byName(DEF_FILES);
/** El archivo de cada sonido: el tuyo si lo has puesto; si no, el de serie. */
export const soundUrl = (n: string): string | null => soundUrls(n)[0] ?? null;
/** Los archivos de un sonido: el suyo y sus otras versiones (nombre-2, nombre-3…), que suenan por turnos. Con el tuyo puesto, solo
 * los tuyos. */
export function soundUrls(n: string, own: Files = OWN, def: Files = DEFAULT): string[] {
  const from = n in own ? own : def, out: string[] = [];
  for (let k = 1; ; k++) {
    const url = from[k === 1 ? n : `${n}-${k}`];
    if (!url) return out;
    out.push(url);
  }
}
/** El sonido al que pertenece un archivo (el nombre sin su número de versión). */
export const baseName = (file: string): string => (file in SOUNDS ? file : file.replace(/-\d$/, ''));
/** El nombre de cada sonido en el catálogo de recursos de IWSDK (`k`: cuál de sus versiones, desde 0). */
export const soundId = (n: string, k = 0): string => 'snd-' + n + (k ? `-${k + 1}` : '');

// ---------------------------------------------------------------- lo que se carga antes de que haga falta

const VOICES = [...new Set([...Object.values(VOICE.roar), ...Object.values(VOICE.hiss)])];
const ALL_MODES = ['clic', 'tic', 'menu-abre', 'menu-cierra', 'carga', 'carga-nivel', 'pitido', 'listo', 'tope', 'perfecta', 'a-medias', 'fallo', 'combo', 'oleada', 'golpe-recibido', 'victoria', 'derrota', 'logro', 'marca-delante', 'marca-cerca', 'vida', 'cambio', 'aviso', 'jefe', 'turbo', 'chispazo', 'explosion', 'impacto', 'impacto-metal', 'orbe', 'escudo', 'fruta', 'gema', 'monedas', 'moneda', 'cofre'];
const SWORD = ['aire', 'choque', 'golpe', 'bloqueo', 'corte'].flatMap((k) => [`espada-${k}`, `espada-${k}-laser`]);
const BY_MODE: Record<string, string[]> = {
  combat: ['rayo', 'rayo-cargado', 'compuerta', 'compuerta-madera', 'compuerta-hierro', ...VOICES, 'aplastar', 'punetazo', 'golpe-aire', 'cuerpo-cae', 'chatarra', 'paso-pesado', 'paso-robot', 'reja', 'tierra', 'escudo-roto', 'zumba', 'golpe-piedra', 'lanzamiento', 'ataque-volador', 'ataque-arana', 'patas-arana', 'servo', 'mejora', 'cofre', 'moneda', 'portal', 'onda-expansiva', ...Object.values(FLY_LOOP), ...SWORD, 'espada-cargada', 'espada-laser-zumbido'],
  arcs: ['arco-pasa', 'campana', 'golpe-aire', 'servo', 'aro', 'zumba', 'tropiezo', 'arco-zumbido', 'supersalto', 'tablas', 'moneda', 'escudo-roto', 'fuego', 'lanzamiento', 'desenvainar', 'golpe-piedra', 'chapoteo', 'trueno', 'onda-expansiva', 'rayo', 'paso-robot', 'rugido-robot', ...VOICES],
  touch: ['pompa', 'cristal-roto', 'cristal-golpe', 'onda-expansiva', 'portal', 'punetazo'],
  flow: ['percu-bombo', 'percu-caja', 'cristal-roto', 'cristal-golpe', 'zumba', 'aro', 'tropiezo', 'rafaga', 'onda-expansiva'],
  trek: ['salto', 'aterriza', 'impulso', 'zumba', 'supersalto', 'trampolin', 'tropiezo', 'barril', 'golpe-piedra', 'aplastar', 'aro', 'portal', 'rafaga', 'aleteo', 'fuego', 'cofre', 'despega', 'moneda', 'chapoteo', 'rayo', 'cuerpo-cae', 'paso-pesado', 'onda-expansiva', ...VOICES],
  bars: ['pompa', 'remolino', 'aro', 'zumbido-avispa', 'crujido', 'impulso', 'rafaga', 'zumba', 'cofre', 'fuego', 'golpe-piedra', 'chapoteo', 'tentaculos', 'caida-foso', 'remolino-engulle', 'remolino-cierra', 'aplastar', 'rayo', 'cuerpo-cae', 'paso-pesado', 'onda-expansiva', 'siseo-avispa', 'ataque-volador', ...VOICES],
};
/** Lo que va a hacer falta en un modo, por orden: SoundSystem lo va cargando poco a poco, para que la primera vez que suene
 * cada cosa suene a tiempo (cargado al pedirlo, llegaba tarde: con el golpe ya dado). */
export function warmList(mode: string): string[] {
  return [...new Set([...ALL_MODES, ...(BY_MODE[mode] ?? [])])];
}
