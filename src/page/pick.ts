/**
 * Lo elegido en la página (RepArena: src/00_core.js `renderPick`, `repTimeOf`, `updateSummary`; src/62_demo.js `demoPage`):
 * el recuadro de arriba a la izquierda con el ejercicio elegido y su explicación, cuántas repeticiones y cuánto dura la
 * ronda con lo que has ajustado y la caricatura que enseña cómo se hace. Salen de lo que dicen las fichas del modo y el
 * ejercicio (el texto de la página) y de los ajustes.
 */
import { EX_NAMES, exOk, MODE_NAMES } from '../core/catalog.js';
import { autoAim, fistsOn, foes, foesHas, isCombat, swordSet } from '../core/rules.js';
import { markNow } from '../core/mark-now.js';
import { menuTxt } from '../core/marks.js';
import { fmtNum, hangSecs, nWaves, waveReps } from '../core/settings.js';
import { num, on, settings } from '../core/values.js';
import { repTimeOf as repTimeOfAll } from '../combat/waves.js';
import { mapWanted, paraSky, paraWanted } from '../modes/trek/map/map-key.js';
import { demoDraw } from '../ui/demo-art.js';
import { $ } from './dom.js';

/** Lo que tarda una repetición (RepArena: repTimeOf; para calcular cuánto dura la ronda): el de la partida (waves.ts). */
export function repTimeOf(ex: string, mode = settings.mode): number {
  return repTimeOfAll(ex, mode, num);
}

/** El recuadro de lo elegido y el aviso del modo (lo que dicen las fichas de arriba). */
export function renderPick(): void {
  const card = (el: HTMLElement | null): HTMLElement | null => el?.closest<HTMLElement>('.card') ?? null;
  const part = (c: HTMLElement | null, sel: string): string => c?.querySelector(sel)?.innerHTML ?? '';
  const mc = card($(`#mode-${settings.mode}`)), ec = card($(`#ex-${settings.exercise}`));
  const cnt = $('#exCount');
  if (cnt) cnt.textContent = `${Object.keys(EX_NAMES).filter((x) => exOk(settings.mode, x)).length} en ${MODE_NAMES[settings.mode]}`;
  const mi = $('#modeInfo');
  if (mi && mc) mi.innerHTML = part(mc, 'small');
  const box = $('#pickBox');
  if (box && ec) box.innerHTML = `<span class="label">${MODE_NAMES[settings.mode]} · elegido</span><h3>${EX_NAMES[settings.exercise]}</h3><span class="tag">${part(ec, '.tag')}</span><p>${part(ec, 'small')}</p>`;
}

/** Cómo llegan las cosas en lo elegido, en una frase (tras las cuentas de la ronda). */
function paceText(): string {
  const { mode, exercise: ex } = settings, touchTxt = (): string => `Cada objetivo tarda ${fmtNum(num('tchArrive'))} s en llegar y espera ${fmtNum(num('tchWindow'))} s${num('bpm') ? `, al ritmo de ${num('bpm')} BPM` : ''}.`;
  if (isCombat()) {
    const aim = autoAim() ? 'Disparo automático.' : fistsOn() ? 'A puñetazos.' : swordSet() ? 'Con espada.' : 'Apuntas tú.';
    return [foesHas('robots') ? `Los que andan tardan ${num('walkTime')} s en alcanzarte.` : '', foesHas('flyers') ? `Los voladores van a ${fmtNum(num('flySpeed'))} km/h.` : '', aim].filter(Boolean).join(' ');
  }
  if (mode === 'touch') return touchTxt();
  if (mode === 'flow') return `Al ritmo de ${flowBpm()} BPM.`;
  if (mode === 'bars') {
    if (ex === 'hang') return 'Si te sueltas, caes.';
    if (paraWanted()) return paraSky() ? 'En parapente, peleando en el cielo.' : 'En parapente, sobre el mapa.';
    return ex === 'row' && num('barRope') ? 'Cada remo es un tirón por la cuerda.' : `Cada objetivo tarda ${fmtNum(num('barArrive'))} s en llegar a donde subirá tu cabeza.`;
  }
  if (mode === 'trek') return num('trekAuto') && ex !== 'squat' ? 'El recorrido viene solo: tú esquivas y coges los premios.' : 'Cada repetición te empuja; si paras, te paras.';
  if (ex === 'abs') return `Llegan unos ${Math.round(60 / absEvery())} retos por minuto, y más seguidos cuanto más larga es tu racha.`;
  return `${num('arcRate')} arcos por minuto a ${fmtNum(num('arcSpeed'))} km/h, bajando entre ${Math.min(num('arcMin'), num('arcMax'))} y ${Math.max(num('arcMin'), num('arcMax'))} cm${num('arcJump') ? `; el ${num('arcJump')} % son vallas que hay que saltar (${num('arcJumpH')} cm)` : ''}.`;
}
/** El ritmo del Flow (sin música, 100 pulsos por minuto) y cada cuánto llega un reto de los abdominales (s): como en la partida. */
const flowBpm = (): number => (num('bpm') > 30 ? num('bpm') : 100), absEvery = (): number => Math.max(1.9, (60 / num('arcRate')) * 1.05);
/** Lo que se cuenta en cada oleada: repeticiones, segundos colgado, objetivos o, con los bastones, compases (12 como poco). */
const waveCount = (i: number): number => (settings.exercise === 'hang' ? hangSecs(i) : settings.exercise === 'flowbat' ? Math.max(12, waveReps(i)) : waveReps(i));

/** Tu marca en la ronda que tienes puesta, como en el menú de las gafas ('' si en esto no hay, o con la carrera apagada). */
function markText(): string {
  const K = on('ghost') ? markNow() : null;
  return K ? ` <b class="mark">${menuTxt(K.mark, K.secs, K.full)}.</b>` : '';
}

/** Cuánto suma y dura la ronda con lo ajustado (RepArena: updateSummary). */
export function updateSummary(): void {
  const el = $('#estimate');
  if (!el) return;
  const { mode, exercise: ex } = settings, name = `${MODE_NAMES[mode]} · ${EX_NAMES[ex]}`;
  // (sin oleadas: el taichí y el vuelo libre sobre el mapa siguen hasta que los acabas tú)
  if (ex === 'flowtai' || mapWanted()) {
    el.innerHTML = `${name}: ${ex === 'flowtai' ? 'sin oleadas' : 'vuelo libre sobre el mapa'}; sigue hasta que lo acabes tú, desde la pausa.${markText()}`;
    return;
  }
  const n = nWaves() || 5, W = mode === 'trek' ? 'tramos' : 'oleadas';
  let total = 0;
  for (let i = 0; i < n; i++) total += waveCount(i);
  const each = ex === 'hang' ? 1 : ex === 'flowbat' ? 240 / flowBpm() : mode === 'arcs' ? (ex === 'abs' ? absEvery() : 60 / num('arcRate')) : repTimeOf(ex);
  // (volando sobre el recorrido no hay descansos: el vuelo sigue tras cada portal)
  const fly = mode === 'trek' && ex === 'pushup' && num('trekFly') > 0, rest = fly ? 0 : num('rest') * Math.max(0, n - 1), mins = Math.round((rest + total * each) / 60);
  const unit = ex === 'hang' ? 'segundos colgado' : ex === 'flowbat' ? 'compases' : mode === 'touch' ? 'objetivos' : mode === 'arcs' ? 'retos' : 'repeticiones';
  el.innerHTML = `${name}: ${nWaves() ? `${nWaves()} ${W}` : `${W} sin fin${num('toFail') ? ', al fallo' : ''} (cuento ${mode === 'trek' ? 'los 5 primeros' : 'las 5 primeras'})`} suman <strong>${total}</strong> ${unit}${ex === 'curl' && mode === 'combat' ? ' entre los dos brazos' : ''}, unos <strong>${Math.max(1, mins)} min</strong>${rest ? ' con descansos' : ''}. ${paceText()}${markText()}`;
}

/** La caricatura de la página: el monigote repite el ejercicio elegido mientras se ve (RepArena: demoPage). */
export function demoPage(): void {
  const cv = $<HTMLCanvasElement>('#demoCv');
  const c = cv?.getContext('2d');
  if (!cv || !c || typeof requestAnimationFrame !== 'function') return;
  let t0 = 0;
  const loop = (ts: number): void => {
    if (!document.hidden && !document.documentElement.classList.contains('stage')) {
      const r = cv.getBoundingClientRect();
      if (r.bottom > 0 && r.top < (innerHeight || 1e4)) demoDraw(c, cv.width, cv.height, settings.exercise, settings.mode, (ts - t0) / 1000, { perfectTime: num('perfectTime'), perks: on('perks'), foes: foes(), sword: false, pistol: false });
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame((ts) => {
    t0 = ts;
    loop(ts);
  });
}
