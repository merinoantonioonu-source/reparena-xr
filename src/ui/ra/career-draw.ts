/**
 * Los dibujos de tu progreso en los menús: la insignia y la barra del nivel, tu semana, la llama de la racha, el cofre, la columna
 * «HOY» (una meta, un cofre y una racha: pedido del usuario) y el mapa de la campaña (escondida). Cada uno pinta en el lienzo que
 * se le da, en el hueco que se le da; los datos, de la carrera del juego (career(), progressNow(), history()).
 */
import { CAMP_N, CAMP_REG, campId, nextTitle, PROG_COL, type ChestState, type Gain } from '../../core/career.js';
import { RANKS } from '../../core/catalog.js';
import { daysTxt, dayStats, restsTxt, WDAY } from '../../core/days.js';
import { lastTxt, markNum, type Mark } from '../../core/marks.js';
import { num, settings } from '../../core/values.js';
import { career, history, progressNow } from '../../combat/career-hub.js';
import { FB, FD, fitFont, rr, TAU } from '../canvas-kit.js';
import { comicOn } from './kit.js';

type Ctx = CanvasRenderingContext2D;

/** Un texto que brilla (en cómic, con contorno de tinta en vez de brillo). */
export function glowText(c: Ctx, t: string, x: number, y: number, col: string, blur: number): void {
  c.save();
  if (comicOn()) {
    c.lineJoin = 'round';
    c.lineWidth = 10;
    c.strokeStyle = '#140c1a';
    c.strokeText(t, x, y);
  } else {
    c.shadowColor = col;
    c.shadowBlur = blur;
  }
  c.fillStyle = col;
  c.fillText(t, x, y);
  c.restore();
}

/** Una estrella (llena: conseguida; apagada: te falta). */
export function drawStar(c: Ctx, x: number, y: number, r: number, on: boolean): void {
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
  c.fillStyle = on ? '#ffd166' : 'rgba(255,255,255,0.12)';
  c.fill();
  if (on) {
    c.lineWidth = Math.max(1, r * 0.12);
    c.strokeStyle = '#8a5a0e';
    c.stroke();
  }
}

/** La insignia del nivel: un hexágono dorado con el número. */
export function drawLvlBadge(c: Ctx, cx: number, cy: number, R: number, n: number): void {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
  }
  c.closePath();
  const g = c.createLinearGradient(cx, cy - R, cx, cy + R);
  g.addColorStop(0, '#fff0a8');
  g.addColorStop(0.55, '#ffc94a');
  g.addColorStop(1, '#b97a12');
  c.fillStyle = g;
  c.fill();
  c.lineWidth = Math.max(2, R * 0.08);
  c.strokeStyle = '#6e4508';
  c.stroke();
  c.fillStyle = '#2a1600';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  fitFont(c, String(n), R * 1.3, Math.round(R * 1.05), '%px ' + FD);
  c.fillText(String(n), cx, cy + R * 0.06);
}

/** El nivel, el título y la barra de experiencia (con lo ganado en esta ronda, G, en dorado). */
export function drawXP(c: Ctx, x: number, y: number, w: number, h: number, G: Gain | null = null): void {
  const C = career(), L = C.lvlOf(), R = Math.min(h * 0.4, w * 0.13), cx = x + R + 6, cy = y + h / 2;
  drawLvlBadge(c, cx, cy, R, L.n);
  const bx = cx + R + 14, bw = x + w - bx - 6, by = y + h * 0.47, bh = Math.max(8, h * 0.15);
  const head = `Nivel ${L.n} · ${C.titleOf(L.n)}`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillStyle = '#eeeaff';
  fitFont(c, head, bw, Math.round(h * 0.24), '700 %px ' + FB);
  c.fillText(head, bx, y + h * 0.22);
  rr(c, bx, by, bw, bh, bh / 2);
  c.fillStyle = 'rgba(255,255,255,0.1)';
  c.fill();
  const k = L.into / L.need, up = !!G && C.lvlOf(G.xp0).n < L.n, k0 = G && !up ? Math.max(0, (L.into - G.xp) / L.need) : up ? 0 : k;
  if (k0 > 0.001) {
    rr(c, bx, by, Math.max(bh, bw * k0), bh, bh / 2);
    c.fillStyle = PROG_COL;
    c.fill();
  }
  if (k - k0 > 0.001) {
    rr(c, bx + bw * k0, by, Math.max(bh, bw * (k - k0)), bh, bh / 2);
    c.fillStyle = '#ffd166';
    c.fill();
  }
  const u = nextTitle(L.n), t = `${L.into} / ${L.need} XP`, t2 = G && G.xp ? `+${G.xp} XP` : u ? `${u[1]}: nivel ${u[0]}` : '';
  c.fillStyle = '#a49fc8';
  fitFont(c, t, bw * 0.5, Math.round(h * 0.19), '600 %px ' + FB);
  c.fillText(t, bx, y + h * 0.8);
  if (t2) {
    c.textAlign = 'right';
    c.fillStyle = G && G.xp ? '#ffd166' : '#a49fc8';
    fitFont(c, t2, bw * 0.5, Math.round(h * 0.19), '700 %px ' + FB);
    c.fillText(t2, bx + bw, y + h * 0.8);
  }
}

/** Los últimos 7 días: minutos de cada uno en barras (hoy, en turquesa) y la raya de tu meta. */
export function drawWeek(c: Ctx, x: number, y: number, w: number, h: number): void {
  const D = dayStats(history(), Date.now(), num('weight') || 70), goal = num('goalMin'), mx = Math.max(goal, ...D.week.map((d) => d.v.time / 60)) || 1;
  const n = 7, gap = w * 0.025, bw = (w - gap * (n - 1)) / n, top = y + h * 0.32, base = y + h * 0.8;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillStyle = '#a49fc8';
  fitFont(c, 'Tu semana (minutos)', w, Math.round(h * 0.13), '600 %px ' + FB);
  c.fillText('Tu semana (minutos)', x, y + h * 0.08);
  D.week.forEach((d, i) => {
    const m = d.v.time / 60, bh = Math.max(m > 0 ? 3 : 0, ((base - top) * m) / mx), bx = x + i * (bw + gap), today = i === n - 1;
    rr(c, bx, top, bw, base - top, Math.min(8, bw / 3));
    c.fillStyle = 'rgba(255,255,255,0.05)';
    c.fill();
    if (bh) {
      rr(c, bx, base - bh, bw, bh, Math.min(8, bw / 3, bh / 2));
      c.fillStyle = today ? '#3cf0c6' : '#5ab8ff';
      c.fill();
    }
    c.textAlign = 'center';
    c.fillStyle = '#eeeaff';
    if (m >= 1) {
      fitFont(c, String(Math.round(m)), bw, Math.round(h * 0.12), '700 %px ' + FB);
      c.fillText(String(Math.round(m)), bx + bw / 2, base - bh - h * 0.07);
    }
    c.fillStyle = today ? '#3cf0c6' : '#a49fc8';
    const lab = today ? 'hoy' : WDAY[d.d.getDay()].slice(0, 2);
    fitFont(c, lab, bw + gap, Math.round(h * 0.12), '600 %px ' + FB);
    c.fillText(lab, bx + bw / 2, base + h * 0.1);
  });
  const gy = base - ((base - top) * goal) / mx;
  c.setLineDash([8, 6]);
  c.lineWidth = 2;
  c.strokeStyle = '#ff4fa3';
  c.beginPath();
  c.moveTo(x, gy);
  c.lineTo(x + w, gy);
  c.stroke();
  c.setLineDash([]);
}

/** Tu marca en una ronda (`name`): cuál es, cómo fue la última vez y tus últimas rondas iguales, con la raya de la marca. */
export function drawMark(c: Ctx, x: number, y: number, w: number, h: number, name: string, M: Mark | null, secs: boolean): void {
  const put = (t: string, px: number, py: number, max: number, size: number, font: string, col: string, al: CanvasTextAlign = 'left'): void => {
    fitFont(c, t, max, Math.round(size), font);
    c.textAlign = al;
    c.fillStyle = col;
    c.fillText(t, px, py);
  };
  const B6 = '600 %px ' + FB, soft = '#a49fc8', ink = '#eeeaff';
  c.textBaseline = 'middle';
  put(name, x, y + h * 0.08, w, h * 0.13, B6, soft);
  if (!M) {
    put('Aún sin marca: juégala una vez y aquí verás cómo mejoras', x, y + h * 0.5, w, h * 0.15, B6, ink);
    return;
  }
  // a la izquierda, la marca en grande y cómo vas
  const lw = w * 0.38;
  put(markNum(M.s, secs), x, y + h * 0.37, lw, h * 0.28, '%px ' + FD, '#ffd166');
  put(`tu marca, en ${secs ? 'segundos' : 'puntos'}`, x, y + h * 0.56, lw, h * 0.11, B6, soft);
  put(lastTxt(M, secs), x, y + h * 0.77, lw, h * 0.125, B6, ink);
  if (M.up) put(`Te has superado ${M.up === 1 ? 'una vez' : `${M.up} veces`}`, x, y + h * 0.93, lw, h * 0.11, B6, soft);
  // a la derecha, las últimas rondas (de más antigua a más nueva), con la raya de la marca
  const H = M.h, n = H.length, X0 = x + w * 0.46, X1 = x + w * 0.96, top = y + h * 0.36, base = y + h * 0.82;
  if (!n) return;
  const hi = Math.max(M.s, ...H), low = Math.min(...H), lo = Math.max(0, low - Math.max((hi - low) * 0.18, hi * 0.04)), at = (v: number): number => base - ((base - top) * (v - lo)) / Math.max(1e-6, hi - lo), px = (i: number): number => (n > 1 ? X0 + ((X1 - X0) * i) / (n - 1) : X1);
  c.fillStyle = 'rgba(255,255,255,0.14)';
  c.fillRect(X0 - h * 0.05, base + h * 0.05, X1 - X0 + h * 0.1, 1.5);
  put(n > 1 ? `tus últimas ${n} rondas` : 'tu primera ronda', (X0 + X1) / 2, y + h * 0.95, X1 - X0, h * 0.11, B6, soft, 'center');
  const my = at(M.s);
  c.setLineDash([9, 6]);
  c.lineWidth = 2;
  c.strokeStyle = '#ffd166';
  c.beginPath();
  c.moveTo(X0 - h * 0.05, my);
  c.lineTo(X1 + h * 0.05, my);
  c.stroke();
  c.setLineDash([]);
  put('tu marca', X0 - h * 0.05, my - h * 0.09, w * 0.2, h * 0.11, B6, ink);
  c.lineJoin = c.lineCap = 'round';
  c.lineWidth = 4;
  c.strokeStyle = '#5ab8ff';
  c.beginPath();
  H.forEach((v, i) => (i ? c.lineTo(px(i), at(v)) : c.moveTo(px(i), at(v))));
  c.stroke();
  // (cada ronda, su punto, con un aro del fondo; la última, más grande: cómo fue ya lo dice el texto de la izquierda)
  H.forEach((v, i) => {
    const last = i === n - 1, r = h * (last ? 0.05 : 0.032);
    c.beginPath();
    c.arc(px(i), at(v), r + 2.5, 0, TAU);
    c.fillStyle = comicOn() ? '#3a2d5c' : '#22262f';
    c.fill();
    c.beginPath();
    c.arc(px(i), at(v), r, 0, TAU);
    c.fillStyle = last ? '#3cf0c6' : '#5ab8ff';
    c.fill();
  });
}

/** Una llama (la racha). */
export function drawFlame(c: Ctx, x: number, y: number, s: number): void {
  const g = c.createLinearGradient(x, y - s, x, y + s);
  g.addColorStop(0, '#ffd166');
  g.addColorStop(1, '#ff4a2a');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x, y - s);
  c.bezierCurveTo(x + s * 0.9, y - s * 0.2, x + s * 0.7, y + s, x, y + s);
  c.bezierCurveTo(x - s * 0.7, y + s, x - s * 0.9, y - s * 0.1, x - s * 0.2, y - s * 0.45);
  c.bezierCurveTo(x - s * 0.1, y - s * 0.2, x + s * 0.1, y - s * 0.6, x, y - s);
  c.fill();
}

/** Un cofre (abierto o cerrado). */
export function drawChest(c: Ctx, x: number, y: number, s: number, open: boolean): void {
  c.fillStyle = '#7a4318';
  rr(c, x - s, y - s * 0.2, s * 2, s * 1.1, s * 0.12);
  c.fill();
  c.fillStyle = '#ffd166';
  c.fillRect(x - s * 0.55, y - s * 0.2, s * 0.18, s * 1.1);
  c.fillRect(x + s * 0.37, y - s * 0.2, s * 0.18, s * 1.1);
  if (open) {
    c.fillStyle = '#1a0d04';
    c.fillRect(x - s * 0.9, y - s * 0.3, s * 1.8, s * 0.2);
    c.fillStyle = '#ffd166';
    c.beginPath();
    c.arc(x, y - s * 0.3, s * 0.55, Math.PI, 0);
    c.fill();
    c.fillStyle = '#9a5622';
    rr(c, x - s, y - s * 1.25, s * 2, s * 0.45, s * 0.12);
    c.fill();
  } else {
    c.fillStyle = '#9a5622';
    rr(c, x - s, y - s * 0.75, s * 2, s * 0.6, s * 0.25);
    c.fill();
    c.fillStyle = '#ffd166';
    c.fillRect(x - s * 0.12, y - s * 0.35, s * 0.24, s * 0.3);
  }
}

// el fondo de cada región, según su entorno (arriba y abajo del degradado)
const CAMP_BG: Record<string, [string, string]> = { arena: ['#3a2f2a', '#1c1a22'], nature: ['#28503a', '#13241c'], island: ['#2a6f86', '#d9b979'] };

/** El mapa de una región de la campaña (la del modo y el ejercicio que juegas): un camino con sus cinco niveles (el del
 * jefe, más grande y con corona), sus estrellas, el siguiente por jugar en turquesa y el elegido (sel) rodeado. */
export function drawCampMap(c: Ctx, x: number, y: number, w: number, h: number, reg: number, sel: number): void {
  const K = career(), id = campId(settings.mode, settings.exercise), C = K.campOf(id), bg = CAMP_BG[CAMP_REG[reg][1]] || CAMP_BG.arena;
  const g = c.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, bg[0]);
  g.addColorStop(1, bg[1]);
  rr(c, x, y, w, h, 18);
  c.fillStyle = g;
  c.fill();
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  const tt = `${reg + 1}. ${CAMP_REG[reg][0]} · ${RANKS[reg][1]}`;
  fitFont(c, tt, w * 0.7, Math.round(h * 0.11), '700 %px ' + FB);
  c.fillText(tt, x + 16, y + h * 0.12);
  c.textAlign = 'right';
  c.fillStyle = '#ffd166';
  const st = `${K.campStars(id)} / ${CAMP_N * 3} estrellas`;
  fitFont(c, st, w * 0.28, Math.round(h * 0.09), '700 %px ' + FB);
  c.fillText(st, x + w - 16, y + h * 0.12);
  const pts = [0, 1, 2, 3, 4].map((i): [number, number] => [x + w * (0.1 + i * 0.2), y + h * (i % 2 ? 0.45 : 0.6)]);
  c.lineWidth = Math.max(4, h * 0.04);
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.setLineDash([12, 10]);
  c.beginPath();
  pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
  c.stroke();
  c.setLineDash([]);
  pts.forEach(([px, py], i) => {
    const lv = reg * 5 + i + 1, boss = i === 4, R = h * (boss ? 0.15 : 0.12), open = lv <= C.at, st = C.stars[lv] || 0, next = lv === C.at;
    if (lv === sel) {
      c.beginPath();
      c.arc(px, py, R * 1.35, 0, TAU);
      c.lineWidth = Math.max(3, R * 0.15);
      c.strokeStyle = '#ffffff';
      c.stroke();
    }
    c.beginPath();
    c.arc(px, py, R, 0, TAU);
    c.fillStyle = !open ? 'rgba(0,0,0,0.55)' : next ? '#3cf0c6' : st ? '#ffd166' : '#eeeaff';
    c.fill();
    c.lineWidth = Math.max(2, R * 0.1);
    c.strokeStyle = 'rgba(0,0,0,0.5)';
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = open ? '#1a1030' : 'rgba(255,255,255,0.4)';
    fitFont(c, String(lv), R * 1.4, Math.round(R * 0.95), '%px ' + FD);
    c.fillText(String(lv), px, py + R * 0.05);
    if (boss) {
      // la corona del jefe
      c.fillStyle = open ? '#ff4a6a' : 'rgba(255,74,106,0.4)';
      c.beginPath();
      c.moveTo(px - R * 0.7, py - R * 0.95);
      c.lineTo(px - R * 0.7, py - R * 1.45);
      c.lineTo(px - R * 0.35, py - R * 1.15);
      c.lineTo(px, py - R * 1.55);
      c.lineTo(px + R * 0.35, py - R * 1.15);
      c.lineTo(px + R * 0.7, py - R * 1.45);
      c.lineTo(px + R * 0.7, py - R * 0.95);
      c.closePath();
      c.fill();
    }
    for (let k = 0; k < 3; k++) drawStar(c, px + (k - 1) * R * 0.75, py + R * 1.45, R * 0.32, k < st);
  });
}

/** Dónde va el cofre en la columna «HOY» (una tecla de verdad, encima del dibujo), en partes de su alto: su centro y su altura. */
export const HOY_CHEST = { y: 0.555, h: 0.19 };

/** La columna «HOY»: el anillo de la meta con los minutos, el hueco del cofre, la racha con los descansos que quedan y el nivel.
 * Pinta el lienzo entero (W × H), que antes se borra. */
export function drawHoy(c: Ctx, W: number, H: number): void {
  const K = career(), B = K.chest(), P = progressNow(), L = K.lvlOf(), pad = W * 0.07, met = B.k >= 1;
  c.clearRect(0, 0, W, H);
  rr(c, 6, 6, W - 12, H - 12, W * 0.05);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(42,31,69,0.97)');
  g.addColorStop(1, 'rgba(24,18,44,0.97)');
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 7;
  c.strokeStyle = '#3cf0c6';
  c.stroke();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  fitFont(c, 'HOY', W - pad * 2, Math.round(H * 0.07), '%px ' + FD);
  glowText(c, 'HOY', W / 2, H * 0.07, '#ffd166', 14);
  // el anillo de la meta: se va llenando con los minutos de hoy
  const cx = W / 2, cy = H * 0.275, R = H * 0.135, lw = H * 0.034;
  c.lineCap = 'round';
  c.lineWidth = lw;
  c.strokeStyle = 'rgba(255,255,255,0.1)';
  c.beginPath();
  c.arc(cx, cy, R, 0, TAU);
  c.stroke();
  if (B.k > 0.005) {
    const r = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    r.addColorStop(0, '#3cf0c6');
    r.addColorStop(1, met ? '#ffd166' : '#5ab8ff');
    c.strokeStyle = r;
    c.beginPath();
    c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * B.k);
    c.stroke();
  }
  c.fillStyle = '#ffffff';
  fitFont(c, String(B.mins), R * 1.3, Math.round(R * 0.8), '%px ' + FD);
  c.fillText(String(B.mins), cx, cy - R * 0.14);
  const goal = `de ${B.goal} min`;
  c.fillStyle = met ? '#3cf0c6' : '#a49fc8';
  fitFont(c, goal, R * 1.4, Math.round(R * 0.29), '700 %px ' + FB);
  c.fillText(goal, cx, cy + R * 0.44);
  // la racha y el nivel, cada uno en su renglón, con su icono
  const s = H * 0.04, tx = pad + s * 2.7, tw = W - pad - tx;
  const line = (tt: string, yy: number, px: number, col: string, wt = 700): void => {
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = col;
    fitFont(c, tt, tw, Math.round(px), `${wt} %px ` + FB);
    c.fillText(tt, tx, yy);
  };
  let y = H * 0.745;
  drawFlame(c, pad + s, y, s);
  line(P.streak ? `Racha: ${daysTxt(P.streak)}` : 'Sin racha todavía', y - H * 0.02, H * 0.046, '#ffb36b');
  line(restsTxt(P), y + H * 0.027, H * 0.031, '#c9c3e6', 600);
  y = H * 0.885;
  drawLvlBadge(c, pad + s, y, s * 1.1, L.n);
  line(`Nivel ${L.n} · ${K.titleOf(L.n)}`, y - H * 0.022, H * 0.038, '#eeeaff');
  const bh = H * 0.018, by = y + H * 0.02;
  rr(c, tx, by, tw, bh, bh / 2);
  c.fillStyle = 'rgba(128,128,128,0.35)';
  c.fill();
  if (L.into) {
    rr(c, tx, by, Math.max(bh, (tw * L.into) / L.need), bh, bh / 2);
    c.fillStyle = PROG_COL;
    c.fill();
  }
}

/** Lo que dice el cofre: [lo grande, lo pequeño]. */
export const chestTxt = (B: ChestState): [string, string] =>
  B.state === 'ready' ? ['¡ÁBRELO!', 'Tu cofre te espera'] : B.state === 'open' ? ['Abierto', 'Mañana, otro'] : [`Faltan ${B.left} min`, 'para abrir el cofre'];

/** La tecla del cofre en la columna «HOY» (W × H, la tecla entera; tc, el color de la letra). */
export function drawChestKey(c: Ctx, W: number, H: number, tc: string, B: ChestState): void {
  const [big, small] = chestTxt(B), s = H * 0.27, tx = H * 0.98, tw = W - tx - H * 0.1;
  c.save();
  if (B.state === 'wait') c.globalAlpha = 0.75;
  drawChest(c, H * 0.52, B.state === 'open' ? H * 0.58 : H * 0.48, s, B.state === 'open');
  c.restore();
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillStyle = tc;
  if (B.state === 'ready') fitFont(c, big, tw, Math.round(H * 0.32), '%px ' + FD);
  else fitFont(c, big, tw, Math.round(H * 0.3), '800 %px ' + FB);
  c.fillText(big, tx, H * 0.4);
  fitFont(c, small, tw, Math.round(H * 0.18), '600 %px ' + FB);
  c.fillText(small, tx, H * 0.7);
}
