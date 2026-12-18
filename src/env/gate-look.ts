/**
 * Las compuertas, de cada sitio (sin IWSDK: con sus pruebas). Pedido del usuario: «mejora el realismo de los distintos
 * escenarios de Combate, sobre todo en aquellos ejercicios en los que hay compuertas». Las compuertas eran iguales de limpias
 * en todos los entornos y parecían pegadas encima del suelo; ahora, con el barro y el polvo de cada sitio:
 *
 * - `dirt`: lo que se les pega por abajo (salpicaduras de barro, arena o musgo) y les sube irregular hasta media pierna;
 * - `ground`: la tierra pisada delante de cada boca, por donde salen los enemigos, y la sombra de su base;
 * - `wear`: lo gastadas que están (manchas, churretes de óxido y suciedad que bajan desde arriba).
 */

/** Los sitios con compuertas: la fortaleza y los entornos de Combate y Toques. */
export type GatePlace = 'arena' | 'nature' | 'island' | 'cliff' | 'sky' | 'village' | 'cemetery';

export interface GateLook {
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
export const GATE_LOOKS: Record<GatePlace, GateLook> = {
  arena: { dirt: 0x8a6a48, ground: 0x6e4f33, groundA: 0.7, wear: 0.8 },
  nature: { dirt: 0x5a5132, ground: 0x4d3c27, groundA: 0.85, wear: 1 },
  village: { dirt: 0x5e4f36, ground: 0x544230, groundA: 0.85, wear: 1 },
  sky: { dirt: 0x5a5132, ground: 0x4d3c27, groundA: 0.75, wear: 0.9 },
  island: { dirt: 0xa3845c, ground: 0x8f6c45, groundA: 0.7, wear: 0.9 },
  cliff: { dirt: 0x6a6458, ground: 0x4f4a42, groundA: 0.65, wear: 0.9 },
  cemetery: { dirt: 0x3f4429, ground: 0x2b261b, groundA: 0.85, wear: 1 },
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
