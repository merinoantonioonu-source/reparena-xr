// La figura de las cortinillas, lista para la foto: siempre la misma persona (atleta.bin), con sus gafas, en la postura que se le diga y
// con los músculos que trabajan encendidos.
import { add, cross, dot, pose, readBody, skin, sub, unit, len } from './pose.mjs';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Dónde acaba el pelo (m por encima del ojo), según lo adelante o atrás que esté (z, m desde el ojo): frente, sienes, oreja y nuca. */
export const hairLine = (z) => (z > -0.03 ? 0.074 : z > -0.075 ? 0.074 - 0.034 * smooth(-0.03, -0.075, z) : 0.04 - 0.1 * smooth(-0.105, -0.17, z));

/** Los músculos: cuánto es de cada uno un punto del cuerpo en reposo (0 a 1). */
export function muscles(M) {
  const H = M.H, front = [0, 0, 1], side = (p) => (p[0] >= 0 ? 'L' : 'R');
  // un punto junto a un hueso: su sitio a lo largo (0 a 1) y hacia dónde queda del eje
  const along = (p, a, b) => { const d = sub(b, a), l = len(d), u = unit(d), k = dot(sub(p, a), u); return { t: k / l, r: unit(sub(sub(p, a), [u[0] * k, u[1] * k, u[2] * k])), out: len(sub(sub(p, a), [u[0] * k, u[1] * k, u[2] * k])) }; };
  const span = (t, a, b, c, d) => smooth(a, b, t) * smooth(d, c, t);
  const thigh = (p) => along(p, H('upperleg01.' + side(p)), H('lowerleg01.' + side(p))), shin = (p) => along(p, H('lowerleg01.' + side(p)), H('foot.' + side(p)));
  const upper = (p) => along(p, H('upperarm01.' + side(p)), H('lowerarm01.' + side(p))), fore = (p) => along(p, H('lowerarm01.' + side(p)), H('wrist.' + side(p)));
  const bend = Object.fromEntries(['L', 'R'].map((s) => { const u = unit(sub(H('lowerarm01.' + s), H('upperarm01.' + s))), l = sub(H('wrist.' + s), H('lowerarm01.' + s)); return [s, unit(sub(l, [u[0] * dot(l, u), u[1] * dot(l, u), u[2] * dot(l, u)]))]; })); // (hacia dónde dobla el codo: el bíceps)
  const egg = (p, c, r) => { const q = [(Math.abs(p[0]) - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]]; return smooth(1.05, 0.45, len(q)); };
  const arm = (p) => Math.abs(p[0]) > 0.2, leg = (p) => p[1] < H('root')[1] + 0.02 && !arm(p), sh = H('upperarm01.L'), hy = H('root')[1], cy = H('spine01')[1];
  return {
    cuadriceps: (p) => { if (!leg(p)) return 0; const { t, r } = thigh(p); return span(t, 0.1, 0.24, 0.84, 0.99) * smooth(-0.1, 0.45, dot(r, front)); },
    femoral: (p) => { if (!leg(p)) return 0; const { t, r } = thigh(p); return span(t, 0.2, 0.34, 0.86, 1.0) * smooth(0.1, -0.4, dot(r, front)); },
    gluteo: (p) => (arm(p) ? 0 : egg(p, [0.085, hy - 0.015, -0.105], [0.105, 0.125, 0.1])),
    gluteo_lado: (p) => (arm(p) ? 0 : egg(p, [0.15, hy + 0.03, -0.05], [0.085, 0.13, 0.12])),
    gemelo: (p) => { if (p[1] > H('lowerleg01.L')[1]) return 0; const { t, r } = shin(p); return span(t, 0.05, 0.18, 0.4, 0.6) * smooth(0.2, -0.3, dot(r, front)); },
    pecho: (p) => egg(p, [0.085, cy + 0.045, 0.085], [0.115, 0.085, 0.09]),
    hombro: (p) => egg(p, [sh[0] + 0.012, sh[1] + 0.005, sh[2]], [0.075, 0.09, 0.085]),
    triceps: (p) => { if (!arm(p)) return 0; const { t, r } = upper(p); return span(t, 0.12, 0.3, 0.82, 1.0) * smooth(0.15, -0.45, dot(r, bend[side(p)])); },
    biceps: (p) => { if (!arm(p)) return 0; const { t, r } = upper(p); return span(t, 0.14, 0.32, 0.84, 1.0) * smooth(-0.05, 0.5, dot(r, bend[side(p)])); },
    antebrazo: (p) => { if (!arm(p)) return 0; const { t } = fore(p); return span(t, 0.0, 0.12, 0.55, 0.85); },
    dorsal: (p) => (arm(p) ? 0 : egg(p, [0.13, cy - 0.055, -0.055], [0.085, 0.16, 0.115])),
    trapecio: (p) => (arm(p) ? 0 : egg(p, [0.055, cy + 0.075, -0.09], [0.085, 0.1, 0.08])),
    lumbar: (p) => (arm(p) ? 0 : egg(p, [0.035, hy + 0.15, -0.09], [0.06, 0.13, 0.07])),
    abdomen: (p) => (arm(p) ? 0 : smooth(0.02, 0.07, p[2]) * smooth(0.115, 0.07, Math.abs(p[0])) * span(p[1], hy + 0.02, hy + 0.08, cy - 0.06, cy)),
    oblicuo: (p) => (arm(p) ? 0 : smooth(0.075, 0.115, Math.abs(p[0])) * span(p[1], hy + 0.03, hy + 0.09, cy - 0.11, cy - 0.04)),
  };
}

/** Las vecinas de cada punto de una pieza de ropa (y cuáles están en su borde), para alisarla. */
function mesh(M, groups) {
  const own = new Uint8Array(M.n), E = new Map();
  for (let i = 0; i < M.n; i++) own[i] = groups.includes(M.groups[M.group[i]]) ? 1 : 0;
  for (let f = 0; f < M.face.length; f += 4) {
    const q = Array.from(M.face.subarray(f, f + 4)).filter((v) => v !== 65535);
    if (!q.every((v) => own[v])) continue;
    q.forEach((a, k) => { const b = q[(k + 1) % q.length], key = a < b ? a * 65536 + b : b * 65536 + a; E.set(key, (E.get(key) ?? 0) + 1); });
  }
  const near = new Map(), edge = new Map(), put = (m, a, b) => (m.get(a) ?? m.set(a, []).get(a)).push(b);
  for (const [key, n] of E) { const a = Math.floor(key / 65536), b = key % 65536; put(near, a, b); put(near, b, a); if (n === 1) { put(edge, a, b); put(edge, b, a); } }
  return { near, edge };
}
/** Mete hacia dentro la piel que tapa la camiseta (junto al cuello, si no, asomaba). */
function tuck(M, { near, edge }) {
  const nor = new Float32Array(M.n * 3), P = (i) => [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]], top = [...near.keys()].filter((v) => M.pos[v * 3 + 1] > M.H('spine01')[1] - 0.05 && Math.abs(M.pos[v * 3]) < 0.24);
  for (let f = 0; f < M.face.length; f += 4) { const [a, b, c] = M.face.subarray(f, f + 3), n = cross(sub(P(b), P(a)), sub(P(c), P(a))); for (const v of M.face.subarray(f, f + 4)) if (v !== 65535) for (let k = 0; k < 3; k++) nor[v * 3 + k] += n[k]; }
  const inside = [];
  for (let i = 0; i < M.n; i++) {
    if (M.groups[M.group[i]] !== 'piel') continue;
    const p = P(i); if (p[1] < M.H('spine01')[1] - 0.05 || Math.abs(p[0]) > 0.2) continue;
    let best = 9, at = -1; for (const v of top) { const d = Math.hypot(M.pos[v * 3] - p[0], M.pos[v * 3 + 1] - p[1], M.pos[v * 3 + 2] - p[2]); if (d < best) { best = d; at = v; } }
    if (best < 0.035 && !edge.has(at)) inside.push(i);
  }
  for (const i of inside) { const n = unit([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]); for (let k = 0; k < 3; k++) M.pos[i * 3 + k] -= n[k] * 0.014; }
}
/** Alisa la ropa donde la postura la estira o la arruga (la sisa, con los brazos arriba): el borde, a lo largo de él. */
function iron(M, pos, { near, edge, neck }, rounds = 14) {
  const d = (P, a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), w = new Map();
  for (const [a, L] of near) { let k = 0; for (const b of L) { const r = d(pos, a, b) / Math.max(1e-5, d(M.pos, a, b)); k = Math.max(k, r > 1 ? r - 1 : 1 / Math.max(r, 0.05) - 1); } w.set(a, smooth(0.25, 0.9, k) * (neck ? smooth(0.075, 0.135, Math.abs(M.pos[a * 3])) : 1)); }
  // (y lo de alrededor, un poco)
  for (let q = 0; q < 3; q++) { const c = new Map(w); for (const [a, L] of near) { let m = w.get(a); for (const b of L) m = Math.max(m, w.get(b) * 0.8); c.set(a, neck ? m * smooth(0.06, 0.12, Math.abs(M.pos[a * 3])) : m); } for (const [a, m] of c) w.set(a, m); }
  for (let q = 0; q < rounds; q++) {
    const next = [];
    for (const [a, L] of near) {
      const k = w.get(a) * 0.55; if (k < 0.01) continue;
      const N = edge.get(a) ?? L; let x = 0, y = 0, z = 0; for (const b of N) { x += pos[b * 3]; y += pos[b * 3 + 1]; z += pos[b * 3 + 2]; }
      next.push(a, pos[a * 3] + (x / N.length - pos[a * 3]) * k, pos[a * 3 + 1] + (y / N.length - pos[a * 3 + 1]) * k, pos[a * 3 + 2] + (z / N.length - pos[a * 3 + 2]) * k);
    }
    for (let i = 0; i < next.length; i += 4) { const a = next[i] * 3; pos[a] = next[i + 1]; pos[a + 1] = next[i + 2]; pos[a + 2] = next[i + 3]; }
  }
}

export class Atleta {
  /** `K`: lo de three que hace falta ({ piece, headset, move, Matrix4, Quaternion }); `buf`: atleta.bin descomprimido. */
  constructor(buf, K) {
    const M = (this.M = readBody(buf));
    this.K = K;
    const gid = M.groups.map(K.piece), n = M.n, idx = [];
    this.id = Float32Array.from(M.group, (g) => gid[g]);
    for (let i = 0; i < M.face.length; i += 4) { const [a, b, c, d] = M.face.subarray(i, i + 4); idx.push(a, b, c); if (d !== 65535) idx.push(a, c, d); }
    this.idx = Uint32Array.from(idx);
    // el pelo y la suela: la misma malla, con otra pieza a partir de una línea (así el borde sale limpio)
    this.alt = new Float32Array(n * 2);
    const hair = K.piece('pelo'), sole = K.piece('suela'), hb = M.ix.head, e = M.eye;
    for (let i = 0; i < n; i++) {
      const g = M.groups[M.group[i]], y = M.pos[i * 3 + 1], z = M.pos[i * 3 + 2];
      let on = 0, k = -1;
      if (g === 'piel') { let w = 0; for (let j = 0; j < 4; j++) if (M.joint[i * 4 + j] === hb) w += M.weight[i * 4 + j]; if (w > 127) { on = hair; k = y - e[1] - hairLine(z - e[2]); } }
      if (g === 'zapatilla') { on = sole; k = 0.03 + 0.01 * smooth(0.05, -0.06, z) + 0.006 * smooth(0.12, 0.2, z) - y; }
      this.alt[i * 2] = on * k; this.alt[i * 2 + 1] = k;
    }
    this.mus = muscles(M);
    this.cloth = ['camiseta', 'pantalon'].filter((g) => M.groups.includes(g)).map((g) => ({ ...mesh(M, [g]), neck: g === 'camiseta' }));
    tuck(M, this.cloth[0]);
    this.hs = K.headset(e);
    this.cache = new Map();
  }
  /** Los músculos de cada pieza de ropa: los de las piernas, en la piel y el pantalón; los demás, en la piel y la camiseta. */
  on(m, g) { return g === 'piel' || (['cuadriceps', 'femoral', 'gluteo', 'gluteo_lado'].includes(m) ? g === 'pantalon' : g === 'camiseta'); }
  /** El brillo de los músculos que trabajan (y los de ayuda, más flojos), por vértice. */
  glow(work, col = [1, 0.27, 0.03]) {
    const key = JSON.stringify([work, col]);
    if (!this.cache.has(key)) {
      const { pos, n } = this.M, g = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
        let k = 0;
        for (const [m, w] of Object.entries(work)) { const [name, s] = m.split('.'); if ((s && (p[0] >= 0 ? 'L' : 'R') !== s) || !this.on(name, this.M.groups[this.M.group[i]])) continue; k = Math.max(k, this.mus[name](p) * w); }
        g.set([...col, k * 0.74], i * 4);
      }
      this.cache.set(key, g);
    }
    return this.cache.get(key);
  }
  /** La figura en una postura: sus mallas y sus huesos ({ items, R }). */
  put(p, work = {}) {
    const { K, M } = this, R = pose(M, p), pos = skin(M, R), hb = M.ix.head, h0 = M.bones[hb].h;
    for (const q of this.cloth) iron(M, pos, q);
    const m = new K.Matrix4().makeTranslation(...R.X[hb]).multiply(new K.Matrix4().makeRotationFromQuaternion(new K.Quaternion(...R.G[hb]))).multiply(new K.Matrix4().makeTranslation(-h0[0], -h0[1], -h0[2]));
    const items = [{ yo: 1, pos, idx: this.idx, id: this.id, alt: this.alt, glow: this.glow(work) }, ...this.hs.map((o) => K.move({ ...o, pos: o.pos.slice(), nor: o.nor.slice() }, m))];
    let low = 9;
    for (let i = 1; i < pos.length; i += 3) low = Math.min(low, pos[i]);
    return { items, R, low, pos };
  }
}
export { add, cross, dot, sub, unit, len };
