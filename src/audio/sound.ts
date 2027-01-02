/**
 * El sonido, con el de IWSDK de serie (AudioSource y su AudioSystem): cada sonido es un archivo (el tuyo de sounds/ o el
 * de serie, ver catalog.ts) que IWSDK carga, reparte en voces y coloca en 3D, con el oído en tu cabeza; al salir de la VR
 * lo pausa y, al volver, lo sigue. De RepArena (src/10_audio.js) se trae lo que IWSDK no tiene:
 *  - cada efecto con su volumen y su tono, con los nombres de RepArena (SND);
 *  - el volumen de los efectos y el del ambiente (mientras suena Spotify, solo la lluvia), y los sonidos que has apagado en la página;
 *  - el tono, un poco distinto cada vez, y varias versiones de lo que se repite mucho, por turnos, para que no suenen siempre
 *    iguales (los avisos y las notas, siempre a su tono: desafinados, sonaban mal);
 *  - la carga por adelantado de los sonidos de cada modo (warmList), para que el primero de cada uno no llegue tarde;
 *  - el compresor de la mezcla: así se oía todo en RepArena (lo flojo, algo más fuerte; lo fuerte, sin saturar);
 *  - el fondo de cada sitio (ambience.ts), que se funde con el del siguiente, con sus pájaros, gaviotas o búhos; y, en la fortaleza, golpes
 *    metálicos a lo lejos.
 * Apaños a IWSDK (MIGRACION.md › Fallos de IWSDK): su sonido suelto (AudioUtils.createOneShot) no se coloca en su sitio ni
 * se borra al acabar, así que cada sonido tiene unas pocas fuentes fijas que se colocan al tocarlas; AudioSource no cambia
 * el tono, así que se les pone a sus voces (AudioPool); y fuera de la VR no abre el sonido: se abre con el primer toque.
 */
import { AssetManager, AudioSource, AudioUtils, createSystem, DistanceModel, PlaybackMode, Vector3 } from '@iwsdk/core';
import type { Entity } from '@iwsdk/core';
import { GAME } from '../core/state.js';
import { num, settings } from '../core/values.js';
import { head } from '../input/hand-model.js';
import { AROUND, BEDS, bedMix, CALLS, callOf, levelGain } from './ambience.js';
import { HISS_PITCH, SOUNDS, VOICE, VOICE_PITCH, warmList } from './catalog.js';
import { asIs, loadPicks, onPick, resolve, soundOff } from './picks.js';
import type { SoundSpec } from './catalog.js';

// lo que se usa de las voces de IWSDK (Audio y PositionalAudio de three) y de su oído (AudioListener)
interface Pool {
  getAllInstances(): { playbackRate: number; setPlaybackRate(r: number): unknown }[];
}
interface Ear {
  type: string;
  context: AudioContext;
  getFilter(): AudioNode | null;
  setFilter(n: AudioNode): unknown;
}
interface Sources {
  /** Los archivos del sonido (sus versiones), por su nombre en el catálogo de recursos: los que has elegido (picks.ts). */
  ids: string[];
  /** «En tu cabeza», una fuente por versión; desde un sitio, unas pocas que se turnan (y con ellas, las versiones). */
  flat: Entity[];
  ring: Entity[];
  next: number;
  turn: number;
}

/** El estado del sonido (lo leen las pruebas: window.__rx.snapshot().sound). */
export const SOUND = {
  /** ¿Suena? Los navegadores no dejan sonar hasta el primer toque (o hasta entrar en la VR). */
  running: false,
  /** ¿Suena Spotify? Mientras, el ambiente se calla, menos la lluvia. */
  music: false,
  /** El último que se ha pedido y cuántas veces ha sonado cada uno. */
  last: '',
  played: {} as Record<string, number>,
  /** Los que se han pedido sin estar cargados todavía (llegan tarde): para las pruebas. */
  cold: [] as string[],
};

const RING = 4; // fuentes de cada sonido que suena desde un sitio (la quinta vez, la más vieja vuelve a empezar)
const FADE = 0.12; // s que tarda un bucle en entrar y en salir (cortado en seco, daba un chasquido)
const WARM_N = 3; // cuántos sonidos se cargan a la vez por adelantado
const WARM_EVERY = 20; // ms entre uno y otro (que no se note en la imagen)
const VOICES = 4; // voces que se solapan de cada sonido «en tu cabeza»
// los de Combate, preparados al arrancar (cargados y con sus voces): así el primero suena a tiempo y con su tono
const PRE_FLAT = ['clic', 'carga', 'carga-nivel', 'perfecta', 'a-medias', 'fallo', 'oleada', 'victoria', 'derrota', 'golpe-recibido'];
const PRE_POS = ['rayo', 'rayo-cargado', 'carga-nivel', 'impacto', 'compuerta', 'rugido-zombi-verde', 'rugido-zombi-gordo', 'aplastar', 'metal-lejano'];
let sys: SoundSystem | null = null;

export class SoundSystem extends createSystem({}, {}) {
  ctx: AudioContext | null = null;
  private src = new Map<string, Sources>();
  /** Los fondos (uno por sonido de `BEDS`): el volumen que llevan, si suenan y lo que hay que subirlos para que se oigan igual. */
  private readonly beds = BEDS.map((n) => ({ n: n as string, e: null as Entity | null, vol: 0, on: false, gain: 0 }));
  private readonly mix: number[] = [];
  private callT = 3;
  private clankT = 5 + Math.random() * 8;
  private at = new Vector3();
  // lo que falta por cargar del modo de ahora, y si ya se está cargando uno
  private warm: string[] = [];
  private warmFor = '';
  private warming = 0;
  // los tonos de lo que se ha pedido sin tener aún sus voces: se les pone en cuanto las tienen
  private late: { e: Entity; r: number }[] = [];
  // los bucles que suenan ahora: en pausa, callan
  private live = new Set<Entity>();
  private hushed = false;
  // los bucles que suenan un rato y se paran solos (burst)
  private bursts: { l: SoundLoop; t: number }[] = [];

  init(): void {
    sys = this;
    loadPicks(); // (los que has apagado o cambiado en la página)
    onPick((n) => this.repick(n));
    // el oído de IWSDK (en tu cabeza) y, entre él y los altavoces, el compresor de RepArena
    const ear = this.player.head.children.find((o) => o.type === 'AudioListener') as unknown as Ear | undefined;
    if (ear) {
      this.ctx = ear.context;
      if (!ear.getFilter()) ear.setFilter(compressor(ear.context));
    }
    // fuera de la VR, el sonido se abre con el primer toque o tecla (los navegadores no dejan sonar antes)
    for (const ev of ['pointerdown', 'keydown', 'touchend']) {
      window.addEventListener(ev, unlockAudio, { passive: true });
      this.cleanupFuncs.push(() => window.removeEventListener(ev, unlockAudio));
    }
    for (const n of PRE_FLAT) this.flats(n);
    for (const n of PRE_POS) this.ring(n);
  }

  private slot(n: string): Sources {
    let s = this.src.get(n);
    if (!s) this.src.set(n, (s = { ids: resolve(n).files.map((f) => f.id), flat: [], ring: [], next: 0, turn: Math.floor(Math.random() * 4) }));
    return s;
  }

  /** Has elegido otro archivo para n en la página: lo preparado con el de antes se suelta y se vuelve a preparar cuando haga falta. */
  private repick(n: string): void {
    const s = this.src.get(n);
    this.src.delete(n);
    for (const b of this.beds) if (b.n === n) Object.assign(b, { e: null, vol: 0, on: false, gain: 0 });
    for (const k of Object.keys(this.callGain)) delete this.callGain[k];
    const free = this.loops.get(n) ?? [];
    this.loops.delete(n);
    this.late = this.late.filter((q) => !s?.flat.includes(q.e) && !s?.ring.includes(q.e) && !free.includes(q.e));
    for (const e of [...(s?.flat ?? []), ...(s?.ring ?? []), ...free]) e.destroy(); // (sin nada en la escena que soltar)
    this.warmFor = ''; // (y el nuevo se carga por adelantado, como los demás)
  }

  private source(e: Entity, n: string, spec: SoundSpec, positional: boolean, k = 0): Entity {
    const one = positional || !!spec.loop;
    e.addComponent(AudioSource, {
      src: this.slot(n).ids[k],
      volume: 0,
      loop: !!spec.loop,
      positional,
      refDistance: spec.ref,
      rolloffFactor: spec.roll,
      maxDistance: 90,
      distanceModel: DistanceModel.Inverse,
      playbackMode: one ? PlaybackMode.Restart : PlaybackMode.Overlap,
      maxInstances: one ? 1 : VOICES,
    });
    return e;
  }

  // los que suenan «en tu cabeza»: una fuente por versión, con varias voces que se solapan
  private flats(n: string): Sources {
    const s = this.slot(n);
    while (s.flat.length < s.ids.length) s.flat.push(this.source(this.world.createEntity(), n, SOUNDS[n], false, s.flat.length));
    return s;
  }
  private flat(n: string): Entity {
    return this.flats(n).flat[0];
  }

  // los que suenan desde un sitio: unas pocas fuentes que se colocan al tocarlas, por turnos (con tres versiones, seis: dos de cada una)
  private ring(n: string): Sources {
    const s = this.slot(n), want = s.ids.length === 3 ? 6 : Math.max(RING, s.ids.length);
    while (s.ring.length < want) s.ring.push(this.source(this.world.createTransformEntity(undefined, { persistent: true }), n, SOUNDS[n], true, s.ring.length % s.ids.length));
    return s;
  }

  sound(n: string, at: Vector3 | null, gain: number, rate: number): void {
    const spec = SOUNDS[n];
    if (!spec || soundOff(n) || !this.ctx || this.ctx.state === 'closed') return;
    const vol = num(spec.amb ? 'ambient' : 'volume') / 100;
    if (vol <= 0) return;
    let e: Entity;
    if (at) {
      const s = this.ring(n);
      e = s.ring[s.next];
      s.next = (s.next + 1) % s.ring.length;
      e.object3D?.position.copy(at);
    } else {
      const s = this.flats(n);
      e = s.flat[s.turn++ % s.ids.length];
    }
    if (!AssetManager.getAudio(e.getValue(AudioSource, 'src') as string) && SOUND.cold.length < 60) SOUND.cold.push(n);
    e.setValue(AudioSource, 'volume', gain * vol);
    this.tune(e, spec.cue ? rate : rate * (0.95 + Math.random() * 0.1));
    AudioUtils.play(e);
    SOUND.played[n] = (SOUND.played[n] ?? 0) + 1;
    if (import.meta.env.DEV) console.info(`rxdbg sonido ${n}${at ? ' desde ' + at.toArray().map((v) => v.toFixed(1)).join(',') : ''} (${this.ctx.state})`); // (para probar en el emulador)
  }

  // los bucles libres de cada sonido (al acabar uno, su fuente se guarda para el siguiente: sin crear ni borrar entidades)
  private loops = new Map<string, Entity[]>();

  /** Un sonido en bucle que sigue a algo que se mueve (el zumbido de un volador…): null si no suena. */
  loop(n: string, gain: number, rate: number): SoundLoop | null {
    const spec = SOUNDS[n];
    if (!spec || soundOff(n) || !this.ctx || this.ctx.state === 'closed') return null;
    const free = this.loops.get(n) ?? [];
    this.loops.set(n, free);
    const e = free.pop() ?? this.source(this.world.createTransformEntity(undefined, { persistent: true }), n, { ...spec, loop: true }, true);
    e.setValue(AudioSource, 'volume', gain * (num('volume') / 100));
    this.tune(e, rate);
    AudioUtils.play(e, FADE);
    this.live.add(e);
    SOUND.played[n] = (SOUND.played[n] ?? 0) + 1;
    if (import.meta.env.DEV) console.info(`rxdbg bucle ${n}`); // (para probar en el emulador)
    return new SoundLoop(e, () => {
      AudioUtils.pause(e, FADE); // (se apaga y, al acabar, suelta su voz)
      this.live.delete(e);
      free.push(e);
    });
  }

  /** Un bucle que suena un rato (un enjambre que cruza) y se apaga solo. */
  burst(n: string, at: Vector3, secs: number, gain: number, rate: number): void {
    const l = this.loop(n, gain, rate);
    if (!l) return;
    l.set(at);
    this.bursts.push({ l, t: secs });
  }

  // el tono de la próxima vez (AudioSource no lo tiene: se pone a sus voces de three). Un sonido recién preparado aún no las
  // tiene: se le pone en cuanto IWSDK se las da (en este mismo fotograma o el siguiente)
  private tune(e: Entity, r: number): void {
    if (!tuned(e, r) && Math.abs(r - 1) > 0.002) this.late.push({ e, r });
  }

  /** Va cargando, unos pocos a la vez, los sonidos del modo que está puesto: que ninguno llegue tarde la primera vez. */
  private stepWarm(): void {
    if (this.warmFor !== settings.mode) {
      this.warmFor = String(settings.mode);
      this.warm = warmList(this.warmFor).flatMap((n) => (soundOff(n) ? [] : resolve(n).files.map((f) => f.id))).reverse();
    }
    while (this.warming < WARM_N && this.warm.length) {
      const id = this.warm.pop()!;
      if (AssetManager.getAudio(id)) continue;
      this.warming++;
      // (el siguiente no espera al fotograma: con la imagen lenta, tardaban en llegar)
      const done = (): void => void setTimeout(() => {
        this.warming--;
        this.stepWarm();
      }, WARM_EVERY);
      AssetManager.loadAudio(id).then(done, done);
    }
  }
  /** Los que faltan por cargar del modo de ahora (para las pruebas). */
  warmLeft(): number {
    return this.warm.length + this.warming;
  }

  /** Cuántas fuentes tienen ya su archivo cargado, de cuántas (para las pruebas). */
  loaded(): [number, number] {
    let n = 0, all = 0;
    for (const s of this.src.values()) {
      for (const e of [...s.flat, ...s.ring]) {
        all++;
        if (e.getValue(AudioSource, '_loaded')) n++;
      }
    }
    return [n, all];
  }

  update(delta: number): void {
    const dt = Math.min(delta, 0.1);
    SOUND.running = this.ctx?.state === 'running';
    if (!SOUND.running) return;
    if (this.late.length) this.late = this.late.filter((q) => !tuned(q.e, q.r));
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      if ((b.t -= dt) > 0) continue;
      b.l.stop();
      this.bursts.splice(i, 1);
    }
    const mute = GAME.paused;
    if (mute !== this.hushed) {
      this.hushed = mute;
      for (const e of this.live) mute ? AudioUtils.pause(e, FADE) : AudioUtils.play(e, FADE);
    }
    this.stepWarm();
    this.stepBeds(dt);
    this.stepCalls(dt);
    // golpes metálicos lejanos, solo en la fortaleza: cada 5 a 13 s, desde un sitio al azar a 25 m
    if (AROUND.at === 'arena' && (this.clankT -= dt) <= 0) {
      this.clankT = 5 + Math.random() * 8;
      const a = Math.random() * Math.PI * 2;
      if (!SOUND.music) this.sound('metal-lejano', this.at.set(Math.cos(a) * 25, 2 + Math.random() * 6, Math.sin(a) * 25), 1, 1);
    }
  }

  /** El fondo de donde estás (`AROUND`): cada uno va a su volumen poco a poco, así que uno se funde con otro; los que callan, parados.
   * Con Spotify, solo la lluvia. */
  private stepBeds(dt: number): void {
    bedMix(AROUND, this.mix, SOUND.music);
    const vol = num('ambient') / 100;
    for (let i = 0; i < this.beds.length; i++) {
      const b = this.beds[i];
      let want = soundOff(b.n) ? 0 : this.mix[i] * vol;
      if (want > 0 && !b.e) b.e = this.flat(b.n); // (se carga la primera vez que hace falta)
      if (!b.e) continue;
      // (el de la fortaleza, tal cual; los demás, igualados en cuanto están cargados)
      if (!b.gain) b.gain = b.n === 'ambiente-arena' ? 1 : level(b.e, 0);
      if (!b.gain) want = 0;
      if (want > 0 && !b.on) {
        b.on = true;
        AudioUtils.play(b.e);
      }
      // (callarse por Spotify, enseguida; de un sitio a otro, en un par de segundos)
      const to = want * b.gain, d = to - b.vol;
      if (d === 0) continue;
      b.vol = Math.abs(d) < 1e-3 ? to : b.vol + d * Math.min(1, dt / (!vol || (SOUND.music && !want) ? 0.4 : 0.9));
      b.e.setValue(AudioSource, 'volume', b.vol);
      if (b.vol === 0 && b.on) {
        b.on = false;
        AudioUtils.stop(b.e);
      }
    }
  }

  /** Los pájaros, las gaviotas o los búhos de donde estás: de uno en uno, cada vez desde un sitio distinto alrededor de ti. */
  private stepCalls(dt: number): void {
    const who = callOf(AROUND);
    if (!who || (this.callT -= dt) > 0) return;
    const C = CALLS[who], a = Math.random() * Math.PI * 2, r = C.far[0] + Math.random() * (C.far[1] - C.far[0]);
    // (su archivo, igualado: la primera vez, cargarlo y esperar a que esté)
    if (!this.callGain[who]) this.callGain[who] = level(this.ring(C.file).ring[0], C.peak);
    if (!this.callGain[who]) {
      this.callT = 0.5;
      return;
    }
    this.callT = C.every[0] + Math.random() * (C.every[1] - C.every[0]);
    this.at.set(head.p.x + Math.sin(a) * r, C.up[0] + Math.random() * (C.up[1] - C.up[0]), head.p.z + Math.cos(a) * r);
    SND[who](this.at, this.callGain[who]);
  }
  private readonly callGain: Record<string, number> = {};

  /** Lo que suena ahora de fondo, con su volumen (para las pruebas). */
  bedsNow(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const b of this.beds) if (b.on) out[b.n] = Math.round(b.vol * 1000) / 1000;
    return out;
  }
}

// lo que hay que subirle a un archivo (levelGain): 0 mientras no está cargado
function level(e: Entity, peak: number): number {
  const buf = e.getValue(AudioSource, '_buffer') as AudioBuffer | undefined;
  return buf ? levelGain(Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c)), peak) : 0;
}

// el compresor de la mezcla de RepArena (audioInit)
function compressor(C: AudioContext): DynamicsCompressorNode {
  const c = C.createDynamicsCompressor();
  c.threshold.value = -14;
  c.knee.value = 10;
  c.ratio.value = 6;
  c.attack.value = 0.002;
  c.release.value = 0.25;
  return c;
}

// el tono de las voces de una fuente, también de las que ya suenan; false si aún no las tiene
function tuned(e: Entity, r: number): boolean {
  const pool = e.getValue(AudioSource, '_pool') as Pool | undefined;
  if (!pool) return false;
  for (const v of pool.getAllInstances()) v.setPlaybackRate(r);
  return true;
}

/** Abre el sonido (desde un toque o una tecla: los navegadores no dejan sonar antes; al entrar en la VR, lo abre IWSDK). */
export function unlockAudio(): void {
  const c = sys?.ctx;
  if (c && c.state === 'suspended' && !SLEEP.on) void c.resume();
}

/** Con la página a la vista (fuera de las gafas y sin «Probar en el ordenador»), el juego no suena (RepArena: ambientStop al
 * salir de la VR): ni el ambiente de la arena ni lo que quedara sonando. Tocar la página no lo despierta. */
const SLEEP = { on: false };
export function soundSleep(on: boolean): void {
  if (SLEEP.on === on) return;
  SLEEP.on = on;
  const c = sys?.ctx;
  if (!c || c.state === 'closed') return;
  if (on && c.state === 'running') void c.suspend();
  else if (!on && c.state === 'suspended') void c.resume();
}

/** Un sonido en bucle: se coloca donde está lo que suena (set) y se para al acabar (stop). */
export class SoundLoop {
  private done = false;
  constructor(
    private e: Entity,
    private end: () => void,
  ) {}
  set(p: Vector3): void {
    this.e.object3D?.position.copy(p);
  }
  /** Su volumen y su tono, mientras suena (la espada que se mueve, el remolino que se abre). */
  mix(gain: number, rate = 1): void {
    if (this.done) return;
    this.e.setValue(AudioSource, 'volume', gain * (num('volume') / 100));
    tuned(this.e, rate);
  }
  stop(): void {
    if (this.done) return;
    this.done = true;
    this.end();
  }
}

/** Empieza un sonido en bucle (n) con su volumen y su tono; null si no suena (apagado, o sin sonido aún). */
export function loopSound(n: string, gain = 1, rate = 1): SoundLoop | null {
  return sys?.loop(n, gain, rate) ?? null;
}

/** Un bucle que suena desde at unos segundos y se apaga solo. */
export function soundBurst(n: string, at: Vector3, secs: number, gain = 1, rate = 1): void {
  SOUND.last = n;
  sys?.burst(n, at, secs, gain, rate);
}

/** Suena n desde at (en 3D) o, sin sitio, «en tu cabeza»; gain y rate: el volumen y el tono de ese efecto. */
export function playSound(n: string, at: Vector3 | null = null, gain = 1, rate = 1): void {
  SOUND.last = n;
  sys?.sound(n, at, gain, rate);
}

/** Para las pruebas: si suena, cuántas veces ha sonado cada uno y cuántas fuentes tienen ya su archivo cargado. */
export function soundState(): { running: boolean; played: Record<string, number>; loaded: [number, number]; beds: Record<string, number>; cold: string[]; warm: number } {
  return { running: SOUND.running, played: SOUND.played, cold: SOUND.cold, warm: sys ? sys.warmLeft() : 0, loaded: sys ? sys.loaded() : [0, 0], beds: sys ? sys.bedsNow() : {} };
}

/** Spotify suena o se para (PR 22): mientras suena, el ambiente se calla; solo queda la lluvia, bajita (`bedMix`). */
export function setMusicPlaying(on: boolean): void {
  SOUND.music = on;
}
export const musicOn = (): boolean => SOUND.music;

// los tonos y volúmenes que cambian según el momento (cada nivel, cada monstruo, lo deprisa que va la hoja) valen para los de
// serie; tu archivo suena tal cual
const syn = (n: string, k: number): number => (asIs(n) ? 1 : k);
// los avisos que suben, por las notas de una escala (los demás avisos están en la misma: Re mayor): a cualquier tono, desafinaban
const SCALE = [0, 2, 4, 7, 9, 12];
const note = (p: number): number => {
  const st = 12 * Math.log2(p > 0 ? p : 1);
  return Math.pow(2, SCALE.reduce((a, b) => (Math.abs(b - st) < Math.abs(a - st) ? b : a)) / 12);
};
const CHORD = [1, 1, 1, 1.2599, 1.4983]; // (la carga ×2, ×3 y ×4: las tres notas del acorde)
/** El volumen de un trueno: el de lejos y el de encima (pedido del usuario: que se oigan, «pero algo leve»). */
const THUNDER = [0.28, 0.55] as const;
type At = Vector3 | null;
const ambMute = (): boolean => SOUND.music || num('ambient') <= 0;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
// con la espada láser, su versión -laser (si solo has puesto la normal, suena con las dos: lo mira picks.ts, como en RepArena)
const blade = (n: string, laser: boolean): string => (laser ? n + '-laser' : n);

/** Los efectos, cada uno con su volumen y su tono (los de RepArena, con sus nombres: src/10_audio.js, SND). */
export const SND = {
  click: (): void => playSound('clic'),
  tick: (): void => playSound('tic'),
  /** Un menú que sale o que se recoge. */
  menuOpen: (): void => playSound('menu-abre'),
  menuClose: (): void => playSound('menu-cierra'),
  /** La bajada ya cuenta: el disparo queda cargado. */
  charge: (): void => playSound('carga'),
  perfect: (): void => playSound('perfecta'),
  /** Cada nivel de la carga (2, 3, 4): el de serie, más agudo en cada uno. */
  power: (pow: number, at: Vector3 | null = null): void => playSound('carga-nivel', at, 1, syn('carga-nivel', CHORD[pow] ?? 1)),
  partial: (): void => playSound('a-medias'),
  miss: (): void => playSound('fallo'),
  combo: (): void => playSound('combo'),
  /** La cuenta atrás: el de serie, una nota más aguda cuanto más p. */
  beep: (p = 1): void => playSound('pitido', null, 1, syn('pitido', note(p))),
  horn: (): void => playSound('oleada'),
  victory: (): void => playSound('victoria'),
  defeat: (): void => playSound('derrota'),
  hurt: (): void => playSound('golpe-recibido'),
  /** Un logro: el trofeo, un récord, un mundo nuevo. */
  trophy: (): void => playSound('logro'),
  /** Tu marca: te pones por delante de tu mejor ronda, y ya la tienes a tiro. */
  lead: (): void => playSound('marca-delante'),
  nearMark: (): void => playSound('marca-cerca'),
  /** Listo: calibrado, colocado, un paso del asistente. */
  ready: (): void => playSound('listo'),
  /** ¡Cambia de brazo! */
  swap: (): void => playSound('cambio'),
  /** Arriba del todo (el tope del recorrido en el curl y la elevación): seco y corto. */
  top: (): void => playSound('tope'),
  /** Llega algo a lo que hay que atender ya (la plancha, el semipuente, la ráfaga de vallas). */
  warn: (): void => playSound('aviso'),
  /** Sale el jefe. */
  boss: (): void => playSound('jefe'),
  /** Vas más deprisa: el turbo, la supervelocidad, el ritmo que sube, el relámpago. */
  turbo: (): void => playSound('turbo'),
  /** Una mejora elegida. */
  perk: (): void => playSound('mejora'),
  /** Una vida más. */
  life: (at: At = null): void => playSound('vida', at),
  /** Lo que coges: una moneda (o perla), un puñado, una gema, un cofre que se abre, una fruta, un aro que cruzas. */
  coin: (at: At = null): void => playSound('moneda', at),
  coins: (at: At = null): void => playSound('monedas', at),
  gem: (at: At = null): void => playSound('gema', at),
  chest: (at: At = null): void => playSound('cofre', at),
  fruit: (at: At = null, big = false): void => playSound('fruta', at, big ? 1.25 : 1),
  /** La campana del muelle (Arcos): con más carga, más aguda y más fuerte. */
  bell: (at: Vector3, lv = 1): void => playSound('campana', at, 0.85 + 0.12 * lv, syn('campana', CHORD[lv] ?? 1)),
  /** La percusión del Flow sin música: bombo en el primero y el tercero (más fuerte el primero), caja en los otros. */
  drum: (q: number): void => (q % 2 ? playSound('percu-caja', null, 0.8) : playSound('percu-bombo', null, q ? 0.75 : 1)),
  hoop: (at: At = null): void => playSound('aro', at),
  /** Un portal que se abre, o que cruzas. */
  portal: (at: Vector3): void => playSound('portal', at),
  explosion: (at: Vector3, big = false): void => playSound('explosion', at, big ? syn('explosion', 1.3) : 1),
  metalHit: (at: Vector3, heavy = false): void => playSound('impacto-metal', at, heavy ? syn('impacto-metal', 1.25) : 1, heavy ? syn('impacto-metal', 0.86) : 1),
  /** Un arma de hierro que da contra el suelo (k: lo fuerte que suena). */
  clank: (at: Vector3, k = 1): void => playSound('impacto-metal', at, k, syn('impacto-metal', 1.12)),
  /** Un robot de Arcos saca su arma de la espalda (`heavy`: el ancla, más grave). */
  unsheathe: (at: Vector3, heavy = false): void => playSound('desenvainar', at, heavy ? 1.1 : 1, heavy ? 0.7 : 1),
  /** La compuerta que se abre: de acero (la fortaleza), de madera o de hierro sobre piedra, como la de cada sitio. */
  door: (at: Vector3, of: 'acero' | 'madera' | 'hierro' = 'acero'): void => playSound(of === 'acero' ? 'compuerta' : `compuerta-${of}`, at),
  /** La reja de una trampilla, que el bicho abre de un golpe. */
  grate: (at: Vector3, k = 1): void => playSound('reja', at, k, k < 1 ? syn('reja', 0.84) : 1),
  /** Un puñetazo que da, y el aire que mueve el golpe de un enemigo. */
  punch: (at: Vector3, k = 1): void => playSound('punetazo', at, k),
  swing: (at: Vector3, k = 1): void => playSound('golpe-aire', at, k),
  /** Algo que pasa muy cerca de ti sin darte (una piedra, una cuchilla, la maza, lo que esquivas). */
  pass: (at: Vector3, k = 1): void => playSound('zumba', at, k),
  /** Has pasado bien un obstáculo de Arcos: el toque de una copa, breve y flojo. */
  cleared: (at: Vector3): void => playSound('arco-pasa', at),
  /** Piedra que da o se rompe (`k`, lo grande que es). */
  stone: (at: Vector3, k = 1): void => playSound('golpe-piedra', at, Math.min(1.3, 0.7 + 0.3 * k), syn('golpe-piedra', 1.12 / Math.pow(Math.max(0.3, k), 0.25))),
  barrel: (at: Vector3): void => playSound('barril', at),
  /** Tierra que se levanta: alguien que sale de ella. */
  dirt: (at: Vector3): void => playSound('tierra', at),
  /** Las chapas de un robot que caen al suelo. */
  scrap: (at: Vector3): void => playSound('chatarra', at),
  /** Una llamarada. */
  fire: (at: Vector3): void => playSound('fuego', at),
  /** El cristal: el que rompes (`power`, el grande) y el que aguanta el golpe. */
  glass: (at: Vector3, power = false): void => playSound('cristal-roto', at, power ? 1.35 : 1, power ? syn('cristal-roto', 0.84) : 1),
  glassHit: (at: Vector3): void => playSound('cristal-golpe', at),
  /** Un escudo de energía: para un golpe, o se rompe. */
  shield: (at: Vector3, broken = false): void => playSound(broken ? 'escudo-roto' : 'escudo', at),
  /** Chocas o tropiezas con algo del camino. */
  trip: (at: Vector3): void => playSound('tropiezo', at),
  // moverte
  boost: (at: Vector3, k = 1): void => playSound('impulso', at, k),
  gust: (at: Vector3, k = 1): void => playSound('rafaga', at, k),
  flap: (at: Vector3): void => playSound('aleteo', at),
  takeoff: (at: Vector3): void => playSound('despega', at),
  jump: (at: Vector3): void => playSound('salto', at),
  superJump: (at: Vector3): void => playSound('supersalto', at),
  spring: (at: Vector3): void => playSound('trampolin', at),
  land: (at: Vector3): void => playSound('aterriza', at),
  /** Un enjambre que cruza a tu lado. */
  swarm: (at: Vector3): void => soundBurst('zumbido-avispa', at, 2.4, 1, 1.12),
  /** La pisada de una mole (los monstruos grandes; los robots, `step`). */
  heavyStep: (at: Vector3, k = 1): void => playSound('paso-pesado', at, k),
  step: (at: Vector3, heavy = false): void => playSound('paso-robot', at, heavy ? syn('paso-robot', 1.4) : 1, heavy ? syn('paso-robot', 0.8) : 1),
  /** Una mole que cae del cielo y se clava en el suelo: el golpe grave de la onda y, encima, el del metal (`metal`: un robot) o el del suelo. */
  stomp: (at: Vector3, metal = false): void => {
    playSound('onda-expansiva', at, 0.55, syn('onda-expansiva', 0.9));
    if (metal) playSound('impacto-metal', at, 0.9, syn('impacto-metal', 0.72));
    else playSound('paso-pesado', at, 1.4, syn('paso-pesado', 0.8));
  },
  /** El golpe de cada flexión en el suelo de los bichos: sordo y hondo, con la tierra que salta (k: lo fuerte que ha sido). */
  tremor: (at: Vector3, k = 1): void => {
    playSound('paso-pesado', at, 0.95 * k, syn('paso-pesado', 0.82));
    playSound('tierra', at, 0.5 * k, syn('tierra', 0.9));
  },
  /** Un cuerpo que se estampa contra el suelo: sordo y pesado (k: lo grande que es; 1, una persona). */
  thud: (at: Vector3, k = 1): void => playSound('cuerpo-cae', at, clamp(0.55 + 0.45 * k, 0.6, 1.4), syn('cuerpo-cae', clamp(1.1 / Math.sqrt(Math.max(0.2, k)), 0.7, 1.4))),
  servo: (at: Vector3): void => playSound('servo', at),
  /** La voz de cada uno (who) con su tono (s: el de serie, más agudo cuanto más). */
  roar: (at: Vector3, s = 1, who = 'robot'): void => {
    const n = VOICE.roar[who];
    if (n) playSound(n, at, 1, syn(n, s / (VOICE_PITCH[who] ?? 1.4)));
  },
  /** Coger un orbe (`big`: el de Arcos, más fuerte y algo más agudo: pedido del usuario). */
  orb: (at: Vector3, big = false): void => playSound('orbe', at, big ? syn('orbe', 1.5) : 1, big ? syn('orbe', 1.1225) : 1),
  /** El siseo de cada uno (who); el de serie, más grave cuanto más s. */
  hiss: (at: Vector3, s = 1, who = 'spider'): void => {
    const n = VOICE.hiss[who];
    if (n) playSound(n, at, 1, syn(n, (HISS_PITCH[who] ?? 1) / s));
  },
  /** La voz de cualquiera del catálogo, rugido o siseo, a su tono (k: por debajo de 1, más grave y más grande; por encima, un quejido). */
  cry: (at: Vector3, who: string, k = 1): void => {
    if (VOICE.roar[who]) SND.roar(at, (VOICE_PITCH[who] ?? 1.4) * k, who);
    else SND.hiss(at, 1 / k, who);
  },
  skitter: (at: Vector3, s = 1): void => playSound('patas-arana', at, 1, syn('patas-arana', 1 / Math.sqrt(s))),
  squish: (at: Vector3): void => playSound('aplastar', at),
  zap: (at: Vector3): void => playSound('chispazo', at),
  waterPop: (at: Vector3, big = false): void => playSound('ameba', at, big ? syn('ameba', 1 / 0.85) : 1),
  splash: (at: Vector3): void => playSound('chapoteo', at),
  /** El ataque al lanzarse (who: flyer, spider, throw). */
  whoosh: (at: Vector3, who = 'flyer'): void => {
    const n = VOICE.whoosh[who];
    if (n) playSound(n, at);
  },
  /** El trueno de un rayo que se ve caer (`near`, de 0, a lo lejos, a 1, encima): leve, y también con Spotify (es un efecto, no el fondo). El que abre
   * la fiebre (`big`), a toda fuerza. */
  thunder: (near = 0.5, big = false): void => playSound('trueno', null, big ? 1 : THUNDER[0] + (THUNDER[1] - THUNDER[0]) * clamp(near, 0, 1)),
  /** Las espadas (laser: la láser; v: lo deprisa que va la hoja, en m/s). */
  swordSwish: (at: Vector3, laser: boolean, v: number): void => {
    const n = blade('espada-aire', laser);
    playSound(n, at, syn(n, clamp(0.35 + v * 0.12, 0.35, 1) / 0.71));
  },
  swordClang: (at: Vector3, laser: boolean, v = 1): void => {
    const n = blade('espada-choque', laser);
    playSound(n, at, syn(n, clamp(0.3 + v * 0.15, 0.3, 1) / 0.45));
  },
  swordHit: (at: Vector3, laser: boolean): void => playSound(blade('espada-golpe', laser), at),
  swordBlock: (at: Vector3, laser: boolean): void => playSound(blade('espada-bloqueo', laser), at),
  swordSlice: (at: Vector3, laser: boolean): void => playSound(blade('espada-corte', laser), at),
  engulf: (at: Vector3): void => playSound('remolino-engulle', at),
  vortexClose: (at: Vector3): void => playSound('remolino-cierra', at),
  // lo que canta en cada sitio (con Spotify, o sin ambiente, se callan; `gain`, lo que se sube su archivo)
  owl: (at: Vector3, gain = 1): void => {
    if (!ambMute()) playSound('buho', at, gain);
  },
  bird: (at: Vector3, gain = 1): void => {
    if (!ambMute()) playSound('pajaro', at, gain);
  },
  gull: (at: Vector3, gain = 1): void => {
    if (!ambMute()) playSound('gaviota', at, gain);
  },
  creak: (at: Vector3): void => playSound('crujido', at),
  /** Las tablas del camino al levantarse de ellas un arco (flojo: suena a cada uno). */
  boards: (at: Vector3): void => playSound('tablas', at),
  clankFar: (at: Vector3): void => playSound('metal-lejano', at),
  wolfHowl: (at: Vector3): void => playSound('lobo-aullido', at),
  /** El gruñido del lobo, más fuerte cuanto más cerca (k: de 0, lejos, a 1, encima). */
  wolfGrowl: (at: Vector3, k = 0.5): void => playSound('lobo-grunido', at, syn('lobo-grunido', (0.5 + 0.7 * k) / 0.85)),
  wolfBite: (at: Vector3): void => playSound('lobo-ataque', at),
  banditThrow: (at: Vector3): void => playSound('bandido-lanza', at),
  banditHurt: (at: Vector3): void => playSound('bandido-dolor', at),
  banditDeath: (at: Vector3): void => playSound('bandido-muere', at),
  /** El rayo (L: su nivel, de 0 a 4): desde el 2, el cargado; más fuerte y más grave cuanto más carga. */
  bolt: (at: Vector3, L = 0): void => playSound(L >= 2 ? 'rayo-cargado' : 'rayo', at, 0.8 + L * 0.12, 1.08 - L * 0.06),
  /** Al llegar al blanco. */
  boltHit: (at: Vector3, L = 0): void => playSound('impacto', at, 0.7 + L * 0.1),
  tentacle: (at: Vector3): void => playSound('tentaculos', at, 1, 0.85 + Math.random() * 0.25),
  /** Caer al foso: la zambullida y, encima, los tentáculos que se excitan. */
  horror: (at: Vector3): void => {
    SND.splash(at);
    playSound('caida-foso', at, 1.1);
  },
  /** Una diana de Flow que se escapa: pasa silbando a tu lado y se apaga (suave: no es un golpe). */
  lost: (at: Vector3): void => {
    playSound('zumba', at, 0.8);
    playSound('fallo', at, 0.7);
  },
  pop: (at: Vector3, big = false): void => playSound('pompa', at, big ? 1 : 0.8, big ? 0.8 : 1),
  /** La onda expansiva del inchworm (su golpe grave). */
  shock: (at: Vector3): void => playSound('onda-expansiva', at),
};
