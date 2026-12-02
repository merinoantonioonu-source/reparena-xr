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
 * Las orillas: un trozo de bosque que se repite (árboles, arbustos, rocas, hierba y flores del kit de naturaleza), todo con
 * instancias y quieto: lo que corre es el grupo entero (y se recoloca un trozo atrás al pasar uno). El agua, la del mar de la
 * costa en una franja (src/modes/trek/sea.ts). Hecho una vez y reutilizado.
 */
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping, Vector3, type Material, type Object3D } from '@iwsdk/core';
import { kitParts } from '../../env/scenery.js';
import { Sea } from '../trek/sea.js';
import { layPole, put, rockFit, standPole, type Put } from '../trek/plat/pieces.js';

/** El río: su ancho (m) y a qué altura va el agua, las orillas y la balsa (m: tú, tumbado, en el suelo de la sala). */
export const RIVER = { w: 9, water: -0.14, bank: -0.06, tile: 40 } as const;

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

/** Una cortina de agua que cae (la cascada): rayas que bajan, espuma abajo y bordes suaves. Una textura dibujada una vez; lo
 * que se mueve es su desplazamiento. */
function fallTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!, R = rnd(7);
  g.fillStyle = 'rgba(200,230,245,0.55)';
  g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 70; i++) {
    const x = R() * 64, w = 1 + R() * 3, y = R() * 256, h = 30 + R() * 90;
    g.fillStyle = `rgba(255,255,255,${0.25 + R() * 0.5})`;
    g.fillRect(x, y, w, h);
    g.fillRect(x, y - 256, w, h);
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

export class RiverScene {
  readonly root = new Group();
  /** Lo que corre: las orillas con su bosque (el agua corre por su dibujo). */
  private readonly banks = new Group();
  private sea: Sea | null = null;
  private raft: Group | null = null;
  private raftTop = 0;
  private built = false;
  private scroll = 0;
  /** El material de las cascadas (compartido: lo que corre es el desplazamiento de su textura). */
  readonly fallMat: MeshBasicMaterial;
  private readonly m4 = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler(0, 0, 0, 'XYZ');
  private readonly v = new Vector3();
  private readonly s = new Vector3();

  constructor() {
    this.root.name = 'rio';
    this.root.visible = false;
    this.root.add(this.banks);
    const t = fallTexture();
    this.fallMat = new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, fog: true });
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
    // el agua: una franja del mar de la costa, de orilla a orilla
    this.sea = new Sea(RIVER.w + 1, 220);
    this.sea.mesh.position.set(0, RIVER.water, -80);
    this.root.add(this.sea.mesh);
    // las orillas: hierba lisa a cada lado (del color del césped del bosque), un poco por encima del agua
    const grass = new MeshStandardMaterial({ color: 0x5f8f3a, roughness: 1, metalness: 0 });
    for (const sd of [-1, 1]) {
      const g = new Mesh(new PlaneGeometry(60, 260).rotateX(-Math.PI / 2), grass);
      g.position.set(sd * (RIVER.w / 2 + 30), RIVER.bank, -90);
      g.receiveShadow = true;
      this.root.add(g);
    }
    // el bosque de un trozo de orilla, repetido tres veces a lo largo (lo que corre es el grupo entero)
    const L = RIVER.tile, list: Put[] = [];
    const TREES = ['CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_2', 'Pine_4', 'Pine_5'];
    const LOW = ['Bush_Common', 'Bush_Common_Flowers', 'Fern_1', 'Plant_1_Big', 'Plant_7_Big', 'Grass_Common_Tall', 'Grass_Wispy_Tall', 'Flower_3_Group'];
    const ROCKS = ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'];
    const half = RIVER.w / 2;
    // (tres trozos: de 120 m por delante a 40 por detrás; tan ligero como el bosque de Combate, regla del usuario)
    for (let k = -2; k <= 0; k++) {
      const R2 = rnd(11); // (cada trozo, igual: así el bosque se repite sin costuras)
      const at = (z: number): number => z + k * L;
      for (let i = 0; i < 12; i++) {
        const sd = R2() < 0.5 ? -1 : 1, s = 0.75 + R2() * 0.45;
        list.push(put('nature', TREES[Math.floor(R2() * TREES.length)], -at(-R2() * L), sd * (half + 3 + R2() * 14), RIVER.bank, { ry: R2() * 6.28, sx: s, sy: s, sz: s }));
      }
      for (let i = 0; i < 16; i++) {
        const sd = R2() < 0.5 ? -1 : 1, s = 0.5 + R2() * 0.5;
        list.push(put('nature', LOW[Math.floor(R2() * LOW.length)], -at(-R2() * L), sd * (half + 0.5 + R2() * 6), RIVER.bank, { ry: R2() * 6.28, sx: s, sy: s, sz: s }));
      }
      // (rocas en la orilla, medio en el agua: los rápidos)
      for (let i = 0; i < 5; i++) {
        const sd = R2() < 0.5 ? -1 : 1, s = 0.3 + R2() * 0.35;
        list.push(put('nature', ROCKS[Math.floor(R2() * ROCKS.length)], -at(-R2() * L), sd * (half - 0.2 + R2() * 1.2), RIVER.water - 0.25, { ry: R2() * 6.28, sx: s, sy: s * 0.7, sz: s }));
      }
    }
    this.instance(list);
    // la balsa: un tramo de muelle de la isla, bajo ti
    const dock = isl.Dock;
    if (dock) {
      const g = new Group();
      for (const p of dock) g.add(new Mesh(p.geo, p.mat));
      dock[0].geo.computeBoundingBox();
      const bb = dock[0].geo.boundingBox!, k = 2.1 / Math.max(0.01, bb.max.x - bb.min.x, bb.max.z - bb.min.z);
      g.scale.set(k, k * 0.35, k * 1.25);
      this.raftTop = bb.max.y * k * 0.35;
      this.raft = g;
      this.root.add(g);
    }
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
    this.scroll = (this.scroll + v * dt) % RIVER.tile;
    this.banks.position.z = this.scroll;
    // (el agua baja contigo: su dibujo corre algo menos que las orillas)
    this.sea!.update(true, t, 200, -this.scroll * 0.4 - t * 0.6, 0, 0, 0xcfe4ee, 0.006, 0); // (corrido 200 m de lado: en x = 0 su dibujo tenía una costura)
    this.sea!.tint(tint);
    this.fallMat.map!.offset.y = (this.fallMat.map!.offset.y + dt * 1.6) % 1;
    if (this.raft) {
      this.raft.position.set(eye.x * 0.3, -this.raftTop + 0.01 * Math.sin(t * 1.3), eye.z - 0.5);
      this.raft.rotation.set(0.02 * Math.sin(t * 1.1) - 0.03 * stroke, 0, 0.02 * Math.sin(t * 0.9));
    }
  }

  // ---------------------------------------------------------------- los retos, con sus piezas

  /** La rama baja: un tronco atravesado de orilla a orilla con su borde de abajo en `barY`, apoyado en dos rocas. */
  branch(barY: number, g: Group): void {
    const th = 0.95, len = RIVER.w + 1.6;
    putMeshes(layPole(0, 0, barY, len, th), g);
    for (const sd of [-1, 1]) putMeshes(rockFit('nature', 'Rock_Medium_1', sd * (RIVER.w / 2) - 0.9, sd * (RIVER.w / 2) + 0.9, RIVER.water - 0.2, barY + 0.02, -0.7, 0.7, sd > 0), g);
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
    const half = RIVER.w / 2 + 0.5, a = gx - gw / 2, b = gx + gw / 2, y0 = RIVER.water - 0.3;
    if (a > -half + 0.2) putMeshes(rockFit('nature', 'Rock_Medium_1', -half, a, y0, 1.7, -0.5, 0.5), g);
    if (b < half - 0.2) putMeshes(rockFit('nature', 'Rock_Medium_3', b, half, y0, 1.7, -0.5, 0.5, true), g);
    putMeshes(rockFit('nature', 'Rock_Medium_1', a, b, y0, sillY, -0.4, 0.4), g);
  }

  /** La cascada: una losa de roca por encima (su cara de abajo en `barY`) a lo largo de `len`, sobre dos pilares a las
   * orillas, cortinas de agua a cada lado y dos troncos abajo (su lomo a `lowY`). Devuelve los troncos (ruedan). */
  fall(barY: number, lowY: number, len: number, g: Group): Group[] {
    const half = RIVER.w / 2 + 0.6;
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
