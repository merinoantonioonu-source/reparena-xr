/**
 * El tono de las hojas: las copas y los arbustos del kit eran de un solo color liso, como recortes de cartulina. Sin texturas nuevas:
 * cada copa, más oscura por dentro y por debajo y más clara y dorada por fuera y arriba (como le llega la luz entre las hojas); cada
 * ramita, un poco distinta de la de al lado; cada árbol, de un verde algo distinto (sale de su tamaño: no cambia aunque el mundo corra
 * o gire); y la hierba y las matas, más oscuras al pie: plantadas, no pegadas.
 *
 * `leafOf` mira la forma una vez, al cargar el kit; lo demás son cuentas del sombreador, sin materiales nuevos. Sin IWSDK: se prueba en
 * tests/unit/leaf-tone.test.ts.
 */
import { Vector4, type MeshStandardMaterial } from 'three';

/** Lo que cambia el tono: la luz entre las hojas (`x`), de una ramita a otra (`y`), el pie oscuro (`z`) y de una planta a otra (`w`). */
export const LEAF: Record<LeafKind, readonly [number, number, number, number]> = {
  crown: [1, 0.3, 0, 1],
  bush: [0.9, 0.35, 0.25, 0.9],
  low: [0, 0.12, 0.6, 0.6],
  petal: [0, 0.16, 0, 0.25],
};
export type LeafKind = 'crown' | 'bush' | 'low' | 'petal';

/** Cuántas hojas se miran alrededor de cada una y hasta dónde (lo que mide la copa). */
const SEEN = 256, NEAR = 0.26;

/**
 * Lo que sabe cada vértice de su copa, en cuatro bytes: lo despejado que está (0, metido entre las demás hojas; 255, en el borde de
 * arriba), el número de su ramita, su altura (0, el pie; 255, la punta) y un 0 (sin este dato, la tarjeta gráfica pone un 1: entonces el
 * tono se queda en medio). `idx`, sus triángulos (si no, de tres en tres).
 */
export function leafOf(pos: ArrayLike<number>, idx?: ArrayLike<number> | null): Uint8Array {
  const n = pos.length / 3, out = new Uint8Array(4 * n), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  if (!n) return out;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    lo[k] = Math.min(lo[k], pos[3 * i + k]);
    hi[k] = Math.max(hi[k], pos[3 * i + k]);
  }
  // las ramitas: lo que va unido por triángulos
  const up = new Int32Array(n);
  for (let i = 0; i < n; i++) up[i] = i;
  const root = (a: number): number => {
    while (up[a] !== a) a = up[a] = up[up[a]];
    return a;
  };
  const m = idx ? idx.length : n;
  for (let t = 0; t + 2 < m; t += 3) {
    const a = root(idx ? idx[t] : t);
    up[root(idx ? idx[t + 1] : t + 1)] = a;
    up[root(idx ? idx[t + 2] : t + 2)] = a;
  }
  const num = new Map<number, number>(), tall = Math.max(1e-6, hi[1] - lo[1]);
  // lo despejado: hacia dónde quedan las hojas de alrededor (en medio de la copa, por todas partes; en el borde, solo a un lado)
  const R = NEAR * Math.max(1e-6, hi[0] - lo[0], tall, hi[2] - lo[2]), step = Math.max(1, n / SEEN);
  for (let i = 0; i < n; i++) {
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2], r = root(i);
    let W = 0, ox = 0, oy = 0, oz = 0;
    for (let s = 0; s < n; s += step) {
      const j = 3 * Math.floor(s), dx = x - pos[j], dy = y - pos[j + 1], dz = z - pos[j + 2], q = 1 - (dx * dx + dy * dy + dz * dz) / (R * R);
      if (q <= 0) continue;
      W += q;
      ox += q * dx;
      oy += q * dy;
      oz += q * dz;
    }
    const d = W ? Math.hypot(ox, oy, oz) / (W * R) : 0.4, sky = d > 1e-6 && W ? 0.5 + (0.5 * oy) / (W * R * d) : 1;
    const open = Math.min(1, d / 0.42) * (0.5 + 0.5 * sky);
    if (!num.has(r)) num.set(r, (num.size * 0.6180339887) % 1);
    out[4 * i] = Math.round(255 * open);
    out[4 * i + 1] = Math.round(255 * num.get(r)!);
    out[4 * i + 2] = Math.round((255 * (y - lo[1])) / tall);
  }
  return out;
}

const VERT = /* glsl */ `
  {
    vec4 lf = aLeaf.w > 0.5 ? vec4(0.6, 0.5, 1.0, 0.0) : aLeaf;
    float ls = 1.0;
    #ifdef USE_INSTANCING
      ls = length(instanceMatrix[0].xyz);
    #endif
    vLeaf = vec4(lf.xyz, sin(ls * 61.0) * 0.65 + sin(ls * 23.0 + 1.3) * 0.35);
  }
`;
const FRAG = /* glsl */ `
  {
    vec3 lc = diffuseColor.rgb;
    float open = vLeaf.x, pt = vLeaf.w * uLeaf.w;
    // (dentro de la copa, a la sombra de las demás; por fuera y arriba, la luz: más clara y dorada)
    lc *= mix(vec3(1.0), mix(vec3(0.46, 0.54, 0.62), vec3(1.34, 1.2, 0.98), smoothstep(0.05, 0.85, open)), uLeaf.x);
    // (cada ramita, y cada planta: más dorada o más fresca)
    lc *= 1.0 + uLeaf.y * (vLeaf.y - 0.5);
    lc *= vec3(1.0 + 0.24 * pt, 1.0 + 0.09 * pt, 1.0 - 0.2 * pt);
    lc *= 1.0 - uLeaf.z * (1.0 - smoothstep(0.0, 0.45, vLeaf.z));
    diffuseColor.rgb = lc;
  }
`;

/** Pone el tono a un material de hojas (sus mallas llevan `aLeaf`, de `leafOf`). Se pone sobre lo que ya lleve (el viento). */
export function leafTone<T extends MeshStandardMaterial>(mat: T, kind: LeafKind): T {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat), k = { value: new Vector4(...LEAF[kind]) };
  mat.userData.leaf = kind;
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.uniforms.uLeaf = k;
    sh.vertexShader = 'attribute vec4 aLeaf;\nvarying vec4 vLeaf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT);
    sh.fragmentShader = 'uniform vec4 uLeaf;\nvarying vec4 vLeaf;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + FRAG);
  };
  mat.customProgramCacheKey = () => key() + '-hojas';
  return mat;
}
