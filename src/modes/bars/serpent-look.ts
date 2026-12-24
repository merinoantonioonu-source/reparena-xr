/**
 * El dragón oriental del combate en el cielo y jefe del vuelo de la Travesía (elegido por el usuario: «dragones con un movimiento más
 * estilizado, como los dragones chinos, que serpenteen por el cielo»). No hay un modelo libre: se modela aquí (tests/enemigos/oriental.mjs)
 * con la misma piel que los demás enemigos, de una sola pieza con su esqueleto; antes, 170 piezas sueltas de plástico liso.
 *
 * Quien lo saca dice dónde está su cabeza (`g.position`) y qué hace; aquí, cómo se mueve: te mira y te acecha; se encabrita —el cuello se
 * recoge en ese, el fuego le sube por la garganta y ruge con las garras abiertas—; se lanza estirado, con las patas por delante, y muerde
 * al llegar; escupe a sacudidas; encaja los golpes, que le bajan por el cuerpo como un latigazo; y, derribado, cae como una cinta, flojo y
 * echando humo. El cuerpo, por su espinazo (serpent-spine.ts); la mirada, los párpados, la melena y las quemaduras, src/style/flesh.ts.
 */
import { AssetManager, Bone, BufferGeometry, Group, Quaternion, Vector3, type Material, type Mesh, type Object3D } from '@iwsdk/core';
import type { Air } from '../../combat/winged.js';
import { comicScan } from '../../style/comic.js';
import { fleshOf, type Flesh } from '../../style/flesh.js';
import { PAL, vfx } from '../../style/vfx.js';
import { warmKeep } from '../../style/warm.js';
import { NAPE, Spine, VERTS, type SpineIn } from './serpent-spine.js';

/** Cómo es cada dragón: el tamaño de su cabeza (m; el cuerpo, diez veces más largo) y si va de rojo y oro. */
export interface SerpentOpt {
  hs: number;
  red: boolean;
}
/** El pequeño, verde jade; el jefe, rojo y oro. */
export const SERPENT_SMALL: SerpentOpt = { hs: 1.6, red: false };
export const SERPENT_BOSS: SerpentOpt = { hs: 3.6, red: true };
const ASSET = 'foe-oriental';
/** ¿Ha cargado ya su modelo? */
export const serpentReady = (): boolean => !!AssetManager.getGLTF(ASSET, { shared: true });

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const ease = (x: number): number => x * x * (3 - 2 * x);
const TAU = Math.PI * 2;
/** La boca cerrada (rad: el modelo la trae abierta) y lo que la abre gruñendo, rugiendo y al morder. */
const SHUT = -0.4, SNARL = 0.12, WIDE = 0.46;

// el rojo: la misma malla con sus otros colores (`_ROJO`) y su material (la piel es otra: src/style/hide.ts), uno para todos
const REDS = new WeakMap<BufferGeometry, BufferGeometry>(), REDM = new WeakMap<Material, Material>();
function redden(m: Mesh): void {
  const src = m.geometry as BufferGeometry, mat = m.material as Material;
  let g = REDS.get(src), c = REDM.get(mat);
  if (!g) {
    g = new BufferGeometry();
    g.setIndex(src.index);
    for (const [n, a] of Object.entries(src.attributes)) g.setAttribute(n, a);
    g.setAttribute('color', src.attributes._rojo);
    REDS.set(src, g);
  }
  if (!c) {
    c = mat.clone();
    c.name = 'piel:orientalrojo';
    delete c.userData.hide; // (Three no copia el sombreador propio: que el cómic se lo ponga)
    REDM.set(mat, c);
  }
  m.geometry = g;
  m.material = c;
}

// uno de cada color guardado, para compilarlo en el menú (no está en el catálogo de enemigos, que ya lo hace con los suyos)
const WARM = new Set<boolean>();
function warm(red: boolean): void {
  if (WARM.has(red)) return;
  WARM.add(red);
  const m = AssetManager.getGLTF(ASSET)!.scene;
  if (red) m.traverse((c) => (c as Mesh).isMesh && redden(c as Mesh));
  warmKeep(m);
}

/** Una pata: sus tres huesos, su lado (1, la izquierda) y si es de delante. */
interface Leg {
  b: Object3D[];
  sd: number;
  front: boolean;
  ph: number;
}

export class SerpentLook {
  /** Dónde está su cabeza (la pone quien lo saca) y hacia dónde mira (+z). */
  readonly g = new Group();
  /** La cabeza de verdad, dentro de `g`: se echa atrás al encabritarse y retrocede al encajar un golpe (la diana, aquí). */
  readonly face = new Group();
  /** De dónde sale la diana: lo que ocupa su cabeza (con los cuernos, sin los bigotes ni la melena). */
  readonly root = new Group();
  /** Acaba de rugir por su cuenta (al llegar): quien lo saca le pone la voz y lo apaga. */
  roared = false;
  private readonly model: Object3D;
  private readonly flesh: Flesh | null;
  private readonly spine: Spine;
  private readonly back: Object3D[] = [];
  private readonly jaw: Object3D;
  private readonly head: Object3D;
  private readonly whisk: Object3D[][] = [];
  private readonly legs: Leg[] = [];
  private st: Air | '' = '';
  private clock = 0;
  private fresh = true;
  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private turnV = 0;
  private open = SNARL;
  private coil = 0;
  private taut = 0;
  private limp = 0;
  /** Lo que se adelanta o se echa atrás la cabeza (cabezas) y su velocidad. */
  private jab = 0;
  private jabV = 0;
  private lift = 0;
  private puffT = 0;
  private breathT = 1;
  private spin = 1;
  private readonly last = new Vector3();
  private readonly vel = new Vector3();
  private readonly nape = new Vector3();
  private readonly v = new Vector3();
  private readonly w = new Vector3();
  private readonly q = new Quaternion();
  private readonly inv = new Quaternion();
  private readonly In: SpineIn;

  /** (con su modelo ya cargado: `serpentReady`) */
  constructor(parent: Object3D, private readonly o: SerpentOpt) {
    const m = (this.model = AssetManager.getGLTF(ASSET)!.scene);
    m.scale.setScalar(o.hs);
    m.traverse((c) => {
      if (!(c as Mesh).isMesh) return;
      c.frustumCulled = false; // (su caja es la de reposo)
      if (o.red) redden(c as Mesh);
    });
    const bone = (n: string): Object3D => m.getObjectByName(n)!;
    for (let i = 0; i < VERTS; i++) this.back.push(bone('Sp' + i));
    this.jaw = bone('Jaw');
    this.head = bone('Head');
    for (const s of ['L', 'R']) this.whisk.push([1, 2, 3, 4, 5].map((i) => bone(`Big${s}${i}`)));
    for (const [f, front] of [['A', true], ['B', false]] as const) for (const s of ['L', 'R']) this.legs.push({ b: [1, 2, 3].map((i) => bone(`Leg${f}${s}${i}`)), sd: s === 'L' ? 1 : -1, front, ph: (front ? 0 : 2.1) + (s === 'L' ? 0 : Math.PI * 0.8) });
    for (const p of [[0.32, 0, 0.5], [-0.32, 0, 0.5], [0, 0.55, 0.3], [0, -0.3, 1]]) {
      const b = new Bone();
      this.root.add(b);
      b.position.set(p[0], p[1], p[2]);
    }
    this.head.add(this.root);
    this.jaw.rotation.x = SHUT; // (antes de darle cuerpo: así sabe cuál es la boca cerrada)
    this.spine = new Spine(o.hs);
    this.In = { head: this.g.position, face: this.g.quaternion, nape: this.nape, you: new Vector3(), fx: 0, fz: -1, coil: 0, taut: 0, limp: 0 };
    this.face.add(m);
    this.g.add(this.face);
    this.g.rotation.order = 'YXZ';
    this.g.visible = false;
    parent.add(this.g);
    this.flesh = fleshOf(m);
    comicScan(m, () => false); // (su piel y su contorno, ya)
    warm(o.red);
  }

  /** Sale (o vuelve a salir), con la cabeza donde ya está `g`: el camino, desde aquí. `px…`: tú, en el mismo sitio. */
  reset(px: number, py: number, pz: number): void {
    this.st = '';
    this.fresh = true;
    this.clock = Math.random() * 20;
    this.coil = this.taut = this.limp = this.jab = this.jabV = this.lift = this.turnV = 0;
    this.open = SNARL;
    this.roared = false;
    this.spin = Math.random() < 0.5 ? -1 : 1;
    this.flesh?.reset();
    this.spine.reset(this.g.position, this.In.you.set(px, py, pz));
  }

  /** Le dan: `dir`, hacia dónde iba el golpe (en el mundo) y con qué fuerza (4, el último). */
  hurt(dir: Vector3, power: number): void {
    // (la quemadura, en la piel de la cara que da a ti, no en mitad de la cabeza)
    const at = this.face.getWorldPosition(this.v).addScaledVector(dir, -0.3 * this.o.hs);
    at.x += (Math.random() - 0.5) * 0.3 * this.o.hs;
    at.y += (Math.random() - 0.2) * 0.3 * this.o.hs;
    this.flesh?.hit(dir, power, at);
    this.jabV -= 3.4 + power;
    this.spine.crack(0.5 + 0.25 * power);
    vfx().puffs(at, 2, 0.3 * this.o.hs, 0.7, PAL.smoke, 0.2 * this.o.hs, 0.5, 2, 0.4);
    vfx().bits(at, 8, 0.045 * this.o.hs, 2.4 * this.o.hs, 0.8, PAL.debris, 1, 0.8);
  }

  /** Escupe una bola: la cabeza, de golpe hacia delante, con una llamarada. */
  spit(): void {
    this.jabV += 7;
    this.open = WIDE;
    vfx().flames(this.muzzle(this.v), 5, 0.32 * this.o.hs, 0.3, PAL.fire, 0.16 * this.o.hs, 0.2, 0.95);
  }

  /** Reventado: fuego y humo a lo largo del cuerpo. */
  burst(): void {
    const hs = this.o.hs;
    for (let i = 0; i < VERTS; i += 4) {
      const p = this.back[i].getWorldPosition(this.v), k = i ? 0.7 : 1.2;
      vfx().flames(p, 2, 0.5 * hs * k, 0.4, PAL.fire, 0.3 * hs, 0.4, 0.85);
      vfx().puffs(p, 1, 0.5 * hs * k, 1.1, PAL.smoke, 0.3 * hs, 0.4, 2.2, 0.45);
    }
    vfx().bits(this.face.getWorldPosition(this.v), 16, 0.05 * hs, 3 * hs, 1, PAL.debris, 1, 0.9);
  }

  /** Dónde tiene la boca (en el mundo). */
  muzzle(out: Vector3): Vector3 {
    return this.flesh?.muzzle(out) ? out : this.face.getWorldPosition(out);
  }

  /**
   * Un fotograma. `st`, lo que hace, y `t`, lo que lleva en ello (s); `windT`, lo que dura encabritarse; `px…`, tú (en los ejes de su
   * sitio) y `fx`, `fz`, hacia dónde vuelas; `dive`, hacia dónde va si se lanza; `salvo`, en plena ráfaga; `rage`, lo furioso que está;
   * `wounds`, lo herido (0 a 1); `eta`, lo que le falta para llegar a ti (s, lanzado).
   */
  step(dt: number, st: Air, t: number, windT: number, px: number, py: number, pz: number, fx: number, fz: number, dive: Vector3 | null, salvo: boolean, rage: number, wounds: number, eta: number): void {
    const G = this.g, hs = this.o.hs, F = this.flesh, was = this.st;
    this.clock += dt;
    const w = this.clock;
    if (this.fresh) {
      this.vel.set(0, 0, 0);
      this.last.copy(G.position);
    } else if (dt > 0) {
      this.v.copy(G.position).sub(this.last).divideScalar(dt);
      if (this.v.lengthSq() < 4900) this.vel.lerp(this.v, Math.min(1, dt * 5)); // (un salto de sitio no es una velocidad)
      this.last.copy(G.position);
    }
    if (st !== was) {
      this.st = st;
      if (st === 'wind') F?.roar(Math.min(1.1, windT * 0.8));
      else if (st === 'strike') this.jabV += 5;
      else if (st === 'hold' && was === 'in') {
        // ha llegado: se planta y ruge
        F?.roar(1.3);
        this.open = WIDE;
        this.roared = true;
        this.breathT = 1.6;
      }
    }
    const fall = st === 'fall', wind = st === 'wind', strike = st === 'strike', to = this.v.set(px, py, pz).sub(G.position);
    // --- hacia dónde mira: a ti; lanzado o de vuelta, hacia donde va; derribado, hacia donde cae
    const D = strike && dive ? dive : st === 'back' || st === 'leave' || fall ? this.vel : to, h = Math.hypot(D.x, D.z);
    const e = wind ? ease(clamp(t / (windT * 0.55), 0, 1)) : 0;
    const wy = h > 0.05 ? Math.atan2(D.x, D.z) : this.yaw, wp = -Math.atan2(D.y, Math.max(0.05, h)) * (strike || fall ? 1 : 0.85) - 0.08 * e;
    let dy = wy - this.yaw;
    dy -= TAU * Math.round(dy / TAU);
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), wr = fall ? this.spin * Math.min(2.4, t * 1.3) : clamp(-(this.vel.x * c - this.vel.z * s) * 0.04, -0.55, 0.55);
    if (this.fresh) {
      this.yaw = wy;
      this.pitch = wp;
      this.roll = 0;
      this.fresh = false;
    } else {
      const was_ = this.yaw;
      this.yaw += dy * (1 - Math.exp(-dt * (strike ? 12 : fall ? 2 : 5)));
      this.pitch += (wp - this.pitch) * (1 - Math.exp(-dt * (strike || wind ? 9 : fall ? 2.2 : 5)));
      this.roll += (wr - this.roll) * (1 - Math.exp(-dt * 4));
      if (dt > 0) this.turnV += ((this.yaw - was_) / dt - this.turnV) * Math.min(1, dt * 7);
    }
    G.rotation.set(this.pitch, this.yaw, this.roll);
    // --- el cuello, el cuerpo y la cabeza, que se echa atrás y sale disparada (un muelle)
    const toward = (now: number, want: number, k: number): number => now + (want - now) * (1 - Math.exp(-dt * k));
    this.coil = toward(this.coil, e, strike ? 16 : 8);
    this.taut = toward(this.taut, strike ? 1 : 0, strike ? 9 : 2);
    this.limp = toward(this.limp, fall ? 1 : 0, 3);
    this.lift = toward(this.lift, 0.35 * e, 8);
    const want = -0.85 * e + (strike ? 0.3 : 0), W = 13, dt1 = Math.min(dt, 0.04);
    this.jabV += (W * W * (want - this.jab) - 2 * 0.5 * W * this.jabV) * dt1;
    this.jab += this.jabV * dt1;
    this.face.position.set(0, this.lift * hs, this.jab * hs);
    const I = this.In;
    I.you.set(px, py, pz);
    I.fx = fx;
    I.fz = fz;
    I.coil = this.coil;
    I.taut = this.taut;
    I.limp = this.limp;
    this.nape.set(0, this.lift * hs, (this.jab - NAPE) * hs).applyQuaternion(G.quaternion).add(G.position);
    this.spine.step(dt, I);
    // --- los huesos del espinazo, en los ejes de la cabeza (de ella cuelga el modelo); la respiración y el fuego, que le sube por dentro
    this.inv.copy(G.quaternion).invert();
    const S = this.spine, fire = wind ? 8 * (1 - clamp(t / (windT * 0.8), 0, 1)) : salvo ? 1.5 + 1.5 * Math.sin(w * 11) : -9, br = 0.03 * Math.sin(w * (1.7 + 2 * rage));
    for (let i = 0; i < VERTS; i++) {
      const B = this.back[i], q = i - fire;
      B.position.copy(S.at[i]).sub(G.position).applyQuaternion(this.inv).sub(this.face.position).divideScalar(hs);
      B.quaternion.copy(this.inv).multiply(S.turn[i]);
      const k = 1 + (i > 2 && i < 13 ? br : 0) + (fire > -5 ? 0.3 * Math.exp((-q * q) / 2.2) : 0);
      B.scale.set(k, k, 1);
    }
    // --- la boca: gruñe, ruge al encabritarse, se abre del todo al lanzarse y cierra de golpe al llegar
    const bite = strike && eta < 0.09, op = fall ? 0.26 : bite ? 0 : strike || salvo ? WIDE : wind ? SNARL + (WIDE - SNARL) * ease(clamp(t / (windT * 0.3), 0, 1)) : SNARL + 0.06 * rage + 0.03 * Math.sin(w * 2.1);
    this.open += (op - this.open) * (1 - Math.exp(-dt * (bite ? 40 : st === 'hold' ? 3 : 9)));
    this.jaw.rotation.x = SHUT + this.open;
    // --- los bigotes: ondean y se quedan atrás en los giros; pegados a la cara al lanzarse
    const lag = clamp(-this.turnV * 0.05, -0.16, 0.16), rise = clamp(this.vel.y * 0.006, -0.12, 0.12);
    this.whisk.forEach((C, n) => {
      const sd = n ? -1 : 1;
      C.forEach((b, i) => b.rotation.set(rise + 0.1 * Math.sin(w * 2.6 - i * 0.95 + n * 1.3), lag + sd * (0.09 * Math.sin(w * 1.9 - i * 0.8 + n) + 0.16 * this.taut), 0));
    });
    // --- las patas: bracean; encabritado, abre las garras; lanzado, por delante; derribado, colgando
    for (const L of this.legs) {
      const a = w * (2.3 + 1.6 * rage) + L.ph, go = (1 - this.taut) * (1 - this.coil) * (1 - 0.7 * this.limp), [x, y, z] = L.b, T = L.front ? this.taut : -0.4 * this.taut;
      x.rotation.set(0.38 * Math.sin(a) * go + 0.45 * this.coil - 1.05 * T, 0, L.sd * (0.12 * Math.cos(a) * go + (L.front ? 0.55 : 0.2) * this.coil));
      y.rotation.set(0.3 * Math.sin(a - 0.9) * go - 0.5 * this.coil - 0.35 * T, 0, 0);
      z.rotation.set(0.35 * Math.sin(a - 1.7) * go - 0.55 * this.coil + 0.3 * T, 0, 0);
    }
    // --- el ánimo, y lo que echa por la boca y la nariz
    if (F) {
      F.rage = wind || strike || salvo ? 1 : rage;
      F.wounds = wounds;
      F.act = fall ? 'dead' : wind ? 'windup' : strike ? 'strike' : '';
      F.glow = fall ? 0 : 0.7;
    }
    if (dt <= 0) return;
    this.puffT -= dt;
    this.breathT -= dt;
    if (fall) {
      if (this.puffT <= 0) {
        this.puffT = 0.07;
        const p = this.back[Math.floor(Math.random() * VERTS * 0.7)].getWorldPosition(this.v);
        vfx().puffs(p, 1, 0.4 * hs, 1.2, PAL.smoke, 0.3 * hs, 0.3, 2.4, 0.45);
        if (Math.random() < 0.45) vfx().flames(p, 1, 0.34 * hs, 0.35, PAL.fire, 0.2 * hs, 0.4, 0.8);
      }
    } else if ((wind || salvo) && this.puffT <= 0) {
      this.puffT = 0.045;
      const k = salvo ? 1 : clamp(t / windT, 0, 1);
      vfx().flames(this.muzzle(this.v), 1, hs * (0.1 + 0.2 * k), 0.24, PAL.fire, hs * 0.07, 0, 0.9);
    } else if (st === 'hold' && this.breathT <= 0) {
      // (dos chorros de humo por la nariz)
      this.breathT = 1.7 + Math.random() * 1.8;
      for (const sd of [-1, 1]) vfx().puffs(this.head.localToWorld(this.w.set(0.11 * sd, 0.12, 1.5)), 1, 0.13 * hs, 0.9, PAL.smoke, 0.03 * hs, 0.5, 2.6, 0.4);
    }
  }
}
