/**
 * Arcos con un fondo realista: avanzas por el paisaje (docs/REGLAS.md: «En Arcos, con fondo, sin compuertas: avanzas por el
 * paisaje de la Travesía»; RepArena: arcScenic). La pasarela es un camino de tablas, algo elevado, que se pierde a lo lejos, y
 * todo —las tablas, las farolas, la hierba, las rocas y los árboles— corre hacia ti a la velocidad de los arcos, que estaban
 * tumbados en el camino y se levantan delante de ti, a la distancia de siempre. Aquí, lo que no necesita IWSDK (con sus pruebas):
 *
 * - **Lo de cada foto** (`LAND_LOOKS`): el color de su suelo —la hierba seca de la montaña, la dorada del atardecer, la roca de
 *   la cumbre: un césped verde delante de una ladera parda no se lo creía nadie—, el tono de las matas, las hojas y las piedras,
 *   qué árboles crecen y cuántos.
 * - **Las lomas** (`landAt`): llano junto al camino y ondulado a los lados, cada vez más alto cuanto más lejos.
 * - **Qué hay en cada trozo** (`landPuts`): siempre lo mismo para el mismo trozo y la misma semilla; nada en la pasarela, nada
 *   que tape el marcador, y todo apoyado en el suelo, un poco hundido.
 */
import { BOARD_CLEAR_U } from '../trek/board-spot.js';
import { hazeFog } from '../trek/haze.js';
import { trekRng, TREK_CH } from '../trek/path.js';
import { TRACK } from './track-look.js';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Las medidas del paisaje (m): su suelo, bajo la pasarela; hasta dónde se pone por delante y por detrás; lo llano a cada lado
 * del camino y dónde las lomas ya son enteras; cada cuánto va una fila de puntos del terreno; y hasta dónde, a los lados del
 * camino, no crece nada más alto que la hierba (por ahí corren los robots). */
export const LAND = { y: -0.5, ahead: 112, back: 34, flat: 6.5, hills: 26, row: 6, verge: 4.1, ch: TREK_CH } as const;
/** Las columnas de puntos del terreno (x, m): apretadas cerca, sueltas lejos. */
export const LAND_X = [-140, -100, -72, -52, -39, -30, -23.5, -18, -13.5, -10, LAND.flat * -1, 0, LAND.flat, 10, 13.5, 18, 23.5, 30, 39, 52, 72, 100, 140] as const;

// ---------------------------------------------------------------- lo de cada foto

/** Un tono que multiplica el color del modelo (rojo, verde, azul). */
export type Tint = readonly [number, number, number];
export interface LandLook {
  /** La neblina (antes de tirar hacia el horizonte de la foto) y lo espesa que es. */
  fog: number;
  dens: number;
  /** El color del suelo de la foto (sRGB) y cuánto lo toma el nuestro (0-1). */
  soil: number;
  soilK: number;
  /** El tono de la hierba (la de espiga del kit ya es pajiza; la otra, `blade`, muy verde: lleva el suyo), de las hojas de los
   * árboles, de las de los arbustos y de las piedras. */
  tuft: Tint;
  blade: Tint;
  leaf: Tint;
  scrub: Tint;
  stone: Tint;
  /** Lo altas que son las lomas (1, unos 3 m a los lados). */
  relief: number;
  /** Los árboles de cerca, los de las lomas (más ligeros: de lejos se ven igual) y lo bajo (arbustos y helechos). */
  trees: readonly string[];
  woods: readonly string[];
  low: readonly string[];
  /** Cuántos hay en cada trozo (24 m, los dos lados): árboles cerca y lejos, lo bajo, piedras, peñas en las lomas, matas de
   * hierba y flores. Los decimales, a suertes. */
  near: number;
  far: number;
  bush: number;
  rock: number;
  crag: number;
  grass: number;
  flower: number;
}
const W: Tint = [1, 1, 1], BUSH = 'Bush_Common', BLOOM = 'Bush_Common_Flowers', FERN = 'Fern_1';
// (la hierba: las de espiga pesan el doble, así que menos)
const TUFTS = ['Grass_Common_Short', 'Grass_Common_Short', 'Grass_Common_Tall', 'Grass_Common_Tall', 'Grass_Wispy_Short', 'Grass_Wispy_Tall'] as const;
export const LAND_LOOKS: Record<string, LandLook> = {
  // (el prado de los Alpes: verde y florido, con pinos sueltos en las lomas)
  aldea: { fog: 0xd6e6ee, dens: 0.01, soil: 0x7c8349, soilK: 0.55, tuft: W, blade: W, leaf: [0.95, 0.95, 1], scrub: W, stone: [1.25, 1.12, 1.2], relief: 1, trees: ['CommonTree_4', 'CommonTree_5', 'Pine_4'], woods: ['Pine_5', 'Pine_5', 'Pine_4', 'CommonTree_5'], low: [BLOOM, BUSH, FERN], near: 1, far: 4, bush: 3, rock: 1, crag: 0.3, grass: 15, flower: 5 },
  // (la pradera junto al bosque: el bosque, también a los lados)
  bosque: { fog: 0xc4dcea, dens: 0.013, soil: 0x6b7a38, soilK: 0.5, tuft: W, blade: W, leaf: [0.86, 0.9, 0.9], scrub: [0.9, 0.92, 0.9], stone: [1.2, 1.12, 1.15], relief: 0.75, trees: ['CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_2'], woods: ['Pine_5', 'Pine_5', 'Pine_5', 'Pine_2', 'CommonTree_5'], low: [FERN, FERN, BUSH, BLOOM], near: 2, far: 5.6, bush: 5, rock: 1, crag: 0.3, grass: 13, flower: 2 },
  // (la meseta alta: hierba seca, piedras y casi ningún árbol)
  montana: { fog: 0xc9d3e4, dens: 0.0085, soil: 0x937c62, soilK: 0.94, tuft: [1, 0.76, 0.45], blade: [2, 0.95, 0.4], leaf: [1.7, 0.8, 0.8], scrub: [2.4, 0.8, 0.9], stone: [2, 1.45, 1.6], relief: 1.35, trees: ['Pine_5'], woods: ['Pine_5'], low: [BUSH], near: 0, far: 0.8, bush: 3, rock: 4.5, crag: 1.4, grass: 22, flower: 0 },
  // (la cumbre: roca clara y matorral)
  cumbre: { fog: 0xcfdae4, dens: 0.0085, soil: 0x77766a, soilK: 0.88, tuft: [0.92, 0.88, 0.62], blade: [1.6, 0.95, 0.6], leaf: [1.05, 0.9, 0.95], scrub: [1.3, 0.8, 0.9], stone: [2, 1.6, 1.8], relief: 1.7, trees: ['Pine_5'], woods: ['Pine_5'], low: [BUSH, BUSH, BLOOM], near: 0, far: 0.5, bush: 7, rock: 9, crag: 3, grass: 12, flower: 1 },
  // (las colinas: hierba pajiza, piedras rojizas y árboles sueltos)
  lago: { fog: 0xd2e8f2, dens: 0.009, soil: 0x80704a, soilK: 0.8, tuft: [0.98, 0.84, 0.55], blade: [1.8, 1, 0.45], leaf: [1.1, 0.9, 0.85], scrub: [1.5, 0.85, 0.85], stone: [1.9, 1.2, 1.1], relief: 1.25, trees: ['CommonTree_4', 'CommonTree_5', 'CommonTree_3'], woods: ['CommonTree_5', 'CommonTree_3', 'Pine_5'], low: [BUSH, BUSH, BLOOM], near: 1, far: 3.6, bush: 4, rock: 4, crag: 0.8, grass: 18, flower: 1 },
  // (el atardecer: la hierba dorada y los pinares oscuros)
  atardecer: { fog: 0xe3c2a0, dens: 0.011, soil: 0x94744a, soilK: 0.9, tuft: [1.15, 0.8, 0.4], blade: [2.1, 0.95, 0.35], leaf: [1.05, 0.68, 0.6], scrub: [2, 0.7, 0.7], stone: [1.9, 1.35, 1.45], relief: 1.25, trees: ['Pine_2', 'Pine_4', 'Pine_5'], woods: ['Pine_5', 'Pine_5', 'Pine_5', 'Pine_4'], low: [BUSH], near: 1, far: 5.4, bush: 3, rock: 2, crag: 0.4, grass: 24, flower: 0 },
  // (el ocaso: matas anaranjadas, piedras y algún árbol seco)
  ocaso: { fog: 0xd9b9a0, dens: 0.0095, soil: 0x80603f, soilK: 0.92, tuft: [1.2, 0.68, 0.36], blade: [2.2, 0.8, 0.3], leaf: [1.75, 0.66, 0.6], scrub: [2.6, 0.72, 0.7], stone: [1.9, 1.2, 1.25], relief: 1.1, trees: ['CommonTree_5'], woods: ['CommonTree_5', 'CommonTree_5', 'DeadTree_1'], low: [BUSH], near: 0, far: 1, bush: 3, rock: 5, crag: 0.8, grass: 26, flower: 0 },
};
/** ¿Con este fondo se avanza por el paisaje? (los que hay) */
export const landLook = (pano: string): LandLook | null => LAND_LOOKS[pano] ?? null;
/** La neblina del paisaje de una foto: la suya, tirando hacia el horizonte de la foto. */
export const landFog = (pano: string): number => hazeFog(pano, LAND_LOOKS[pano]?.fog ?? 0xc4dcea);

// ---------------------------------------------------------------- las lomas

/** Un número de 0 a 1 para un punto de la rejilla (siempre el mismo). */
function hash(i: number, j: number, seed: number): number {
  let h = (Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(seed | 0, 1274126177)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j, seed), b = hash(i + 1, j, seed), c = hash(i, j + 1, seed), d = hash(i + 1, j + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Lo alto del terreno (m sobre `LAND.y`) en `x`, a `s` m del camino: 0 junto a él; a los lados, lomas y vaguadas suaves
 * (`relief`: lo altas que son). */
export function hillAt(x: number, s: number, seed: number, relief = 1): number {
  const a = Math.abs(x);
  if (a <= LAND.flat) return 0;
  const k = smooth(LAND.flat, LAND.hills, a), far = clamp((a - LAND.hills) / 70, 0, 1);
  const n = noise(x / 23, s / 27, seed) * 0.72 + noise(x / 9.5 + 40, s / 11, seed + 7) * 0.28;
  return relief * k * (n - 0.3) * (4.4 + 7 * far);
}
/** La altura de verdad del terreno que se pinta, que va de punto en punto (`LAND_X` y una fila cada `LAND.row` m): dónde se apoya
 * cada cosa. Los triángulos, partidos como los pinta la malla (de la esquina (columna, fila) a la contraria). */
export function landAt(x: number, s: number, seed: number, relief = 1): number {
  const X = LAND_X, R = LAND.row;
  let i = 0;
  while (i < X.length - 2 && x > X[i + 1]) i++;
  const j = Math.floor(s / R), u = clamp((x - X[i]) / (X[i + 1] - X[i]), 0, 1), v = s / R - j;
  const a = hillAt(X[i], j * R, seed, relief), b = hillAt(X[i + 1], j * R, seed, relief), c = hillAt(X[i], (j + 1) * R, seed, relief), d = hillAt(X[i + 1], (j + 1) * R, seed, relief);
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

// ---------------------------------------------------------------- qué hay en cada trozo

/** Una cosa del paisaje: el modelo, dónde (`s`, m a lo largo; `x`, a un lado; `y`, sobre la pasarela), su giro, su tamaño, lo
 * claro que es (para que no sean todos iguales). */
export interface LandPut {
  n: string;
  s: number;
  x: number;
  y: number;
  ry: number;
  k: number;
  ky: number;
  lum: number;
}
const DEEP = 46; // (lo más lejos, a un lado, que crece algo)
const FLOWERS = ['Flower_3_Group', 'Clover_1', 'Plant_7_Big'] as const;
const STONES = ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'] as const;
/** Los modelos que puede pedir el paisaje. */
export const LAND_MODELS: readonly string[] = [...new Set([...Object.values(LAND_LOOKS).flatMap((L) => [...L.trees, ...L.woods, ...L.low]), ...TUFTS, ...FLOWERS, ...STONES])];
/** Lo que ocupa el pie de cada cosa a escala 1 (m): para hundirla lo justo en la ladera. */
const footOf = (n: string): number => (n.startsWith('Rock') ? 1.1 : /Tree|Pine/.test(n) ? 0.45 : n.startsWith('Bush') ? 0.7 : 0.15);

/** Lo que hay en el trozo `c` (de c·24 a (c+1)·24 m del camino) con el paisaje `L`: `half`, medio ancho de la pasarela;
 * `clear`, el lado del marcador (−1, a la izquierda; 1, a la derecha; 0, ninguno): ahí, los árboles, más allá de él. */
export function landPuts(c: number, L: LandLook, half: number, clear: -1 | 0 | 1, seed: number): LandPut[] {
  const R = trekRng((Math.imul(c | 0, 0x9e3779b1) ^ 0x4f1bbcdc ^ Math.imul(seed | 0, 0x632be5ab)) >>> 0), out: LandPut[] = [];
  const between = (a: number, b: number): number => a + R() * (b - a);
  const pick = <T>(l: readonly T[]): T => l[Math.min(l.length - 1, Math.floor(R() * l.length))];
  const edge = half + TRACK.kerbW;
  const add = (n: string, s: number, x: number, k: number, ky = 1, sink = 0.05): void => {
    // (en una ladera, el punto más bajo de su pie: por abajo no queda en el aire)
    const f = footOf(n) * k;
    let y = landAt(x, s, seed, L.relief);
    for (const [dx, ds] of [[f, 0], [-f, 0], [0, f], [0, -f]]) y = Math.min(y, landAt(x + dx, s + ds, seed, L.relief));
    out.push({ n, s, x, y: LAND.y + y - sink, ry: R() * Math.PI * 2, k, ky: k * ky, lum: between(0.86, 1.1) });
  };
  /** `n` cosas repartidas a lo largo del trozo (cada una en su franja, para que no se amontonen), a un lado u otro. */
  const scatter = (n: number, put: (s: number, side: -1 | 1) => void): void => {
    const m = Math.floor(n + R());
    for (let i = 0; i < m; i++) put((c + (i + R()) / m) * LAND.ch, R() < 0.5 ? -1 : 1);
  };
  // (los árboles, con sitio para su copa: ni sobre el camino ni delante del marcador)
  scatter(L.near, (s, sd) => {
    const k = between(0.7, 1.05), from = Math.max(7, edge + 3.4 * k, sd === clear ? BOARD_CLEAR_U + 2.4 * k : 0);
    add(pick(L.trees), s, sd * between(from, from + 8), k, between(0.94, 1.08), 0.06);
  });
  // (los de las lomas, en grupos: donde hay uno, a menudo hay otro)
  scatter(L.far * 0.62, (s, sd) => {
    const x = sd * between(17, DEEP - 6), m = R() < 0.6 ? 2 : 1;
    for (let j = 0; j < m; j++) add(pick(L.woods), s + between(-3, 3), x + between(-5, 5), between(0.8, 1.25), between(0.94, 1.1), 0.08);
  });
  scatter(L.bush, (s, sd) => {
    // (el helecho del kit mide 9 m)
    const n = pick(L.low), k = n === FERN ? between(0.13, 0.22) : between(0.45, 0.85);
    add(n, s, sd * between(LAND.verge + 0.9, 15), k, between(0.85, 1.05), 0.05);
  });
  scatter(L.rock, (s, sd) => {
    const k = between(0.16, 0.62);
    add(pick(STONES), s, sd * between(LAND.verge + 1.7 * k, 17), k, between(0.65, 1), 0.12 * k);
  });
  scatter(L.crag, (s, sd) => {
    const k = between(1.2, 2.3);
    add(pick(STONES), s, sd * between(15, 38), k, between(0.6, 0.95), 0.22 * k);
  });
  // (la hierba, en corros y más cuanto más cerca: es la que se ve correr)
  scatter(L.grass / 2, (s, sd) => {
    const x = edge + 0.5 + 13 * R() ** 1.7, m = 1 + Math.floor(R() * 3);
    for (let j = 0; j < m; j++) add(pick(TUFTS), s + between(-0.7, 0.7), sd * Math.max(edge + 0.4, x + between(-0.6, 0.6)), between(0.22, 0.42), 1, 0.02);
  });
  scatter(L.flower, (s, sd) => add(pick(FLOWERS), s, sd * (edge + 0.6 + 10 * R() ** 1.4), between(0.24, 0.38), 1, 0.02));
  return out;
}

// ---------------------------------------------------------------- los arcos, que se levantan del camino

/** Los arcos están tumbados en el camino y se levantan, bisagra en sus pies, a la distancia de siempre: en qué trecho (m desde
 * donde estaría la compuerta: negativo, más lejos). */
export const RISE = { from: -0.72, to: 0.85 } as const;
/** Lo levantado que va algo a `d` m de donde estaría la compuerta (0, tumbado; 1, de pie). */
export const riseK = (d: number): number => {
  const t = clamp((d - RISE.from) / (RISE.to - RISE.from), 0, 1);
  return 1 - (1 - t) ** 2.2;
};
/** Su giro (rad): de tumbado hacia atrás (−90°) a de pie, con un cabeceo corto al encajar. */
export function riseTilt(d: number): number {
  const k = riseK(d), e = d - RISE.to;
  return -(Math.PI / 2) * (1 - k) + (e > 0 && e < 1.6 ? 0.045 * Math.sin(e * 9) * Math.exp(-e * 3.2) : 0);
}
