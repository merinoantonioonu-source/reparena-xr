// «Hoy», el progreso y el historial de la página (src/page/today-html.ts): lo que se escribe en cada caso.
import { describe, expect, it } from 'vitest';
import type { ChestState } from '../../src/core/career.js';
import { DAY_MS, noonOf, type HistRow } from '../../src/core/days.js';
import { careerHTML, historyHTML, numTxt, todayHTML } from '../../src/page/today-html.js';

const now = noonOf(new Date(2026, 10, 11).getTime()); // miércoles 11 de noviembre
const row = (daysAgo: number, o: Partial<HistRow> = {}): HistRow => ({ ex: 'squat', mode: 'combat', reps: 20, perfect: 5, time: 300, kcal: 10, date: now - daysAgo * DAY_MS, ...o });
const today = (h: HistRow[], goalMin = 10, frozen: string[] = []) => todayHTML({ h, now, goalMin, kg: 70, frozen, career: '' });

describe('«Hoy» en la página', () => {
  it('sin historial: el aviso de empezar, los mensajes vacíos y la tabla sin partidas', () => {
    const T = today([]), H = historyHTML({ h: [], now, kg: 70, frozen: [] });
    expect(T.box).toContain('miércoles 11 de noviembre');
    expect(T.box).toContain('Hoy es un buen día para empezar una racha.');
    expect(H.prog).toBe('<p class="muted">Aún no hay partidas: tu racha de días, el tiempo entrenado y las calorías aparecerán aquí.</p>');
    expect(H.body).toBe('<tr><td colspan="7" class="muted">Sin partidas todavía</td></tr>');
    expect(T.mini).toContain('<b>0 / 10 min</b>');
  });

  it('la racha: esperándote hoy, en singular y con los descansos que quedan', () => {
    expect(today([row(1), row(2)]).box).toContain('Aún no has entrenado hoy: tu racha de 2 días te espera. ¡A por ella!');
    const one = today([row(0)]).box;
    expect(one).toContain('día de racha 🔥');
    expect(one).toContain('<em>te quedan 2 descansos esta semana</em>');
    // (hoy es miércoles: sin entrenar el lunes ni el martes, el domingo sí)
    expect(today([row(3)]).box).toContain('<em>entrena hoy para no perderla</em>');
    expect(today([row(3), row(0)]).box).toContain('<em>sin descansos hasta el lunes</em>');
    expect(today([]).box).toContain('<em>mejor: 0 días</em>');
    const H = historyHTML({ h: [row(1)], now, kg: 70, frozen: [] });
    expect(H.prog).toContain('<b>1 día</b><span>seguidos: entrena hoy para no perderla</span>');
  });

  it('el anillo: lo que falta de la vuelta y la meta cumplida', () => {
    const C = 2 * Math.PI * 52;
    const half = today([row(0, { time: 300 })]).box; // 5 de 10 min
    expect(half).toContain(`style="stroke-dasharray:${C};stroke-dashoffset:${C}" data-off="${C * 0.5}"`);
    expect(half).toContain('Te faltan 5 min para tu meta de 10 min.');
    expect(today([row(0, { time: 550 })]).box).toContain('Te falta muy poco');
    const done = today([row(0, { time: 900 }), row(1, { time: 600 })]).box;
    expect(done).toContain('class="ring done"');
    expect(done).toContain('data-off="0"');
    expect(done).toContain('¡Meta cumplida! Y es tu mejor día. 🏆');
    expect(today([row(0, { time: 900 }), row(1, { time: 1200 })]).box).toContain('Tu mejor día: 20 min. ¿Lo superas?');
  });

  it('las barras de la semana: la altura frente al día más largo (o la meta) y la línea de la meta', () => {
    const box = today([row(0, { time: 1200 }), row(3, { time: 600 })]).box; // meta 10 min, el día más largo 20
    expect(box).toContain('<div class="bar now"><div class="col"><small>20</small><i data-h="100" style="height:0"></i></div><span>hoy</span></div>');
    expect(box).toContain('<small>10</small><i data-h="50"');
    expect(box).toContain('<span>do</span>'); // el domingo, hace tres días
    expect(box).toContain('class="goalLine" style="bottom:60px"'); // 22 + 76 · 10/20
    expect(box.match(/class="bar/g)).toHaveLength(7);
  });

  it('los ejercicios de hoy y la tabla, con los nombres escapados', () => {
    const box = today([row(0, { ex: '<b>"x"&', reps: 7 }), row(0, { reps: 3 })]).box;
    expect(box).toContain('<span class="chip">&lt;b&gt;&quot;x&quot;&amp; · 7</span><span class="chip">Sentadillas · 3</span>');
    const H = historyHTML({ h: [row(0, { ex: 'hang', reps: 40 }), row(1, { ex: 'hang', reps: 0, perfect: 0 })], now, kg: 70, frozen: [] });
    expect(H.body).toBe('<tr><td>Colgado (segundos)</td><td>2</td><td>40</td><td>40</td><td>5</td><td>10 min</td><td>20</td></tr>');
  });

  it('el cofre y el nivel', () => {
    const L = { n: 3, into: 30, need: 140 }, B: ChestState = { state: 'wait', left: 8, mins: 12, goal: 20, k: 0.6 };
    const html = careerHTML(L, B);
    expect(html).toContain('<b>3</b><span>Nivel 3 · Aprendiz<i style="--k:21%"></i><small>30 / 140 XP</small>');
    expect(html).toContain('Faltan 8 min para tu cofre');
    expect(careerHTML(L, { ...B, state: 'ready' })).toContain('<p class="chest ready"><b>Tu cofre te espera</b>');
    expect(careerHTML(L, { ...B, state: 'open' })).toContain('Cofre de hoy, abierto');
  });

  it('las cifras que suben, enteras', () => {
    expect(numTxt(12.6, 0)).toBe('13');
    expect(numTxt(12.4, 1)).toBe('12');
  });
});
