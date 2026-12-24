/**
 * El paisaje de Arcos con un fondo realista (docs/REGLAS.md: «En Arcos, con fondo, sin compuertas: avanzas por el paisaje de la
 * Travesía»): lo que dice land.ts —qué hay en cada trozo, las lomas, el color de cada foto—, pintado con los modelos del bosque
 * (los de la Travesía). Corre hacia ti con la pasarela: `update` recibe lo que ha avanzado (m).
 *
 * - **El suelo**: una sola malla de puntos con sus lomas. Las filas están clavadas en el mundo (cada `LAND.row` m): la malla corre
 *   con el paisaje y, al avanzar una fila, vuelve atrás y solo se calcula la que entra por el fondo. El color de la tierra de la
 *   foto, la luz de las laderas y el fundido con su horizonte: src/modes/trek/ground-look.ts.
 * - **Lo que crece**: una tanda por modelo (instancias), rellena solo al entrar en otro trozo (24 m); entre medias se mueve el
 *   grupo entero. Cada cosa, con su tono (el de la foto y uno propio) y su sombra de contacto, tendida en la ladera.
 */
import { BufferAttribute, BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3, Vector4 } from '@iwsdk/core';
import type { Material, Texture } from '@iwsdk/core';
import { groundTexture, kitParts, type Part } from '../../env/scenery.js';
import { STORM_FOG } from '../../env/storm.js';
import { COMIC, comicScan } from '../../style/comic.js';
import { asLand, matte } from '../../style/daylight.js';
import { warmKeep } from '../../style/warm.js';
import { blobR, blobTexture, groundLook, hazeRGB } from '../trek/ground-look.js';
import { LAND, LAND_LOOKS, LAND_MODELS, LAND_X, hillAt, landAt, landFog, landLook, landPuts, type LandPut, type Tint } from './land.js';

/** Hasta dónde llega el suelo por delante y por detrás (m): más allá, ya es solo el horizonte de la foto. */
const FAR = 132, REAR = 120;
const ROWS = Math.round((FAR + REAR) / LAND.row) + 1, COLS = LAND_X.length;
/** El dibujo de la hierba, cada tantos metros (como en la Travesía). */
const TILE = 4;
const CAP = 64, CAP_TUFT = 96, CAP_BLOB = 260;
const WHITE: Tint = [1, 1, 1];

interface Batch {
  ims: InstancedMesh[];
  /** Qué tono lleva cada parte (la corteza y las flores, solo el suyo). */
  tint: ('leaf' | 'scrub' | 'tuft' | 'blade' | 'stone' | '')[];
  n: number;
  cap: number;
}
/** Lo que se le dice en cada fotograma. */
export interface LandNow {
  on: boolean;
  pano: string;
  /** Lo que se ha avanzado (m), medio ancho de la pasarela y el lado del marcador (−1, 0, 1). */
  s: number;
  half: number;
  clear: -1 | 0 | 1;
  seed: number;
  /** Con un menú abierto en las gafas, sin lo que crece (va más fluido). */
  lite: boolean;
}

export class LandScene {
  readonly root = new Group();
  /** Lo que crece, que corre contigo (se recoloca al cambiar de trozo). */
  private readonly mover = new Group();
  private readonly batches = new Map<string, Batch>();
  private blobs!: InstancedMesh;
  private ground!: Mesh;
  private tex!: Texture;
  private haze!: Vector3;
  private readonly soil = { value: new Vector4(0.5, 0.45, 0.3, 0.8) };
  private readonly lane = { value: 1.85 };
  private made = false;
  private readonly chunks = new Map<number, LandPut[]>();
  private key = '';
  private first = NaN;
  private row = NaN;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly k = new Vector3();
  private readonly n = new Vector3();
  private readonly c = new Color();
  private static readonly UP = new Vector3(0, 1, 0);

  constructor() {
    this.root.name = 'arcos-paisaje';
    this.root.visible = false;
    this.root.add(this.mover);
  }

  /** Lo hace (escondido) en cuanto los modelos del bosque estén cargados. ¿Está ya? */
  build(): boolean {
    if (this.made) return true;
    const kit = kitParts('nature');
    if (!kit) return false;
    this.made = true;
    this.makeGround();
    // (el arbusto rojo del kit, con las hojas verdes de los árboles: entre las fotos, un matorral granate no pegaba)
    const green = kit.Bush_Common_Flowers?.find((p) => /Leaves/.test(p.mat.name))?.mat;
    for (const n of LAND_MODELS) {
      const parts: Part[] | undefined = kit[n];
      if (!parts) continue;
      const tuft = /^(Grass|Clover|Flower|Plant|Fern)/.test(n), cap = tuft ? CAP_TUFT : CAP;
      const B: Batch = { ims: [], tint: [], n: 0, cap };
      for (const p of parts) {
        const mat: Material = n === 'Bush_Common' && green ? green : p.mat, mk = (k: number): InstancedMesh => {
          const im = new InstancedMesh(p.geo, mat, k);
          im.instanceColor = new InstancedBufferAttribute(new Float32Array(k * 3).fill(1), 3);
          return im;
        };
        const im = mk(cap);
        im.count = 0;
        im.frustumCulled = false;
        im.receiveShadow = true;
        this.mover.add(im);
        warmKeep(mk(1)); // (se compila en el menú: sin tirón al salir la primera)
        B.ims.push(im);
        B.tint.push(/^Rock/.test(n) ? 'stone' : /Bark|Flowers/.test(mat.name) ? '' : /^Grass_Common/.test(n) ? 'blade' : /Grass/.test(mat.name) ? 'tuft' : /^Bush/.test(n) ? 'scrub' : 'leaf');
      }
      this.batches.set(n, B);
    }
    // las sombras de contacto
    const bg = new PlaneGeometry(1, 1);
    bg.rotateX(-Math.PI / 2);
    this.blobs = new InstancedMesh(bg, new MeshBasicMaterial({ color: 0x0c0f06, map: blobTexture(), transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), CAP_BLOB);
    this.blobs.count = 0;
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = -1;
    this.blobs.userData.noInk = true;
    this.mover.add(this.blobs);
    comicScan(this.root, () => false);
    return true;
  }

  private makeGround(): void {
    const g = new BufferGeometry(), pos = new Float32Array(ROWS * COLS * 3), nor = new Float32Array(ROWS * COLS * 3), uv = new Float32Array(ROWS * COLS * 2), idx: number[] = [];
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < COLS; i++) {
        const v = j * COLS + i, s = j * LAND.row - REAR;
        pos[v * 3] = LAND_X[i];
        pos[v * 3 + 2] = -s; // (`s` crece hacia delante: −z)
        nor[v * 3 + 1] = 1;
        uv[v * 2] = LAND_X[i] / TILE;
        uv[v * 2 + 1] = s / TILE;
        // (partidos de la esquina (columna, fila) a la contraria, como los cuenta `landAt`)
        if (i < COLS - 1 && j < ROWS - 1) idx.push(v, v + 1, v + COLS, v + 1, v + COLS + 1, v + COLS);
      }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.tex = groundTexture('nature');
    this.tex.repeat.set(1, 1);
    const mat = matte(asLand(new MeshStandardMaterial({ map: this.tex, roughness: 1, metalness: 0 })));
    this.haze = groundLook(mat, true, { soil: this.soil, lane: this.lane, tint: COMIC.uTint });
    this.ground = new Mesh(g, mat);
    this.ground.name = 'paisaje-suelo';
    this.ground.position.y = LAND.y;
    this.ground.frustumCulled = false;
    this.ground.receiveShadow = true;
    this.ground.userData.noInk = true;
    this.root.add(this.ground);
    warmKeep(new Mesh(g, mat));
  }

  /** Cada fotograma. `storm`: cuánta tormenta roja hay (src/env/storm.ts: el horizonte se cierra con su niebla). */
  update(o: LandNow, storm = 0): void {
    const L = o.on ? landLook(o.pano) : null;
    this.root.visible = !!L && this.made;
    if (!L || !this.made) return;
    // lo de esta foto (y el fundido, hacia su horizonte o hacia la tormenta)
    const c = L.soil;
    this.soil.value.set(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, L.soilK);
    this.lane.value = o.half;
    hazeRGB(o.pano, landFog(o.pano), this.haze);
    if (storm > 0) this.haze.lerp(this.n.set((STORM_FOG >> 16) / 255, ((STORM_FOG >> 8) & 255) / 255, (STORM_FOG & 255) / 255), storm);
    const key = `${o.pano}:${o.half.toFixed(2)}:${o.clear}:${o.seed}`;
    if (key !== this.key) {
      this.key = key;
      this.chunks.clear();
      this.first = this.row = NaN;
    }
    this.stepGround(o.s, o.seed, L.relief);
    this.mover.visible = !o.lite;
    if (!o.lite) this.stepGrown(o, L);
  }

  // el suelo: la malla corre con el paisaje y, cada fila, vuelve atrás con las alturas corridas una fila
  private stepGround(s: number, seed: number, relief: number): void {
    const R = LAND.row, r0 = Math.floor(s / R), g = this.ground.geometry;
    this.ground.position.z = s - r0 * R;
    if (r0 === this.row) return;
    const P = g.attributes.position as BufferAttribute, N = g.attributes.normal as BufferAttribute, p = P.array as Float32Array, n = N.array as Float32Array;
    const step = r0 - this.row, from = step > 0 && step < ROWS ? ROWS - step : 0;
    if (from) for (let j = 0; j < from; j++) for (let i = 0; i < COLS; i++) {
      const a = j * COLS + i, b = (j + step) * COLS + i;
      p[a * 3 + 1] = p[b * 3 + 1];
      n[a * 3] = n[b * 3];
      n[a * 3 + 1] = n[b * 3 + 1];
      n[a * 3 + 2] = n[b * 3 + 2];
    }
    for (let j = from; j < ROWS; j++) {
      const at = r0 * R + j * R - REAR;
      for (let i = 0; i < COLS; i++) {
        const v = j * COLS + i, x = LAND_X[i], e = 1.5;
        p[v * 3 + 1] = hillAt(x, at, seed, relief);
        // (la pendiente, de los lados; hacia delante es −z)
        this.n.set(hillAt(x - e, at, seed, relief) - hillAt(x + e, at, seed, relief), 2 * e, hillAt(x, at + e, seed, relief) - hillAt(x, at - e, seed, relief)).normalize();
        this.n.toArray(n, v * 3);
      }
    }
    this.row = r0;
    P.needsUpdate = N.needsUpdate = true;
    // (el dibujo de la hierba, clavado al suelo: la malla ha vuelto atrás, él no)
    this.tex.offset.set(0, (r0 * R) / TILE);
  }

  // lo que crece: se recoloca al entrar en otro trozo; entre medias, corre el grupo entero
  private stepGrown(o: LandNow, L: (typeof LAND_LOOKS)[string]): void {
    const C = LAND.ch, c0 = Math.floor((o.s - LAND.back) / C), c1 = Math.floor((o.s + LAND.ahead) / C), base = c0 * C;
    this.mover.position.z = o.s - base;
    if (c0 === this.first) return;
    this.first = c0;
    for (const c of this.chunks.keys()) if (c < c0 || c > c1 + 1) this.chunks.delete(c);
    for (const b of this.batches.values()) b.n = 0;
    let nb = 0;
    // (uno más por delante: el trozo siguiente entra antes de que haga falta)
    for (let c = c0; c <= c1 + 1; c++) {
      let list = this.chunks.get(c);
      if (!list) this.chunks.set(c, (list = landPuts(c, L, o.half, o.clear, o.seed)));
      for (const u of list) {
        const b = this.batches.get(u.n);
        if (!b || b.n >= b.cap) continue;
        const i = b.n++, z = base - u.s;
        this.m.compose(this.p.set(u.x, u.y, z), this.q.setFromAxisAngle(LandScene.UP, u.ry), this.k.set(u.k, u.ky, u.k));
        for (let j = 0; j < b.ims.length; j++) {
          const T = b.tint[j] ? L[b.tint[j] as 'leaf'] : WHITE;
          b.ims[j].setMatrixAt(i, this.m);
          b.ims[j].setColorAt(i, this.c.setRGB(T[0] * u.lum, T[1] * u.lum, T[2] * u.lum));
        }
        const r = blobR(u.n);
        if (r && nb < CAP_BLOB) {
          // (tendida en la ladera)
          const e = 0.8, w = 2 * r * u.k, at = (x: number, z: number): number => landAt(x, z, o.seed, L.relief), y = at(u.x, u.s);
          this.n.set(at(u.x - e, u.s) - at(u.x + e, u.s), 2 * e, at(u.x, u.s + e) - at(u.x, u.s - e)).normalize();
          this.blobs.setMatrixAt(nb++, this.m.compose(this.p.set(u.x, LAND.y + y + 0.03, z), this.q.setFromUnitVectors(LandScene.UP, this.n), this.k.set(w, 1, w)));
        }
      }
    }
    for (const b of this.batches.values()) for (const im of b.ims) {
      im.count = b.n;
      im.visible = b.n > 0;
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor!.needsUpdate = true;
    }
    this.blobs.count = nb;
    this.blobs.instanceMatrix.needsUpdate = true;
  }

  /** Para las pruebas: cuántas cosas hay puestas y lo que ha corrido el grupo (m). */
  info(): { n: number; z: number; on: boolean } {
    let n = 0;
    for (const b of this.batches.values()) n += b.n;
    return { n, z: this.mover.position.z, on: this.root.visible };
  }
}
