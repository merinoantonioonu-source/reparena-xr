// @vitest-environment happy-dom
// Lo elegido en la página (src/page/pick.ts, index.html): cada modo y cada ejercicio que se puede jugar tiene su ficha, y el
// resumen de la ronda dice lo que de verdad pasa en ese modo (no los arcos por minuto en la Travesía).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { EX_NAMES, MODE_NAMES } from '../../src/core/catalog.js';
import { playable, playableAnywhere, PLAY_MODES } from '../../src/core/playable.js';
import { initSettings, setSetting } from '../../src/core/settings.js';
import { markNow } from '../../src/core/mark-now.js';
import { MARK_KEY } from '../../src/core/marks.js';
import { renderPick, updateSummary } from '../../src/page/pick.js';

const html = readFileSync('index.html', 'utf-8');
const text = () => (document.querySelector('#estimate') as HTMLElement).textContent as string;
/** Lo que dice el resumen de la página con este modo, este ejercicio y estos ajustes. */
const says = (mode: string, ex: string, st: Record<string, number | string> = {}) => {
  setSetting('mode', mode);
  setSetting('exercise', ex);
  for (const k in st) setSetting(k, st[k]);
  updateSummary();
  return text();
};

beforeAll(() => {
  localStorage.clear();
  initSettings();
  // (la página de verdad, sin sus guiones)
  document.body.innerHTML = html.slice(html.indexOf('<body'), html.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
});

describe('las fichas de la página', () => {
  it('cada modo y cada ejercicio que se puede jugar tienen la suya', () => {
    for (const m of PLAY_MODES) expect(document.querySelector(`#mode-${m}`), m).toBeTruthy();
    for (const ex of Object.keys(EX_NAMES)) if (playableAnywhere(ex)) expect(document.querySelector(`#ex-${ex}`), ex).toBeTruthy();
  });
  it('ninguna de un ejercicio que no se puede jugar', () => {
    for (const el of document.querySelectorAll<HTMLInputElement>('input[name="exercise"]')) expect(playableAnywhere(el.value), el.value).toBe(true);
  });
  it('cada una, con su nombre del juego, su etiqueta y su explicación', () => {
    for (const el of document.querySelectorAll<HTMLInputElement>('input[name="exercise"], input[name="mode"]')) {
      const c = el.closest('.card') as HTMLElement, name = (el.name === 'mode' ? MODE_NAMES : EX_NAMES)[el.value];
      expect(c.querySelector('b')!.textContent, el.value).toBe(name);
      expect(c.querySelector('.tag')!.textContent!.length, el.value).toBeGreaterThan(3);
      expect(c.querySelector('small')!.textContent!.length, el.value).toBeGreaterThan(40);
    }
  });
  it('lo elegido, en su recuadro', () => {
    setSetting('mode', 'combat');
    setSetting('exercise', 'fpress');
    renderPick();
    expect(document.querySelector('#pickBox')!.textContent).toContain('Press de pecho en el suelo');
  });
});

describe('el resumen de la ronda', () => {
  it('dice lo de cada modo', () => {
    expect(says('combat', 'squat')).toMatch(/^Combate · Sentadillas: \d+ oleadas suman \d+ repeticiones/);
    expect(says('trek', 'squat')).toMatch(/\d+ tramos suman \d+ repeticiones.*Cada repetición te empuja/);
    expect(says('trek', 'squat')).not.toMatch(/arcos/);
    expect(says('arcs', 'squat')).toMatch(/oleadas sin fin, al fallo.*retos.*arcos por minuto/);
    expect(says('arcs', 'abs')).toMatch(/retos por minuto/);
    expect(says('arcs', 'abs')).not.toMatch(/arcos por minuto|vallas/);
    expect(says('bars', 'hang')).toMatch(/segundos colgado/);
    expect(says('touch', 'slam')).toMatch(/objetivos/);
    expect(says('flow', 'flowbat')).toMatch(/compases.*100 BPM/);
    // (el taichí no tiene oleadas: sigue hasta que lo acabas)
    expect(says('flow', 'flowtai')).toMatch(/sin oleadas/);
  });
  it('tu marca en la ronda que tienes puesta; en el taichí, o sin la carrera, nada', () => {
    expect(says('combat', 'pushup', { ghost: 1 })).toMatch(/Aún sin marca: estrénala\.$/);
    localStorage.setItem(MARK_KEY, JSON.stringify({ [markNow()!.id]: { s: 33170, d: 1, t: [], n: 2, up: 1, h: [33170, 33030], ld: 2 } }));
    expect(says('combat', 'pushup')).toMatch(/Tu marca: 33\.170 · te faltaron 140\.$/);
    expect(says('combat', 'pushup', { ghost: 0 })).not.toMatch(/marca/);
    expect(says('flow', 'flowtai', { ghost: 1 })).not.toMatch(/marca/);
    localStorage.removeItem(MARK_KEY);
  });
  it('sin nada raro en ninguno', () => {
    for (const m of PLAY_MODES) for (const ex of Object.keys(EX_NAMES)) if (playable(m, ex)) expect(says(m, ex), `${m} ${ex}`).not.toMatch(/undefined|NaN|null|unos 0 min/);
  });
  it('las cintas del Flow no se llaman a la vez cintas y estelas', () => {
    expect(html).not.toMatch(/\bcintas?\b/);
  });
});

describe('la ayuda «Dentro del juego»', () => {
  const help = () => document.querySelector('#secHow') as HTMLElement;
  it('por apartados, uno por modo', () => {
    const h = [...help().querySelectorAll('h3')].map((x) => x.textContent);
    for (const n of Object.values(MODE_NAMES)) expect(h.some((x) => x!.includes(n)), n).toBe(true);
  });
  it('no promete lo que aún no hay (pistolas, cortar en Toques, sesiones, realidad mixta)', () => {
    expect(help().textContent).not.toMatch(/pistola|bláster|realidad mixta|sesión de entrenamiento|cortar bloques/i);
  });
});
