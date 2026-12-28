/**
 * El entorno de la partida (RepArena: Entorno → «Fondo realista», «Luciérnagas» y «Entorno (en VR)»): la foto panorámica de
 * verdad al fondo (el `DomeTexture` de IWSDK en la raíz del nivel, en vez del cielo dibujado y el valle de cómic) y las
 * luciérnagas (puntitos de luz que flotan alrededor, todo en la tarjeta gráfica). Cada ajuste se lee al cambiarlo (también el
 * menú y la página lo cambian por `setSetting`).
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, createSystem, DomeGradient, DomeTexture, Points, ShaderMaterial, SRGBColorSpace, Vector3 } from '@iwsdk/core';
import type { DirectionalLight, Entity, HemisphereLight, Mesh, MeshBasicMaterial, Object3D, Vector4 } from '@iwsdk/core';
import { SND } from '../audio/sound.js';
import { GateSystem } from '../combat/gates.js';
import { setGateLook } from '../scene-assets/gate.scene-asset.js';
import { gateLook, PLACE, type GatePlace } from './gate-look.js';
import { ROPE_FOG, ROPE_HAZE } from '../modes/bars/rope.js';
import { BarsSystem } from '../modes/bars/bars-system.js';
import { gateDist, num, str, on } from '../core/values.js';
import { Scenery, type SceneKind } from './scenery.js';
import { eventLook, lerpLook, skyLook, wavePlan, type Phase, type SkyLook, type Weather as SkyWeather } from './sky-plan.js';
import { ARENA_DAY, arenaSky, lerpArena, newArenaSky } from './arena-sky.js';
import { LAMP, lampFor, lampLight } from './lamps.js';
import { RIVER_DAY, RIVER_SKY } from '../modes/arcs/river-water.js';
import { GROVE_LIGHT, finalLight, landDir, lerpLight, lightFor, newLight, NOON, photoLen, photoLight, setLight, shadeLen, SHOT_FLASH, shotFade } from '../style/daylight.js';
import { SHADE } from '../style/foot-shadow.js';
import { GUST, stepGust, windFor } from '../style/wind.js';
import { AROUND } from '../audio/ambience.js';
import { hazeFog } from '../modes/trek/haze.js';
import { boomDelay, STORM, STORM_FOG, STORM_MIN, STORM_THICK, stormStep, stormTint } from './storm.js';
import { StormDome } from './storm-look.js';
import { SAND } from '../scene-assets/arena.scene-asset.js';
import { warmKeep } from '../style/warm.js';
import { Weather } from './weather.js';
import { COMIC } from '../style/comic.js';
import { isBossWave } from '../combat/waves.js';
import { nWaves } from '../core/settings.js';
import { TrekSystem } from '../modes/trek/trek-system.js';
import { BEAT, bpmNow, MOTES } from '../core/beat-hub.js';
import { moteBpm } from '../core/beat.js';
import { bpm as bpmSvc, spotify } from '../services/hub.js';
import { settings } from '../core/values.js';
import { GAME, LANDVIEW, LITE, MAPVIEW, RIVERVIEW, SPECIAL, TRAVEL, WAVE_EV } from '../core/state.js';
import { journeyRoute, type Place } from '../combat/journey.js';
import { head } from '../input/hand-model.js';

const TAU = Math.PI * 2;
// (pedido del usuario: el doble que en RepArena, 180; y luego al menos 2,5 veces más, en la periferia, para sentir el compás
// de la música con su movimiento: 480. Las 180 de antes, con su mismo azar; las nuevas, más lejos y más altas)
const MOTE_OLD = 180, MOTE_N = 480, MOTE_SPAN = 15;
/** Lo que no pueden ocupar (pedido del usuario: que no tapen las compuertas, los enemigos ni tu entorno inmediato): a menos
 * de `MOTE_NEAR` m de ti, y el pasillo de juego (±`MOTE_FRONT` rad del frente, hasta `MOTE_DEEP` m) por debajo de
 * `MOTE_LOW` m. */
export const MOTE_NEAR = 4.5, MOTE_FRONT = (35 * Math.PI) / 180, MOTE_DEEP = 12.5, MOTE_LOW = 4.6;

/** ¿Puede estar una luciérnaga aquí? (x, z: en la arena, tú en el centro mirando a −z; y: la altura) */
export function moteAllowed(x: number, y: number, z: number): boolean {
  const d = Math.hypot(x, z);
  if (d < MOTE_NEAR) return false;
  const a = Math.abs(Math.atan2(x, -z));
  return !(a < MOTE_FRONT && d < MOTE_DEEP && y < MOTE_LOW);
}

/** La lleva a un sitio permitido (lo más cerca del que tenía): más lejos de ti y, en el pasillo, por encima de él. */
export function moteFit(p: [number, number, number], R: () => number): [number, number, number] {
  let [x, y, z] = p;
  const d = Math.hypot(x, z);
  if (d < MOTE_NEAR) {
    const k = (MOTE_NEAR + R() * 2) / Math.max(0.01, d);
    x *= k;
    z *= k;
  }
  if (!moteAllowed(x, y, z)) y = MOTE_LOW + 0.2 + R() * 2.4;
  return [x, y, z];
}
/** De colores (pedido del usuario, dos veces: con una de cada tres y el centro blanco, ni se notaba): rosa, turquesa, violeta,
 * verde, naranja, azul y amarillo, vivos, en `MOTE_TINT_P` de ellas; las demás, del amarillo de siempre. */
const MOTE_TINTS = [0xff3fb4, 0x1fe0ff, 0x9a5cff, 0x3dff7a, 0xff8a1f, 0x3f7bff, 0xffe23a], MOTE_TINT_P = 0.75;
/** Los entornos de día que se pueden elegir y el orden de «Alternar». */
const SCENE_KINDS: SceneKind[] = ['nature', 'island', 'cliff', 'sky', 'village', 'cemetery'];
const MIX_NEXT: Record<string, 'arena' | SceneKind> = { arena: 'nature', nature: 'island', island: 'cliff', cliff: 'sky', sky: 'village', village: 'cemetery', cemetery: 'arena' };
const FONDOS = ['aldea', 'bosque', 'montana', 'cumbre', 'lago', 'atardecer', 'ocaso'];
const fondoUrl = (k: string): string => `${import.meta.env.BASE_URL}fondos/${k}.jpg`;

// el mismo azar de siempre para sus sitios (RepArena: rng(91))
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Las luciérnagas (RepArena: src/56_motes.js): 480 puntos con su vuelo sereno y sinuoso, que nunca van hacia atrás ni se
 * acercan a menos de 80 cm; algunas, de colores; en un momento especial (`SPECIAL`), destellan más vivas. */
/** Dónde está cada luciérnaga (x, y, z, en la arena) y su azar propio (4 números): siempre igual. Las 180 de siempre, con su
 * mismo azar (apartadas si caen donde estorban); las nuevas, alrededor, de 6 a 20 m y de 0,3 a 7 m de alto, fuera del pasillo
 * de juego. */
export function moteLayout(): { base: Float32Array; seed: Float32Array } {
  const base = new Float32Array(MOTE_N * 3), seed = new Float32Array(MOTE_N * 4), R = rng(91), RF = rng(311), RN = rng(997);
  for (let i = 0; i < MOTE_N; i++) {
    if (i < MOTE_OLD) {
      const a = R() * TAU, d = 1.3 + Math.pow(R(), 0.8) * 12;
      base.set(moteFit([Math.sin(a) * d, 0.25 + Math.pow(R(), 1.3) * 3, -Math.cos(a) * d], RF), i * 3);
      seed.set([R(), R(), R(), R()], i * 4);
    } else {
      let p: [number, number, number];
      do {
        const a = RN() * TAU, d = 6 + Math.pow(RN(), 0.7) * 14;
        p = [Math.sin(a) * d, 0.3 + Math.pow(RN(), 1.2) * 6.7, -Math.cos(a) * d];
      } while (!moteAllowed(p[0], p[1], p[2]));
      base.set(p, i * 3);
      seed.set([RN(), RN(), RN(), RN()], i * 4);
    }
  }
  return { base, seed };
}

function makeMotes(): Points {
  const g = new BufferGeometry(), { base, seed } = moteLayout(), tint = new Float32Array(MOTE_N * 4), RT = rng(173), c = new Color();
  for (let i = 0; i < MOTE_N; i++) {
    // su color propio (y cuánto lo lleva: 0, el de todas)
    const on = RT() < MOTE_TINT_P;
    c.setHex(MOTE_TINTS[Math.floor(RT() * MOTE_TINTS.length)]);
    tint.set([c.r, c.g, c.b, on ? 1 : 0], i * 4);
  }
  g.setAttribute('position', new BufferAttribute(base, 3));
  g.setAttribute('aSeed', new BufferAttribute(seed, 4));
  g.setAttribute('aTint', new BufferAttribute(tint, 4));
  const mat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFly: { value: 0 }, uBeat: { value: 0 }, uDance: { value: 0 }, uSwing: { value: 0 }, uSpan: { value: MOTE_SPAN }, uHead: { value: new Vector3(0, 1.6, 0) }, uVH: { value: 1000 }, uColor: { value: new Color(0xfff2b8) }, uGain: { value: 1 }, uHype: { value: 0 } },
    vertexShader: `attribute vec4 aSeed; attribute vec4 aTint; uniform float uTime, uFly, uBeat, uDance, uSwing, uSpan, uVH, uHype; uniform vec3 uHead; varying float vA; varying vec4 vTint;
      void main() {
        float t = uTime, F = uFly; vec3 ph = aSeed.wzy * 6.2832;
        // su tiempo propio: a ratos corre y a ratos casi se para, pero nunca va hacia atrás
        float wa = 0.19 + 0.14 * aSeed.y, wb = 0.47 + 0.2 * aSeed.w;
        float tw = (0.32 + 0.22 * aSeed.x) * (F - 0.4 * cos(F * wa + ph.z) / wa - 0.4 * cos(F * wb + ph.x) / wb);
        vec3 f = vec3(0.71 + 0.33 * aSeed.x, 0.53 + 0.31 * aSeed.y, 0.89 + 0.29 * aSeed.z);
        vec3 off = vec3(sin(tw * f.x + ph.x) * 1.1, sin(tw * f.y * 0.8 + ph.z) * 0.42 + sin(tw * 3.13 + ph.x) * 0.09, cos(tw * f.z + ph.y) * 1.1);
        vec3 sw = vec3(sin(tw * 2.37 * f.y + ph.y), 0.0, sin(tw * 2.71 * f.x + ph.z)) * 0.32;
        // el vaivén: el suyo, libre, o con música, al compás: en cada pulso, en un extremo (con canciones rápidas, cada dos; la
        // mitad, al revés que la otra mitad) y en columpio (un poco más arriba en los extremos, abajo al pasar por el medio)
        // por grupos (sectores del anillo alrededor de ti): cada sector se columpia a la vez, sus vecinos al revés, hacia fuera y
        // hacia dentro (el anillo entero «respira» con cada pulso); más amplio cuanto más lejos, para que se vea desde aquí
        float ang = atan(position.x, -position.z), rad = length(position.xz), sect = floor((ang + 3.14159) / 6.2832 * 12.0);
        float bw = cos(3.14159 * (uSwing + mod(sect, 2.0))); vec2 dir = rad > 0.01 ? position.xz / rad : vec2(cos(ph.x), sin(ph.x));
        float kd = clamp(rad / 4.0, 1.0, 4.0);
        off += mix(sw, vec3(dir.x * bw * 0.22 * kd, (bw * bw - 0.5) * 0.08 * kd, dir.y * bw * 0.22 * kd), uDance);
        vec3 p = position + off;
        vec3 dh = p - uHead; float dl = length(dh); if (dl < 0.8) p = uHead + dh / max(dl, 0.001) * 0.8; // (lejos de tu cara)
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float b = 0.5 + 0.5 * sin(t * (0.5 + 0.9 * aSeed.y) + aSeed.x * 6.2832), tw2 = 0.35 + 0.65 * pow(b, 3.0); // (se encienden y apagan despacio; a ratos, un destello)
        float fb = fract(uBeat), acc = step(fract(uBeat * 0.25), 0.25), pulse = exp(-fb * 5.0) * (0.55 + 0.55 * acc) * (0.6 + 0.4 * aSeed.w); // (con música, un destello en cada pulso; más en el primero de cada cuatro)
        // y en el primer pulso de cada compás, una ola de luz que da la vuelta al anillo en ese compás
        float wa2 = fract(uBeat * 0.25) * 6.2832 - 3.14159, dA = abs(mod(ang - wa2 + 3.14159, 6.2832) - 3.14159), wave = exp(-dA * dA * 9.0) * (1.0 - fract(uBeat * 0.25));
        tw2 = mix(tw2, 0.3 + 0.45 * tw2 + pulse + 0.9 * wave, uDance);
        // en un momento especial, más vivas: chisporrotean deprisa, cada una a su ritmo, y brillan más y más grandes
        float sp = pow(0.5 + 0.5 * sin(t * (11.0 + 7.0 * aSeed.x) + aSeed.y * 40.0), 6.0);
        tw2 = mix(tw2, 0.55 + 0.35 * tw2 + 1.1 * sp, uHype);
        vA = tw2 * smoothstep(26.0, 18.0, -mv.z) * smoothstep(0.35, 0.9, -mv.z); // (se ven de lejos: en la periferia)
        // (y las de color, más de su color; en el momento especial, todas algo de color)
        vTint = vec4(aTint.rgb, max(aTint.a, uHype * 0.6));
        // en el momento especial, además, se hinchan y deshinchan (cada una a su ritmo; pedido del usuario)
        float swell = 1.0 + uHype * (0.35 + 0.3 * sin(t * (3.0 + 2.0 * aSeed.z) + aSeed.w * 6.2832));
        gl_PointSize = clamp(0.16 * (0.75 + 0.5 * aSeed.w) * swell * sqrt(kd) * projectionMatrix[1][1] * uVH * 0.5 / -mv.z, 3.0, 96.0); // (las lejanas, algo más grandes) // (unos 16 cm con el halo; el punto, unos 3 cm: pedido del usuario, «al menos la mitad más grandes para que resulten más visibles»)
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uGain; varying float vA; varying vec4 vTint;
      void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float d2 = dot(q, q); if (d2 > 1.0) discard;
        float core = exp(-d2 * 14.0), halo = exp(-d2 * 3.5) * 0.4, a = min(1.0, (core * 1.4 + halo) * vA * uGain);
        vec3 col = mix(uColor, vTint.rgb, vTint.a);
        // (el centro, apenas más claro: blanco del todo, todas parecían iguales)
        gl_FragColor = vec4(mix(col, vec3(1.0), core * mix(0.6, 0.18, vTint.a)), a); }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const pts = new Points(g, mat);
  pts.frustumCulled = false;
  pts.visible = false;
  pts.userData.noInk = true;
  return pts;
}

/** El cielo sobre el mapa: de día (arriba, el horizonte y bajo él: la calima) y en el espacio. */
const MAP_SKY = { sky: [0.26, 0.5, 0.92], eq: [0.72, 0.84, 0.98], gr: [0.72, 0.84, 0.98] } as const;
const MAP_SPACE = { sky: [0, 0, 0.015], eq: [0.1, 0.24, 0.6], gr: [0.03, 0.07, 0.2] } as const;
const MAP_KEYS = ['sky', 'eq', 'gr'] as const, GRAD = ['sky', 'equator', 'ground'] as const;

export class EnvSystem extends createSystem({}) {
  private motes!: Points;
  private fly = 0;
  private clock = 0;
  private pano = '';
  private readonly night = new Color(0xc8ff6a);
  private readonly day = new Color(0xffe58a);
  private hidden: Object3D[] = [];
  private floor: Object3D[] = [];
  private scenery!: Scenery;
  /** Con «Alternar», el de esta partida (cambia al acabar cada una). */
  private pick: 'arena' | SceneKind = 'nature';
  /** La hora y el tiempo (src/env/sky-plan.ts): lo que se ve ahora y adonde va, la lluvia y la nieve, y el relámpago. */
  private look: SkyLook = skyLook('dia', 'claro');
  private readonly lookTo: SkyLook = skyLook('dia', 'claro');
  private weather!: Weather;
  private flash = 0;
  private boltT = 6;
  private thunderT = -1;
  /** Lo cerca que ha caído (0 a 1): más fuerte y antes. */
  private thunderK = 0;
  /** Las luces de la escena (el sol y la de relleno), con lo que traían, para teñirlas con la hora y devolverlas. */
  private lights: { sun: DirectionalLight | null; fill: HemisphereLight | null; sunC: Color; sunI: number; fillC: Color; fillI: number } | null = null;
  private lit = false;
  /** La semilla del entorno de esta partida (RepArena XR, «Entorno distinto en cada partida»): otro reparto, otros desniveles,
   * otro sol y otra hora de empezar; se elige al acabar la anterior (en el menú: rehacerlo no da tirones al EMPEZAR). 0: el de
   * siempre. */
  private seed = 0;
  private wasPlaying = false;
  private readonly tmp = new Vector3();

  init(): void {
    this.motes = makeMotes();
    this.world.createTransformEntity(this.motes);
    this.scenery = new Scenery(this.world.scene);
    this.world.createTransformEntity(this.scenery.root);
    this.storm = new StormDome();
    this.world.createTransformEntity(this.storm.mesh);
    warmKeep(this.storm.copy()); // (compilada en el menú: la fiebre empieza de golpe)
    this.weather = new Weather();
    this.world.createTransformEntity(this.weather.rain);
    this.world.createTransformEntity(this.weather.snow);
  }

  /** ¿Se ve un entorno de día (bosque o isla)? */
  /** Para las pruebas: la hora, el tiempo, la luz del paisaje y la de las figuras (0 a 1), si ya se ha asentado, el reloj del viento y
   * dónde se cree el sonido que estás. */
  air(): { hour: Phase; sky: SkyWeather; land: number; fig: number; calm: boolean; wind: number; at: string } {
    const lum = (c: readonly number[]): number => +(0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]).toFixed(3), L = this.light, T = this.lightTo;
    return { hour: this.phase, sky: this.wx, land: lum(this.lightNow.land), fig: lum(this.lightNow.fig), calm: L.land[0] === T.land[0] && L.night === T.night, wind: GUST.uT.value, at: AROUND.at };
  }
  get sceneryOn(): boolean {
    return this.scenery.visible;
  }

  /** El entorno elegido (con «Alternar», uno distinto en cada partida); con fondo realista, el bosque (con la foto detrás). */
  private sceneryChosen(): 'arena' | SceneKind {
    if (settings.mode === 'trek') return 'arena'; // (la Travesía pinta su propio bosque, que corre con el mundo)
    if (this.panoWanted()) return 'nature';
    const k = str('scenery');
    return k === 'mix' ? this.pick : (SCENE_KINDS as string[]).includes(k) ? (k as SceneKind) : 'arena';
  }

  /** El que toca ahora: con el viaje por portales, el del tramo del viaje en que vas; si no, el elegido. */
  private sceneryWanted(): 'arena' | SceneKind {
    if (TRAVEL.on && GAME.phase === 'playing' && TRAVEL.route.length) return TRAVEL.route[TRAVEL.leg % TRAVEL.route.length] as 'arena' | SceneKind;
    return this.sceneryChosen();
  }

  /** ¿Va el viaje por portales? (Combate y Toques, sin fondo realista) */
  private travelOn(): boolean {
    return on('cbTravel') && (settings.mode === 'combat' || settings.mode === 'touch') && !this.panoWanted();
  }

  /** En el menú: el orden del viaje de la partida que viene (con su semilla) y, de uno en uno, montar sus entornos (así cruzar
   * un portal en plena ronda no da tirones). */
  private stepTravel(D: number): void {
    if (GAME.phase === 'playing') return;
    TRAVEL.on = this.travelOn();
    TRAVEL.per = Math.max(1, Math.round(num('cbTravelWaves') || 2));
    TRAVEL.leg = TRAVEL.want = 0;
    const start = this.sceneryChosen() as Place, key = `${start}:${this.seed}`;
    if (key !== this.routeKey) {
      this.routeKey = key;
      TRAVEL.route = journeyRoute(start, this.seed || 1 + Math.floor(Math.random() * 9973));
    }
    if (!TRAVEL.on) return;
    for (const p of TRAVEL.route) {
      if (p === 'arena') continue;
      if (!this.scenery.prepare(p as SceneKind, D, false, this.gateList(), this.seed)) return; // (aún cargando sus modelos)
      if (!this.preped.has(p + key)) {
        this.preped.add(p + key);
        return; // (uno por fotograma)
      }
    }
  }
  // las compuertas de cada sitio: su material, su barro, su desgaste, la tierra pisada y su luz (src/env/gate-look.ts)
  private lookOf = '';
  private gateLook(place: string): void {
    if (place === this.lookOf) return;
    this.lookOf = place;
    PLACE.now = place as GatePlace; // (y con él se visten los Arcos: src/modes/arcs/track-look.ts)
    setGateLook(gateLook(place));
  }
  private routeKey = '';
  private readonly preped = new Set<string>();

  // dónde están las compuertas (las del bosque y la isla se apartan de ellas)
  private gateList(): { x: number; z: number }[] {
    const gs = this.world.getSystem(GateSystem), out: { x: number; z: number }[] = [];
    if (!gs) return out;
    for (const e of gs.queries.gates.entities) {
      const f = gs.frame(e, { x: 0, z: 0, ry: 0, scale: 1 });
      out.push({ x: f.x, z: f.z });
    }
    return out;
  }

  private stepScenery(dt: number, time: number): void {
    const playing = GAME.phase === 'playing';
    // (con «Alternar», uno distinto en cada partida: fortaleza → bosque → isla → risco → islas en el cielo → aldea; cambia al
    // acabar la partida, para montar en el menú el viaje de la siguiente)
    if (!playing && this.wasPlaying && str('scenery') === 'mix') this.pick = MIX_NEXT[this.pick] ?? 'arena';
    // al acabar una partida (y al principio), la semilla de la siguiente
    if ((!playing && this.wasPlaying) || (this.seed === 0 && num('envVary') > 0)) this.seed = num('envVary') > 0 ? 1 + Math.floor(Math.random() * 999983) : 0;
    if (!(num('envVary') > 0)) this.seed = 0;
    this.wasPlaying = playing;
    // (de noche en el bosque de Barras, en el cañón de la cuerda del remo invertido o volando sobre el mapa, el entorno de serie se aparta)
    const bs = this.world.getSystem(BarsSystem), night = bs?.nightForest ?? false, rope = bs?.ropeShown ?? false, land = LANDVIEW.on, want = night || rope || MAPVIEW.on || RIVERVIEW.on || land ? 'arena' : this.sceneryWanted(), D = gateDist();
    // (en Arcos por el paisaje de la foto, ni entorno ni compuertas: solo el camino, vestido con la madera del bosque)
    const place = land ? 'nature' : want;
    this.gateLook(place);
    // (las compuertas, a la distancia elegida: en plena ronda no se mueven)
    if (!playing) this.world.getSystem(GateSystem)?.layout(D);
    if (RIVERVIEW.on && !this.panoWanted()) this.scenery.open(this.sunYaw); // (el río de los abdominales, bajo el cielo del bosque)
    else if (want === 'arena') this.scenery.hide();
    else if (!this.scenery.show(want, D, !!this.panoWanted(), this.gateList(), this.seed)) this.scenery.hide();
    this.stepTravel(D);
    if (!this.floor.length) this.floor = ['arena-floor', 'comic-valley', 'comic-clouds'].map((id) => this.world.getSceneEntity(id)?.object3D).filter((o): o is Object3D => !!o);
    const on = this.scenery.visible;
    // (en el río de los abdominales, sin nada de la arena: las orillas y el agua; por el paisaje de la foto, tampoco)
    if (RIVERVIEW.on || land) for (const o of this.floor) o.visible = false;
    else if (!night && !rope && !MAPVIEW.on && settings.mode !== 'trek') for (const o of this.floor) o.visible = !on && !(this.panoWanted() && o !== this.floor[0]); // (la Travesía los esconde ella)
    this.scenery.lane(settings.mode === 'arcs' && settings.exercise !== 'abs', D, num('arcTiltW')); // (sin hierba en medio de la pasarela)
    this.scenery.lite(LITE.on); // (con un menú abierto en las gafas, sin el bosque: va más fluido)
    this.scenery.update(time, head.p);
    this.stepSky(dt, time, RIVERVIEW.on ? 'nature' : place);
    // dónde estás, para lo que se oye (src/audio/ambience.ts)
    AROUND.at = night ? 'night' : MAPVIEW.on ? 'map' : RIVERVIEW.on ? 'river' : rope || land ? 'open' : settings.mode === 'trek' ? (this.world.getSystem(TrekSystem)?.place ?? 'nature') : this.scenery.site || (this.panoWanted() ? 'open' : 'arena');
    AROUND.night = this.lightNow.night;
    AROUND.wind = GUST.uK.value;
  }

  /** La hora y el tiempo de la oleada (pedido del usuario; «Hora y tiempo con las oleadas»): en los entornos de día, el cielo,
   * la luz y la niebla van cambiando suave; la lluvia, la nieve y la tormenta, en todos (también en la fortaleza). */
  private stepSky(dt: number, time: number, want: string): void {
    const playing = GAME.phase === 'playing', mode = settings.mode;
    // (Flow, con los bastones: el taichí va siempre en su bosque de noche)
    const cyc = on('envCycle') && (mode === 'combat' || mode === 'touch' || mode === 'arcs' || (mode === 'flow' && settings.exercise !== 'flowtai'));
    this.planHour(want, cyc && playing ? GAME.wave : 0);
    // (al cambiar de sitio —el destello del portal, el menú—, la hora del nuevo ya está puesta: solo se funde de oleada en oleada)
    const snap = want !== this.skyAt, k = snap ? 1 : Math.min(1, dt * 0.6);
    this.skyAt = want;
    skyLook(this.phase, this.wx, this.lookTo);
    // (el suceso de la oleada: el eclipse o la niebla cerrada; también en la fortaleza)
    const ev = playing && settings.mode === 'combat' && (WAVE_EV.kind === 'eclipse' || WAVE_EV.kind === 'fog') ? WAVE_EV.kind : '';
    if (ev) eventLook(this.lookTo, ev);
    this.evK += ((ev ? 1 : 0) - this.evK) * Math.min(1, dt * 0.8);
    // (el estilo cómic no usa las luces: en el eclipse se apaga su brillo; lo que brilla por sí mismo —las cuentas de vida, los
    // aros, los rayos— se sigue viendo, y cada disparo lo alumbra un instante. La hora, en `stepLight`)
    this.eclK += ((ev === 'eclipse' ? 1 : 0) - this.eclK) * Math.min(1, dt * 0.8);
    if (this.comicK0 < 0) this.comicK0 = COMIC.uK.value;
    COMIC.uK.value = this.comicK0 * (1 - 0.68 * this.eclK * (1 - SHOT_FLASH.k));
    lerpLook(this.look, this.lookTo, k);
    lerpArena(this.arena, arenaSky(this.phase, this.wx, ev, this.arenaTo), k);
    const L = this.look, day = this.scenery.visible && !this.panoWanted();
    this.arenaFog(day, ev);
    // el relámpago: en la tormenta, cada pocos segundos un fogonazo y, enseguida, el trueno
    this.flash = Math.max(0, this.flash - dt * 4);
    if (L.storm > 0.5 && playing && !GAME.paused) {
      this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT = 5 + Math.random() * 7;
        this.flash = 1;
        this.thunderK = Math.random();
        this.thunderT = boomDelay(this.thunderK);
      }
    }
    if (this.thunderT > 0) {
      this.thunderT -= dt;
      if (this.thunderT <= 0) SND.thunder(this.thunderK); // (también con Spotify: se ve caer el rayo y se oye, leve)
    }
    this.scenery.setLook(day ? L : null, this.flash);
    this.stepLight(k);
    shotFade(dt);
    this.tintLights(day || this.evK > 0.02, L);
    // la lluvia y la nieve (con un menú abierto, sin ellas: va más fluido)
    const r = this.world.renderer, xs = r.xr.isPresenting ? r.xr.getSession() : null, BL = xs?.renderState?.baseLayer as { framebufferHeight?: number } | undefined;
    const wx = cyc && playing && !LITE.on ? 1 : 0;
    AROUND.rain = L.rain * wx;
    this.weather.update(L.rain * wx, L.snow * wx, time, head.p, BL?.framebufferHeight ? BL.framebufferHeight : innerHeight * r.getPixelRatio());
  }

  /** La hora y el tiempo de ahora (solo se recalculan si cambian la oleada, el sitio o la semilla). */
  private phase: Phase = 'dia';
  private wx: SkyWeather = 'claro';
  private skyAt = '';
  private planKey = -1;
  private planAt = '';
  private planHour(place: string, wave: number): void {
    const boss = wave > 0 && isBossWave(wave - 1, nWaves()), off = this.seed % 5, key = wave * 20 + off * 2 + (boss ? 1 : 0);
    if (key === this.planKey && place === this.planAt) return;
    this.planKey = key;
    this.planAt = place;
    const p = wave > 0 ? wavePlan(wave, place, boss, off) : null;
    this.phase = place === 'cemetery' ? 'noche' : (p?.phase ?? 'dia'); // (el cementerio, siempre de noche)
    this.wx = p?.weather ?? 'claro';
  }

  /** La luz de la hora en todo lo dibujado (src/style/daylight.ts): el paisaje cambia del todo y las figuras se leen siempre bien.
   * Con foto de fondo —también en la Travesía y en la cuerda—, la de la foto; sobre el mapa, la de siempre, y en el bosque de noche de
   * Barras y del taichí, la de su luna. Solo cambia uniformes (`COMIC.land`, `COMIC.fig`). */
  private readonly light = newLight();
  private readonly lightTo = newLight();
  private readonly lightNow = newLight();
  private lightBy = '';
  private stepLight(k: number): void {
    const bars = this.world.getSystem(BarsSystem), grove = !!bars?.nightForest, own = MAPVIEW.on || grove, pano = own ? '' : this.panoWanted(), by = grove ? 'grove' : own ? 'own' : pano || 'hour';
    if (own) setLight(this.lightTo, grove ? GROVE_LIGHT : NOON);
    else if (pano) photoLight(pano, this.wx, this.lightTo);
    else lightFor(this.phase, this.wx, this.lightTo);
    const f = by === this.lightBy ? k : 1; // (otra foto: su luz, con ella)
    this.lightBy = by;
    lerpLight(this.light, this.lightTo, f);
    const N = finalLight(this.light, STORM.k, this.eclK, Math.max(this.flash, SHOT_FLASH.k), this.lightNow), A = COMIC.land, F = COMIC.fig;
    A.sun.value.setRGB(N.land[0], N.land[1], N.land[2]);
    A.shadow.value.setRGB(N.landDark[0], N.landDark[1], N.landDark[2]);
    A.sat.value = N.sat;
    F.sun.value.setRGB(N.fig[0], N.fig[1], N.fig[2]);
    F.shadow.value.setRGB(N.figDark[0], N.figDark[1], N.figDark[2]);
    F.rim.value.setRGB(N.rim[0], N.rim[1], N.rim[2]);
    if (grove) bars!.moonDir(A.dir.value);
    else landDir(own || pano ? 0 : this.sunYaw, A.dir.value);
    // las sombras de contacto, hacia el otro lado del sol: al ocaso, largas; nublado, redondas
    SHADE.yaw = Math.atan2(-A.dir.value.x, -A.dir.value.z);
    const len = own ? 1 : pano ? photoLen(pano) : shadeLen(this.phase, this.wx);
    SHADE.len += (len - SHADE.len) * f;
    // los faroles, las velas y las ventanas, cuando oscurece
    const lamp = own || pano ? 0 : Math.max(lampFor(this.phase, this.wx), this.eclK);
    lampLight(LAMP.uK.value + (lamp - LAMP.uK.value) * f, (this.world.scene.fog as { density?: number } | null)?.density ?? 0);
  }
  /** Hacia dónde sale el sol (rad; cada partida, otro con la semilla: el mismo que en `Scenery`). */
  private get sunYaw(): number {
    return ((this.seed % 360) * Math.PI) / 180;
  }

  /** El cielo de la fortaleza (src/env/arena-sky.ts): el de ahora y adonde va. */
  private readonly arena = arenaSky('dia', 'claro');
  private readonly arenaTo = newArenaSky();
  /** El degradado del cielo de IWSDK (arriba, alrededor y debajo, y cuánto se levanta su eje): el de la fortaleza o el del mapa. */
  private readonly grad = [new Color(), new Color(), new Color()];
  private gradEl = 0;

  /** Lo que no lleva el sombreado de cómic —la arena, las sierras del fondo, las nubes de dibujo y el degradado del cielo—, con la hora
   * y, en la fiebre de Arcos, con la tormenta roja (`k`, cuánta; `l`, su relámpago; `see`, su niebla). Al final del fotograma. */
  private stepTints(k: number, l: number, see: { r: number; g: number; b: number }): void {
    const A = this.arena, N = this.lightNow, dim = this.comicK0 > 0 ? COMIC.uK.value / this.comicK0 : 1, c = this.c1;
    if (!this.tints) {
      const root = this.world.scene, sand = root.getObjectByName('arena-floor-plane') as Mesh | undefined, hills = root.getObjectByName('valley-mountains') as Mesh | undefined;
      if (!sand || !hills) return;
      const mat = (o: Mesh): MeshBasicMaterial => o.material as MeshBasicMaterial;
      this.tints = { sand, sandC: mat(sand).color.clone(), sandTo: new Color(0xc97a68), hills, hillsC: mat(hills).color.clone(), hillsTo: new Color(0x7a3438) };
    }
    const T = this.tints, sand = T.sand.material as MeshBasicMaterial, hills = T.hills.material as MeshBasicMaterial;
    sand.color.copy(T.sandC).multiply(c.setRGB(N.land[0], N.land[1], N.land[2])).multiplyScalar(dim).lerp(T.sandTo, k).addScalar(0.22 * l);
    hills.color.copy(T.hillsC).multiply(c.setRGB(A.far[0], A.far[1], A.far[2])).addScalar(0.1 * this.flash).lerp(T.hillsTo, k).addScalar(0.22 * l);
    // las nubes de dibujo (y, tras ellas, las estrellas, la luna o el sol)
    const cl = this.floor[2] as Mesh | undefined, U = cl?.visible ? (cl.material as ShaderMaterial).uniforms : null;
    if (U) {
      (U.uTop.value as Color).setRGB(A.top[0], A.top[1], A.top[2]);
      (U.uBelly.value as Color).setRGB(A.belly[0], A.belly[1], A.belly[2]);
      (U.uInk.value as Color).setRGB(A.ink[0], A.ink[1], A.ink[2]);
      (U.uDisc.value as Vector4).set(A.sun[0], A.sun[1], A.sun[2], A.sunK);
      (U.uSun.value as Vector3).copy(this.scenery.sunAt(this.look.sunY, this.sunYaw));
      U.uCover.value = A.cover;
      U.uStars.value = A.stars;
      U.uMoon.value = A.moon;
      U.uFlash.value = this.flash * 0.7;
    }
    if (RIVERVIEW.on) this.stepRiver(k);
    // el degradado (con él se funde la arena lejana)
    const lv = this.level();
    if (!lv?.hasComponent(DomeGradient)) return;
    if (!MAPVIEW.on) {
      this.grad[0].setRGB(A.sky[0], A.sky[1], A.sky[2]);
      this.grad[1].setRGB(A.eq[0], A.eq[1], A.eq[2]);
      this.grad[2].setRGB(A.gr[0], A.gr[1], A.gr[2]);
      this.gradEl = A.el;
      if (k > 0) for (const g of this.grad) g.lerp(c.setRGB(see.r, see.g, see.b), k);
    }
    for (let j = 0; j < 3; j++) {
      const v = lv.getVectorView(DomeGradient, GRAD[j]), g = this.grad[j];
      v[0] = g.r;
      v[1] = g.g;
      v[2] = g.b;
    }
    if (Math.abs((lv.getValue(DomeGradient, 'elevationDeg') ?? 0) - this.gradEl) > 0.05) lv.setValue(DomeGradient, 'elevationDeg', this.gradEl);
  }
  /** El río de los abdominales refleja el cielo que tiene encima: sus colores de siempre, por lo que cambia el de la hora respecto al
   * mediodía (con una foto de fondo, los de su horizonte), y la tormenta roja. */
  private stepRiver(k: number): void {
    const A = this.arena, R = RIVER_SKY, pano = this.panoWanted(), N = this.lightNow, c = this.c1;
    const by = (out: Color, day: number, now: readonly number[], noon: readonly number[]): Color => out.setRGB((((day >> 16) & 255) / 255) * (now[0] / noon[0]), (((day >> 8) & 255) / 255) * (now[1] / noon[1]), ((day & 255) / 255) * (now[2] / noon[2]), SRGBColorSpace);
    if (pano) {
      R.uSky.value.setHex(RIVER_DAY.uSky).multiply(c.setRGB(N.land[0], N.land[1], N.land[2]));
      R.uHorizon.value.setHex(hazeFog(pano, RIVER_DAY.uHorizon, 0.6));
      R.uFog.value.setHex(hazeFog(pano, RIVER_DAY.uFog, 0.85));
    } else {
      by(R.uSky.value, RIVER_DAY.uSky, A.sky, ARENA_DAY.sky);
      by(R.uHorizon.value, RIVER_DAY.uHorizon, A.eq, ARENA_DAY.eq);
      R.uFog.value.setHex(this.look.fog); // (la neblina del cielo del bosque: lo lejano del agua se funde con ella)
    }
    // (nublado, sin sol que brille; de noche, el de la luna)
    const g = Math.max(0, 1 - 1.1 * Math.max(0, A.cover)) * (1 - 0.35 * A.moon);
    R.uGlint.value.set(A.sun[0], A.sun[1], A.sun[2]).multiplyScalar(g);
    c.setHex(STORM_FOG);
    R.uStorm.value.set(c.r, c.g, c.b, k);
  }
  private tints: { sand: Mesh; sandC: Color; sandTo: Color; hills: Mesh; hillsC: Color; hillsTo: Color } | null = null;

  private storm!: StormDome;
  private readonly fogWas = { on: false, c: new Color(), d: 0 };
  private readonly fogSee = { r: 0, g: 0, b: 0 };
  private stormy = false;
  private fogNow(): { color: Color; density: number } | null {
    return (this.world.scene as unknown as { fog: { color: Color; density: number } | null }).fog;
  }
  /** Al empezar cada fotograma, la niebla como la dejó quien la pone (la tormenta va encima, al final). */
  private unStorm(): void {
    const W = this.fogWas, fog = this.fogNow();
    if (!W.on || !fog) return;
    fog.color.copy(W.c);
    fog.density = W.d;
    W.on = false;
  }
  /** La tormenta roja de la fiebre de Arcos (src/env/storm.ts; RepArena: arxStorm): sus nubes y sus rayos delante del cielo que
   * haya, la niebla roja y más cerrada, y lo dibujado, la arena, las montañas y el agua, teñidos; el relámpago lo enciende todo. */
  private stepStorm(dt: number): void {
    const S = STORM;
    if (settings.mode !== 'arcs') {
      S.want = false;
      S.k = 0;
    }
    const boom = stormStep(S, GAME.paused ? 0 : dt, Math.random);
    if (boom >= 0) {
      this.thunderT = boom;
      this.thunderK = S.near;
    }
    const k = S.k, fog = this.fogNow(), see = this.fogSee, l = Math.min(1, S.f) * k;
    if (!k && !this.stormy) return this.stepTints(0, 0, see);
    this.stormy = k > 0;
    if (fog) {
      if (k > 0) {
        this.fogWas.c.copy(fog.color);
        this.fogWas.d = fog.density;
        this.fogWas.on = true;
        fog.color.lerp(this.c1.setHex(STORM_FOG), k);
        fog.density = Math.max(fog.density * (1 + STORM_THICK * k), STORM_MIN * k); // (con foto, casi sin niebla: que también se cierre)
      }
      fog.color.getRGB(see, SRGBColorSpace); // (como la pinta Three: el color de la pantalla)
    }
    stormTint(k, S.f, COMIC.uTint.value);
    this.storm.step(S, see);
    this.scenery.storm(k, see);
    if (k > 0.995 && this.floor[2]) this.floor[2].visible = false; // (las nubes de dibujo, tapadas: ni se pintan)
    this.stepTints(k, l, see);
  }

  /** Tiñe el sol y la luz de relleno con la hora (y el relámpago); sin ella, las deja como estaban. */
  private tintLights(on: boolean, L: SkyLook): void {
    if (settings.mode === 'trek') return; // (la Travesía tiñe las suyas)
    if (!this.lights) {
      let sun: DirectionalLight | null = null, fill: HemisphereLight | null = null;
      this.world.getSceneEntity('sun')?.object3D?.traverse((o) => { if ((o as DirectionalLight).isDirectionalLight) sun = o as DirectionalLight; });
      this.world.getSceneEntity('fill')?.object3D?.traverse((o) => { if ((o as HemisphereLight).isHemisphereLight) fill = o as HemisphereLight; });
      const S = sun as DirectionalLight | null, F = fill as HemisphereLight | null;
      if (!S && !F) return;
      this.lights = { sun: S, fill: F, sunC: S ? S.color.clone() : new Color(), sunI: S?.intensity ?? 1, fillC: F ? F.color.clone() : new Color(), fillI: F?.intensity ?? 1 };
    }
    const G = this.lights;
    if (!on) {
      if (!this.lit) return;
      this.lit = false;
      if (G.sun) {
        G.sun.color.copy(G.sunC);
        G.sun.intensity = G.sunI;
      }
      if (G.fill) {
        G.fill.color.copy(G.fillC);
        G.fill.intensity = G.fillI;
      }
      return;
    }
    this.lit = true;
    if (G.sun) {
      G.sun.color.copy(G.sunC).multiply(this.c1.setHex(L.sun));
      G.sun.intensity = G.sunI * L.sunI;
    }
    if (G.fill) {
      G.fill.color.copy(G.fillC).multiply(this.c1.setHex(L.fill));
      G.fill.intensity = G.fillI * L.fillI * (1 + 2.5 * this.flash);
    }
  }
  private readonly c1 = new Color();
  /** Lo que se nota el suceso de la oleada (de 0 a 1: entra y sale suave) y la niebla de la fortaleza, guardada. */
  private evK = 0;
  private eclK = 0;
  private comicK0 = -1;
  private fog0: { color: Color; density: number } | null = null;

  /** En la fortaleza (sin entorno de día, que pone su niebla él), la de la hora y el tiempo; con una foto detrás, la de su horizonte. */
  private arenaFog(day: boolean, ev: string): void {
    const fog = (this.world.scene as unknown as { fog: { color: Color; density: number } | null }).fog;
    if (!fog) return;
    if (!this.fog0) this.fog0 = { color: fog.color.clone(), density: fog.density };
    // (sobre el mapa, la niebla es su calima —la pone MapSystem— y en la Travesía, la de cada tramo —TrekSystem—: antes se pisaba aquí en
    // cada fotograma y las peñas y los árboles lejanos salían del rosa de la arena)
    const bs = this.world.getSystem(BarsSystem);
    if (MAPVIEW.on || settings.mode === 'trek' || bs?.nightForest) return; // (el bosque de noche, igual: su bruma es suya)
    // (en la cuerda del remo invertido, la bruma de su foto: lo lejano se funde con ella)
    if (bs?.ropeShown) {
      fog.color.setHex(ROPE_HAZE[bs.ropePano] ?? ROPE_HAZE.aldea);
      fog.density = ROPE_FOG;
      return;
    }
    // (en Arcos por el paisaje de la foto, su neblina)
    if (LANDVIEW.on) {
      fog.color.setHex(LANDVIEW.fog);
      fog.density = LANDVIEW.dens;
      return;
    }
    if (day) return;
    const F = this.fog0, A = this.arena, pano = this.panoWanted();
    if (pano) {
      // (los árboles lejanos se funden con la foto, no con el rosa de la arena)
      const k = this.evK;
      fog.color.setHex(hazeFog(pano, 0xc4dcea, 0.6)).lerp(this.c1.setHex(ev === 'fog' ? 0x8a929c : 0x07070b), k);
      fog.density = F.density * (1 + (this.look.fogK - 1) * 0.6);
      return;
    }
    fog.color.setRGB(A.fog[0], A.fog[1], A.fog[2], SRGBColorSpace);
    fog.density = F.density * A.fogK;
  }

  /** El fondo elegido (que exista), o '' si es el cielo dibujado. */
  private panoWanted(): string {
    if (MAPVIEW.on) return ''; // (sobre el mapa, solo el cielo y el mapa: sin foto de fondo)
    if (settings.mode === 'trek') return this.world.getSystem(TrekSystem)?.pano ?? 'bosque'; // (la Travesía, el de su tramo)
    const bs = this.world.getSystem(BarsSystem);
    if (bs?.ropeShown) return bs.ropePano; // (la cuerda del remo invertido: el de su tramo, según la altura)
    const k = str('pano');
    return FONDOS.includes(k) ? k : '';
  }

  private level(): Entity | null {
    return this.world.activeLevel?.peek?.() ?? null;
  }

  /** El cielo del vuelo sobre el mapa (el degradado de IWSDK en la raíz del nivel): azul de día y, cuanto más alto, más
   * oscuro, hasta el negro del espacio con el horizonte azul; al acabar, el de siempre. */
  private skyK = -1;
  private stepMapSky(): void {
    if (!MAPVIEW.on) {
      this.skyK = -1;
      return;
    }
    // (de 8 km a 80 km de alto, del día al espacio; a saltos pequeños: no se escribe en cada fotograma)
    const t = Math.max(0, Math.min(1, Math.log(Math.max(1, MAPVIEW.alt) / 8000) / Math.log(10))), k = Math.round(t * t * (3 - 2 * t) * 100) / 100;
    const key = k + (MAPVIEW.flat ? 10 : 0);
    if (key === this.skyK) return;
    this.skyK = key;
    // (el eje, hacia arriba: el azul, en lo alto, y la calima, todo alrededor del horizonte)
    this.gradEl = 90;
    MAP_KEYS.forEach((n, j) => {
      const a = MAP_SKY[n], b = MAP_SPACE[n];
      this.grad[j].setRGB(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    });
    const [sky, eq, gr] = this.grad, H = MAPVIEW.haze;
    [H[0], H[1], H[2]] = [eq.r, eq.g, eq.b]; // (la calima del fondo del mapa, del color del horizonte)
    // (con el mapa levantado hacia la vista —el parapente, boca arriba—, el horizonte del mapa ya no es el de la sala: todo el
    // cielo del color de la calima, para que el borde del mapa no se note)
    if (MAPVIEW.flat) {
      sky.copy(eq);
      gr.copy(eq);
    }
  }

  // la foto de fondo: el DomeTexture de IWSDK en la raíz del nivel (gana al degradado de cielo); se quita el valle y las nubes dibujados
  private stepPano(): void {
    const want = this.panoWanted();
    this.ropeYaw();
    if (want === this.pano) return;
    const lv = this.level();
    if (!lv) return;
    if (want) {
      if (!lv.hasComponent(DomeTexture)) lv.addComponent(DomeTexture, { src: fondoUrl(want) });
      else {
        lv.setValue(DomeTexture, 'src', fondoUrl(want));
        lv.setValue(DomeTexture, '_needsUpdate', true);
      }
    } else if (lv.hasComponent(DomeTexture)) lv.removeComponent(DomeTexture);
    this.pano = want;
    if (!this.hidden.length) this.hidden = ['comic-valley', 'comic-clouds'].map((id) => this.world.getSceneEntity(id)?.object3D).filter((o): o is Object3D => !!o);
    for (const o of this.hidden) o.visible = !want && !MAPVIEW.on;
  }

  // en la cuerda del remo invertido, la foto se gira hacia donde subes (lo mejor de ella, de frente: hacia lo alto de tu
  // cabeza); al salir, derecha otra vez (la Travesía gira la suya ella)
  private panoTurn = 0;
  private ropeYaw(): void {
    if (settings.mode === 'trek') return;
    const bs = this.world.getSystem(BarsSystem), yaw = bs?.ropeShown ? bs.ropeYaw : 0, lv = this.level();
    if (Math.abs(yaw - this.panoTurn) < 1e-3 || !lv || !lv.hasComponent(DomeTexture) || lv.getValue(DomeTexture, '_needsUpdate')) return;
    lv.getVectorView(DomeTexture, 'rotation')[1] = yaw;
    lv.setValue(DomeTexture, '_needsUpdate', true);
    this.panoTurn = yaw;
  }

  update(dt: number, time: number): void {
    this.clock += dt;
    // el polvo de la fortaleza, con el viento (en la tormenta, mucho más)
    SAND.uSandT.value = (SAND.uSandT.value + (GAME.paused ? 0 : dt) * (1 + 2.2 * STORM.k)) % 4096;
    SAND.uSandW.value = 1 + 1.2 * STORM.k;
    // y el viento en las hojas y la hierba: el del tiempo que hace (en pausa, quietas)
    if (!GAME.paused) stepGust(Math.min(dt, 0.1), windFor(this.wx, this.skyAt, STORM.k));
    this.unStorm();
    this.stepPano();
    this.stepMapSky();
    this.stepScenery(dt, time);
    this.stepStorm(dt);
    // las luciérnagas: solo en partida y con el ajuste; doradas de día, verdes de noche
    const live = on('motes') && GAME.phase === 'playing' && !GAME.paused;
    this.motes.visible = on('motes') && GAME.phase === 'playing' && !MAPVIEW.on;
    if (!this.motes.visible) return;
    const U = (this.motes.material as ShaderMaterial).uniforms, real = settings.look === 'real';
    const night = real || this.world.getSystem(BarsSystem)?.nightForest ? 1 : this.lightNow.night;
    // el baile al compás: el ritmo puesto o el de la canción de Spotify que suena (se engancha poco a poco, sin saltos)
    if (live) MOTES.step(dt, moteBpm(bpmNow(), spotify().playing(), bpmSvc().songOn), performance.now() / 1000, BEAT.beat0);
    U.uTime.value = time;
    U.uFly.value = MOTES.fly;
    U.uBeat.value = MOTES.ph;
    U.uDance.value = MOTES.k;
    U.uSwing.value = MOTES.sw;
    (U.uHead.value as Vector3).copy(head.p);
    (U.uColor.value as Color).copy(this.day).lerp(this.night, night);
    U.uGain.value = real ? 1.1 : 1.5;
    // el momento especial (la fiebre, el relámpago, el turbo, la supervelocidad): entra y sale en medio segundo
    U.uHype.value += ((SPECIAL.on ? 1 : 0) - U.uHype.value) * Math.min(1, dt * 4);
    // el alto de la imagen de cada ojo (en las gafas) o de la ventana: para que midan lo mismo en todas partes
    const r = this.world.renderer, xs = r.xr.isPresenting ? r.xr.getSession() : null, L = xs?.renderState?.baseLayer as { framebufferHeight?: number } | undefined;
    U.uVH.value = L?.framebufferHeight ? L.framebufferHeight : innerHeight * r.getPixelRatio();
  }
}
