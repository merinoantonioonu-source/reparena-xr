/**
 * Tu progreso, para que apetezca volver (pedido del usuario: «que se simplifique el sistema de premios»): una meta, un cofre y
 * una racha.
 *  · la meta: los minutos que quieres entrenar al día (ajuste `goalMin`), en lo que te apetezca
 *  · el cofre: al llegar a la meta espera en el menú, y lo abres tú, tocándolo. Dentro, un color nuevo para las manos o el rayo (hay
 *    ocho; después, experiencia). Si no lo abres, no se pierde: sigue ahí al día siguiente
 *  · la racha: los días que llevas, con dos descansos por semana (src/core/days.ts)
 *  · el nivel: cada repetición da experiencia (las perfectas, el doble; ganar la ronda, 20 más) y cambia tu título. Nada que gestionar
 * Los colores solo se ven: nunca dan más cargas ni más daño. Lo que había antes: las misiones del día y los escudos de racha se
 * quitaron; la campaña (35 niveles por modo y ejercicio, con sus estrellas) está escondida (`CAMPAIGN`), con lo guardado intacto.
 * Se guarda en la misma clave que RepArena. Lo de fuera (la hora, el guardado, los avisos) se recibe en CareerEnv, para probarlo.
 * Sin IWSDK.
 */
import { RANKS } from './catalog.js';
import { dayKey, mmss, progress, type HistRow, type Progress } from './days.js';
import { thou } from './marks.js';
import { HIST_KEY } from './run.js';

export const CAREER_KEY = 'reparena3-career', PROG_COL = '#c8f560';
/** La campaña, escondida (el usuario quiso una sola meta): con `true` vuelve su pestaña en Progreso, con lo que tuvieras. */
export const CAMPAIGN: boolean = false;
/** Lo que da el cofre cuando ya tienes todos los colores, una estrella de la campaña y ganar la ronda. */
export const CHEST_XP = 100, STAR_XP = 15, WIN_XP = 20;

/** Lo que la carrera necesita de fuera (en RepArena, globales). */
export interface CareerEnv {
  store<T = unknown>(k: string, v?: T): T | null;
  now(): number;
  /** La meta del día, en minutos (ajuste goalMin). */
  goalMin(): number;
  /** Tu peso (ajuste weight), para las calorías. */
  kg(): number;
  trophy(title: string, sub?: string, color?: string): void;
  cheer(text: string, color: string, secs: number): void;
}

export interface CampEntry { at: number; stars: Record<string, number> }
export interface CampRun { id: string; lv: number }
export interface CampResult { lv: number; stars: number; prev: number; newStars: number; next: number | null }
export interface Gain { xp0: number; xp: number; notes: [string, string][]; camp?: CampResult }
export interface CareerState {
  xp: number;
  seeded: boolean;
  /** Los colores que tienes («hands:pink»), además de los de serie. */
  own: string[];
  equip: Record<string, string>;
  /** Los colores ya no dependen del nivel: los que tenías por él se apuntaron en `own` (una vez). */
  cols: boolean;
  /** Los cofres: cuántos esperan a que los abras y el día del último ganado (uno al día). */
  box: { n: number; day: string };
  camp: Record<string, CampEntry>;
  /** Lo de antes (los escudos que tenías y los días que salvaron: siguen sin cortar la racha). */
  shield: number;
  frozen: string[];
  /** Lo ganado hasta que lo enseña el resumen (no se guarda). */
  gain: Gain | null;
}
/** El cofre: espera a que lo abras; ya abierto hoy; o lo que falta para ganarlo (min). `mins`, lo entrenado hoy (enteros). */
export interface ChestState { state: 'ready' | 'open' | 'wait'; left: number; mins: number; goal: number; k: number }
/** Lo que salió del cofre: un color (ya puesto) o experiencia. */
export interface ChestPrize { look: LookKey | null; label: string; hex: number; xp: number }
/** Lo de la ronda al acabar (RepArena: lo que saveRun pasa a careerRun). */
export interface RunInfo { reps: number; perfect: number; win: boolean; taken: number; falls: number; hang: boolean }
/** La ronda en marcha (en RepArena, stats, score, settings, state, SES y las distancias). run cambia en cada ronda; mark, tu marca en
 * esta misma ronda, si se enseña su carrera (0: no): superarla ya se celebra allí (src/combat/race-hud.ts). */
export interface LiveStats { run: number; playing: boolean; session: boolean; exercise: string; mode: string; toFail: boolean; reps: number; hold: number; time: number; perfect: number; bestCombo: number; score: number; dist: number; mark?: number }

/* ---------- Nivel y título ---------- */
/** De un nivel al siguiente: cada vez un poco más. */
export const lvlNeed = (n: number): number => 100 + 20 * (n - 1);
export const TITLES: [number, string][] = [[1, 'Novato'], [3, 'Aprendiz'], [6, 'Luchador'], [10, 'Guerrero'], [15, 'Gladiador'], [20, 'Campeón'], [30, 'Héroe'], [40, 'Titán'], [50, 'Leyenda']];
export const titleOf = (n: number): string => (TITLES.filter((t) => n >= t[0]).pop() as [number, string])[1];

// Los colores: [clave, nombre, orden en que salen del cofre (1: de serie), color]. El rayo normal (el perfecto y los cargados no cambian: su
// color dice lo que valen)
export type LookKey = 'hands' | 'bolt';
export type LookOpt = [string, string, number, number];
export const LOOKS: Record<LookKey, { name: string; opts: LookOpt[] }> = {
  hands: { name: 'Manos', opts: [['teal', 'Turquesa', 1, 0x3cf0c6], ['pink', 'Rosa', 4, 0xff4fa3], ['gold', 'Oro', 8, 0xffd166], ['lime', 'Ácido', 12, 0x9dff3c], ['violet', 'Violeta', 16, 0xa68bff], ['white', 'Blanco', 22, 0xffffff]] },
  bolt: { name: 'Rayo', opts: [['blue', 'Azul', 1, 0x4aa8ff], ['white', 'Plasma', 5, 0xe8f4ff], ['lime', 'Ácido', 10, 0x8dff5a], ['violet', 'Violeta', 18, 0xb070ff]] },
};
/** El título siguiente y el nivel en que llega (null: ya eres Leyenda). */
export const nextTitle = (n: number): [number, string] | null => TITLES.find((t) => t[0] > n) ?? null;

/* ---------- Récords, en plena ronda ---------- */
// [clave, nombre, lo de ahora, lo de una ronda guardada, el texto]
type RecDef = [string, string, (l: LiveStats) => number, (r: HistRow) => number, (v: number) => string];
export const REC_DEF: RecDef[] = [
  ['reps', 'REPETICIONES', (l) => (l.exercise === 'hang' ? 0 : l.reps), (r) => (r.ex === 'hang' ? 0 : (r.reps as number)), (v) => `${v} repeticiones`],
  ['hold', 'TIEMPO COLGADO', (l) => (l.exercise === 'hang' ? Math.floor(l.hold) : 0), (r) => (r.ex === 'hang' ? (r.reps as number) : 0), (v) => mmss(v)],
  ['time', 'TIEMPO', (l) => (l.toFail ? Math.floor(l.time) : 0), (r) => (r.fail ? (r.time as number) : 0), (v) => `${mmss(v)} aguantando`], // (al fallo: lo que aguantas)
  ['score', 'PUNTOS', (l) => l.score, (r) => r.score as number, (v) => `${thou(v)} puntos`],
  ['combo', 'COMBO', (l) => l.bestCombo, (r) => r.combo as number, (v) => `combo ×${v}`],
  ['perfect', 'PERFECTAS', (l) => l.perfect, (r) => r.perfect as number, (v) => `${v} perfectas`],
  ['dist', 'DISTANCIA', (l) => (l.mode === 'arcs' || l.mode === 'trek' ? Math.floor(l.dist || 0) : 0), (r) => r.dist as number, (v) => `${v} m`],
];

/** Desde cuánto se celebra cada récord: quien solo había jugado un momento batía «2 repeticiones» a la tercera, con un cartel por cada
 * cosa. La marca se bate igual; el cartel espera a que haya algo que celebrar. */
export const REC_MIN: Record<string, number> = { reps: 10, hold: 10, time: 60, score: 1000, combo: 10, perfect: 10, dist: 100 };
/** «a, b y c». */
const andList = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

/* ---------- La campaña ---------- */
export const CAMP_REG: [string, string][] = [['Campo de entrenamiento', 'arena'], ['Bosque del eco', 'nature'], ['Isla del capitán', 'island'], ['Fortaleza de hierro', 'arena'], ['Bosque sombrío', 'nature'], ['Isla de los tiburones', 'island'], ['Ciudadela del general', 'arena']];
export const CAMP_N = CAMP_REG.length * 5, CAMP_WAVES = [3, 3, 4, 4, 5];
export const campId = (mode: string, ex: string): string => mode + ':' + ex;
/** Un nivel de la campaña: su región, su rango, su entorno, sus oleadas y si tiene jefe (el quinto). */
export const campLv = (lv: number) => {
  const r = Math.floor((lv - 1) / 5), k = (lv - 1) % 5;
  return { r, k, rank: RANKS[r][0], name: CAMP_REG[r][0], env: CAMP_REG[r][1], waves: CAMP_WAVES[k], boss: k === 4 };
};

// lo guardado, tal como venga (puede ser de una versión vieja)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Saved = Record<string, any>;
const obj = <T>(v: unknown): Record<string, T> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, T>) : {});
/** La experiencia de una ronda guardada (la primera vez se cuenta todo tu historial: no empiezas de cero). */
const runXP = (r: HistRow) => (r.ex === 'hang' ? Math.round((r.reps || 0) / 2) : (r.reps || 0) + (r.perfect || 0)) + (r.win ? 20 : 0);

export class Career {
  readonly cr: CareerState;
  // el color puesto de cada cosa, ya resuelto (se mira en cada fotograma)
  private lookC: Partial<Record<LookKey, number>> = {};
  /** Lo guardado tal como vino: lo que aquí ya no se usa (las misiones…) se conserva. */
  private old: Saved = {};
  private rec: { run: number | null; best: Record<string, number>; got: Record<string, boolean> } = { run: null, best: {}, got: {} };

  constructor(private env: CareerEnv) {
    const s = obj<unknown>(env.store(CAREER_KEY)) as Saved;
    this.old = s;
    const b = obj<unknown>(s.box);
    this.cr = { xp: Math.max(0, +s.xp || 0), seeded: !!s.seeded, own: Array.isArray(s.own) ? s.own : [], cols: !!s.cols, equip: obj(s.equip), box: { n: Math.max(0, Math.floor(Number(b.n) || 0)), day: String(b.day || '') }, camp: obj(s.camp), shield: Math.max(0, +s.shield || 0), frozen: Array.isArray(s.frozen) ? s.frozen.slice(-120) : [], gain: null };
    const known = this.cr.seeded && this.cr.cols;
    if (!this.cr.seeded) {
      this.cr.xp += this.hist().reduce((a, r) => a + runXP(r), 0);
      this.cr.seeded = true;
    }
    if (!this.cr.cols) {
      // (antes, los colores llegaban con el nivel: los que ya tenías son tuyos para siempre)
      const n = this.lvlOf().n;
      for (const L of this.looks()) if (L.at > 1 && L.at <= n && !this.cr.own.includes(L.id)) this.cr.own.push(L.id);
      this.cr.cols = true;
    }
    if (!known) this.save();
  }

  private hist(): HistRow[] {
    return this.env.store<HistRow[]>(HIST_KEY) || [];
  }

  /** Guarda (sin lo ganado aún por enseñar) y olvida los colores resueltos. */
  save(): void {
    const { gain: _gain, ...o } = this.cr;
    this.env.store(CAREER_KEY, { ...this.old, ...o });
    this.lookC = {};
  }

  /** La racha y lo entrenado, con el historial guardado. */
  progress(h = this.hist(), now = this.env.now()): Progress {
    return progress(h, now, this.cr.frozen, this.env.kg());
  }

  /* ---------- Nivel y colores ---------- */
  lvlNeed(n: number): number {
    return lvlNeed(n);
  }
  lvlOf(xp = this.cr.xp): { n: number; into: number; need: number } {
    let n = 1, r = xp;
    while (r >= lvlNeed(n) && n < 99) { r -= lvlNeed(n); n++; }
    return { n, into: r, need: lvlNeed(n) };
  }
  titleOf(n: number): string {
    return titleOf(n);
  }
  get TITLES(): [number, string][] {
    return TITLES;
  }
  lookOwn(k: LookKey, v: string): boolean {
    const o = LOOKS[k].opts.find((x) => x[0] === v);
    return !!o && (o[2] === 1 || this.cr.own.includes(k + ':' + v));
  }
  lookOpt(k: LookKey): LookOpt {
    const v = this.cr.equip[k], o = LOOKS[k].opts;
    return (this.lookOwn(k, v) && o.find((x) => x[0] === v)) || o[0];
  }
  lookHex(k: LookKey): number {
    const c = this.lookC[k];
    return c !== undefined ? c : (this.lookC[k] = this.lookOpt(k)[3]);
  }
  lookSet(k: LookKey, v: string): void {
    if (!this.lookOwn(k, v)) return;
    this.cr.equip[k] = v;
    this.save();
  }
  /** Todos los colores, en el orden en que salen del cofre. */
  private looks(): { id: string; k: LookKey; v: string; at: number; label: string; hex: number }[] {
    return (Object.entries(LOOKS) as [LookKey, (typeof LOOKS)[LookKey]][]).flatMap(([k, L]) => L.opts.map((o) => ({ id: k + ':' + o[0], k, v: o[0], at: o[2], label: `${L.name}: ${o[1]}`, hex: o[3] }))).sort((a, b) => a.at - b.at);
  }
  /** Los que aún no tienes. */
  lockedLooks(): { id: string; label: string }[] {
    return this.looks().filter((L) => !this.lookOwn(L.k, L.v));
  }

  /* ---------- La meta y el cofre ---------- */
  /** Cómo está el cofre (solo mira: no guarda nada; también lo usa la página). */
  chest(now = this.env.now(), h = this.hist()): ChestState {
    const day = dayKey(now), secs = h.reduce((a, r) => a + (dayKey(r.date) === day ? r.time || 0 : 0), 0), goal = Math.max(1, this.env.goalMin()), B = this.cr.box, met = secs >= goal * 60;
    const wait = { left: Math.max(0, Math.ceil(goal - secs / 60 - 1e-9)), mins: Math.floor(secs / 60 + 1e-9), goal, k: Math.min(1, secs / (goal * 60)) };
    // (el de hoy ya abierto manda sobre «faltan…» si luego subes la meta: uno al día)
    return { ...wait, state: B.n > 0 || (met && B.day !== day) ? 'ready' : B.day === day ? 'open' : 'wait' };
  }
  /** Si hoy has llegado a la meta y aún no tenías el cofre de hoy, ya es tuyo (espera en el menú). Dice si es nuevo. */
  chestEarn(now = this.env.now()): boolean {
    const B = this.cr.box, day = dayKey(now), c = this.chest(now);
    if (c.k < 1 || B.day === day) return false;
    B.day = day;
    B.n++;
    this.save();
    return true;
  }
  /** Lo abres: el color siguiente que te falte, ya puesto (se cambia en Progreso), o, si los tienes todos, experiencia. null: no hay
   * ninguno esperando. */
  chestOpen(now = this.env.now()): ChestPrize | null {
    this.chestEarn(now);
    const C = this.cr, B = C.box;
    if (!B.n) return null;
    B.n--;
    const L = this.looks().find((x) => !this.lookOwn(x.k, x.v));
    if (L) {
      C.own.push(L.id);
      C.equip[L.k] = L.v;
      this.save();
      return { look: L.k, label: L.label, hex: L.hex, xp: 0 };
    }
    this.addXP(CHEST_XP);
    this.save();
    return { look: null, label: `+${CHEST_XP} de experiencia`, hex: 0xffd166, xp: CHEST_XP };
  }
  // Suma experiencia y, si cambia el nivel, su aviso grande. Devuelve los niveles nuevos
  private addXP(xp: number): number[] {
    const l0 = this.lvlOf().n;
    this.cr.xp += xp;
    const l1 = this.lvlOf().n;
    if (l1 > l0) this.env.trophy(`¡NIVEL ${l1}!`, titleOf(l1) !== titleOf(l0) ? `Ahora eres ${titleOf(l1)}` : `${this.cr.xp} XP`);
    return Array.from({ length: l1 - l0 }, (_, i) => l0 + 1 + i);
  }

  /** En plena ronda: en cuanto superas una marca de este modo y ejercicio (al fallo, aparte), su aviso grande (una vez por
   * ronda cada una; solo si ya tenías marca y pasa de `REC_MIN`; en las sesiones, no). Las que caen a la vez (las repeticiones, las
   * perfectas y el combo suben juntas), en uno solo: antes salían cuatro o cinco carteles seguidos. */
  recLive(l: LiveStats): void {
    if (!l.playing || l.session) return;
    const REC = this.rec;
    if (REC.run !== l.run) {
      REC.run = l.run; REC.got = {}; REC.best = {};
      const H = this.hist().filter((r) => r.ex === l.exercise && r.mode === l.mode && !!r.fail === !!l.toFail);
      for (const [k, , , old] of REC_DEF) REC.best[k] = H.reduce((a, r) => Math.max(a, +old(r) || 0), 0);
      // (si el récord de puntos —colgado, de tiempo— es tu marca en esta ronda, ya lo celebra su carrera: no sale dos veces)
      const pts = l.exercise === 'hang' ? 'hold' : 'score';
      if (l.mark && l.mark >= REC.best[pts]) REC.got[pts] = true;
    }
    const now1: [string, string, string][] = [];
    for (const [k, name, now, , txt] of REC_DEF) {
      const v = now(l), b = REC.best[k];
      if (!REC.got[k] && b > 0 && v > b && v >= REC_MIN[k]) {
        REC.got[k] = true;
        now1.push([name, txt(v), txt(b)]);
      }
    }
    if (!now1.length) return;
    const fail = l.toFail ? ' al fallo' : '';
    if (now1.length === 1) this.env.trophy(`¡RÉCORD DE ${now1[0][0]}!`, `${now1[0][1]}${fail} · antes, ${now1[0][2]}`);
    else this.env.trophy(`¡${now1.length} RÉCORDS A LA VEZ!`, andList(now1.map((r) => r[1])) + fail);
    this.env.cheer('¡NUEVO RÉCORD!', '#ffd166', 1.6);
  }

  /* ---------- Al acabar cada ronda ---------- */
  /** Lo ganado en la ronda se va juntando en cr.gain hasta que lo enseña el resumen. camp: el nivel de la campaña que se
   * jugaba (o null). */
  run(o: RunInfo, camp: CampRun | null): void {
    const C = this.cr, G = C.gain || (C.gain = { xp0: C.xp, xp: 0, notes: [] });
    let xp = (o.hang ? Math.round(o.reps / 2) : o.reps + o.perfect) + (o.win ? WIN_XP : 0);
    if (camp) {
      const c = this.campResult(camp, o);
      G.camp = c; xp += STAR_XP * c.newStars;
      if (c.newStars) G.notes.push([`Campaña: ${c.newStars === 1 ? 'una estrella nueva' : `${c.newStars} estrellas nuevas`}`, '#ffd166']);
    }
    if (this.chestEarn()) G.notes.push(['¡Meta del día! Tu cofre te espera', '#ffd166']);
    const up = this.addXP(xp);
    G.xp += xp;
    for (const n of up) G.notes.push([`¡Nivel ${n}!${titleOf(n) !== titleOf(n - 1) ? ` Ahora eres ${titleOf(n)}` : ''}`, '#ffd166']);
    this.save();
  }
  /** Lo ganado desde la última vez (para el resumen), y se vacía. */
  take(): Gain | null {
    const G = this.cr.gain;
    this.cr.gain = null;
    return G;
  }

  /* ---------- La campaña ---------- */
  campId(mode: string, ex: string): string {
    return campId(mode, ex);
  }
  campOf(id: string): CampEntry {
    return this.cr.camp[id] || { at: 1, stars: {} };
  }
  campLv(lv: number): ReturnType<typeof campLv> {
    return campLv(lv);
  }
  campStars(id: string): number {
    return Object.values(this.campOf(id).stars).reduce((a, b) => a + b, 0);
  }
  /** Las estrellas: ganar, una; con la mitad de perfectas, dos; con tres cuartos y sin que te golpeen, tres (colgado: sin
   * caídas). Ganar abre el nivel siguiente. */
  campResult(R: CampRun, o: Pick<RunInfo, 'reps' | 'perfect' | 'win' | 'hang' | 'falls' | 'taken'>): CampResult {
    const C = this.cr.camp[R.id] || (this.cr.camp[R.id] = { at: 1, stars: {} }), pr = o.reps ? o.perfect / o.reps : 0;
    const stars = !o.win ? 0 : o.hang ? 1 + (o.falls ? 0 : 1) + (o.taken ? 0 : 1) : 1 + (pr >= 0.5 ? 1 : 0) + (pr >= 0.75 && !o.taken ? 1 : 0), prev = C.stars[R.lv] || 0;
    if (stars > prev) C.stars[R.lv] = stars;
    if (o.win && R.lv >= C.at && R.lv < CAMP_N) C.at = R.lv + 1;
    return { lv: R.lv, stars, prev, newStars: Math.max(0, stars - prev), next: o.win && R.lv < CAMP_N ? R.lv + 1 : null };
  }
}
