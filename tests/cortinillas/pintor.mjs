// El pintor de las cortinillas (en el navegador): el fondo de cada modo, las viñetas de cristal, las figuras con su luz, los enemigos,
// los rayos y las flechas. Sin letras: las escribe el juego encima (src/ui/cortinilla.ts, de donde salen también las medidas).
import { Matrix4, Quaternion } from 'three';
import { MODE_COL } from '../../src/core/catalog.ts';
import { CORT_CAP, CORT_H, CORT_W, cortCards, cortSlot, cortTall } from '../../src/ui/cortinilla.ts';
import { Atleta } from './atleta.mjs';
import * as C from './cosas.mjs';
import { model, place } from './enemigos.mjs';
import { Foto, piece } from './foto.mjs';
import { POSTURAS } from './posturas.mjs';

const RAD = Math.PI / 180, TEAL = '60,240,198', CYAN = '126,226,255', AMBER = '255,196,92';
const MODE_RGB = Object.fromEntries(Object.entries(MODE_COL).map(([k, v]) => [k, [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)).join()]));
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return [c, c.getContext('2d')]; };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export class Pintor {
  constructor(buf) {
    this.F = new Foto(2);
    this.A = new Atleta(buf, { piece, headset: C.headset, move: C.move, Matrix4, Quaternion });
    this.warn = [];
  }
  // ---------------------------------------------------------------- el fondo de cada modo
  back(mode, W = CORT_W, H = CORT_H) {
    const [k, c] = cv(W, H), rgb = MODE_RGB[mode], g = c.createLinearGradient(0, 0, 0, H);
    seed = 11 + mode.length * 97 + mode.charCodeAt(0);
    [[0, '#041222'], [0.3, '#0a3252'], [0.468, '#12507a'], [0.472, '#0a2f4c'], [0.7, '#061c31'], [1, '#030b15']].forEach(([a, b]) => g.addColorStop(a, b));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const glow = (x, y, r, col, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(0, 0, W, H); };
    const HZ = H * 0.47;
    glow(W * 0.74, HZ, W * 0.5, rgb, 0.42); glow(W * 0.16, HZ, W * 0.4, TEAL, 0.2);
    this.scenery(c, mode, W, H, HZ, rgb);
    // el suelo en perspectiva, con el color del modo al fondo
    c.save(); c.beginPath(); c.rect(0, HZ, W, H - HZ); c.clip();
    const VX = W * 0.5;
    for (let i = -30; i <= 30; i++) { const q = c.createLinearGradient(0, HZ, 0, H); q.addColorStop(0, `rgba(${rgb},0.0)`); q.addColorStop(0.3, `rgba(${CYAN},0.2)`); q.addColorStop(1, `rgba(${CYAN},0.34)`); c.strokeStyle = q; c.lineWidth = 1.6; c.beginPath(); c.moveTo(VX + i * 34, HZ); c.lineTo(VX + i * 250, H); c.stroke(); }
    for (let i = 0; i < 12; i++) { const y = HZ + (H - HZ) * Math.pow(i / 11, 2.1); c.strokeStyle = `rgba(${CYAN},${0.08 + 0.26 * (i / 11)})`; c.lineWidth = 1 + (i / 11) * 1.2; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.restore();
    const line = c.createLinearGradient(0, 0, W, 0); [[0, 0], [0.3, 0.5], [0.78, 1], [1, 0.1]].forEach(([a, b]) => line.addColorStop(a, `rgba(${rgb},${b * 0.8})`)); c.fillStyle = line; c.fillRect(0, HZ - 1.5, W, 3);
    // motas de luz
    for (let i = 0; i < 90; i++) { const x = rnd() * W, y = rnd() * H, r = 0.8 + rnd() * 1.9; c.fillStyle = `rgba(${rnd() < 0.7 ? CYAN : rgb},${0.12 + rnd() * 0.45})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    // las bandas de arriba y de abajo, donde escribe el juego: más oscuras y lisas
    const T = c.createLinearGradient(0, 0, 0, H * 0.17); T.addColorStop(0, 'rgba(2,9,17,0.92)'); T.addColorStop(1, 'rgba(2,9,17,0)'); c.fillStyle = T; c.fillRect(0, 0, W, H * 0.17);
    const B = c.createLinearGradient(0, H * 0.74, 0, H); B.addColorStop(0, 'rgba(2,9,17,0)'); B.addColorStop(0.22, 'rgba(2,9,17,0.8)'); B.addColorStop(1, 'rgba(2,9,17,0.94)'); c.fillStyle = B; c.fillRect(0, H * 0.74, W, H * 0.26);
    // el marco: una línea fina y las esquinas en el color del modo
    c.strokeStyle = `rgba(${CYAN},0.32)`; c.lineWidth = 2; rr(c, 10, 10, W - 20, H - 20, 26); c.stroke();
    c.strokeStyle = `rgb(${rgb})`; c.lineWidth = 6; c.lineCap = 'round';
    for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = sx ? W - 10 : 10, y = sy ? H - 10 : 10, dx = sx ? -1 : 1, dy = sy ? -1 : 1; c.beginPath(); c.moveTo(x, y + dy * 74); c.lineTo(x, y + dy * 26); c.quadraticCurveTo(x, y, x + dx * 26, y); c.lineTo(x + dx * 74, y); c.stroke(); }
    return k;
  }
  /** Lo que se adivina detrás: compuertas (Combate), arcos (Arcos), árboles (Barras), aros (Toques), montes (Travesía) u ondas (Flow). */
  scenery(c, mode, W, H, HZ, rgb) {
    c.save();
    if (mode === 'combat') {
      // la muralla, con sus compuertas encendidas por dentro
      const q = c.createLinearGradient(0, HZ - 230, 0, HZ); q.addColorStop(0, 'rgba(8,38,60,0.95)'); q.addColorStop(1, 'rgba(12,58,88,0.95)'); c.fillStyle = q; c.beginPath(); c.moveTo(0, HZ);
      for (let i = 0; i <= 32; i++) { const x = (i / 32) * W, y = HZ - 196 - (i % 2 ? 20 : 0); c.lineTo(x, y); c.lineTo(x + W / 32, y); } c.lineTo(W, HZ); c.fill();
      for (const [x, w] of [[W * 0.075, 128], [W * 0.27, 128], [W * 0.475, 128], [W * 0.655, 150], [W * 0.875, 190]]) {
        const h = w * 1.28; c.fillStyle = 'rgba(5,24,40,1)'; c.beginPath(); c.roundRect(x - w * 0.66, HZ - h - 30, w * 1.32, h + 30, [24, 24, 0, 0]); c.fill(); c.strokeStyle = `rgba(${CYAN},0.35)`; c.lineWidth = 2.5; c.stroke();
        const g = c.createLinearGradient(0, HZ - h, 0, HZ); g.addColorStop(0, `rgba(${rgb},0.05)`); g.addColorStop(1, `rgba(${rgb},0.75)`); c.fillStyle = '#04101c'; c.beginPath(); c.roundRect(x - w / 2, HZ - h, w, h, [w / 2, w / 2, 0, 0]); c.fill(); c.fillStyle = g; c.fill(); c.strokeStyle = `rgba(${rgb},0.95)`; c.lineWidth = 4; c.shadowColor = `rgba(${rgb},0.9)`; c.shadowBlur = 18; c.stroke(); c.shadowBlur = 0;
        c.strokeStyle = 'rgba(4,16,28,0.8)'; c.lineWidth = 5; for (let i = 1; i < 5; i++) { const u = x - w / 2 + (i / 5) * w; c.beginPath(); c.moveTo(u, HZ - h * 0.98); c.lineTo(u, HZ - h * 0.5); c.stroke(); } // (la reja, a medio subir)
      }
    }
    if (mode === 'arcs') for (let i = 0; i < 9; i++) {
      const s = 0.1 + Math.pow(i / 8, 2) * 1.32, w = 640 * s, h = 400 * s, x = W / 2, y = HZ + 74 * s; c.strokeStyle = `rgba(${rgb},${0.95 - i * 0.05})`; c.lineWidth = 2.5 + 12 * s; c.shadowColor = `rgba(${rgb},0.9)`; c.shadowBlur = 20;
      c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w, y - h * 0.55); c.quadraticCurveTo(x - w, y - h, x - w * 0.6, y - h); c.lineTo(x + w * 0.6, y - h); c.quadraticCurveTo(x + w, y - h, x + w, y - h * 0.55); c.lineTo(x + w, y); c.stroke();
    }
    if (mode === 'bars') {
      const m = [W * 0.8, H * 0.27], g = c.createRadialGradient(...m, 0, ...m, 260); g.addColorStop(0, 'rgba(240,252,255,0.95)'); g.addColorStop(0.21, 'rgba(225,246,255,0.8)'); g.addColorStop(0.235, 'rgba(160,215,255,0.28)'); g.addColorStop(1, 'rgba(160,215,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, HZ);
      for (const [n, col, k] of [[15, '14,64,90', 0.62], [8, '7,36,56', 1.15]]) for (let i = 0; i < n; i++) {
        const x = ((i + 0.15 + rnd() * 0.7) / n) * W, w = 30 * k * (0.75 + rnd() * 0.5), base = HZ + 16 * k; c.fillStyle = `rgb(${col})`;
        c.beginPath(); c.moveTo(x - w * 1.5, base); c.quadraticCurveTo(x - w * 0.6, base - 20 * k, x - w * 0.5, base - 90 * k); c.lineTo(x - w * 0.36, 0); c.lineTo(x + w * 0.36, 0); c.lineTo(x + w * 0.5, base - 90 * k); c.quadraticCurveTo(x + w * 0.6, base - 20 * k, x + w * 1.5, base); c.closePath(); c.fill();
        for (let j = 0; j < 26; j++) { const a = rnd() * 6.28, d = rnd(); c.beginPath(); c.ellipse(x + Math.cos(a) * 150 * k * d, H * 0.11 + Math.sin(a) * 78 * k * d, 30 * k * (0.6 + rnd() * 0.7), 20 * k * (0.6 + rnd() * 0.7), rnd() * 3, 0, 7); c.fill(); }
      }
    }
    if (mode === 'touch') for (const [x, y, r, a, col] of [[W * 0.07, H * 0.33, 84, 0.75, TEAL], [W * 0.27, H * 0.25, 40, 0.7, '74,168,255'], [W * 0.42, H * 0.36, 58, 0.55, TEAL], [W * 0.6, H * 0.24, 46, 0.7, '255,154,60'], [W * 0.73, H * 0.38, 60, 0.55, TEAL], [W * 0.94, H * 0.3, 96, 0.8, TEAL]]) { c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = r * 0.12; c.shadowColor = `rgba(${col},1)`; c.shadowBlur = 30; c.beginPath(); c.ellipse(x, y, r * 0.86, r, 0, 0, 7); c.stroke(); }
    if (mode === 'trek') {
      const m = [W * 0.6, HZ - 150], g = c.createRadialGradient(...m, 0, ...m, 420); g.addColorStop(0, 'rgba(255,246,206,0.95)'); g.addColorStop(0.12, 'rgba(255,232,160,0.85)'); g.addColorStop(0.15, 'rgba(255,214,130,0.35)'); g.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = g; c.fillRect(0, 0, W, HZ);
      for (const [y, col, k, A] of [[HZ - 150, '64,158,176', 1.1, 74], [HZ - 78, '38,120,134', 2.1, 48], [HZ - 26, '22,88,94', 3.7, 26]]) { const g = c.createLinearGradient(0, y - 80, 0, HZ); g.addColorStop(0, `rgb(${col})`); g.addColorStop(1, `rgba(${col},0.55)`); c.fillStyle = g; c.beginPath(); c.moveTo(0, HZ + 6); for (let x = 0; x <= W; x += 10) { const t = x / W; c.lineTo(x, y + A * Math.sin(t * 6.1 * k + k) * Math.sin(t * 2.3 * k + 1) + 14 * Math.abs(Math.sin(t * 23 * k))); } c.lineTo(W, HZ + 6); c.fill(); }
      for (let i = 0; i < 34; i++) { const x = rnd() * W, s = 24 + rnd() * 34, b = HZ + 6 + rnd() * 16; c.fillStyle = `rgba(${rnd() < 0.5 ? '16,92,88' : '28,122,104'},1)`; for (const j of [0, 1, 2]) { c.beginPath(); c.moveTo(x, b - s * (2.9 - j * 0.6)); c.lineTo(x - s * (0.4 + j * 0.17), b - s * (1.75 - j * 0.65)); c.lineTo(x + s * (0.4 + j * 0.17), b - s * (1.75 - j * 0.65)); c.fill(); } c.fillRect(x - s * 0.07, b - s * 0.5, s * 0.14, s * 0.5); }
    }
    if (mode === 'flow') { for (let i = 0; i < 64; i++) { const x = (i + 0.5) * (W / 64), h = 26 + 150 * Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.11 + 1)); c.fillStyle = `rgba(${rgb},0.28)`; c.fillRect(x - 8, HZ - h, 16, h); } for (let i = 0; i < 7; i++) { c.strokeStyle = `rgba(${i % 2 ? rgb : CYAN},${0.75 - Math.abs(i - 3) * 0.14})`; c.lineWidth = 3.5; c.shadowColor = `rgba(${rgb},0.9)`; c.shadowBlur = 12; c.beginPath(); for (let x = 0; x <= W; x += 10) c.lineTo(x, H * 0.33 + (i - 3) * 15 + Math.sin(x * 0.0052 + i * 0.33) * (48 + i * 8) + Math.sin(x * 0.0131 + i) * 12); c.stroke(); } }
    c.restore();
  }
  // ---------------------------------------------------------------- las viñetas
  glass(c, b) {
    const { x, y, w, h } = b, R = 30, cap = h - CORT_CAP;
    c.save(); c.shadowColor = `rgba(${CYAN},0.5)`; c.shadowBlur = 26; c.fillStyle = 'rgba(5,20,35,0.34)'; rr(c, x, y, w, h, R); c.fill(); c.restore();
    c.save(); rr(c, x, y, w, h, R); c.clip();
    const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, 'rgba(30,96,136,0.3)'); g.addColorStop(0.45, 'rgba(10,44,70,0.3)'); g.addColorStop(1, 'rgba(4,18,32,0.55)'); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(190,240,255,0.045)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.42, y); c.lineTo(x + w * 0.16, y + cap); c.lineTo(x, y + cap); c.fill();
    c.restore();
  }
  rim(c, b, line = true) {
    const { x, y, w, h } = b, R = 30, cap = y + h - CORT_CAP;
    c.save(); rr(c, x, y, w, h, R); c.clip();
    const g = c.createLinearGradient(0, cap - 24, 0, cap + 4); g.addColorStop(0, 'rgba(3,13,24,0)'); g.addColorStop(1, 'rgba(3,13,24,0.93)'); c.fillStyle = g; c.fillRect(x, cap - 24, w, 28); c.fillStyle = 'rgba(3,13,24,0.93)'; c.fillRect(x, cap + 3.5, w, CORT_CAP);
    c.restore();
    if (!line) return;
    c.save(); c.shadowColor = `rgba(${CYAN},0.8)`; c.shadowBlur = 12; c.strokeStyle = 'rgba(152,238,255,0.85)'; c.lineWidth = 3; rr(c, x, y, w, h, R); c.stroke(); c.restore();
  }
  // ---------------------------------------------------------------- una foto en su sitio
  /** La cámara para que un metro sean `s` px y el punto `at` (en el suelo) caiga en (px, py) de una imagen de w × h. */
  cam(o, w, h) {
    const fov = o.fov ?? 22, d = h / (2 * Math.tan((fov * RAD) / 2) * o.s), y = o.yaw * RAD, p = o.pitch * RAD, at = [o.at[0], 0.8, o.at[2] ?? 0], c = { at, fov, eye: [at[0] + Math.sin(y) * Math.cos(p) * d, at[1] + Math.sin(p) * d, at[2] + Math.cos(y) * Math.cos(p) * d] };
    const q = this.F.proj(c, w, h)([o.at[0], 0, o.at[2] ?? 0]);
    return { ...c, dx: (q[0] - o.px) / h, dy: (q[1] - o.py) / h };
  }
  /** Pinta unas mallas: su resplandor detrás, ellas y lo que brilla, encendido. */
  put(c, items, cam, w, h, o = {}) {
    const { F } = this, img = F.shot(items, cam, w, h, { line: o.line ?? 1.5, edge: o.edge, alpha: 1 }), hot = F.shot(items, cam, w, h, { glow: 1 });
    if (o.aura) { const [k, x] = cv(w, h); x.filter = `blur(${o.auraR ?? 20}px)`; x.drawImage(img, 0, 0); x.filter = 'none'; x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${o.aura})`; x.fillRect(0, 0, w, h); c.save(); c.globalAlpha = o.auraA ?? 0.5; c.drawImage(k, 0, 0); c.restore(); }
    c.save(); c.globalAlpha = o.alpha ?? 1; c.drawImage(img, 0, 0); c.restore();
    c.save(); c.globalCompositeOperation = 'lighter'; c.filter = `blur(${o.hot ?? 9}px)`; c.globalAlpha = 0.85; c.drawImage(hot, 0, 0); c.filter = `blur(${(o.hot ?? 9) * 3}px)`; c.globalAlpha = 0.6; c.drawImage(hot, 0, 0); c.restore();
    return img;
  }
  /** El suelo de la viñeta: la rejilla, un charco de luz y la sombra de lo que hay encima. */
  floor(c, P, at, items, o = {}) {
    const seg = (a, b, al, w = 1.6) => { const p = P(a), q = P(b); if (p[2] < 0.2 || q[2] < 0.2) return; c.strokeStyle = `rgba(${CYAN},${al})`; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); };
    const X = at[0], Z = at[2] ?? 0, n = 12, u = 0.5, y = o.y ?? 0;
    if (!o.plain) for (let i = -n; i <= n; i++) for (let j = -n; j < n; j++) { const f = Math.max(0, 1 - Math.hypot(i, j + 0.5) / n) ** 1.4 * 0.42; if (f < 0.02) continue; seg([X + i * u, y, Z + j * u], [X + i * u, y, Z + (j + 1) * u], f); seg([X + j * u, y, Z + i * u], [X + (j + 1) * u, y, Z + i * u], f); }
    const loop = (r, f) => { c.beginPath(); for (let k = 0; k <= 72; k++) { const a = (k / 72) * Math.PI * 2, p = P([X + Math.cos(a) * r, y, Z + Math.sin(a) * r]); c.lineTo(p[0], p[1]); } f(); };
    const rgb = o.rgb ?? TEAL, R = o.r ?? 0.72;
    if (!o.noRing) {
      const p = P([X, y, Z]), e = P([X + R, y, Z]), f = P([X, y, Z + R]), rx = Math.max(Math.hypot(e[0] - p[0], e[1] - p[1]), Math.hypot(f[0] - p[0], f[1] - p[1]));
      const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], rx * 1.15); g.addColorStop(0, `rgba(${rgb},0.5)`); g.addColorStop(0.62, `rgba(${rgb},0.16)`); g.addColorStop(1, `rgba(${rgb},0)`);
      loop(R * 1.15, () => { c.fillStyle = g; c.fill(); });
      c.save(); c.shadowColor = `rgba(${rgb},0.9)`; c.shadowBlur = 12; loop(R, () => { c.strokeStyle = `rgba(${rgb},0.9)`; c.lineWidth = 3; c.stroke(); }); c.setLineDash([16, 13]); loop(R * 1.14, () => { c.strokeStyle = `rgba(${rgb},0.55)`; c.lineWidth = 4; c.stroke(); }); c.restore();
    }
    if (items) { const [k, x] = cv(c.canvas.width, c.canvas.height); x.fillStyle = 'rgba(1,7,14,0.95)'; for (const it of items) for (let i = 0; i < it.pos.length; i += it.pos.length > 9000 ? 24 : 9) { const h = it.pos[i + 1] - y; if (h > 1.4) continue; const q = P([it.pos[i] + h * 0.16, y, it.pos[i + 2] - h * 0.1]); x.beginPath(); x.arc(q[0], q[1], 5.5, 0, 7); x.fill(); } c.save(); c.filter = 'blur(5px)'; c.globalAlpha = 0.72; c.drawImage(k, 0, 0); c.restore(); }
  }
  /** Una flecha gruesa por unos puntos de la imagen (se desvanece hacia la cola). */
  arrow(c, pts, o = {}) {
    const n = 40, W = o.w ?? 27, rgb = o.rgb ?? AMBER, B = (t) => { const m = pts.length - 1; if (m === 1) return [pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t]; const [a, b, d] = pts, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]]; };
    const L = Array.from({ length: n + 1 }, (_, i) => B(i / n)), N = (i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    let len = 0; for (let i = 1; i <= n; i++) len += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
    const head = Math.min(W * 1.75, len * 0.5), cut = Math.max(1, Math.round(n * (1 - head / len)));
    const path = (g) => { c.beginPath(); for (let i = 0; i <= cut; i++) { const q = N(i), w = (W / 2) * (0.55 + 0.45 * (i / cut)) + g; c.lineTo(L[i][0] + q[0] * w, L[i][1] + q[1] * w); } const q = N(cut), e = L[cut], t = L[n], d = [t[0] - e[0], t[1] - e[1]], l = Math.hypot(...d) || 1, k = 1 + (g * 1.6) / l; c.lineTo(e[0] + q[0] * (W * 1.08 + g * 1.6), e[1] + q[1] * (W * 1.08 + g * 1.6)); c.lineTo(e[0] + d[0] * k, e[1] + d[1] * k); c.lineTo(e[0] - q[0] * (W * 1.08 + g * 1.6), e[1] - q[1] * (W * 1.08 + g * 1.6)); for (let i = cut; i >= 0; i--) { const r = N(i), w = (W / 2) * (0.55 + 0.45 * (i / cut)) + g; c.lineTo(L[i][0] - r[0] * w, L[i][1] - r[1] * w); } c.closePath(); };
    const gr = (a, b) => { const g = c.createLinearGradient(L[0][0], L[0][1], L[n][0], L[n][1]); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.75, `rgba(${rgb},${b})`); g.addColorStop(1, `rgba(${rgb},${b})`); return g; };
    c.save(); c.lineJoin = 'round'; path(3.5); c.fillStyle = 'rgba(2,12,22,0.55)'; c.fill(); c.shadowColor = `rgba(${rgb},0.95)`; c.shadowBlur = 20; path(0); c.fillStyle = gr(0.3, 1); c.fill(); c.shadowBlur = 0; path(-W * 0.2); c.fillStyle = 'rgba(255,248,224,0.55)'; c.fill(); c.restore();
  }
  /** El rayo de la mano al enemigo, con su chispazo. */
  ray(c, a, b, rgb = TEAL, k = 1, r = 44) {
    const n = 26, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, zig = (amp) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, j = (rnd() - 0.5) * amp * Math.sin(Math.PI * t); return [a[0] + dx * t + nx * j, a[1] + dy * t + ny * j]; }), run = (p) => { c.beginPath(); p.forEach((q) => c.lineTo(q[0], q[1])); c.stroke(); };
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round';
    const S = zig(5); c.filter = 'blur(13px)'; c.strokeStyle = `rgba(${rgb},0.75)`; c.lineWidth = 34 * k; run(S); c.filter = 'blur(3px)'; c.strokeStyle = `rgba(${rgb},0.95)`; c.lineWidth = 13 * k; run(S); c.filter = 'none'; c.strokeStyle = 'rgba(240,255,252,0.98)'; c.lineWidth = 5.5 * k; run(S);
    for (let q = 0; q < 3; q++) { c.strokeStyle = `rgba(${rgb},0.8)`; c.lineWidth = 2; run(zig(44 * k)); }
    this.flash(c, b, r * k, rgb); this.flash(c, a, 32 * k, rgb);
    c.restore();
  }
  /** Un chispazo: el centro blanco y sus puntas. */
  flash(c, p, r, rgb = AMBER, spikes = 14) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,255,255,0.85)'); g.addColorStop(0.4, `rgba(${rgb},0.5)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill();
    c.lineCap = 'round';
    for (let i = 0; i < spikes; i++) { const a = (i / spikes) * 6.283 + rnd() * 0.3, q = r * (0.75 + rnd() * 0.75); c.strokeStyle = `rgba(${i % 3 ? rgb : '255,255,255'},0.85)`; c.lineWidth = 1.5 + rnd() * 2.5; c.beginPath(); c.moveTo(p[0] + Math.cos(a) * r * 0.32, p[1] + Math.sin(a) * r * 0.32); c.lineTo(p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q); c.stroke(); }
    c.restore();
  }
  /** La bola de energía: su halo rojo, un brillo y unas chispas alrededor. */
  spark(c, p, r) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(p[0], p[1], r * 0.7, p[0], p[1], r * 3); g.addColorStop(0, 'rgba(255,50,40,0.75)'); g.addColorStop(1, 'rgba(255,30,40,0)'); c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], r * 3, 0, 7); c.fill();
    const k = c.createRadialGradient(p[0] - r * 0.3, p[1] - r * 0.35, 0, p[0] - r * 0.3, p[1] - r * 0.35, r * 0.8); k.addColorStop(0, 'rgba(255,250,225,1)'); k.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = k; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill();
    c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, q = r * (1.35 + rnd() * 0.5), z = q + r * (0.4 + rnd() * 0.8); c.strokeStyle = `rgba(255,${120 + Math.round(rnd() * 110)},90,0.9)`; c.lineWidth = 1.6 + rnd() * 1.6; c.beginPath(); c.moveTo(p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q); c.lineTo(p[0] + Math.cos(a + 0.2) * z, p[1] + Math.sin(a + 0.2) * z); c.stroke(); }
    c.restore();
  }
  /** Una pompa irisada (`pop`: reventando, con sus gotas de colores). */
  bubble(c, p, r, pop = false) {
    c.save();
    const IR = ['255,115,217', '115,217,255', '255,242,115', '140,255,153'];
    const g = c.createRadialGradient(p[0] - r * 0.25, p[1] - r * 0.3, r * 0.1, p[0], p[1], r); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.72, 'rgba(120,220,255,0.12)'); g.addColorStop(0.9, 'rgba(200,170,255,0.45)'); g.addColorStop(1, 'rgba(180,255,240,0.9)');
    c.globalAlpha = pop ? 0.55 : 1; c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); c.lineWidth = Math.max(2, r * 0.07);
    IR.forEach((q, i) => { c.strokeStyle = `rgba(${q},0.95)`; c.shadowColor = `rgba(${q},1)`; c.shadowBlur = 10; c.beginPath(); c.arc(p[0], p[1], r, i * 1.57 + (pop ? 0.25 : 0), (i + 1) * 1.57 - (pop ? 0.35 : 0)); c.stroke(); });
    c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,0.95)'; c.beginPath(); c.ellipse(p[0] - r * 0.42, p[1] - r * 0.46, r * 0.2, r * 0.1, -0.8, 0, 7); c.fill(); c.globalAlpha = 1;
    if (pop) for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + rnd() * 0.2, q = r * (1.15 + rnd() * 1.0), z = r * (0.05 + rnd() * 0.09); c.fillStyle = `rgb(${IR[i % 4]})`; c.shadowColor = `rgb(${IR[i % 4]})`; c.shadowBlur = 8; c.beginPath(); c.ellipse(p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q, z * 1.8, z, a, 0, 7); c.fill(); }
    c.restore();
  }
  /** Una mancha en el suelo con ondas (agua, charco o remolino): centro y radios en metros. */
  pool(c, P, o) {
    const [X, Y, Z] = o.at, loop = (r, k = 0) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const a = (i / 90) * 6.2832, q = r * (1 + (o.wob ?? 0.03) * Math.sin(a * 5 + k) + (o.wob ?? 0.03) * 0.6 * Math.sin(a * 9 + k * 2)), p = P([X + Math.cos(a) * q * (o.rx ?? 1), Y, Z + Math.sin(a) * q * (o.rz ?? 1)]); c.lineTo(p[0], p[1]); } c.closePath(); };
    c.save();
    const q = P([X, Y, Z]), e = P([X + o.r * (o.rx ?? 1), Y, Z]), f = P([X, Y, Z + o.r * (o.rz ?? 1)]), R = Math.max(Math.hypot(e[0] - q[0], e[1] - q[1]), Math.hypot(f[0] - q[0], f[1] - q[1]));
    const g = c.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); (o.cols ?? [[0, 'rgba(40,150,200,0.95)'], [0.7, 'rgba(20,104,156,0.95)'], [1, 'rgba(96,216,244,0.75)']]).forEach(([a, b]) => g.addColorStop(a, b));
    loop(o.r); c.fillStyle = g; c.fill();
    c.shadowColor = `rgba(${o.rgb ?? CYAN},0.9)`; c.shadowBlur = 8;
    if (o.spin) for (let k = 0; k < 5; k++) { c.beginPath(); for (let i = 0; i <= 80; i++) { const t = i / 80, a = k * 1.2566 + t * 7.2, r = o.r * (0.06 + 0.94 * t), p = P([X + Math.cos(a) * r * (o.rx ?? 1), Y - (1 - t) * 0.1, Z + Math.sin(a) * r * (o.rz ?? 1)]); c.lineTo(p[0], p[1]); } c.strokeStyle = `rgba(${o.rgb ?? CYAN},0.8)`; c.lineWidth = 3.5; c.stroke(); }
    else for (let i = 0; i < (o.n ?? 5); i++) { loop(o.r * (0.3 + (0.62 * i) / (o.n ?? 5)), i * 1.7); c.setLineDash([26 + i * 11, 20 + i * 7]); c.strokeStyle = `rgba(${o.rgb ?? CYAN},${0.3 + 0.08 * i})`; c.lineWidth = 2; c.stroke(); }
    c.setLineDash([]); loop(o.r); c.strokeStyle = `rgba(${o.rgb ?? CYAN},0.95)`; c.lineWidth = 3; c.stroke();
    c.restore();
  }
  /** La pared de energía (roja, con franjas): sus esquinas, en metros. */
  wall(c, P, pts, rgb = '255,59,59') {
    const Q = pts.map(P), path = () => { c.beginPath(); Q.forEach((q) => c.lineTo(q[0], q[1])); c.closePath(); };
    c.save(); path(); c.fillStyle = `rgba(${rgb},0.42)`; c.fill(); c.clip();
    const xs = Q.map((q) => q[0]), ys = Q.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    c.strokeStyle = `rgba(${rgb},0.75)`; c.lineWidth = 13; for (let x = x0 - (y1 - y0); x < x1; x += 36) { c.beginPath(); c.moveTo(x, y1); c.lineTo(x + (y1 - y0), y0); c.stroke(); }
    c.restore(); c.save(); path(); c.shadowColor = `rgb(${rgb})`; c.shadowBlur = 18; c.strokeStyle = `rgba(255,${rgb.split(',')[1]},${rgb.split(',')[2]},1)`; c.lineWidth = 4; c.stroke(); c.restore();
  }
  /** La onda que sale de los pies y barre el suelo. */
  wave(c, P, at, rgb = '255,209,102') {
    c.save();
    for (const [r, w, a, col] of [[0.55, 5, 0.6, rgb], [1.0, 9, 0.8, '255,154,60'], [1.55, 14, 0.95, rgb]]) { c.beginPath(); for (let i = 0; i <= 90; i++) { const t = (i / 90) * 6.2832, p = P([at[0] + Math.cos(t) * r, at[1], at[2] + Math.sin(t) * r]); c.lineTo(p[0], p[1]); } c.closePath(); c.shadowColor = `rgba(${col},1)`; c.shadowBlur = 22; c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = w; c.stroke(); c.strokeStyle = 'rgba(255,250,230,0.85)'; c.shadowBlur = 0; c.lineWidth = w * 0.3; c.stroke(); }
    for (let i = 0; i < 40; i++) { const t = rnd() * 6.2832, r = 1.35 + rnd() * 0.5, p = P([at[0] + Math.cos(t) * r, at[1] + rnd() * 0.28, at[2] + Math.sin(t) * r]); c.fillStyle = `rgba(255,${190 + Math.round(rnd() * 50)},130,${0.35 + rnd() * 0.5})`; c.beginPath(); c.arc(p[0], p[1], 2 + rnd() * 4, 0, 7); c.fill(); }
    c.restore();
  }
  /** Rayas de velocidad: van de `a` a `b` (metros), repartidas en alto. */
  speed(c, P, a, b, n = 7, rgb = '196,255,190') { c.save(); c.lineCap = 'round'; for (let i = 0; i < n; i++) { const y = a[1] + ((b[1] - a[1]) * (i + rnd() * 0.6)) / n, k = rnd() * 0.35, l = 0.35 + rnd() * 0.45, z = (t) => a[2] + (b[2] - a[2]) * t, x = a[0] + (b[0] - a[0]) * rnd(), p = P([x, y, z(k)]), q = P([x, y, z(Math.min(1, k + l))]), g = c.createLinearGradient(p[0], p[1], q[0], q[1]); g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},0.85)`); c.strokeStyle = g; c.lineWidth = 2.5 + rnd() * 3; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } c.restore(); }
  /** Nubes debajo de lo que vuela (o al fondo). */
  clouds(c, w, h, L) { c.save(); for (const [x, y, k, a] of L) { const X = x * w, Y = y * h, r = 40 * k; for (const [dx, dy, q] of [[-1.5, 0.12, 0.7], [-0.7, -0.22, 0.95], [0.25, -0.42, 1.15], [1.1, -0.1, 0.9], [1.8, 0.16, 0.6]]) { const g = c.createRadialGradient(X + dx * r, Y + dy * r - r * q * 0.4, 0, X + dx * r, Y + dy * r, r * q); g.addColorStop(0, `rgba(214,246,255,${a})`); g.addColorStop(0.6, `rgba(120,190,220,${a * 0.75})`); g.addColorStop(1, 'rgba(60,130,170,0)'); c.fillStyle = g; c.beginPath(); c.arc(X + dx * r, Y + dy * r, r * q, 0, 7); c.fill(); } } c.restore(); }
  // ---------------------------------------------------------------- una viñeta
  /** Pinta un momento `S` en un hueco de w × h (la figura, sus cosas, el enemigo, el rayo y las flechas). */
  async step(c, S, L, w, h, o = {}) {
    const work = S.work ?? L.work ?? {}, spec = typeof S.pose === 'string' ? POSTURAS[S.pose] : S.pose, a = this.A.put(spec, work), { R } = a;
    if (!spec) throw new Error('postura ' + S.pose);
    if (R.warn.length) this.warn.push(`${S.pose}: ${R.warn.join('; ')}`);
    const G = { L: R.grip('L'), R: R.grip('R') }, eye = R.X[this.A.M.ix.head], s = o.s ?? S.s ?? L.s ?? 214, view = { yaw: S.yaw ?? L.yaw ?? -48, pitch: S.pitch ?? L.pitch ?? 8, s, px: (S.x ?? L.x ?? 0.5) * w, py: o.floor ?? h - (S.up ?? L.up ?? 58), at: S.at ?? [spec.hip[0], 0, spec.hip[2]] };
    const cam = this.cam(view, w, h), P0 = this.F.proj(cam, w, h), P = (p) => { this.F.aim(cam, w, h); return P0(p); }, things = [], under = [];
    const K = { C, R, G, eye, ix: this.A.M.ix, Matrix4, Quaternion, place, add: (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k] };
    for (const f of [].concat(L.gear ?? [], S.gear ?? [])) things.push(...(await f(K, model)));
    for (const f of [].concat(L.under ?? [], S.under ?? [])) under.push(...(await f(K, model)));
    if (S.balls) for (const q of S.balls === true ? ['L', 'R'] : [].concat(S.balls)) things.push(C.ball(K.add(K.add(G[q].p, G[q].palm, S.ballAt ?? 0.055), G[q].dir, S.ballDir ?? 0.0), S.ballR ?? 0.062, 'carga'));
    if (S.bola) things.push(C.ball(S.bola, S.bolaR ?? 0.088, 'carga')); // (la bola, delante del pecho: donde flota en el juego)
    const all = [...a.items, ...things];
    this.floor(c, P, S.ring ?? [spec.hip[0], 0, (spec.hip[2] ?? 0) + 0.06], S.noShadow ? null : all, { r: S.ringR ?? L.ringR, y: S.floorY, noRing: S.noRing ?? L.noRing, plain: S.plain ?? L.plain, rgb: S.ringRgb });
    if (S.before) S.before(c, P, K, this, w, h);
    if (S.ghost) { const g = this.A.put(POSTURAS[S.ghost]); this.put(c, g.items, cam, w, h, { alpha: 0.17, line: 1.2, hot: 1 }); }
    // los enemigos, cada uno con su cámara: de cara a la figura, tres cuartos hacia quien mira (el rayo va al primero, a su lado más cercano)
    let hit = null, big = 44;
    for (const f of [].concat(S.foe ?? []).slice().reverse()) {
      const M = await model(f.file, { clip: f.clip, t: f.t, h: f.h, turn: f.turn, eye: f.eye, only: f.only }), fs = f.s ?? s, fc = this.cam({ yaw: f.yaw ?? 42, pitch: view.pitch, s: fs, px: (f.x ?? 0.8) * w, py: view.py - (f.fly ?? 0) * fs - (f.back ?? 0), at: [0, 0, 0] }, w, h), FP = this.F.proj(fc, w, h);
      if (!f.fly) this.floor(c, (p) => { this.F.aim(fc, w, h); return FP(p); }, [0, 0, 0], M.items, { r: Math.max(0.3, Math.min(0.75, M.w * 0.55)), plain: !f.grid, rgb: '255,122,46' });
      this.put(c, M.items, fc, w, h, { aura: '255,96,24', auraA: 0.55, edge: [1, 0.76, 0.46], line: 1.5 });
      this.F.aim(fc, w, h);
      hit = FP([0, M.h * (f.hit ?? 0.62), 0]); hit[0] -= Math.min(M.w, M.h * 0.8) * fs * (f.side ?? 0.28); big = Math.max(24, Math.min(46, M.h * fs * 0.15));
    }
    if (S.mid) S.mid(c, P, K, this, w, h, hit);
    if (S.ray && hit) { const q = G[S.ray] ? P(K.add(G[S.ray].p, G[S.ray].palm, 0.05)) : P(typeof S.ray === 'function' ? S.ray(K) : S.ray); this.ray(c, q, hit, S.rayRgb ?? TEAL, S.rayK ?? 1, big); }
    if (under.length) this.put(c, under, cam, w, h, { hot: 8 });
    const arrows = [].concat(S.arrows ?? []), draw = (q) => this.arrow(c, q.pts.map((p) => (p.length === 3 ? P(p) : [p[0] * w, p[1] * h])), q);
    arrows.filter((q) => q.behind).forEach(draw);
    this.put(c, all, cam, w, h, { aura: S.aura ?? '70,226,255', auraA: 0.5, line: 1.5 });
    if (S.ray && hit && G[S.ray]) this.flash(c, P(K.add(G[S.ray].p, G[S.ray].palm, 0.05)), 40, TEAL, 10);
    if (S.balls) for (const q of S.balls === true ? ['L', 'R'] : [].concat(S.balls)) this.spark(c, P(K.add(K.add(G[q].p, G[q].palm, S.ballAt ?? 0.055), G[q].dir, S.ballDir ?? 0)), (S.ballR ?? 0.062) * s);
    if (S.bola) this.spark(c, P(S.bola), (S.bolaR ?? 0.088) * s);
    arrows.filter((q) => !q.behind).forEach(draw);
    if (S.after) S.after(c, P, K, this, w, h, hit);
  }
  /** La cortinilla entera; con los movimientos a elegir (`tira`), el fondo solo y, debajo, sus viñetas (el juego pone las tuyas). */
  async sheet(name, L, mode) {
    const [k, c] = cv(CORT_W, L.tira ? cortTall(L.steps.length) : CORT_H), kind = L.kind, B = L.tira ? L.steps.map((_, i) => cortSlot(i)) : cortCards(kind), bg = this.back(mode);
    c.drawImage(bg, 0, 0);
    if (!L.tira) { // (en la rendija entre viñetas, el fondo en penumbra: nítido, distraía)
      const z = B[B.length - 1], g = c.createLinearGradient(0, z.y, 0, z.y + z.h); for (const [t, al] of [[0, 0], [0.12, 0.78], [0.88, 0.78], [1, 0]]) g.addColorStop(t, `rgba(3,13,24,${al})`);
      c.fillStyle = g; c.fillRect(B[0].x + 60, z.y, z.x - B[0].x, z.h);
    }
    for (let i = 0; i < B.length; i++) {
      const b = B[i], S = L.steps[i], [q, x] = cv(b.w, b.h - CORT_CAP + 14);
      // (detrás del cristal, el fondo desenfocado)
      c.save(); rr(c, b.x, b.y, b.w, b.h, 30); c.clip(); c.filter = 'blur(3.5px)'; c.drawImage(bg, 0, b.y - cortCards(kind)[0].y); c.restore();
      this.glass(c, b);
      await this.step(x, S, L, q.width, q.height);
      c.save(); rr(c, b.x, b.y, b.w, b.h, 30); c.clip(); c.drawImage(q, b.x, b.y); c.restore();
      this.rim(c, b, !L.tira);
    }
    return k;
  }
  /**
   * La ficha del menú: el ejercicio de un vistazo, en grande y sin enemigos. De serie, sus dos primeros momentos, uno junto al otro, si
   * así no salen mucho más pequeños (los de suelo, tan anchos, uno solo). `L.ficha`: { pasos: [cuáles], fit: 'cuerpo' (se encuadra la
   * figura y lo demás puede salirse), desde: a partir de qué altura cuenta (m), hasta: hasta cuál, con: lo que cambia }.
   */
  async ficha(L, mode, W = 448, H = 224) {
    const [k, c] = cv(W, H), rgb = MODE_RGB[mode], g = c.createLinearGradient(0, 0, W, H), F = L.ficha ?? {}, GAP = 40;
    g.addColorStop(0, '#0d3352'); g.addColorStop(1, '#051626'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const q = c.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, W * 0.52); q.addColorStop(0, `rgba(${rgb},0.6)`); q.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = q; c.fillRect(0, 0, W, H);
    const clean = (i) => { const o = { ...L.steps[i] }; for (const q of ['foe', 'ghost', 'ray', 'mid', 'after', 'arrows', 'before', 'bola', 's', 'up', 'x']) delete o[q]; return { ...o, yaw: F.yaw ?? o.yaw ?? L.yaw, noRing: true, ...(F.con ?? {}) }; };
    // lo que ocupa cada momento, en metros desde su sitio (a tientas, sin pintar nada)
    const box = async (S) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const put = this.put;
      this.put = (x, items, cam, w, h) => { const Q = this.F.proj(cam, w, h); this.F.aim(cam, w, h); for (const it of items) if (!it.loose && (F.fit !== 'cuerpo' || it.yo)) for (let i = 0; i < it.pos.length; i += it.pos.length > 9000 ? 9 : 3) { if (it.pos[i + 1] < (F.desde ?? -9) || it.pos[i + 1] > (F.hasta ?? 9)) continue; const q = Q([it.pos[i], it.pos[i + 1], it.pos[i + 2]]), X = (q[0] - w / 2) / 100, Y = (h - q[1]) / 100; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } };
      await this.step(cv(W, H)[1], { ...S, x: 0.5, noShadow: true, plain: true }, L, W, H, { s: 100, floor: H });
      this.put = put;
      return { x0, x1, y0: F.desde === undefined ? Math.min(y0, F.suelo ?? 9) : y0, y1 };
    };
    const fit = (B) => { const w = B.reduce((t, b) => t + b.x1 - b.x0, 0), gaps = GAP * (B.length - 1), y0 = Math.min(...B.map((b) => b.y0)), y1 = Math.max(...B.map((b) => b.y1)); return { w, gaps, y0, y1, z: Math.min((W * 0.92 - gaps) / w, (H * 0.87) / (y1 - y0)) }; };
    let pick = F.pasos ?? [0, 1], B = [];
    for (const i of pick) B.push(await box(clean(i)));
    if (!F.pasos && fit(B).z < fit([B[0]]).z * 0.86) { pick = [0]; B = [B[0]]; }
    const f = fit(B), floor = H / 2 + ((f.y0 + f.y1) / 2) * f.z;
    let x = W / 2 - (f.w * f.z + f.gaps) / 2;
    for (let i = 0; i < pick.length; i++) {
      const b = B[i];
      await this.step(c, { ...clean(pick[i]), x: (x - b.x0 * f.z) / W, plain: i > 0 || (F.plain ?? L.plain) }, L, W, H, { s: f.z, floor });
      x += (b.x1 - b.x0) * f.z;
      if (i < pick.length - 1) { const X = x + GAP / 2, Y = H * 0.5; c.save(); c.lineCap = c.lineJoin = 'round'; for (const [col, w] of [['rgba(3,14,26,0.85)', 15], [`rgb(${AMBER})`, 8]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(X - 6, Y - 13); c.lineTo(X + 7, Y); c.lineTo(X - 6, Y + 13); c.stroke(); } c.restore(); }
      x += GAP;
    }
    return k;
  }
}
