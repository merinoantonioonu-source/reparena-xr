/**
 * Lo que se ve de los retos con bichos de la cuerda (src/modes/bars/rope-trials.ts; «Retos en la cuerda» del usuario): los
 * murciélagos que pasan rozándote la cara por un lado y luego por el otro, el cangrejo que baja andando por el cable hacia tu
 * mano, el tirador (el cíclope, o el yeti en la cima) de pie en el suelo a un lado, que se echa atrás y lanza, la abeja que se
 * te planta delante de la cara y, con el turbo, las estelas de viento que te pasan a los lados. Y los de agarre y fuerza: la barra
 * que arde de un lado (el remo a una mano), la gema a tu alcance (cogerla con una mano) y las ramas heladas por encima y por
 * debajo (aguantar a media altura); el cable que cruje (los remos lentos) lo tiembla la escena. Los bichos, los del catálogo
 * (los monstruitos de Quaternius); lo que lanzan, las bolas de los jefes (src/style/missile-fx.ts). Todo hecho al empezar y
 * reutilizado: en plena ronda no se crea nada.
 *
 * Lo que vuela (murciélagos, abeja, lo que lanza el tirador) va en el mundo, respecto a tu cabeza; lo que está en la montaña o en
 * el cable (el tirador, el cangrejo), en el grupo del recorrido (`track`), que baja contigo al subir.
 */
import { AdditiveBlending, BoxGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry, Quaternion, Vector3 } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { Mob } from '../../combat/mob.js';
import { PAL, vfx } from '../../style/vfx.js';
import { Missile } from '../../style/missile-fx.js';
import { warmKeep } from '../../style/warm.js';
import { batSide, shooterOf, TRIAL, trialEnd, type Trial } from './rope-trials.js';
import type { RopeCourse } from './rope.js';
import type { LookFrame } from './rope-trials-look.js';

/** Un bicho del catálogo, a su tamaño y vivo (src/combat/mob.ts), en el grupo que lo lleva; `did`, el último gesto que ha hecho (para
 * no repetirlo). */
interface Critter {
  g: Group;
  m: Mob;
  did: number;
}
/** El tirador: además, su bola, a qué altura está el suelo que pisa y desde dónde lanza (sus puños, al soltarla). */
interface Shooter {
  c: Critter;
  ball: Missile;
  id: number;
  y: number;
  from: Vector3;
  thrown: boolean;
  passed: boolean;
}
/** Lo que tarda en caer de su salto al llegar y cuándo se va de otro, acabado su reto (s). */
const LEAP_IN = 0.45, LEAP_OUT = 0.75;
/** Los murciélagos (dos bandadas de tres: la que pasa y la siguiente) y lo lejos que vienen (m). */
const BATS = 6, BAT_FROM = 9;
/** El cangrejo: de dónde sale, por el cable (m por delante de tus manos). */
const CRAB_FROM = 4.5;
/** Dónde puede ponerse el tirador: lo que se adelanta (m) y lo lejos de la cuerda (m). */
const SHOOT_AHEAD = [8, 11, 14], SHOOT_U = [8, 10, 13, 16, 20, 25];
const STREAKS = 22;

export class RopeFoesLook {
  readonly root = new Group();
  private bats: Critter[] = [];
  private crab: Critter | null = null;
  private bee: Critter | null = null;
  private shooters: Record<'cyclops' | 'yeti', Shooter | null> = { cyclops: null, yeti: null };
  private streaks: InstancedMesh | null = null;
  private streakMat: MeshBasicMaterial | null = null;
  private readonly v = new Vector3();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly aim = new Vector3();
  private readonly m4 = new Matrix4();
  private readonly q = new Quaternion();
  private readonly sc = new Vector3();
  private readonly fwdZ = new Vector3(0, 0, 1);
  private readonly upY = new Vector3(0, 1, 0);
  /** La barra que arde (un brillo naranja sobre ella), la gema y las dos ramas heladas; y cuándo tocan las chispas. */
  private fire: Mesh | null = null;
  private gem: Mesh | null = null;
  private branches: Mesh[] = [];
  private sparkT = 0;

  constructor(parent: Object3D, private readonly track: Object3D, private readonly sparks: (p: Vector3, n: number, c: number) => void = () => {}) {
    parent.add(this.root);
  }

  // un bicho del catálogo (si ya está cargado), a `h` m de alto, en `into`
  private critter(asset: string, nat: number, h: number, into: Object3D, fly = ''): Critter | null {
    const m = fly ? Mob.flyer(fly, asset, h / nat) : Mob.make(asset, h / nat);
    if (!m) return null;
    const g = new Group();
    g.add(m.model);
    g.visible = false;
    into.add(g);
    return { g, m, did: -1 };
  }

  // lo que falte por hacer (cada bicho, en cuanto su modelo está cargado)
  private build(): void {
    if (this.bats.length < BATS)
      for (let i = this.bats.length; i < BATS; i++) {
        const c = this.critter('foe-bat', 1.75, 0.32, this.root, 'bat');
        if (!c) break;
        c.m.flap('bat', 1.2);
        this.bats.push(c);
      }
    if (!this.crab && (this.crab = this.critter('foe-crab', 1.57, 0.24, this.track))) this.crab.m.go('Walk', 2.2);
    this.bee ??= this.critter('foe-bee', 1.9, 0.26, this.root, 'bee');
    // (los tiradores, grandes: se ven bien de lejos, en su roca)
    for (const [k, asset, kind, size] of [['cyclops', 'foe-cyclops', 'meteor', 0.2], ['yeti', 'foe-yeti', 'snow', 0.22]] as const) {
      if (this.shooters[k]) continue;
      const c = this.critter(asset, 1.67, 2.7, this.track);
      if (!c) continue;
      c.m.go('Idle');
      const ball = new Missile({ kind, size });
      this.root.add(ball.group);
      this.shooters[k] = { c, ball, id: -1, y: 0, from: new Vector3(), thrown: false, passed: false };
    }
    if (!this.fire) {
      // (en el marco de la cuerda: la barra, en su origen)
      const frame = this.track.parent ?? this.root;
      // (naranja de brasa, no sumado: sobre el cielo claro, sumado, se veía blanco)
      this.fire = new Mesh(new CylinderGeometry(0.03, 0.03, 1, 10), new MeshBasicMaterial({ color: 0xff5a10, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, fog: false }));
      this.fire.userData.noInk = true;
      this.fire.visible = false;
      frame.add(this.fire);
      this.gem = new Mesh(new OctahedronGeometry(0.07), new MeshStandardMaterial({ color: 0xffd34d, emissive: 0xb8860b, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.6 }));
      this.gem.scale.set(1, 1.4, 1);
      this.gem.visible = false;
      frame.add(this.gem);
      const ice = new MeshStandardMaterial({ color: 0xcfe8f4, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.85 });
      for (let i = 0; i < 2; i++) {
        const b = new Mesh(new CylinderGeometry(0.05, 0.07, 3.2, 8), ice);
        b.visible = false;
        this.root.add(b);
        this.branches.push(b);
      }
      warmKeep(this.fire.clone());
      warmKeep(this.gem.clone());
      warmKeep(this.branches[0].clone());
    }
    if (!this.streaks) {
      this.streakMat = new MeshBasicMaterial({ color: 0xe8ffc0, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
      this.streaks = new InstancedMesh(new BoxGeometry(0.015, 0.015, 1), this.streakMat, STREAKS);
      this.streaks.frustumCulled = false;
      this.streaks.visible = false;
      this.streaks.userData.noInk = true;
      this.root.add(this.streaks);
      warmKeep(new InstancedMesh(this.streaks.geometry, this.streakMat, 1));
    }
  }

  /** Al empezar la ronda: nada a la vista. */
  reset(): void {
    for (const B of this.bats) B.g.visible = false;
    if (this.crab) this.crab.g.visible = false;
    if (this.bee) this.bee.g.visible = false;
    for (const S of Object.values(this.shooters)) {
      if (!S) continue;
      S.c.g.visible = false;
      S.ball.stop();
      S.id = -1;
    }
    if (this.streaks) this.streaks.visible = false;
    if (this.fire) this.fire.visible = false;
    if (this.gem) this.gem.visible = false;
    for (const b of this.branches) b.visible = false;
  }

  /**
   * Cada fotograma. F: tu cabeza y sus ejes; C: el recorrido; s: por dónde vas; lanes, laneY: los cables; ref, req: la altura de
   * tu cabeza abajo y lo que pide la subida (m); turbo: si va con el turbo; t: el reloj.
   */
  update(dt: number, show: boolean, live: readonly Trial[], F: LookFrame, C: RopeCourse | null, s: number, lanes: number[], laneY: number, ref: number, req: number, turbo: boolean, t: number): void {
    if (!show || !C) {
      this.root.visible = false;
      this.reset();
      return;
    }
    this.build();
    this.root.visible = true;
    let bats = false, crab = false, bee = false, fire = false, gem = false, ice = false;
    const shooting = { cyclops: false, yeti: false };
    for (const B of this.bats) if (B.g.visible) B.m.update(dt);
    if (this.crab?.g.visible) this.crab.m.update(dt);
    if (this.bee?.g.visible) this.bee.m.update(dt);
    for (const S of Object.values(this.shooters)) {
      if (!S) continue;
      if (S.c.g.visible) S.c.m.update(dt);
      S.ball.update(dt);
    }
    for (const T of live) {
      if (T.kind === 'bats') bats = this.batsAt(T, F, t) || bats;
      else if (T.kind === 'crab') crab = this.crabAt(T, C, s, lanes, laneY) || crab;
      else if (T.kind === 'bee') bee = this.beeAt(T, F, t) || bee;
      else if (T.kind === 'onehand') fire = this.fireAt(T, lanes, dt) || fire;
      else if (T.kind === 'reach') gem = this.gemAt(T, C, s, t) || gem;
      else if (T.kind === 'midhold') ice = this.iceAt(T, F, ref, req) || ice;
      else if (T.kind === 'shooter') {
        const k = shooterOf(C, T);
        shooting[k] = this.shooterAt(T, k, C, F, ref, req) || shooting[k];
      }
    }
    if (!bats) for (const B of this.bats) B.g.visible = false;
    if (this.crab && !crab) this.crab.g.visible = false;
    if (this.bee && !bee) this.bee.g.visible = false;
    if (this.fire && !fire) this.fire.visible = false;
    if (this.gem && !gem) this.gem.visible = false;
    if (!ice) for (const b of this.branches) b.visible = false;
    for (const k of ['cyclops', 'yeti'] as const) {
      const S = this.shooters[k];
      if (S && !shooting[k]) {
        S.c.g.visible = false;
        S.ball.stop();
        S.id = -1;
      }
    }
    this.turboAt(turbo, F, t);
  }

  // los murciélagos: cada pasada, una bandada de tres que llega de delante, pasa rozándote la cara por su lado y sigue de largo
  private batsAt(T: Trial, F: LookFrame, t: number): boolean {
    let any = false;
    for (let i = 0; i < this.bats.length; i++) {
      const B = this.bats[i], set = Math.floor(i / 3), j = i % 3;
      // (cada bandada lleva una pasada: la par, las pares; la otra, las impares)
      let k = -1;
      for (let p = set; p < T.n; p += 2) {
        const at = TRIAL.come.bats + p * TRIAL.batGap;
        if (T.t > at - 1.7 && T.t < at + 0.9) k = p;
      }
      if (k < 0 || (T.st === 'done' && T.ok === false && k > T.k)) {
        B.g.visible = false;
        continue;
      }
      const at = TRIAL.come.bats + k * TRIAL.batGap, sd = batSide(T, k), u = (T.t - at) / 1.7;
      const p = this.v.copy(F.head).addScaledVector(F.right, sd * (0.24 + j * 0.12) + Math.sin(t * 9 + i) * 0.03).addScaledVector(F.up, 0.45 + j * 0.08);
      // (de delante y de lo alto hasta tu cara; luego, hacia atrás y arriba)
      if (u < 0) p.addScaledVector(F.fwd, -u * BAT_FROM).addScaledVector(F.up, -u * 2.6);
      else p.addScaledVector(F.fwd, -u * 5).addScaledVector(F.up, u * 2);
      this.a.copy(B.g.position);
      B.g.position.copy(p);
      this.b.subVectors(p, this.a);
      if (this.b.lengthSq() > 1e-8) B.g.lookAt(this.b.add(p));
      B.g.visible = true;
      any = true;
      // (vienen a por ti, cada vez más furiosos; al pasarte junto a la cara, tiran un mordisco con un chillido)
      B.m.feel(u > -0.7 ? 1 : 0.6, u > -0.3 && u < 0.1 ? 'strike' : '');
      const mark = T.id * 10 + k;
      if (u > -0.17 && u < 0.2 && B.did !== mark) {
        B.did = mark;
        B.m.play('Bite_Front', 1.5);
        B.m.body?.roar(0.4);
        if (j === 0) SND.cry(p, 'bat', 1.1);
      }
    }
    return any;
  }

  // el cangrejo: baja andando por el cable de su lado hasta la mano; si no la sueltas, pellizca; luego se va por donde vino
  private crabAt(T: Trial, C: RopeCourse, s: number, lanes: number[], laneY: number): boolean {
    const K = this.crab;
    if (!K) return false;
    const come = TRIAL.come.crab, gone = T.t - (T.endT ?? T.t);
    if (T.st === 'done' && gone > 1.6) return false;
    const k = T.st === 'done' ? 1 - Math.min(1, gone / 1.6) * 0.6 : Math.min(1, T.t / come), d = CRAB_FROM * (1 - k);
    // (con dos paralelas, por el cable de su lado; con una, por el único y, al final, por la barra hacia la mano)
    const two = lanes.length > 1, x = two ? lanes[T.side < 0 ? 0 : 1] : T.side * 0.3 * Math.max(0, (k - 0.7) / 0.3);
    const sc = s + d;
    K.g.position.set(x, C.y(sc) + laneY + 0.02, -C.h(sc));
    this.v.set(x, C.y(s + d - 0.3) + laneY + 0.02, -C.h(s + d - 0.3));
    if (T.st === 'done') this.v.set(x, C.y(sc + 0.3) + laneY + 0.02, -C.h(sc + 0.3)); // (se va: de cara hacia arriba)
    K.g.lookAt(this.track.localToWorld(this.v));
    // (al llegar, tira pinzazos a tus dedos una y otra vez, hasta que sueltas esa mano)
    const n = T.st === 'judge' ? Math.floor((T.t - come + 0.3) / 0.5) : -1, mark = T.id * 10 + n;
    if (n >= 0 && K.did !== mark) {
      K.did = mark;
      K.m.play('Bite_Front', 1.15);
      if (n % 2 === 0) SND.cry(K.g.getWorldPosition(this.b), 'crab', 1.2);
    }
    K.m.feel(T.st === 'done' ? 0.3 : Math.min(1, 0.4 + k * 0.6), n >= 0 ? 'strike' : 'run');
    K.g.visible = true;
    return true;
  }

  // la abeja: llega de delante y se planta zumbando delante de tu cara; con el remo explosivo sale despedida
  private beeAt(T: Trial, F: LookFrame, t: number): boolean {
    const E = this.bee;
    if (!E) return false;
    const come = TRIAL.come.bee, gone = T.t - (T.endT ?? T.t), done = T.st === 'done';
    if (done && gone > 1.1) return false;
    // (delante de tu cara, donde miras —colgado no se mira al techo—: amaga con picarte cada segundo, encogiéndose antes, y cada vez
    // más de cerca)
    const w = T.t - come, beat = (w * 1.05) % 1, threat = done || w < 0.3 ? 0 : beat < 0.3 ? -Math.sin((beat / 0.3) * Math.PI) * 0.5 : beat < 0.55 ? Math.sin(((beat - 0.3) / 0.25) * Math.PI) : 0;
    const p = this.v.copy(F.head).addScaledVector(F.eye, 0.62 - threat * 0.11).addScaledVector(F.up, Math.sin(t * 5) * 0.03).addScaledVector(F.right, Math.sin(t * 3.3) * 0.08);
    if (!done && T.t < come) {
      const u = 1 - T.t / come;
      p.addScaledVector(F.fwd, u * 6).addScaledVector(F.up, u * 2);
    } else if (done && T.ok) p.addScaledVector(F.up, gone * 7).addScaledVector(F.fwd, gone * 4);
    else if (done) p.addScaledVector(F.up, -0.06 * Math.sin(Math.min(1, gone / 0.25) * Math.PI) + Math.max(0, gone - 0.3) ** 2 * 9).addScaledVector(F.fwd, -Math.max(0, gone - 0.3) * 4);
    E.g.position.copy(p);
    // (de cara a ti y derecha como la ves tú, también encima de la cara: tumbado, lo alto de lo que ves es hacia tu coronilla)
    this.b.subVectors(p, F.head);
    E.g.up.copy(F.up).multiplyScalar(Math.max(0.05, this.b.dot(F.fwd))).addScaledVector(F.fwd, -this.b.dot(F.up));
    E.g.lookAt(F.head);
    // (apartada de un remo: sale dando tumbos)
    if (done && T.ok) E.g.rotateX(-gone * 16);
    E.m.feel(done ? (T.ok ? 0 : 1) : w > 0 ? 1 : 0.6, done && T.ok ? 'stagger' : threat > 0.2 ? 'strike' : threat < -0.1 ? 'windup' : '');
    const mark = T.id * 10 + (done ? 9 : w > 0.3 ? Math.min(8, Math.floor(w * 1.05)) : 0);
    if (E.did !== mark) {
      E.did = mark;
      if (done && T.ok) E.m.hurt(F.up, 3);
      else if (done || w > 0.3) {
        E.m.play('Bite_Front', 1.2);
        if (done) E.m.body?.roar(0.5);
      }
    }
    E.g.visible = true;
    return true;
  }

  // dónde se planta el tirador: en el suelo seco y llano de su lado que mejor se ve desde la cuerda (lo más alto y sin loma que lo tape)
  private spot(C: RopeCourse, T: Trial, out: Vector3): void {
    const h0 = C.h(T.s), y0 = C.y(T.s);
    let best = -1e9;
    for (const a of SHOOT_AHEAD)
      for (const x of SHOOT_U) {
        const h = h0 + a, u = T.side * x;
        if (C.wet(h, u, 1.5) || C.steep(h, u)) continue;
        const y = C.ground(h, u), d = Math.hypot(a, x, y - y0);
        let sc = (y - y0) / d - d * 0.012;
        for (let i = 1; i < 8; i++) if (C.ground(h0 + (a * i) / 8, (u * i) / 8) > y0 + ((y + 0.4 - y0) * i) / 8) sc -= 1;
        if (sc > best) {
          best = sc;
          out.set(u, y - 0.05, -h);
        }
      }
    if (best < -1e8) out.set(T.side * SHOOT_U[2], C.ground(h0 + SHOOT_AHEAD[1], T.side * SHOOT_U[2]) - 0.05, -h0 - SHOOT_AHEAD[1]);
  }

  // el tirador: llega de un salto y se planta en el suelo, a un lado (donde esté seco), de cara a ti, y ruge; levanta los dos puños y
  // lanza a tu cara, rasante por encima de tu cabeza arriba o bajo, a la altura de tu cabeza abajo; si te da, lo celebra; si no, da un
  // puñetazo de rabia en el suelo; y se va de otro salto
  private shooterAt(T: Trial, k: 'cyclops' | 'yeti', C: RopeCourse, F: LookFrame, ref: number, req: number): boolean {
    const S = this.shooters[k];
    if (!S) return false;
    const come = TRIAL.come.shooter, end = trialEnd(T), out = T.t - end - LEAP_OUT, throwAt = come - 0.55;
    if (T.st === 'done' && out > 0.75) return false;
    const G = S.c.g, M = S.c.m, pal = k === 'yeti' ? PAL.snow : PAL.dust;
    if (S.id !== T.id) {
      S.id = T.id;
      this.spot(C, T, G.position);
      S.y = G.position.y;
      M.reset();
      M.go('Idle');
      S.c.did = -1;
      S.thrown = S.passed = false;
    }
    G.position.y = S.y + (T.t < LEAP_IN ? 8 * (1 - (T.t / LEAP_IN) ** 2) : out > 0 ? 24 * out - 5 * out * out : 0);
    G.visible = true;
    // (de cara a ti)
    G.lookAt(this.a.set(F.head.x, G.getWorldPosition(this.b).y, F.head.z));
    // lo que hace, cada cosa una vez: caer, alzar los puños, celebrarlo (o golpear el suelo) y saltar
    const step = out > 0 ? 3 : T.st === 'done' ? 2 : T.t >= come - TRIAL.windUp ? 1 : T.t >= LEAP_IN ? 0 : -1;
    if (step > S.c.did) {
      S.c.did = step;
      const at = G.getWorldPosition(this.a), V = vfx();
      if (step === 0) {
        M.roar(0.95, true);
        V.shockRing(at, 2.2, pal, 16);
        SND.stomp(at);
      } else if (step === 1) M.strike('Smash', TRIAL.windUp - 0.55);
      else if (step === 2) {
        M.play(T.ok ? 'Smash' : 'Jump', T.ok ? 1.25 : 1.6);
        M.body?.roar(0.8);
        SND.cry(at, k, T.ok ? 0.7 : 1);
      } else V.puffs(at, 8, 0.9, 1.2, pal, 1.2, 1, 2, 0.6);
    }
    M.feel(step === 2 ? 1 : 0.75, step === 1 ? (T.t < throwAt - 0.1 ? 'windup' : 'strike') : '');
    // la bola: crece sobre sus puños, vuela y, esquivada, sigue de largo; si te da, la partida la hace estallar
    if (T.t < come - TRIAL.windUp) return true;
    if (T.t < throwAt) {
      if (!M.body?.hands(S.from)) G.getWorldPosition(S.from).addScaledVector(F.up, 1.6);
      S.from.addScaledVector(F.up, 0.35);
      S.ball.charge(S.from, (T.t - (come - TRIAL.windUp)) / (TRIAL.windUp - 0.55));
      // (adónde: tu cara; la rasante, por encima de tu cabeza arriba; la baja, a la altura de tu cabeza abajo)
      this.aim.copy(F.head);
      if (T.shot === 'high') this.aim.y = ref + req + 0.12;
      else if (T.shot === 'low') this.aim.y = ref + 0.02;
      return true;
    }
    if (!S.thrown) {
      S.thrown = true;
      SND.whoosh(S.from, 'throw');
    }
    if (T.st === 'done') {
      // (una vez: `coast` la suelta y ella sola se apaga)
      if (!S.passed) {
        S.passed = true;
        if (T.ok) S.ball.coast(0.4);
        else S.ball.stop();
      }
      return true;
    }
    const e = (T.t - throwAt) / 0.55;
    this.v.copy(S.from).lerp(this.aim, e);
    if (e > 1) this.v.addScaledVector(this.b.subVectors(this.aim, S.from).normalize(), (e - 1) * 4);
    S.ball.fly(this.v, 1 / 72, F.head);
    return true;
  }

  // la barra que arde: un brillo naranja sobre el lado que hay que soltar (con dos paralelas, la suya entera; con una, su mitad),
  // que late, y chispas de vez en cuando
  private fireAt(T: Trial, lanes: number[], dt: number): boolean {
    const M = this.fire;
    if (!M || T.st === 'done') return false;
    const two = lanes.length > 1, k = Math.min(1, T.t / TRIAL.oneCome);
    if (two) {
      M.position.set(lanes[T.side < 0 ? 0 : 1], 0.02, 0);
      M.rotation.set(Math.PI / 2, 0, 0);
      M.scale.set(1, 0.9, 1);
    } else {
      M.position.set(T.side * 0.3, 0.02, 0);
      M.rotation.set(0, 0, Math.PI / 2);
      M.scale.set(1, 0.5, 1);
    }
    (M.material as MeshBasicMaterial).opacity = k * (0.6 + 0.3 * Math.sin(T.t * 14));
    M.visible = true;
    this.sparkT -= dt;
    if (this.sparkT <= 0) {
      this.sparkT = 0.18;
      M.updateMatrixWorld();
      this.sparks(M.getWorldPosition(this.v), 3, 0xff8a2a);
    }
    return true;
  }

  // la gema: a un lado de la cuerda, a la altura de la barra, donde la alcanza la mano de ese lado; gira y brilla
  private gemAt(T: Trial, C: RopeCourse, s: number, t: number): boolean {
    const G = this.gem;
    if (!G || T.st === 'done') return false;
    G.position.set(T.side * TRIAL.reachU, 0, -(C.h(T.s) - C.h(s)));
    G.rotation.set(0, t * 2, 0);
    G.visible = true;
    return true;
  }

  // las ramas heladas: dos, de lado a lado, por encima de la mitad de la subida y por debajo, que pasan de delante hacia atrás
  private iceAt(T: Trial, F: LookFrame, ref: number, req: number): boolean {
    const come = TRIAL.come.midhold, end = come + TRIAL.midT;
    if (T.t > end + 0.8) return false;
    // (llegan de delante; mientras dura, sobre ti; luego se van hacia atrás)
    const z = T.t < come ? (1 - T.t / come) * 8 : T.t < end ? 0 : -(T.t - end) * 6;
    for (let i = 0; i < 2; i++) {
      const B = this.branches[i];
      B.position.copy(F.head).addScaledVector(F.fwd, z);
      B.position.y = ref + req * (i ? TRIAL.mid[1] + 0.1 : TRIAL.mid[0] - 0.1) + 0.06;
      B.quaternion.setFromUnitVectors(this.upY, F.right);
      B.visible = true;
    }
    return true;
  }

  // el turbo: estelas de viento que te pasan a los lados, de delante hacia atrás
  private turboAt(on: boolean, F: LookFrame, t: number): void {
    const M = this.streaks;
    if (!M || !this.streakMat) return;
    const o = this.streakMat.opacity + ((on ? 0.32 : 0) - this.streakMat.opacity) * 0.08;
    this.streakMat.opacity = o;
    M.visible = o > 0.01;
    if (!M.visible) return;
    this.q.setFromUnitVectors(this.fwdZ, F.fwd);
    for (let i = 0; i < STREAKS; i++) {
      const sd = i % 2 ? 1 : -1, r = 0.9 + ((i * 37) % 11) * 0.18, up = ((i * 53) % 13) * 0.2 - 0.6, z = 8 - ((t * (11 + (i % 4) * 2) + i * 2.3) % 13);
      this.v.copy(F.head).addScaledVector(F.right, sd * r).addScaledVector(F.up, up).addScaledVector(F.fwd, z);
      this.m4.compose(this.v, this.q, this.sc.set(1, 1, 1.2 + (i % 3) * 0.5));
      M.setMatrixAt(i, this.m4);
    }
    M.instanceMatrix.needsUpdate = true;
  }
}
