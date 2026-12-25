/**
 * Lo que se ve del modo Toques, de un montón que se reutiliza (nada se crea en plena ronda: antes, cada objetivo hacía y tiraba sus
 * mallas): los aros, las gemas y los pulsadores (src/scene-assets/touch.scene-asset.ts) y la luz que dejan en el suelo (floor-light.ts).
 *
 * Acertar y fallar se distinguen al momento (pedido del usuario): al acertar, el aro estalla hacia fuera y hacia donde miras, con un aro
 * de luz que se abre delante de ti; al fallar, se apaga de golpe, se rompe y cae hecho trozos grises. Mientras esperan, el tubo se va
 * vaciando: se ve lo que queda. Cada uno, al juzgarse, se suelta de la lógica (que lo quita enseguida) y acaba lo suyo por su cuenta.
 */
import { CanvasTexture, Color, Group, Quaternion, Vector3 } from '@iwsdk/core';
import type { Mesh, Sprite, SpriteMaterial } from '@iwsdk/core';
import { VIEW } from '../../core/state.js';
import type { Side } from '../../input/hand-model.js';
import { createTouchGem, createTouchPad, createTouchRing, type NeonUniforms, type TouchGemParts, type TouchRingParts } from '../../scene-assets/touch.scene-asset.js';
import { COMIC, comicScan } from '../../style/comic.js';
import { warmKeep } from '../../style/warm.js';
import { FloorLight } from './floor-light.js';
import { TCH_COL, TCH_GOLD, type TouchTarget } from './targets.js';

type Kind = 'ring' | 'gem' | 'pad';
/** Uno de los objetos: `t`, su objetivo (null: ya juzgado, acabando lo suyo), `end`, cómo acabó (1, acertado; 2, fallado) y hace cuánto. */
interface Item {
  kind: Kind;
  grp: Group;
  solid: Mesh;
  glow: Mesh;
  U: NeonUniforms;
  icon: Sprite | null;
  iconMat: SpriteMaterial | null;
  side: Side;
  t: TouchTarget | null;
  end: 0 | 1 | 2;
  age: number;
  /** Lo que mide (el aro, a la escala de su hueco), su color y lo encendido que está (nace apagado y se enciende). */
  scale: number;
  col: number;
  lit: number;
}
/** Lo que dura cada final (s) y cuándo se rompe el fallado (primero se apaga). */
const HIT_T = 0.8, MISS_T = 1.05, MISS_BREAK = 0.14;

/** La silueta de una mano vista por el dorso (como la ves al tocar), del color de esa mano, con su inicial (D o I). */
const iconTex = new Map<Side, CanvasTexture>();
function handIcon(side: Side): CanvasTexture {
  const hit = iconTex.get(side);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const t = new CanvasTexture(c);
  iconTex.set(side, t);
  drawIcon(side);
  return t;
}
function drawIcon(side: Side): void {
  const t = iconTex.get(side) as CanvasTexture, c = t.image as HTMLCanvasElement, x = c.getContext('2d') as CanvasRenderingContext2D, col = '#' + TCH_COL[side].toString(16).padStart(6, '0');
  x.clearRect(0, 0, 128, 128);
  const rr = (X: number, Y: number, w: number, h: number, r: number): void => {
    x.beginPath();
    x.moveTo(X + r, Y);
    x.arcTo(X + w, Y, X + w, Y + h, r);
    x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r);
    x.arcTo(X, Y, X + w, Y, r);
    x.closePath();
  };
  const shape = (): void => {
    x.save();
    if (side === 'left') {
      x.translate(128, 0);
      x.scale(-1, 1);
    }
    rr(30, 56, 66, 58, 20);
    x.fill();
    x.stroke();
    for (const [fx, fy, fh] of [[34, 20, 50], [51, 9, 58], [68, 11, 56], [85, 22, 46]]) {
      rr(fx, fy, 14, fh, 7);
      x.fill();
      x.stroke();
    }
    x.save();
    x.translate(34, 86);
    x.rotate(-0.9);
    rr(-7, -38, 14, 38, 7);
    x.fill();
    x.stroke();
    x.restore();
    x.restore();
  };
  x.lineWidth = 8;
  x.strokeStyle = x.fillStyle = 'rgba(10,8,20,0.85)'; // (el contorno oscuro: se lee sobre cualquier fondo)
  shape();
  x.lineWidth = 0.01;
  x.strokeStyle = x.fillStyle = col;
  shape();
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '56px Bungee, sans-serif';
  x.lineWidth = 7;
  x.strokeStyle = 'rgba(10,8,20,0.9)';
  const ch = side === 'left' ? 'I' : 'D';
  x.strokeText(ch, 63, 88);
  x.fillStyle = '#fff';
  x.fillText(ch, 63, 88);
  t.needsUpdate = true;
}

export class TouchLook {
  readonly root = new Group();
  readonly floor = new FloorLight();
  private readonly pool: Record<Kind, Item[]> = { ring: [], gem: [], pad: [] };
  private readonly live: Item[] = [];
  private readonly v = new Vector3();
  private readonly q = new Quaternion();
  private built = false;

  /** Los que suele haber a la vez, hechos en el menú (con el cómic puesto y sus sombreadores compilados). */
  build(): void {
    if (this.built) return;
    this.built = true;
    this.root.add(this.floor.mesh);
    for (let i = 0; i < 6; i++) this.give(this.make('ring', 'left', true));
    for (let i = 0; i < 6; i++) this.give(this.make('gem', i % 2 ? 'right' : 'left', true));
    for (let i = 0; i < 4; i++) this.give(this.make('pad', i % 2 ? 'right' : 'left', true));
    // (la inicial de la mano, con la letra del juego en cuanto llega)
    void document.fonts?.load('56px Bungee').then(() => {
      for (const s of iconTex.keys()) drawIcon(s);
    }).catch(() => {});
  }

  private make(kind: Kind, side: Side, warm: boolean): Item {
    const p: TouchRingParts & Partial<TouchGemParts> = kind === 'ring' ? createTouchRing(TCH_COL.head) : kind === 'gem' ? createTouchGem(TCH_COL[side]) : createTouchPad(TCH_COL[side]);
    const icon = p.icon ?? null, iconMat = p.iconMat ?? null;
    if (iconMat) iconMat.map = handIcon(side);
    comicScan(p.grp, () => false);
    if (warm) warmKeep(p.grp);
    return { kind, grp: p.grp, solid: p.solid, glow: p.glow, U: p.U, icon, iconMat, side, t: null, end: 0, age: 0, scale: 1, col: 0xffffff, lit: 0 };
  }
  private give(it: Item): void {
    this.pool[it.kind].push(it);
  }

  /** Sale un objetivo nuevo. */
  add(t: TouchTarget): void {
    this.build();
    const kind: Kind = t.part === 'head' ? 'ring' : t.move === 'floor' ? 'pad' : 'gem', P = this.pool[kind];
    // (de esa mano, si hay; si no, el que haya, con la otra silueta)
    let i = P.length - 1;
    if (kind !== 'ring') for (let j = i; j >= 0; j--) if (P[j].side === t.hand) {
      i = j;
      break;
    }
    const it = i >= 0 ? P.splice(i, 1)[0] : this.make(kind, t.hand, false), U = it.U;
    it.t = t;
    it.end = 0;
    it.age = 0;
    it.lit = 0;
    it.col = t.gold ? TCH_GOLD : t.part === 'head' ? TCH_COL.head : TCH_COL[t.hand];
    it.scale = kind === 'ring' ? t.r * 1.25 : 1;
    if (it.iconMat && it.side !== t.hand) {
      it.side = t.hand;
      it.iconMat.map = handIcon(t.hand);
    }
    if (it.icon) it.icon.visible = true;
    if (it.iconMat) it.iconMat.opacity = 1;
    U.uInk.value = COMIC.on ? 1 : 0;
    U.uCol.value.set(it.col);
    U.uBreak.value = U.uOff.value = U.uPress.value = U.uNear.value = U.uWave.value = U.uSpin.value = 0;
    U.uLeft.value = U.uFade.value = 1;
    it.grp.visible = true;
    it.grp.quaternion.identity();
    it.grp.scale.setScalar(it.scale);
    it.grp.position.copy(t.from);
    this.root.add(it.grp);
    this.live.push(it);
  }

  private of(t: TouchTarget): Item | null {
    for (const it of this.live) if (it.t === t) return it;
    return null;
  }

  /** Tocado: estalla hacia fuera y hacia donde miras (`fwd`); `big`, perfecto: el aro de luz, más ancho. */
  hit(t: TouchTarget, fwd: Vector3, big: boolean): void {
    const it = this.of(t);
    if (!it) return;
    this.end(it, 1);
    const U = it.U;
    if (it.icon) it.icon.visible = false;
    if (it.kind === 'pad') {
      U.uPress.value = 0.03;
      U.uBreak.value = 1e-3;
      return;
    }
    U.uBreak.value = 1e-3;
    U.uWave.value = it.kind === 'ring' ? (big ? 1.15 : 0.8) : big ? 0.42 : 0.3;
    this.fling(it, fwd, it.kind === 'ring' ? 2.4 : 1.1, 1.6);
  }

  /** Fallado: se apaga y, enseguida, se rompe y cae por delante de ti. */
  miss(t: TouchTarget): void {
    const it = this.of(t);
    if (!it) return;
    this.end(it, 2);
    if (it.iconMat) it.iconMat.opacity = 0.35;
  }

  private end(it: Item, how: 1 | 2): void {
    it.end = how;
    it.age = 0;
    it.t = null;
  }

  // hacia dónde vuelan los trozos (m/s) y lo que les tira el suelo (m/s²), en el espacio de la pieza
  private fling(it: Item, dir: Vector3, speed: number, g: number): void {
    const U = it.U, s = it.kind === 'gem' ? 0.095 : it.scale;
    it.glow.quaternion.copy(it.solid.quaternion);
    this.q.copy(it.grp.quaternion).multiply(it.solid.quaternion).invert();
    U.uFwd.value.copy(dir).multiplyScalar(speed / s).applyQuaternion(this.q);
    U.uG.value.set(0, -g / s, 0).applyQuaternion(this.q);
  }

  /** La lógica lo quita: si no se ha juzgado (se acabó la ronda), fuera ya. */
  gone(t: TouchTarget): void {
    const it = this.of(t);
    if (it) this.drop(it);
  }
  private drop(it: Item): void {
    const i = this.live.indexOf(it);
    if (i >= 0) this.live.splice(i, 1);
    it.t = null;
    it.grp.parent?.remove(it.grp);
    this.give(it);
  }

  clear(): void {
    while (this.live.length) this.drop(this.live[this.live.length - 1]);
    this.floor.begin(0);
    this.floor.end();
    VIEW.comingN = 0;
  }

  /**
   * Cada fotograma: `clk`, el reloj de la lógica; `pulse`, el pulso de la música (0-1); `mode`, cómo se mira: de pie (los charcos de luz),
   * en plancha (además, el carril por delante) o boca arriba (el suelo no se ve).
   */
  step(dt: number, clk: number, pulse: number, mode: 'up' | 'prone' | 'supine'): void {
    const F = this.floor;
    F.begin(dt);
    let n = 0;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const it = this.live[i], U = it.U, G = it.grp, t = it.t;
      U.uT.value = (U.uT.value + dt) % 1000;
      U.uPulse.value = pulse;
      if (!t) {
        if (this.ending(it, dt)) this.drop(it);
        else if (mode !== 'supine' && it.end === 1) F.pool(G.position, it.col, 1.6 * Math.max(0, 1 - it.age * 2.2));
        continue;
      }
      const near = t.mode === 'wait' || t.mode === 'hold';
      it.lit = Math.min(1, it.lit + dt * 2.5); // (sale de la boca de la compuerta encendiéndose)
      U.uOff.value = 1 - it.lit;
      U.uNear.value += ((near ? 1 : 0) - U.uNear.value) * Math.min(1, dt * 10);
      // (el tubo se va vaciando mientras te espera; en la plancha se llena con lo que aguantas)
      U.uLeft.value = t.mode === 'hold' ? Math.min(1, t.held / Math.max(0.1, t.hold)) : t.mode === 'wait' ? Math.max(0.001, 1 - (clk - t.arriveAt) / Math.max(0.1, t.win)) : 1;
      G.position.copy(t.at);
      if (it.kind === 'ring') {
        G.quaternion.copy(t.q);
        G.scale.setScalar(it.scale * (1 + pulse * 0.05));
        U.uSpin.value -= dt * (near ? 2.2 : 1.1); // (las flechas giran; más deprisa a tu alcance)
      } else if (it.kind === 'gem') {
        const s = 1 + pulse * 0.18 + (near ? 0.07 * Math.sin(U.uT.value * 9) : 0);
        it.solid.rotation.set(Math.sin(U.uT.value * 1.3 + t.ph) * 0.28, it.solid.rotation.y + dt * 1.9, 0);
        G.scale.setScalar(s);
      } else {
        // (en el suelo; esperando, la tapa sube y baja llamando a golpearla)
        G.position.y = 0.004;
        U.uPress.value = near ? 0.006 + 0.006 * Math.sin(U.uT.value * 9) : 0;
      }
      if (mode !== 'supine') {
        F.pool(t.at, it.col, it.lit * (near ? 1.15 : 0.95) * (1 + pulse * 0.25));
        if (mode === 'prone' && !near) F.lane(t.at, t.pos, it.kind === 'ring' ? t.r * 2 : 0.24, 1.9, it.col, it.lit * 0.75);
      }
      // (los avisos se apartan de lo que llega: src/ui/view-panels.ts)
      const C = VIEW.coming[n] ?? (VIEW.coming[n] = { p: new Vector3(), r: 0 });
      C.p.copy(G.position);
      C.r = it.kind === 'ring' ? t.r * 1.7 : 0.16;
      n++;
    }
    VIEW.comingN = n;
    F.end();
  }

  // acaba lo suyo; true cuando ya no hay nada que ver
  private ending(it: Item, dt: number): boolean {
    const U = it.U;
    it.age += dt;
    U.uNear.value = 0;
    if (it.end === 1) {
      U.uBreak.value = Math.max(1e-3, it.age);
      if (it.kind === 'pad') {
        // la tapa, hundida, da un fogonazo; luego se apaga y se mete en el suelo
        const k = Math.min(1, it.age / 0.4);
        U.uCol.value.set(it.col).lerp(WHITE, 1 - k);
        U.uOff.value = Math.max(0, (it.age - 0.35) / 0.25);
        it.grp.position.y = 0.004 - 0.075 * smooth(Math.min(1, Math.max(0, (it.age - 0.5) / 0.3)));
      }
      return it.age >= HIT_T;
    }
    U.uOff.value = Math.min(1, it.age / 0.08);
    if (it.kind === 'pad') {
      it.grp.position.y = 0.004 - 0.075 * smooth(Math.min(1, Math.max(0, (it.age - 0.45) / 0.35)));
      if (it.icon && it.age > 0.45) it.icon.visible = false;
      return it.age >= 0.85;
    }
    const b = it.age - MISS_BREAK;
    if (b > 0) {
      if (U.uBreak.value === 0) {
        // (por delante de ti, para que se vean caer: donde esperaba quedaba pegado al cuerpo)
        this.fling(it, this.v.set(0, 0.35, -1).normalize(), it.kind === 'ring' ? 1.6 : 0.7, 4.9);
        if (it.icon) it.icon.visible = false;
      }
      U.uBreak.value = b * 0.8;
    }
    return it.age >= MISS_T;
  }
}
const WHITE = new Color(0xffffff);
const smooth = (t: number): number => t * t * (3 - 2 * t);
