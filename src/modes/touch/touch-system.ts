/**
 * El modo Toques en la partida: vienen aros de neón que hay que atravesar con la cabeza, gemas que se tocan con la mano de su
 * color y pulsadores en el suelo que se golpean; cada uno obliga a moverse (sentadilla profunda, zancada, salto, estirarse), y
 * entre un toque y el siguiente hay que volver a la postura de partida. Cómo salen, llegan y se juzgan lo dice la lógica pura
 * (targets.ts, wave.ts); lo que se ve, `TouchLook` (touch-look.ts); aquí suenan y puntúan. Cada toque cuenta una repetición (sin
 * disparo): la partida (GameSystem) suma los puntos y pasa las oleadas con lo que este sistema le dice (`waveLeft`). Sin
 * espadas (los bloques se vuelven gemas).
 */
import { createSystem, Vector3 } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { SOON } from '../../core/rules.js';
import { dv, waveReps } from '../../core/settings.js';
import { GAME, HOOKS, VIEW } from '../../core/state.js';
import { num, settings, str } from '../../core/values.js';
import { GateSystem } from '../../combat/gates.js';
import { repPoints } from '../../combat/waves.js';
import { hands, head } from '../../input/hand-model.js';
import { haptic } from '../../input/hand-system.js';
import { BEAT, bpmNow } from '../../core/beat-hub.js';
import type { TouchEnv } from './env.js';
import { TCH_COL, TCH_GOLD, isFloor, isSupine, mkTouch, tchPeriod, type TouchState, type TouchTarget } from './targets.js';
import { TouchLook } from './touch-look.js';
import { buildTouchWave, frontGates, touchClear, touchLeft, touchStartWave, touchStep, type TouchSpec } from './wave.js';

export class TouchSystem extends createSystem({}) {
  private readonly look = new TouchLook();
  private readonly env: TouchEnv;
  private tch: TouchState;
  private queue: TouchSpec[] = [];
  private clock = 0;
  /** ¿Hay algo puesto en la escena? (para quitarlo al cambiar de modo). */
  private shown = false;
  private standY = 1.6;
  private gates: GateSystem | null = null;
  /** Las compuertas de delante, por donde llegan (se miran al empezar la oleada y, por si cambian de sitio, cada segundo). */
  private front: { x: number; z: number; ry: number; e: ReturnType<GateSystem['freeGate']> }[] = [];
  private frontT = 0;
  private readonly tmp = new Vector3();
  private readonly fwd = new Vector3();

  constructor(...a: ConstructorParameters<ReturnType<typeof createSystem>>) {
    super(...a);
    const self = this;
    this.env = {
      s: (k) => (k === 'bpm' ? bpmNow() : num(k)),
      str: (k) => (k === 'sword' && SOON.cuts ? 'off' : str(k)), // (las espadas que tengas puestas para Combate, aquí no: dejaban la tanda sin series)
      dv: (k) => dv(k, GAME.ramp),
      rnd: Math.random,
      now: () => performance.now() / 1000,
      get state() {
        return GAME.paused ? 'paused' : GAME.wave > 0 ? (GAME.between ? 'rest' : 'play') : 'ready';
      },
      head: head.p,
      get headSpeed() {
        return head.speed;
      },
      hands,
      toArena: (v) => v, // (la arena es el mundo: tú en el origen, mirando a −Z)
      ar: false, // (la realidad mixta llega con el PR 21)
      get standY() {
        return self.standY;
      },
      swordActive: () => false, // (las espadas llegan con el PR 9)
      swordCut: () => null,
      waveReps: (i) => waveReps(i),
      gateFrom: (x, out) => self.gateFrom(x, out),
    };
    this.tch = mkTouch(this.env);
  }

  init(): void {
    this.world.createTransformEntity(this.look.root);
    this.look.build(); // (en el menú, y precompilados: src/style/warm.ts)
    this.gates = this.world.getSystem(GateSystem) ?? null;
  }

  private get on(): boolean {
    return settings.mode === 'touch';
  }

  // ---------------------------------------------------------------- la ronda y las oleadas (las llama la partida)

  /** Empieza la ronda: todo a cero y tu altura de partida. */
  begin(): void {
    this.clear();
    this.tch = mkTouch(this.env);
    if (head.p.y > 1.1) this.standY = head.p.y;
    this.tch.ref = head.p.y;
  }

  /** La postura de partida tomada (al calibrar en el suelo o sentado): la altura de la cabeza ahora. */
  calibrated(y: number): void {
    this.tch.ref = y;
  }

  /** Empieza la oleada i (RepArena: buildTouchWave y touchStartWave); `intro`, lo que dura el panel de la oleada. */
  startWave(i: number, intro: number): void {
    this.queue = buildTouchWave(this.tch, i);
    this.frontT = 0;
    touchStartWave(this.tch);
    this.tch.nextArrive += intro; // (que lleguen cuando se va el panel)
  }

  /** ¿Queda algo de esta oleada por salir o por tocar? */
  waveLeft(): boolean {
    return this.queue.length > 0 || touchLeft(this.tch);
  }

  /** Lo que se enseña en el marcador. */
  hud(): { left: number } {
    return { left: this.queue.length + this.tch.touches.filter((x) => x.alive && !x.judged).length };
  }

  /** Quita todo (al empezar o acabar la ronda, o al salir de Toques). */
  clear(): void {
    this.queue.length = 0;
    touchClear(this.tch);
    this.look.clear();
    this.shown = false;
  }

  // ---------------------------------------------------------------- cada fotograma

  update(dt: number): void {
    this.clock += dt;
    if (!this.on) {
      if (this.shown) this.clear();
      return;
    }
    if (GAME.phase !== 'playing' || VIEW.duel) return;
    this.shown = true;
    this.tch.beat0 = BEAT.beat0; // (el pulso de la música: «Al compás» o el de Spotify)
    const evs = touchStep(this.tch, this.queue, dt, this.clock);
    for (const ev of evs) this.apply(ev);
    if (this.gates && this.tch.gatesOpen) {
      if ((this.frontT -= dt) <= 0) this.seeFront();
      for (const g of this.front) if (g.e) this.gates.openGate(g.e, 0.6); // (abiertas mientras dura la oleada)
    }
    const P = tchPeriod(this.env), ph = P ? ((((this.env.now() - this.tch.beat0) / P) % 1) + 1) % 1 : 1;
    this.look.step(GAME.paused ? 0 : dt, this.tch.clock, P ? Math.exp(-ph * 6) : 0, isSupine(this.env) ? 'supine' : isFloor(this.env) ? 'prone' : 'up');
  }

  /** La boca de la compuerta de delante de su lado (src/modes/touch/env.ts: gateFrom). Solo al salir un objetivo. */
  private gateFrom(x: number, out: Vector3): boolean {
    if (!this.gates) return false;
    if (!this.front.length) this.seeFront();
    const fr = this.front;
    if (!fr.length) return false;
    // (a un lado, la de ese lado; en el centro, la más centrada)
    let g = fr[0];
    for (const h of fr) if (x < -0.15 ? h.x < g.x : x > 0.15 ? h.x > g.x : Math.abs(h.x) < Math.abs(g.x)) g = h;
    // (la boca: un palmo por delante de las puertas, hacia ti)
    out.set(g.x + Math.sin(g.ry) * 0.4, out.y, g.z + Math.cos(g.ry) * 0.4);
    return true;
  }
  private seeFront(): void {
    this.frontT = 1;
    const gs = this.gates, live: typeof this.front = [];
    if (!gs) return;
    for (const e of gs.queries.gates.entities) {
      const f = gs.frame(e, { x: 0, z: 0, ry: 0, scale: 1 });
      live.push({ x: f.x, z: f.z, ry: f.ry, e });
    }
    this.front = frontGates(live);
  }

  private apply(ev: import('./env.js').TouchEvent): void {
    switch (ev.type) {
      case 'spawn':
        this.look.add(ev.t);
        break;
      case 'hint':
        HOOKS.say(ev.text, '#ffd166', 1.1, true);
        break;
      case 'haptic':
        haptic(ev.side, ev.v, ev.ms);
        break;
      case 'charge':
        SND.charge();
        break;
      case 'tick':
        SND.tick();
        break;
      case 'hold':
        HOOKS.say(`Aguanta ${ev.left}`, '#ffd166', 0.6, true);
        SND.beep(ev.beep);
        break;
      case 'hit':
        this.hit(ev.t, ev.perfect, ev.text, ev.color);
        break;
      case 'miss':
        // (se apaga y se rompe, con un golpe seco y el borde de la vista en ámbar: el velo rojo es de los golpes de los enemigos)
        this.look.miss(ev.t);
        SND.glassHit(ev.t.at);
        if (ev.hurt) {
          HOOKS.playerHit(1, true, true);
          HOOKS.say(ev.text, '#ffa033', 1.6, true);
        }
        break;
      case 'gone':
        this.look.gone(ev.t);
        break;
    }
  }

  /** Tocado: una repetición (sin disparo), el aviso y el estallido de su color. */
  private hit(t: TouchTarget, perfect: boolean, text: string, color: string): void {
    const at = this.tmp.copy(t.at), col = t.gold ? TCH_GOLD : t.part === 'head' ? TCH_COL.head : TCH_COL[t.hand], F = this.fwd.set(0, 0, -1).applyQuaternion(head.q);
    this.look.hit(t, F, perfect);
    HOOKS.arcRep(perfect);
    GAME.kills++;
    if (t.gold) {
      // el remate de la oleada: el triple de puntos (los de antes y dos veces más)
      HOOKS.score(2 * repPoints(perfect, GAME.combo), false);
      HOOKS.say('¡DORADO! ×3', '#ffd166', 1.6, false);
      SND.coins(at);
    } else HOOKS.say(text, color, 0.8, false);
    if (perfect) SND.perfect();
    if (t.part === 'head') {
      SND.pop(at, !!t.hold);
      SND.zap(at);
      SND.shock(at);
      // (por delante de los ojos: en la cabeza misma no se verían)
      at.copy(head.p).addScaledVector(F, 0.75);
      HOOKS.sparks(at, 46, col);
      if (perfect || t.gold) HOOKS.sparks(at, t.gold ? 60 : 26, 0xfff2b0);
      haptic('left', 0.45, 60);
      haptic('right', 0.45, 60);
      return;
    }
    const side = t.by || t.hand;
    haptic(side, 0.5, 50);
    if (t.move === 'floor') {
      SND.punch(at, 0.7);
      SND.pop(at, false);
      HOOKS.sparks(at, 22, col);
      haptic(side, 0.8, 70);
      return;
    }
    SND.pop(at, false);
    HOOKS.sparks(at, perfect ? 26 : 14, col);
  }
}
