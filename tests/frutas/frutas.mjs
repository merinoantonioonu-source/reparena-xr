// Las diez frutas, esculpidas una a una (las mismas del kit de comida de antes y de su tamaño). Colores en lineal: [r, g, b, cuánto lleva
// de su dibujo]. Cada una llena la `Fruta` que se le da y dice con cuántos triángulos se quedan sus cuerpos, de cerca y de lejos.
import { clamp, mix, noise, norm, rng, smooth } from '../enemigos/malla.mjs';
import { DE, RED, net, through } from './forma.mjs';

const TAU = 2 * Math.PI, mixC = (a, b, t) => a.map((v, i) => mix(v, b[i] ?? v, t)), G = (a, b, x) => Math.exp(-(((x - a) / b) ** 2));
const scaled = (pts, R) => through(pts.map((p) => p.map((v) => v * R)));
const turn = (p, ax, a) => {
  const [x, y, z] = p, c = Math.cos(a), s = Math.sin(a);
  return ax === 'x' ? [x, c * y - s * z, s * y + c * z] : ax === 'y' ? [c * x + s * z, y, -s * x + c * z] : [c * x - s * y, s * x + c * y, z];
};
// ---------------------------------------------------------------- lo que comparten: rabillos y hojas
const WOOD = [0.16, 0.075, 0.025], WOODG = [0.2, 0.2, 0.045], LEAF = [0.05, 0.165, 0.028], LEAF2 = [0.105, 0.26, 0.04], PALE = [0.16, 0.28, 0.095];
const stalk = (F, pts, r0, r1, o = {}) => F.tube({
  path: through(pts), rad: (t) => mix(r0, r1, smooth(0.55, 1, t)) * (1 + 0.5 * smooth(0.16, 0, t) * (o.foot ?? 0)) * (1 + 0.08 * noise(t * 9, 3, r0 * 900)), col: (t) => [...mixC(o.a ?? WOODG, o.b ?? WOOD, smooth(0.15, 0.9, t)), 1], flat: true, ...o.tube,
});
/** Una hoja de árbol frutal: ovalada, con su punta; se arquea por donde vaya `pts`. */
const treeLeaf = (F, pts, w, o = {}) => {
  const k = o.rnd ?? 0.5;
  F.leaf({
    path: through(pts), fold: o.fold ?? 0.38, rnd: k, up: o.up, wide: (t) => w * Math.sin(Math.PI * clamp(t) ** 0.78) ** 0.85 + 0.0006, wave: (t, s) => w * 0.12 * Math.sin(t * 10 + 2 * k + (s > 0 ? 1.7 : 0)) * s * s,
    col: (t, s, top) => [...(top ? mixC(o.a ?? LEAF, o.b ?? LEAF2, clamp(0.35 * Math.abs(s) + 0.4 * noise(t * 5, s * 2, k * 9) + 0.25)) : PALE), 1], ...o.leaf,
  });
};

export const FRUTAS = {
  Apple(F) {
    const R = 0.098;
    const prof = scaled([[0, 0.2], [0.07, 0.15], [0.17, 0.055], [0.3, 0], [0.46, 0.025], [0.7, 0.2], [0.9, 0.52], [1, 0.94], [0.97, 1.27], [0.83, 1.54], [0.62, 1.69], [0.42, 1.71], [0.24, 1.6], [0.11, 1.42], [0.045, 1.3], [0, 1.27]], R);
    F.body({
      prof, skin: DE.manzana, rnd: 0.31,
      mold: ([x, y, z], a) => {
        // (cinco lóbulos, marcados en la base; algo más alta por un lado)
        const k = 1 + 0.024 * Math.cos(5 * a + 0.4) * smooth(1.35 * R, 0.1 * R, y) + 0.012 * noise(2 * Math.cos(a), 2 * Math.sin(a), y * 14), low = smooth(0.4 * R, 0, y);
        return [x * k * 1.02, y - 0.03 * R * Math.cos(5 * a + 0.4) * low + 0.05 * x * smooth(0.5 * R, 1.5 * R, y), z * k * 0.98];
      },
      col: ([x, y, z], a, t) => {
        const sun = 0.5 + 0.5 * Math.cos(a - 0.7), n = 0.5 + 0.5 * noise(Math.cos(a) * 2.2, y * 16, Math.sin(a) * 2.2), q = Math.hypot(x, z), top = smooth(0.6, 0.8, t), pit = smooth(0.46 * R, 0.1 * R, q) * top, low = smooth(0.42 * R, 0.1 * R, q) * smooth(0.3, 0.1, t), hole = smooth(0.17 * R, 0.05 * R, q) * top;
        // (rojo por donde le dio el sol; por la sombra y en los dos hoyos asoma el amarillo; al fondo del de arriba, pardo)
        const c = mixC(mixC([0.3, 0.012, 0.016], [0.5, 0.036, 0.026], clamp(0.55 * sun + 0.55 * n)), [0.2, 0.11, 0.035], hole);
        return [...c, clamp(0.72 + 0.5 * sun + 0.3 * (n - 0.5) - 0.85 * pit - 0.9 * low + hole)];
      },
    });
    stalk(F, [[0, 1.2 * R, 0], [0.002, 1.5 * R, 0.001], [0.008, 1.85 * R, 0.003], [0.02, 2.14 * R, 0.004]], 0.0038, 0.0062, { foot: 0.5 });
    treeLeaf(F, [[0.004, 1.52 * R, 0], [0.026, 1.93 * R, 0.012], [0.062, 2.06 * R, 0.028], [0.104, 1.86 * R, 0.046]], 0.026, { rnd: 0.3 });
    // (el resto de la flor, en la base)
    if (!F.far) for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3, c = Math.cos(a), s = Math.sin(a);
      F.leaf({ path: through([[0.004 * c, 0.16 * R, 0.004 * s], [0.009 * c, 0.1 * R, 0.009 * s], [0.012 * c, 0.02 * R, 0.012 * s]]), wide: (t) => 0.004 * (1 - t) + 0.0004, col: () => [0.09, 0.05, 0.02, 0], nu: 2, nv: 2, thick: 0.0006, up: [c, 0, s], fold: 0.1 });
    }
    return { near: 1500, far: 200 };
  },

  Orange(F) {
    const R = 0.085, Y = 1.79 * R;
    const prof = through(Array.from({ length: 41 }, (_, i) => {
      const t = (i / 40) * Math.PI, dip = 0.06 * G(Math.PI, 0.3, t) + 0.03 * G(0, 0.22, t);
      return [R * Math.sin(t), R * (0.95 - 0.95 * Math.cos(t) * (1 - dip))];
    }));
    F.body({
      prof, skin: DE.citrico, rnd: 0.4, mold: ([x, y, z], a) => [x * (1 + 0.01 * noise(Math.cos(a) * 1.6, y * 12, Math.sin(a) * 1.6)), y, z * (1 + 0.012 * noise(Math.cos(a) * 1.6 + 5, y * 12, Math.sin(a) * 1.6))],
      col: ([, y], a, t) => [...mixC(mixC([0.86, 0.19, 0.006], [0.96, 0.3, 0.012], 0.5 + 0.5 * noise(Math.cos(a) * 1.8, y * 14, Math.sin(a) * 1.8)), [0.62, 0.3, 0.02], 0.7 * smooth(0.9, 0.99, t)), 1],
    });
    // (el botón verde del rabillo: una estrella de cinco puntas)
    if (!F.far) F.body({ prof: through([[0, -0.002], [0.007, -0.001], [0.012, 0.001], [0.0095, 0.0036], [0.004, 0.005], [0, 0.0052]]), seg: 60, ring: 20, skin: DE.rabo, mold: ([x, y, z], a) => { const k = 1 + 0.42 * Math.cos(5 * a) * smooth(0.004, 0.012, Math.hypot(x, z)); return [x * k, y - 7 * (Math.hypot(x, z) * k) ** 2, z * k]; }, place: ([x, y, z]) => [x, y + Y, z], col: () => [0.12, 0.2, 0.035, 1] });
    stalk(F, [[0, Y, 0], [0.0008, Y + 0.008, 0], [0.002, Y + 0.018, 0.001]], 0.0032, 0.0038, { a: [0.13, 0.19, 0.03], b: [0.2, 0.13, 0.05], tube: { ring: 3 } });
    treeLeaf(F, [[0.001, Y + 0.004, 0], [0.024, Y + 0.02, -0.012], [0.056, Y + 0.018, -0.03], [0.088, Y - 0.012, -0.05]], 0.022, { rnd: 0.7, a: [0.03, 0.12, 0.02], b: [0.06, 0.2, 0.028] });
    return { near: 1500, far: 200 };
  },

  Lemon(F) {
    const R = 0.079;
    const prof = scaled([[0, 0], [0.09, 0.015], [0.17, 0.09], [0.24, 0.2], [0.44, 0.36], [0.74, 0.62], [0.95, 1.02], [1, 1.36], [0.94, 1.74], [0.72, 2.16], [0.42, 2.44], [0.25, 2.56], [0.17, 2.66], [0.1, 2.7], [0, 2.69]], R);
    const tilt = (p) => turn([p[0], p[1] - 1.35 * R, p[2]], 'z', 0.62), top = (x, y, z) => tilt([x, y * R, z]);
    F.body({
      prof, skin: DE.citrico, rnd: 0.6, place: tilt, mold: ([x, y, z], a) => { const k = 1 + 0.02 * noise(Math.cos(a) * 1.7, y * 15, Math.sin(a) * 1.7) + 0.012 * Math.cos(5 * a) * smooth(0.6 * R, 0.1 * R, Math.min(y, 2.7 * R - y)); return [x * k, y, z * k]; },
      col: ([, y], a, t) => [...mixC(mixC([0.93, 0.6, 0.012], [0.98, 0.74, 0.04], 0.5 + 0.5 * noise(Math.cos(a) * 2, y * 13, Math.sin(a) * 2)), [0.42, 0.5, 0.03], 0.75 * smooth(0.86, 1, t) + 0.45 * smooth(0.1, 0, t)), 1],
    });
    stalk(F, [top(0, 2.62, 0), top(0.001, 2.74, 0), top(0.003, 2.9, 0.001)], 0.0038, 0.0046, { a: [0.13, 0.19, 0.03], b: [0.2, 0.13, 0.05], tube: { ring: 3 } });
    treeLeaf(F, [top(0, 2.72, 0), top(0.024, 2.86, 0.012), top(0.062, 2.6, 0.034), top(0.09, 2.1, 0.05)], 0.023, { rnd: 0.2, a: [0.045, 0.15, 0.02], b: [0.095, 0.25, 0.03], up: norm(turn([0.3, 1, 0], 'z', 0.4)) });
    return { near: 1500, far: 200 };
  },

  Pear(F) {
    const R = 0.092, H = 2.69 * R;
    const prof = scaled([[0, 0.13], [0.07, 0.09], [0.18, 0.015], [0.4, 0.02], [0.72, 0.2], [0.94, 0.52], [1, 0.86], [0.93, 1.22], [0.75, 1.56], [0.56, 1.86], [0.445, 2.14], [0.37, 2.4], [0.27, 2.6], [0.14, 2.69], [0.05, 2.66], [0, 2.63]], R);
    const bow = (y) => 0.17 * R * smooth(0.6, 1, y / H) ** 1.3, T = bow(H);
    F.body({
      prof, skin: DE.pera, rnd: 0.45, mold: ([x, y, z], a) => { const k = 1 + 0.022 * noise(Math.cos(a) * 1.8, y * 15, Math.sin(a) * 1.8); return [x * k + bow(y), y + 0.06 * x * smooth(0.2, 0.6, y / H), z * k]; },
      col: ([, y], a, t) => {
        // (verde que va a amarillo, con un rubor suave por donde le dio el sol)
        const sun = 0.5 + 0.5 * Math.cos(a - 0.9), n = 0.5 + 0.5 * noise(Math.cos(a) * 1.6, y * 9, Math.sin(a) * 1.6), c = mixC(mixC([0.27, 0.36, 0.05], [0.52, 0.47, 0.075], clamp(0.2 + 0.55 * sun + 0.5 * (n - 0.5))), [0.5, 0.15, 0.055], 0.62 * smooth(0.45, 1.05, sun * (0.8 + 0.4 * n)) * smooth(0.04, 0.3, t) * smooth(0.95, 0.5, t));
        return [...c, clamp(smooth(0.9, 0.99, t) + 0.9 * smooth(0.12, 0.03, t))];
      },
    });
    stalk(F, [[T, 2.58 * R, 0], [T + 0.003, 2.85 * R, 0], [T + 0.014, 3.12 * R, 0.003], [T + 0.032, 3.32 * R, 0.005]], 0.0046, 0.0066, { foot: 0.9 });
    treeLeaf(F, [[T + 0.005, 2.86 * R, 0], [T - 0.02, 3.12 * R, 0.014], [T - 0.056, 3.12 * R, 0.034], [T - 0.092, 2.84 * R, 0.05]], 0.022, { rnd: 0.8 });
    return { near: 1600, far: 220 };
  },

  Cherries(F) {
    const R = 0.044, J = [0, 0.182, 0];
    const prof = scaled([[0, 0.05], [0.14, 0.015], [0.38, 0.06], [0.74, 0.33], [0.96, 0.78], [1, 1.12], [0.9, 1.5], [0.66, 1.76], [0.4, 1.81], [0.2, 1.72], [0.07, 1.6], [0, 1.57]], R);
    [[-0.047, 0.006, 0.16, 0.2, 0.2], [0.045, -0.02, -0.2, 0.9, 0]].forEach(([x0, z0, lean, rnd, y0], i) => {
      const put = (p) => { const q = turn(p, 'z', lean); return [q[0] + x0, q[1] + y0 * R, q[2] + z0]; };
      F.body({
        prof, seg: 96, ring: 72, skin: DE.cereza, rnd, place: put,
        // (un surco apenas de arriba abajo)
        mold: ([x, y, z], a) => { const k = 1 - 0.035 * G(0, 0.28, Math.atan2(Math.sin(a - 2), Math.cos(a - 2))) * smooth(0.2 * R, 0.9 * R, y); return [x * k, y, z * k * 0.97]; },
        col: ([, y], a, t) => [...mixC(mixC([0.2, 0.006, 0.014], [0.42, 0.014, 0.024], clamp(0.5 + 0.55 * noise(Math.cos(a) * 1.5 + 3 * i, y * 24, Math.sin(a) * 1.5))), [0.12, 0.006, 0.01], smooth(0.86, 0.98, t)), 1],
      });
      const s = put([0, 1.52 * R, 0]), e = put([0.001, 2.1 * R, 0.001]);
      stalk(F, [s, e, [mix(e[0], J[0], 0.5) + (i ? 0.012 : -0.012), mix(e[1], J[1], 0.55), mix(e[2], J[2], 0.5)], [J[0] + (i ? 0.002 : -0.002), J[1], J[2]]], 0.0021, 0.0031, { a: [0.24, 0.2, 0.03], b: [0.17, 0.22, 0.035], tube: { flat: false, seg: 6, ring: 12, far: [3, 5] } });
    });
    F.body({ prof: scaled([[0, 0], [0.8, 0.25], [1, 0.8], [0.7, 1.4], [0, 1.6]], 0.0062), seg: 24, ring: 16, skin: DE.rabo, mold: ([x, y, z], a) => { const k = 1 + 0.2 * noise(Math.cos(a) * 2, y * 200, Math.sin(a) * 2); return [x * k * 1.5, y, z * k]; }, place: ([x, y, z]) => [x + J[0], y + J[1] - 0.004, z + J[2]], col: () => [0.15, 0.09, 0.03, 1] });
    treeLeaf(F, [[J[0], J[1] + 0.001, J[2]], [0.03, 0.198, 0.014], [0.066, 0.186, 0.026], [0.098, 0.15, 0.034]], 0.025, { rnd: 0.35, fold: 0.3 });
    return { near: 1700, far: 240 };
  },

  Strawberry(F) {
    const R = 0.066, N = 11, Y = 2.42 * R, Q = rng(5);
    const prof = scaled([[0, 0], [0.1, 0.025], [0.24, 0.13], [0.45, 0.42], [0.68, 0.85], [0.88, 1.3], [1, 1.75], [0.98, 2.08], [0.82, 2.32], [0.54, 2.45], [0.26, 2.46], [0.1, 2.43], [0, 2.42]], R);
    const S = F.body({
      prof, seg: 170, ring: 150, skin: DE.fresa, red: RED.fresa, mold: ([x, y, z], a) => { const k = 1 + 0.035 * noise(Math.cos(a) * 1.7, y * 16, Math.sin(a) * 1.7) + 0.02 * Math.cos(3 * a + 1) * smooth(0.4 * R, 1.8 * R, y); return [x * k, y, z * k * 0.95]; },
      col: ([, y], a, t) => [...mixC(mixC([0.4, 0.014, 0.014], [0.6, 0.032, 0.022], clamp(0.5 + 0.5 * noise(Math.cos(a) * 2, y * 20, Math.sin(a) * 2))), [0.75, 0.4, 0.24], 0.85 * smooth(0.87, 0.955, t)), 1],
    });
    // (los hoyos de las pepitas, de verdad: se notan en el contorno)
    F.lift(S, (p, n, x) => { const q = net(RED.fresa, x[0], x[1], x[2] / 2 + 0.5); return q ? -0.0016 * G(0, 0.0058, q.d) : 0; });
    // el cáliz: sépalos en estrella, unos echados sobre la fresa y otros levantados
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + 0.18 * (Q() - 0.5), up = i % 2, L = (up ? 0.05 : 0.058) * (0.88 + 0.24 * Q()), c = Math.cos(a), s = Math.sin(a), h = up ? [0.006, 0.016, 0.03] : [0.006, 0.006, 0.002], rnd = Q();
      F.leaf({
        path: through([[0.003 * c, Y + 0.001, 0.003 * s], [0.36 * L * c, Y + h[0], 0.36 * L * s], [0.72 * L * c, Y + h[1], 0.72 * L * s], [L * c, Y + h[2], L * s]]), wide: (t) => 0.0125 * Math.sin(Math.PI * clamp(0.16 + 0.84 * t) ** 0.9) ** 0.8 + 0.0004,
        fold: 0.42, wave: (t, x) => 0.0014 * Math.sin(t * 9 + i) * x * x, col: (t, x, top) => [...(top ? mixC([0.07, 0.2, 0.025], [0.14, 0.33, 0.05], clamp(0.3 + 0.5 * t + 0.3 * noise(t * 4, i, x))) : [0.2, 0.34, 0.12]), 0.8], nu: 6, nv: 2, far: [2, 2], thick: 0.0009, rnd,
      });
    }
    stalk(F, [[0, Y, 0], [0.002, Y + 0.018, 0.001], [0.009, Y + 0.04, 0.003]], 0.0036, 0.0042, { a: [0.13, 0.27, 0.045], b: [0.18, 0.3, 0.07], foot: 0.7, tube: { ring: 4 } });
    return { near: 1700, far: 220 };
  },

  Pineapple(F) {
    const R = 0.092, Q = rng(11), Y = 2.66 * R;
    const prof = scaled([[0, 0.02], [0.3, 0], [0.62, 0.07], [0.86, 0.32], [0.98, 0.78], [1, 1.28], [0.985, 1.75], [0.9, 2.2], [0.72, 2.52], [0.46, 2.68], [0.2, 2.72], [0, 2.73]], R);
    const S = F.body({
      prof, seg: 210, ring: 190, skin: DE.pina, red: RED.pina,
      col: ([, y], a, t) => [...mixC(mixC([0.6, 0.27, 0.025], [0.76, 0.4, 0.04], clamp(0.5 + 0.6 * noise(Math.cos(a) * 1.6, y * 12, Math.sin(a) * 1.6))), [0.3, 0.3, 0.05], smooth(0.45, 0.92, t)), 1],
    });
    // (cada ojo, abombado; la grieta entre ellos, hundida; y, en medio, la punta de su escama: la misma red que pinta su piel)
    F.lift(S, (p, n, x) => {
      const q = net(RED.pina, x[0], x[1], x[2] / 2 + 0.5), r = smooth(0.1, 0.35, Math.hypot(x[0], x[1]));
      return q ? r * (0.0085 * Math.sqrt(clamp(q.edge / 0.013)) - 0.0045 + 0.007 * smooth(0.0085, 0.001, Math.hypot(q.x, q.y - 0.001))) : 0;
    });
    // la corona: cuatro vueltas de hojas, las de fuera, arqueadas; las de dentro, de punta
    for (const [n, r0, L, out, w, dip] of [[9, 0.03, 0.15, 0.82, 0.0135, 0.42], [9, 0.024, 0.19, 0.5, 0.0145, 0.2], [8, 0.016, 0.2, 0.26, 0.014, 0.06], [5, 0.008, 0.17, 0.1, 0.011, 0]]) for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 * (n % 2) + 0.35 * Q()) / n) * TAU + L * 21, c = Math.cos(a), s = Math.sin(a), l = L * (0.88 + 0.24 * Q()), e = out * (0.9 + 0.2 * Q()), P = (k, h) => [c * (r0 + k * l), Y + h * l, s * (r0 + k * l)], rnd = Q();
      F.leaf({
        path: through([P(0, -0.03), P(e * 0.22, 0.34), P(e * 0.55, 0.68 - dip * 0.25), P(e, 0.95 - dip)]), wide: (t) => w * (1 - t ** 2.2) * (0.85 + 0.3 * G(0.3, 0.3, t)) + 0.0004, fold: 0.6, up: [c * -0.6, 0.6, s * -0.6], skin: DE.hojapina, nu: 7, nv: 2, far: [3, 2], thick: 0.0013, rnd,
        col: (t, x, top) => [...mixC(mixC(top ? [0.06, 0.17, 0.05] : [0.13, 0.24, 0.12], [0.15, 0.27, 0.07], clamp(0.45 * Math.abs(x) + 0.35 * noise(t * 6, i, x * 2 + L * 30))), [0.27, 0.27, 0.12], smooth(0.2, 0, t)), 1],
      });
    }
    return { near: 2800, far: 420, err: 0.004, w: 0.3 };
  },

  Watermelon(F) {
    const R = 0.21, CUT = [-0.72, 0.72], seg = 132, ring = 90, KY = 1.06, yc = KY * R;
    const prof = through(Array.from({ length: 41 }, (_, i) => {
      const t = (i / 40) * Math.PI;
      return [R * Math.sin(t) ** 0.96, KY * R * (1 - Math.cos(t) * (1 - 0.03 * G(Math.PI, 0.25, t) - 0.02 * G(0, 0.25, t)))];
    })), wob = (a, y) => 1 + 0.008 * noise(Math.cos(a) * 1.5, y * 7, Math.sin(a) * 1.5);
    // la corteza, con un trozo cortado
    const rind = (i, j) => {
      const a = mix(CUT[1], TAU + CUT[0], j / seg), [r, y] = prof(i / ring), k = wob(a, y);
      return F.site([r * k * Math.cos(a), y, r * k * Math.sin(a)], [...mixC([0.2, 0.4, 0.075], [0.3, 0.47, 0.11], 0.5 + 0.5 * noise(Math.cos(a) * 2, y * 9, Math.sin(a) * 2)), 1], [(r / R) * Math.cos(a), (r / R) * Math.sin(a), i / ring, 0.4], DE.sandia);
    };
    const lo = rind(0, 0), hi = rind(ring, 0), Gd = F.grid(ring - 1, seg + 1, (i, j) => rind(i + 1, j), false);
    for (let j = 0; j < seg; j++) F.tri(lo, Gd[0][j], Gd[0][j + 1]), F.tri(hi, Gd[ring - 2][j + 1], Gd[ring - 2][j]);
    // los dos cortes: del corazón a la corteza (planos: con pocos basta; su borde, un pelo por fuera, que no quede rendija)
    F.fix = true;
    for (const side of [0, 1]) {
      const a = CUT[side], c = Math.cos(a), s = Math.sin(a), n = F.far ? 10 : 30, T = side ? (x, y, z) => F.tri(x, z, y) : (x, y, z) => F.tri(x, y, z);
      const flesh = (k, i) => {
        const [r0, y0] = prof(i / n), o = k < 1 ? k : 1.006, r = r0 * wob(a, y0) * o, y = mix(yc, y0, o);
        return F.site([r * c, y, r * s], [0.7, 0.03, 0.03, 1], [r / R, (y - yc) / R, k, side], DE.pulpa);
      }, heart = flesh(0, 0), V = [0.8, 1].map((k) => Array.from({ length: n + 1 }, (_, i) => flesh(k, i)));
      for (let i = 0; i < n; i++) T(heart, V[0][i], V[0][i + 1]), T(V[0][i], V[1][i], V[1][i + 1]), T(V[0][i], V[1][i + 1], V[0][i + 1]);
    }
    F.fix = false;
    stalk(F, [[-0.004, 2 * yc - 0.012, 0], [-0.01, 2 * yc + 0.012, 0.002], [-0.03, 2 * yc + 0.026, 0.004], [-0.044, 2 * yc + 0.014, 0.01], [-0.036, 2 * yc + 0.004, 0.018]], 0.0062, 0.0042, { foot: 0.8, a: [0.16, 0.26, 0.04], b: [0.24, 0.24, 0.07], tube: { seg: 8, ring: 14, flat: false, far: [4, 5] } });
    return { near: 2100, far: 360 };
  },

  Banana(F) {
    const TOP = 0.262, poly = (a) => { const k = TAU / 5, d = ((((a + 0.3) % k) + k) % k) - k / 2; return Math.cos(k / 2) / Math.cos(d); };
    const R = through([[0, 0.0088], [0.1, 0.0092], [0.18, 0.0135], [0.28, 0.0222], [0.42, 0.0268], [0.6, 0.0272], [0.76, 0.0245], [0.88, 0.0178], [0.945, 0.0098], [0.975, 0.0066], [1, 0.0062]]), thick = Array.from({ length: 401 }, (_, i) => { let a = 0, b = 1; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (R(m)[0] < i / 400) a = m; else b = m; } return R(a)[1]; });
    // tres, abiertas en abanico, unidas por la corona
    [[-0.62, 0.95, 0.1], [0.02, 1.06, 0.55], [0.68, 0.97, 0.85]].forEach(([fan, L, rnd], i) => {
      const P = (o, y) => turn([0.004 + o * L, TOP - (TOP - y) * L, 0], 'y', fan);
      F.tube({
        path: through([P(0, 0.262), P(0.012, 0.243), P(0.05, 0.205), P(0.083, 0.145), P(0.087, 0.075), P(0.062, 0.012)]), seg: 80, ring: 110, skin: DE.platano, rnd, up: turn([0, 0, 1], 'y', fan), flat: true, fine: true,
        rad: (t, a) => thick[Math.round(clamp(t) * 400)] * mix(1, poly(a), 0.7 * smooth(0.16, 0.34, t) * smooth(0.97, 0.86, t)) * (1 + 0.012 * noise(t * 12, Math.cos(a) * 2, Math.sin(a) * 2 + i)),
        col: (t, a) => {
          const ridge = G(0, 0.13, Math.asin(Math.sin(((a + 0.3) / 2) * 5)) / 2.5), n = 0.5 + 0.5 * noise(t * 7, Math.cos(a) * 1.6 + i * 3, Math.sin(a) * 1.6);
          let c = mixC([0.8, 0.46, 0.025], [0.9, 0.6, 0.05], n);
          c = mixC(c, [0.36, 0.42, 0.045], 0.85 * smooth(0.24, 0.08, t) + 0.35 * smooth(0.84, 0.93, t));
          c = mixC(c, [0.36, 0.18, 0.03], 0.5 * ridge * smooth(0.2, 0.4, t) * smooth(0.95, 0.8, t));
          c = mixC(c, [0.03, 0.017, 0.01], smooth(0.945, 0.975, t));
          return [...c, clamp(0.35 + 0.6 * n) * smooth(0.12, 0.3, t) * smooth(0.97, 0.9, t)];
        },
      });
    });
    // la corona: donde se cortaron del racimo
    F.body({ prof: scaled([[0, -0.9], [0.7, -0.75], [1.05, -0.2], [1, 0.45], [0.86, 0.95], [0.5, 1.02], [0, 1]], 0.0165), seg: 60, ring: 30, skin: DE.rabo, rnd: 0.2, mold: ([x, y, z], a) => { const k = 1 + 0.12 * noise(Math.cos(a) * 2, y * 60, Math.sin(a) * 2); return [x * k * 0.8, y, z * k * 1.45]; }, place: ([x, y, z]) => [x + 0.004, y + TOP, z], col: ([, y]) => [...mixC([0.4, 0.4, 0.04], [0.12, 0.06, 0.022], smooth(0.002, 0.012, y)), 1] });
    return { near: 2200, far: 340 };
  },

  Grapes(F) {
    const Q = rng(77), N = 50, HT = 0.27, r0 = 0.0262, B = [];
    // el racimo: las uvas se reparten empujándose sobre un cono redondeado, ancho por arriba; y unas cuantas más, encima, lo tapan
    const wide = (y) => 0.092 * Math.sin(Math.PI * clamp(0.035 + 0.6 * clamp(y / HT))) ** 0.82;
    for (let i = 0; i < N; i++) { const y = HT * ((i + 0.5) / N) ** 0.62, a = i * 2.399963; B.push({ p: [wide(y) * Math.cos(a), y, wide(y) * Math.sin(a)], r: r0 * (0.88 + 0.26 * Q()), rnd: Q() }); }
    for (let i = 0; i < 8; i++) { const a = i * 0.9 + 0.3, l = i < 6 ? 0.05 : 0.018; B.push({ p: [l * Math.cos(a), HT + (i < 6 ? 0.012 : 0.02), l * Math.sin(a)], r: r0 * (0.88 + 0.2 * Q()), rnd: Q(), top: true }); }
    for (let k = 0; k < 260; k++) {
      for (const a of B) for (const b of B) if (a !== b) {
        const d = a.p.map((v, c) => v - b.p[c]), l = Math.hypot(...d) || 1e-6, m = (a.r + b.r) * 0.92 - l;
        if (m > 0) for (let c = 0; c < 3; c++) a.p[c] += (d[c] / l) * m * 0.2;
      }
      for (const a of B) {
        if (a.top) { a.p[1] = mix(a.p[1], HT + 0.012, 0.3); continue; }
        a.p[1] = clamp(a.p[1], 0.02, HT);
        const w = wide(a.p[1]) * (0.94 + 0.1 * Math.sin(a.rnd * 40)), l = Math.hypot(a.p[0], a.p[2]) || 1e-6;
        a.p[0] *= mix(1, w / l, 0.4), a.p[2] *= mix(1, w / l, 0.4);
      }
    }
    F.fix = true;
    for (const b of B) {
      // (cada una, algo alargada y colgada hacia abajo y hacia fuera)
      const o = norm([b.p[0], -0.05 - 0.4 * b.p[1], b.p[2]]), y = norm([o[0] * 0.75, -0.8, o[2] * 0.75]).map((v) => -v), x = norm([y[1], -y[0], 0.001]), z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], tone = mixC([0.075, 0.012, 0.075], [0.16, 0.018, 0.07], b.rnd);
      F.ball(F.far ? 1 : 3, (d) => ({ p: [0, 1, 2].map((c) => b.p[c] + b.r * (d[0] * x[c] + 1.07 * d[1] * y[c] + d[2] * z[c])), col: [...tone, 1], x: [d[0], d[2], 0.5 + 0.5 * d[1], b.rnd] }), DE.uva);
    }
    F.fix = false;
    // (por dentro, a oscuras: que no se vea a través)
    F.body({ prof: through(Array.from({ length: 21 }, (_, i) => { const y = 0.03 + (HT - 0.05) * (i / 20); return [i % 20 ? Math.max(0.004, wide(y) * 0.62) : 0, y]; })), seg: 20, ring: 12, skin: DE.rabo, col: () => [0.02, 0.004, 0.02, 0] });
    // el raspón, de donde colgaba, y su hoja de parra
    stalk(F, [[0, HT - 0.02, 0], [0.002, HT + 0.03, 0], [-0.003, HT + 0.062, 0.002]], 0.0052, 0.0046, { a: [0.2, 0.26, 0.05], b: [0.2, 0.13, 0.05], foot: 0.5, tube: { ring: 4 } });
    stalk(F, [[-0.04, HT + 0.068, 0.004], [-0.004, HT + 0.061, 0.002], [0.034, HT + 0.066, -0.004]], 0.0062, 0.0058, { a: WOOD, b: WOOD });
    vine(F, [0, HT + 0.05, 0.004]);
    return { near: 160, far: 60, err: 0.01, deep: 0.06 };
  },
};

/** La hoja de parra: cinco lóbulos con dientes, colgando hacia un lado sobre las uvas. */
function vine(F, at) {
  const [nr, na] = F.far ? [2, 20] : [5, 60], R = 0.088, LOBE = [[0, 1, 0.42], [1.12, 0.86, 0.36], [-1.12, 0.86, 0.36], [2.2, 0.68, 0.38], [-2.2, 0.68, 0.38]], off = (a, q) => Math.atan2(Math.sin(a - q), Math.cos(a - q));
  // (a: 0, la punta; ±π, el rabillo, con su entrada)
  const edge = (a, j) => R * LOBE.reduce((r, [c, h, w]) => Math.max(r, h * (1 - (Math.abs(off(a, c)) / w) ** 1.5 * 0.42)), 0.44) * (1 + (F.far ? 0 : j % 2 ? 0.05 : -0.04)) * smooth(Math.PI, 2.72, Math.abs(a)) + 0.003;
  const place = (u, v, h) => {
    // (cae hacia +x y hacia delante, arqueada)
    const k = u / R, q = turn([u, 0, v], 'y', -0.75);
    return [at[0] + 0.012 + q[0], at[1] - 0.004 + 0.018 * k - 0.052 * k * k - 0.028 * (v / R) ** 2 + h, at[2] + q[2]];
  };
  const S = (i, j, top) => {
    const a = (j / na) * TAU - Math.PI, k = i / nr, r = edge(a, j) * k, u = r * Math.cos(a) + 0.02, v = r * Math.sin(a), rim = i === nr;
    // (los nervios: uno por lóbulo)
    const c = LOBE.map(([q]) => off(a, q)).sort((x, y) => Math.abs(x) - Math.abs(y))[0], s = clamp((c * r) / 0.026, -1, 1), n = 0.5 + 0.5 * noise(u * 40, v * 40, 3), e = rim ? 0 : top ? 0.0011 : -0.0011;
    const t = F.site(place(u, v, 0.005 * Math.sin(a * 5 + 1) * k * k + e), [...(top ? mixC([0.06, 0.18, 0.03], [0.14, 0.3, 0.05], clamp(0.25 + 0.4 * n + 0.35 * k * k)) : PALE), 0.9], [s, 0, k * 0.72, 0.6], DE.hoja);
    if (rim) F.out.set(t, turn([Math.cos(a), 0, Math.sin(a)], 'y', -0.75));
    return t;
  };
  F.fix = true;
  for (const top of [true, false]) {
    const T = F.grid(nr, na, (i, j) => S(i + 1, j, top), true, top), c = S(0, 0, top);
    for (let j = 0; j < na; j++) top ? F.tri(c, T[0][(j + 1) % na], T[0][j]) : F.tri(c, T[0][j], T[0][(j + 1) % na]);
    T.forEach((r, i) => r.forEach((q, j) => F.like.set(q, T[Math.min(i, nr - 2)][j]))), F.like.set(c, c);
  }
  F.fix = false;
}
