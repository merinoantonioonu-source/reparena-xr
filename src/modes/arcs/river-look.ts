/**
 * Los rápidos del río (elegida por el usuario la propuesta A para dar sentido a los abdominales: «bajas un río del bosque en una
 * balsa…»): el río, sus orillas con su bosque y la balsa bajo ti, y los retos de los abdominales con piezas de los kits (nada
 * de crear elementos de cero):
 *
 * - **la viga** es un **puente de piedra** largo, de orilla a orilla (túmbate y aguanta debajo todo su largo; pedido del
 *   usuario: los troncos «no tienen mucho sentido»);
 * - **la ola** es una **fruta** a la altura de la cabeza incorporada (incorpórate y cómetela);
 * - **la liana** va de orilla a orilla, colgando, con **hormigas** rojo oscuro que corren por ella (la cabeza, por encima:
 *   apoyado en las manos detrás de la cadera; no hay liana ni hormigas en los kits: hechas aquí, pedidas por el usuario);
 * - **el oblicuo** es un **paso entre rocas**: peñas con un hueco a un lado (inclínate hacia él);
 * - **el túnel** es **una cascada**: una losa de roca por encima, cortinas de agua a los lados y troncos abajo (medio tumbado);
 * - **los toques**, **frutas que saltan del agua** (no hay modelo de pez: se cambió el elemento, regla del usuario);
 * - y, tras el jefe del final de cada oleada, **una gran cascada** cayendo de un risco.
 *
 * Las orillas: irregulares, como las de un río de verdad (pedido del usuario; `bankX`, river-bank.ts), con su ribazo de barro
 * que baja al agua y un trozo de bosque que se repite siguiéndolas (árboles, arbustos, rocas, hierba y flores del kit de
 * naturaleza), todo con instancias y quieto: lo que corre es el grupo entero (y se recoloca un trozo atrás al pasar uno). El
 * agua y las cascadas, con su sombreador (river-water.ts). **La balsa**, de troncos atados, quieta bajo ti (pedido del
 * usuario: la de antes «se hunde y desaparece»): cada abdominal es una palada que la empuja río abajo (el río corre más un
 * momento, cabecea y salpica a los lados). Hecho una vez y reutilizado.
 */
import { BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, TubeGeometry, Vector3, type DataTexture, type Material, type Object3D, type ShaderMaterial } from '@iwsdk/core';
import { groundTexture, kitParts } from '../../env/scenery.js';
import { asFigure } from '../../style/comic.js';
import { asLand, matte } from '../../style/daylight.js';
import { HOOKS } from '../../core/state.js';
import { layPole, put, putTop, rockFit, standPole, type Put } from '../trek/plat/pieces.js';
import { groundLook } from '../trek/ground-look.js';
import { BANK_MAX, bankX, bankY, RIVER } from './river-bank.js';
import { fallMaterial, RiverWater, sharedWaterTexture } from './river-water.js';

export { RIVER };

/** La balsa: cuántos troncos, lo gruesos que son (× el poste del muelle), lo que los separa (m: el poste es más fino que su
 * caja, así quedan juntos), de dónde a dónde va a lo largo (m: tu cabeza tumbada, en 0; tus pies, hacia −z) y su cara de
 * arriba (m: a ras del suelo de la sala). */
export const RAFT = { logs: 8, th: 1, gap: 0.2, z0: 0.7, z1: -2.4, top: 0.0 } as const;
/** El medio ancho de la balsa (m). */
export const RAFT_HW = (RAFT.logs * RAFT.gap) / 2;
/** La palada: lo que corre de más el río al remar (m/s), lo que tarda en apagarse (s) y lo que sube la proa como mucho (rad). */
const SURGE = { v: 1.6, tau: 0.7, prow: 0.075 } as const;
/** Dónde pone los pies el jefe en su roca (m: a un lado y hacia atrás). */
const FEET = [[-0.5, -0.1], [0.5, -0.1], [0, 0], [-0.5, 0.2], [0.5, 0.2]] as const;
/** La liana: de orilla a orilla (medio largo, m), lo que sube hasta sus árboles (m), su grosor (m) y las hormigas de cada una. */
export const LIANA = { half: BANK_MAX + 1.2, up: 1.8, r: 0.035, ants: 44 } as const;
/** La altura de la liana a un lado `x` (m sobre su punto más bajo). */
export const lianaAt = (x: number): number => LIANA.up * (x / LIANA.half) ** 2;

/** Una hormiga (unos 5 cm, para verla: tres bolas —cabeza, tórax y abdomen— a lo largo de x, con su base en y = 0). */
function antGeo(): BufferGeometry {
  const parts: [number, number, number, number][] = [[0.019, 0.011, 0.012, 0.011], [0, 0.009, 0.011, 0.009], [-0.024, 0.015, 0.013, 0.014]];
  const P: number[] = [], N: number[] = [], I: number[] = [];
  for (const [x, rx, ry, rz] of parts) {
    const g = new SphereGeometry(1, 8, 6), pos = g.getAttribute('position'), nor = g.getAttribute('normal'), idx = g.getIndex()!, o = P.length / 3;
    for (let i = 0; i < pos.count; i++) {
      P.push(x + pos.getX(i) * rx, ry + pos.getY(i) * ry, pos.getZ(i) * rz);
      N.push(nor.getX(i), nor.getY(i), nor.getZ(i));
    }
    for (let i = 0; i < idx.count; i++) I.push(o + idx.getX(i));
    g.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}

/** Las hormigas de una liana: dónde va cada una (de −1 a 1 a lo largo), hacia dónde y a qué paso. */
export interface AntRun {
  im: InstancedMesh;
  u: Float32Array;
  dir: Float32Array;
  sp: Float32Array;
  ph: Float32Array;
  busy: boolean;
}

type KitName = 'nature' | 'island' | 'food';
const rnd = (s: number): (() => number) => () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);

/** Las piezas de un kit puestas como dice `P` (en el marco del río: x a un lado, y arriba, −z hacia delante), en `g`. Sin
 * instancias: para los retos, que son pocos (las mallas comparten las geometrías y los materiales del kit). `land`: es paisaje (la
 * balsa: de noche se oscurece con el río); un reto, no: se ve igual de bien a cualquier hora. */
export function putMeshes(P: Put, g: Group, land = false): boolean {
  const parts = kitParts(P.kit as KitName)?.[P.n];
  if (!parts) return false;
  const holder = new Group();
  holder.position.set(P.u, P.y, -P.ds);
  holder.rotation.set(P.rx, P.ry, P.rz, 'XYZ');
  holder.scale.set(P.sx, P.sy, P.sz);
  for (const p of parts) {
    const m = new Mesh(p.geo, land ? p.mat : asFigure(p.mat));
    m.castShadow = false;
    holder.add(m);
  }
  g.add(holder);
  return true;
}

/** Lo que mide el dibujo de la hierba (m) y cuántas veces cabe en el trozo que se repite. */
const GRASS_CELL = 4, GRASS_N = RIVER.tile / GRASS_CELL;
/** El terreno de un lado (`sd`): del barro de bajo el agua al ribazo, la hierba y las lomas (`bankY`), a lo largo del trozo que se
 * repite (de `z0` a `z1`); en cada vértice, cuánto es hierba (0, barro). */
const BANK_COLS: ReadonlyArray<readonly [out: number, y: number, grass: number]> = [[-0.45, RIVER.water - 0.14, 0], [0.12, RIVER.bank - 0.02, 0.12], [0.9, 0, 0.7], [2.2, 0, 1], [5, 0, 1], [9, 0, 1], [14, 0, 1], [20, 0, 1], [28, 0, 1], [38, 0, 1], [52, 0, 1]];
function bankStrip(sd: number, z0: number, z1: number): BufferGeometry {
  const step = 0.8, rows = Math.round((z0 - z1) / step) + 1, P: number[] = [], G: number[] = [], T: number[] = [], I: number[] = [];
  for (let r = 0; r < rows; r++) {
    const z = z0 - r * step, e = bankX(z, sd);
    for (const [out, y, k] of BANK_COLS) {
      const x = sd * (e + out);
      P.push(x, out > 0.5 ? RIVER.bank + bankY(z, sd, out) : y, z);
      G.push(k);
      T.push(x / GRASS_CELL, z / GRASS_CELL);
    }
  }
  const W = BANK_COLS.length;
  for (let r = 0; r < rows - 1; r++)
    for (let i = 0; i < W - 1; i++) {
      const a = r * W + i, b = a + 1, d = a + W, e = d + 1;
      if (sd > 0) I.push(a, d, b, b, d, e);
      else I.push(a, b, d, b, e, d);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new Float32BufferAttribute(T, 2));
  g.setAttribute('aBank', new Float32BufferAttribute(G, 1));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** Lo que en el kit viene gigante (un helecho de 9 m, una mata de 4), a su tamaño. */
const LOW_K: Record<string, number> = { Fern_1: 0.42, Plant_1_Big: 0.42, Flower_3_Group: 0.4, Grass_Common_Tall: 0.7 };

export class RiverScene {
  readonly root = new Group();
  /** Lo que corre: las orillas con su bosque (el agua corre por su dibujo). */
  private readonly banks = new Group();
  private water: RiverWater | null = null;
  private readonly raft = new Group();
  private built = false;
  private scroll = 0;
  /** La palada: lo que corre de más ahora (m/s) y la de antes (para notar la nueva). */
  private surge = 0;
  private lastStroke = 0;
  private readonly tex: DataTexture;
  /** El material de las cascadas (compartido: lo que corre es su reloj). */
  readonly fallMat: ShaderMaterial;
  private readonly m4 = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler(0, 0, 0, 'XYZ');
  private readonly v = new Vector3();
  private readonly s = new Vector3();
  /** Lo que sube la proa ahora (rad) y la fuerza de la palada que empuja (0 a 1). */
  private prow = 0;
  /** La liana (una forma para todas: se sube a su altura) y su material; las hormigas, dos tandas que se reutilizan. */
  private lianaGeo: TubeGeometry | null = null;
  private lianaMat: MeshStandardMaterial | null = null;
  private readonly ants: AntRun[] = [];
  /** La liana recta de la peña larga (1 m: se estira a su largo), apagada (se ve bien: es donde va la mano) y agarrada. */
  private readonly ropeGeo = new CylinderGeometry(0.022, 0.022, 1, 7, 1, true);
  private readonly ropeMat = new MeshStandardMaterial({ color: 0xa6c24a, emissive: 0x3c4a10, roughness: 0.9, metalness: 0 });
  private readonly ropeLit = new MeshStandardMaterial({ color: 0x5fe3cc, emissive: 0x138a78, roughness: 0.6, metalness: 0 });
  private readonly antQ = new Quaternion();
  private readonly antE = new Euler();

  constructor() {
    this.root.name = 'rio';
    this.root.visible = false;
    this.root.add(this.banks);
    this.tex = sharedWaterTexture();
    this.fallMat = fallMaterial(this.tex);
  }

  /** ¿Ya están los kits? (el bosque de las orillas, la balsa y los retos con sus piezas) */
  get ready(): boolean {
    return this.built;
  }

  /** Lo monta la primera vez que están los kits (¿listo?). */
  build(): boolean {
    if (this.built) return true;
    const nat = kitParts('nature'), isl = kitParts('island');
    if (!nat || !isl || !kitParts('food')) return false;
    this.built = true;
    // el agua: de orilla a orilla (lo más ancho que llegan), con su sombreador
    this.water = new RiverWater((BANK_MAX + 1) * 2, 230, -80, this.tex);
    this.root.add(this.water.mesh);
    // las orillas: el ribazo de barro y la hierba de cada lado, irregulares; corren con el bosque (se repiten cada trozo)
    const grass = groundTexture('nature');
    grass.repeat.set(1, 1);
    const bankMat = matte(asLand(new MeshStandardMaterial({ map: grass, roughness: 1, metalness: 0, side: DoubleSide })));
    groundLook(bankMat, false, undefined, GRASS_N); // (la hierba del bosque de Combate, con barro junto al agua)
    for (const sd of [-1, 1]) {
      const m = new Mesh(bankStrip(sd, 2 * RIVER.tile, -4 * RIVER.tile), bankMat);
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.userData.noInk = true;
      this.banks.add(m);
    }
    // el bosque de un trozo de orilla, repetido tres veces a lo largo (lo que corre es el grupo entero)
    const L = RIVER.tile, list: Put[] = [], far: Put[] = [];
    const TREES = ['CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_2', 'Pine_4', 'Pine_5'];
    const LOW = ['Bush_Common', 'Bush_Common_Flowers', 'Fern_1', 'Plant_1_Big', 'Plant_7_Big', 'Grass_Common_Tall', 'Grass_Wispy_Tall', 'Flower_3_Group'];
    const ROCKS = ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'], FAR_TREES = ['Pine_2', 'Pine_4', 'CommonTree_4', 'Pine_5', 'CommonTree_3'];
    // (tres trozos: de 120 m por delante a 40 por detrás; tan ligero como el bosque de Combate, regla del usuario; cada cosa,
    // a su distancia de la orilla de ese sitio)
    for (let k = -2; k <= 0; k++) {
      const R2 = rnd(11); // (cada trozo, igual: así el bosque se repite sin costuras)
      const at = (z: number): number => z + k * L;
      for (let i = 0; i < 12; i++) {
        const sd = R2() < 0.5 ? -1 : 1, s = 0.75 + R2() * 0.45, z = at(-R2() * L);
        const n = TREES[Math.floor(R2() * TREES.length)], out = 3 + R2() * 14;
        list.push(put('nature', n, -z, sd * (bankX(z, sd) + out), RIVER.bank + bankY(z, sd, out) - 0.03 - 0.01 * out, { ry: R2() * 6.28, sx: s, sy: s, sz: s }));
      }
      for (let i = 0; i < 16; i++) {
        const sd = R2() < 0.5 ? -1 : 1, s = 0.5 + R2() * 0.5, z = at(-R2() * L);
        const n = LOW[Math.floor(R2() * LOW.length)], out = 1 + R2() * 6, k = s * (LOW_K[n] ?? 1);
        list.push(put('nature', n, -z, sd * (bankX(z, sd) + out), RIVER.bank + bankY(z, sd, out) - 0.01 - 0.01 * out, { ry: R2() * 6.28, sx: k, sy: k, sz: k }));
      }
      // (rocas en la orilla, medio en el agua: los rápidos)
      for (let i = 0; i < 5; i++) {
        const sd = R2() < 0.5 ? -1 : 1, s = 0.3 + R2() * 0.35, z = at(-R2() * L);
        list.push(put('nature', ROCKS[Math.floor(R2() * ROCKS.length)], -z, sd * (bankX(z, sd) - 0.3 + R2() * 0.8), RIVER.water - 0.25, { ry: R2() * 6.28, sx: s, sy: s * 0.7, sz: s }));
      }
    }
    this.instance(list);
    // en las lomas, el bosque de detrás (con los modelos ligeros: están lejos): el río va por un bosque, no por un prado
    for (let k = -2; k <= 0; k++) {
      const R3 = rnd(23);
      for (let i = 0; i < 16; i++) {
        const sd = i % 2 ? 1 : -1, s = 0.95 + R3() * 0.6, z = -((i + R3()) / 16) * L, out = 20 + R3() * 24, n = FAR_TREES[Math.floor(R3() * FAR_TREES.length)];
        far.push(put('nature', n, -(z + k * L), sd * (bankX(z, sd) + out), RIVER.bank + bankY(z, sd, out) - 0.35, { ry: R3() * 6.28, sx: s, sy: s, sz: s }));
      }
    }
    this.instance(far, true);
    // la balsa: troncos (los postes del muelle) a lo largo, uno junto a otro, con su cara de arriba a ras del suelo de la sala
    // (medio hundidos en el agua) y dos travesaños debajo; quieta bajo ti
    const D = 0.366 * RAFT.th, len = RAFT.z0 - RAFT.z1, logs = new Group();
    logs.rotation.y = Math.PI / 2; // (el poste tumbado va a lo ancho: girado, a lo largo)
    logs.position.z = (RAFT.z0 + RAFT.z1) / 2;
    for (let i = 0; i < RAFT.logs; i++) {
      const u = (i - (RAFT.logs - 1) / 2) * RAFT.gap;
      putMeshes(layPole(-u, 0, RAFT.top - D, len - 0.15 * Math.abs(Math.sin(i * 2.3)), RAFT.th), logs, true);
    }
    this.raft.add(logs);
    for (const z of [RAFT.z0 - 0.35, RAFT.z1 + 0.35]) {
      const cross = new Group();
      putMeshes(layPole(-z, 0, RAFT.top - D - 0.1, RAFT_HW * 2 + 0.25, 0.5), cross, true);
      this.raft.add(cross);
    }
    this.root.add(this.raft);
    this.water.raft(0, (RAFT.z0 + RAFT.z1) / 2, RAFT_HW, len / 2);
    // la liana (colgando de orilla a orilla, más baja en el centro) y las hormigas
    const pts: Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const x = -LIANA.half + (2 * LIANA.half * i) / 24;
      pts.push(new Vector3(x, lianaAt(x), 0.02 * Math.sin(i * 1.7)));
    }
    this.lianaGeo = new TubeGeometry(new CatmullRomCurve3(pts), 96, LIANA.r, 6, false);
    this.lianaMat = new MeshStandardMaterial({ color: 0x5b6b2a, roughness: 0.95, metalness: 0 });
    const ag = antGeo(), am = new MeshStandardMaterial({ color: 0x5a0d0a, roughness: 0.45, metalness: 0.1 });
    for (let k = 0; k < 2; k++) {
      const im = new InstancedMesh(ag, am, LIANA.ants);
      im.frustumCulled = false;
      im.userData.noInk = true;
      const R3 = rnd(97 + k), n = LIANA.ants, A: AntRun = { im, u: new Float32Array(n), dir: new Float32Array(n), sp: new Float32Array(n), ph: new Float32Array(n), busy: false };
      for (let i = 0; i < n; i++) {
        // (más en el centro, por donde pasas)
        A.u[i] = (R3() * 2 - 1) * (0.25 + 0.75 * R3());
        A.dir[i] = R3() < 0.5 ? -1 : 1;
        A.sp[i] = 0.04 + R3() * 0.04;
        A.ph[i] = R3() * 6.28;
      }
      this.ants.push(A);
    }
    void isl;
    return true;
  }

  /** El bosque de las orillas, con instancias: un modelo, una malla por pieza con todas sus copias (`light`: los modelos de lejos). */
  private instance(list: Put[], light = false): void {
    const by = new Map<string, Put[]>();
    for (const P of list) {
      const key = `${P.kit}:${P.n}`;
      if (!by.has(key)) by.set(key, []);
      by.get(key)!.push(P);
    }
    for (const [key, puts] of by) {
      const [kit, n] = key.split(':') as [KitName, string], parts = kitParts(kit)?.[n];
      if (!parts) continue;
      for (const p of parts) {
        const im = new InstancedMesh((light && p.far) || p.geo, p.mat as Material, puts.length);
        puts.forEach((P, i) => {
          this.e.set(P.rx, P.ry, P.rz);
          this.q.setFromEuler(this.e);
          this.m4.compose(this.v.set(P.u, P.y, -P.ds), this.q, this.s.set(P.sx, P.sy, P.sz));
          im.setMatrixAt(i, this.m4);
        });
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        this.banks.add(im);
      }
    }
  }

  /** Cada fotograma: si se ve, lo que corre (m/s), el reloj, dónde estás, el color del tramo de la racha y la palada (0 a 1:
   * mientras subes, la fuerza con que subes; pedido del usuario: «la remada debe notarse más y no al bajar, sino al subir… la
   * barca elevará ligeramente su proa en función de la fuerza de la flexión»). */
  update(on: boolean, v: number, dt: number, t: number, eye: Vector3, tint: number, stroke: number): void {
    this.root.visible = on && this.built;
    if (!this.root.visible) return;
    // la palada: al empezar a subir, salpica a los lados de la balsa; mientras subes, el río corre más y la proa se levanta,
    // tanto como la fuerza (al acabar, baja suave)
    if (stroke > 0.05 && this.lastStroke <= 0.05) for (const sd of [-1, 1]) HOOKS.sparks(this.v.set(sd * (RAFT_HW + 0.1), RIVER.water + 0.05, -0.6), 10 + Math.round(20 * stroke), 0xd8f2ff);
    this.lastStroke = stroke;
    this.surge = Math.max(this.surge * Math.exp(-dt / SURGE.tau), stroke);
    this.prow += (SURGE.prow * stroke - this.prow) * Math.min(1, dt * (stroke > this.prow / SURGE.prow ? 9 : 2.2));
    const run = v + SURGE.v * this.surge;
    this.scroll = (this.scroll + run * dt) % RIVER.tile;
    this.banks.position.z = this.scroll;
    this.water!.update(run, dt, this.scroll, this.surge, tint);
    this.fallMat.uniforms.uT.value = t;
    // la balsa, quieta bajo ti: se mece y, al remar, cabecea (la proa arriba) y se hunde un poco
    this.raft.position.set(0, 0.008 * Math.sin(t * 1.3) - 0.02 * this.surge, 0);
    this.raft.rotation.set(0.012 * Math.sin(t * 1.1) + this.prow, 0, 0.012 * Math.sin(t * 0.9));
    void eye;
  }

  // ---------------------------------------------------------------- los retos, con sus piezas

  /** El puente de piedra: una losa de roca de orilla a orilla con su cara de abajo en `barY`, a lo largo de `len` (de `z` hacia
   * atrás), sobre dos estribos de roca en las orillas y un pretil a cada lado. */
  bridge(barY: number, len: number, g: Group): void {
    const half = BANK_MAX + 0.8;
    putMeshes(rockFit('nature', 'Rock_Medium_3', -half, half, barY, barY + 0.55, -0.1, len + 0.1), g);
    for (const s of [0.05, len - 0.25]) putMeshes(rockFit('nature', 'Rock_Medium_1', -half + 0.6, half - 0.6, barY + 0.45, barY + 0.75, s, s + 0.2), g);
    for (const sd of [-1, 1]) putMeshes(rockFit('nature', 'Rock_Medium_3', sd * (BANK_MAX - 0.3) - 1.1, sd * (BANK_MAX - 0.3) + 1.1, RIVER.water - 0.3, barY + 0.05, -0.3, len + 0.3, sd > 0), g);
  }

  /** La liana con su punto más bajo en `y` (su lado de arriba: la cabeza tiene que pasar por encima) y sus hormigas, que corren
   * por ella. Devuelve las hormigas (para moverlas: `ants`) o null si las dos tandas están ocupadas. */
  liana(y: number, g: Group): AntRun | null {
    if (!this.lianaGeo || !this.lianaMat) return null;
    const m = new Mesh(this.lianaGeo, this.lianaMat);
    m.position.y = y - LIANA.r;
    g.add(m);
    // (sus hojas: unos helechos colgando, cogidos a ella)
    for (const x of [-2.6, -1.4, 1.5, 2.8]) putMeshes(put('nature', 'Fern_1', 0, x, y + lianaAt(x) - LIANA.r, { rx: Math.PI, sx: 0.12, sy: 0.16, sz: 0.12 }), g);
    const A = this.ants.find((a) => !a.busy) ?? null;
    if (A) {
      A.busy = true;
      A.im.position.y = y;
      g.add(A.im);
    }
    return A;
  }

  /** Suelta las hormigas de una liana que ya ha pasado. */
  freeAnts(A: AntRun): void {
    A.busy = false;
    A.im.parent?.remove(A.im);
  }

  /** Las hormigas corren afanosas por la liana, de un lado a otro, con su meneo (`t`, el reloj). */
  stepAnts(A: AntRun, dt: number, t: number): void {
    const n = A.u.length;
    for (let i = 0; i < n; i++) {
      let u = A.u[i] + A.dir[i] * A.sp[i] * dt * (0.6 + 0.4 * Math.abs(Math.sin(t * 7 + A.ph[i]))); // (a tirones)
      if (u > 1 || u < -1) {
        A.dir[i] = -A.dir[i];
        u = Math.max(-1, Math.min(1, u));
      }
      A.u[i] = u;
      const x = u * LIANA.half, slope = (2 * LIANA.up * x) / (LIANA.half * LIANA.half);
      // (encima de la liana, algunas por un lado: van en fila y se cruzan)
      const side = ((i % 3) - 1) * 0.018;
      this.antE.set(0, A.dir[i] > 0 ? 0 : Math.PI, Math.atan(slope) * A.dir[i] + 0.15 * Math.sin(t * 19 + A.ph[i]));
      this.antQ.setFromEuler(this.antE);
      this.m4.compose(this.v.set(x, lianaAt(x) - 0.004, side + 0.006 * Math.sin(t * 13 + A.ph[i])), this.antQ, this.s.set(1, 1, 1));
      A.im.setMatrixAt(i, this.m4);
    }
    A.im.instanceMatrix.needsUpdate = true;
  }

  /** El tronco que rueda, flotando, con su lomo a `topY` (los de la cascada): devuelve lo que gira (rodando hacia ti). */
  log(topY: number, g: Group, z = 0): Group {
    const D = 0.366, bottom = RIVER.water + 0.02, th = Math.max(0.7, (topY - bottom) / D), r = (D * th) / 2;
    const roll = new Group(), inner = new Group();
    // (gira alrededor de su eje: el grupo, en su centro; el tronco, desplazado lo que le toca)
    roll.position.set(0, bottom + r, -z);
    inner.position.set(0, -(bottom + r), 0);
    putMeshes(layPole(0, 0, bottom, 3.6, th), inner);
    roll.add(inner);
    roll.userData.r = r;
    g.add(roll);
    return roll;
  }

  /** El paso entre rocas: peñas que cierran el río salvo un hueco (centrado en `gx`, de ancho `gw`) y, bajo el hueco, una roca
   * hasta `sillY` (tumbado no se pasa). */
  rocks(gx: number, gw: number, sillY: number, g: Group): void {
    const half = BANK_MAX + 0.5, a = gx - gw / 2, b = gx + gw / 2, y0 = RIVER.water - 0.3;
    if (a > -half + 0.2) putMeshes(rockFit('nature', 'Rock_Medium_1', -half, a, y0, 1.7, -0.5, 0.5), g);
    if (b < half - 0.2) putMeshes(rockFit('nature', 'Rock_Medium_3', b, half, y0, 1.7, -0.5, 0.5, true), g);
    putMeshes(rockFit('nature', 'Rock_Medium_1', a, b, y0, sillY, -0.4, 0.4), g);
  }

  /** Una roca del zigzag: como el paso entre rocas, pero el hueco es una ventana, con otra roca por encima (de `loY` a `hiY`: se
   * pasa medio tumbado). */
  window(gx: number, gw: number, loY: number, hiY: number, g: Group): void {
    this.rocks(gx, gw, loY, g);
    putMeshes(rockFit('nature', 'Rock_Medium_3', gx - gw / 2 - 0.75, gx + gw / 2 + 0.75, hiY, hiY + 0.75, -0.55, 0.45, gx > 0), g);
  }

  /** La peña larga: una hilera de peñascos pegados, a lo largo de `len`, del borde `edge` del paso hacia la otra orilla (el paso, del
   * lado `sd`), con un escalón bajo de roca en el paso (`loY`) y, al otro lado de la cabeza, una liana atada a unos postes (en
   * `ropeX`, a `ropeY`) a la que se agarra la mano contraria. Devuelve la liana (se enciende al agarrarla: `lit`). */
  longRock(sd: number, edge: number, loY: number, len: number, ropeX: number, ropeY: number, g: Group): Mesh {
    const out = BANK_MAX + 0.5, n = Math.max(2, Math.round(len / 2.6)), st = len / n, y0 = RIVER.water - 0.3, H = [1.35, 1.6, 1.2, 1.5];
    const span = (a: number, b: number): [number, number] => (sd > 0 ? [a, b] : [-b, -a]);
    for (let i = 0; i < n; i++) {
      // (dos por tramo: la de al lado de tu cabeza y, detrás, la que llega a la orilla)
      const s0 = i * st - 0.45, s1 = (i + 1) * st + 0.45, [a, b] = span(edge - 2.2, edge), [c, d] = span(-out, edge - 1.5), [e, f] = span(edge - 0.1, edge + 0.75);
      putMeshes(rockFit('nature', i % 2 ? 'Rock_Medium_1' : 'Rock_Medium_3', a, b, y0, H[i % 4], s0, s1, (i >> 1) % 2 === 0), g);
      putMeshes(rockFit('nature', i % 2 ? 'Rock_Medium_3' : 'Rock_Medium_1', c, d, y0, H[(i + 2) % 4] + 0.3, s0, s1, i % 2 === 0), g);
      putMeshes(rockFit('nature', 'Rock_Medium_1', e, f, y0, loY, s0, s1, i % 2 === 0), g);
    }
    const P = Math.max(2, Math.round(len / 3.4) + 1);
    for (let i = 0; i < P; i++) putMeshes(standPole((len * i) / (P - 1), sd * (Math.abs(ropeX) + 0.1), y0, ropeY + 0.12 - y0, 0.55), g);
    const R = new Mesh(this.ropeGeo, this.ropeMat);
    R.rotation.x = -Math.PI / 2;
    R.scale.y = len;
    R.position.set(ropeX, ropeY, -len / 2);
    R.userData.noInk = true;
    g.add(R);
    return R;
  }

  /** La liana de la peña larga: encendida (agarrada) o no. */
  lit(R: Mesh, on: boolean): void {
    R.material = on ? this.ropeLit : this.ropeMat;
  }

  /** La cascada: una losa de roca por encima (su cara de abajo en `barY`) a lo largo de `len`, sobre dos pilares a las
   * orillas, cortinas de agua a cada lado y dos troncos abajo (su lomo a `lowY`). Devuelve los troncos (ruedan). */
  fall(barY: number, lowY: number, len: number, g: Group): Group[] {
    const half = BANK_MAX + 0.6;
    putMeshes(rockFit('nature', 'Rock_Medium_3', -half, half, barY, barY + 0.9, -0.2, len + 0.2), g);
    for (const sd of [-1, 1]) putMeshes(rockFit('nature', 'Rock_Medium_1', sd * half - 1.2 * sd - 0.6, sd * half - 1.2 * sd + 0.6, RIVER.water - 0.3, barY + 0.05, 0, len), g);
    // (el agua cae del borde de la losa, a los lados: por el centro se pasa)
    for (const sd of [-1, 1]) {
      const w = 2.4, sheet = new Mesh(new PlaneGeometry(w, barY + 0.9 - RIVER.water), this.fallMat);
      sheet.position.set(sd * (1.4 + w / 2), (barY + 0.9 + RIVER.water) / 2, 0.05);
      sheet.userData.noInk = true;
      g.add(sheet);
    }
    return [this.log(lowY, g, 0), this.log(lowY, g, len)];
  }

  /** La gran cascada del final de cada oleada: un risco con el agua cayendo de lo alto, detrás del jefe (en `z`), y la roca en
   * la que se planta el jefe (su cara de arriba, hacia `top`). Devuelve a qué altura queda la roca bajo sus pies: la de verdad
   * (con una de picos, los pies le quedaban en el aire). */
  bigFall(z: number, top: number, g: Group): number {
    // (el jefe, en su roca, en `z`; el risco con la cascada, detrás de él)
    const rock = rockFit('island', 'Rock_5', -1.35, 1.35, RIVER.water - 0.3, top, -1.2, 1.2);
    putMeshes(rock, g);
    putMeshes(rockFit('island', 'Cliff3', -10, 10, RIVER.water - 0.5, 9, 3, 9), g);
    const sheet = new Mesh(new PlaneGeometry(4, 9 - RIVER.water), this.fallMat);
    sheet.position.set(0, (9 + RIVER.water) / 2, -2.9);
    sheet.userData.noInk = true;
    g.add(sheet);
    g.position.z = z;
    return Math.min(...FEET.map(([x, s]) => putTop(rock, s, x) ?? top)) - 0.05; // (los pies, algo hundidos: nunca en el aire)
  }

  /** Una fruta que salta del agua (los toques): la de cada reto, de lado `size` (m), con su centro en el sitio. */
  fruit(name: string, size: number, g: Group): void {
    const P = kitParts('food')?.[name]?.[0];
    if (!P) return;
    if (!P.geo.boundingBox) P.geo.computeBoundingBox();
    const bb = P.geo.boundingBox!, k = size / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z), m = new Mesh(P.geo, P.mat);
    m.scale.setScalar(k);
    m.position.y = -((bb.max.y + bb.min.y) / 2) * k;
    g.add(m);
  }

  /** Un poste de pie (para lo que haga falta apoyar). */
  pole(x: number, y0: number, len: number, g: Group): void {
    putMeshes(standPole(0, x, y0, len, 0.8), g);
  }

  /** Uno de cada reto, para prepararlos en el menú (`warmKeep`): el primero de cada uno daba un tirón en plena ronda. */
  samples(fruits: ReadonlyArray<readonly [string, number]>): Object3D[] {
    const g = new Group(), fall = new Group(), ants = this.ants[0]?.im;
    this.bridge(1, 1.9, g);
    this.rocks(0.5, 1, 0.6, g);
    this.fall(1, 0.4, 2.4, g);
    this.window(0.3, 0.4, 0.3, 0.6, g);
    this.lit(this.longRock(1, 0.1, 0.3, 6, 0.6, 0.6, g), true);
    g.add(new Mesh(this.ropeGeo, this.ropeMat));
    this.bigFall(0, 0.45, fall);
    const A = this.liana(1, g);
    if (A) this.freeAnts(A);
    if (ants) g.add(new InstancedMesh(ants.geometry, ants.material, 1));
    for (const [n, size] of fruits) this.fruit(n, size, g);
    return [g, fall];
  }
}

// (el color, por si se quiere teñir algo con el tramo de la racha)
export const tintOf = (hex: number): Color => new Color(hex);
