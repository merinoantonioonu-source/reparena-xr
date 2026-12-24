/**
 * La veta de la madera: las tablas del muelle, los postes, la balsa, los barriles y los barcos de los kits eran de un marrón liso, como
 * de plástico. Encima de su color, sin texturas: cada tabla con su tono, su veta a lo largo, algún nudo, grietas finas y trozos
 * descoloridos por el sol; las cuerdas y el hierro, como estaban (se sabe por su color).
 *
 * Hacia dónde va la veta de cada tabla lo dice su forma (`grainOf`: el kit trae cada tabla suelta; la veta va por su lado más largo).
 * En la Travesía, donde el mundo corre hacia ti y las tablas se repiten, cada copia toma su tono del sitio del sendero en que está
 * (`ROCK_AT`, rock-grain.ts): así ninguna se repite ni cambia al acercarse. Sin IWSDK: se prueba en tests/unit/wood-grain.test.ts.
 */
import type { MeshStandardMaterial } from 'three';
import { NOISE_GLSL, ROCK_AT } from './rock-grain.js';

/** El eje de cada pieza suelta de una malla (x, y, z: por donde es más larga) y su número (0 a 1), en cada vértice. `idx`, sus
 * triángulos (si no, de tres en tres). Dos vértices en el mismo sitio (a 1 mm) son de la misma pieza. */
export function grainOf(pos: ArrayLike<number>, idx?: ArrayLike<number> | null): Float32Array {
  const n = pos.length / 3, out = new Float32Array(n * 4), up = new Int32Array(n), at = new Map<string, number>(), w = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos[3 * i] * 1e3)},${Math.round(pos[3 * i + 1] * 1e3)},${Math.round(pos[3 * i + 2] * 1e3)}`, j = at.get(k);
    w[i] = j ?? i;
    if (j === undefined) at.set(k, i);
    up[i] = i;
  }
  const root = (a: number): number => {
    while (up[a] !== a) a = up[a] = up[up[a]];
    return a;
  };
  const m = idx ? idx.length : n;
  for (let t = 0; t + 2 < m; t += 3) {
    const a = root(w[idx ? idx[t] : t]);
    up[root(w[idx ? idx[t + 1] : t + 1])] = a;
    up[root(w[idx ? idx[t + 2] : t + 2])] = a;
  }
  const by = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = root(w[i]), l = by.get(r);
    if (l) l.push(i);
    else by.set(r, [i]);
  }
  let c = 0;
  for (const l of by.values()) {
    // (el eje: el de más varianza de sus vértices, con unas vueltas de potencia desde el lado más largo de su caja)
    const M = [0, 0, 0], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], C = [0, 0, 0, 0, 0, 0];
    for (const i of l) for (let k = 0; k < 3; k++) {
      const v = pos[3 * i + k];
      M[k] += v / l.length;
      lo[k] = Math.min(lo[k], v);
      hi[k] = Math.max(hi[k], v);
    }
    for (const i of l) {
      const x = pos[3 * i] - M[0], y = pos[3 * i + 1] - M[1], z = pos[3 * i + 2] - M[2];
      C[0] += x * x, C[1] += x * y, C[2] += x * z, C[3] += y * y, C[4] += y * z, C[5] += z * z;
    }
    const s = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], big = s.indexOf(Math.max(...s));
    let v = [big === 0 ? 1 : 0.02, big === 1 ? 1 : 0.02, big === 2 ? 1 : 0.02];
    for (let k = 0; k < 24; k++) {
      const x = C[0] * v[0] + C[1] * v[1] + C[2] * v[2], y = C[1] * v[0] + C[3] * v[1] + C[4] * v[2], z = C[2] * v[0] + C[4] * v[1] + C[5] * v[2], d = Math.hypot(x, y, z) || 1;
      v = [x / d, y / d, z / d];
    }
    const num = (c++ * 0.6180339887) % 1; // (repartidos: dos tablas seguidas, de tonos bien distintos)
    for (const i of l) out.set([v[0], v[1], v[2], num], 4 * i);
  }
  return out;
}

const VERT_HEAD = /* glsl */ `
uniform vec4 uRockAt;
attribute vec4 aGrain;
varying vec4 vWd;
varying vec3 vWn;
varying float vWz;
`;
// (en metros, con el tamaño puesto: a lo largo de la tabla y a lo ancho por sus dos lados; y de qué copia es)
const VERT = /* glsl */ `
  {
    mat4 wm = modelMatrix;
    vec3 wo = vec3(0.0);
    #ifdef USE_INSTANCING
      wm = wm * instanceMatrix;
      wo = instanceMatrix[3].xyz;
      if (uRockAt.w > 0.5) { float wc = cos(uRockAt.z), wt = sin(uRockAt.z); wo.xz = vec2(wc * wo.x - wt * wo.z, wt * wo.x + wc * wo.z) + uRockAt.xy; }
    #endif
    vec3 ws = vec3(length(wm[0].xyz), length(wm[1].xyz), length(wm[2].xyz));
    vec3 wx = dot(aGrain.xyz, aGrain.xyz) > 0.2 ? normalize(aGrain.xyz * ws) : vec3(0.0, 1.0, 0.0);
    vec3 wa = normalize(cross(wx, abs(wx.y) > 0.8 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), wb = cross(wx, wa), wp = position * ws, wn = normalize(normal / ws);
    vWd = vec4(dot(wp, wx), dot(wp, wa), dot(wp, wb), aGrain.w + 0.5 * sin(wo.x * 0.83) + 0.5 * sin(wo.z * 1.07 + 0.7));
    vWn = vec3(dot(wn, wx), dot(wn, wa), dot(wn, wb));
    vWz = -mvPosition.z;
  }
`;
const FRAG = /* glsl */ `
  {
    float wk = smoothstep(1.3, 1.52, diffuseColor.r / max(diffuseColor.g, 0.001)), near = 1.0 - smoothstep(5.0, 20.0, vWz);
    if (wk > 0.01) {
      float along = vWd.x + vWd.w * 11.7, side = (abs(vWn.y) > abs(vWn.z) ? vWd.z : vWd.y) + vWd.w * 5.3;
      side += 0.012 * sin(along * 2.3 + vWd.w * 9.0) + 0.007 * sin(along * 5.9);
      vec3 w = diffuseColor.rgb * (0.86 + 0.24 * sin(vWd.w * 41.0)) * (0.8 + 0.4 * gNoise(vec2(side * 26.0, along * 0.9)));
      // (descolorida por el sol a trozos)
      float old = smoothstep(0.45, 0.8, gNoise(vec2(side * 3.1, along * 0.7) + 9.0));
      w = mix(w, dot(w, vec3(0.4, 0.45, 0.15)) * vec3(1.32, 1.18, 0.98), 0.45 * old);
      if (near > 0.01) {
        // de cerca: las hebras, los nudos (alguno, con su cerco) y las grietas
        vec2 kc = floor(vec2(along / 0.8, side / 0.26));
        float kr = gHash(kc + 17.0);
        vec2 kd = (vec2(along, side) - (kc + 0.25 + 0.5 * vec2(kr, gHash(kc + 5.0))) * vec2(0.8, 0.26)) * vec2(0.55, 1.0);
        float kl = length(kd) / 0.022, knot = step(0.62, kr);
        w *= 1.0 + near * 0.3 * (gNoise(vec2(side * 95.0, along * 2.6)) - 0.5);
        w *= 1.0 - near * knot * (0.55 * exp(-kl * kl) + 0.18 * exp(-(kl - 1.7) * (kl - 1.7) * 6.0));
        w *= 1.0 - near * 0.5 * (1.0 - smoothstep(0.0, 0.02, abs(gNoise(vec2(side * 9.0, along * 0.42) + 3.7) - 0.5))) * smoothstep(0.4, 0.7, gNoise(vec2(side * 2.0, along * 0.9)));
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, w * (abs(vWn.x) > 0.8 ? 0.82 : 1.0), wk);
    }
  }
`;

/** Pone la veta a un material de los kits (sus mallas llevan `aGrain`, de `grainOf`). */
export function woody<T extends MeshStandardMaterial>(mat: T): T {
  mat.userData.woody = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRockAt = ROCK_AT;
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VERT);
    sh.fragmentShader = 'varying vec4 vWd;\nvarying vec3 vWn;\nvarying float vWz;\n' + NOISE_GLSL + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + FRAG);
  };
  mat.customProgramCacheKey = () => 'madera';
  return mat;
}
