// Los gestos de la biblioteca (Universal Animation Library, de Quaternius: el archivo, en el historial, BASE) a la medida de un cuerpo que no es el de una persona: están hechos
// para alguien delgado, y al puglin, que es todo cabeza y barriga, el brazo le pasaba por dentro al dar un golpe (pedido del usuario: «el
// brazo sale de la boca, como si atravesara su cuerpo, lo cual es antinatural»). Cada fotograma se busca la postura más parecida en que
// los brazos, y el arma que llevan, van por fuera; y se guarda en el propio modelo, con el nombre que se diga (los que usa su fila de
// la tabla, src/combat/foes.ts).
import { Matrix4, Quaternion, Vector3 } from 'three';
import { acc } from './glb.mjs';
import { limbOf, Model } from './roce.mjs';

const FPS = 30, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** El bulto de cada hueso del cuerpo: hasta dónde llega en cada dirección desde su centro (en su propio espacio). */
class Bulk {
  constructor(pts, nu = 32, nv = 16) {
    this.nu = nu;
    this.nv = nv;
    this.c = pts.reduce((a, p) => a.add(p), new Vector3()).divideScalar(pts.length);
    const R = (this.R = new Float64Array(nu * nv)), d = new Vector3();
    for (const p of pts) {
      d.subVectors(p, this.c);
      const r = d.length(), [u, v] = this.at(d.x / r, d.y / r, d.z / r);
      R[v * nu + u] = Math.max(R[v * nu + u], r);
    }
    // (donde no hay ningún punto, lo de alrededor)
    for (let it = 0; it < 12; it++) {
      const S = R.slice();
      for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) if (!S[v * nu + u]) {
        let a = 0, n = 0;
        for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const q = v + dv >= 0 && v + dv < nv ? S[(v + dv) * nu + ((u + du + nu) % nu)] : 0;
          if (q) a += q, n++;
        }
        if (n) R[v * nu + u] = a / n;
      }
    }
  }
  at(x, y, z) {
    return [Math.min(this.nu - 1, Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * this.nu)), Math.min(this.nv - 1, Math.floor((Math.acos(clamp(y, -1, 1)) / Math.PI) * this.nv))];
  }
  /** Lo hondo que está un punto (positivo, dentro). */
  deep(x, y, z) {
    x -= this.c.x;
    y -= this.c.y;
    z -= this.c.z;
    const r = Math.hypot(x, y, z) || 1e-6, [u, v] = this.at(x / r, y / r, z / r);
    return this.R[v * this.nu + u] - r;
  }
}

/** Los puntos de un miembro, repartidos (cada vez, el que más lejos queda de los que ya hay). */
function spread(all, max) {
  if (!all.length) return [];
  const got = [all[0]], d = all.map(() => Infinity);
  while (got.length < Math.min(max, all.length)) {
    let b = 0;
    all.forEach((p, i) => ((d[i] = Math.min(d[i], p.distanceToSquared(got[got.length - 1]))), d[i] > d[b] && (b = i)));
    if (d[b] <= 0) break;
    got.push(all[b]);
  }
  return got;
}

/**
 * M: el modelo (roce.mjs); A: la biblioteca (readGlb); list: { nombre nuevo: { from, keys: [[t nuevo, t de la biblioteca], …], loop,
 * pose(P, t) } } — `keys`, a qué momento de la biblioteca corresponde cada momento del gesto (sin ellos, tal cual); `pose`, un retoque.
 * Devuelve { nombre: { T, ts, tracks: [{ node, path, v }] } }.
 */
export function fit(M, A, list, { gap = 0.02, fix = true } = {}) {
  const at = (n) => M.nodes.findIndex((q) => q.n === n), k = M.nodes[at('pelvis')].t0.z / A.j.nodes.find((n) => n.name === 'pelvis').translation[2];
  // los gestos de la biblioteca, con los huesos de este (sin `root`, que lo mueve el juego)
  const lib = new Map(A.j.animations.map((a) => {
    const ch = [];
    for (const c of a.channels) {
      const name = A.j.nodes[c.target.node].name, i = at(name);
      if (name === 'root' || i < 0 || !(c.target.path === 'rotation' || (c.target.path === 'translation' && name === 'pelvis'))) continue;
      const s = a.samplers[c.sampler], v = acc(A, s.output);
      if (c.target.path === 'translation') for (let q = 0; q < v.length; q++) v[q] *= k;
      ch.push({ node: i, path: c.target.path, ts: acc(A, s.input), v, k: c.target.path === 'rotation' ? 4 : 3, cub: s.interpolation === 'CUBICSPLINE', step: s.interpolation === 'STEP' });
    }
    return [a.name, { ch, T: Math.max(...ch.map((c) => c.ts[c.ts.length - 1])) }];
  }));
  M.clips = lib;
  // el cuerpo, hueso a hueso, y los puntos de cada brazo (en el espacio de su hueso)
  M.pose(null, 0);
  const local = M.names.map(() => []), own = M.names.map(() => []), p = new Vector3(), J = (n) => M.names.indexOf(n);
  for (let v = 0; v < M.n; v++) {
    let b = 0, w = -1;
    for (let c = 0; c < 4; c++) {
      const q = M.J[4 * v + c], z = M.W[4 * v + c];
      if (z > w) w = z, b = q;
      if (z > 0.3) local[q].push(new Vector3().fromArray(M.P, 3 * v).applyMatrix4(M.inv[q]));
    }
    own[b].push(new Vector3().fromArray(M.P, 3 * v).applyMatrix4(M.inv[b]));
  }
  const body = M.names.map((n, i) => ({ n, i, b: !limbOf(n) && !/^Lid|estado|root/.test(n) && local[i].length > 24 ? new Bulk(local[i]) : null })).filter((q) => q.b);
  const inv = body.map(() => new Matrix4()), deepest = (x, y, z) => {
    let d = -9;
    body.forEach((q, i) => {
      const e = inv[i].elements, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      d = Math.max(d, q.b.deep(X, Y, Z));
    });
    return d;
  };
  const world = (i) => M.nodes[M.joints[i]].w, shells = () => body.forEach((q, i) => inv[i].copy(world(q.i)).invert());
  // (las unidades del hueso no tienen por qué ser metros: lo grande que es una, en el modelo)
  shells();
  const size = M.out.reduce((a, y, i) => (i % 3 === 1 ? Math.max(a, y) : a), 0), unit = new Vector3().setFromMatrixColumn(world(body[0].i), 0).length(), D = (x, y, z) => deepest(x, y, z) * unit;
  const arms = ['l', 'r'].map((s) => {
    const chain = [`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`], fingers = M.names.filter((n) => new RegExp(`^(index|middle|ring|thumb)_.*_${s}$`).test(n)), fore = M.nodes[at(`lowerarm_${s}`)].t0.length();
    const pts = [[chain[0], 8, (q) => q.length() > 0.45 * fore], [chain[1], 14], [chain[2], 26], ...fingers.map((n) => [n, 3])].flatMap(([n, max, ok]) => spread(own[J(n)].filter(ok ?? (() => true)), max).map((v) => ({ j: J(n), v })));
    for (const q of pts) {
      p.copy(q.v).applyMatrix4(world(q.j));
      q.room = Math.min(gap * size, -D(p.x, p.y, p.z) - 0.004 * size);
    }
    return { s, up: at(chain[0]), fore: at(chain[1]), hand: at(chain[2]), sub: chain.concat(fingers).map(at), pts };
  });
  // recolocar solo un brazo (los demás huesos ya están en su sitio)
  const one = new Matrix4(), redo = (a) => {
    for (const i of a.sub) {
      const o = M.nodes[i];
      one.compose(o.t, o.q, o.s);
      o.w.multiplyMatrices(M.nodes[o.up].w, one);
    }
  };
  const PQ = new Quaternion(), S3 = new Vector3(), T3 = new Vector3(), turn = (i, ax, ang) => {
    // (girar un hueso alrededor de un eje del modelo)
    M.nodes[M.nodes[i].up].w.decompose(T3, PQ, S3);
    const r = new Quaternion().setFromAxisAngle(ax, ang);
    M.nodes[i].q.premultiply(PQ.clone().invert().multiply(r).multiply(PQ));
  };
  // (la cara, hacia ti —los del Bestiary miran hacia −Z— y algo hacia arriba, por mucho que el gesto agache o tuerza el cuerpo: k, cuánto)
  M.pose(null, 0);
  M.place();
  const HQ = new Quaternion(), H0 = new Quaternion(), f = new Vector3(), g = new Vector3(), stare = (k, up = 0.3, most = 1.2) => { // (H0: cómo está la cabeza de serie)
    for (const [n, part] of [['neck_01', 0.45], ['Head', 1]]) {
      M.place();
      M.nodes[at('Head')].w.decompose(T3, HQ, S3);
      f.set(0, 0, -1).applyQuaternion(HQ.multiply(H0));
      g.set(0, up, -1).normalize();
      const a = f.angleTo(g), ax = f.cross(g);
      if (a > 0.02 && ax.lengthSq() > 1e-8) turn(at(n), ax.normalize(), Math.min(a, most) * part * k * soft(clamp((2.7 - a) / 1.1, 0, 1)));
    }
  };
  M.nodes[at('Head')].w.decompose(T3, H0, S3);
  H0.invert();
  // x: el brazo entero (adelante, hacia fuera), el codo (alrededor de la línea del hombro a la mano), doblarlo más o menos y la muñeca (2)
  const K = [0.5, 0.5, 0.6, 0.5, 0.45, 0.45], NEAR = [0.35, 0.35, 0.4, 0.3, 0.3, 0.3], X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), P = (i, o) => o.setFromMatrixPosition(M.nodes[i].w);
  const apply = (a, x, q0) => {
    for (const [i, q] of [[a.up, q0[0]], [a.fore, q0[1]], [a.hand, q0[2]]]) M.nodes[i].q.copy(q);
    redo(a);
    if (x[0]) turn(a.up, X, x[0]);
    if (x[1]) turn(a.up, Z, x[1]);
    redo(a);
    if (x[2]) {
      const ax = P(a.hand, new Vector3()).sub(P(a.up, new Vector3())).normalize();
      turn(a.up, ax, x[2]);
      redo(a);
    }
    if (x[3]) {
      const s = P(a.up, new Vector3()), e = P(a.fore, new Vector3()), h = P(a.hand, new Vector3()), ax = e.clone().sub(s).cross(h.sub(e));
      if (ax.lengthSq() > 1e-12) turn(a.fore, ax.normalize(), x[3]);
      redo(a);
    }
    if (x[4]) turn(a.hand, Y, x[4]);
    if (x[5]) turn(a.hand, X, x[5]);
    if (x[4] || x[5]) redo(a);
  };
  const out = {};
  for (const [name, o] of Object.entries(list)) {
    const C = lib.get(o.from ?? name), keys = o.keys ?? [[0, 0], [C.T, C.T]], T = keys[keys.length - 1][0], n = Math.max(2, Math.round(T * FPS) + 1), ts = Array.from({ length: n }, (_, i) => (i / (n - 1)) * T);
    const when = (t) => {
      let i = 0;
      while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
      const [a, b] = [keys[i], keys[i + 1]];
      return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0] || 1);
    };
    const src = o.from ?? name, base = (i) => {
      M.pose(src, when(ts[i]), o.pose ? (m) => o.pose(m, ts[i], { at, turn: (nm, ax, an) => (m.place(), turn(at(nm), ax, an)), stare, X, Y, Z }) : undefined);
      shells();
    };
    const want = arms.map(() => ts.map(() => Array(6).fill(0)));
    if (fix) for (let pass = 0; pass < 3; pass++) {
      const next = arms.map(() => []);
      for (let i = 0; i < n; i++) {
        base(i);
        arms.forEach((a, w) => {
          const q0 = [a.up, a.fore, a.hand].map((b) => M.nodes[b].q.clone()), goal = want[w][i], before = i ? next[w][i - 1] : o.loop && pass ? next[w][n - 1] ?? want[w][n - 1] : null;
          const cost = (x) => {
            apply(a, x, q0);
            let c = 0;
            for (const q of a.pts) {
              p.copy(q.v).applyMatrix4(world(q.j));
              const d = D(p.x, p.y, p.z) + q.room;
              if (d > 0) c += (d / (0.012 * size)) ** 2;
              if (p.y < 0.01 * size) c += ((0.01 * size - p.y) / (0.012 * size)) ** 2; // (ni la mano ni el arma se clavan en el suelo)
            }
            // (en la primera pasada, lo más cerca posible de la animación; luego, de lo que salió ya alisado)
            for (let q = 0; q < 6; q++) c += (x[q] / K[q]) ** 2 * (pass ? 0.25 : 1) + (pass ? ((x[q] - goal[q]) / (0.4 * K[q])) ** 2 : 0) + (before ? 0.5 * ((x[q] - before[q]) / NEAR[q]) ** 2 : 0);
            return c;
          };
          let best = null, bc = Infinity;
          // (se prueba también a abrir el brazo, a adelantarlo y a echarlo atrás: lo más cercano puede estar al otro lado del bulto)
          const o1 = a.s === 'r' ? 0.5 : -0.5, tries = [[0, 0], [0, o1], [0.6, 0.4 * o1], [-0.6, 0.4 * o1]].map(([f, u]) => [f, u, 0, 0, 0, 0]);
          for (const start of pass ? [goal] : [...(before ? [before] : []), ...tries]) {
            let x = [...start], c = cost(x), st = pass ? 0.3 : 0.9;
            for (let it = 0; it < 70 && st > 0.02; it++) {
              let gain = false;
              for (let q = 0; q < 6; q++) for (const g of [1, -1]) {
                const z = [...x];
                z[q] = clamp(z[q] + g * st * NEAR[q], -1.5, 1.5);
                const cz = cost(z);
                if (cz < c - 1e-6) x = z, c = cz, gain = true;
              }
              if (!gain) st *= 0.5;
            }
            if (c < bc) bc = c, best = x;
          }
          apply(a, best, q0);
          next[w].push(best);
        });
      }
      // alisado en el tiempo (en los que se repiten, el final enlaza con el principio)
      const L = o.loop ? n - 1 : n, idx = (i) => (o.loop ? ((i % L) + L) % L : clamp(i, 0, n - 1));
      next.forEach((q, w) => {
        let v = q;
        for (let r = 0; r < (pass < 2 ? 3 : 1); r++) v = v.map((_, i) => v[idx(i)].map((_, c) => 0.25 * v[idx(i - 1)][c] + 0.5 * v[idx(i)][c] + 0.25 * v[idx(i + 1)][c]));
        want[w] = v;
      });
    }
    // las pistas: los huesos que mueve el gesto (los que se quedan quietos, un solo fotograma)
    const moved = [...new Set(C.ch.map((c) => `${c.node}|${c.path}`))].map((s) => s.split('|')).map(([node, path]) => ({ node: +node, path, v: [] }));
    for (const a of arms) for (const b of [a.up, a.fore, a.hand]) if (!moved.some((q) => q.node === b && q.path === 'rotation')) moved.push({ node: b, path: 'rotation', v: [] });
    for (let i = 0; i < n; i++) {
      base(i);
      if (fix) arms.forEach((a, w) => apply(a, want[w][i], [a.up, a.fore, a.hand].map((b) => M.nodes[b].q.clone())));
      for (const t of moved) {
        const N = M.nodes[t.node];
        if (t.path === 'rotation') {
          const q = N.q, l = t.v.length, s = l && q.x * t.v[l - 4] + q.y * t.v[l - 3] + q.z * t.v[l - 2] + q.w * t.v[l - 1] < 0 ? -1 : 1;
          t.v.push(s * q.x, s * q.y, s * q.z, s * q.w);
        } else t.v.push(N.t.x, N.t.y, N.t.z);
      }
    }
    out[name] = { T, ts, tracks: moved };
  }
  return out;
}

/** Los guarda en el archivo del modelo (O: Out, glb.mjs), como sus propias animaciones. `node(i)`: el nodo de O que es el i de M. */
export function store(O, clips) {
  O.j.animations = Object.entries(clips).map(([name, c]) => {
    const time = O.put(c.ts, 'SCALAR', 5126, false, 0), one = O.put([0], 'SCALAR', 5126, false, 0), samplers = [], channels = [];
    O.j.accessors[time].min = [0];
    O.j.accessors[time].max = [c.T];
    O.j.accessors[one].min = O.j.accessors[one].max = [0];
    for (const t of c.tracks) {
      const k = t.path === 'rotation' ? 4 : 3, still = t.v.every((x, i) => Math.abs(x - t.v[i % k]) < 1e-4), v = still ? t.v.slice(0, k) : t.v;
      samplers.push({ input: still ? one : time, output: k === 4 ? O.put(v, 'VEC4', 5122, true, 0) : O.put(v, 'VEC3', 5126, false, 0), interpolation: 'LINEAR' });
      channels.push({ sampler: samplers.length - 1, target: { node: t.node, path: t.path } });
    }
    return { name, samplers, channels };
  });
}

// ---------------------------------------------------------------- los gestos de cada uno

const sin = Math.sin, bump = (t, a, b, c, d) => clamp((t - a) / (b - a), 0, 1) * clamp((d - t) / (d - c), 0, 1), soft = (x) => x * x * (3 - 2 * x);
/** Agazapado (k, cuánto): las rodillas dobladas, la espalda echada adelante y la cara levantada, como un bicho y no como una persona. */
const crouch = (M, k, { at, turn, X }) => {
  const a = 0.34 * k;
  for (const s of ['l', 'r']) {
    turn(`thigh_${s}`, X, a);
    turn(`calf_${s}`, X, -2 * a);
    turn(`foot_${s}`, X, a);
  }
  M.nodes[at('pelvis')].t.z -= 0.9 * M.nodes[at('pelvis')].t0.z * (1 - Math.cos(a));
  for (const [n, x] of [['spine_01', -0.16], ['spine_02', -0.14], ['spine_03', -0.14], ['neck_01', 0.18], ['Head', 0.22]]) turn(n, X, x * k);
};
const low = (k) => (M, t, h) => crouch(M, k, h);
/** El grito de guerra: el arma en alto, blandiéndola, y el cuerpo entero temblando. */
const brandish = (M, t, h) => {
  const k = bump(t, 0.25, 0.42, 1.05, 1.3), w = sin(t * 26) * k;
  crouch(M, 0.5 * (1 - k), h);
  h.turn('spine_01', h.Y, -0.35 * k); // (de cara a ti: en la biblioteca acaba de lado)
  h.turn('spine_02', h.X, 0.1 * k + 0.03 * w);
  h.turn('spine_03', h.Y, -0.3 * k);
  h.turn('spine_03', h.Z, 0.05 * w);
  h.turn('Head', h.X, 0.2 * k);
  h.turn('Head', h.Z, 0.06 * w);
  h.turn('upperarm_r', h.Z, 0.16 * w);
  h.turn('lowerarm_r', h.X, 0.14 * sin(t * 26 + 0.8) * k);
};
/** Al pegar, el pecho arriba y la cara hacia ti: agachado del todo solo se le veía la coronilla. */
const strike = (a) => (M, t, h) => {
  const k = bump(t, 0.36, 0.52, 0.8, 1.05);
  h.turn('spine_01', h.X, 0.5 * a * k);
  h.turn('spine_03', h.X, 0.5 * a * k);
  h.stare(0.6 + 0.35 * k);
};
const moves = (k) => ({
  Idle_Loop: { loop: true, pose: low(k) }, Walk_Loop: { loop: true, pose: low(0.9 * k) }, Jog_Fwd_Loop: { loop: true, pose: low(0.6 * k) }, Dance_Loop: { loop: true, pose: low(0.5 * k) },
  Hit_Chest: {}, Death01: {}, Roll: {},
  // (con el arma: por encima de la cabeza, de revés y, con una vuelta entera y un salto, el mazazo; el golpe llega a los 0,56 s en los tres)
  Golpe: { from: 'Sword_Attack', keys: [[0, 0], [0.42, 0.3], [0.56, 0.46], [0.7, 0.72], [1, 1.15]], pose: strike(0.3) },
  Golpe2: { from: 'Sword_Regular_B', keys: [[0, 0], [0.42, 0.07], [0.56, 0.25], [0.95, 0.53]], pose: strike(0.55) },
  Mazazo: { from: 'Sword_Regular_C', keys: [[0, 0.12], [0.42, 0.6], [0.56, 0.77], [0.75, 1], [1, 1.35]], pose: strike(0.55) },
  Amenaza: { from: 'Sword_Regular_A', keys: [[0, 0.04], [0.2, 0.15], [0.42, 0.34], [1.1, 0.43], [1.4, 0.43]], pose: brandish },
});
export const MOVES = { puglin: moves(1), imp: { ...moves(0.85), OverhandThrow: {} } };
