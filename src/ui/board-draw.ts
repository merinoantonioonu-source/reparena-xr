/**
 * El marcador pintado como en RepArena (src/60_ui.js: drawBoard, boardFrame, boardFuse, boardSay, boardTimes; diseño C
 * elegido por el usuario), en un lienzo de 1024 × 456 px (el panel mide 64 × 28,5 cm y se agranda al colocarlo). Antes era un
 * panel de UIKit, que colocaba el texto a su manera y lo dejaba salirse; aquí cada texto se encoge hasta caber.
 *  - Arriba: la oleada en puntos (con muchas, «3/12»), los puntos (en el relámpago, ×2, y el borde es una mecha que se
 *    consume) y las vidas; debajo, lo que llevas entrenando y, discreta, la hora (y tu pulso, si hay pulsómetro).
 *  - A la izquierda, el rosco doble (src/ui/board-ring.ts); a la derecha, un solo hueco para lo que pasa ahora y sus líneas (en una,
 *    o detrás de ella, cómo vas frente a tu marca, en su color).
 *  - Abajo a la derecha, tu rango con su escudo.
 * Solo dibuja: el juego le da lo que tiene que enseñar.
 */
import { FB, FD, fitFont, rr } from './canvas-kit.js';
import { glowText } from './ra/career-draw.js';
import { drawRank } from './ra/kit.js';
import { thou } from '../core/marks.js';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const BC = { teal: '#3cf0c6', pink: '#ff4fa3', gold: '#ffd166', lil: '#a49fc8', ink: '#eeeaff' };
/** El lienzo del marcador (los de RepArena: 1024 de ancho y la proporción del panel). */
export const BOARD_PX = 1024;

/** Lo que enseña el marcador. */
export interface BoardView {
  /** En plena ronda (si no, la portada: REPARENA, el modo y el ejercicio, y qué hacer). */
  playing: boolean;
  comic: boolean;
  /** Las oleadas (0: sin fin), la de ahora (0, 1, 2…) y si está en el descanso. */
  waves: number;
  wave: number;
  resting: boolean;
  score: number;
  /** El relámpago (×2) y lo que le queda (0-1). */
  rush: boolean;
  rushLeft: number;
  /** El color de la mecha (vacío, dorada): roja en la fiebre de Arcos. */
  rushCol?: string;
  /** Las vidas (0: sin fin) y las que quedan. */
  lives: number;
  livesLeft: number;
  /** Lo que llevas entrenando («12:34»), la hora y tu pulso (con su color), si lo hay. */
  train: string;
  clock: string;
  hr: { bpm: number; col: string } | null;
  /** El rosco doble, ya pintado (un lienzo cuadrado). */
  ring: HTMLCanvasElement | null;
  /** Lo que pasa ahora (grande) y sus líneas; la primera, dorada si sube la dificultad. */
  msg: string;
  msgCol: string;
  lines: string[];
  line0Gold: boolean;
  /** Cómo vas frente a tu marca: en qué línea (sola o, si la línea ya dice algo, detrás), el texto y su color. */
  race?: { at: number; text: string; col: string } | null;
  /** Tu rango (nombre e índice, 0-6). */
  rank: string;
  rankIdx: number;
}

// el fondo: en cómic, violeta con trama de puntos, borde grueso de tinta y un filo claro; si no, oscuro con brillos
function frame(c: Ctx, W: number, H: number, comic: boolean): void {
  if (comic) {
    c.fillStyle = '#3a2d5c';
    rr(c, 0, 0, W, H, 30);
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.08)';
    for (let y = 10, r = 0; y < H; y += 16, r++)
      for (let x = (r % 2) * 8 + 10; x < W; x += 16) {
        c.beginPath();
        c.arc(x, y, 3, 0, TAU);
        c.fill();
      }
    c.restore();
    rr(c, 8, 8, W - 16, H - 16, 26);
    c.lineWidth = 14;
    c.strokeStyle = '#140c1a';
    c.stroke();
    rr(c, 20, 20, W - 40, H - 40, 18);
    c.lineWidth = 4;
    c.strokeStyle = '#fff4e0';
    c.stroke();
    return;
  }
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1b1338');
  g.addColorStop(0.55, '#0d0a20');
  g.addColorStop(1, '#190b27');
  c.fillStyle = g;
  rr(c, 0, 0, W, H, 30);
  c.fill();
  const e = c.createLinearGradient(0, 0, W, 0);
  e.addColorStop(0, BC.teal);
  e.addColorStop(1, BC.pink);
  c.strokeStyle = e;
  c.lineWidth = 4;
  rr(c, 8, 8, W - 16, H - 16, 26);
  c.stroke();
}

// el relámpago (y la fiebre de Arcos): el borde es una mecha que se consume (RepArena: boardFuse)
function fuse(c: Ctx, W: number, H: number, k: number, comic: boolean, col: string): void {
  const m = 8, w = W - 2 * m, h = H - 2 * m, per = 2 * (w + h), s = per * Math.max(0, Math.min(1, k));
  c.save();
  c.lineWidth = 10;
  c.strokeStyle = col;
  c.globalAlpha = 0.18;
  rr(c, m, m, w, h, 26);
  c.stroke();
  c.globalAlpha = 1;
  c.setLineDash([s, per]);
  if (!comic) {
    c.shadowColor = col;
    c.shadowBlur = 18;
  }
  rr(c, m, m, w, h, 26);
  c.stroke();
  c.setLineDash([]);
  let px: number, py: number;
  if (s < w) [px, py] = [m + s, m];
  else if (s < w + h) [px, py] = [m + w, m + s - w];
  else if (s < 2 * w + h) [px, py] = [m + w - (s - w - h), m + h];
  else [px, py] = [m, m + h - (s - 2 * w - h)];
  c.shadowColor = '#ffffff';
  c.shadowBlur = 22;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(px, py, 9, 0, TAU);
  c.fill();
  c.restore();
}

// una frase grande a la derecha (o centrada, en la portada); si no cabe a buen tamaño, en dos líneas (RepArena: boardSay)
function say(c: Ctx, t: string, col: string, x: number, y: number, maxW: number, size: number, two?: [number, number], align: CanvasTextAlign = 'right'): void {
  c.textAlign = align;
  c.textBaseline = 'middle';
  if (!wraps(c, t, maxW, size)) {
    fitFont(c, t, maxW, size, '%px ' + FD);
    glowText(c, t, x, y, col, 12);
    return;
  }
  // (en dos líneas, dentro de su hueco —`two`, de arriba abajo—: se pisaban con las líneas de debajo)
  const max = Math.min(size, 72, two ? (two[1] - two[0]) / 2.08 : 72);
  if (two) y = (two[0] + two[1]) / 2;
  const [l1, l2] = halves(t), f2 = Math.min(fitFont(c, l1, maxW, max, '%px ' + FD), fitFont(c, l2, maxW, max, '%px ' + FD));
  c.font = `${f2}px ${FD}`;
  const g = two ? 0.52 : 0.58;
  glowText(c, l1, x, y - f2 * g, col, 12);
  glowText(c, l2, x, y + f2 * g, col, 12);
}
/** Una frase, partida en dos: por un « · » que caiga cerca del medio (que entonces sobra) o por el espacio más al medio; nunca «+4» en una
 * línea y «%» en la otra. */
export function halves(t: string): [string, string] {
  let out: [string, string] = [t, ''], best = Infinity;
  for (const m of t.matchAll(/ · | (?![%·])/g)) {
    const i = m.index ?? 0, n = m[0].length, d = Math.abs(i + n / 2 - t.length / 2) * (n > 1 ? 0.3 : 1);
    if (d < best) {
      best = d;
      out = [t.slice(0, i), t.slice(i + n)];
    }
  }
  return out;
}
/** ¿Hacen falta dos líneas para que la frase se lea a buen tamaño? */
function wraps(c: Ctx, t: string, maxW: number, size: number): boolean {
  return t.indexOf(' ') >= 0 && fitFont(c, t, maxW, size, '%px ' + FD) < 56;
}
/** Dónde va la primera de las `n` líneas bajo la frase grande: si la frase ocupa dos, lo más abajo que quepan. */
export function linesTop(n: number, msg: boolean, two: boolean): number {
  return !msg ? 214 : two ? 354 - (n - 1) * 46 : 262;
}

function stopwatch(c: Ctx, x: number, y: number, r: number, col: string): void {
  c.strokeStyle = col;
  c.fillStyle = col;
  c.lineWidth = r * 0.22;
  c.beginPath();
  c.arc(x, y + r * 0.1, r * 0.82, 0, TAU);
  c.stroke();
  c.fillRect(x - r * 0.2, y - r * 1.1, r * 0.4, r * 0.25);
  c.beginPath();
  c.moveTo(x, y + r * 0.1);
  c.lineTo(x + r * 0.35, y - r * 0.35);
  c.stroke();
}
function clockIcon(c: Ctx, x: number, y: number, r: number, col: string): void {
  c.strokeStyle = col;
  c.lineWidth = r * 0.22;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
  c.beginPath();
  c.moveTo(x, y - r * 0.6);
  c.lineTo(x, y);
  c.lineTo(x + r * 0.45, y + r * 0.2);
  c.stroke();
}
// bajo los puntos: lo que llevas entrenando y, discreta, la hora (RepArena: boardTimes)
function times(c: Ctx, cx: number, cy: number, t: string, k: string): void {
  c.textBaseline = 'middle';
  c.font = '700 40px ' + FB;
  const tw = c.measureText(t).width;
  c.font = '500 30px ' + FB;
  const kw = c.measureText(k).width, gap = 34, ic = 30, w = ic + 8 + tw + gap + ic * 0.8 + 6 + kw;
  let x = cx - w / 2;
  stopwatch(c, x + ic / 2, cy, ic * 0.5, BC.teal);
  x += ic + 8;
  c.textAlign = 'left';
  c.font = '700 40px ' + FB;
  c.fillStyle = BC.ink;
  c.fillText(t, x, cy + 2);
  x += tw + gap;
  clockIcon(c, x + ic * 0.4, cy, ic * 0.38, BC.lil);
  x += ic * 0.8 + 6;
  c.font = '500 30px ' + FB;
  c.fillStyle = BC.lil;
  c.fillText(k, x, cy + 2);
}

/** Pinta el marcador entero. */
export function drawBoard(c: Ctx, W: number, H: number, v: BoardView): void {
  c.clearRect(0, 0, W, H);
  frame(c, W, H, v.comic);
  c.textBaseline = 'middle';
  const RX = W - 44;
  if (!v.playing) {
    // la portada (RepArena: fuera de la ronda)
    c.textAlign = 'center';
    c.font = `90px ${FD}`;
    glowText(c, 'REPARENA', W / 2, 90, BC.pink, 22);
    c.fillStyle = BC.ink;
    const l0 = v.lines[0] ?? '';
    fitFont(c, l0, W - 120, 40, '500 %px ' + FB);
    c.fillText(l0, W / 2, 172);
    say(c, v.msg, v.msgCol, W / 2, 262, Math.min(W - 120, 600), 64, undefined, 'center');
    c.fillStyle = BC.lil;
    for (let i = 1; i < v.lines.length; i++) {
      if (!v.lines[i]) continue;
      fitFont(c, v.lines[i], W - 120, 30, '500 %px ' + FB);
      c.fillText(v.lines[i], W / 2, 330 + (i - 1) * 40);
    }
    c.textAlign = 'right';
    c.font = '500 30px ' + FB;
    clockIcon(c, RX - c.measureText(v.clock).width - 26, 420, 11, BC.lil);
    c.fillStyle = BC.lil;
    c.fillText(v.clock, RX, 422);
    return;
  }
  if (v.rush) fuse(c, W, H, v.rushLeft, v.comic, v.rushCol || BC.gold);
  // arriba: la oleada en puntos (o «3/12»), los puntos y las vidas
  const N = v.waves, wi = Math.max(0, v.wave - 1);
  c.textAlign = 'left';
  if (N > 0 && N <= 10) {
    for (let i = 0; i < N; i++) {
      const cx = 44 + i * 40, done = i < wi || (i === wi && v.resting);
      c.beginPath();
      c.arc(cx, 54, 13, 0, TAU);
      if (done) {
        c.fillStyle = BC.teal;
        c.fill();
      } else if (i === wi && v.wave) {
        c.lineWidth = 5;
        c.strokeStyle = BC.teal;
        c.stroke();
        c.beginPath();
        c.arc(cx, 54, 6, 0, TAU);
        c.fillStyle = BC.teal;
        c.fill();
      } else {
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.fill();
      }
    }
  } else {
    const t = N ? `${Math.min(Math.max(1, v.wave), N)}/${N}` : String(Math.max(1, v.wave));
    c.font = `48px ${FD}`;
    c.fillStyle = BC.teal;
    c.fillText('◉ ' + t, 32, 56);
  }
  c.textAlign = 'center';
  c.font = `60px ${FD}`;
  const sc = thou(v.score);
  fitFont(c, sc, 300, 60, '%px ' + FD);
  glowText(c, sc, W / 2 + 40, 56, v.rush ? '#ffffff' : BC.gold, 16);
  if (v.rush) {
    c.textAlign = 'left';
    const sw = c.measureText(sc).width;
    c.font = `48px ${FD}`;
    glowText(c, '×2', W / 2 + 40 + sw / 2 + 22, 56, BC.gold, 14);
  }
  c.textAlign = 'right';
  if (!v.lives) {
    c.font = `52px ${FD}`;
    c.fillStyle = BC.teal;
    c.fillText('∞', RX + 4, 56);
  } else if (v.lives <= 8) {
    let s = '';
    for (let i = 0; i < v.lives; i++) s += i < v.livesLeft ? '♥' : '♡';
    fitFont(c, s, 280, 56, '%px ' + FB);
    glowText(c, s, RX + 4, 56, BC.pink, 10);
  } else {
    c.font = `52px ${FD}`;
    c.fillStyle = BC.pink;
    c.fillText(`♥ ${v.livesLeft}`, RX + 4, 56);
  }
  // tu pulso, a la derecha bajo las vidas
  if (v.hr) {
    const t = String(v.hr.bpm);
    c.save();
    c.textAlign = 'right';
    c.font = `46px ${FD}`;
    glowText(c, t, RX + 4, 118, v.hr.col, 10);
    const tw = c.measureText(t).width;
    c.translate(RX + 4 - tw - 34, 118);
    c.font = `40px ${FB}`;
    c.textAlign = 'center';
    glowText(c, '♥', 0, 2, v.hr.col, 12);
    c.restore();
  }
  times(c, W / 2 + 40, 118, v.train, v.clock);
  // a la izquierda, el rosco doble (con tus repeticiones en medio)
  if (v.ring) {
    const S = 345; // (el rosco de RepArena: 140 px de radio; en su lienzo, 104 de 256)
    c.drawImage(v.ring, 196 - S / 2, 272 - S / 2, S, S);
  }
  // a la derecha, un solo hueco para lo que pasa ahora, y sus líneas
  const at = v.race?.at ?? -1, lines = v.lines.map((t, i) => ({ t, race: i === at, col: i === 0 && v.line0Gold ? BC.gold : BC.ink })).filter((l) => l.t || l.race);
  const size = lines.length ? 72 : 84, two = !!v.msg && lines.length > 0 && wraps(c, v.msg, 560, size), y0 = linesTop(lines.length, !!v.msg, two);
  if (v.msg) say(c, v.msg, v.msgCol, RX, lines.length ? 196 : 250, 560, size, two ? [141, y0 - 23] : undefined);
  lines.forEach((l, i) => {
    const y = y0 + i * 46, r = l.race ? v.race!.text : '', head = l.t && r ? l.t + ' · ' : l.t;
    c.textAlign = 'right';
    fitFont(c, head + r, 560, 40, '600 %px ' + FB);
    if (r) {
      c.fillStyle = v.race!.col;
      c.fillText(r, RX, y);
    }
    c.fillStyle = l.col;
    if (head) c.fillText(head, RX - (r ? c.measureText(r).width : 0), y);
  });
  // abajo a la derecha, el rango: su nombre y su galón
  c.textAlign = 'right';
  fitFont(c, v.rank, 300, 50, '%px ' + FD);
  const tw = c.measureText(v.rank).width;
  glowText(c, v.rank, RX, 404, BC.gold, 8);
  drawRank(c, v.rankIdx, RX - tw - 46, 406, 64, BC.gold); // (sin rozar la última línea)
}
