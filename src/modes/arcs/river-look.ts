/**
 * Los rápidos del río (elegida por el usuario la propuesta A para dar sentido a los abdominales: «bajas un río del bosque en una
 * balsa…»): el río, sus orillas con su bosque y la balsa bajo ti, y los retos de los abdominales con piezas de los kits (nada
 * de crear elementos de cero):
 *
 * - **la viga** es una **rama baja**: un tronco atravesado de orilla a orilla, apoyado en dos rocas (túmbate);
 * - **la ola** es un **tronco que rueda** flotando hacia ti (incorpórate);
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
import { BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3, type DataTexture, type Material, type Object3D, type ShaderMaterial } from '@iwsdk/core';
import { kitParts } from '../../env/scenery.js';
import { HOOKS } from '../../core/state.js';
import { layPole, put, rockFit, standPole, type Put } from '../trek/plat/pieces.js';
import { BANK_MAX, bankX, RIVER } from './river-bank.js';
import { fallMaterial, RiverWater, waterTexture } from './river-water.js';

export { RIVER };

/** La balsa: cuántos troncos, lo gruesos que son (× el poste del muelle), lo que los separa (m: el poste es más fino que su
 * caja, así quedan juntos), de dónde a dónde va a lo largo (m: tu cabeza tumbada, en 0; tus pies, hacia −z) y su cara de
 * arriba (m: a ras del suelo de la sala). */
export const RAFT = { logs: 8, th: 1, gap: 0.2, z0: 0.7, z1: -2.4, top: 0.0 } as const;
/** El medio ancho de la balsa (m). */
export const RAFT_HW = (RAFT.logs * RAFT.gap) / 2;
/** La palada: lo que corre de más el río al remar (m/s) y lo que tarda en apagarse (s). */
const SURGE = { v: 1.1, tau: 0.55 } as const;

type KitName = 'nature' | 'island' | 'food';
const rnd = (s: number): (() => number) => () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);

/** Las piezas de un kit puestas como dice `P` (en el marco del río: x a un lado, y arriba, −z hacia delante), en `g`. Sin
 * instancias: para los retos, que son pocos (las mallas comparten las geometrías y los materiales del kit). */
export function putMeshes(P: Put, g: Group): boolean {
  const parts = kitParts(P.kit as KitName)?.[P.n];
  if (!parts) return false;
  const holder = new Group();
  holder.position.set(P.u, P.y, -P.ds);
  holder.rotation.set(P.rx, P.ry, P.rz, 'XYZ');
  holder.scale.set(P.sx, P.sy, P.sz);
  for (const p of parts) {
    const m = new Mesh(p.geo, p.mat);
    m.castShadow = false;
    holder.add(m);
  }
  g.add(holder);
  return true;
}

/** El ribazo de un lado (`sd`): una cinta a lo largo del trozo que se repite (de `z0` a `z1`), del barro bajo el agua a la
 * hierba de lo alto; sus colores, en cada vértice (barro junto al agua, hierba más allá). */
function bankStrip(sd: number, z0: number, z1: number): BufferGeometry {
  // (de lado: bajo el agua, el borde, el barro y la hierba hasta lejos; cada fila, a lo largo)
  const cols: ReadonlyArray<readonly [number, number, number]> = [
    [-0.45, RIVER.water - 0.14, 0],
    [0.12, RIVER.bank - 0.02, 0],
    [0.9, RIVER.bank + 0.03, 1],
    [2.2, RIVER.bank + 0.06, 1],
    [60, RIVER.bank + 0.06, 1],
  ];
  const mud = new Color(0x5e4a33), grass = new Color(0x5f8f3a), c = new Color(), step = 0.8, rows = Math.round((z0 - z1) / step) + 1;
  const P: number[] = [], C: number[] = [], I: number[] = [];
  for (let r = 0; r < rows; r++) {
    const z = z0 - r * step, e = bankX(z, sd);
    for (const [dx, y, k] of cols) {
      P.push(sd * (dx >= 60 ? dx : e + dx), y, z);
      c.copy(mud).lerp(grass, k);
      C.push(c.r, c.g, c.b);
    }
  }
  const W = cols.length;
  for (let r = 0; r < rows - 1; r++)
    for (let i = 0; i < W - 1; i++) {
      const a = r * W + i, b = a + 1, d = a + W, e = d + 1;
      if (sd > 0) I.push(a, d, b, b, d, e);
      else I.push(a, b, d, b, e, d);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(P, 3));
  g.setAttribute('color', new Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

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

  constructor() {
    this.root.name = 'rio';
    this.root.visible = false;
    this.root.add(this.banks);
    this.tex = waterTexture();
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
    const bankMat = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: DoubleSide });
    for (const sd of [-1, 1]) {
      const m = new Mesh(bankStrip(sd, 2 * RIVER.tile, -4 * RIVER.tile), bankMat);
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.userData.noInk = true;
      this.banks.add(m);
    }
    // el bosque de un trozo de orilla, repetido tres veces a lo largo (lo que corre es el grupo entero)
    const L = RIVER.tile, list: Put[] = [];
    const TREES = ['CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_2', 'Pine_4', 'Pine_5'];
    const LOW = ['Bush_Common', 'Bush_Common_Flowers', 'Fern_1', 'Plant_1_Big', 'Plant_7_Big', 'Grass_Common_Tall', 'Grass_Wispy_Tall', 'Flower_3_Group'];
    const ROCKS = ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'];
    // (tres trozos: de 120 m por delante a 40 por detrás; tan ligero como el bosque de Combate, regla del usuario; cada cosa,
    // a su distancia de la orilla de ese sitio)
    for (let k = -2; k <= 0; k++) {
      const R2 = rnd(11); // (cada trozo, igual: así el bosque se repite sin costuras)
      const at = (z: number): number => z + k * L;
      for (let i = 0; i < 12; i++) {
        const sd = R2() < 0.5 ? -1 : 1, s = 0.75 + R2() * 0.45, z = at(-R2() * L);
        list.push(put('nature', TREES[Math.floor(R2() * TREES.length)], -z, sd * (bankX(z, sd) + 3 + R2() * 14), RIVER.bank + 0.04, { ry: R2() * 6.28, sx: s, sy: s, sz: s }));
      }
      for (let i = 0; i < 16; i++) {
        const sd = R2() < 0.5 ? -1 : 1, s = 0.5 + R2() * 0.5, z = at(-R2() * L);
        list.push(put('nature', LOW[Math.floor(R2() * LOW.length)], -z, sd * (bankX(z, sd) + 1 + R2() * 6), RIVER.bank + 0.03, { ry: R2() * 6.28, sx: s, sy: s, sz: s }));
      }
      // (rocas en la orilla, medio en el agua: los rápidos)
      for (let i = 0; i < 5; i++) {
        const sd = R2() < 0.5 ? -1 : 1, s = 0.3 + R2() * 0.35, z = at(-R2() * L);
        list.push(put('nature', ROCKS[Math.floor(R2() * ROCKS.length)], -z, sd * (bankX(z, sd) - 0.3 + R2() * 0.8), RIVER.water - 0.25, { ry: R2() * 6.28, sx: s, sy: s * 0.7, sz: s }));
      }
    }
    this.instance(list);
    // la balsa: troncos (los postes del muelle) a lo largo, uno junto a otro, con su cara de arriba a ras del suelo de la sala
    // (medio hundidos en el agua) y dos travesaños debajo; quieta bajo ti
    const D = 0.366 * RAFT.th, len = RAFT.z0 - RAFT.z1, logs = new Group();
    logs.rotation.y = Math.PI / 2; // (el poste tumbado va a lo ancho: girado, a lo largo)
    logs.position.z = (RAFT.z0 + RAFT.z1) / 2;
    for (let i = 0; i < RAFT.logs; i++) {
      const u = (i - (RAFT.logs - 1) / 2) * RAFT.gap;
      putMeshes(layPole(-u, 0, RAFT.top - D, len - 0.15 * Math.abs(Math.sin(i * 2.3)), RAFT.th), logs);
    }
    this.raft.add(logs);
    for (const z of [RAFT.z0 - 0.35, RAFT.z1 + 0.35]) {
      const cross = new Group();
      putMeshes(layPole(-z, 0, RAFT.top - D - 0.1, RAFT_HW * 2 + 0.25, 0.5), cross);
      this.raft.add(cross);
    }
    this.root.add(this.raft);
    this.water.raft(0, (RAFT.z0 + RAFT.z1) / 2, RAFT_HW, len / 2);
    void isl;
    return true;
  }

  /** El bosque de las orillas, con instancias: un modelo, una malla por pieza con todas sus copias. */
  private instance(list: Put[]): void {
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
        const im = new InstancedMesh(p.geo as BufferGeometry, p.mat as Material, puts.length);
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

  /** Cada fotograma: si se ve, lo que corre (m/s), el reloj, dónde estás, el color del tramo de la racha y lo que cabecea la
   * balsa con la palada (0 a 1). */
  update(on: boolean, v: number, dt: number, t: number, eye: Vector3, tint: number, stroke: number): void {
    this.root.visible = on && this.built;
    if (!this.root.visible) return;
    // la palada: al empezar una (`stroke` vuelve a 1), el río corre más un momento y salpica a los lados de la balsa
    if (stroke >= 1 && this.lastStroke < 1) {
      this.surge = 1;
      for (const sd of [-1, 1]) HOOKS.sparks(this.v.set(sd * (RAFT_HW + 0.1), RIVER.water + 0.05, -0.6), 14, 0xd8f2ff);
    }
    this.lastStroke = stroke;
    this.surge *= Math.exp(-dt / SURGE.tau);
    const run = v + SURGE.v * this.surge;
    this.scroll = (this.scroll + run * dt) % RIVER.tile;
    this.banks.position.z = this.scroll;
    this.water!.update(run, dt, this.scroll, this.surge, tint);
    this.fallMat.uniforms.uT.value = t;
    // la balsa, quieta bajo ti: se mece y, al remar, cabecea (la proa arriba) y se hunde un poco
    this.raft.position.set(0, 0.008 * Math.sin(t * 1.3) - 0.025 * this.surge, 0);
    this.raft.rotation.set(0.012 * Math.sin(t * 1.1) + 0.03 * this.surge, 0, 0.012 * Math.sin(t * 0.9));
    void eye;
  }

  // ---------------------------------------------------------------- los retos, con sus piezas

  /** La rama baja: un tronco atravesado de orilla a orilla con su borde de abajo en `barY`, apoyado en dos rocas. */
  branch(barY: number, g: Group): void {
    // (de orilla a orilla también donde el río es más ancho)
    const th = 0.95, len = BANK_MAX * 2 + 1.6;
    putMeshes(layPole(0, 0, barY, len, th), g);
    for (const sd of [-1, 1]) putMeshes(rockFit('nature', 'Rock_Medium_1', sd * (BANK_MAX - 0.4) - 0.9, sd * (BANK_MAX - 0.4) + 0.9, RIVER.water - 0.2, barY + 0.02, -0.7, 0.7, sd > 0), g);
  }

  /** El tronco que rueda, flotando, con su lomo a `topY`: devuelve lo que gira (rodando hacia ti). */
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
   * la que se planta el jefe (su cara de arriba en `top`). */
  bigFall(z: number, top: number, g: Group): void {
    // (el jefe, en su roca, en `z`; el risco con la cascada, detrás de él)
    putMeshes(rockFit('nature', 'Rock_Medium_1', -1.1, 1.1, RIVER.water - 0.3, top, -1, 1), g);
    putMeshes(rockFit('island', 'Cliff3', -10, 10, RIVER.water - 0.5, 9, 3, 9), g);
    const sheet = new Mesh(new PlaneGeometry(4, 9 - RIVER.water), this.fallMat);
    sheet.position.set(0, (9 + RIVER.water) / 2, -2.9);
    sheet.userData.noInk = true;
    g.add(sheet);
    g.position.z = z;
  }

  /** Una fruta que salta del agua (los toques): la de cada reto, de lado `size` (m). */
  fruit(name: string, size: number, g: Group): void {
    const parts = kitParts('food')?.[name];
    if (!parts) return;
    parts[0].geo.computeBoundingBox();
    const bb = parts[0].geo.boundingBox!, k = size / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z);
    const holder = new Group();
    for (const p of parts) holder.add(new Mesh(p.geo, p.mat));
    holder.scale.setScalar(k);
    holder.position.y = -((bb.max.y + bb.min.y) / 2) * k;
    g.add(holder);
  }

  /** Un poste de pie (para lo que haga falta apoyar). */
  pole(x: number, y0: number, len: number, g: Group): void {
    putMeshes(standPole(0, x, y0, len, 0.8), g);
  }

  /** (para precompilar en el menú) */
  warm(): Object3D[] {
    return this.built ? [this.banks] : [];
  }
}

// (el color, por si se quiere teñir algo con el tramo de la racha)
export const tintOf = (hex: number): Color => new Color(hex);
