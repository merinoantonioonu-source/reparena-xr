/**
 * Los enemigos y los jefes de la Travesía sobre el recorrido: cómo se ven y cómo se mueven (cuándo salen, andan, atacan o te dan lo decide
 * la lógica, plat/runner.ts). Los del catálogo, con su cuerpo vivo (src/combat/mob.ts y winged.ts): te ven, rugen y se te echan encima
 * corriendo; el zarpazo o el tajo empieza a tiempo de llegar a la vez que tú, lo esquives o no; si te dan, se crecen y, si no, muerden el
 * aire. Los jefes golpean el suelo al cortarte el paso, echan el brazo atrás y aguantan ahí antes de lanzar, se doblan cuando les caes
 * encima y, derrotados, se desploman. Antes iban derechos y tiesos, y mordían cuando ya habías pasado.
 *
 * Los suyos de cada uno se hacen en el menú y se reutilizan: en plena ronda no se crea nada.
 */
import { AssetManager, Group, Vector3, type Object3D } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { Mob } from '../../combat/mob.js';
import { Winged, type Air } from '../../combat/winged.js';
import { GAME, HOOKS, LITE } from '../../core/state.js';
import { foeShadow } from '../../style/foot-shadow.js';
import { PAL, vfx } from '../../style/vfx.js';
import { warmKeep } from '../../style/warm.js';
import { DOCK_W, GROUND_Y, SEA_Y } from './plat/pieces.js';
import type { Runner } from './plat/runner.js';
import type { FloorStyle } from './plat/worlds.js';
import { ASIDE_U, BOSS_HP, BOSS_Z, BOSSES, type BossShot, CRAB_U, FIRE_WIND, FOE_WALK, FORK_U, type Piece, type PlatPos, QUAKE_WIND, SPIT_WIND } from './plat/types.js';

/** Los enemigos: su fila en el catálogo, lo que mide su modelo (m, a escala 1), lo alto que se ven (m: la seta, por la rodilla, para
 * pisarla; el cangrejo, bajo y ancho, a un lado) y su voz. Cuántos de cada uno se preparan. */
export const FOE_LOOK = {
  foe: { def: 'mushroom', asset: 'foe-mushroom', nat: 2.07, h: 0.6, voice: 'mushroom', pool: 5 },
  side: { def: 'crab', asset: 'foe-crab', nat: 1.57, h: 0.42, voice: 'crab', pool: 5 },
  // (los nuevos: la abeja y el murciélago en picado, la calavera que bota, el cíclope y el demonio, a un lado)
  bee: { def: 'bee', asset: 'foe-bee', nat: 1.9, h: 0.6, voice: 'bee', pool: 3 },
  bat: { def: 'bat', asset: 'foe-bat', nat: 1.75, h: 0.6, voice: 'bat', pool: 3 },
  skull: { def: 'skull', asset: 'foe-skull', nat: 1.55, h: 0.5, voice: 'skull', pool: 3 },
  quake: { def: 'cyclops', asset: 'foe-cyclops', nat: 1.67, h: 1.6, voice: 'cyclops', pool: 2 },
  fire: { def: 'demon', asset: 'foe-demon', nat: 1.62, h: 1.4, voice: 'demon', pool: 2 },
  // (en las islas, el que lanza la bola de fuego es un dragón que vuela a un lado: no hay suelo donde ponerse)
  dragon: { def: 'dragon', asset: 'foe-dragon', nat: 1.65, h: 1.3, voice: 'dragon', pool: 2 },
  // (en la costa: los piratas de Quaternius; el tiburón pirata llega corriendo y el esqueleto, a un lado)
  sharky: { def: 'sharky', asset: 'foe-sharky', nat: 1.56, h: 1.56, voice: 'sharky', pool: 2 },
  mako: { def: 'mako', asset: 'foe-mako', nat: 1.59, h: 1.59, voice: 'mako', pool: 2 },
  skeleton: { def: 'skeleton', asset: 'foe-skeleton', nat: 1.5, h: 1.5, voice: 'skeleton', pool: 3 },
} as const;
export type Look = keyof typeof FOE_LOOK;
const LOOKS = Object.keys(FOE_LOOK) as Look[];
/** El aspecto de una pieza que es un enemigo (o null): la abeja o el murciélago, según su `n`. */
export const lookOf = (p: Piece): Look | null =>
  p.k === 'dive' ? (p.n >= 2 ? (p.n === 2 ? 'sharky' : 'mako') : p.n % 2 ? 'bat' : 'bee') : p.k === 'side' && p.n === 1 ? 'skeleton' : p.k === 'fire' && p.n ? 'dragon' : p.k in FOE_LOOK ? (p.k as Look) : null;

/** Lo que avanzan sus gestos de andar y de correr a su velocidad (m/s, a escala 1): los monstruitos y los piratas (como en Combate). */
const GAIT = { walk: 1.1, run: 3.4 }, GAIT_PIRATE = { walk: 0.7, run: 2.6 };
/** Los que vuelan. */
const FLY: readonly Look[] = ['bee', 'bat', 'dragon'];
/** Los que esperan a un lado hasta que llegas (no andan) y los que vienen de pie por el centro. */
const ASIDE: readonly Look[] = ['quake', 'fire', 'dragon'], TALL: readonly Look[] = ['sharky', 'mako'];
/** Lo que dura cada gesto que no se repite (s): morder, chafarse (y lo que tarda en esfumarse la seta pisada). */
const BITE_T = 0.9, SQUASH_T = 0.14, DIE_T = 1.1;
/** Lo que tarda en llegar cada golpe desde que lo empieza (s: antes de que llegues) y cada cuánto levanta polvo al correr (s). */
const STRIKE_T = 0.45, DUST_T = 0.2;
/** Lo cerca de tu cara que llega, como mucho, lo que vuela o lo que viene a ras de suelo estando tú en plancha, y los que vienen de pie (m). */
const FACE_FLY = 0.6, FACE_LOW = 0.6, FACE_TALL = 1;

/** El jefe del mundo: lo alto que se ve (m: más que tú), lo que dura su salto hacia atrás tras tu supersalto (s) y lo alto que sube en él
 * (m), lo que tarda en esfumarse derrotado (s), a qué distancia te ve venir (m) y lo que tarda su puñetazo al empezar la pelea (s). */
export const BOSS_H = 2;
const LEAP_T = 0.75, LEAP_UP = 1.4, BOSS_FADE = 2.2, BOSS_SEE = 14, BOSS_SLAM = 0.75;

/** Un enemigo hecho (se reutiliza): su cuerpo, la pieza que es ahora y lo que está haciendo. */
interface FoeRig {
  kind: Look;
  root: Group;
  /** Los que andan y los que vuelan. */
  m: Mob | null;
  W: Winged | null;
  p: Piece | null;
  /** Lo que hace: venir o esperar (según la pieza), morder (te ha dado, o el esquivado, al aire), lanzar o chafarse. */
  act: 'live' | 'bite' | 'miss' | 'die' | 'spit';
  t: number;
  /** Apartado a un lado tras morder (m) y hacia dónde; lo que lleva saltando fuera de la pasarela (s; −1, en ella). */
  off: number;
  dir: number;
  drop: number;
  /** Lo que le falta para llegar a ti (m) y a qué paso se acerca (m/s); lo que anda él (m/s) y lo que le queda por andar. */
  d: number;
  v: number;
  own: number;
  walk: number;
  /** Ya te ha amenazado, ya ha lanzado su golpe; hacia dónde mira (rad), lo que lleva sin levantar polvo y en qué bote va. */
  seen: boolean;
  struck: boolean;
  yaw: number;
  dustT: number;
  hop: number;
}

/** Un jefe hecho (uno de cada, reutilizado): su cuerpo y lo que hace. */
interface BossRig {
  root: Group;
  m: Mob;
  p: Piece | null;
  /** Su salto hacia atrás (de dónde a dónde del sendero, y cuánto lleva: −1 sin salto), mareado, derrotado (s desde). */
  from: number;
  to: number;
  leapT: number;
  dizzy: boolean;
  dieT: number;
  starT: number;
  /** Ya te ha visto, lo que le falta a su puñetazo en el suelo (s; −1, ninguno) y lo aplastado que está tras caerle encima (0 a 1). */
  seen: boolean;
  slamT: number;
  squash: number;
  /** Lanzando (s que quedan de su gesto) y, furioso, lo que falta para que vuelva a resoplar humo (s). */
  windT: number;
  snortT: number;
}

/** Lo que le hace falta de la Travesía. */
export interface FoeHost {
  /** Su mundo (baja y sube contigo) y la partida. */
  root: Object3D;
  runner: Runner;
  /** La altura de tus ojos de pie (m) y dónde están ahora (en su mundo). */
  calibRef(): number;
  eye(): Vector3;
  /** Lo que sube el suelo en `s` y un punto del recorrido, en la arena. */
  gy(s: number): number;
  /** Cómo es el suelo en `s` (la pasarela sobre la hierba, el risco, las islas o el muelle sobre el mar). */
  floorAt(s: number): FloorStyle;
  world3(at: PlatPos, out: Vector3): Vector3;
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export class TrekFoes {
  /** Los enemigos hechos (libres o con su pieza) y cuál lleva cada pieza (por su id). */
  private readonly rigs: FoeRig[] = [];
  private readonly rigOf = new Map<number, FoeRig>();
  private readonly bosses: BossRig[] = [];
  /** Qué toca hacer (las especies y, detrás, los jefes): de una en una, un fotograma cada una, que todas de golpe era un tirón. */
  private made = 0;
  private clock = 0;
  private readonly bp = new Vector3();
  private readonly at = new Vector3();
  private readonly v = new Vector3();
  private readonly to = new Vector3();
  private readonly dive = new Vector3();

  constructor(private readonly H: FoeHost) {}

  /** Un paso cada fotograma: los de una especie o un jefe, en cuanto su modelo esté cargado (precompilados en el menú: sin tirón al salir
   * el primero). */
  prepare(): void {
    const i = this.made;
    if (i < LOOKS.length) {
      if (!Mob.ready(FOE_LOOK[LOOKS[i]].asset)) return;
      this.build(LOOKS[i]);
    } else if (i < LOOKS.length + BOSSES.length) {
      if (!Mob.ready(BOSSES[i - LOOKS.length].asset)) return;
      this.buildBoss(i - LOOKS.length);
    } else return;
    this.made++;
  }

  /** Los suyos de la especie (`pool`), escondidos hasta que salga su pieza. */
  private build(kind: Look): void {
    const L = FOE_LOOK[kind], fly = FLY.includes(kind);
    for (let i = 0; i < L.pool; i++) {
      const W = fly ? Winged.make(L.def, L.h) : null, m = W ? null : Mob.make(L.asset, L.h / L.nat)!, root = W?.g ?? new Group();
      if (m) root.add(m.model);
      root.name = `travesia-${kind}-${i}`;
      root.visible = false;
      this.H.root.add(root);
      this.rigs.push({ kind, root, m, W, p: null, act: 'live', t: 0, off: 0, dir: 1, drop: -1, d: 99, v: 0, own: 0, walk: 0, seen: false, struck: false, yaw: 0, dustT: 0, hop: 0 });
    }
    warmKeep(AssetManager.getGLTF(L.asset)!.scene);
    // (las piezas que salieron antes de tener los modelos)
    for (const p of this.H.runner.live) if (lookOf(p) === kind) this.take(p);
  }

  /** Un enemigo libre para la pieza p (si no hay, no se ve: con los de cada uno no pasa). */
  take(p: Piece): void {
    if (this.rigOf.has(p.id)) return;
    const kind = lookOf(p), r = this.rigs.find((x) => x.kind === kind && !x.p);
    if (!r) return;
    Object.assign(r, { p, act: 'live', t: 0, off: 0, drop: -1, d: p.at + p.walk - this.H.runner.dist, v: 0, own: 0, walk: p.walk, seen: false, struck: false, yaw: NaN, dustT: 0, hop: 0 });
    r.dir = p.k === 'side' ? p.side || 1 : p.id % 2 ? 1 : -1;
    r.root.visible = true;
    r.root.scale.set(1, 1, 1);
    this.rigOf.set(p.id, r);
    if (r.W) r.W.reset();
    else {
      r.m!.reset();
      r.m!.go('Idle', 0.9 + 0.2 * Math.random());
    }
  }

  /** La pieza p ya no está: el suyo, libre. */
  drop(p: Piece): void {
    const r = this.rigOf.get(p.id);
    if (r) this.free(r);
    const b = this.bosses.find((x) => x.p === p);
    if (b) this.freeBoss(b);
  }
  private free(r: FoeRig): void {
    if (r.p) this.rigOf.delete(r.p.id);
    r.p = null;
    r.root.visible = false;
  }
  /** Los que se ven ahora y qué hacen (las pruebas y el diagnóstico). */
  seen(): string[] {
    return this.rigs.filter((r) => r.p && r.root.visible).map((r) => `${r.kind}:${r.act}`);
  }
  /** Nadie a la vista. */
  clear(): void {
    for (const r of this.rigs) this.free(r);
    this.rigOf.clear();
    for (const b of this.bosses) this.freeBoss(b);
  }

  /** Lo que le pasa al enemigo de la pieza p: te ha dado, lo has esquivado, lo has pisado o lanza lo suyo. */
  act(p: Piece, act: FoeRig['act']): void {
    const r = this.rigOf.get(p.id);
    if (!r) return;
    r.act = act;
    r.t = 0;
    const m = r.m;
    if (!m) return; // (los que vuelan: su gesto sale de lo que hacen)
    if (act === 'spit') m.strike(r.kind === 'quake' ? 'Smash' : 'Attack', r.kind === 'quake' ? QUAKE_WIND : r.kind === 'side' ? SPIT_WIND : FIRE_WIND);
    else if (act === 'die') {
      // la seta, pisada: se chafa, revienta en esporas y se queda aplastada
      m.hurt(this.v.set(0, -1, 0), 4);
      m.play('Death', 1.3, true);
      m.feel(0, 'dead', 1);
      r.root.getWorldPosition(this.at).y += 0.12;
      vfx().puffs(this.at, 7, 0.16, 0.9, PAL.dust, 0.5, 0.6, 2.4, 0.6);
      vfx().bits(this.at, 10, 0.035, 2.6, 0.8, PAL.slime, 1, 1);
    } else if (!r.struck) this.blow(r, 0.12);
  }

  /** Lanza su golpe, que llega dentro de `wait` s: el zarpazo, la dentellada o el tajo. */
  private blow(r: FoeRig, wait: number): void {
    r.struck = true;
    r.m!.strike(r.kind === 'foe' || r.kind === 'skull' ? 'Bite_Front' : TALL.includes(r.kind) || r.kind === 'skeleton' ? 'Sword' : 'Attack', wait);
  }

  /** De dónde sale lo que escupe o lanza el de la pieza p (en la arena); false si no se ve. */
  spitFrom(p: Piece, out: Vector3): boolean {
    const r = this.rigOf.get(p.id);
    if (!r || !r.root.visible) return false;
    if (r.W) return !!r.W.muzzle(out);
    const B = r.m!.body;
    if (r.kind === 'side') return !!B?.muzzle(out);
    if (!B?.hands(out, r.kind === 'quake')) return false;
    if (r.kind === 'fire') out.y += 0.14;
    return true;
  }

  /** Cada fotograma: dónde está cada enemigo (en su sitio del sendero, viniendo hacia ti), hacia dónde mira y su gesto. */
  update(dt: number): void {
    this.clock += dt;
    const R = this.H.runner, lite = LITE.on, eye = this.H.eye(), going = GAME.phase === 'playing' && !GAME.between && !GAME.paused;
    for (const r of this.rigs) {
      const p = r.p;
      if (!p) continue;
      r.t += dt;
      // lo que le falta para llegar a ti, a qué paso se acerca y lo que anda él
      const d = p.at + p.walk - R.dist;
      if (dt > 0) {
        r.v += (clamp((r.d - d) / dt, 0, 20) - r.v) * Math.min(1, dt * 8);
        r.own += (clamp((r.walk - p.walk) / dt, 0, 5) - r.own) * Math.min(1, dt * 8);
      }
      r.d = d;
      r.walk = p.walk;
      const eta = r.v > 0.3 ? (d - 0.25) / r.v : 99;
      if (r.act === 'miss' && r.t > BITE_T) r.act = 'live';
      if ((r.act === 'bite' || r.act === 'spit') && r.t > BITE_T) r.act = 'live';
      if (r.W) this.stepFlyer(r, p, dt, eta, eye, lite);
      else this.stepWalker(r, p, dt, eta, eye, lite, going);
    }
    this.stepBosses(dt, lite);
  }

  // los que vuelan: la abeja y el murciélago, que bajan en picado hacia tu cabeza; el dragón de las islas, en el aire a un lado
  private stepFlyer(r: FoeRig, p: Piece, dt: number, eta: number, eye: Vector3, lite: boolean): void {
    const R = this.H.runner, W = r.W!, hover = r.kind === 'dragon', c = this.H.calibRef();
    // (en picado: baja desde lo alto mientras se acerca, hasta la altura de tu cabeza al llegar; pasado, sigue de largo hacia arriba y se
    // pierde. En plancha, con la cabeza hacia el suelo, no se veía lo que viene por arriba: llega a ras de las tablas y, en el último metro,
    // te salta a la cara; el que se queda a un lado, también más bajo)
    const near = clamp(1 - (r.d - 0.5) / 1.3, 0, 1);
    let y = hover ? (R.prone ? 0.5 : 1.35) + 0.22 * Math.sin(this.clock * 2.3 + p.id) : R.prone ? 0.32 + (c - 0.42) * near * near * (3 - 2 * near) : c - 0.1 + 1.6 * Math.min(1, p.walk / FOE_WALK), u = (hover ? p.side * ASIDE_U : 0) + p.lane * FORK_U - R.uShift;
    let st: Air = hover ? (r.act === 'spit' && r.t < FIRE_WIND ? 'wind' : 'hold') : p.woke ? (eta < 0.75 ? 'strike' : 'in') : 'hold';
    if (!hover) {
      if (p.judged) {
        if (r.act === 'live') r.act = 'miss'; // (para contar desde que pasó)
        r.off += dt;
        y += 2.4 * r.off;
        u += r.dir * 1.4 * r.off;
        st = r.off < 0.12 ? 'strike' : 'leave';
        const k = Math.max(0, 1 - Math.max(0, r.off - 0.5) / 0.4);
        if (k <= 0) {
          this.free(r);
          return;
        }
        r.root.scale.setScalar(k);
      } else u += 0.22 * Math.sin(this.clock * 2.1 + p.id) * Math.min(1, Math.max(0, p.walk) / 2); // (llega haciendo eses)
    }
    R.tk.bend(p.at + p.walk, u, this.bp);
    const g = this.H.gy(p.at + p.walk), P = r.root.position.set(this.bp.x, y + g, this.bp.z);
    // (nunca dentro de tu cara: te pasa rozando por encima)
    if (!hover) {
      this.v.copy(P).sub(eye);
      const n = this.v.length();
      if (n < FACE_FLY) P.copy(eye).add(this.v.setY(Math.abs(this.v.y) + 0.15).setLength(FACE_FLY));
    }
    r.root.visible = !lite;
    if (lite) return;
    if (!r.seen && eta < 2.2) {
      r.seen = true;
      if (!hover) SND.cry(r.root.getWorldPosition(this.at), FOE_LOOK[r.kind].voice, 1.05);
    }
    this.to.copy(eye).sub(P);
    // (en picado, el morro hacia donde baja)
    this.dive.set(this.to.x, Math.min(this.to.y, -0.4 * Math.abs(this.to.z)), this.to.z);
    W.step(dt, st, r.t, FIRE_WIND, this.to, st === 'strike' && !p.judged ? this.dive : null, hover, clamp(1.15 - eta / 3, 0.5, 1), 0, eta);
    if (Math.abs(u + R.uShift) < 1.3 && !R.fly) foeShadow(this.bp.x, this.bp.z, 0.36 * r.root.scale.x, y - 0.25, r.root.scale.x, g + R.dip);
  }

  // los que andan: vienen corriendo por la pasarela, o esperan a un lado
  private stepWalker(r: FoeRig, p: Piece, dt: number, eta: number, eye: Vector3, lite: boolean, going: boolean): void {
    const R = this.H.runner, m = r.m!, L = FOE_LOOK[r.kind], aside = ASIDE.includes(r.kind), tall = TALL.includes(r.kind), pirate = tall || r.kind === 'skeleton', B = m.body;
    const runs = p.woke && p.walk > 0 && going && r.act === 'live', s0 = p.at + p.walk;
    // tras morderte se aparta a un lado y salta de la pasarela (nunca lo atraviesas); el cíclope y el demonio ya están a un lado (el
    // tiburón pirata, que llega por el centro, también se aparta tras su tajo, te dé o no)
    if (!aside && r.act !== 'die' && (r.act === 'bite' || (r.act === 'live' && p.ok === false) || (tall && p.judged))) r.off = Math.min(1.7, r.off + dt * (tall ? 4.2 : 3));
    const u = (p.k === 'side' ? p.side * CRAB_U : aside ? p.side * ASIDE_U : 0) + r.dir * r.off + p.lane * FORK_U - R.uShift;
    // dónde: en su sitio; los de pie por el centro, y todos si estás en plancha, no se te meten en la cara: se plantan delante hasta que
    // se apartan
    const near = tall ? FACE_TALL : R.prone && p.k !== 'side' && !aside ? FACE_LOW : 0, hold = near > 0 ? Math.max(0, near - (s0 - R.dist)) * clamp(1 - r.off / 0.9, 0, 1) : 0, s = s0 + (r.act === 'die' ? 0 : hold);
    R.tk.bend(s, u, this.bp);
    const g = this.H.gy(s), floor = this.H.floorAt(s);
    // (los de un lado, en el risco: la losa, a sus lados, queda algo más baja)
    let y = aside && floor === 'cliff' ? -0.08 : 0, tilt = 0, k = 1, sy = 1;
    // fuera de las tablas (el risco es más ancho): un brinco y abajo, a la hierba, al mar o al vacío
    if (floor !== 'cliff' && !aside && r.act !== 'die' && Math.abs(u + R.uShift - p.lane * FORK_U) > DOCK_W / 2 + 0.05) {
      if (r.drop < 0) r.drop = 0;
      r.drop += dt;
      const low = floor === 'dock' ? GROUND_Y : floor === 'coast' ? SEA_Y - 0.4 : -9, y0 = 2.1 * r.drop - 4.9 * r.drop * r.drop;
      y = Math.max(low, y0);
      if (floor !== 'dock' && y0 <= low) {
        if (floor === 'coast' && !lite) {
          this.H.world3({ s, u: u + R.uShift, y: SEA_Y + 0.1 }, this.at);
          vfx().puffs(this.at, 7, 0.2, 0.8, PAL.frost, 0.8, 1.8, 2.2, 0.7);
          SND.splash(this.at);
        }
        this.free(r);
        return;
      }
    }
    if (r.kind === 'skull' && p.woke && !p.judged && going) {
      // la calavera, a botes: se encoge al caer, salta y castañetea
      const f = (this.clock * 1.9 + p.id * 0.37) % 1;
      y = 0.34 * 4 * f * (1 - f);
      tilt = 0.35 * (f - 0.5);
      sy = 1 - 0.26 * Math.exp(-f / 0.07) + 0.1 * Math.sin(Math.PI * f);
      if (f < r.hop && !lite) {
        B?.roar(0.28);
        vfx().puffs(this.H.world3({ s, u: u + R.uShift, y: 0.04 }, this.at), 2, 0.1, 0.5, PAL.dust, 0.25, 0.2, 2, 0.4);
      }
      r.hop = f;
    }
    if (r.act === 'die') {
      // la seta pisada: se chafa de golpe (con un rebote) y, al rato, se esfuma
      const q = Math.min(1, r.t / SQUASH_T), w = 0.1 * Math.exp(-(r.t - SQUASH_T) * 9) * Math.sin((r.t - SQUASH_T) * 38) * (r.t > SQUASH_T ? 1 : 0);
      sy = 1 - 0.78 * q + w;
      if (r.t > DIE_T) k = Math.max(0, 1 - (r.t - DIE_T) / 0.35);
      if (k <= 0) {
        this.free(r);
        return;
      }
    }
    const wide = 1 + (1 - sy) * 0.5;
    r.root.scale.set(wide * k, Math.max(0.15, sy) * k, wide * k);
    r.root.position.set(this.bp.x, y + g, this.bp.z);
    // hacia dónde mira: a ti (los de al lado se giran contigo cuando pasas), sin girar de golpe
    const wy = Math.atan2(eye.x - this.bp.x, eye.z - this.bp.z + 0.001);
    if (Number.isNaN(r.yaw)) r.yaw = wy;
    let dy = wy - r.yaw;
    dy -= Math.PI * 2 * Math.round(dy / (Math.PI * 2));
    if (r.act !== 'die') r.yaw += dy * Math.min(1, dt * 6);
    r.root.rotation.set(tilt, r.yaw, 0, 'YXZ');
    r.root.visible = !lite;
    if (lite) return;
    // su paso: corriendo, a la velocidad a la que de verdad avanza (sin patinar)
    if (r.act !== 'die') {
      if (runs && r.kind !== 'skull') {
        const q = L.h / L.nat, G = pirate ? GAIT_PIRATE : GAIT, run = r.own > 0.55 * G.run * q;
        m.go(run ? 'Run' : 'Walk', clamp(r.own / ((run ? G.run : G.walk) * q), 0.6, 2.6));
        r.dustT += dt;
        if (r.dustT > DUST_T && r.own > 0.4) {
          r.dustT = 0;
          vfx().puffs(this.H.world3({ s, u: u + R.uShift, y: 0.03 }, this.at), 1, 0.07 + 0.05 * L.h, 0.5, PAL.dust, 0.12, 0.25, 2, 0.35);
        }
      } else m.go('Idle', 1 + 0.6 * clamp(1 - eta / 3, 0, 1));
      // te ve: ruge con todo el cuerpo si está plantado; corriendo, sin pararse
      if (!r.seen && (eta < 2.6 || (aside && r.d < 16))) {
        r.seen = true;
        if (r.act === 'live') m.roar(0.8, aside || r.kind === 'skeleton');
      }
      // su golpe, a tiempo de llegar a la vez que tú (el que lanza desde un lado, si pasas junto a él, solo te ruge)
      if (!r.struck && !p.judged && going && eta < STRIKE_T) {
        if (!aside) this.blow(r, Math.max(0.1, eta));
        else {
          r.struck = true;
          m.roar(0.7, true);
        }
      }
    }
    const ready = r.act === 'spit' ? (r.t < 0.4 ? 'windup' : 'strike') : r.struck && r.act === 'live' && !p.judged ? 'strike' : r.act === 'bite' ? 'strike' : runs ? 'run' : '';
    if (r.act !== 'die') m.feel(r.act === 'bite' ? 1 : clamp(1.2 - eta / 3, pirate || aside ? 0.55 : 0.45, 1), ready);
    B?.ground.set(0, 0, R.v);
    m.update(dt);
    // (su sombra en las tablas; los de al lado del camino, sin ella: ahí el suelo queda más abajo)
    if (Math.abs(u + R.uShift) < 1.3 && !R.fly) foeShadow(this.bp.x, this.bp.z, 0.42 * k * wide, y, k, g + R.dip);
  }

  // ---------------------------------------------------------------- el jefe del mundo

  /** El jefe `i` (uno de cada). */
  private buildBoss(i: number): void {
    const B = BOSSES[i], m = Mob.make(B.asset, BOSS_H / B.nat)!, root = new Group();
    root.name = `travesia-jefe-${B.voice}`;
    root.add(m.model);
    root.visible = false;
    this.H.root.add(root);
    warmKeep(AssetManager.getGLTF(B.asset)!.scene);
    this.bosses.push({ root, m, p: null, from: 0, to: 0, leapT: -1, dizzy: false, dieT: -1, starT: 0, seen: false, slamT: -1, squash: 0, windT: 0, snortT: 0 });
    for (const p of this.H.runner.live) if (p.k === 'boss' && p.n % BOSSES.length === i) this.takeBoss(p);
  }
  takeBoss(p: Piece): void {
    const b = this.bosses[p.n % BOSSES.length];
    if (!b || b.p === p) return;
    Object.assign(b, { p, leapT: -1, dieT: -1, dizzy: false, seen: false, slamT: -1, squash: 0, windT: 0, snortT: 0 });
    b.root.scale.set(1, 1, 1);
    b.root.visible = true;
    b.m.reset();
    b.m.go('Idle');
  }
  private freeBoss(b: BossRig): void {
    b.p = null;
    b.root.visible = false;
  }

  /** Lo que hace el jefe: golpea el suelo al empezar, se marea (tambaleándose, con estrellas), se recupera y ruge, recibe tu supersalto (y
   * salta hacia atrás) o cae derrotado (salta, se desploma y se esfuma). */
  bossEv(p: Piece, act: string, from?: number, to?: number): void {
    const b = this.bosses.find((x) => x.p === p), voice = BOSSES[p.n % BOSSES.length].voice;
    const at = this.H.world3({ s: p.at + BOSS_Z, u: 0, y: BOSS_H }, this.at);
    if (act === 'start' || act === 'wake') {
      SND.cry(at, voice, 0.72);
      if (!b) return;
      b.dizzy = false;
      b.m.go('Idle', 1.2);
      if (act === 'start') {
        b.m.strike('Smash', BOSS_SLAM);
        b.slamT = BOSS_SLAM;
      } else b.m.roar(0.9, true);
      return;
    }
    if (act === 'dizzy') {
      if (b) {
        b.dizzy = true;
        b.m.play('HitRecieve', 0.9);
        b.m.go('Idle', 0.55);
      }
      HOOKS.sparks(at, 14, 0xffe14a);
      return;
    }
    // tu supersalto le cae encima: un golpe de polvo y chispas sobre su cabeza, se dobla y salta hacia atrás (o, derrotado, salta y cae)
    HOOKS.sparks(at, 20, 0xffd166);
    vfx().puffs(at, 8, 0.2, 0.9, PAL.dust, 1.2, 0.4, 3, 0.6);
    SND.cry(at, voice, 1.1);
    if (!b || from === undefined || to === undefined) return;
    b.dizzy = false;
    b.from = from;
    b.to = to;
    b.leapT = 0;
    b.squash = 1;
    b.windT = 0;
    if (act === 'die') b.dieT = 0;
    b.m.hurt(this.v.set(0, -0.6, 0.8), 4);
    b.m.go('Idle', 1.2);
  }

  /** Va a lanzarte algo dentro de `wind` s: de un zarpazo (la alta y la del cuerpo) o con los dos puños contra el suelo (la baja y, en
   * plancha, todas: salen de abajo). */
  bossThrow(p: Piece, shot: BossShot, wind: number): void {
    const b = this.bosses.find((x) => x.p === p);
    if (!b) return;
    b.windT = wind;
    b.m.strike(shot === 'low' || this.H.runner.prone ? 'Smash' : 'Attack', wind);
  }
  /** Dónde tiene en las manos lo que va a lanzar (en la arena; `both`, entre las dos); false si no se ve. */
  bossHand(p: Piece, both: boolean, out: Vector3): boolean {
    const b = this.bosses.find((x) => x.p === p);
    if (!b || !b.root.visible || !b.m.body?.hands(out, both)) return false;
    out.y += 0.18;
    return true;
  }
  /** Te ha dado: se crece. */
  bossGloat(p: Piece): void {
    const b = this.bosses.find((x) => x.p === p);
    if (b && b.dieT < 0 && !b.dizzy && !b.m.busy) b.m.roar(0.6, true);
  }

  // cada fotograma: el jefe en su sitio (o en su salto hacia atrás), de cara a ti
  private stepBosses(dt: number, lite: boolean): void {
    const R = this.H.runner, V = vfx();
    for (const b of this.bosses) {
      const p = b.p;
      if (!p) continue;
      let s = p.at + BOSS_Z, y = 0;
      b.windT = Math.max(0, b.windT - dt);
      if (b.leapT >= 0) {
        b.leapT += dt / LEAP_T;
        const k = Math.min(1, b.leapT);
        s = b.from + (b.to - b.from) * k * k * (3 - 2 * k);
        y = LEAP_UP * 4 * k * (1 - k);
        if (k >= 1) {
          b.leapT = -1;
          b.squash = 0.6;
          // al caer, el suelo retumba: un anillo de polvo y piedras (el jefe pesa)
          if (!lite) this.thud(s, 1.2);
          if (b.dieT < 0) b.m.roar(0.8, true);
          else {
            b.m.play('Death', 1, true);
            SND.cry(this.at, BOSSES[p.n % BOSSES.length].voice, 0.6);
          }
        }
      } else if (b.dieT >= 0) s = b.to;
      // te ve venir: ruge; y al cortarte el paso, sus puños contra el suelo
      if (!b.seen && s - R.dist < BOSS_SEE) {
        b.seen = true;
        b.m.roar(1.1, true);
        SND.cry(this.H.world3({ s, u: 0, y: BOSS_H * 0.8 }, this.at), BOSSES[p.n % BOSSES.length].voice, 0.8);
      }
      if (b.slamT >= 0 && (b.slamT -= dt) < 0 && !lite) this.thud(s - 0.7, 1.3);
      if (b.dieT >= 0) {
        b.dieT += dt;
        const k = Math.max(0, 1 - Math.max(0, b.dieT - BOSS_FADE) / 0.3);
        // (se esfuma: el humo sale de todo su cuerpo, no de un punto)
        if (k < 1 && b.dieT - dt <= BOSS_FADE)
          for (let i = 0; i < 7; i++) V.puffs(this.H.world3({ s: s + 0.75 * Math.sin(i * 2.4), u: 0.6 * Math.cos(i * 2.4), y: 0.15 + 0.13 * i }, this.at), 3, 0.3, 1.3, i % 2 ? PAL.smoke : PAL.dust, 0.6, 0.8, 2.3, 0.5);
        b.root.scale.setScalar(Math.max(0.01, k));
        if (k <= 0) {
          HOOKS.sparks(this.H.world3({ s, u: 0, y: 0.8 }, this.at), 24, 0xe8e4dc);
          this.freeBoss(b);
          continue;
        }
      } else {
        // (aplastado, vuelve a su altura como un muelle)
        b.squash = Math.max(0, b.squash - dt * 3.2);
        const q = b.squash * b.squash * (0.75 + 0.25 * Math.cos(b.squash * 18)) * 0.3;
        b.root.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
      }
      // mareado: estrellas que le giran sobre la cabeza
      if (b.dizzy && !lite) {
        b.starT += dt;
        if (b.starT > 0.45) {
          b.starT = 0;
          const a = this.clock * 4;
          R.tk.bend(s, 0.35 * Math.cos(a) - R.uShift, this.bp);
          HOOKS.sparks(this.at.set(this.bp.x, BOSS_H + 0.25 + R.dip + this.H.gy(s), this.bp.z + 0.35 * Math.sin(a)), 4, 0xffe14a);
          // (en plancha, también a sus pies: es lo que se ve con la cabeza hacia el suelo)
          if (R.prone) HOOKS.sparks(this.at.set(this.bp.x, 0.15 + R.dip + this.H.gy(s), this.bp.z + 0.35 * Math.sin(a)), 4, 0xffe14a);
        }
      }
      b.root.visible = !lite;
      const ry = R.tk.bend(s, -R.uShift, this.bp);
      b.root.position.set(this.bp.x, y + this.H.gy(s), this.bp.z);
      const w = b.dizzy ? 1 : 0;
      b.root.rotation.set(0.07 * w * Math.sin(this.clock * 2.1), ry, 0.12 * w * Math.sin(this.clock * 2.9), 'YXZ');
      if (lite) continue;
      const wounds = Math.min(1, p.got / BOSS_HP);
      // (cada supersalto que recibe lo enfurece: los ojos, encendidos, y la cabeza, echando humo; y lanza más deprisa: `BOSS_FURY`)
      b.m.feel(0.3 + 0.35 * Math.min(2, p.got), b.dieT > LEAP_T ? 'dead' : b.dizzy ? 'dizzy' : b.windT > 0.12 ? 'windup' : b.windT > 0 ? 'strike' : '', b.dieT >= 0 ? 1 : 0.8 * wounds);
      b.m.body?.ground.set(0, 0, R.v);
      b.m.update(dt);
      if (p.got && b.dieT < 0 && b.leapT < 0 && !b.dizzy && (b.snortT -= dt) < 0) {
        b.snortT = p.got > 1 ? 0.07 : 0.16;
        for (const side of [-1, 1]) {
          this.H.world3({ s: s - 0.1, u: 0.42 * side - R.uShift, y: y + 0.86 * BOSS_H }, this.at);
          V.matter.emit(this.at.x, this.at.y, this.at.z, side * (0.4 + 0.4 * p.got) * (0.7 + 0.6 * Math.random()), 0.7 + 0.5 * Math.random(), 0.2, 0.13, 3.2, 1, PAL.soot[0], PAL.soot[1], 0.8, 1.6, -0.3);
        }
      }
      foeShadow(this.bp.x, this.bp.z, 0.95 * b.root.scale.x, y, 1, this.H.gy(s) + R.dip);
    }
  }

  // el suelo retumba en `s`: un anillo de polvo, piedras y el golpe
  private thud(s: number, k: number): void {
    const at = this.H.world3({ s, u: 0, y: 0.05 }, this.at), V = vfx();
    V.shockRing(at, k);
    V.bits(at, 12, 0.06, 3.5, 1, PAL.debris);
    SND.stomp(at);
  }
}
