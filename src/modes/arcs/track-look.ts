/**
 * Los Arcos, de cada sitio (sin IWSDK: con sus pruebas). Pedido del usuario: «mejora el realismo de los escenarios de Arcos».
 * Antes eran una rejilla de luz sobre la hierba, farolas sin poste y arcos que aparecían de la nada delante de una compuerta
 * cerrada. Ahora, todo tiene de dónde salir y dónde apoyarse:
 *
 * - **La pasarela**: una cinta de láminas (acero, tablas o planchas de hierro, según el sitio) que sale de debajo de la
 *   compuerta y corre hacia ti a la velocidad de los arcos, entre dos bordillos con su luz; tú, en una plataforma quieta.
 * - **Las farolas**: postes de verdad, plantados en la cinta: salen de ella junto a la compuerta y se recogen detrás de ti.
 * - **Los arcos**: vestidos con lo del sitio (como las compuertas), con sus pies y sus ruedas; salen por la compuerta del
 *   centro, que se abre para ellos: estrechos, que es lo que da la boca, y abriéndose al salir (`emergeScale`).
 * - **Con un fondo realista** (land.ts), sin compuertas: la pasarela es un camino de tablas, algo elevado sobre la hierba, que
 *   viene de la neblina y sigue detrás de ti (`ROAD`), y los arcos se levantan de él.
 */
import { GATE_PAT, type GatePat, type GatePlace } from '../../env/gate-look.js';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- lo de cada sitio

/** Las partes que se visten, en los arcos y en las farolas (en este orden): los postes, el dintel (y el brazo de la farola),
 * los herrajes (pies, ruedas, remates) y el adorno (la funda de los postes). */
export const ARC_PARTS = ['poste', 'dintel', 'herraje', 'adorno'] as const;
/** De qué es la cinta: láminas de acero, tablas o planchas de hierro con remaches. */
export const BELT = { acero: 0, tablas: 1, planchas: 2 } as const;

export interface ArcsLook {
  /** La cinta: de qué es, lo largo de cada lámina (m; los 40 m del dibujo tienen que caber un número justo de veces), sus dos
   * tonos (cada una, entre uno y otro) y el de los bordillos y los remates. */
  belt: number;
  slat: number;
  a: number;
  b: number;
  edge: number;
  /** ¿Con la franja de peligro amarilla en los bordes? (la fortaleza) */
  hazard: boolean;
  /** El material de cada parte (`ARC_PARTS`): su color (sRGB) y cómo se dibuja (`GATE_PAT`). */
  skin: readonly (readonly [number, GatePat])[];
  /** Las farolas: el poste de foco (la fortaleza, el risco) o el farol colgado de su brazo (los demás). */
  lamp: 'poste' | 'farol';
}

const T = GATE_PAT;
const WOOD = [[0x7a5432, T.tablas], [0x674425, T.tablas], [0x3a3530, T.hierro], [0x4a4038, T.hierro]] as const;
export const ARCS_LOOKS: Record<GatePlace, ArcsLook> = {
  arena: { belt: BELT.acero, slat: 0.25, a: 0x7f8aa1, b: 0x6b768d, edge: 0x3f485c, hazard: true, skin: [[0x48526a, T.hierro], [0x48526a, T.hierro], [0x6f7a90, T.hierro], [0xf6ba24, T.franjas]], lamp: 'poste' },
  nature: { belt: BELT.tablas, slat: 0.2, a: 0xa8764a, b: 0x855a36, edge: 0x5f4027, hazard: false, skin: WOOD, lamp: 'farol' },
  village: { belt: BELT.tablas, slat: 0.2, a: 0xa27348, b: 0x7f5734, edge: 0x573a22, hazard: false, skin: WOOD, lamp: 'farol' },
  sky: { belt: BELT.tablas, slat: 0.2, a: 0xb08052, b: 0x8f653f, edge: 0x65452b, hazard: false, skin: WOOD, lamp: 'farol' },
  island: { belt: BELT.tablas, slat: 0.2, a: 0xccb488, b: 0xb0966c, edge: 0x7f6545, hazard: false, skin: [[0xb0976f, T.tablas], [0x96795a, T.tablas], [0x704427, T.hierro], [0xc8ab74, T.hierro]], lamp: 'farol' },
  cliff: { belt: BELT.planchas, slat: 0.5, a: 0x747982, b: 0x5e636c, edge: 0x3a3d44, hazard: false, skin: [[0x4d5159, T.hierro], [0x4d5159, T.hierro], [0x33363c, T.hierro], [0x8c887e, T.piedra]], lamp: 'poste' },
  cemetery: { belt: BELT.tablas, slat: 0.2, a: 0x6a5c4b, b: 0x51463a, edge: 0x2f2a27, hazard: false, skin: [[0x3a3b41, T.hierro], [0x3a3b41, T.hierro], [0x26262b, T.hierro], [0x707468, T.piedra]], lamp: 'farol' },
};
/** Lo de un sitio (uno desconocido, como la fortaleza). */
export function arcsLook(place: string): ArcsLook {
  return ARCS_LOOKS[place as GatePlace] ?? ARCS_LOOKS.arena;
}

// ---------------------------------------------------------------- las medidas de la pasarela

/** La pasarela (m): su altura sobre el suelo, sus bordillos, a qué distancia de la compuerta empieza (pasado el umbral) y
 * dónde acaba (detrás de ti), la plataforma quieta bajo tus pies (medio ancho, medio fondo y altura), cada cuánto va una
 * pareja de farolas y en cuánto trecho salen de la cinta (y se recogen). */
export const TRACK = { y: 0.008, kerbW: 0.1, kerbH: 0.07, from: 1.0, to: 2.0, lip: 0.22, padW: 0.95, padD: 0.85, padY: 0.022, lampGap: 2.4, rise: 0.9 } as const;
/** El dibujo de la cinta se repite cada tantos metros (lo que corre se cuenta hasta ahí: sin perder precisión). */
export const TRACK_LOOP = 40;

/** El camino por el paisaje (con un fondo realista): de dónde viene (z, ya entre la neblina), hasta dónde sigue detrás de ti, dónde
 * se acaban las farolas (z), cada cuánto van, en cuánto trecho salen de la neblina y lo que asoma del suelo (m). */
export const ROAD = { z0: -112, z1: 60, lampEnd: 26, lampGap: 5, rise: 9, deep: 0.5 } as const;

export interface TrackSize {
  /** Medio ancho de la cinta (sin los bordillos) y dónde van las farolas (x). */
  half: number;
  lampX: number;
  /** De dónde (z, junto a la compuerta) a dónde (detrás de ti). */
  z0: number;
  z1: number;
  /** Cuántas parejas de farolas y cada cuánto (m): justas en el trecho, para que al dar la vuelta no salte ninguna. Y en cuánto
   * trecho salen (y se recogen). */
  lamps: number;
  gap: number;
  rise: number;
  /** ¿Es el camino por el paisaje? (sin compuerta ni remates) */
  road: boolean;
}
/** Las medidas de la pasarela con la compuerta a `D` m y los arcos inclinados de `tiltW` cm de ancho: que quepan los arcos más
 * anchos y, por fuera de ellos, las farolas; nada se desliza por encima del suelo quieto. */
export function trackSize(D: number, tiltW: number, road = false): TrackSize {
  const hw = clamp(tiltW / 200, 1.1, 1.6), lampX = 1.16 * hw + 0.3, half = lampX + 0.17;
  if (road) {
    const span = ROAD.lampEnd - ROAD.z0 - 0.3, lamps = Math.round(span / ROAD.lampGap);
    return { half, lampX, z0: ROAD.z0, z1: ROAD.z1, lamps, gap: span / lamps, rise: ROAD.rise, road };
  }
  const z0 = -D + TRACK.from, z1 = TRACK.to, span = z1 - z0 - 0.3, lamps = clamp(Math.round(span / TRACK.lampGap), 3, 12);
  return { half, lampX, z0, z1, lamps, gap: span / lamps, rise: TRACK.rise, road };
}
/** La pareja de farolas `i` cuando la cinta ha corrido `scroll` m: dónde está (z) y lo que sale de la cinta (0-1). */
export function lampAt(i: number, scroll: number, S: TrackSize): { z: number; up: number } {
  const span = S.gap * S.lamps, d = (((i * S.gap + scroll) % span) + span) % span;
  return { z: S.z0 + 0.15 + d, up: smooth(0, S.rise, d) * (1 - smooth(span - S.rise, span, d)) };
}

// ---------------------------------------------------------------- salir por la compuerta

/** Los arcos salen de dentro del túnel de la compuerta del centro: `in` m más atrás que delante de ella (de ahí, a la
 * velocidad de la pista). La boca (medio ancho y alto por los que se pasa) y en qué trecho se abren del todo (z desde la
 * compuerta). */
export const EMERGE = { in: 1.65, halfW: 1.08, top: 2.9, open: [0.5, 1.7] as const, light: [0.25, 1.05] as const } as const;
/** Lo que se estrecha algo de `half` m de medio ancho (o de alto) para caber por la boca, a `d` m de la compuerta (0: su
 * umbral; hacia ti, más). */
export function emergeScale(d: number, half: number, fit: number = EMERGE.halfW): number {
  const k = Math.min(1, fit / Math.max(0.1, half));
  return k + (1 - k) * smooth(EMERGE.open[0], EMERGE.open[1], d);
}
/** Lo encendido que va (0-1): se enciende al acabar de salir. */
export const emergeLight = (d: number): number => smooth(EMERGE.light[0], EMERGE.light[1], d);
/** Con cuánto tiempo se le pide a la compuerta que se abra antes de que salga algo (s: tarda ~1 s en abrirse). */
export const GATE_LEAD = 0.55;
/** Abierta, si lo siguiente sale antes de estos segundos, no se cierra (a cada arco, abría, cerraba, sonaba y echaba vapor). */
export const GATE_KEEP = 2.2;
/** Lo que tarda en dejar libre la puerta algo de `len` m que sale ahora a `speed` m/s (s). */
export const gateClear = (speed: number, len = 0): number => (EMERGE.in - 0.9 + 0.6 + len) / Math.max(0.5, speed) + 0.3;

/** Una cuchilla sale de la mano del robot: lo que tarda en lanzarla (s), para que llegue cuando llegaría lo que sale ahora de la
 * compuerta (y siga al compás). */
export const bladeHold = (speed: number): number => EMERGE.in / Math.max(0.5, speed);

/** ¿Una planta suelta en (x, z) queda en medio de la pasarela `S`? (en Arcos no se ponen: la cinta las atravesaba) */
export function onTrack(x: number, z: number, S: TrackSize, r = 0.5): boolean {
  return Math.abs(x) < S.half + TRACK.kerbW + r && z > S.z0 - 1 - r && z < S.z1 + r;
}
