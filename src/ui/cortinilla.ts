/**
 * Las cortinillas de cada ejercicio (estilo «Modelo 2» del usuario, el holograma): la pantalla grande de antes de cada ronda (la enseña
 * view-panels.ts). El dibujo (`public/cortinillas/<dibujo>.webp`, hecho por tests/cortinillas-xr.mjs) trae solo el fondo, las viñetas y
 * las figuras, **sin una sola letra**: el nombre, los pasos, cómo se carga, el aparato y los números de la ronda los escribe el juego
 * aquí encima (cortinilla-textos.ts), siempre con lo que tienes puesto, con la misma letra y a un tamaño que se lee en las gafas
 * (1600 px en 62°: unos 26 por grado; nada baja de 30 px). Son quietas. Si el dibujo no ha cargado, la carátula del duelo de siempre.
 */
import { exDrawn } from '../core/catalog.js';
import { FB, FD, fitFont, rr } from './canvas-kit.js';
import type { Cort, CortKind, CortLink } from './cortinilla-textos.js';

/** Lo que mide la cortinilla (px). */
export const CORT_W = 1600, CORT_H = 900;
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const M = 40, GAP = 36, TOP = 146, HIGH = 560;
/** El pie de cada viñeta, donde van el número, el gesto y lo que consigues (px de alto). */
export const CORT_CAP = 132;
/** Las viñetas de cada reparto (las mismas para quien pinta el dibujo). `n`: cuántas se usan de las tres (con menos, centradas). */
export function cortCards(kind: CortKind, n = 3): Box[] {
  const all = CORT_W - M * 2, w = kind === 'trio' ? Array.from({ length: n }, () => (all - GAP * 2) / 3) : kind === 'par' ? [(all - GAP) / 2, (all - GAP) / 2] : [560, all - GAP - 560];
  let x = (CORT_W - w.reduce((t, v) => t + v, 0) - GAP * (w.length - 1)) / 2;
  return w.map((v) => {
    const b = { x, y: TOP, w: v, h: HIGH };
    x += v + GAP;
    return b;
  });
}
/** Las hojas con movimientos a elegir (los de Toques) llevan debajo del fondo sus viñetas, de tres en tres: dónde está la i. */
export function cortSlot(i: number): Box {
  const b = cortCards('trio')[i % 3];
  return { ...b, y: CORT_H + 8 + Math.floor(i / 3) * (HIGH + 8) };
}
/** El alto de una hoja de `n` viñetas. */
export const cortTall = (n: number): number => CORT_H + Math.ceil(n / 3) * (HIGH + 8) + 8;

/** La dirección del dibujo de una cortinilla. */
export const cortUrl = (art: string, base = '/'): string => `${base}cortinillas/${art}.webp`;

/** La de la ficha del ejercicio en el menú: su figura sola, en grande (`public/cortinillas/fichas`); null si ese ejercicio no está en ese modo. */
export const fichaUrl = (mode: string, ex: string, base = '/'): string | null => (exDrawn(mode, ex) ? `${base}cortinillas/fichas/${mode}-${ex}.webp` : null);

/** Los números de la ronda. */
export interface CortRound {
  /** Sin partes ni final (el taichí y el vuelo libre sobre el mapa): cómo se llama. */
  free?: string;
  /** Cómo se llaman sus partes («Oleadas»; en la Travesía, «Tramos»), cuántas son (0, sin fin) y si es al fallo. */
  parts: string;
  waves: number;
  toFail: boolean;
  /** Lo que pide cada una: «Repeticiones», «Segundos» colgado, «Metros» hasta el cofre… (vacío, nada). */
  unit: string;
  need: (i: number) => number;
  /** Las vidas (0, infinitas; null, si ahí no se pierden). */
  lives: number | null;
}
/** Los números de la ronda, cada uno con su nombre. */
export function cortFacts(o: CortRound): [string, string][] {
  if (o.free) return [[o.free, 'A TU RITMO']];
  const n = o.toFail ? 0 : o.waves, out: [string, string][] = [[o.parts, o.toFail ? 'AL FALLO' : n ? String(n) : 'SIN FIN']];
  if (o.unit) {
    const a = o.need(0), z = o.need(n ? n - 1 : 1);
    out.push([o.unit, a === z ? String(a) : n ? `${a} a ${z}` : `${a}, ${z}…`]);
  }
  if (o.lives !== null) out.push(['Vidas', o.lives ? String(o.lives) : '∞']); // (como en el marcador)
  return out;
}

/** Las imágenes ya pedidas (solo la de ahora y las dos de antes: grandes en memoria) y cuándo. */
const IMGS = new Map<string, { im: HTMLImageElement; t: number }>();
/** Lo que tarda en volver a pedirse una que no llegó (ms): la wifi de las gafas va y viene. */
const RETRY = 15000;

/** La imagen de esa dirección: ya cargada, `undefined` si aún llega (la pide) o null si no ha podido ser. */
export function cortImage(url: string, now = performance.now()): HTMLImageElement | null | undefined {
  let e = IMGS.get(url);
  if (!e || (e.im.complete && !e.im.naturalWidth && now - e.t > RETRY)) {
    if (typeof Image === 'undefined') return null;
    if (!e && IMGS.size >= 3) IMGS.delete(IMGS.keys().next().value as string);
    e = { im: new Image(), t: now };
    e.im.decoding = 'async';
    e.im.src = url;
    IMGS.set(url, e);
  }
  const { im } = e;
  return !im.complete ? undefined : im.naturalWidth > 0 ? im : null;
}

/** Lo que se escribe encima del dibujo. */
export interface CortText {
  cort: Cort;
  /** El nombre del ejercicio, el del modo y su color. */
  name: string;
  mode: string;
  col: string;
  /** La dificultad y los números de la ronda. */
  rank: string;
  facts: [string, string][];
  /** Tu marca en esta ronda, la que hay que batir ('' o sin ella: la estrenas). */
  mark?: string;
}

const INK = '#ffffff', SOFT = '#c4ecff', TEAL = '#3cf0c6', DARK = '#04121f', GOLD = '#ffd166', RIM = 'rgba(152,238,255,0.88)';
/** Los colores de la carga ×2, ×3 y ×4: los de la bola del juego (POW_COL, src/combat/fx.ts). */
const POW: [string, string][] = [['×2', '#ffd166'], ['×3', '#ff8a2a'], ['×4', '#ff3cf0']];

/** Pinta la cortinilla (W×H, 16:9): el dibujo y, encima, sus textos. */
export function cortDraw(c: CanvasRenderingContext2D, W: number, H: number, img: CanvasImageSource, T: CortText): void {
  const B = cortCards(T.cort.kind, T.cort.steps.length), links: CortLink[] = B.slice(1).map((_, i) => T.cort.links?.[i] ?? '>');
  c.save();
  c.clearRect(0, 0, W, H);
  c.scale(W / CORT_W, H / CORT_H);
  c.drawImage(img, 0, 0, CORT_W, CORT_H, 0, 0, CORT_W, CORT_H);
  c.textBaseline = 'middle';
  c.lineCap = c.lineJoin = 'round';
  // (con los movimientos a elegir, cada viñeta sale de la hoja a su sitio)
  T.cort.cards?.forEach((k, i) => {
    const b = B[i], s = cortSlot(k);
    c.save();
    rr(c, b.x, b.y, b.w, b.h, 30);
    c.clip();
    c.drawImage(img, s.x, s.y, s.w, s.h, b.x, b.y, b.w, b.h);
    c.restore();
    c.save();
    c.shadowColor = 'rgba(60,220,255,0.8)';
    c.shadowBlur = 12;
    c.strokeStyle = RIM;
    c.lineWidth = 3;
    rr(c, b.x, b.y, b.w, b.h, 30);
    c.stroke();
    c.restore();
  });
  const { cort } = T, put = (t: string, x: number, y: number, max: number, size: number, font: string, col: string, al: CanvasTextAlign = 'left'): number => {
    const s = fitFont(c, t, max, size, font);
    c.font = font.replace('%', String(s));
    c.fillStyle = col;
    c.textAlign = al;
    c.fillText(t, x, y + s * 0.05);
    return c.measureText(t).width;
  };
  const BUN = `%px ${FD}`, RUB = `500 %px ${FB}`, BOLD = `700 %px ${FB}`;
  // el nombre: el modo, en su color, el ejercicio en grande y, a la derecha, la dificultad
  c.font = BUN.replace('%', '34');
  const mw = c.measureText(T.mode.toUpperCase()).width + 52, rk = T.rank.toUpperCase(), rw = c.measureText(rk).width + 96, cy = 80;
  rr(c, M, cy - 32, mw, 64, 18);
  c.fillStyle = T.col;
  c.fill();
  put(T.mode.toUpperCase(), M + mw / 2, cy + 1, mw - 40, 34, BUN, DARK, 'center');
  rr(c, CORT_W - M - rw, cy - 32, rw, 64, 32);
  c.fillStyle = 'rgba(8,30,48,0.85)';
  c.fill();
  c.lineWidth = 2.5;
  c.strokeStyle = 'rgba(140,235,255,0.6)';
  c.stroke();
  c.lineWidth = 5; // (el galón)
  c.strokeStyle = GOLD;
  for (const d of [-9, 5]) {
    c.beginPath();
    c.moveTo(CORT_W - M - rw + 26, cy + d + 9);
    c.lineTo(CORT_W - M - rw + 41, cy + d - 3);
    c.lineTo(CORT_W - M - rw + 56, cy + d + 9);
    c.stroke();
  }
  put(rk, CORT_W - M - 28, cy + 1, rw - 90, 34, BUN, INK, 'right');
  c.shadowColor = 'rgba(60,240,198,0.55)';
  c.shadowBlur = 18;
  put(T.name.toUpperCase(), M + mw + 28, cy + 2, CORT_W - M * 2 - mw - rw - 60, 66, BUN, INK);
  c.shadowBlur = 0;
  // cada momento: el gesto y lo que consigues; con su número, si van seguidos
  B.forEach((b, i) => {
    const s = cort.steps[i], y = b.y + b.h - CORT_CAP, r = 34, num = links[i] === '>' || links[i - 1] === '>', tx = b.x + (num ? 48 + r * 2 : 34), tw = b.x + b.w - tx - 18;
    if (num) {
      c.beginPath();
      c.arc(b.x + 26 + r, y + CORT_CAP / 2, r, 0, Math.PI * 2);
      c.fillStyle = TEAL;
      c.fill();
      put(String(i + 1), b.x + 26 + r, y + CORT_CAP / 2 + 1, r * 2, 44, BUN, DARK, 'center');
    }
    put(s[0].toUpperCase(), tx, y + 44, tw, 46, BUN, INK);
    put(s[1], tx, y + 92, tw, 35, RUB, SOFT);
  });
  // y entre viñeta y viñeta, cómo se leen: una punta (luego), «o» (lo que puede venir) o «+» (además)
  links.forEach((k, i) => {
    const x = B[i].x + B[i].w + GAP / 2, y = B[i].y + (B[i].h - CORT_CAP) / 2;
    c.save();
    c.beginPath();
    c.arc(x, y, 31, 0, Math.PI * 2);
    c.fillStyle = '#030e1a';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = RIM;
    c.stroke();
    c.strokeStyle = GOLD;
    c.lineWidth = 8;
    c.beginPath();
    if (k === '>') {
      c.moveTo(x - 6, y - 13);
      c.lineTo(x + 8, y);
      c.lineTo(x - 6, y + 13);
    } else if (k === '+') {
      c.moveTo(x - 13, y);
      c.lineTo(x + 13, y);
      c.moveTo(x, y - 13);
      c.lineTo(x, y + 13);
    } else put('o', x, y - 4, 40, 44, BOLD, GOLD, 'center');
    c.stroke();
    c.restore();
  });
  // cómo se carga más, lo que conviene saber y el aparato
  const ty = 752;
  let x = M + 6;
  if (cort.hold) {
    x += put(cort.hold, x, ty, 420, 38, BOLD, INK) + 22;
    for (const [t, col] of POW) {
      rr(c, x, ty - 29, 82, 58, 16);
      c.fillStyle = col;
      c.fill();
      put(t, x + 41, ty + 1, 70, 36, BUN, DARK, 'center');
      x += 94;
    }
    x += 26;
  }
  let end = CORT_W - M;
  if (cort.kit) {
    c.font = BOLD.replace('%', '36');
    const kw = c.measureText(cort.kit).width, w = kw + 226;
    end -= w;
    rr(c, end, ty - 32, w, 64, 18);
    c.fillStyle = 'rgba(255,209,102,0.14)';
    c.fill();
    c.lineWidth = 2.5;
    c.strokeStyle = GOLD;
    c.stroke();
    put('Necesitas', end + 24, ty, 160, 32, RUB, GOLD);
    put(cort.kit, CORT_W - M - 24, ty, kw + 4, 36, BOLD, INK, 'right');
    end -= 30;
  }
  if (cort.tip) put(cort.tip, x, ty, end - x, 36, RUB, SOFT);
  // los números de la ronda, tu marca (en dorado: la que hay que batir) y cómo empezar ya
  const fy = 836, GO = ['Empezar ya: pulgar arriba o un botón', 'Empezar ya: pulgar arriba', 'Pulgar arriba: ya'], facts = T.mark ? [...T.facts, ['A batir', T.mark] as [string, string]] : T.facts;
  const long = (t: string, size: number, font: string): number => ((c.font = font.replace('%', String(size))), c.measureText(t).width);
  // (si no cabe todo, algo más pequeño, con «Reps», y la forma de empezar, en corto: nada por debajo de 30 px)
  const SZ: [number, number, boolean][] = [[1, 24, false], [0.94, 24, false], [0.94, 17, true]], short = (k: string): string => (k === 'Repeticiones' ? 'Reps' : k);
  const fits = ([k, p, r]: [number, number, boolean]): boolean => facts.reduce((a, [n, v]) => a + long(r ? short(n) : n, 32 * k, RUB) + long(v, 42 * k, BUN) + p * 3 + 12, 0) + long(GO[2], 32 * k, RUB) + 22 <= CORT_W - M * 2;
  const [s1, pad, reps] = SZ.find(fits) ?? SZ[2], sk = 32 * s1, sv = 42 * s1;
  x = M;
  for (const [n, v] of facts) {
    const k = reps ? short(n) : n, gold = v === T.mark && k === 'A batir', kw = long(k, sk, RUB), vw = long(v, sv, BUN), w = kw + vw + pad * 2 + 16;
    rr(c, x, fy - 36, w, 72, 18);
    c.fillStyle = 'rgba(8,30,48,0.88)';
    c.fill();
    if (gold) {
      c.fillStyle = 'rgba(255,209,102,0.14)';
      c.fill();
    }
    c.lineWidth = 2.5;
    c.strokeStyle = gold ? GOLD : 'rgba(140,235,255,0.45)';
    c.stroke();
    put(k, x + pad, fy, kw + 4, sk, RUB, gold ? GOLD : SOFT);
    put(v, x + w - pad, fy + 1, vw + 4, sv, BUN, gold ? INK : TEAL, 'right');
    x += w + pad - 4;
  }
  const room = CORT_W - M - x - 16;
  put(GO.find((t) => long(t, sk, RUB) <= room) ?? GO[2], CORT_W - M - 6, fy, room, sk, RUB, 'rgba(196,236,255,0.85)', 'right');
  c.restore();
}
