/**
 * El viento, en todo lo que crece (pedido del usuario: «el viento mece las hojas y la hierba, más con lluvia y tormenta, y se para en
 * pausa»): la hierba, las flores y los helechos se tumban a rachas, los árboles se cimbrean por la copa y sus hojas tiemblan, y las
 * palmeras se vencen. Sopla siempre hacia el mismo lado (`WIND`, el que ha hecho las dunas de la fortaleza) y las rachas cruzan el
 * campo como olas: se ven venir.
 *
 * Lo hace la tarjeta gráfica al colocar cada vértice (`swayInto`): según lo alto que queda sobre el pie de su planta, así que el
 * tronco y su copa, que son piezas distintas, se doblan igual y no se separan. Cada planta, a su aire (su giro y su tamaño le dan el
 * paso). Un solo reloj y una sola fuerza para todo el juego (`GUST`), que mueve EnvSystem: en pausa, quietos.
 *
 * Qué material se mece y cuánto, `sway` (al hacerlo, antes de que el cómic lo prepare). Lo que es un reto (`asFigure`) no se mece.
 * Sin IWSDK: se prueba en tests/unit/wind.test.ts.
 */
import { ShaderChunk, Vector2, Vector3, type Material } from 'three';
import { WIND } from '../env/desert.js';
import type { Weather } from '../env/sky-plan.js';

/** El reloj del viento (s: corre más cuanto más sopla), su fuerza (1, brisa viva) y hacia dónde va (x, z). `push`, la racha de un reto (la
 * del risco de la Travesía: 0 a 1; se pide en cada fotograma que sopla). */
export const GUST = { push: 0, uT: { value: 0 }, uK: { value: 0.6 }, uDir: { value: new Vector2(WIND.x, WIND.z) } };
/** Lo que tarda el reloj en volver al principio sin que se note (todas las frecuencias son múltiplos de 0,1 rad/s). */
export const GUST_LOOP = 20 * Math.PI;

const AIR: Record<Weather, number> = { claro: 0.6, niebla: 0.3, lluvia: 1.3, nieve: 0.7, tormenta: 2.7 };
/** La fuerza del viento con cada tiempo; en lo alto (el risco, las islas del cielo), algo más; con la tormenta roja (`storm`, 0 a 1), la
 * de un temporal. */
export const windFor = (weather: Weather, place = '', storm = 0): number => {
  const k = AIR[weather] * (place === 'cliff' || place === 'sky' ? 1.35 : 1);
  return k + Math.max(0, AIR.tormenta - k) * storm;
};
/** Un fotograma del viento: va hacia la fuerza `to` poco a poco (a la de una racha, enseguida). */
export function stepGust(dt: number, to: number): void {
  const want = to + (AIR.tormenta - Math.min(to, AIR.tormenta)) * GUST.push;
  GUST.uK.value += (want - GUST.uK.value) * Math.min(1, dt * (GUST.push > 0 ? 3 : 0.7));
  GUST.push = 0;
  GUST.uT.value = (GUST.uT.value + dt * (0.8 + 0.35 * GUST.uK.value)) % GUST_LOOP;
}

/** Lo que se mece: lo de a ras de suelo, los arbustos, la copa y el tronco de los árboles, los secos y las palmeras (y los pinos del
 * cementerio, que son de una pieza). De cada uno: cuánto se dobla con la altura (m por metro y por metro al cuadrado) y cuánto le
 * tiemblan las hojas (m). */
export type Sway = 'low' | 'bush' | 'leaf' | 'bark' | 'dead' | 'palm' | 'pine';
export const SWAYS: Record<Sway, readonly [number, number, number]> = {
  low: [0.2, 0, 0.006],
  bush: [0.035, 0.01, 0.014],
  leaf: [0, 0.003, 0.035],
  bark: [0, 0.003, 0],
  dead: [0, 0.0011, 0],
  palm: [0.012, 0.007, 0.05],
  pine: [0, 0.003, 0.02],
};

const PARS = `uniform float uWindT;
uniform float uWindK;
uniform vec2 uWindD;
uniform vec3 uSway;
// q: el punto respecto al pie de su planta; ph, el paso de cada una; at, por dónde del campo está (las rachas lo cruzan)
vec3 windSway( vec3 q, float ph, vec2 at ) {
	float h = max( q.y, 0.0 );
	float g = uWindK * ( 0.6 + 0.4 * sin( dot( at, uWindD ) * 0.42 - uWindT * 1.1 ) );
	float s = 0.65 * sin( uWindT * 1.7 + ph ) + 0.35 * sin( uWindT * 2.9 + ph * 1.7 );
	float b = g * ( uSway.x * h + uSway.y * h * h ) * ( 0.5 + 0.5 * s );
	float f = g * uSway.z * min( 1.0, 0.5 * length( q.xz ) + 0.15 * h );
	return vec3( uWindD.x * b, - 0.5 * b * b / max( h, 0.2 ), uWindD.y * b ) + f * vec3( sin( uWindT * 5.3 + q.x * 3.1 + q.y * 2.3 + ph ), 0.7 * sin( uWindT * 4.7 + q.z * 2.9 + ph ), sin( uWindT * 6.1 + q.z * 3.3 + q.y * 2.7 + ph ) );
}
`;
const VIEW = 'mvPosition = modelViewMatrix * mvPosition;';
// (con instancias, en el sitio de cada copia; sin ellas, en lo suyo, contando su tamaño)
const MOVE = `#ifdef USE_INSTANCING
	mvPosition.xyz += windSway( mvPosition.xyz - instanceMatrix[ 3 ].xyz, instanceMatrix[ 0 ].x * 9.0 + instanceMatrix[ 2 ].x * 5.0, ( modelMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 ) ).xz );
#else
	float windS = length( modelMatrix[ 1 ].xyz );
	mvPosition.xyz += windSway( mvPosition.xyz * windS, windS * 9.0, modelMatrix[ 3 ].xz ) / windS;
#endif
`;

/** El sombreador de vértices `src`, con el viento (null si no se sabe dónde ponerlo: se queda quieto). */
export function swayVertex(src: string): string | null {
  const inc = '#include <project_vertex>', chunk = ShaderChunk.project_vertex;
  if (!src.includes(inc) || !chunk.includes(VIEW)) return null;
  return PARS + src.replace(inc, chunk.replace(VIEW, MOVE + VIEW));
}
/** Se lo pone a un sombreador que se va a compilar. */
export function swayInto(sh: { vertexShader: string; uniforms: Record<string, unknown> }, kind: Sway): void {
  const v = swayVertex(sh.vertexShader);
  if (!v) return;
  Object.assign(sh.uniforms, { uWindT: GUST.uT, uWindK: GUST.uK, uWindD: GUST.uDir, uSway: { value: new Vector3(...SWAYS[kind]) } });
  sh.vertexShader = v;
}

/** Ese material se mece con el viento (antes de que lo prepare el cómic, que respeta su sombreador). `userData.sway` lo dice, para que su
 * contorno de tinta se mueva con él. El programa es el mismo para todos: solo cambia cuánto (`uSway`). */
export function sway<T extends Material>(m: T, kind: Sway): T {
  m.userData.sway = kind;
  m.onBeforeCompile = (sh) => swayInto(sh, kind);
  m.customProgramCacheKey = () => 'viento';
  return m;
}
