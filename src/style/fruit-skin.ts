/**
 * La piel de las frutas (pedido del usuario: «las frutas en todo el juego, que son horrorosas y poligonales»). Las diez están esculpidas
 * (tests/frutas-glb.mjs: las mismas que había y del mismo tamaño, hechas de nuevo) y traen en cada vértice su color y, en
 * `_hide` y `_body`, lo que hace falta para pintarlas: los huecos, el relieve, el grosor, de qué es (cera, cítrico, pera…) y por dónde cae
 * en su cuerpo. Aquí se dibuja lo fino, que no cabe en los vértices: las estrías y los puntitos de la manzana, los hoyuelos de la naranja
 * y del limón, las pecas del plátano, las pepitas de la fresa en su hoyo, los ojos de la piña, las rayas de la sandía y su pulpa con
 * pepitas, la pruina de las uvas y los nervios de las hojas; con su brillo, y la luz que las atraviesa un poco.
 *
 * Todas llevan el mismo material (un solo dibujo por fruta y un solo programa) y la luz de la piel de los enemigos (`HIDE_LIGHT`), con el
 * cómic puesto por encima.
 */
import { MeshStandardMaterial } from 'three';
import type { IUniform, Texture } from 'three';
import { HIDE_TEX } from './hide.js';

/** De qué es cada cosa (el mismo reparto que tests/frutas/forma.mjs). */
export const FRUIT_TYPE = { apple: 0, citrus: 1, pear: 2, banana: 3, berry: 4, pine: 5, melon: 6, grape: 7, flesh: 8, leaf: 9, stem: 10, cherry: 11, spike: 12 } as const;

/** Las redes de las pepitas de la fresa y de los ojos de la piña: cuántas hay, el radio de su cuerpo (m) y su superficie (m²). Las mismas que `RED`, en tests/frutas/forma.mjs, que es quien las esculpe. */
export const FRUIT_NET = { berry: [205, 0.0666, 0.0609], pine: [116, 0.092, 0.1545] } as const;

/** Hoyuelos, puntos y nubes (public/models/tex/fruta.webp); la pone src/style/flesh-system.ts cuando el catálogo la ha cargado. */
export const FRUIT_TEX: IUniform<Texture | null> = { value: null };

const net3 = (n: readonly number[]): string => 'vec3(' + n.map((v) => v.toFixed(4)).join(', ') + ')';
const VERT_HEAD = /* glsl */ `
attribute vec4 _hide;
attribute vec4 _body;
varying vec4 vHd;
varying vec4 vFb;
varying vec3 vFp;
varying vec3 vFn;
`;
const VERT = /* glsl */ `
  vHd = _hide;
  vFb = _body;
  vFp = position;
  vFn = normal;
`;
const FRAG_HEAD = /* glsl */ `
uniform sampler2D uHideT;
uniform sampler2D uFruitT;
varying vec4 vHd;
varying vec4 vFb;
varying vec3 vFp;
varying vec3 vFn;
#define uHideC fSss
float fHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// (la textura por los tres lados, según a cuál mira: sin costuras)
vec3 fTri(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz + 0.37).rgb * w.y + texture2D(t, p.xy + 0.71).rgb * w.z; }
// (la textura enrollada al cuerpo: \`k\` vueltas —enteras— y \`s\` a lo largo; sin la raya de donde se juntan)
vec3 fRoll(sampler2D t, float k, float s, float o) {
  vec2 m = vFb.xy / max(length(vFb.xy), 1e-4), dx = dFdx(m), dy = dFdy(m);
  float a = atan(m.y, m.x) * 0.1591549 * k;
  return textureGrad(t, vec2(a, vFb.z * s + o), vec2((m.x * dx.y - m.y * dx.x) * 0.1591549 * k, dFdx(vFb.z) * s), vec2((m.x * dy.y - m.y * dy.x) * 0.1591549 * k, dFdy(vFb.z) * s)).rgb;
}
// (una red de puntos en espiral, a un ángulo de oro uno del siguiente: a qué distancia queda el más cercano —alrededor y hacia arriba, en
// metros—, cuál es y cuánto falta para el borde de su celda, con hacia dónde queda. La misma cuenta que \`net\`, en tests/frutas/forma.mjs)
vec4 fNet(vec3 n, out vec2 side) {
  const float P = 1.6180339887;
  float r = max(1e-4, length(vFb.xy) * n.y), a = atan(vFb.y, vFb.x), A = vFb.z * 0.5 + 0.5, h = n.z / (6.2831853 * r), f = pow(P, max(2.0, floor(log(88.27667 * n.x * r * r / n.z) / 0.96242365))) / 2.2360679775;
  vec2 F = floor(vec2(f, f * P) + 0.5), w = 6.2831853 * (fract(F * P + 0.5) - 0.5), y = F / n.x;
  float q = A - 0.5 / n.x, bd = 1e9;
  vec2 c = floor(vec2(a * y.y - q * w.y, w.x * q - y.x * a) / (w.x * y.y - y.x * w.y));
  vec4 best = vec4(1.0, 1.0, -1.0, 0.0);
  for (int k = 0; k < 4; k++) {
    float i = dot(F, c + vec2(float(k & 1), float(k >> 1)));
    if (i < 0.0 || i > n.x - 0.5) continue;
    vec2 d = vec2(r * 6.2831853 * (fract(a * 0.15915494 - i * P + 0.5) - 0.5), (A - (i + 0.5) / n.x) * h);
    if (dot(d, d) < bd) bd = dot(d, d), best.xyz = vec3(d, i);
  }
  best.w = 1e9;
  side = vec2(0.0);
  for (int k = 0; k < 4; k++) {
    vec2 g = k == 0 ? vec2(1.0, 0.0) : k == 1 ? vec2(0.0, 1.0) : k == 2 ? vec2(-1.0, 1.0) : vec2(1.0), v = vec2(r * dot(g, w), h * dot(g, y));
    float l = length(v), t = dot(best.xy, v) / l, e = 0.5 * l - abs(t);
    if (e < best.w) best.w = e, side = v * (sign(t) / l);
  }
  return best;
}
`;
const FRAG_COLOR = /* glsl */ `
  int fT = int(vHd.w * 15.9375 + 0.5);
  int hT = fT == 9 ? 0 : 6;
  float hH = 0.5, hAmp = 0.0, hGloss = 0.3, hPow = 24.0, hSss = 0.35, hMet = 0.0, fK = 1.0; // (fK: cuánto del color de más que pone el cómic se queda)
  vec2 fGr = vec2(0.0); // (la cuesta del relieve de las redes, ya calculada: sin escalones)
  vec3 fSss = vec3(0.9, 0.3, 0.1);
  {
    vec3 c = vColor.rgb * vColor.rgb, fW = vFn * vFn;
    float pt = vColor.a, v = vFb.z, rn = vFb.w;
    fW *= fW;
    fW /= fW.x + fW.y + fW.z + 1e-5;
    if (fT == 0) {
      // la manzana: estrías de arriba abajo, que reparten el rojo y el amarillo, puntitos claros y cera
      float s1 = fRoll(uHideT, 5.0, 0.42, rn).b, s2 = fRoll(uHideT, 15.0, 0.7, rn + 0.3).b, st = 0.6 * s1 + 0.4 * s2;
      vec3 t = fTri(uFruitT, vFp * 6.5, fW), u = fTri(uFruitT, vFp * 1.7, fW);
      vec3 ye = mix(vec3(0.46, 0.34, 0.07), vec3(0.6, 0.42, 0.12), u.b);
      c *= 0.7 + 0.62 * st;
      c = mix(ye, c, smoothstep(0.14, 0.7, pt + 0.6 * (st - 0.5) + 0.4 * (u.b - 0.5)));
      c = mix(c, vec3(0.72, 0.52, 0.3), 0.5 * t.g * smoothstep(1.1, 0.45, v) * smoothstep(0.15, 0.4, length(vFb.xy)));
      hH = 0.5 + 0.12 * st - 0.2 * t.g;
      hAmp = 0.0006;
      hGloss = 0.75;
      hPow = 110.0;
      hSss = 0.25;
      fSss = vec3(0.9, 0.35, 0.12);
      fK = 0.8;
    } else if (fT == 1) {
      // los cítricos: hoyuelos por todas partes, que rompen el brillo
      vec3 t = fTri(uFruitT, vFp * 5.4, fW), u = fTri(uFruitT, vFp * 2.1 + 0.2, fW);
      hH = t.r;
      hAmp = 0.0021;
      c *= mix(vec3(0.7, 0.55, 0.35), vec3(1.04), smoothstep(0.15, 0.8, t.r)) * (0.9 + 0.2 * u.b);
      hGloss = 0.62 * smoothstep(0.3, 0.8, t.r);
      hPow = 30.0;
      hSss = 0.45;
      fSss = vec3(1.0, 0.45, 0.05);
    } else if (fT == 2) {
      // la pera: satinada, con puntitos pardos y algo de rubor
      vec3 t = fTri(uFruitT, vFp * 7.0, fW), u = fTri(uFruitT, vFp * 1.9, fW);
      c = mix(c, vec3(0.2, 0.1, 0.02), 0.62 * t.g);
      c = mix(c, vec3(0.32, 0.17, 0.045), pt * smoothstep(0.35, 0.7, u.b)); // (lo rugoso y pardo, junto al rabillo y en la base)
      c *= 0.9 + 0.2 * u.b;
      hH = 0.6 - 0.35 * t.g + 0.1 * t.b;
      hAmp = 0.0008;
      hGloss = 0.4 * (1.0 - 0.7 * pt);
      hPow = 20.0;
      hSss = 0.5;
      fSss = vec3(0.85, 0.6, 0.1);
      fK = 0.85;
    } else if (fT == 3) {
      // el plátano: fibras a lo largo, pecas pardas y algún golpe
      float st = fRoll(uHideT, 4.0, 0.9, rn).b;
      vec3 t = fRoll(uFruitT, 2.0, 1.7, rn * 3.0), u = fRoll(uFruitT, 1.0, 0.7, rn * 5.0);
      c *= 0.9 + 0.2 * st;
      c = mix(c, vec3(0.17, 0.075, 0.018), pt * (0.85 * t.g + 0.6 * smoothstep(0.7, 0.9, u.b)));
      hH = 0.4 + 0.3 * st - 0.2 * t.g;
      hAmp = 0.0007;
      hGloss = 0.42;
      hPow = 22.0;
      hSss = 0.4;
      fSss = vec3(1.0, 0.7, 0.1);
    } else if (fT == 4) {
      // la fresa: cada pepita, en su hoyo
      vec2 sd;
      vec4 q = fNet(FRUIT_BERRY, sd);
      float rnd = fHash(vec2(q.z, 3.0)), far = smoothstep(0.006, 0.002, length(fwidth(vFp)));
      // (la pepita, una lágrima algo ladeada con la punta hacia arriba)
      vec2 p = q.xy + 0.0007 * vec2(rnd - 0.5, fHash(vec2(q.z, 8.0)) - 0.5);
      p.x += 0.3 * (rnd - 0.5) * p.y;
      vec2 ax = vec2(0.0019 * (1.0 - 0.3 * clamp(p.y / 0.003, -1.0, 1.0)), 0.0029);
      float e = length(p / ax), d2 = dot(q.xy, q.xy), pit = exp(-d2 / 3.4e-5) * far, seed = smoothstep(1.12, 0.86, e) * far * step(0.0, q.z);
      c *= 1.0 - 0.45 * pit + 0.12 * smoothstep(0.002, 0.007, q.w) * far;
      vec3 gold = mix(vec3(0.62, 0.36, 0.07), vec3(0.55, 0.44, 0.12), fHash(vec2(q.z, 5.0))) * (0.75 + 0.35 * smoothstep(0.0012, -0.0012, p.x));
      c = mix(c, gold, seed);
      fGr = far * (exp(-d2 / 3.4e-5) * q.xy * 95.0 - (e < 1.0 ? 0.0014 * p / (ax * ax) : vec2(0.0)));
      hGloss = mix(1.0, 0.5, seed);
      hPow = 75.0;
      hSss = 0.6;
      fSss = vec3(1.0, 0.14, 0.08);
      fK = 0.8;
    } else if (fT == 5) {
      // la piña: cada ojo, abombado, con su escama seca, que acaba en punta en medio, y la grieta oscura alrededor
      vec2 sd;
      vec4 q = fNet(FRUIT_PINE, sd);
      float rnd = fHash(vec2(q.z, 3.0)), far = smoothstep(0.016, 0.005, length(fwidth(vFp))), body = smoothstep(0.12, 0.35, length(vFb.xy));
      vec3 t = fTri(uFruitT, vFp * 5.0, fW), g = fTri(uHideT, vFp * 9.0, fW);
      float ed = smoothstep(0.0062, 0.0008, q.w) * far * body, y = q.y + 0.0015 * (t.b - 0.5);
      // (la escama: un triángulo de papel pardo, de la grieta de abajo hasta algo más arriba del centro)
      float w = 0.0125 * sqrt(clamp((0.0045 - y) / 0.021, 0.0, 1.0)), br = smoothstep(0.0012, -0.0012, abs(q.x) - w) * step(y, 0.0045) * far * body, tip = smoothstep(-0.004, 0.0035, y);
      c *= 0.8 + 0.34 * rnd + 0.2 * (t.b - 0.5);
      c = mix(c, c * vec3(0.5, 0.72, 0.5) + vec3(0.0, 0.012, 0.0), smoothstep(0.012, 0.004, q.w) * far * body);
      c = mix(c, mix(vec3(0.42, 0.25, 0.1), vec3(0.17, 0.075, 0.025), tip) * (0.65 + 0.6 * g.b), 0.88 * br);
      c = mix(c, vec3(0.05, 0.028, 0.01), 0.9 * ed);
      fGr = body * far * (-sd * 0.62 * smoothstep(0.0095, 0.0015, q.w) * smoothstep(0.0, 0.0008, q.w) - 0.3 * br * vec2(sign(q.x) * smoothstep(0.003, 0.0, w - abs(q.x)), 0.0));
      hGloss = 0.4 * (1.0 - ed) * (1.0 - 0.7 * br);
      hPow = 26.0;
      hSss = 0.35;
      fSss = vec3(1.0, 0.55, 0.05);
      fK = 0.92;
    } else if (fT == 6) {
      // la corteza de la sandía: rayas oscuras de bordes rotos sobre verde claro jaspeado
      vec3 n1 = fRoll(uFruitT, 3.0, 1.4, 0.1), n2 = fRoll(uFruitT, 9.0, 4.0, 0.6);
      float a = atan(vFb.y, vFb.x) * 0.1591549 * 10.0 + 0.55 * (n1.b - 0.5) + 0.42 * (n2.b - 0.5), s = abs(fract(a) - 0.5) * 2.0;
      float dark = smoothstep(0.42, 0.58, s + 0.12 * (n2.b - 0.5) + 0.25 * smoothstep(0.3, 0.05, length(vFb.xy)));
      c = mix(c * (0.75 + 0.5 * n2.b), vec3(0.008, 0.06, 0.018) * (0.7 + 0.9 * n1.b), dark);
      c = mix(c, c * 0.55, 0.5 * (1.0 - dark) * smoothstep(0.62, 0.8, n2.b));
      hH = 0.5 + 0.2 * n2.b;
      hAmp = 0.0008;
      hGloss = 0.6;
      hPow = 34.0;
      hSss = 0.12;
      fSss = vec3(0.4, 0.8, 0.1);
    } else if (fT == 7) {
      // la uva: la luz la atraviesa, y la pruina, ese polvillo claro que se borra a trozos
      vec3 t = fTri(uFruitT, vFp * 4.6 + rn * 7.0, fW);
      c *= mix(vec3(0.72, 0.7, 0.8), vec3(1.5, 1.12, 1.05), rn);
      float bl = smoothstep(0.4, 0.75, t.b) * (0.3 + 0.7 * smoothstep(0.2, 0.9, v));
      c = mix(c, vec3(0.27, 0.27, 0.46), 0.42 * bl);
      c = mix(c, vec3(0.06, 0.03, 0.02), smoothstep(0.07, 0.03, length(vFb.xy)) * step(v, 0.4)); // (la cicatriz de la flor)
      hH = 0.5;
      hGloss = mix(1.0, 0.35, bl);
      hPow = mix(80.0, 16.0, bl);
      hSss = 0.9;
      fSss = vec3(0.85, 0.14, 0.4);
      fK = 0.85;
    } else if (fT == 8) {
      // la pulpa de la sandía: roja y granulosa, más clara hacia el corazón; la carne blanca, el verde y sus pepitas negras
      float e = v;
      vec2 g = vFb.xy;
      vec3 gr = texture2D(uHideT, g * 1.7).rgb, cl = texture2D(uFruitT, g * 0.9).rgb;
      c = mix(vec3(0.72, 0.13, 0.1), vec3(0.6, 0.045, 0.045), smoothstep(0.05, 0.6, e)) * (0.72 + 0.42 * gr.r) * (0.88 + 0.24 * cl.b);
      e += 0.02 * (cl.b - 0.5);
      c = mix(c, vec3(0.83, 0.42, 0.3), smoothstep(0.8, 0.855, e));
      c = mix(c, vec3(0.72, 0.78, 0.5), smoothstep(0.85, 0.885, e));
      c = mix(c, vec3(0.3, 0.5, 0.12), smoothstep(0.93, 0.965, e));
      c = mix(c, vec3(0.01, 0.07, 0.02), smoothstep(0.975, 0.988, e));
      hH = 0.4 + 0.5 * gr.r;
      hAmp = 0.0016;
      hGloss = 0.75 * smoothstep(0.9, 0.8, e);
      hPow = 40.0;
      // (las pepitas, en arcos, con la punta hacia el corazón)
      float ang = atan(g.y, g.x), ro = length(g);
      for (int k = 0; k < 2; k++) {
        float rr = k == 0 ? 0.52 : 0.7, n = k == 0 ? 15.0 : 21.0, x = ang * 0.1591549 * n + 0.5 * float(k), i = floor(x), h1 = fHash(vec2(i, float(k) + 3.0)), h2 = fHash(vec2(i, float(k) + 9.0));
        if (h1 < 0.22) continue;
        vec2 p = vec2((x - i - 0.5 - 0.3 * (h2 - 0.5)) * 6.2831853 * ro / n, ro - rr - 0.07 * (h1 - 0.6));
        float w = 0.021 * (1.0 + 0.55 * clamp(p.y / 0.04, -1.0, 1.0)), sd = length(p / vec2(w, 0.043));
        float in_ = smoothstep(1.08, 0.9, sd), sh = smoothstep(1.7, 1.0, sd);
        c = mix(c, c * 0.6, sh * (1.0 - in_));
        c = mix(c, vec3(0.012, 0.006, 0.005) + 0.05 * smoothstep(0.5, 0.0, length((p - vec2(-0.006, 0.012)) / vec2(0.008, 0.016))), in_);
        hH = mix(hH, 1.3 - 0.5 * sd * sd, in_);
        hGloss = mix(hGloss, 1.3, in_);
      }
      hSss = 0.5;
      fSss = vec3(1.0, 0.2, 0.12);
      fK = 0.78;
    } else if (fT == 9) {
      // las hojas: el nervio, los que salen de él y, entre uno y otro, algo abombada
      float s = abs(vFb.x), k = v * 7.5 - s * 1.5 + rn, wv = 0.5 + 0.5 * cos(6.2831853 * k), far = smoothstep(0.55, 0.2, fwidth(k));
      float mid = smoothstep(0.1, 0.01, s), side = pow(wv, 9.0) * smoothstep(1.0, 0.6, s) * far;
      vec3 t = fTri(uFruitT, vFp * 9.0, fW);
      c *= (0.84 + 0.3 * t.b) * (1.02 - 0.2 * far * wv * (1.0 - side));
      c = mix(c, c * 1.35 + vec3(0.02, 0.03, 0.008), (0.85 * mid + 0.5 * side) * pt);
      hH = 0.55 - 0.3 * wv * far - 0.25 * mid;
      hAmp = 0.0012;
      hGloss = 0.36;
      hPow = 20.0;
      hSss = 0.9;
      fSss = vec3(0.75, 0.95, 0.12);
      fK = 0.85;
    } else if (fT == 12) {
      // las hojas de la piña: duras, con fibras a lo largo, un polvillo claro y el borde pálido y con dientes
      float s = abs(vFb.x), st = texture2D(uHideT, vec2(vFb.x * 0.3 + rn, v * 0.8)).b, d = 0.5 + 0.5 * cos(v * 190.0);
      vec3 t = fTri(uFruitT, vFp * 6.0, fW);
      c *= 0.68 + 0.6 * st;
      c = mix(c, vec3(0.2, 0.26, 0.17), 0.3 * smoothstep(0.45, 0.8, t.b));
      c = mix(c, vec3(0.3, 0.3, 0.12), 0.55 * smoothstep(0.7, 0.95, s));
      c = mix(c, vec3(0.1, 0.05, 0.02), 0.7 * smoothstep(0.86, 0.98, s) * smoothstep(0.55, 0.9, d) * smoothstep(1.2, 0.5, fwidth(v * 190.0)));
      hH = st;
      hAmp = 0.0008;
      hGloss = 0.4;
      hPow = 18.0;
      hSss = 0.5;
      fSss = vec3(0.7, 0.95, 0.15);
      fK = 0.85;
    } else if (fT == 11) {
      // la cereza: lisa, muy oscura y brillante, con la luz por dentro
      float st = fRoll(uHideT, 3.0, 0.5, rn).b;
      vec3 t = fTri(uFruitT, vFp * 9.0, fW);
      c *= 0.8 + 0.4 * st + 0.2 * (t.b - 0.5);
      hH = 0.5 + 0.1 * t.b;
      hAmp = 0.0004;
      hGloss = 1.15;
      hPow = 130.0;
      hSss = 0.7;
      fSss = vec3(1.0, 0.14, 0.1);
      fK = 0.82;
    } else {
      // el rabillo: madera verde o seca, con su fibra
      float st = fRoll(uHideT, 2.0, 1.2, rn).b;
      c *= 0.6 + 0.75 * st;
      hH = st;
      hAmp = 0.0012;
      hGloss = 0.14;
      hPow = 16.0;
      hSss = 0.1;
    }
    float fL = dot(c, vec3(0.299, 0.587, 0.114));
    diffuseColor.rgb = max(fL + (c - fL) * fK, 0.0);
  }
`;
// (tras la normal: el relieve, con la inclinación de esa altura en la pantalla; en metros de la fruta, sea cual sea su tamaño en el juego)
const FRAG_BUMP = /* glsl */ `
  {
    vec3 hX = dFdx(-vViewPosition), hY = dFdy(-vViewPosition), r1 = cross(hY, normal), r2 = cross(normal, hX), g = vec3(0.0);
    float hD = dot(hX, r1), sg = sign(hD);
    if (hAmp > 0.0) {
      vec2 hG = clamp(vec2(dFdx(hH), dFdy(hH)), -0.7, 0.7) * hAmp * clamp(length(hX) / max(length(dFdx(vFp)), 1e-7), 0.0, 60.0);
      g = (hG.x * r1 + hG.y * r2) * sg / max(abs(hD), 1e-12);
    }
    if (fT == 4 || fT == 5) {
      vec2 m = vFb.xy / max(length(vFb.xy), 1e-4), mx = dFdx(m), my = dFdy(m);
      vec3 ex = ((m.x * mx.y - m.y * mx.x) * r1 + (m.x * my.y - m.y * my.x) * r2) * sg, ey = (dFdx(vFb.z) * r1 + dFdy(vFb.z) * r2) * sg;
      g += fGr.x * ex / max(length(ex), 1e-12) + fGr.y * ey / max(length(ey), 1e-12);
    }
    normal = normalize(normal - g);
  }
`;

let SKIN: MeshStandardMaterial | null = null;
/** El material de todas las frutas (uno solo). */
export function fruitSkin(): MeshStandardMaterial {
  if (SKIN) return SKIN;
  const m = (SKIN = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 }));
  m.name = 'fruta';
  m.userData.comicChar = true; // (el corte blando y el filo de luna, como los personajes: ni rayado a lápiz ni brillo plano)
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uHideT: HIDE_TEX, uFruitT: FRUIT_TEX });
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VERT);
    sh.fragmentShader = '#define COMIC_HIDE\n#define FRUIT_BERRY ' + net3(FRUIT_NET.berry) + '\n#define FRUIT_PINE ' + net3(FRUIT_NET.pine) + '\n' + FRAG_HEAD + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + FRAG_COLOR).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + FRAG_BUMP);
  };
  m.customProgramCacheKey = () => 'fruta';
  return m;
}
