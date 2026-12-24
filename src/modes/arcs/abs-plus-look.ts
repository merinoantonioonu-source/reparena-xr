/**
 * Lo que se ve y se oye de lo nuevo de los abdominales (la lógica, abs-plus.ts):
 *
 * - **la serpiente**: perlas doradas talladas (con caras que atrapan la luz y giran: pedido del usuario, «los orbes tienen que
 *   tener relieve») con su halo, que llegan en fila (se esfuman al cogerlas);
 * - **la onda del abdominal explosivo** contra los bichos (pedido del usuario: «como una explosión de un campo de fuerza
 *   desde el usuario, una esfera cuyo núcleo es el usuario y que se expande reventando a los voladores»): una esfera de panal
 *   turquesa que crece desde tu cabeza y se desvanece;
 * - **los meteoritos**: rocas en llamas (las de los jefes, src/style/missile-fx.ts) y su sombra donde van a dar, que crece y se
 *   oscurece mientras caen, como los meteoritos de Combate;
 * - **el escudo**: bolas de plasma y, con los brazos arriba a media altura, un escudo hexagonal de luz delante de la cara (el
 *   campo de fuerza de los arcos);
 * - **los bichos**: la abeja y el murciélago del catálogo, que se plantan sobre tus piernas, se echan atrás antes de morder y
 *   caen derribados; son blancos del rayo (src/input/throw.ts);
 * - **el jefe**: el cíclope (piedras), el yeti (bolas de nieve) o el demonio verde (fuego verde), por oleadas, al fondo de la
 *   pista, grande; se echa atrás y lanza; mareado, se tambalea con estrellas;
 * (el río, la balsa y los retos con piezas de los kits: river-look.ts)
 *
 * Todo hecho la primera vez que hace falta (o al cargar sus modelos) y reutilizado: en plena ronda no se crea nada.
 */
import { AdditiveBlending, AssetManager, CircleGeometry, DataTexture, DoubleSide, Group, IcosahedronGeometry, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, RGBAFormat, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, UnsignedByteType, Vector3 } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { Bolts } from '../../combat/bolt.js';
import { boltColor } from '../../combat/fx.js';
import { FOE_DEF } from '../../combat/foes.js';
import { Mob } from '../../combat/mob.js';
import { Winged, type Air } from '../../combat/winged.js';
import { HOOKS } from '../../core/state.js';
import type { LockTarget } from '../../combat/lockline.js';
import { Missile, type MissileKind } from '../../style/missile-fx.js';
import { PAL, vfx } from '../../style/vfx.js';
import { warmKeep } from '../../style/warm.js';
import type { AbsBody } from './abs.js';
import { ABOSS, ABSX, type AbossState, type AbsBoss, type AbsBugs, type AbsMeteor, type AbsShield, type AbsSnake } from './abs-plus.js';
import { fieldMaterial, fieldMesh } from './wall-looks.js';

const ease = (k: number): number => 1 - (1 - k) * (1 - k);

/** La onda: hasta dónde llega (m) y lo que tarda (s). */
export const BLAST = { r: 3.4, t: 0.55 } as const;

/** La esfera de la onda: panal de hexágonos turquesa, más viva en el borde (de canto) y en su frente, que se desvanece. */
function blastMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vP = position; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }`,
    fragmentShader: `uniform float uT; uniform float uA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vec2 p = vec2(atan(vP.z, vP.x) * 3.0, vP.y * 3.0) / 0.32, r = vec2(1.0, 1.732), h = r * 0.5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b;
        float e = max(abs(g.x) * 0.866 + abs(g.y) * 0.5, abs(g.y)), line = smoothstep(0.38, 0.48, e);
        float rim = pow(1.0 - abs(dot(vN, vV)), 2.2), wave = 0.5 + 0.5 * sin(vP.y * 9.0 - uT * 18.0);
        float al = (0.1 + 0.55 * rim + line * (0.25 + 0.35 * wave)) * uA;
        gl_FragColor = vec4(mix(vec3(0.24, 0.94, 0.78), vec3(0.85, 1.0, 1.0), line * 0.7 + rim * 0.3), al);
      }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    fog: false,
  });
}

/** Un bicho como blanco del rayo (y de la diana). */
export interface AbsBugTarget extends LockTarget {
  readonly absBug: number;
}

interface Critter {
  kind: 'bee' | 'bat';
  /** Su cuerpo y cómo se mueve en el aire (src/combat/winged.ts). */
  W: Winged;
  g: Group;
  owner: AbsBugs | null;
  i: number;
  st: string;
  id: number;
  /** Reventado: hacia dónde sale despedido (m/s) y si ya ha caído al agua. */
  v: Vector3;
  wet: boolean;
}

interface BossLook {
  g: Group;
  m: Mob;
}
/** Lo que tarda el jefe en caer de su salto (s; el resto de su llegada, ruge). */
const BOSS_LAND = 0.7;

/** Los jefes, por oleadas: su modelo, su tamaño (m) y lo que lanza. */
const BOSSES: { foe: string; h: number; ball: MissileKind; size: number }[] = [
  { foe: 'cyclops', h: 2.6, ball: 'meteor', size: 0.17 },
  { foe: 'yeti', h: 2.6, ball: 'snow', size: 0.19 },
  { foe: 'greendemon', h: 2.4, ball: 'greenFire', size: 0.17 },
];

/** Una mancha redonda y blanda (la sombra de los meteoritos y el halo de las perlas). */
function blob(): DataTexture {
  const n = 32, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([255, 255, 255, Math.round(255 * Math.pow(Math.max(0, 1 - Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2), 0.7))], (y * n + x) * 4);
  const t = new DataTexture(d, n, n, RGBAFormat, UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

export class AbsPlusLook {
  readonly root = new Group();
  // la serpiente
  private readonly pearls: { m: Mesh; halo: Sprite; owner: AbsSnake | null; i: number }[] = [];
  // los meteoritos
  private readonly meteors: { fx: Missile; shade: Mesh; owner: AbsMeteor | null; done: boolean; started: boolean }[] = [];
  // el escudo
  private readonly plasma: { fx: Missile; owner: AbsShield | null; i: number; done: boolean }[] = [];
  private shieldDisc!: Mesh;
  // los bichos
  private readonly critters: Critter[] = [];
  readonly targets: AbsBugTarget[] = [];
  private bugsBuilt = false;
  private nextId = 1;
  // el jefe
  private readonly bosses: (BossLook | null)[] = [];
  private bossFx!: Missile;
  private bossK = 0;
  /** El momento de la pelea que ya ha empezado a hacer (cada gesto, una vez), los golpes que lleva y si, derrotado, ya se ha hundido. */
  private bossSt: AbossState | 'land' = 'off';
  private bossHits = 0;
  private bossSunk = false;
  private readonly a = new Vector3();
  private starT = 0;
  private readonly bossFrom = new Vector3();
  private readonly bossTo = new Vector3();
  private built = false;
  private readonly v = new Vector3();
  private readonly w = new Vector3();
  private shadeTex!: DataTexture;
  /** La onda: su esfera, cuándo empezó (s; <0, ninguna) y desde dónde. */
  private blastMesh!: Mesh;
  private blastMat!: ShaderMaterial;
  private blastT = -1;
  readonly blastAt = new Vector3();
  /** Los rayos del abdominal explosivo (al jefe mareado). */
  private readonly bolts = new Bolts({ sparks: (p, n, hex) => HOOKS.sparks(p, n, hex), zap: (p) => SND.zap(p) }, 4);

  /** Lo de siempre (sin modelos): perlas, meteoritos, plasma y el escudo. */
  build(): void {
    if (this.built) return;
    this.built = true;
    this.root.name = 'abdominales-mas';
    this.shadeTex = blob();
    // las perlas: talladas (caras planas que atrapan la luz al girar, con su brillo propio para verse de lejos) y su halo (dos
    // filas a la vez como mucho)
    const pg = new IcosahedronGeometry(0.065, 1), pm = new MeshStandardMaterial({ color: 0xffc94a, emissive: 0x7a4a00, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.22, flatShading: true });
    const hm = new SpriteMaterial({ map: this.shadeTex, color: 0xffc23a, transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false });
    for (let i = 0; i < ABSX.snakeN * 2; i++) {
      const m = new Mesh(pg, pm), halo = new Sprite(hm);
      m.userData.noInk = true;
      halo.scale.setScalar(0.32);
      m.add(halo);
      m.visible = false;
      this.root.add(m);
      this.pearls.push({ m, halo, owner: null, i: 0 });
    }
    // los meteoritos y su sombra
    const sg = new CircleGeometry(1, 24).rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const fx = new Missile({ kind: 'meteor', size: 0.12 }), shade = new Mesh(sg, new MeshBasicMaterial({ color: 0x140c08, map: this.shadeTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }));
      shade.userData.noInk = true;
      shade.renderOrder = 1;
      shade.visible = false;
      this.root.add(fx.group, shade);
      this.meteors.push({ fx, shade, owner: null, done: false, started: false });
    }
    // el plasma y el escudo (un hexágono de campo de fuerza)
    for (let i = 0; i < ABSX.shieldN * 2; i++) {
      const fx = new Missile({ kind: 'plasma', size: 0.09 });
      this.root.add(fx.group);
      this.plasma.push({ fx, owner: null, i: 0, done: false });
    }
    this.shieldDisc = fieldMesh(new Mesh(new CircleGeometry(0.3, 6), fieldMaterial(false)));
    this.shieldDisc.userData.noInk = true;
    this.shieldDisc.renderOrder = 6;
    this.shieldDisc.visible = false;
    this.root.add(this.shieldDisc);
    this.bossFx = new Missile({ kind: 'meteor', size: 0.17 });
    this.root.add(this.bossFx.group);
    this.root.add(this.bolts.group);
    // la onda
    this.blastMat = blastMaterial();
    this.blastMesh = new Mesh(new SphereGeometry(1, 32, 20), this.blastMat);
    this.blastMesh.userData.noInk = true;
    this.blastMesh.renderOrder = 7;
    this.blastMesh.frustumCulled = false;
    this.blastMesh.visible = false;
    this.root.add(this.blastMesh);
    warmKeep(new Mesh(pg, pm));
  }

  // ---------------------------------------------------------------- la serpiente

  /** ¿Hay perlas libres para una serpiente? Y cógelas. */
  takeSnake(S: AbsSnake): boolean {
    const free = this.pearls.filter((p) => !p.owner);
    if (free.length < S.n) return false;
    for (let i = 0; i < S.n; i++) Object.assign(free[i], { owner: S, i });
    return true;
  }
  stepSnake(S: AbsSnake, t: number): void {
    for (const P of this.pearls) {
      if (P.owner !== S) continue;
      const i = P.i, z = S.pz(i), show = !S.done[i] || (!S.got[i] && z < S.pz(0) + 1);
      P.m.visible = show && !S.got[i];
      if (!P.m.visible) continue;
      P.m.position.set(S.px[i], S.py[i] + 0.015 * Math.sin(t * 5 + i), z);
      P.m.rotation.set(0.6 * Math.sin(t * 0.8 + i), t * 2.2 + i, 0); // (gira: sus caras destellan)
      const grow = Math.min(1, S.t / 0.4) * (S.done[i] ? 0.6 : 1);
      P.m.scale.setScalar(grow * (1 + 0.15 * Math.sin(t * 7 + i * 0.8)));
    }
    if (S.picked >= 0) {
      const at = this.v.set(S.px[S.picked], S.py[S.picked], S.pz(S.picked));
      HOOKS.sparks(at, 12, 0xffd166);
      SND.orb(at, false);
    }
  }

  // ---------------------------------------------------------------- los meteoritos

  takeMeteor(M: AbsMeteor): boolean {
    const s = this.meteors.find((x) => !x.owner);
    if (!s) return false;
    Object.assign(s, { owner: M, done: false, started: false });
    return true;
  }
  stepMeteor(M: AbsMeteor, dt: number, eye: Vector3, hurt: boolean): void {
    const s = this.meteors.find((x) => x.owner === M);
    if (!s || !M.falling) return;
    if (!s.started) {
      // (empieza a caer: su sombra donde va a dar y su silbido)
      s.started = true;
      s.shade.position.set(M.aim.x, 0.012, M.aim.z);
      s.shade.visible = true;
      SND.whoosh(this.v.set(M.from.x, M.from.y, M.from.z), 'throw');
    }
    const k = M.k;
    if (!s.done) {
      s.fx.fly(this.v.set(M.pos.x, M.pos.y, M.pos.z), dt, eye);
      const sm = s.shade.material as MeshBasicMaterial;
      s.shade.scale.setScalar(0.36 * (0.3 + 0.7 * k * k));
      sm.opacity = 0.15 + 0.6 * k;
      if (M.judged) {
        s.done = true;
        s.shade.visible = false;
        // (te da: estalla a un metro, hacia de donde vino; si no, se estrella a tu lado)
        if (hurt) s.fx.hit(this.w.set(M.from.x, M.from.y, M.from.z).sub(eye).setLength(1.1).add(eye), true);
        else {
          s.fx.hit(this.w.set(M.aim.x, 0.08, M.aim.z), true);
          SND.explosion(this.w);
        }
      }
    }
  }

  // ---------------------------------------------------------------- el escudo

  takeShield(S: AbsShield): boolean {
    const free = this.plasma.filter((p) => !p.owner);
    if (free.length < S.n) return false;
    for (let i = 0; i < S.n; i++) Object.assign(free[i], { owner: S, i, done: false });
    return true;
  }
  stepShield(S: AbsShield, dt: number, eye: Vector3, hands: { l: { ok: boolean; x: number; y: number; z: number }; r: { ok: boolean; x: number; y: number; z: number } }): void {
    // (dónde paran: delante de la cara, hacia los pies)
    const to = this.w.set(eye.x, eye.y + 0.05, eye.z - 0.38);
    for (const P of this.plasma) {
      if (P.owner !== S || P.done) continue;
      const k = S.k(P.i), F = S.from[P.i];
      if (k < 0) continue;
      if (S.done[P.i]) {
        P.done = true;
        const blocked = S.blockI === P.i || (S.hitI !== P.i && S.up);
        if (blocked) {
          P.fx.hit(to, false);
          HOOKS.sparks(to, 16, 0x7ff7e0);
          SND.metalHit(to, false);
        } else P.fx.hit(this.v.copy(to).sub(eye).setLength(1).add(eye), true);
        continue;
      }
      if (k < 0.12) P.fx.charge(this.v.set(F.x, F.y, F.z), k / 0.12);
      else P.fx.fly(this.v.set(F.x, F.y, F.z).lerp(to, ease(Math.min(1, k))), dt, eye);
    }
    // el escudo: con los brazos arriba a media altura, entre las manos (o delante de la cara)
    const D = this.shieldDisc;
    D.visible = S.up && !S.judged;
    if (!D.visible) return;
    const L = hands.l, R = hands.r;
    if (L.ok && R.ok) D.position.set((L.x + R.x) / 2, (L.y + R.y) / 2, (L.z + R.z) / 2 - 0.05);
    else D.position.copy(to);
    D.lookAt(eye);
    D.scale.setScalar(1 + 0.05 * Math.sin(S.t * 9));
  }
  hideShield(): void {
    this.shieldDisc.visible = false;
  }

  // ---------------------------------------------------------------- los bichos

  /** Los bichos, en cuanto estén sus modelos (¿ya?). */
  private buildBugs(): boolean {
    if (this.bugsBuilt) return true;
    for (const k of ['bee', 'bat'] as const) if (!AssetManager.getGLTF(FOE_DEF[k].asset, { shared: true })) return false;
    for (const k of ['bee', 'bat', 'bee', 'bat', 'bee', 'bat'] as const) this.critters.push(this.critter(k));
    for (const k of ['bee', 'bat'] as const) warmKeep(AssetManager.getGLTF(FOE_DEF[k].asset)!.scene);
    for (const C of this.critters) {
      const T: AbsBugTarget = {
        get alive(): boolean {
          return !!C.owner && C.owner.live(C.i) && C.g.visible;
        },
        get absBug(): number {
          return C.id;
        },
        radius: 0.25,
        root: C.W.root,
        lockScale: 0.7,
        center: (out: Vector3): Vector3 => C.g.getWorldPosition(out),
      };
      this.targets.push(T);
    }
    this.bugsBuilt = true;
    return true;
  }

  private critter(kind: 'bee' | 'bat'): Critter {
    const W = Winged.make(kind, 0.5)!;
    this.root.add(W.g);
    return { kind, W, g: W.g, owner: null, i: 0, st: '', id: 0, v: new Vector3(), wet: false };
  }

  /** ¿Hay bichos libres para este reto? Y cógelos (mezclando abejas y murciélagos). */
  takeBugs(G: AbsBugs): boolean {
    if (!this.buildBugs()) return false;
    const free = this.critters.filter((c) => !c.owner);
    if (free.length < G.bugs.length) return false;
    G.bugs.forEach((_, i) => {
      const C = free[i];
      Object.assign(C, { owner: G, i, st: '', id: this.nextId++ });
      C.W.reset();
    });
    return true;
  }
  stepBugs(G: AbsBugs, dt: number, eye: Vector3, arenaDepth: number): void {
    for (const C of this.critters) {
      if (C.owner !== G) continue;
      const B = G.bugs[C.i], k = G.t - B.st0, P = C.g.position;
      if (B.st !== C.st) {
        C.st = B.st;
        const at = C.g.getWorldPosition(this.v);
        if (B.st === 'wind') SND.cry(at, C.kind);
        else if (B.st === 'bite') SND.whoosh(at, 'flyer');
        else if (B.st === 'down') {
          // la onda lo revienta: sale despedido, lejos de ti, dando tumbos, y cae al río
          C.v.copy(P).sub(eye).normalize().multiplyScalar(5.5);
          C.v.y = Math.max(1.5, C.v.y + 2.5);
          C.wet = false;
          C.W.hurt(this.a.copy(C.v).normalize(), 4, at);
          C.W.burst(0.8);
          HOOKS.sparks(at, 20, 0xffd166);
        }
      }
      C.g.visible = B.st !== 'gone' && !(B.st === 'down' && C.wet);
      if (!C.g.visible) continue;
      // dónde muerde: delante de tu cara, sin metérsete en ella
      const away = this.a.set(B.x - eye.x, B.y - eye.y, B.z - eye.z).setLength(0.6).add(eye), left = B.x < eye.x ? -1 : 1;
      if (B.st === 'in') {
        // (desde el fondo, de lo alto, frenando al llegar)
        const e = ease(Math.min(1, G.t / ABSX.bugsIn));
        P.set(B.x * 2 + (B.x - B.x * 2) * e, 2.8 + (B.y - 2.8) * e, -arenaDepth + 1 + (B.z + arenaDepth - 1) * e);
      } else if (B.st === 'wait') P.set(B.x + 0.11 * Math.sin(G.t * 1.7 + C.i), B.y + 0.07 * Math.sin(G.t * 2.3 + C.i * 2), B.z + 0.06 * Math.sin(G.t * 1.3 + C.i));
      else if (B.st === 'wind') P.set(B.x, B.y + 0.15 * ease(Math.min(1, k / 0.8)), B.z - 0.3 * ease(Math.min(1, k / 0.8)));
      else if (B.st === 'bite') {
        // (a tu cara, la dentellada y, tras morder, se va por un lado y por arriba)
        const e = Math.min(1, k / 0.3) ** 1.6;
        if (k < 0.45) P.set(B.x + (away.x - B.x) * e, B.y + 0.15 + (away.y - B.y - 0.15) * e, B.z - 0.3 + (away.z - B.z + 0.3) * e);
        else {
          P.x += left * 2.6 * dt;
          P.y += 3.4 * dt;
          P.z -= 1.6 * dt;
        }
      } else if (B.st === 'down') {
        C.v.y -= 9.8 * dt;
        P.addScaledVector(C.v, dt);
        if (P.y < -0.1) {
          C.wet = true;
          HOOKS.sparks(this.v.copy(P).setY(-0.05), 18, 0xbfe8ff);
          SND.splash(this.v);
        }
      }
      // (a tus ojos, también hacia abajo: tumbado estás más bajo que ellos y, mirando de frente, parecía que miraban al cielo; tras
      // morder, se van como iban)
      const st: Air = B.st === 'down' ? 'fall' : B.st === 'wait' ? 'hold' : B.st === 'bite' ? (k < 0.45 ? 'strike' : 'leave') : B.st === 'gone' ? 'leave' : B.st;
      C.W.step(dt, st, k, 0.8, this.v.copy(eye).sub(P), null, false, 0.65, 0, 0.3 - k);
    }
  }
  /** El rayo da a un bicho (`absBug`): ¿derribado? */
  hitBug(id: number, dmg: number): boolean {
    const C = this.critters.find((c) => c.id === id && c.owner);
    if (!C || !C.owner) return false;
    const down = C.owner.shoot(C.i, dmg);
    if (!down) C.W.hurt(this.v.set(0, 0, -1), 2);
    return down;
  }

  // ---------------------------------------------------------------- el jefe

  private bossOf(i: number): BossLook | null {
    const have = this.bosses[i];
    if (have) return have;
    const K = BOSSES[i], d = FOE_DEF[K.foe], m = Mob.make(d.asset, K.h / (d.h / d.k));
    if (!m) return null;
    const g = new Group();
    g.add(m.model);
    g.visible = false;
    this.root.add(g);
    m.go('Idle');
    return (this.bosses[i] = { g, m });
  }

  /** Qué jefe sale en la oleada `wave` (1, 2, 3…). */
  bossFor(wave: number): void {
    this.bossK = (Math.max(1, wave) - 1) % BOSSES.length;
    const K = BOSSES[this.bossK];
    this.bossFx.setLook({ kind: K.ball, size: K.size });
  }

  /** Cada fotograma: el jefe (J), tu cabeza y tu cuerpo. */
  stepBoss(J: AbsBoss, dt: number, eye: Vector3, body: AbsBody, standY = 0): void {
    const B = this.bossOf(this.bossK), K = BOSSES[this.bossK];
    for (const x of this.bosses) if (x && x !== B) x.g.visible = false;
    this.bossFx.update(dt);
    if (!B) return;
    const show = J.st !== 'off' && !(J.st === 'down' && J.t > 3);
    B.g.visible = show;
    if (!show) {
      this.bossSt = 'off';
      this.bossFx.stop();
      return;
    }
    const m = B.m, k = J.t, z = eye.z - ABOSS.dist;
    // llega de un salto desde lo alto de la cascada y cae a plomo en su roca (el agua salta); derrotado, se desploma y se hunde
    const st = J.st === 'intro' && k >= BOSS_LAND ? 'land' : J.st;
    let y = standY;
    if (st === 'intro') y += 9 * (1 - (k / BOSS_LAND) ** 2);
    else if (st === 'down') y -= Math.max(0, k - 1.3) ** 2 * 1.1;
    B.g.position.set(0, y, z);
    B.g.lookAt(this.v.set(eye.x, y, eye.z));
    if (st !== this.bossSt) {
      const was = this.bossSt;
      this.bossSt = st;
      const at = this.a.set(0, standY, z);
      if (st === 'intro') {
        m.reset();
        m.go('Idle');
        m.play('Jump', 0.9);
        this.bossHits = 0;
      } else if (st === 'land') {
        m.roar(ABOSS.intro - BOSS_LAND - 0.15, true);
        vfx().puffs(at, 12, 0.6, 1, K.ball === 'snow' ? PAL.snow : PAL.frost, 1.3, 0.9, 2, 0.5);
        HOOKS.sparks(at, 40, 0xbfe8ff);
        SND.stomp(at);
        SND.splash(at);
        SND.cry(this.v.set(0, 2, z), K.foe, 0.7);
      } else if (st === 'wind') {
        // (la baja, de un puñetazo de los dos brazos: rueda hacia ti; las otras, de un zarpazo)
        m.strike(J.shot === 'low' ? 'Smash' : 'Attack', ABOSS.wind);
        SND.cry(this.v.set(0, 2, z), K.foe, 0.95);
      } else if (st === 'dizzy') m.go('Idle', 0.55);
      else if (st === 'rest') {
        m.go('Idle', 1.2);
        if (was === 'dizzy' && J.hits === this.bossHits) {
          // (se ha recuperado: vuelve a amenazarte)
          m.roar(0.7, true);
          SND.cry(this.v.set(0, 2, z), K.foe, 0.8);
        }
      } else if (st === 'down') {
        m.hurt(this.v.set(0, 0, -1), 4);
        m.play('Death', 1, true);
        SND.cry(this.v.set(0, 2, z), K.foe, 0.6);
        this.bossSunk = false;
      }
      this.bossHits = J.hits;
    }
    if (st === 'dizzy') {
      B.g.rotateZ(Math.sin(k * 3) * 0.15);
      B.g.rotateX(Math.sin(k * 2.1) * 0.07);
      this.starT -= dt;
      if (this.starT <= 0) {
        this.starT = 0.4;
        HOOKS.sparks(this.v.set(0, standY + K.h + 0.2, z), 6, 0xfff27a);
      }
    } else if (st === 'down' && k > 1.7 && !this.bossSunk) {
      this.bossSunk = true;
      HOOKS.sparks(this.v.set(0, 0, z + 0.4), 50, 0xbfe8ff);
      SND.splash(this.v);
    }
    const wounds = J.hits / Math.max(1, J.nHits);
    m.feel(0.6 + 0.4 * wounds, st === 'wind' ? (k < ABOSS.wind - 0.12 ? 'windup' : 'strike') : st === 'fly' && k < 0.25 ? 'strike' : st === 'dizzy' ? 'dizzy' : st === 'down' && k > 0.3 ? 'dead' : '', st === 'down' ? 1 : 0.8 * wounds);
    m.update(dt);
    // lo que lanza: crece en sus manos al echarse atrás, sale de ellas, vuela hacia ti y sigue de largo
    const hand = this.bossFrom;
    if (J.st === 'wind') {
      B.g.updateMatrixWorld(true);
      if (!m.body?.hands(hand, J.shot === 'low')) hand.set(0.35, standY + K.h * 0.7, z + 0.4);
      hand.y += 0.2;
      this.bossFx.charge(hand, k / ABOSS.wind);
      this.bossTo.set(J.shot === 'side' ? J.aimX : eye.x, J.shotY(body), eye.z);
    } else if (J.st === 'fly') {
      const e = k / ABOSS.fly;
      if (J.shot === 'low') {
        // (la baja rueda por el suelo, botando)
        const yy = this.bossTo.y + Math.abs(Math.sin(e * 9)) * 0.12 * (1 - e) + (hand.y - this.bossTo.y) * Math.max(0, 1 - e * 4);
        this.v.copy(hand).lerp(this.bossTo, e).setY(yy);
      } else this.v.copy(hand).lerp(this.bossTo, e).setY(hand.y + (this.bossTo.y - hand.y) * e + Math.sin(Math.min(1, e) * Math.PI) * (J.shot === 'high' ? 0.5 : 0.25));
      this.bossFx.fly(this.v, dt, eye);
    }
  }
  /** Lo que lanzó: esquivado (sigue de largo) o te da (estalla delante de ti). */
  bossDodged(): void {
    this.bossFx.coast(0.5);
  }
  bossBurned(eye: Vector3): void {
    this.bossFx.hit(this.v.set(eye.x, eye.y + 0.1, eye.z - 1.1), true);
  }
  bossHurt(): void {
    this.bosses[this.bossK]?.m.hurt(this.v.set(0, 0, -1), 3);
    SND.cry(this.bossAt(this.v), BOSSES[this.bossK].foe, 1.1);
  }

  // ---------------------------------------------------------------- soltar

  /** Suelta lo que usaba el reto `c` (al acabar), sin tirar nada. */
  release(c: object): void {
    for (const P of this.pearls) if (P.owner === c) {
      P.owner = null;
      P.m.visible = false;
    }
    for (const s of this.meteors) if (s.owner === c) {
      if (!s.done) s.fx.stop();
      s.owner = null;
      s.shade.visible = false;
    }
    for (const P of this.plasma) if (P.owner === c) {
      if (!P.done) P.fx.stop();
      P.owner = null;
    }
    for (const C of this.critters) if (C.owner === c) {
      C.owner = null;
      C.g.visible = false;
      C.id = 0;
    }
  }

  /** Al acabar la ronda (o salir de los abdominales): nada a la vista. */
  clear(): void {
    for (const P of this.pearls) {
      P.owner = null;
      P.m.visible = false;
    }
    for (const s of this.meteors) {
      s.owner = null;
      s.shade.visible = false;
      s.fx.stop();
    }
    for (const P of this.plasma) {
      P.owner = null;
      P.fx.stop();
    }
    for (const C of this.critters) {
      C.owner = null;
      C.g.visible = false;
      C.id = 0;
    }
    for (const B of this.bosses) if (B) B.g.visible = false;
    this.bossFx?.stop();
    if (this.shieldDisc) this.shieldDisc.visible = false;
  }

  /** Un rayo de `from` a `to` (el abdominal explosivo; el de Combate, con su fogonazo). */
  /** La onda del abdominal explosivo: sale de `at` (tu cabeza). */
  blast(at: Vector3): void {
    this.blastAt.copy(at);
    this.blastT = 0;
    this.blastMesh.position.copy(at);
    this.blastMesh.visible = true;
    SND.shock(at);
  }

  /** Cada fotograma: lo que ha crecido la onda (m; −1, ninguna). */
  stepBlast(dt: number, t: number): number {
    if (this.blastT < 0) return -1;
    this.blastT += dt;
    const k = this.blastT / BLAST.t;
    if (k >= 1.35) {
      this.blastT = -1;
      this.blastMesh.visible = false;
      return -1;
    }
    const r = BLAST.r * ease(Math.min(1, k));
    this.blastMesh.scale.setScalar(Math.max(0.05, r));
    this.blastMat.uniforms.uT.value = t;
    this.blastMat.uniforms.uA.value = k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.15) / 1.2);
    return r;
  }

  zap(from: Vector3, to: Vector3): void {
    this.bolts.start(from, to, 1, boltColor(false, 1), 1 + from.distanceTo(to) / 6);
  }

  /** Dónde está el jefe (su pecho), para el rayo. */
  bossAt(out: Vector3): Vector3 {
    const B = this.bossOf(this.bossK);
    return B ? out.copy(B.g.position).setY(B.g.position.y + BOSSES[this.bossK].h * 0.6) : out.set(0, 1.5, -ABOSS.dist);
  }

  /** Cada fotograma: las bolas (lo que sueltan al volar) y los rayos. */
  tick(dt: number, eye: Vector3): void {
    this.bolts.update(dt, eye);
    for (const s of this.meteors) s.fx.update(dt);
    for (const P of this.plasma) P.fx.update(dt);
  }
}
