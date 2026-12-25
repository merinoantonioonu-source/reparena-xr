/**
 * En la página, «Sonidos: escuchar y cambiar» (pedido del usuario: «una sección para la escucha y selección de sonido»): la lista de
 * todos los sonidos (sale de sounds/LEEME.md, así que nunca falta ninguno), ▶ para oírlos, «Cambiar» para elegir cuál suena y un
 * interruptor para apagarlos. Suenan con un reproductor suelto: el juego, con la página a la vista, está callado.
 */
import list from '../../sounds/LEEME.md?raw';
import { SOUNDS } from '../audio/catalog.js';
import { defFiles, loadPicks, offCount, ownFiles, pickCount, pickOf, resolve, setPick, setSoundOff, soundGroups, soundOff, type Pick, type SoundRow } from '../audio/picks.js';
import { num } from '../core/values.js';
import { $, $$, escHTML } from './dom.js';

const LOOP_S = 6; // lo que se escucha de uno continuo (s)
const GROUPS = soundGroups(list);

/** De dónde sale lo que suena ahora, en pocas palabras. */
export function pickText(n: string): string {
  const R = resolve(n), v = pickOf(n), k = /-(\d)$/.exec(v), many = R.files.length > 1 ? ` (${R.files.length} versiones, por turnos)` : '';
  if (R.from === 'other') return `Has elegido «${R.of}»`;
  if (R.from === 'own') return R.of === n ? `El tuyo${k ? `, versión ${k[1]}` : many}` : `El tuyo de «${R.of}»`;
  return `De serie${k ? `, versión ${k[1]}` : many}`;
}
const pickClass = (n: string): string => (resolve(n).from === 'def' ? 'synth' : 'file');

// ---------------------------------------------------------------- escuchar

const PLAY = { a: null as HTMLAudioElement | null, btn: null as HTMLElement | null, t: 0, turn: {} as Record<string, number> };
function stop(): void {
  clearTimeout(PLAY.t);
  PLAY.a?.pause();
  PLAY.btn?.classList.remove('playing');
  const i = PLAY.btn?.querySelector('.sndplay');
  if (i) i.textContent = '▶';
  PLAY.a = PLAY.btn = null;
}
/** Suena n con esa elección (sus versiones, una cada vez); lo que falle, dicho en la página. */
function listen(btn: HTMLElement, n: string, v: Pick): void {
  const again = PLAY.btn === btn;
  stop();
  if (again) return; // (pulsado otra vez: se calla)
  const say = (t: string): void => {
    const c = $('#sndCount');
    if (c) c.textContent = t;
  };
  paintCount();
  const vol = num('volume');
  if (vol <= 0) return say('El volumen de los efectos está a 0: súbelo en «Sonido y música».');
  const files = resolve(n, v).files, key = n + '|' + v, k = (PLAY.turn[key] = ((PLAY.turn[key] ?? -1) + 1) % files.length), a = new Audio(files[k].url);
  a.volume = Math.min(1, vol / 100);
  a.loop = !!SOUNDS[n].loop;
  PLAY.a = a;
  PLAY.btn = btn;
  btn.classList.add('playing');
  const i = btn.querySelector('.sndplay');
  if (i) i.textContent = '■';
  const end = (): void => {
    if (PLAY.a === a) stop();
  };
  a.onended = end;
  if (a.loop) PLAY.t = window.setTimeout(end, LOOP_S * 1000);
  a.play().catch(() => {
    if (PLAY.a !== a) return; // (se ha pulsado otro)
    stop();
    say('Este navegador no puede reproducir ese archivo.');
  });
}

// ---------------------------------------------------------------- la lista

const row = ({ n, what }: SoundRow): string =>
  `<div class="sndrow" data-row="${n}"><button type="button" class="snd" data-snd="${n}" title="Escuchar como suena ahora"><i class="sndplay" aria-hidden="true">▶</i><code>${n}</code><span>${escHTML(what)}<em class="sndsrc" aria-live="polite"></em></span></button>` +
  `<button type="button" class="btn small sndchg" data-chg="${n}" aria-expanded="false" aria-label="Cambiar ${n}">Cambiar</button>` +
  `<label class="sndon" title="Encendido: suena en el juego. Apagado: no suena"><input type="checkbox" data-sndon="${n}" aria-label="${n}: suena en el juego"><span class="sw" aria-hidden="true"></span><span class="swt"></span></label></div>`;

/** Lo que se puede elegir para un sonido: el tuyo, el de serie, una sola de sus versiones u otro del juego (de la misma clase). */
export function choices(n: string): { v: Pick; t: string }[] {
  const out: { v: Pick; t: string }[] = [], own = resolve(n, 'mio'), def = defFiles(n);
  const add = (key: string, name: string, c: number): void => {
    out.push({ v: key, t: name + (c > 1 ? ` (${c} versiones, por turnos)` : '') });
    if (c > 1) for (let k = 1; k <= c; k++) out.push({ v: `${key}-${k}`, t: `${name}: solo la versión ${k}` });
  };
  if (own.from === 'own') add('mio', own.of === n ? 'El tuyo' : `El tuyo de «${own.of}»`, ownFiles(own.of).length);
  add('serie', 'De serie', def.length);
  return out;
}
const option = (n: string, v: Pick, t: string, on: boolean, code = false): string =>
  `<div class="sndopt${on ? ' on' : ''}"><button type="button" class="spplay" data-try="${v}" aria-label="Escuchar ${escHTML(t)}"><i class="sndplay" aria-hidden="true">▶</i></button><label><input type="radio" name="pick-${n}" value="${v}"${on ? ' checked' : ''}> ${code ? `<code>${v.slice(1)}</code> <small>${escHTML(t)}</small>` : escHTML(t)}</label></div>`;
function panel(n: string): string {
  const v = pickOf(n), auto = resolve(n, '').from === 'own' ? 'mio' : 'serie', now = v || auto, loop = !!SOUNDS[n].loop;
  const others = GROUPS.map((g) => ({ title: g.title, rows: g.rows.filter((r) => r.n !== n && !!SOUNDS[r.n].loop === loop) })).filter((g) => g.rows.length);
  return `<div class="sndpick" data-for="${n}">${choices(n).map((c) => option(n, c.v, c.t, c.v === now)).join('')}` +
    `<details${now.startsWith('=') ? ' open' : ''}><summary>Otro sonido del juego</summary><div class="sndothers">${others.map((g) => `<h4>${escHTML(g.title)}</h4>${g.rows.map((r) => option(n, '=' + r.n, r.what, now === '=' + r.n, true)).join('')}`).join('')}</div></details></div>`;
}

function paintRow(n: string): void {
  const r = $(`.sndrow[data-row="${n}"]`);
  if (!r) return;
  const on = !soundOff(n), src = r.querySelector('.sndsrc'), sw = r.querySelector('.swt'), i = r.querySelector<HTMLInputElement>('input[data-sndon]');
  r.classList.toggle('off', !on);
  if (i) i.checked = on;
  if (sw) sw.textContent = on ? 'Activado' : 'Apagado';
  if (src) {
    src.textContent = pickText(n);
    src.className = 'sndsrc ' + pickClass(n);
  }
}
function paintCount(): void {
  const c = $('#sndCount'), off = offCount(), ch = pickCount();
  if (c) c.textContent = [off ? `${off} ${off === 1 ? 'apagado' : 'apagados'}` : 'Todos activados', ch ? `${ch} ${ch === 1 ? 'cambiado' : 'cambiados'}` : ''].filter(Boolean).join(' · ');
}
function closePanel(): void {
  $$('.sndpick').forEach((p) => p.remove());
  $$('.sndchg[aria-expanded="true"]').forEach((b) => {
    b.setAttribute('aria-expanded', 'false');
    b.textContent = 'Cambiar';
  });
}

export function soundsPage(): void {
  const box = $('#soundsBox'), at = $('#sndGroups');
  if (!box || !at) return;
  loadPicks();
  at.innerHTML = GROUPS.map((g) => `<h3>${escHTML(g.title)}</h3><div class="sndlist">${g.rows.map(row).join('')}</div>`).join('');
  const all = GROUPS.flatMap((g) => g.rows.map((r) => r.n));
  const paint = (): void => {
    all.forEach(paintRow);
    paintCount();
  };
  box.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    const { snd, chg } = b.dataset, tryV = b.dataset.try;
    if (snd) listen(b, snd, pickOf(snd));
    else if (tryV) listen(b, b.closest<HTMLElement>('.sndpick')!.dataset.for!, tryV);
    else if (chg) {
      const open = b.getAttribute('aria-expanded') === 'true';
      if (PLAY.btn?.dataset.try) stop();
      closePanel();
      if (open) return;
      b.setAttribute('aria-expanded', 'true');
      b.textContent = 'Cerrar';
      b.closest('.sndrow')!.insertAdjacentHTML('afterend', panel(chg));
    }
  });
  box.addEventListener('change', (ev) => {
    const i = ev.target as HTMLInputElement, p = i.closest<HTMLElement>('.sndpick');
    if (i.dataset.sndon) {
      setSoundOff(i.dataset.sndon, !i.checked);
      paintRow(i.dataset.sndon);
    } else if (p) {
      const n = p.dataset.for!, auto = resolve(n, '').from === 'own' ? 'mio' : 'serie';
      if (PLAY.btn?.dataset.snd === n) stop(); // (el de antes se calla: el ▶ siguiente toca ya el nuevo)
      setPick(n, i.value === auto ? '' : i.value); // (lo de siempre no se guarda: si subes uno tuyo, suena el tuyo)
      p.querySelectorAll('.sndopt').forEach((o) => o.classList.toggle('on', !!o.querySelector<HTMLInputElement>('input')?.checked));
      paintRow(n);
    }
    paintCount();
  });
  $('#btnSndAllOn')?.addEventListener('click', () => {
    for (const n of all) if (soundOff(n)) setSoundOff(n, false);
    paint();
  });
  $('#btnSndReset')?.addEventListener('click', () => {
    closePanel();
    for (const n of all) if (pickOf(n)) setPick(n, '');
    paint();
  });
  paint();
}
