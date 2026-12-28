/**
 * Los avisos de la vista:
 * - el del centro: lo que pide colocarse o prepararse ya (la calibración, «¡PREPÁRATE!» con la cuenta atrás);
 * - el breve: lo que pide hacer algo ya («Más controlado», «Baja más»…; las celebraciones van solo al marcador);
 * - la caricatura del ejercicio: junto al menú principal y, mientras calibras o te preparas, junto al del centro, como un
 *   solo cartel;
 * - la cortinilla del ejercicio (cortinilla.ts): al empezar cada ronda, 7 s, grande, a 2,5 m, con todo lo demás en negro. Se salta con
 *   cualquier botón del mando o con el pulgar arriba (en el ordenador, con cualquier tecla). Si su dibujo no llega, en su sitio, la
 *   carátula del duelo (tú contra el jefe).
 * Todos siguen adónde miras sin ladearse nunca y, echado, salen donde se leen en esa postura (src/ui/view.ts y view-slots.ts);
 * no tapan lo que viene ni el marcador (se van a otro hueco o se aclaran). Son dibujos en un lienzo.
 */
import { shortMsg } from './short-msg.js';
import { keepInBlack } from './black-out.js';
import { MW, UI } from './ra/menu-core.js';
import { HITCH } from '../core/hitch.js';
import { createSystem, BackSide, Mesh, MeshBasicMaterial, Object3D, Quaternion, SphereGeometry, Vector3, VisibilityState } from '@iwsdk/core';
import { GAME, HOOKS, TRAVEL, VIEW, type CenterInfo } from '../core/state.js';
import { num, on, settings, str } from '../core/values.js';
import { hands, head } from '../input/hand-model.js';
import { padMask, thumbsUp } from '../input/thumbs.js';
import { isFloor, isSupine, isTiny, foes, groundList, flyList, twoShots, isBars, skyFoes } from '../core/rules.js';
import { dv, hangSecs, nLives, nWaves, rankName, store, waveReps } from '../core/settings.js';
import { EnemySystem } from '../combat/enemies.js';
import { devFoe, foeReady } from '../combat/foes.js';
import { faunaOf, placeAt, type Place } from '../combat/journey.js';
import { foeTierOf } from '../combat/waves.js';
import { HIST_KEY } from '../core/run.js';
import { SND } from '../audio/sound.js';
import { makePanel, type RaPanel } from './ra/kit.js';
import { drawCenter, drawToast } from './info-draw.js';
import { clamp, loadCanvasFonts, mkCanvas, smooth } from './canvas-kit.js';
import { makeCanvasPanel, type CanvasPanel } from './canvas-panel.js';
import { hudSlot, hudSpot, lazyAt, lazyClear, mkLazy, mkThreat, ViewFrame, type Threat } from './view.js';
import { BIG_Z, bigSpot, centerSlots, DEMO, NOTE, NOTE_Z, pairOf, TOAST_Z, toastSlots, TROPHY, WAVE, type PairLayout, type ViewPose } from './view-slots.js';
import { demoBase, demoInfo, demoScene, SCENE_K, type DemoOpts } from './demo-art.js';
import { DEMO_PX, DemoFrames } from './demo-frames.js';
import { flyCardDraw, flyCardKey, flyCardOf, type FlyCardIn } from './fly-card.js';
import { mapWanted, paraWanted } from '../modes/trek/map/map-key.js';
import { CORT_W, cortDraw, cortImage, cortUrl } from './cortinilla.js';
import { cortArt, cortNow } from './cortinilla-ahora.js';
import { duelBoss, duelRecord, duelScene, duelName, duelSub, type DuelEnv } from '../combat/duel.js';
import { duelDeco, duelPaint, duelPlates } from './duel-art.js';

const DEMO_W = 0.5, DEMO_H = 0.3, DEMO_HS = DEMO.w / DEMO_W, DEMO_MS = 1.45; // (la de la espera, algo más grande; la del menú, más aún)
const DUEL_DUR = 7;
/** Lo que se espera, en negro, al dibujo de la cortinilla si aún no ha llegado (s): recién cambiado el ejercicio. */
const CORT_WAIT = 1.5;
/** Los paneles de la partida que los avisos no tapan. */
const BIG_PANELS = [VIEW.board, VIEW.trophy, VIEW.intro];

/** El marco de los avisos de la vista (lo usan también el marcador, los logros y el panel entre oleadas). */
export const VIEW_FRAME = new ViewFrame();
/** Antes de empezar, lo que puede apartarse el aviso del centro de tu mirada antes de venir a ella (rad: 20°). */
const PRE_ANG = (20 * Math.PI) / 180;

/** Tumbado (los de suelo, sentado y boca arriba): los avisos, en el suelo por delante de la cara o en lo alto. */
export const lyingEx = (): boolean => isFloor() || isSupine() || settings.exercise === 'row' || VIEW.prone;
/** La postura en que estás, para los avisos (de pie, boca abajo, boca arriba, de lado…): dónde va cada uno, en view-slots.ts. */
export function viewPose(): ViewPose {
  const k = VIEW_FRAME.kind(head, lyingEx());
  return k !== 'supine' ? k : skyFoes() ? 'sky' : isSupine() ? 'supine' : 'up';
}
const bigV = new Vector3();
/** Coloca uno de los avisos grandes (el logro o el panel entre oleadas) delante de ti, donde se lee en tu postura: su sitio en `at`,
 * su giro en `q`; devuelve su escala (nunca bajo el suelo: más cerca, más pequeño). */
export function placeBig(what: 'trophy' | 'wave', at: Vector3, q: Quaternion): number {
  const V = VIEW_FRAME, ly = lyingEx(), pose = viewPose(), [x, y] = bigSpot(pose, what);
  V.hudLocal(bigV.set(pose === 'side' ? x * V.upSide(head) : x, y, BIG_Z), at, head, ly, (what === 'trophy' ? TROPHY.w : WAVE.w) / 2);
  const near = V.near;
  q.copy(V.hudQAt(head, ly, at, near));
  return near;
}

/** El aviso breve (lo que pide hacer algo ya): de tamaño medio, entre el enorme del suelo en plancha y el pequeño de antes
 * (pedido del usuario); m. */
const TOAST_W = 0.8, TOAST_H = 0.16;
/** El camino de los voladores que bajan del cielo (el press de pecho), sobre tu cara: algo que los avisos no tapan (pedido del
 * usuario). */
const SKY_LANE = { y: 2.6, r: 0.45 };

export class ViewSystem extends createSystem({}) {
  // el del centro y el breve: lienzos como en RepArena (src/ui/info-draw.ts; antes, paneles de UIKit con el texto saliéndose)
  private center!: RaPanel;
  /** Lo que se han acercado el del centro y el breve para no meterse en el suelo (suavizado; 1, nada). */
  private cNear = 1;
  private duelNear = 1;
  private tNear = 1;
  private toast!: RaPanel;
  private readonly C = hudSpot(centerSlots('up'), NOTE_Z, NOTE.w, NOTE.h);
  private readonly T = hudSpot(toastSlots('up'), TOAST_Z, TOAST_W, TOAST_H);
  private poseC: ViewPose = 'up';
  private poseT: ViewPose = 'up';
  /** El aviso del centro y la caricatura van juntos, como un solo cartel: dónde y cómo (en fila o, de lado, uno sobre otro). */
  private readonly pairO = new Object3D();
  private pair: PairLayout = pairOf('up', false);
  private pairVis = 1;
  private readonly lzC = mkLazy();
  private readonly lzT = mkLazy();
  private toastT = 0;
  private toastKey: [string, string] = ['', ''];
  private centerKey = '';
  private readonly texts = new Map<string, string>();
  private readonly threats: Threat[] = [];
  private readonly at = new Vector3();
  private readonly v = new Vector3();
  // la caricatura, en dos sitios (junto al menú y en la espera): el cartel (el fondo y el texto: un lienzo que se pinta una vez, nítido)
  // y, encima, la escena que se mueve
  private demo!: CanvasPanel;
  private demoS!: CanvasPanel;
  private demoMenu!: Mesh;
  private demoT = 0;
  private demoDrawT = 0;
  private demoKey = '';
  /** Los dibujos de la escena, guardados (src/ui/demo-frames.ts: sin subir uno nuevo en cada fotograma). */
  private demoFr = new DemoFrames(DEMO_W, DEMO_H * SCENE_K);
  /** La chuleta del vuelo (src/ui/fly-card.ts): lo que se pintó por última vez en el lienzo y lo que se lee para elegirla. */
  private cardKey = '';
  private readonly cardIn: FlyCardIn = { mode: '', exercise: '', trekFly: false, flyMap: '', flyAlt: 0, trekAuto: false, barPara: '' };
  // la carátula del duelo: la ilustración se pinta antes, en el menú, por partes (una cada 0,15 s) y se guarda; al
  // empezar la ronda solo se copia y se escriben los datos encima (RepArena: INTRO_ART)
  private duel!: CanvasPanel;
  private veil!: Mesh;
  private duelT = -1;
  private duelWait = false;
  private duelHold = 0;
  private duelSkip = false;
  private thumbT = 0;
  private readonly mask = { left: 0, right: 0 };
  private art = { cv: null as HTMLCanvasElement | null, card: null as HTMLCanvasElement | null, key: '', gen: null as Generator<void> | null, ready: false, t: 0 };
  private keyHit = false;

  init(): void {
    // (los paneles de UIKit de la escena se quedan escondidos)
    for (const id of ['center-panel', 'toast-panel']) {
      const o = this.world.getSceneEntity(id)?.object3D;
      if (o) o.visible = false;
    }
    // encima de todo, como en RepArena (sin prueba de profundidad): tumbado, el aviso queda en el suelo bajo tu cara y se ve
    this.center = makePanel(NOTE.w, NOTE.h, 1024, { depthTest: false });
    this.toast = makePanel(TOAST_W, TOAST_H, 1024, { depthTest: false });
    for (const p of [this.center, this.toast]) {
      p.mesh.renderOrder = 50;
      p.mesh.visible = false;
      this.world.createTransformEntity(p.mesh);
      keepInBlack(p.mesh); // («¡VICTORIA!», «DERROTA»: sobre el negro del final)
    }
    void loadCanvasFonts().then(() => {
      this.art.key = ''; // (la ilustración, otra vez con las letras buenas)
      this.demoDrawT = 0;
      this.demoKey = this.cardKey = '';
      this.demoFr.reset();
    });
    // la caricatura
    // (sin prueba de profundidad, como el del centro: pegada al suelo no se esconde en él)
    this.demo = makeCanvasPanel(DEMO_W, DEMO_H, 1024, false);
    this.demo.mesh.scale.setScalar(DEMO_HS);
    this.demo.mesh.renderOrder = 29;
    this.demo.mesh.visible = false;
    this.world.createTransformEntity(this.demo.mesh);
    this.demoMenu = new Mesh(this.demo.mesh.geometry, this.demo.mat);
    this.demoMenu.userData.noInk = true;
    this.demoS = makeCanvasPanel(DEMO_W, DEMO_H * SCENE_K, DEMO_PX, false);
    this.demoS.mat.alphaTest = 0;
    const s2 = new Mesh(this.demoS.mesh.geometry, this.demoS.mat);
    s2.userData.noInk = true;
    for (const [p, q, r] of [[this.demo.mesh, this.demoS.mesh, 30], [this.demoMenu, s2, 1]] as const) {
      q.position.set(0, (DEMO_H * (1 - SCENE_K)) / 2, 0.0015);
      q.renderOrder = r;
      p.add(q);
    }
    this.demoMenu.scale.setScalar(DEMO_MS);
    this.demoMenu.visible = false;
    this.world.createTransformEntity(this.demoMenu);
    // la cortinilla (3 m de ancho, encima de todo) y el negro que la rodea (una esfera alrededor de la cabeza)
    this.duel = makeCanvasPanel(3, (3 * 9) / 16, CORT_W, false);
    this.duel.mesh.renderOrder = 60;
    this.duel.mesh.visible = false;
    this.world.createTransformEntity(this.duel.mesh);
    this.veil = new Mesh(new SphereGeometry(0.45, 24, 12), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: BackSide, fog: false, toneMapped: false }));
    this.veil.userData.noInk = true;
    this.veil.renderOrder = 59;
    this.veil.visible = false;
    this.world.createTransformEntity(this.veil);
    HOOKS.toast = (text, color, secs) => this.showToast(text, color, secs);
    HOOKS.duel = () => this.duelStart();
    const onKey = (): void => {
      if (this.duelT >= 0) this.keyHit = true;
    };
    addEventListener('keydown', onKey);
    this.cleanupFuncs.push(() => removeEventListener('keydown', onKey));
  }

  private inXR(): boolean {
    return this.world.visibilityState.peek() !== VisibilityState.NonImmersive;
  }

  update(dt: number): void {
    const lying = lyingEx(), V = VIEW_FRAME;
    V.step(head, lying, GAME.phase === 'playing' && VIEW.center?.kind !== 'calib' && !VIEW.duel && !VIEW.prone, dt);
    if (V.jump) {
      // (el mundo se está colocando delante de ti: los avisos, contigo, no detrás)
      V.jump = false;
      this.lzC.init = this.lzT.init = false;
    }
    this.nT = 0;
    this.collectThreats();
    this.stepDuel(dt);
    this.stepCenter(dt, lying, this.nT);
    // (el breve se aparta también del del centro y de la caricatura: nunca uno encima del otro)
    if (this.center.mesh.visible) this.avoidRect(this.pairO, this.pair.w, this.pair.h);
    this.stepToast(dt, lying, this.nT);
    this.stepDemo(dt);
    this.duelIdle(dt);
  }

  private nT = 0;
  private threat(): Required<Threat> {
    const th = (this.threats[this.nT] ??= mkThreat()) as Required<Threat>;
    this.nT++;
    return th;
  }
  private avoidRound(p: Vector3, r: number): void {
    const th = this.threat();
    th.rect = false;
    th.p.copy(p);
    th.r = r;
  }
  // (un panel de w × h, tal como esté puesto en el mundo)
  private avoidRect(o: Object3D, w: number, h: number): void {
    const th = this.threat();
    o.updateWorldMatrix(true, false);
    const e = o.matrixWorld.elements;
    th.rect = true;
    th.p.set(e[12], e[13], e[14]);
    th.u.set(e[0], e[1], e[2]).multiplyScalar(w / 2);
    th.v.set(e[4], e[5], e[6]).multiplyScalar(h / 2);
    th.r = Math.hypot(w, h) / 2;
  }

  // Lo que los avisos no tapan: los enemigos, el marcador, los logros, el panel entre oleadas y el menú
  private collectThreats(): void {
    const es = this.world.getSystem(EnemySystem);
    // (los enemigos, en plena ronda; el marcador, los logros, el panel entre oleadas y el menú, siempre: el aviso de derrota
    // no debe tapar el resumen)
    if (GAME.phase === 'playing' && es) for (const t of es.targets) {
      if (!t.alive) continue;
      t.center(this.v);
      this.avoidRound(this.v, Math.max(0.1, t.radius * 1.5));
    }
    // la bola de energía y lo que llega en Toques
    if (GAME.phase === 'playing' && GAME.ballOn) this.avoidRound(GAME.ballPos, 0.1);
    if (GAME.phase === 'playing') for (let i = 0; i < VIEW.comingN; i++) this.avoidRound(VIEW.coming[i].p, VIEW.coming[i].r);
    // el camino de los que bajan del cielo (el press de pecho): sobre tu cara
    if (GAME.phase === 'playing' && skyFoes()) this.avoidRound(this.v.set(GAME.head.x, GAME.head.y + SKY_LANE.y, GAME.head.z), SKY_LANE.r);
    // el marcador (pedido del usuario: los avisos no deben taparlo), el aviso dorado de los logros y el panel entre oleadas (los
    // avisos se solapaban entre sí), por su silueta: con un círculo que los rodeara, el del centro se apartaba sin motivo o se
    // quedaba casi transparente
    for (const S of BIG_PANELS) {
      if (!S.on) continue;
      const th = this.threat();
      th.rect = true;
      th.p.set(S.x, S.y, S.z);
      th.u.copy(S.u);
      th.v.copy(S.v);
      th.r = S.r;
    }
    const M = UI.menu;
    if (M && !M.closed && M.group.visible) this.avoidRect(M.group, MW, M.H);
  }

  // ---------------------------------------------------------------- el del centro

  private fillCenter(c: CenterInfo): void {
    const p = this.center;
    drawCenter(p.ctx, p.W, p.H, c);
    p.tex.needsUpdate = true;
  }

  private stepCenter(dt: number, lying: boolean, n: number): void {
    const o = this.center.mesh, c = VIEW.center, V = VIEW_FRAME;
    if (!c || VIEW.duel || (GAME.paused && GAME.resumeT <= 0)) {
      // (en la pausa, escondido: se pintaba encima del menú; al seguir, la cuenta atrás)
      o.visible = false;
      this.lzC.init = false;
      return;
    }
    // (solo si cambia lo que se ve; la barra, a saltos de un 5 %: repintarlo en cada fotograma pesaba)
    const key = `${c.kind}|${c.title}|${c.lines.join('/')}|${c.note?.join()}|${c.status?.join()}|${c.count}|${Math.round(c.bar * 20)}`;
    if (key !== this.centerKey) {
      this.centerKey = key;
      this.fillCenter(c);
    }
    // con la caricatura al lado (o debajo, de lado), los dos centrados delante de ti, como un solo cartel
    const pose = viewPose(), P = (this.pair = pairOf(pose, on('demo') && GAME.phase === 'playing' && GAME.menu === 'none' && !GAME.paused)), G = this.pairO;
    if (pose !== this.poseC) {
      this.poseC = pose;
      this.C.slot = 0;
      this.lzC.init = false; // (al echarte o levantarte, a su sitio de esa postura)
    }
    // (con la cara a un palmo del suelo —el superman, en reposo—, algo más pequeño: llenaba la vista y se cortaba por arriba)
    const k = pose === 'prone' ? Math.min(1, Math.max(0.8, 0.5 + head.p.y)) : 1;
    this.C.w = P.w * k;
    this.C.h = P.h * k;
    const snap = !this.lzC.init;
    // (antes de empezar —colocarse, prepararte—, sigue tu mirada antes: si no, se quedaba hacia donde estaba el menú, a un
    // lado, y no se podía leer; lo vio el usuario en la Travesía)
    const pre = c.kind === 'calib' || c.kind === 'ready';
    // (nunca bajo el suelo: en plancha o tumbado, mirando abajo, se acerca hasta él y se encoge en proporción)
    const want = hudSlot(V, this.C, centerSlots(pose, V.upSide(head)), head, lying, this.threats, n, dt, this.at, snap), nk = V.near;
    const L = lazyAt(V, this.lzC, want, V.hudQAt(head, lying, want, nk), head, dt, pre ? PRE_ANG : undefined);
    this.cNear = snap ? nk : this.cNear + (nk - this.cNear) * (1 - Math.exp(-dt * 7));
    G.scale.setScalar(this.cNear * k);
    G.position.copy(L.at);
    G.quaternion.copy(L.q);
    // si tapa algo que viene, se aparta y, mientras, se aclara
    this.pairVis = this.C.fade * lazyClear(L, G, P.w, P.h, head.p, this.threats, n, dt);
    this.inPair(o, P.note);
    (o.material as MeshBasicMaterial).opacity = this.pairVis;
    o.visible = true;
  }
  // uno de los dos (el aviso o la caricatura), en su sitio del cartel
  private inPair(o: Object3D, at: readonly [number, number]): void {
    const G = this.pairO;
    o.position.set(at[0], at[1], 0).multiplyScalar(G.scale.x).applyQuaternion(G.quaternion).add(G.position);
    o.quaternion.copy(G.quaternion);
    o.scale.setScalar(G.scale.x);
  }

  // ---------------------------------------------------------------- el breve

  private showToast(text: string, color: string, secs: number): void {
    text = shortMsg(text); // (cortos: src/ui/short-msg.ts)
    const p = this.toast, o = p.mesh;
    if (text !== this.toastKey[0] || color !== this.toastKey[1]) {
      drawToast(p.ctx, p.W, p.H, text, color);
      p.tex.needsUpdate = true;
      this.toastKey = [text, color];
    }
    this.toastT = secs;
    o.visible = true;
  }

  private stepToast(dt: number, lying: boolean, n: number): void {
    const o = this.toast.mesh;
    if (this.toastT <= 0 || GAME.phase !== 'playing' || VIEW.duel || GAME.paused || GAME.menu !== 'none') {
      o.visible = false;
      this.lzT.init = false;
      this.toastT = 0;
      return;
    }
    this.toastT -= dt;
    const V = VIEW_FRAME, pose = viewPose(), snap = !this.lzT.init || pose !== this.poseT;
    if (pose !== this.poseT) {
      this.poseT = pose;
      this.T.slot = 0;
      this.lzT.init = false;
    }
    const want = hudSlot(V, this.T, toastSlots(pose, V.upSide(head)), head, lying, this.threats, n, dt, this.at, snap), nk = V.near;
    const L = lazyAt(V, this.lzT, want, V.hudQAt(head, lying, want, nk), head, dt);
    this.tNear = snap ? nk : this.tNear + (nk - this.tNear) * (1 - Math.exp(-dt * 7));
    o.scale.setScalar(this.tNear);
    const vis = Math.min(1, this.toastT * 3) * this.T.fade * lazyClear(L, o, TOAST_W, TOAST_H, head.p, this.threats, n, dt);
    (o.material as MeshBasicMaterial).opacity = vis;
    o.position.copy(L.at);
    o.quaternion.copy(L.q);
    o.visible = this.toastT > 0;
  }

  // ---------------------------------------------------------------- la caricatura

  private demoOpts(): DemoOpts {
    return { perfectTime: num('perfectTime'), perks: on('perks'), foes: foes(), sword: false, pistol: false }; // (las armas, con el PR 9)
  }

  private stepDemo(dt: number): void {
    this.demoT += dt;
    const show = on('demo') && !VIEW.duel;
    // en la espera (calibrar, prepararte): junto al del centro, pegada a él (antes le seguía con retraso y se le montaba encima)
    const wait = show && this.center.mesh.visible && this.pair.w * this.pair.h > NOTE.w * NOTE.h * 1.01, m = this.demo.mesh;
    if (wait) {
      this.inPair(m, this.pair.demo);
      m.scale.multiplyScalar(DEMO_HS);
    }
    m.visible = wait;
    this.demo.mat.opacity = this.demoS.mat.opacity = wait ? this.pairVis : 1;
    // junto al menú principal (a su derecha, colgando de su borde de arriba como él)
    // (RepArena: demoAttach; el menú principal es el de RepArena, src/ui/ra/menu-core.ts)
    const M = UI.menu, lo = M && M.kind === 'lobby' && !M.closed && M.group.visible ? M.group : null, menu = show && GAME.menu === 'lobby' && !!lo;
    if (menu && lo && M) {
      lo.updateMatrixWorld();
      // (a la escala del menú, que en las gafas es más pequeño: si no, se metía encima de él; y un poco por delante, para que
      // no parpadee si llegan a tocarse)
      this.demoMenu.position.copy(lo.localToWorld(this.v.set(MW / 2 + (DEMO_W * DEMO_MS) / 2 + 0.02, M.H / 2 - (DEMO_H * DEMO_MS) / 2, 0.004)));
      lo.getWorldQuaternion(this.demoMenu.quaternion);
      this.demoMenu.scale.setScalar(DEMO_MS * lo.getWorldScale(this.v).x);
    }
    this.demoMenu.visible = menu;
    if (!wait && !menu) return;
    // (guardada: cada dibujo se pinta y se sube una sola vez y luego solo se cambia cuál se ve. Pintar y subir el lienzo 12
    // veces por segundo daba tirones al menú principal en las gafas)
    const o = this.demoOpts(), ex = settings.exercise, mode = settings.mode;
    // volando (la Travesía en plancha y el parapente), en vez del monigote, la chuleta de los movimientos: pintada una vez
    const C = this.cardIn;
    C.mode = mode;
    C.exercise = ex;
    C.trekFly = num('trekFly') > 0;
    C.flyMap = mapWanted() ? 'map' : '';
    C.flyAlt = num('flyWing');
    C.trekAuto = num('trekAuto') > 0;
    C.barPara = paraWanted() ? str('barPara') : '';
    const card = flyCardOf(C);
    for (const p of [m, this.demoMenu]) p.children[0].visible = !card; // (la chuleta ocupa el cartel entero)
    if (card) {
      const key = flyCardKey(card);
      if (key !== this.cardKey) {
        this.cardKey = key;
        this.demoKey = '';
        flyCardDraw(this.demo.ctx, this.demo.W, this.demo.H, card);
        this.demo.tex.needsUpdate = true;
      }
      return;
    }
    const base = `${ex}|${mode}|${o.perfectTime > 0}|${o.perks}|${num('trekAuto') > 0}`;
    if (base !== this.demoKey) {
      this.demoKey = base;
      this.cardKey = '';
      this.demoDrawT = 0;
      demoBase(this.demo.ctx, this.demo.W, this.demo.H, ex, mode, o);
      this.demo.tex.needsUpdate = true;
    }
    if (this.demoFr.can(ex)) {
      const P = demoInfo(ex, mode, o).D.P, cycles = mode === 'combat' && o.foes === 'mix' ? 2 : 1; // (los mixtos, robots y voladores por turnos)
      this.demoS.mat.map = this.demoFr.frame(`${ex}|${mode}|${o.foes}`, this.demoT, P, cycles, (c, W, H, t) => demoScene(c, W, H, ex, mode, t, o));
      return;
    }
    const S = this.demoS;
    if (S.mat.map !== S.tex) S.mat.map = S.tex;
    this.demoDrawT -= dt;
    if (this.demoDrawT > 0) return;
    this.demoDrawT = 1 / 12; // (basta para que se vea fluido y no pesa en las gafas: cada dibujo se vuelve a subir)
    S.ctx.clearRect(0, 0, S.W, S.H);
    demoScene(S.ctx, S.W, S.H, ex, mode, this.demoT, o);
    S.tex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- la cortinilla y la carátula del duelo

  private duelEnv(): DuelEnv {
    // (con «Enemigos de cada entorno», los del sitio de la oleada del jefe: la última o, al fallo, la quinta)
    const R = TRAVEL.route as Place[], bossI = nWaves() > 0 ? nWaves() - 1 : 4;
    const fauna = settings.mode === 'combat' && !isTiny() && on('cbFauna') && R.length ? faunaOf(TRAVEL.on ? placeAt(R, bossI, TRAVEL.per) : R[0], foeReady) : null;
    return {
      mode: settings.mode,
      exercise: settings.exercise,
      nWaves: nWaves(),
      waveReps,
      hangSecs,
      twoShots: twoShots(),
      foes: foes(),
      tiny: isTiny(),
      ground: fauna && groundList().length ? fauna.ground : groundList(),
      fly: fauna && flyList().length ? fauna.fly : flyList(),
      devFoe,
      foeTier: (k: string) => foeTierOf((key) => devFoe(key).tier, k),
      dv: (k: string) => dv(k, GAME.ramp),
      arcMace: num('arcMace'),
      tchArrive: num('tchArrive'),
      toFail: num('toFail') > 0,
      bars: isBars(),
      floor: isFloor(),
      supine: isSupine(),
    };
  }

  // Lo que falte por pintar de la ilustración (un paso cada vez), y si ha cambiado el ejercicio o el jefe, otra
  private duelPrep(steps: number): boolean {
    const E = this.duelEnv(), S = duelScene(E), name = duelName(E), sub = duelSub(E), A = this.art;
    const k = `${S.pose}|${S.boss}|${S.what}|${name}|${sub}`;
    if (!A.cv) {
      A.cv = mkCanvas(960, 540);
      A.card = mkCanvas(1280, 720);
    }
    if (A.key !== k) {
      const cv = A.cv, card = A.card!;
      A.key = k;
      A.ready = false;
      A.gen = (function* () {
        yield* duelPaint(cv.getContext('2d')!, 960, 540, S);
        yield;
        duelDeco(card.getContext('2d')!, 1280, 720, cv, name, sub);
      })();
    }
    while (!A.ready && steps-- > 0) {
      HITCH.f.intro = 1; // (para el registro de tirones)
      if (A.gen!.next().done) A.ready = true;
    }
    return A.ready;
  }

  // En el menú y en las gafas, unas veces por segundo: la cortinilla del ejercicio, pedida ya (al empezar, cargada). Solo si no ha podido
  // ser, la ilustración del duelo, por trozos (no toda de golpe: congelaría la imagen)
  private duelIdle(dt: number): void {
    if (!on('intro') || this.duelT >= 0 || !this.inXR() || GAME.phase === 'playing') return;
    this.art.t -= dt;
    if (this.art.t > 0) return;
    this.art.t = this.art.ready ? 0.5 : 0.15;
    if (this.cortImg() !== null) return;
    try {
      this.duelPrep(1);
    } catch (e) {
      console.warn('carátula', e);
      this.art.ready = true;
    }
  }

  private duelStart(): void {
    // (en la Travesía no hay duelo: solo su cortinilla)
    if (!on('intro') || !this.inXR() || (settings.mode === 'trek' && this.cortImg() === null)) return;
    this.duelT = 0;
    this.duelWait = true;
    this.duelHold = 0;
    this.duelSkip = false;
    this.keyHit = false;
    this.thumbT = 0;
    VIEW.duel = true;
    for (const s of ['left', 'right'] as const) this.mask[s] = padMask(hands[s]); // (lo que ya estaba pulsado no cuenta)
    // 2,5 m delante de ti, derecho
    VIEW_FRAME.hudLocal(this.v.set(0, 0, -2.5), this.duel.mesh.position, head, lyingEx());
    // (nunca bajo el suelo: más cerca, más pequeña)
    this.duelNear = VIEW_FRAME.near;
    this.duel.mesh.quaternion.copy(VIEW_FRAME.hudQAt(head, lyingEx(), this.duel.mesh.position, this.duelNear));
    this.duelReady();
  }

  // Ya pintada (o lo que faltaba, un paso por fotograma): los datos encima y empieza a contar
  private duelReady(): void {
    let ok = false;
    try {
      // con la cortinilla del ejercicio (elegida por el usuario), no hace falta la ilustración del duelo; si aún llega, un momento más
      const img = this.cortImg();
      if (img === undefined && this.duelHold < CORT_WAIT) return;
      if (!img && settings.mode === 'trek') return this.duelClear();
      ok = !!img || this.duelPrep(1);
      if (ok) this.duelDraw(img ?? null);
    } catch (e) {
      console.warn('carátula', e);
      this.duelClear();
      return;
    }
    if (ok) {
      this.duelWait = false;
      this.duelT = 0;
    }
  }

  /** El dibujo de la cortinilla de lo que tienes puesto: cargado, `undefined` si aún llega o null si no lo hay. */
  private cortImg(): HTMLImageElement | null | undefined {
    const art = cortArt();
    return art ? cortImage(cortUrl(art, import.meta.env.BASE_URL)) : null;
  }

  // La cortinilla del ejercicio (elegidas por el usuario: sustituyen a la carátula del duelo), con lo que tienes puesto; sin su dibujo
  // (`img`), la carátula de siempre
  private duelDraw(img: HTMLImageElement | null): void {
    const P = this.duel, T = img && cortNow();
    P.tex.needsUpdate = true;
    if (T) return cortDraw(P.ctx, P.W, P.H, img, T);
    const E = this.duelEnv(), N = nWaves(), hang = settings.exercise === 'hang', need = hang ? hangSecs : waveReps;
    const hist = store<{ ex?: string; mode?: string; reps?: number; fail?: number }[]>(HIST_KEY) ?? [];
    duelPlates(P.ctx, P.W, P.H, this.art.card!, { rank: rankName(), record: duelRecord(E, hist), nWaves: N, lives: nLives(), r0: need(0), rN: N ? need(N - 1) : null, unit: hang ? 'Segundos' : 'Reps', boss: duelBoss(E) });
  }

  private duelClear(): void {
    this.duelT = -1;
    this.duelWait = false;
    VIEW.duel = false;
    this.veil.visible = false;
    this.duel.mesh.visible = false;
    this.duel.tex.dispose(); // (fuera de la gráfica hasta la próxima, que la pinta otra vez: son unos 8 MB)
  }

  private stepDuel(dt: number): void {
    if (this.duelT < 0) return;
    if (GAME.phase !== 'playing') {
      this.duelClear();
      return;
    }
    const vm = this.veil.material as MeshBasicMaterial;
    if (this.duelWait) {
      // aún pintándose: en negro, sin la carátula
      this.veil.position.copy(head.p);
      vm.opacity = Math.min(1, vm.opacity + dt * 5);
      this.veil.visible = true;
      this.duelHold += dt;
      this.duelReady();
      if (this.duelT < 0 || this.duelWait) return;
    }
    this.duelT += dt;
    for (const s of ['left', 'right'] as const) {
      const m = padMask(hands[s]);
      if (m & ~this.mask[s]) this.duelSkip = true;
      this.mask[s] = m;
    }
    if (thumbsUp(hands.left) || thumbsUp(hands.right)) {
      this.thumbT += dt;
      if (this.thumbT > 0.25) this.duelSkip = true;
    } else this.thumbT = 0;
    if (this.keyHit) this.duelSkip = true;
    if (this.duelSkip && this.duelT < DUEL_DUR - 0.25) {
      if (import.meta.env.DEV) console.info(`rxdbg carátula saltada a ${this.duelT.toFixed(2)} s (mandos ${this.mask.left}/${this.mask.right}, tecla ${this.keyHit})`); // (para probar en el emulador)
      this.duelT = DUEL_DUR - 0.25; // (salta al fundido final)
      SND.tick();
    }
    const t = this.duelT, a = t < 0.2 ? smooth(t / 0.2) : clamp((DUEL_DUR - t) / 0.25, 0, 1), v = t < 0.2 ? Math.max(a, vm.opacity) : a;
    this.veil.position.copy(head.p);
    vm.opacity = v;
    this.veil.visible = v > 0.01;
    this.duel.mat.opacity = a;
    this.duel.mesh.visible = a > 0.01;
    this.duel.mesh.scale.setScalar((1 + 0.04 * Math.max(0, 1 - t / 0.4)) * this.duelNear);
    if (t >= DUEL_DUR) this.duelClear();
  }
}
