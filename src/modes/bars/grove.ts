/**
 * El bosque de noche de Barras (colgado) y del taichí de Flow, lo que no se pinta: dónde va cada árbol y cada mata, los desniveles del
 * suelo, por dónde entra la luna y el mapa de luces y sombras del suelo. Antes eran más de 500 cilindros y bolas sueltos sobre un suelo
 * de un solo color; ahora, los árboles y las plantas del kit, que pinta src/modes/bars/grove-look.ts.
 *
 * El claro: tú en el centro, mirando a −Z. Delante, una abertura sin árboles por la que se ve la luna (y por la que llegan las cintas
 * del taichí); alrededor, los árboles grandes, por detrás del marcador (va a 5 m: nada alto se le pone delante) y, a tu espalda, algo
 * más cerca; más allá, árboles cada vez más borrosos en la bruma. Todo se apoya en el suelo (`groveH`), que solo hace lomas pasados los
 * primeros metros. Con otra semilla, otro bosque. Sin IWSDK: se prueba en tests/unit/grove.test.ts.
 */
import { rng, type Put } from '../../env/placement.js';

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (v: number): number => v * v * (3 - 2 * v);

export const GROVE = {
  /** Hasta dónde es llano el suelo, desde dónde hay árboles (delante y a los lados; a tu espalda) y hasta dónde (m). */
  flat: 5.6, trees: 7, back: 5.2, edge: 36,
  /** Desde dónde hay matas y hierba (en medio, sitio para ti, el charco y el remolino). */
  low: 2.3,
  /** Lo que mide el mapa del suelo (m) y sus puntos por lado. */
  span: 48, map: 192,
} as const;

/** Hacia dónde está la luna (unitario): delante, algo a la izquierda y a unos 38° de alto, en la abertura. */
export const MOON = { x: -0.1233, y: 0.6157, z: -0.7783 } as const;

/** Los desniveles: llano donde estás; después, lomas de medio metro y, al fondo, el bosque sube (así no se le ve el borde). */
export function groveH(x: number, z: number, seed: number): number {
  const r = Math.hypot(x, z);
  if (r <= GROVE.flat) return 0;
  const k = Math.min(1, (r - GROVE.flat) / 18), o = (seed % 997) * 1.37;
  const n = 0.5 * Math.sin(x * 0.23 + o) * Math.cos(z * 0.19 - o * 0.7) + 0.3 * Math.sin((x + z) * 0.41 + o * 1.9) + 0.2 * Math.cos((x - z) * 0.67 + o * 0.4);
  return ease(k) * (0.55 * n + 0.9 * k * k);
}

/** La abertura de delante: ahí no hay árboles ni arbustos (se abre a lo lejos, hacia la luna). */
export function inLane(x: number, z: number, more = 0): boolean {
  const d = -z;
  return d > 0 && d < 24 && Math.abs(x + 0.09 * d) < 2.7 + 0.1 * d + more;
}

/** Un rayo de luna entre las copas: dónde toca el suelo, lo ancho y su paso. */
export interface Shaft {
  x: number;
  z: number;
  w: number;
  ph: number;
}
/** Un jirón de bruma: dónde, lo que mide y su paso. */
export interface Wisp {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  ph: number;
}
export interface GroveLayout {
  /** Los árboles de cerca y los de lejos (estos, con la versión ligera), y lo de a ras de suelo: matas, hierba, setas y rocas. */
  near: Put[];
  far: Put[];
  low: Put[];
  shafts: Shaft[];
  wisps: Wisp[];
  /** Los corros de setas que lucen. */
  glows: { x: number; y: number; z: number; s: number }[];
}

const COMMON = ['CommonTree_3', 'CommonTree_4', 'CommonTree_5'], PINES = ['Pine_2', 'Pine_4', 'Pine_5'];
/** De cada árbol (a escala 1): lo alto que queda el centro de su copa y su radio, para la sombra que echa. */
export const CROWNS: Readonly<Record<string, readonly [number, number]>> = {
  CommonTree_3: [6, 2.1], CommonTree_4: [7.6, 1.9], CommonTree_5: [4.6, 2],
  Pine_2: [4, 2.4], Pine_4: [6, 2.4], Pine_5: [4.8, 2.6],
};

/** El reparto. `wide`: con el marcador en «Compuertas» (enorme, a 11 m delante), el claro se abre hasta él. */
export function groveLayout(seed: number, wide = false): GroveLayout {
  const R = rng(4127 + seed * 7919), near: Put[] = [], far: Put[] = [], low: Put[] = [];
  const pick = <T>(l: readonly T[]): T => l[Math.floor(R() * l.length)];
  const put = (list: Put[], n: string, x: number, z: number, s: number, sink = 0): Put => {
    const p = { n, x, y: groveH(x, z, seed) - sink * s, z, s, ry: R() * TAU };
    list.push(p);
    return p;
  };
  // `count` sitios al azar en un anillo, los que valgan
  const scatter = (count: number, r0: number, r1: number, ok: (x: number, z: number, r: number) => boolean, fn: (x: number, z: number, r: number) => void): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
      const a = R() * TAU, r = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)), x = Math.sin(a) * r, z = -Math.cos(a) * r;
      if (!ok(x, z, r)) continue;
      fn(x, z, r);
      i++;
    }
  };
  const trunks: { x: number; z: number; r: number }[] = [];
  const room = (x: number, z: number, d: number): boolean => trunks.every((t) => Math.hypot(t.x - x, t.z - z) > d);
  const behind = (x: number, z: number): boolean => z > 0 && Math.abs(x) < z * 1.1;
  const tree = (x: number, z: number, r: number, gap: number): boolean =>
    r > (behind(x, z) ? GROVE.back : GROVE.trees) && !inLane(x, z) && !(wide && z < 0 && Math.abs(x) < 9.5 && z > -14) && room(x, z, gap);
  // el corro de los grandes, el de detrás —con pinos, que tienen la copa baja: solo donde no tapan el marcador— y el fondo
  scatter(12, GROVE.back, 11, (x, z, r) => tree(x, z, r, 3.5), (x, z) => {
    put(near, pick(COMMON), x, z, 1.4 + R() * 0.45, 0.05);
    trunks.push({ x, z, r: 1 });
  });
  scatter(20, 10.5, 19, (x, z, r) => tree(x, z, r, 3.1), (x, z, r) => {
    put(near, r > 13.5 && R() < 0.4 ? pick(PINES) : pick(COMMON), x, z, 1.15 + R() * 0.45, 0.05);
    trunks.push({ x, z, r: 0.9 });
  });
  scatter(42, 18, GROVE.edge - 2, (x, z, r) => tree(x, z, r, 2.7), (x, z) => {
    put(far, R() < 0.55 ? pick(PINES) : pick(COMMON), x, z, 1.2 + R() * 0.5, 0.05);
    trunks.push({ x, z, r: 0.8 });
  });
  // rocas y arbustos, al borde del claro
  const edge = (x: number, z: number, gap: number): boolean => !inLane(x, z, 0.3) && room(x, z, gap);
  scatter(9, 4.8, 14, (x, z) => edge(x, z, 1.5), (x, z) => {
    put(low, `Rock_Medium_${1 + Math.floor(R() * 3)}`, x, z, 0.28 + R() * 0.42, 0.14);
    trunks.push({ x, z, r: 0.6 });
  });
  scatter(13, 5.4, 16, (x, z) => edge(x, z, 1.4), (x, z) => {
    put(low, 'Bush_Common', x, z, 0.5 + R() * 0.32);
    trunks.push({ x, z, r: 0.6 });
  });
  // helechos y matas: al pie de los árboles y salpicados; en la abertura, solo lo más bajo
  const big = near.slice(0, 26);
  for (const t of big) {
    const n = 1 + Math.floor(R() * 2);
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = 1 + R() * 0.9, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d;
      if (Math.hypot(x, z) > 3.4 && !inLane(x, z)) put(low, R() < 0.7 ? 'Fern_1' : 'Plant_1_Big', x, z, R() < 0.5 ? 0.17 + R() * 0.07 : 0.24 + R() * 0.08);
    }
  }
  scatter(16, 3.4, 13, (x, z) => !inLane(x, z) && room(x, z, 1), (x, z) => put(low, 'Fern_1', x, z, 0.14 + R() * 0.12));
  scatter(26, GROVE.low, 11, (x, z) => room(x, z, 0.9), (x, z) => put(low, 'Clover_1', x, z, 0.3 + R() * 0.25));
  scatter(30, GROVE.low + 0.3, 13, (x, z) => room(x, z, 0.8), (x, z) => put(low, R() < 0.55 ? 'Grass_Wispy_Short' : 'Grass_Common_Short', x, z, 0.2 + R() * 0.14));
  scatter(18, 4.4, 15, (x, z) => !inLane(x, z) && room(x, z, 0.8), (x, z) => put(low, 'Grass_Common_Tall', x, z, 0.24 + R() * 0.16));
  // las setas que lucen: corros al pie de los árboles de alrededor, del lado que ves
  const glows: GroveLayout['glows'] = [];
  for (const t of near.slice(0, 12).filter((p) => p.z < 3).slice(0, 8)) {
    const r = Math.hypot(t.x, t.z), ux = -t.x / r, uz = -t.z / r, side = R() < 0.5 ? -1 : 1, x = t.x + ux * 1.15 - uz * side * 0.5, z = t.z + uz * 1.15 + ux * side * 0.5, n = 2 + Math.floor(R() * 2);
    if (Math.hypot(x, z) < 3.6 || inLane(x, z)) continue;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R(), d = 0.14 + R() * 0.14;
      put(low, 'Mushroom_Common', x + Math.sin(a) * d, z + Math.cos(a) * d, i ? 0.3 + R() * 0.2 : 0.6 + R() * 0.25);
    }
    glows.push({ x, y: groveH(x, z, seed) + 0.17, z, s: 0.85 + R() * 0.3 });
  }
  // los rayos de luna, a los lados de la abertura y al borde del claro
  const shafts: Shaft[] = [];
  scatter(5, 5, 12.5, (x, z) => z < -1.5 && Math.abs(x) < 7.5 && Math.abs(x + 0.09 * -z) > 1.6 && shafts.every((s) => Math.hypot(s.x - x, s.z - z) > 2.4), (x, z) => shafts.push({ x, z, w: 0.7 + R() * 0.7, ph: R() }));
  // la bruma baja: jirones largos entre los árboles, más cuanto más lejos
  const wisps: Wisp[] = [];
  scatter(18, 6, 21, (x, z) => wisps.every((s) => Math.hypot(s.x - x, s.z - z) > 3.2), (x, z, r) => {
    const h = 1 + R() * 0.7 + r * 0.03;
    wisps.push({ x, y: groveH(x, z, seed) + h * 0.32, z, w: 5 + R() * 3.5 + r * 0.12, h, ph: R() });
  });
  return { near, far, low, shafts, wisps, glows };
}

// el ruido del suelo (0 a 1), suave: de una tabla (con cuentas de senos, el mapa tardaba cinco veces más)
const DICE = new Float32Array(256), TURN = new Uint8Array(256);
{
  const R = rng(1913);
  for (let i = 0; i < 256; i++) {
    DICE[i] = R();
    TURN[i] = Math.floor(R() * 256);
  }
}
function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), u = ease(x - ix), v = ease(y - iy), p = TURN[iy & 255], q = TURN[(iy + 1) & 255];
  const a = DICE[(ix + p) & 255], b = DICE[(ix + 1 + p) & 255], c = DICE[(ix + q) & 255], d = DICE[(ix + 1 + q) & 255];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Tres tamaños de ese ruido, cada uno girado (si no, se le ven los cuadros). */
const cloudy = (x: number, y: number): number => 0.54 * noise(x, y) + 0.29 * noise(1.64 * x + 1.27 * y + 5.2, 1.64 * y - 1.27 * x + 1.3) + 0.17 * noise(1.1 * x + 4.1 * y + 8.7, 1.1 * y - 4.1 * x + 3.9);

/** Lo que pisa cada cosa (m, a escala 1): su sombra en el suelo. */
const FOOT: Readonly<Record<string, readonly [number, number]>> = {
  Rock_Medium_1: [1.9, 0.75], Rock_Medium_2: [1.8, 0.75], Rock_Medium_3: [2, 0.75], Bush_Common: [1.3, 0.7], Fern_1: [3.4, 0.45], Plant_1_Big: [1.3, 0.45], Mushroom_Common: [0.5, 0.5], Clover_1: [0.6, 0.3],
};

/**
 * El mapa del suelo, en `n` × `n` puntos (`GROVE.span` m de lado, contigo en el centro; la fila 0, la de z más pequeña): en rojo, la luz
 * de luna que llega (por el claro y su abertura; bajo los árboles, a manchas, y en los rayos); en verde, la sombra de contacto de cada
 * tronco, mata y roca (255, ninguna); en azul, el musgo (al pie de los árboles y a rodales), y en alfa, lo que alumbran las setas.
 * Se hace a trozos (`step`, hasta que diga que sí): de una vez, en el menú, la imagen daba un tirón.
 */
export class GroveMap {
  readonly out: Uint8Array;
  private readonly light: Float32Array;
  private readonly dark: Float32Array;
  private readonly moss: Float32Array;
  private readonly glow: Float32Array;
  private readonly leaf: Float32Array;
  private readonly o: number;
  private row = 0;
  private pass = 0;

  constructor(private readonly L: GroveLayout, seed: number, private readonly n: number = GROVE.map) {
    const k = n * n;
    this.out = new Uint8Array(4 * k);
    this.light = new Float32Array(k);
    this.dark = new Float32Array(k).fill(1);
    this.moss = new Float32Array(k);
    this.glow = new Float32Array(k);
    this.leaf = new Float32Array(k);
    this.o = (seed % 991) * 0.731;
  }
  private at(i: number): number {
    return ((i + 0.5) / this.n - 0.5) * GROVE.span;
  }
  /** Recorre los puntos a menos de r m de (x, z). */
  private around(x: number, z: number, r: number, fn: (k: number, d: number) => void): void {
    const n = this.n, cell = (v: number): number => Math.floor((v / GROVE.span + 0.5) * n);
    for (let j = Math.max(0, cell(z - r)); j <= Math.min(n - 1, cell(z + r)); j++)
      for (let i = Math.max(0, cell(x - r)); i <= Math.min(n - 1, cell(x + r)); i++) {
        const d = Math.hypot(this.at(i) - x, this.at(j) - z);
        if (d < r) fn(j * n + i, d);
      }
  }

  /** Un trozo más (`rows` filas). Devuelve si ya está. */
  step(rows = 64): boolean {
    if (this.pass > 2) return true;
    if (this.pass === 1) {
      this.shades();
      this.pass++;
      return false;
    }
    const to = Math.min(this.n, this.row + rows);
    for (let j = this.row; j < to; j++) this.pass ? this.finish(j) : this.moon(j);
    this.row = to < this.n ? to : 0;
    if (!this.row) this.pass++;
    return this.pass > 2;
  }

  // la luna entra por el claro y por su abertura; bajo los árboles, casi nada (`leaf`, el dibujo de las hojas)
  private moon(j: number): void {
    const { n, o } = this, z = this.at(j), d = -z;
    for (let i = 0; i < n; i++) {
      const k = j * n + i, x = this.at(i), r = Math.hypot(x, z), off = Math.abs(x + 0.09 * d) - (2.2 + 0.09 * d);
      const gap = Math.max(1 - ease(clamp01((r - 4.2) / 4.5)), d > 0 ? (1 - ease(clamp01(off / 2.4))) * (1 - ease(clamp01((d - 14) / 12))) : 0);
      this.leaf[k] = cloudy(x * 0.62 + o, z * 0.62 - o);
      this.light[k] = 0.1 + 0.9 * gap;
    }
  }
  // lo que hace sombra y lo que luce
  private shades(): void {
    const { L, light, dark, moss, glow, leaf } = this;
    for (const t of [...L.near, ...L.far]) {
      // la sombra de la copa, hacia el lado contrario a la luna
      const [h, r] = CROWNS[t.n], sx = t.x - (MOON.x / MOON.y) * h * t.s, sz = t.z - (MOON.z / MOON.y) * h * t.s, rr = r * t.s * 1.25;
      this.around(sx, sz, rr * 1.25, (k, d) => (light[k] *= 1 - 0.9 * ease(clamp01((1.12 - d / rr - 0.9 * (leaf[k] - 0.5)) * 2.2))));
      // la del tronco: larga y estrecha, hasta la copa
      const len = Math.hypot(sx - t.x, sz - t.z), steps = Math.ceil(len / 0.35), tr = 0.34 * t.s;
      for (let s = 0; s <= steps; s++) this.around(t.x + ((sx - t.x) * s) / steps, t.z + ((sz - t.z) * s) / steps, tr, (k, d) => (light[k] = Math.min(light[k], 0.25 + 0.75 * (d / tr) ** 2)));
      this.around(t.x, t.z, 1.5 * t.s, (k, d) => {
        dark[k] *= 1 - 0.8 * Math.exp(-((d / (0.62 * t.s)) ** 2));
        moss[k] = Math.max(moss[k], ease(clamp01(1.35 - d / (1.1 * t.s))));
      });
    }
    for (const p of L.low) {
      const F = FOOT[p.n];
      if (F) this.around(p.x, p.z, F[0] * p.s * 1.2, (k, d) => (dark[k] *= 1 - F[1] * ease(clamp01(1.2 - d / (F[0] * p.s)))));
    }
    for (const g of L.glows) this.around(g.x, g.z, 1.1, (k, d) => (glow[k] = Math.max(glow[k], ease(1 - d / 1.1))));
  }
  // las manchas sueltas entre las hojas (en lo oscuro, claros de luna; en lo claro, sombras de rama), los rayos y el musgo a rodales
  private finish(j: number): void {
    const { n, o, light, moss, out, L } = this, z = this.at(j);
    for (let i = 0; i < n; i++) {
      const k = j * n + i, x = this.at(i), f = cloudy(x * 0.8 - o, z * 0.8 + o);
      let l = light[k] * (0.55 + 0.45 * ease(clamp01((f - 0.32) * 3.6))) + (1 - light[k]) * 0.7 * ease(clamp01((f - 0.6) * 6));
      for (const s of L.shafts) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < 1.6 * s.w) l = Math.max(l, ease(clamp01(1.5 - (1.5 * d) / (1.6 * s.w) - 0.5 * (this.leaf[k] - 0.5))));
      }
      out[4 * k] = Math.round(255 * clamp01(l));
      out[4 * k + 1] = Math.round(255 * clamp01(this.dark[k]));
      out[4 * k + 2] = Math.round(255 * clamp01(Math.max(moss[k], 0.9 * clamp01((cloudy(x * 0.3 + 9 + o, z * 0.3) - 0.36) * 3))));
      out[4 * k + 3] = Math.round(255 * clamp01(this.glow[k]));
    }
  }
}
/** El mapa entero, de una vez. */
export function groveMap(L: GroveLayout, seed: number, n: number = GROVE.map): Uint8Array {
  const M = new GroveMap(L, seed, n);
  while (!M.step(n));
  return M.out;
}

/** El embudo del remolino: el radio de su garganta (con la boca de radio 1), lo hondo que es y lo que mide la boca abierta (m). */
export const FUNNEL = { rmin: 0.07, d: 1.3, r0: 1.15 } as const;
/** Su perfil (radio 1 en la boca): baja como un cono y se precipita en la garganta. */
export const funnelY = (r: number): number => -FUNNEL.d * ((1 - r) * 0.35 + (0.65 * (1 / Math.max(r, FUNNEL.rmin) - 1)) / (1 / FUNNEL.rmin - 1));

/** La boca, en el suelo: el borde es irregular (tierra comida por el agua), algo por dentro del embudo y a su altura (`lipR`, el radio con
 * la boca de radio 1; lo mismo, en el sombreador del suelo: `LIP_GLSL`). Nunca pasa de 1: ahí acaba el embudo, y asomaría su canto. */
export const lipR = (a: number): number => 0.89 * (1 + 0.04 * Math.sin(3 * a + 1) + 0.032 * Math.sin(7 * a + 2.4) + 0.022 * Math.sin(13 * a) + 0.016 * Math.sin(23 * a + 0.6));
export const LIP_GLSL = /* glsl */ `
float lipR(float a) { return 0.89 * (1.0 + 0.04 * sin(3.0 * a + 1.0) + 0.032 * sin(7.0 * a + 2.4) + 0.022 * sin(13.0 * a) + 0.016 * sin(23.0 * a + 0.6)); }
float funnelY(float r) { return ${(-FUNNEL.d).toFixed(2)} * ((1.0 - r) * 0.35 + 0.65 * (1.0 / max(r, ${FUNNEL.rmin.toFixed(3)}) - 1.0) / ${(1 / FUNNEL.rmin - 1).toFixed(4)}); }
`;

/** Lo que el suelo del borde se separa del embudo (m), para que no se peleen por verse. */
export const LIP_GAP = 0.004;
/** Los corros del suelo, desde el centro (m): el primero es el borde de la boca del remolino (cerrada, un punto) y el segundo, el canto del
 * embudo. */
export const RINGS: readonly number[] = [0, 0.3, 2.4, 4, 5.6, 7, 8.6, 10.4, 12.6, 15.2, 18.4, 22.4, 27.5, 34, 44];
export const SPOKES = 80;

/** La malla del suelo: `pos` y `nor` (tres por vértice), `rim` (1, el borde de la boca; 0,5, el canto del embudo; 0, lo demás) y sus triángulos. Los
 * dos primeros corros los coloca el sombreador, que sabe dónde está la boca y lo que mide (en `pos`, solo hacia dónde queda cada punto):
 * la malla no se rehace. */
export function groveGround(seed: number): { pos: Float32Array; nor: Float32Array; rim: Float32Array; idx: Uint16Array } {
  const nr = RINGS.length, n = nr * (SPOKES + 1), pos = new Float32Array(3 * n), nor = new Float32Array(3 * n), rim = new Float32Array(n), idx = new Uint16Array(6 * (nr - 1) * SPOKES), e = 0.15;
  for (let j = 0, k = 0; j < nr; j++)
    for (let i = 0; i <= SPOKES; i++, k++) {
      const a = (i / SPOKES) * TAU, r = j < 2 ? 1 : RINGS[j], x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos.set([x, groveH(x, z, seed), z], 3 * k);
      const dx = (groveH(x + e, z, seed) - groveH(x - e, z, seed)) / (2 * e), dz = (groveH(x, z + e, seed) - groveH(x, z - e, seed)) / (2 * e), l = Math.hypot(dx, 1, dz);
      nor.set([-dx / l, 1 / l, -dz / l], 3 * k);
      rim[k] = j === 0 ? 1 : j === 1 ? 0.5 : 0;
    }
  for (let j = 0, t = 0; j < nr - 1; j++)
    for (let i = 0; i < SPOKES; i++) {
      const A = j * (SPOKES + 1) + i, B = A + SPOKES + 1;
      idx.set([A, A + 1, B, B, A + 1, B + 1], t);
      t += 6;
    }
  return { pos, nor, rim, idx };
}
