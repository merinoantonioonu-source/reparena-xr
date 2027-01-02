/**
 * El modo Flow en la partida (elegido por el usuario: «las dos modalidades», al ritmo de la música, como el Flow de
 * Supernatural o FitXR): **Bastones** (un bastón en cada mano: las dianas de su color se rompen de un golpe, las fuertes piden
 * un golpe de verdad, y los triángulos, meter el cuerpo) y **Taichí** (dos cintas, una por mano, que llegan y hay que ir
 * acompañando; las que bajan o se abren piden sentadilla o zancada). La lógica es pura (bat.ts, tai.ts); aquí se pinta
 * (flow-look.ts), vibra, suena y puntúa. Cada diana rota, triángulo pasado o paso del taichí cuenta una repetición (sin
 * disparo, como Toques): la partida pasa las oleadas con lo que dice `waveLeft`.
 *
 * El marco: tú donde calibraste, mirando a −Z (a donde miran las compuertas, que en Flow no están: llega todo de campo
 * abierto, como en Supernatural).
 */
import { AdditiveBlending, CanvasTexture, Group, Mesh, MeshBasicMaterial, NormalBlending, Quaternion, ShaderMaterial, Sprite, SpriteMaterial, Vector3, VisibilityState, createSystem, type Object3D } from '@iwsdk/core';
import { FD } from '../../ui/canvas-kit.js';
import { musicOn, SND } from '../../audio/sound.js';
import { diagEvent } from '../../core/diag.js';
import { rankIdx, store, waveReps } from '../../core/settings.js';
import { BEAT, bpmNow, FLOW_BPM } from '../../core/beat-hub.js';
import { GAME, HOOKS, VIEW } from '../../core/state.js';
import { num, on, settings } from '../../core/values.js';
import { fistFrame } from '../../input/controller-hand.js';
import { hands, head, SIDES, type Side } from '../../input/hand-model.js';
import { haptic } from '../../input/hand-system.js';
import { WEAPON_GRIP } from '../../input/skin-hand.js';
import { warmKeep } from '../../style/warm.js';
import { BAT, BAT_FOCUS, batChart, batPlan, BatRun, batStep, type BatEv, type BatFocus, type BatPose } from './bat.js';
import { FLOW_COL, makeBat, makeFlash, makeOrb, makeTri, POWER_COL, Shards, type OrbLook } from './flow-look.js';
import { fitFrom, fitOf, SpanCal, taiBuzz, TAI, TAI_MOVES, taiChart, TaiRun, type TaiEv } from './tai.js';

/** La medida de tus brazos de la última vez (por si las gafas no ven las manos al medir): envergadura y lo que llegan por
 * encima de los ojos (m). */
const SPAN_KEY = 'reparenaxr-taispan';
/** El color tranquilo de los avisos del taichí. */
const CALM = '#9fe8ff';
import { RibbonLook } from './ribbon-look.js';
import { BarsSystem } from '../bars/bars-system.js';

/** Lo que se permite que los bastones se aparten de la música (s): hasta `slew`, se corrige sin que se note (`rate`, s por
 * segundo); más (una pausa, otra canción), las que aún no han salido se vuelven a colocar en el compás. */
const SYNC = { ok: 0.012, slew: 0.2, rate: 0.07 };
/** Los colores de cada ejercicio, en el marcador. */
const FOCUS_COL = '#ffd166';

/** Cuántas dianas de cada clase se preparan (las que pueden estar a la vez en el aire). */
const POOL = 14, POOL_POWER = 3, POOL_TRI = 3;
/** El triángulo: su base y su alto (m), y lo que se aparta su punta en el de zancada (m, antes de escalarlo). */
const TRI_W = 2.4, TRI_H = 1.35, TRI_APEX = 0.75; // (más grande: pedido del usuario, «los triángulos son muy pequeños»)
/** Las formas de triángulo, en el orden de sus montones: el de la sentadilla (la punta en el centro) y los de zancada. */
const TRI_SHAPES = ['squat', 'lungeL', 'lungeR'] as const;
/** La fuerza de cada golpe, dicha donde rompe (pedido del usuario: «si la app puede detectar la fuerza con la que se asesta el
 * golpe… más puntos»): lo deprisa que iba la punta del bastón (m/s) desde la que se dice cada palabra, y su color. */
const FORCE = [
  { v: 0, text: 'Flojo', col: '#bfc8d6' },
  { v: 1.6, text: 'Bien', col: '#7fd4ff' },
  { v: 2.6, text: '¡Fuerte!', col: '#ffd166' },
  { v: 3.8, text: '¡Brutal!', col: '#ff5a78' },
] as const;

export class FlowSystem extends createSystem({}) {
  private readonly root = new Group();
  private readonly orbs: OrbLook[][][] = [[[], []], [[], []]];
  private readonly busy = new Map<number, OrbLook>();
  private readonly tris: { g: Group; light: MeshBasicMaterial; sheet: MeshBasicMaterial; id: number; shape: string }[] = [];
  /** Los fogonazos de los golpes: un aro de luz que se abre (uno por golpe, reutilizados). */
  private readonly flashes: { m: Mesh; t: number; big: boolean; lost: boolean }[] = [];
  private flashI = 0;
  private readonly bats: { g: Group; core: ShaderMaterial }[] = [];
  private readonly shards = new Shards();
  private ribbons: RibbonLook | null = null;
  private readonly bat = new BatRun();
  private readonly tai = new TaiRun();
  private built = false;
  private clk = 0;
  /** Donde calibraste (m, en la sala) y tu altura de pie. */
  private cx = 0;
  private cz = 0;
  private ref = 1.6;
  private gatesHidden: Object3D[] = [];
  private waveOn = false;
  // lo de cada fotograma (sin crear nada)
  private readonly P: [BatPose, BatPose] = [
    { ok: false, bx: 0, by: 0, bz: 0, tx: 0, ty: 0, tz: 0 },
    { ok: false, bx: 0, by: 0, bz: 0, tx: 0, ty: 0, tz: 0 },
  ];
  private readonly prevTip = [new Vector3(), new Vector3()];
  private readonly v = new Vector3();
  private readonly w = new Vector3();
  private readonly fp = new Vector3();
  private readonly fq = new Quaternion();
  private readonly qz = new Quaternion();
  private readonly zAxis = new Vector3(0, 0, -1);
  private readonly HL = { ok: false, u: 0, y: 0 };
  private readonly HR = { ok: false, u: 0, y: 0 };
  private told = { tri: 0, power: 0, low: 0, off: 0, dir: 0 };
  /** Lo último que se dijo de un golpe que no rompe (s del reloj: se dice cada vez, pero no encima de lo anterior). */
  private sayT = -9;
  /** Las palabras de la fuerza de cada golpe (una textura por palabra, hechas una vez) y los letreros que suben y se apagan. */
  private forceTex: CanvasTexture[] = [];
  private readonly forceTags: { s: Sprite; t: number }[] = [];
  private forceI = 0;
  /** El taichí: la medida de tus brazos antes de la primera oleada, los pasos que pide la oleada y la última figura dicha. */
  private readonly span = new SpanCal();
  private spanOn = false;
  private taiSteps = 12;
  /** Los compases de la oleada de bastones (se hace al acabar la medida) y tu medio brazo en cruz (m; 0, sin medir). */
  private batBars = 12;
  /** El orden de los ejercicios de la ronda, por qué frase va, la última dicha y a qué compás está enganchada la coreografía. */
  private plan: BatFocus[] = [];
  private phrase = 0;
  private phraseSaid = -1;
  private readonly grid = { t: 0, P: 0 };
  private drumN = -1;
  /** El latido del suelo: un aro a tus pies que se abre en cada paso (más, en el primero del compás). */
  private pulseRing: Mesh | null = null;
  /** ¿Ya se midieron los brazos en esta sesión de gafas? (se mide una vez por sesión) */
  private spanSession = false;
  private spanSay = 0;
  private missLog = 0;
  private readonly buzzT = [0, 0];
  private arm = 0;
  private lastMove = -1;
  private offT = [0, 0];
  private readonly f = { u: 0, y: 0, z: 0 };
  private readonly handP = [new Vector3(), new Vector3()];
  private readonly palm = new Vector3();
  private readonly handAt: (Vector3 | null)[] = [null, null];
  private readonly toRoomFn = (u: number, y: number, z: number, out: Vector3): Vector3 => this.toRoom(u, y, z, out);

  init(): void {
    this.root.name = 'flow';
    this.world.createTransformEntity(this.root);
    // (al salir de las gafas, la sesión se acaba: la próxima vez se vuelve a medir)
    this.cleanupFuncs.push(this.world.visibilityState.subscribe((v) => {
      if (v === VisibilityState.NonImmersive) this.spanSession = false;
    }));
  }

  private get on(): boolean {
    return settings.mode === 'flow';
  }
  private get isBat(): boolean {
    return settings.exercise !== 'flowtai';
  }

  // todo se hace la primera vez que hace falta (y se precompila en el menú)
  private build(): void {
    if (this.built) return;
    this.built = true;
    for (let h = 0; h < 2; h++)
      for (let p = 0; p < 2; p++)
        for (let i = 0; i < (p ? POOL_POWER : POOL); i++) {
          const o = makeOrb(h, !!p, p ? BAT.rPower : BAT.r);
          this.root.add(o.g);
          this.orbs[h][p].push(o);
        }
    for (const shape of TRI_SHAPES)
      for (let i = 0; i < POOL_TRI; i++) {
        const T = makeTri(TRI_W, TRI_H, shape === 'lungeL' ? -TRI_APEX : shape === 'lungeR' ? TRI_APEX : 0);
        this.root.add(T.g);
        this.tris.push({ ...T, id: 0, shape });
      }
    for (let i = 0; i < 6; i++) {
      const m = makeFlash();
      this.root.add(m);
      this.flashes.push({ m, t: 9, big: false, lost: false });
    }
    for (let h = 0; h < 2; h++) {
      const B = makeBat(h, BAT.len, BAT.base);
      this.root.add(B.g);
      this.bats.push(B);
    }
    this.root.add(this.shards.mesh);
    this.pulseRing = makeFlash();
    this.pulseRing.rotation.x = -Math.PI / 2;
    this.pulseRing.visible = false;
    (this.pulseRing.material as MeshBasicMaterial).color.setHex(0x8ff7ff);
    (this.pulseRing.material as MeshBasicMaterial).blending = NormalBlending; // (sumando luz, en la arena clara no se veía)
    this.root.add(this.pulseRing);
    // las palabras de la fuerza (cada una, su dibujo; los letreros, reutilizados)
    this.forceTex = FORCE.map((F) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 160;
      const g = c.getContext('2d')!;
      g.font = `900 96px ${FD}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 14;
      g.strokeStyle = 'rgba(10,8,24,0.85)';
      g.strokeText(F.text, 256, 84);
      g.fillStyle = F.col;
      g.fillText(F.text, 256, 84);
      return new CanvasTexture(c);
    });
    for (let i = 0; i < 6; i++) {
      const sp = new Sprite(new SpriteMaterial({ map: this.forceTex[0], transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
      sp.userData.noInk = true;
      sp.renderOrder = 30;
      sp.visible = false;
      this.root.add(sp);
      this.forceTags.push({ s: sp, t: 9 });
    }
    this.ribbons = new RibbonLook();
    this.root.add(this.ribbons.root);
    // (para que no dé tirones la primera vez que se ven)
    warmKeep(this.orbs[0][0][0].g.clone());
    warmKeep(this.orbs[1][1][0].g.clone());
    warmKeep(this.tris[0].g.clone());
    warmKeep(this.bats[0].g.clone());
  }

  // ---------------------------------------------------------------- la ronda y las oleadas (las llama la partida)

  /** Empieza la ronda: todo a cero, donde estás y tu altura. */
  begin(): void {
    this.build();
    this.clear();
    this.cx = head.p.x;
    this.cz = head.p.z;
    if (head.p.y > 1.1) this.ref = head.p.y;
    this.bat.combo = this.bat.best = this.bat.hits = this.bat.misses = this.bat.score = 0;
    this.tai.combo = this.tai.best = this.tai.good = this.tai.bad = this.tai.score = 0;
    this.told = { tri: 0, power: 0, low: 0, off: 0, dir: 0 };
    this.spanOn = false;
    this.lastMove = -1;
    this.plan = batPlan(Math.random);
    this.phrase = 0;
    this.phraseSaid = -1;
    if (!this.spanSession) this.tai.fit = null; // (medido en esta sesión, se queda)
  }

  /** Calibrado: tu altura de pie y tu sitio. */
  calibrated(y: number): void {
    if (y > 1) this.ref = y;
    this.cx = head.p.x;
    this.cz = head.p.z;
  }

  /** El pulso (s): el de la canción o el puesto; si no hay, `FLOW_BPM`. */
  private beat(): number {
    const b = bpmNow();
    return 60 / (b > 30 ? b : FLOW_BPM);
  }

  /** El primer compás de la canción (cuatro pasos de `P` s, contados desde su principio) que cae en `after` o después (en el reloj de
   * la ronda), y cuál es de su frase de cuatro. */
  private barAt(after: number, P: number): { t: number; phase: number } {
    const now = performance.now() / 1000, b0 = BEAT.beat0 || now, L = 4 * P, k = Math.ceil((now + after - this.clk - b0) / L - 1e-6);
    return { t: this.clk + b0 + k * L - now, phase: ((k % 4) + 4) % 4 };
  }

  /** La coreografía de una oleada: empieza en un compás de la canción, a partir de `after`, y sigue por la frase en que va la ronda. */
  private loadBat(after: number): void {
    const P = batStep(this.beat()), g = this.barAt(after, P);
    // (sin canción —el ritmo, el de serie—, la frase empieza cuando empiezas tú)
    const C = batChart(g.t, P, this.batBars, rankIdx(), this.body(), Math.random, { phase: this.freeBeat() ? 0 : g.phase, plan: this.plan, phrase: this.phrase });
    this.bat.load(C);
    this.phrase = (C[C.length - 1].f ?? 0) + 1;
    this.grid.t = g.t;
    this.grid.P = P;
    this.drumN = -1;
  }

  /** ¿Sin música que seguir? (ni canción ni ritmo puesto) */
  private freeBeat(): boolean {
    return !musicOn() && num('bpm') <= 30;
  }

  /** Cada fotograma, la coreografía con la música: lo que se va apartando se corrige poco a poco; tras una pausa o con otra canción,
   * las que aún no han salido vuelven a caer en el compás. */
  private follow(dt: number): void {
    const G = this.grid, P = batStep(this.beat());
    if (!G.P) return;
    const now = performance.now() / 1000, b0 = BEAT.beat0;
    let d = b0 ? (now - b0) / P - (this.clk - G.t) / P : 0;
    d = (d - 4 * Math.round(d / 4)) * P;
    if (Math.abs(P / G.P - 1) < 0.004 && Math.abs(d) < SYNC.slew) {
      if (Math.abs(d) > SYNC.ok) this.clk += Math.sign(d) * Math.min(Math.abs(d), dt * SYNC.rate);
      return;
    }
    const n = this.bat.nextB;
    if (n < 0) return;
    const g = this.barAt(this.clk + BAT.lead + 0.1, P), bar = Math.floor(n / 4);
    this.bat.retime(bar * 4, g.t, P);
    G.P = P;
    G.t = g.t - bar * 4 * P;
    diagEvent(`Flow: la coreografía, otra vez en el compás (${(60 / P).toFixed(1)} por minuto, se había ido ${Math.round(d * 1000)} ms)`);
  }

  /** Lo que marca el compás: el aro del suelo, el nombre de cada ejercicio cuando le toca y, sin música, la percusión. */
  private stepBeat(): void {
    const G = this.grid, R = this.pulseRing;
    if (!G.P || !R) return;
    const c = (this.clk - G.t) / G.P, n = Math.floor(c), ph = c - n, q = ((n % 4) + 4) % 4;
    R.visible = c > -4;
    this.toRoom(0, 0.02, 0, R.position);
    R.scale.setScalar((q ? 0.75 : 1) * (0.55 + 0.75 * Math.sqrt(ph)));
    (R.material as MeshBasicMaterial).opacity = (q ? 0.28 : 0.6) * (1 - ph) * (1 - ph);
    if (n !== this.drumN) {
      this.drumN = n;
      if (c > -8 && !this.bat.done && on('flowDrum') && this.freeBeat()) SND.drum(q);
    }
    // (el ejercicio, dicho en el marcador al llegar su primera diana)
    const f = this.bat.focusAt(this.clk + 1);
    if (f >= 0 && f !== this.phraseSaid) {
      this.phraseSaid = f;
      const F = BAT_FOCUS[this.plan[f % this.plan.length]];
      HOOKS.say(`${F.name} · ${F.part}`, FOCUS_COL, 2.4, false);
    }
  }

  /** Empieza la oleada i (`intro`: lo que dura su panel): su coreografía, la primera nota en un pulso de la música. */
  startWave(i: number, intro: number): void {
    this.build();
    const P = this.beat(), reps = Math.max(8, waveReps(i));
    // (la primera, en un pulso: con el compás de la canción si lo hay)
    const now = performance.now() / 1000, want = now + intro + 0.5;
    const b0 = BEAT.beat0 || now, tStart = b0 + Math.ceil((want - b0) / P) * P;
    const t0 = this.clk + (tStart - now);
    const rnd = Math.random;
    // (una oleada, como una canción corta: un compás por cada repetición pedida, en frases de cuatro)
    this.grid.P = 0;
    this.batBars = Math.max(12, reps);
    if (this.isBat) this.bat.powerV = num('flowPower') || BAT.powerV;
    else {
      this.tai.tol = (num('flowTol') || TAI.tol * 100) / 100;
      this.taiSteps = Math.max(12, reps);
    }
    if (i === 0 && !this.spanSession) {
      // una vez por sesión de gafas, en los dos modos, los brazos en cruz (pedido del usuario: «no veo que se pida calibrar»;
      // luego, «no será en cada ronda, sino en cada sesión»): las dianas, a tu alcance, y las cintas, abiertas a tu medida
      this.span.reset(true);
      this.spanOn = true;
      this.bat.load([]);
      this.tai.load([]);
      this.spanSay = 0;
    } else if (this.isBat) this.loadBat(this.clk + intro + BAT.lead + 0.5);
    else this.tai.load(taiChart(t0, P, this.taiSteps, on('flowLegs'), rnd));
    this.waveOn = true;
  }

  // la medida, hecha (o sin manos a la vista: la de la última vez o la de tu altura): la coreografía, a tu medida
  private spanDone(): void {
    this.spanOn = false;
    const S = this.span, saved = store<{ span: number; top: number }>(SPAN_KEY);
    const span = S.measured && S.span > 0.8 ? S.span : saved && saved.span > 0.8 ? saved.span : 0;
    const top = saved && saved.top > 0 ? saved.top : 0.42;
    if (S.measured && S.span > 0.8) this.spanSession = true;
    if (S.measured && S.span > 0.8) store(SPAN_KEY, { span: Math.round(S.span * 100) / 100, top: Math.round(top * 100) / 100 });
    this.arm = span ? span / 2 : 0;
    this.tai.fit = span ? fitFrom(span, this.ref + top) : fitOf(this.ref);
    // (la primera nota, en un pulso: las dianas salen ya, de lejos)
    const P = this.beat(), now = performance.now() / 1000, b0 = BEAT.beat0 || now;
    const tStart = b0 + Math.ceil((now + 1 - b0) / P) * P, t0 = this.clk + (tStart - now);
    if (this.isBat) this.loadBat(this.clk + BAT.lead + 1);
    else this.tai.load(taiChart(t0, P, this.taiSteps, on('flowLegs'), Math.random));
    HOOKS.say(!S.measured ? (this.isBat ? 'Golpea las dianas de tu color' : 'Sigue las cintas con las manos') : this.isBat ? '¡Listo! A golpear' : '¡Listo! Respira y sigue las cintas', '#9fe8ff', 3, false);
  }

  // las manos, en el marco del Flow (para la medida y el taichí)
  private readHands(): void {
    const f = this.f;
    for (let s = 0; s < 2; s++) {
      const h = hands[SIDES[s]], H = s ? this.HR : this.HL;
      H.ok = h.ok && !h.est;
      if (H.ok) {
        // (la palma, no la muñeca: es lo que se ve encima de la cinta; con mando, su agarre)
        const J = h.J, palm = h.isHand && J[0]?.ok && J[11]?.ok ? this.palm.addVectors(J[0].p, J[11].p).multiplyScalar(0.5) : h.wrist;
        this.toFlow(palm, f);
        H.u = f.u;
        H.y = f.y;
      }
    }
  }

  // antes de empezar, los brazos en cruz (true mientras se mide)
  private stepSpan(dt: number): boolean {
    if (!this.spanOn) return false;
    this.ribbons?.hide();
    // (lo que hay que hacer, en el panel de indicaciones y otra vez cada poco mientras no se haga)
    this.spanSay -= dt;
    if (this.spanSay <= 0) {
      this.spanSay = 4.5;
      HOOKS.say('Brazos en cruz y quieto', '#9fe8ff', 4.5, true);
    }
    this.readHands();
    if (this.span.update(dt, this.HL, this.HR, this.ref)) {
      haptic('left', 0.3, 60);
      haptic('right', 0.3, 60);
      this.spanDone();
    }
    return true;
  }

  /** Los pasos que quedan de la coreografía (los bastones): qué parte llevas hecha. */
  left(): number {
    return this.spanOn ? 0 : this.bat.left;
  }

  /** ¿Queda algo de esta oleada? */
  waveLeft(): boolean {
    // (el taichí, sin oleadas: sigue hasta que lo acabas desde la pausa)
    if (!this.isBat) return this.waveOn;
    return this.waveOn && (this.spanOn || !this.bat.done);
  }

  /** Lo que se enseña en el marcador. */
  hud(): { bat: boolean; combo: number; mult: number; hits: number; misses: number; move: string } {
    const B = this.bat, T = this.tai;
    return this.isBat
      ? { bat: true, combo: B.combo, mult: B.mult, hits: B.hits, misses: B.misses, move: this.phraseSaid >= 0 ? BAT_FOCUS[this.plan[this.phraseSaid % this.plan.length]].name : '' }
      : { bat: false, combo: T.combo, mult: Math.min(4, 1 + Math.floor(T.combo / 8)), hits: T.good, misses: T.bad, move: TAI_MOVES[T.move]?.name ?? '' };
  }

  /** Quita todo (al empezar o acabar la ronda, o al salir del Flow). */
  clear(): void {
    this.bat.load([]);
    this.tai.load([]);
    this.waveOn = false;
    this.grid.P = 0;
    if (this.pulseRing) this.pulseRing.visible = false;
    for (const L of this.busy.values()) L.g.visible = false;
    this.busy.clear();
    for (const T of this.tris) {
      T.g.visible = false;
      T.id = 0;
    }
    this.shards.clear();
    for (const T of this.forceTags) T.s.visible = false;
    this.ribbons?.hide();
  }

  private body(): { ref: number; depth: number; arm?: number } {
    return { ref: this.ref, depth: Math.max(0.15, (num('squatDepth') || 26) / 100), arm: this.arm || undefined };
  }

  // ---------------------------------------------------------------- el marco

  /** De la sala al marco del Flow (u a tu derecha, y de alto, z por delante). */
  private toFlow(p: Vector3, out: { u: number; y: number; z: number }): void {
    out.u = p.x - this.cx;
    out.y = p.y;
    out.z = this.cz - p.z;
  }
  private toRoom(u: number, y: number, z: number, out: Vector3): Vector3 {
    return out.set(this.cx + u, y, this.cz - z);
  }

  // ---------------------------------------------------------------- cada fotograma

  update(dt: number): void {
    // el taichí, en el bosque de noche de Barras (pedido del usuario: «algo nemoroso que incite a la relajación»)
    this.world.getSystem(BarsSystem)?.calmForest(this.on && !this.isBat, this.clk, this.cx, this.cz);
    if (!this.on) {
      if (this.gatesHidden.length) this.showGates(true);
      if (this.built) {
        this.clear();
        for (const B of this.bats) B.g.visible = false;
        WEAPON_GRIP.left = WEAPON_GRIP.right = false;
      }
      return;
    }
    // (campo abierto: sin compuertas)
    if (!this.gatesHidden.length) this.showGates(false);
    const playing = GAME.phase === 'playing' && !VIEW.duel;
    this.build();
    // los bastones, en las manos mientras se juega
    const bat = this.isBat && playing;
    for (let s = 0; s < 2; s++) this.placeBat(s as 0 | 1, bat);
    WEAPON_GRIP.left = WEAPON_GRIP.right = bat;
    if (!playing || GAME.paused) {
      this.shards.step(dt);
      // (la palabra de la fuerza se apaga también fuera de la ronda: se quedaba quieta en el menú)
      this.stepForceTags(dt);
      return;
    }
    this.clk += dt;
    this.shards.step(dt);
    this.stepFlash(dt);
    if (this.stepSpan(dt)) return;
    if (this.isBat) this.stepBat(dt);
    else this.stepTai(dt);
  }

  private showGates(show: boolean): void {
    if (show) {
      for (const o of this.gatesHidden) o.visible = true;
      this.gatesHidden = [];
      return;
    }
    for (const id of ['gate-left', 'gate-center', 'gate-right']) {
      const o = this.world.getSceneEntity(id)?.object3D;
      if (o && o.visible) {
        o.visible = false;
        this.gatesHidden.push(o);
      }
    }
  }

  // el bastón en el puño: con mando, en el hueco de la mano cerrada (como la espada); con la mano desnuda, a lo ancho del puño
  // (del meñique hacia el índice)
  private placeBat(s: 0 | 1, show: boolean): void {
    const B = this.bats[s], side: Side = SIDES[s], h = hands[side], P = this.P[s];
    P.ok = false;
    B.g.visible = false;
    if (!show || !h.ok || h.est) return;
    const g = B.g;
    if (!h.isHand) {
      if (fistFrame(side, this.fp, this.fq)) {
        g.position.copy(this.fp).applyQuaternion(h.wristQ).add(h.wrist);
        g.quaternion.multiplyQuaternions(h.wristQ, this.fq);
      } else {
        g.position.copy(h.wrist);
        g.quaternion.copy(h.wristQ);
      }
    } else {
      const J = h.J;
      if (!J[6]?.ok || !J[21]?.ok) return;
      g.position.set(0, 0, 0).add(J[6].p).add(J[11].p).add(J[16].p).add(J[21].p).multiplyScalar(0.25);
      this.v.subVectors(J[6].p, J[21].p).normalize();
      g.quaternion.setFromUnitVectors(this.zAxis, this.v);
    }
    g.visible = true;
    g.updateMatrixWorld(true);
    // el puño y la punta, en el marco del Flow
    const f = this.f;
    this.toFlow(g.localToWorld(this.v.set(0, 0, -BAT.base)), f);
    P.bx = f.u;
    P.by = f.y;
    P.bz = f.z;
    this.toFlow(g.localToWorld(this.v.set(0, 0, -BAT.base - BAT.len)), f);
    P.tx = f.u;
    P.ty = f.y;
    P.tz = f.z;
    P.ok = true;
    // (el tubo de luz de la punta, vivo)
    B.core.uniforms.uT.value += 0.016;
  }

  // ---------------------------------------------------------------- bastones

  private stepBat(dt: number): void {
    this.follow(dt);
    this.stepBeat();
    // (las dianas laten con el compás)
    const G = this.grid, ph = G.P ? (((this.clk - G.t) / G.P) % 1 + 1) % 1 : 1, glow = 1 + 0.7 * (1 - ph) * (1 - ph);
    const hu = head.p.x - this.cx, B = this.body();
    const evs = this.bat.step(this.clk, dt, this.P[0], this.P[1], hu, head.p.y, B);
    for (const e of evs) this.batEvent(e);
    this.stepForceTags(dt);
    // las que vuelan: cada una, su dibujo (de su mano y su clase), donde va
    for (const n of this.bat.live) {
      if (n.k === 'tri') {
        this.drawTri(n.id, n.ok, n.tri, n.u, n.z);
        continue;
      }
      let L = this.busy.get(n.id);
      if (n.done) {
        if (L) {
          L.g.visible = false;
          this.busy.delete(n.id);
        }
        continue;
      }
      if (!L) {
        L = this.orbs[n.hand][n.k === 'power' ? 1 : 0].find((o) => !o.g.visible);
        if (!L) continue;
        L.g.visible = true;
        L.mat.uniforms.uCrack.value = 0;
        // (el capirote, hacia donde va el golpe: en el plano de cara a ti)
        L.g.quaternion.setFromAxisAngle(this.zAxis, Math.atan2(n.dx, n.dy));
        this.busy.set(n.id, L);
      }
      this.toRoom(n.u, n.y, n.z, L.g.position);
      L.mat.uniforms.uT.value += dt;
      L.mat.uniforms.uCrack.value = n.cracked ? Math.min(1, L.mat.uniforms.uCrack.value + dt * 4) : 0;
      // (el halo, de cara a ti; de lejos, más tenue: entra suave desde la bruma)
      L.halo.quaternion.copy(head.q);
      const far = Math.min(1, Math.max(0, (n.z - 2) / (BAT.lead * BAT.speed)));
      (L.halo.material as MeshBasicMaterial).opacity = 0.35 * (1 - far * 0.6) * glow;
    }
    for (const T of this.tris) if (T.id && !this.bat.live.some((n) => n.id === T.id)) {
      T.g.visible = false;
      T.id = 0;
    }
  }

  // el triángulo (de su forma: la base, siempre en el centro y paralela al suelo; la punta, en el centro en el de la
  // sentadilla y apartada a su lado en el de zancada; pedido del usuario)
  private drawTri(id: number, inside: boolean, shape: string, u: number, z: number): void {
    let T = this.tris.find((x) => x.id === id);
    if (!T) {
      T = this.tris.find((x) => !x.id && x.shape === shape);
      if (!T) return;
      T.id = id;
    }
    T.g.visible = z > -1.5;
    const B = this.body();
    // (tan alto como para pasar agachado: su punta, por encima de la cabeza agachada)
    const s = (B.ref - B.depth * 0.2) / TRI_H; // (la punta, apenas por debajo de tu cabeza de pie: un marco grande por el que pasar)
    this.toRoom(u, 0.02, z, T.g.position);
    T.g.scale.setScalar(s);
    T.light.color.setHex(inside ? 0x5cff9d : 0x8ff7ff); // (verde en cuanto estás dentro)
    T.sheet.opacity = 0.06 + 0.06 * Math.max(0, 1 - Math.abs(z) / 3);
  }

  // el fogonazo del golpe: un aro de luz del color de la diana que se abre deprisa y se apaga (`lost`, la que se escapa: al
  // revés, un aro apagado que se cierra donde había que darle)
  private flash(at: Vector3, col: number, big: boolean, lost = false): void {
    const F = this.flashes[this.flashI++ % this.flashes.length];
    F.t = 0;
    F.big = big;
    F.lost = lost;
    (F.m.material as MeshBasicMaterial).blending = lost ? NormalBlending : AdditiveBlending; // (sin sumar luz: no deslumbra)
    F.m.position.copy(at);
    (F.m.material as MeshBasicMaterial).color.setHex(col);
    F.m.visible = true;
  }

  private stepFlash(dt: number): void {
    for (const F of this.flashes) {
      if (!F.m.visible) continue;
      F.t += dt;
      const life = F.lost ? 0.38 : F.big ? 0.45 : 0.3, k = F.t / life;
      if (k >= 1) {
        F.m.visible = false;
        continue;
      }
      F.m.quaternion.copy(head.q);
      if (F.lost) {
        F.m.scale.setScalar(0.34 * (1 - k * k) + 0.04);
        (F.m.material as MeshBasicMaterial).opacity = Math.min(1, k * 8) * (1 - k * k) * 0.75;
        continue;
      }
      F.m.scale.setScalar((F.big ? 0.35 : 0.22) + (F.big ? 1.6 : 0.9) * Math.sqrt(k));
      (F.m.material as MeshBasicMaterial).opacity = (1 - k) * (F.big ? 1 : 0.85);
    }
  }

  /** La fuerza del golpe, donde rompe: sube y se apaga. */
  private forceTag(at: Vector3, v: number): void {
    let k = 0;
    for (let i = 0; i < FORCE.length; i++) if (v >= FORCE[i].v) k = i;
    const T = this.forceTags[this.forceI++ % this.forceTags.length];
    (T.s.material as SpriteMaterial).map = this.forceTex[k];
    T.s.position.copy(at);
    T.s.position.y += 0.25;
    T.t = 0;
    T.s.visible = true;
  }
  private stepForceTags(dt: number): void {
    for (const T of this.forceTags) {
      if (!T.s.visible) continue;
      T.t += dt;
      const k = T.t / 0.9;
      if (k >= 1) {
        T.s.visible = false;
        continue;
      }
      T.s.position.y += dt * 0.35;
      T.s.scale.set(0.5, 0.156, 1).multiplyScalar(0.8 + 0.4 * Math.min(1, k * 4));
      (T.s.material as SpriteMaterial).opacity = 1 - k * k;
    }
  }

  private batEvent(e: BatEv): void {
    const n = e.n, side: Side = SIDES[n.hand], at = this.toRoom(n.u, n.y, n.z, this.w);
    if (e.k === 'hit') {
      const fast = Math.min(1, Math.max(0, (e.v - BAT.minV) / (BAT.topV - BAT.minV))), power = n.k === 'power';
      // hacia donde iba el golpe (la punta), las esquirlas
      const tip = this.toRoom(this.P[n.hand].tx, this.P[n.hand].ty, this.P[n.hand].tz, this.v);
      const dir = this.fp.subVectors(tip, this.prevTip[n.hand]);
      if (dir.lengthSq() < 1e-6) dir.set(0, 0.3, -1);
      dir.normalize();
      // (más intenso, pedido del usuario: más esquirlas y más grandes, un fogonazo que se abre y más vibración)
      const col = power ? POWER_COL : FLOW_COL[n.hand];
      this.shards.burst(at, col, power ? 60 : 24 + Math.round(fast * 12), dir, 3 + fast * 3.5);
      HOOKS.sparks(at, power ? 60 : 18 + Math.round(fast * 18), col);
      this.flash(at, col, power);
      if (power) {
        SND.glass(at, true);
        SND.shock(at);
        haptic(side, 1, 240);
        HOOKS.say('¡Fuerte!', '#ffd166', 0.8, false);
      } else {
        SND.glass(at);
        haptic(side, 0.65 + 0.35 * fast, Math.round(90 + 60 * fast));
      }
      HOOKS.arcRep(power || fast > 0.6);
      HOOKS.score(e.pts, false);
      this.forceTag(at, e.v);
      if (this.missLog++ < 60) diagEvent(`Flow: pelota ${n.hand ? 'derecha' : 'izquierda'} rota · punta a ${e.v.toFixed(1)} m/s · ${e.pts} puntos`);
    } else if (e.k === 'other') {
      // (con el bastón del otro color: no rompe; se dice cada vez, para que no parezca que el golpe no ha contado)
      haptic(SIDES[1 - n.hand], 0.3, 40);
      SND.glassHit(at);
      if (this.clk - this.sayT > 1.2) {
        this.sayT = this.clk;
        HOOKS.say(`¡Con el bastón ${n.hand ? 'naranja' : 'azul'}!`, n.hand ? '#ffb04a' : '#7fd4ff', 1.2, true);
      }
      if (this.missLog++ < 60) diagEvent(`Flow: pelota ${n.hand ? 'derecha' : 'izquierda'} golpeada con el otro bastón`);
    } else if (e.k === 'crack') {
      SND.glassHit(at);
      haptic(side, 0.45, 35);
      HOOKS.sparks(at, 8, POWER_COL);
      if (this.told.power++ < 3) HOOKS.say('¡Más fuerte! Golpe amplio', '#ffd166', 1.4, true);
    } else if (e.k === 'miss') {
      GAME.combo = 0;
      // se nota que se ha escapado (antes, nada): silba al pasar, un aro apagado se cierra donde había que darle y el marcador lo dice
      this.toRoom(n.u, n.y, BAT.hitZ + 0.3, this.w);
      SND.lost(this.w);
      this.flash(this.w, 0xe07a35, false, true);
      HOOKS.say('Se escapó', '#ffa033', 0.9, false);
      // (para afinar con las gafas: lo cerca que pasó su bastón; sin verlo, «sin bastón»)
      if (this.missLog++ < 40) diagEvent(`Flow: pelota ${n.hand ? 'derecha' : 'izquierda'} perdida · ${Number.isFinite(n.near) ? `el bastón pasó a ${Math.round(n.near * 100)} cm de su borde` : 'sin bastón a la vista'}`);
    } else if (e.k === 'wrong') {
      // (golpe hacia otro lado: no la rompe; se dice cómo, las primeras veces)
      haptic(side, 0.25, 30);
      SND.glassHit(at);
      if (this.clk - this.sayT > 1.2) {
        this.sayT = this.clk;
        HOOKS.say('¡Hacia la punta!', '#ffd166', 1.2, true);
      }
      if (this.missLog++ < 60) diagEvent(`Flow: pelota ${n.hand ? 'derecha' : 'izquierda'} golpeada hacia otro lado`);
    } else if (e.k === 'triIn') {
      // dentro del triángulo (pedido del usuario: no se sabía cuándo se pasaba bien): se pone verde, suena y vibra ya
      SND.hoop(head.p);
      haptic('left', 0.5, 90);
      haptic('right', 0.5, 90);
      HOOKS.say('¡Dentro!', '#5cff9d', 0.9, false);
    } else if (e.k === 'tri') {
      SND.gust(head.p);
      HOOKS.arcRep(true);
      HOOKS.score(e.pts, false);
    } else if (e.k === 'triMiss') {
      GAME.combo = 0;
      // fallado: se dice cada vez (antes, solo las primeras), con un golpe seco
      SND.miss();
      SND.trip(head.p);
      haptic('left', 0.25, 40);
      haptic('right', 0.25, 40);
      HOOKS.say(n.tri === 'squat' ? 'Triángulo fallado · agáchate' : `Triángulo fallado · zancada a la ${n.tri === 'lungeL' ? 'izquierda' : 'derecha'}`, '#ff8a3d', 1.6, true);
    }
    for (let s = 0; s < 2; s++) this.toRoom(this.P[s].tx, this.P[s].ty, this.P[s].tz, this.prevTip[s]);
  }

  // ---------------------------------------------------------------- taichí

  private stepTai(dt: number): void {
    const T = this.tai;
    this.readHands();
    T.more(this.beat(), on('flowLegs'), Math.random);
    const evs = T.update(this.clk, dt, this.HL, this.HR, head.p.y, this.ref, this.body().depth);
    for (const e of evs) this.taiEvent(e);
    // las cintas: lo que viene por delante y un poco de lo pasado; las hebras respiran contigo (se abren al tomar el aire)
    const swell = T.breath === 'in' ? T.phase : T.breath === 'out' ? 1 - T.phase : 1;
    // (la mano virtual es el punto de contacto: la estela se estira hacia ella y echa chispas desde ella)
    for (let s = 0; s < 2; s++) {
      const h = hands[SIDES[s]];
      const J = h.J;
      this.handAt[s] = h.ok && !h.est ? (h.isHand && J[0]?.ok && J[11]?.ok ? this.handP[s].addVectors(J[0].p, J[11].p).multiplyScalar(0.5) : this.handP[s].copy(h.wrist)) : null;
    }
    // (laten con la música, pero despacio: un latido cada 2, 4 u 8 pulsos, de al menos segundo y medio, para que relaje)
    const P = this.beat(), now = performance.now() / 1000;
    let per = P;
    while (per < TAI.pulseMin) per *= 2;
    const ph = (((now - (BEAT.beat0 || 0)) / per) % 1 + 1) % 1, pulse = 0.5 + 0.5 * Math.cos(ph * Math.PI * 2);
    this.ribbons?.draw(T.keys, this.clk, this.ref, this.toRoomFn, T.on, head.p, this.handAt, dt, T.fit ?? undefined, swell, pulse);
    // (las vibraciones suaves mientras vas encima: un latido en cada pulso)
    for (let s = 0; s < 2; s++) {
      this.offT[s] = T.on[s] ? 0 : this.offT[s] + dt;
      // (la vibración: bien encima, seguida y fuerte; al separarte, latidos cada vez más espaciados; fuera, nada)
      const b = taiBuzz(T.dist[s], T.tol + TAI.slack);
      this.buzzT[s] -= dt;
      if (!b) this.buzzT[s] = 0;
      else if (this.buzzT[s] <= 0) {
        haptic(SIDES[s], b.k, Math.round(b.dur * 1000));
        this.buzzT[s] = b.every;
      }
    }
    if (Math.max(this.offT[0], this.offT[1]) > 4 && this.told.off++ % 600 === 0) HOOKS.say('Lleva cada mano a su estela', CALM, 2, true);
  }

  // el taichí, tranquilo (pedido del usuario: «relajarse, estirar y respirar»): sin rachas ni sonidos de combo; la respiración
  // de cada paso, en el aviso; lo que no sale, dicho con calma y de vez en cuando
  private taiEvent(e: TaiEv): void {
    if (e.k === 'breath') {
      const name = TAI_MOVES[e.move]?.name ?? '';
      if (e.move !== this.lastMove && name) {
        this.lastMove = e.move;
        HOOKS.say(name, CALM, 2.2, false);
      } else HOOKS.say(e.breath === 'in' ? 'Toma el aire…' : e.breath === 'out' ? 'Suelta el aire…' : 'Aguanta y estira… respira', CALM, 2.2, false);
    } else if (e.k === 'step') {
      HOOKS.arcRep(false, true);
      HOOKS.score(e.pts, false);
    } else {
      GAME.combo = 0;
      if (!e.legs && this.told.low++ < 3) HOOKS.say('Baja despacio con las piernas', CALM, 2, true);
      else if (e.hand >= 0 && this.told.off++ < 4) HOOKS.say(e.hand === 2 ? 'Las manos, en sus estelas' : `La mano ${e.hand ? 'derecha' : 'izquierda'}, en su estela`, CALM, 2, true);
    }
  }
}

