/**
 * Las compuertas, de cada sitio (sin IWSDK: con sus pruebas). Pedido del usuario: «mejora el realismo de los distintos
 * escenarios de Combate, sobre todo en aquellos ejercicios en los que hay compuertas». Las compuertas eran iguales de limpias
 * en todos los entornos y parecían pegadas encima del suelo; ahora, con el barro y el polvo de cada sitio:
 *
 * - `dirt`: lo que se les pega por abajo (salpicaduras de barro, arena o musgo) y les sube irregular hasta media pierna;
 * - `ground`: la tierra pisada delante de cada boca, por donde salen los enemigos, y la sombra de su base;
 * - `wear`: lo gastadas que están (manchas, churretes de óxido y suciedad que bajan desde arriba).
 *
 * Y, desde el pedido siguiente («prepara modelos de compuertas para cada escenario… implementa sin presentarme modelos»),
 * **cada sitio, sus compuertas**: la misma forma y el mismo funcionamiento (las hojas se deslizan, la boca es oscura, la baliza
 * gira y avisa), vestidas con lo del sitio (`skin`: el material de cada parte) y con su luz (`light`):
 *
 * - la fortaleza, las industriales de siempre (acero, hormigón y franjas de peligro; la luz, roja);
 * - el bosque, la aldea y las islas del cielo, de madera (pilares y hojas de tablas, dintel de viga, flejes de hierro) con los
 *   bloques de piedra con musgo; la luz, de farol;
 * - la isla pirata, de madera blanqueada por el sol y el salitre, con hierro oxidado y bloques de arenisca;
 * - el risco, de piedra labrada con hojas de hierro remachado;
 * - el cementerio, de piedra vieja con verjas de hierro negro; la luz, verdosa, de ultratumba.
 */

/** Los sitios con compuertas: la fortaleza y los entornos de Combate y Toques. */
export type GatePlace = 'arena' | 'nature' | 'island' | 'cliff' | 'sky' | 'village' | 'cemetery';

/** El sitio que se ve ahora (lo pone EnvSystem; al cruzar un portal, cambia): con él se visten también los Arcos. */
export const PLACE: { now: GatePlace } = { now: 'arena' };

/** Dónde va la compuerta `i` (0, izquierda; 1, centro; 2, derecha) con las compuertas a `D` m (RepArena: layoutArena): en fila,
 * separadas según la distancia, y de cara a ti. */
export function gateSpot(i: number, D: number): { x: number; z: number; ry: number } {
  const x = (i - 1) * Math.max(3.6, D * 0.42);
  return { x, z: -D, ry: Math.atan2(-x, D) };
}

/** Las partes de la compuerta que se visten (en este orden): pilares y remate, hojas, bloques de los lados, herrajes (pies,
 * flejes, franjas de los pilares), tubos y el dintel con el umbral del suelo. */
export const GATE_PARTS = ['pilar', 'hoja', 'bloque', 'herraje', 'tubo', 'dintel'] as const;
/** Cómo se dibuja cada parte: tal cual (las industriales), tablas de pie, tablas tumbadas (vigas), sillares de piedra,
 * hierro liso, hierro con barrotes o franjas de peligro en diagonal (el dibujo: src/scene-assets/lib/wear.ts). */
export const GATE_PAT = { tal: 0, tablas: 1, viga: 2, piedra: 3, hierro: 4, barrotes: 5, franjas: 6 } as const;
export type GatePat = (typeof GATE_PAT)[keyof typeof GATE_PAT];

export interface GateLook {
  /** El material de cada parte (`GATE_PARTS`): su color (sRGB) y cómo se dibuja. */
  skin: readonly (readonly [number, GatePat])[];
  /** La luz de la baliza (y de las tiras de los pilares). */
  light: number;
  /** El barro de la base (sRGB). */
  dirt: number;
  /** La tierra pisada del suelo (sRGB) y lo que se nota (0-1). */
  ground: number;
  groundA: number;
  /** El desgaste (0: nuevas; 1: muy usadas). */
  wear: number;
}

/** De cada sitio: en la fortaleza, polvo de la arena; en la hierba, tierra con algo de musgo; en la playa, arena mojada; en
 * el risco, polvo de roca; en el cementerio, tierra oscura y musgo. */
const T = GATE_PAT;
const INDUSTRIAL = [[0x5f6f8f, T.tal], [0x8d9bb5, T.tal], [0xcdc5b6, T.tal], [0x4a556b, T.tal], [0xdfe7f0, T.tal], [0xf6ba24, T.tal]] as const;
const WOOD = [[0x6e4b2c, T.tablas], [0x8f5f35, T.tablas], [0x8e8c78, T.piedra], [0x37332f, T.hierro], [0x403c37, T.hierro], [0x5f3e22, T.viga]] as const;
export const GATE_LOOKS: Record<GatePlace, GateLook> = {
  arena: { skin: INDUSTRIAL, light: 0xff3a18, dirt: 0x8a6a48, ground: 0x6e4f33, groundA: 0.7, wear: 0.8 },
  nature: { skin: WOOD, light: 0xffa236, dirt: 0x5a5132, ground: 0x4d3c27, groundA: 0.85, wear: 1 },
  village: { skin: WOOD, light: 0xffa236, dirt: 0x5e4f36, ground: 0x544230, groundA: 0.85, wear: 1 },
  sky: { skin: WOOD, light: 0xffa236, dirt: 0x5a5132, ground: 0x4d3c27, groundA: 0.75, wear: 0.9 },
  island: { skin: [[0xa88f6c, T.tablas], [0xbb9f78, T.tablas], [0xcbab7c, T.piedra], [0x704427, T.hierro], [0xb59d70, T.hierro], [0x8e7253, T.viga]], light: 0xffc46a, dirt: 0xa3845c, ground: 0x8f6c45, groundA: 0.7, wear: 0.9 },
  cliff: { skin: [[0x8c887e, T.piedra], [0x575a61, T.hierro], [0x7b776d, T.piedra], [0x2f3136, T.hierro], [0x5e5c59, T.hierro], [0x807c72, T.piedra]], light: 0xffb050, dirt: 0x6a6458, ground: 0x4f4a42, groundA: 0.65, wear: 0.9 },
  cemetery: { skin: [[0x707468, T.piedra], [0x2d2f33, T.barrotes], [0x5c6054, T.piedra], [0x1f1f23, T.hierro], [0x3b3b41, T.hierro], [0x65695d, T.piedra]], light: 0x9cff70, dirt: 0x3f4429, ground: 0x2b261b, groundA: 0.85, wear: 1 },
};

/** El de un sitio (uno desconocido, como la fortaleza). */
export function gateLook(place: string): GateLook {
  return GATE_LOOKS[place as GatePlace] ?? GATE_LOOKS.arena;
}

// (azar fijo para el dibujo del suelo: el mismo en el editor y en el juego)
function hash(x: number, y: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Lo que cubre el dibujo del suelo de una compuerta (m, en su marco: x a los lados, z hacia el jugador). */
export const GATE_GROUND = { x: 3.6, z0: -0.6, z1: 5.2 } as const;

/**
 * Lo que se nota la tierra pisada en (x, z) del marco de la compuerta (0-1): la sombra de su base (pegada a la cara de delante,
 * de pilar a pilar y por los bloques) y, desde la boca, el camino que abren los que salen (se ensancha y se pierde a unos 5 m),
 * con el borde irregular.
 */
export function groundAt(x: number, z: number): number {
  const ax = Math.abs(x), n = noise(x * 1.7 + 3, z * 1.7), n2 = noise(x * 5.3, z * 5.3 + 9);
  // la sombra de la base (la cara de delante está a ~0,5 m; los bloques llegan a ~0,8)
  const face = ax < 1.9 ? 0.48 : 0.85, ao = (1 - smooth(2.6, 3.2, ax)) * Math.exp(-Math.max(0, z - face) / 0.32) * (z > GATE_GROUND.z0 + 0.15 ? 1 : 0) * 0.8;
  // el camino de la boca
  const w = 1.05 + 0.2 * Math.max(0, z), path = (1 - smooth(0.55, 1.05, ax / w + 0.35 * (n - 0.5))) * (1 - smooth(1.6, 5.0, z + 0.8 * (n - 0.5))) * (z > 0.3 ? 1 : 0) * (0.6 + 0.4 * n2);
  // (y nada en el borde del dibujo)
  const edge = (1 - smooth(GATE_GROUND.x - 0.6, GATE_GROUND.x, ax)) * (1 - smooth(GATE_GROUND.z1 - 0.6, GATE_GROUND.z1, z));
  return Math.max(0, Math.min(1, Math.max(ao, path) * edge));
}

function smooth(a: number, b: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Un adorno junto a una compuerta (del kit del sitio), en su marco: x a los lados, y arriba, z hacia el jugador; `s`, su escala. */
export interface GateDeco {
  n: string;
  x: number;
  y: number;
  z: number;
  s: number;
  ry: number;
}
// (en los bloques de los lados —x ±2,2; arriba, a 1,2 m; su cara de delante, a ~0,8— y a su pie: nunca en la boca ni en el
// camino de los que salen, |x| < 1,4)
const FOOT = 1.1, TOP = 1.2;
const GRASSY: readonly GateDeco[] = [
  { n: 'Fern_1', x: -2.3, y: 0, z: FOOT, s: 0.35, ry: 0.4 },
  { n: 'Fern_1', x: 2.4, y: 0, z: FOOT, s: 0.3, ry: 2.1 },
  { n: 'Grass_Wispy_Tall', x: -1.85, y: 0, z: 0.95, s: 0.3, ry: 1.2 },
  { n: 'Grass_Wispy_Tall', x: 1.9, y: 0, z: 1.0, s: 0.28, ry: 0.3 },
  { n: 'Mushroom_Common', x: -2.7, y: 0, z: 0.9, s: 0.3, ry: 0.8 },
];
/** Los adornos de cada sitio, junto a cada compuerta (la fortaleza, sin). */
export const GATE_DECO: Record<GatePlace, readonly GateDeco[]> = {
  arena: [],
  nature: GRASSY,
  sky: GRASSY,
  village: [...GRASSY, { n: 'Barrel', x: 2.55, y: 0, z: 1.15, s: 0.9, ry: 0.5 }],
  island: [
    { n: 'Barrel', x: -2.45, y: 0, z: 1.15, s: 0.9, ry: 0.2 },
    { n: 'Bucket', x: 2.35, y: 0, z: 1.1, s: 0.9, ry: 1.3 },
    { n: 'Barrel', x: 2.3, y: TOP, z: -0.6, s: 0.8, ry: 2.4 },
  ],
  cliff: [
    { n: 'Rock_Medium_3', x: -2.5, y: 0, z: FOOT, s: 0.35, ry: 0.7 },
    { n: 'Grass_Wispy_Tall', x: 2.3, y: 0, z: FOOT, s: 0.28, ry: 0.2 },
  ],
  cemetery: [
    { n: 'candle_triple', x: -2.2, y: TOP, z: 0.1, s: 0.68, ry: 0.3 },
    { n: 'candle_triple', x: 2.2, y: TOP, z: 0.1, s: 0.68, ry: 2.5 },
    { n: 'skull_candle', x: -2.35, y: TOP, z: -0.7, s: 0.68, ry: 0.6 },
    { n: 'pumpkin_orange_jackolantern', x: 2.3, y: 0, z: 1.15, s: 0.6, ry: -0.3 },
  ],
};

/**
 * Los adornos de un sitio junto a cada compuerta, en el mundo (cada compuerta, de cara al centro, donde estás tú). `has`: si el
 * kit del sitio trae ese modelo (los que no, se saltan).
 */
export function gateDecoPuts(place: string, gates: readonly { x: number; z: number }[], has: (n: string) => boolean = () => true): GateDeco[] {
  const out: GateDeco[] = [], list = GATE_DECO[place as GatePlace] ?? [];
  for (const g of gates) {
    const ry = Math.atan2(-g.x, -g.z), c = Math.cos(ry), s = Math.sin(ry);
    for (const d of list) if (has(d.n)) out.push({ n: d.n, x: g.x + c * d.x + s * d.z, y: d.y, z: g.z - s * d.x + c * d.z, s: d.s, ry: ry + d.ry });
  }
  return out;
}
