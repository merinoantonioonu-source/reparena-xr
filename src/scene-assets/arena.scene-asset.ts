/**
 * La arena, hecha en código (sin descargas): el suelo de arena de la fortaleza (barro agrietado, ondas del viento, piedrecitas
 * y dunas a lo lejos) y el aro donde te pones. Todo determinista (sin azar ni reloj): el editor y el juego evalúan este módulo por
 * separado y tienen que sacar lo mismo.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DataTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  SRGBColorSpace,
  UnsignedByteType,
} from '@iwsdk/core';
import { duneH, WIND } from '../env/desert.js';
import { COMIC } from '../style/comic.js';
import { NOISE_GLSL } from './lib/noise.js';

/** El azar con semilla de RepArena (src/20_render.js: rng): con la misma semilla, lo mismo que allí. */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// El suelo de cómic (RepArena, src/38_comic.js): color arena, con manchas algo más claras y las grietas del barro seco (en la
// transparencia: el sombreador las talla, con su canto iluminado, y solo donde asoma el barro: ver `sandLook`). Se repite sin
// costuras (lo que sale por un borde entra por el contrario)
const TAU = Math.PI * 2;
function sandTexture(): DataTexture {
  const S = 1024, data = new Uint8Array(S * S * 4), R = mulberry(11);
  for (let i = 0; i < S * S; i++) {
    data[i * 4] = 0xec;
    data[i * 4 + 1] = 0xc9;
    data[i * 4 + 2] = 0xa4;
    data[i * 4 + 3] = 255;
  }
  const at = (x: number, y: number): number => ((((y % S) + S) % S) * S + (((x % S) + S) % S)) * 4;
  const blend = (x: number, y: number, r: number, g: number, b: number, a: number): void => {
    const i = at(x, y);
    data[i] += (r - data[i]) * a;
    data[i + 1] += (g - data[i + 1]) * a;
    data[i + 2] += (b - data[i + 2]) * a;
  };
  // manchas claras: elipses suaves
  for (let k = 0; k < 26; k++) {
    const cx = R() * S, cy = R() * S, rx = 30 + R() * 90, ry = 20 + R() * 60, rot = R() * 3, al = 0.1 + R() * 0.14, c = Math.cos(rot), sn = Math.sin(rot), m = Math.max(rx, ry);
    for (let y = -m; y <= m; y++)
      for (let x = -m; x <= m; x++) {
        const u = (x * c + y * sn) / rx, v = (-x * sn + y * c) / ry, d = u * u + v * v;
        if (d < 1) blend(Math.round(cx + x), Math.round(cy + y), 255, 240, 220, al * (1 - d * d));
      }
  }
  // el barro seco se parte en placas: la distancia al borde entre las dos más cercanas (placas de unos 80 cm y, dentro, otras
  // más pequeñas y finas); cada borde, de un ancho distinto y con trozos cerrados, y torcido (nada de rectas). Se guarda una
  // rampa (la mitad, en el borde de la grieta): el sombreador la recorta y, de cerca, salen nítidas aunque el dibujo no lo sea
  const plates = (n: number, w0: number, w1: number, keep: number): void => {
    const px = new Float32Array(n * n), py = new Float32Array(n * n), c = S / n;
    for (let i = 0; i < n * n; i++) {
      px[i] = 0.12 + 0.76 * R();
      py[i] = 0.12 + 0.76 * R();
    }
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const wx = x + 5 * Math.sin((y * TAU * 7) / S) + 3 * Math.sin((y * TAU * 19 + x * TAU * 3) / S), wy = y + 5 * Math.sin((x * TAU * 6) / S) + 3 * Math.sin((x * TAU * 17 - y * TAU * 4) / S);
        const gx = Math.floor(wx / c), gy = Math.floor(wy / c), fx = wx / c - gx, fy = wy / c - gy;
        let d1 = 9, d2 = 9, i1 = 0, i2 = 0;
        for (let oy = -1; oy <= 1; oy++)
          for (let ox = -1; ox <= 1; ox++) {
            const i = (((gy + oy + n) % n) + n) % n * n + ((((gx + ox) % n) + n) % n), dx = ox + px[i] - fx, dy = oy + py[i] - fy, d = Math.sqrt(dx * dx + dy * dy);
            if (d < d1) {
              d2 = d1;
              i2 = i1;
              d1 = d;
              i1 = i;
            } else if (d < d2) {
              d2 = d;
              i2 = i;
            }
          }
        const e = ((d2 - d1) * c) / 2;
        if (e > w1 + 2) continue;
        // (cada borde, con su ancho: el de su pareja de placas)
        const h = Math.sin((Math.min(i1, i2) * 13.7 + Math.max(i1, i2) * 4.3) % TAU) * 0.5 + 0.5;
        if (h > keep) continue;
        const w = w0 + (w1 - w0) * (1 - h / keep), a = Math.max(0, Math.min(1, 0.5 + (w - e) * 0.25)), i = at(x, y) + 3;
        data[i] = Math.min(data[i], 255 * (1 - a));
      }
  };
  plates(17, 0.45, 1.5, 0.92);
  plates(41, 0.05, 0.4, 0.6);
  const tex = new DataTexture(data, S, S, RGBAFormat, UnsignedByteType);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8; // (de lejos, las grietas no se emborronan)
  tex.needsUpdate = true;
  return tex;
}

/** Lo que mueve la arena: el reloj del viento (s; lo pone EnvSystem) y cuánto polvo arrastra (en la tormenta, más). */
export const SAND = { uSandT: { value: 0 }, uSandW: { value: 1 } };

/**
 * La arena de verdad (pedido del usuario: más realismo), dibujada encima de la textura y en metros: manchas grandes que no se
 * repiten —claros de barro seco y rosado, con sus grietas talladas, y arena suelta que los cubre, peinada por el viento en
 * ondas—, piedrecitas con su sombra, el grano de cerca, el polvo que arrastra el viento y la luz de las dunas. Lo fino se
 * apaga con la distancia (si no, hacía aguas).
 */
function sandLook(m: MeshBasicMaterial): MeshBasicMaterial {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SAND);
    sh.vertexShader = 'varying vec3 vSp, vSn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSp = vec3(position.x, position.z, -position.y);\n  vSn = vec3(normal.x, normal.z, -normal.y);');
    sh.fragmentShader = `uniform float uSandT, uSandW;\nvarying vec3 vSp, vSn;\n${NOISE_GLSL}` + sh.fragmentShader.replace('#include <map_fragment>', `
  {
    vec2 p = vSp.xz;
    vec4 tx = texture2D(map, vMapUv);
    vec3 c = tx.rgb;
    // (en metros: lo que ocupa cada píxel, para apagar lo fino; y las direcciones del viento)
    float px = length(fwidth(p)), u = dot(p, vec2(${WIND.x.toFixed(2)}, ${WIND.z.toFixed(2)})), v = dot(p, vec2(${(-WIND.z).toFixed(2)}, ${WIND.x.toFixed(2)}));
    float big = nz(p * 0.085 + 7.3), mid = nz(p * 0.31 + 2.1);
    // el barro seco y rosado asoma donde el viento se llevó la arena, con el borde irregular
    float pan = smoothstep(0.47, 0.6, big + (mid - 0.5) * 0.34);
    c = mix(c * vec3(1.03, 1.01, 0.96), c * vec3(0.93, 0.85, 0.83), pan);
    c *= 0.93 + 0.14 * mid;
    // sus grietas, talladas: oscuras (del color de la tierra, no de tinta) y con el canto del otro lado iluminado
    float v0 = 1.0 - tx.a, aa = max(fwidth(v0) * 0.8, 0.045), soft = smoothstep(0.012, 0.04, px), cr = mix(clamp((v0 - 0.5) / aa + 0.5, 0.0, 1.0), v0 * 0.75, soft);
    float lip = max(0.0, clamp((0.5 - texture2D(map, vMapUv + vec2(-0.0011, 0.0011)).a) / aa + 0.5, 0.0, 1.0) - cr) * (1.0 - soft);
    c = mix(c, vec3(0.2, 0.105, 0.085), cr * pan * 0.72);
    c += vec3(0.16, 0.13, 0.1) * lip * pan;
    // la arena suelta, peinada en ondas (la cara al sol, clara; la otra, en sombra), en rodales
    float comb = (1.0 - pan) * (1.0 - smoothstep(0.03, 0.085, px));
    if (comb > 0.01) {
      float wob = nz(vec2(u * 0.55, v * 0.4)) * 1.5 + mid * 0.5, f = fract((u + wob * 0.42) / 0.19);
      c *= 1.0 + comb * smoothstep(0.35, 0.6, big + mid * 0.3) * 0.17 * (smoothstep(0.0, 0.62, f) - smoothstep(0.7, 1.0, f) - 0.55);
    }
    // piedrecitas: un canto claro, el otro oscuro y su sombra en la arena
    float near = 1.0 - smoothstep(0.008, 0.028, px);
    if (near > 0.0) {
      vec2 g = p / 0.62, id = floor(g), r2 = vec2(nzHash(id + 3.0), nzHash(id + 11.0));
      float has = step(0.7, nzHash(id)), rad = 0.018 + 0.036 * r2.x * r2.x;
      vec2 d = (fract(g) - 0.5 - (r2 - 0.5) * 0.7) * 0.62, e = d * vec2(1.0, 1.25);
      float ds = length(e - vec2(0.45, -0.4) * rad), dd = length(e);
      c *= 1.0 - 0.34 * has * near * (1.0 - smoothstep(rad * 0.8, rad * 1.25 + px, ds));
      vec3 st = mix(vec3(0.42, 0.27, 0.2), vec3(0.82, 0.62, 0.46), r2.y) * (0.82 + 0.4 * smoothstep(-0.7, 0.7, dot(d / rad, vec2(-0.7, 0.62))));
      c = mix(c, st, has * near * (1.0 - smoothstep(rad - px, rad + px * 0.5, dd)));
      // y el grano, a tus pies
      c *= 1.0 + 0.09 * (nzHash(floor(p * 210.0)) - 0.5) * (1.0 - smoothstep(0.002, 0.007, px));
    }
    // el polvo que corre a ras de suelo, a rachas
    float dust = smoothstep(0.52, 0.95, nz(vec2(u * 0.22 - uSandT * 1.1, v * 0.95)) * (0.82 + 0.28 * sin(u * 0.13 - uSandT * 0.5 + v * 0.06)));
    c = mix(c, vec3(1.0, 0.86, 0.68), dust * 0.3 * uSandW * smoothstep(3.0, 9.0, length(p)));
    // la luz de las dunas (con el sol del cómic): la cara al sol, clara; la otra, en sombra cálida
    float l = dot(normalize(vSn), vec3(-0.45, 0.8, 0.4)) / 0.8;
    c *= mix(vec3(0.74, 0.66, 0.72), vec3(1.0), smoothstep(0.66, 1.0, l)) * (1.0 + 0.1 * smoothstep(1.0, 1.16, l));
    diffuseColor.rgb *= c;
  }`);
  };
  m.customProgramCacheKey = () => 'arena-sand';
  return m;
}

// sin luz propia, como en RepArena: un dibujo (con el sombreado de cómic, el suelo plano sacaba un brillo redondo)
const floorMaterial = sandLook(new MeshBasicMaterial({ map: sandTexture(), toneMapped: false }));

// el disco de arena: un llano donde se juega y, más allá, dunas (src/env/desert.ts), con más vueltas donde las hay
function sandGeometry(radius: number): BufferGeometry {
  const rings = [7, 14, 16, 18, 20, 22, 24.5, 27, 30, 33, 36.5, 40, 44, 48.5, 54, 61, 1000].map((r) => Math.min(radius, r)).filter((r, i, l) => !i || r > l[i - 1]), N = 112;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const r of rings)
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r;
      pos.push(x, y, duneH(x, -y));
      uv.push(0.5 + x / (2 * radius), 0.5 + y / (2 * radius));
    }
  // (el centro, en abanico desde el borde: sin ningún vértice justo debajo de la cabeza)
  for (let j = 1; j < N - 1; j++) idx.push(0, j, j + 1);
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < N; j++) {
      const a = i * (N + 1) + j, b = a + N + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** El suelo: un disco de arena de 70 m de radio (lo lejano se funde con el cielo con DomeFade y la neblina, en la
 * escena). Origen a ras de suelo. */
export function createArenaFloor(radius = 70): Group {
  const g = new Group();
  const plane = new Mesh(sandGeometry(radius), floorMaterial);
  plane.rotation.x = -Math.PI / 2;
  plane.name = 'arena-floor-plane';
  g.add(plane);
  return g;
}

/** Tu sitio en el suelo: un círculo pintado de turquesa (una línea, otra fina por dentro, cuatro marcas y la punta hacia las
 * compuertas), gastado de pisarlo, con la luz de la hora y un resplandor muy tenue. Antes era una banda celeste lisa de 6 cm: en
 * plancha, a medio metro de los ojos, llenaba la vista. */
export function createPlayerPad(): Group {
  const g = new Group();
  const pad = new Mesh(new CircleGeometry(0.62, 48), new ShaderMaterial({
    uniforms: { uCol: { value: new Color(0x35e0ff) }, uSun: COMIC.land.sun, uK: { value: 1 } }, // (uK: lo que se ve; lo apaga quien lo necesite)
    vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
uniform vec3 uCol, uSun;
uniform float uK;
varying vec2 vP;
${NOISE_GLSL}
float stroke(float d, float w) { float e = fwidth(d) * 0.8; return 1.0 - smoothstep(w - e, w + e, abs(d)); }
void main() {
  // (doblado en cuatro: de cada marca, lo que te apartas a su lado, s.x, y lo lejos que estás, s.y)
  vec2 s = abs(vP);
  if (s.x > s.y) s = s.yx;
  float r = length(vP), gap = smoothstep(0.03, 0.036, s.x);
  float ink = stroke(r - 0.485, 0.007) * gap;
  ink = max(ink, stroke(r - 0.452, 0.0022) * 0.75 * smoothstep(0.05, 0.056, s.x));
  ink = max(ink, (1.0 - smoothstep(0.004, 0.0065, s.x)) * smoothstep(0.434, 0.438, s.y) * smoothstep(0.507, 0.503, s.y));
  // la punta, hacia delante
  float ax = abs(vP.x), tip = stroke(vP.y + ax * 0.75 - 0.562, 0.0075) * (1.0 - smoothstep(0.052, 0.055, ax));
  ink = max(ink, tip);
  // la pintura, saltada donde se pisa
  float w = nz(vP * 31.0) * 0.6 + nz(vP * 97.0 + 7.0) * 0.4;
  ink *= smoothstep(0.25, 0.4, w) * (0.82 + 0.18 * nz(vP * 210.0));
  float glow = exp(-abs(r - 0.485) * 34.0) * 0.16 + smoothstep(0.5, 0.0, r) * 0.03;
  float a = max(ink * 0.92, glow) * uK;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uCol * mix(vec3(1.0), uSun, 0.55) * (0.85 + 0.35 * ink), a);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  }));
  pad.rotation.x = -Math.PI / 2;
  pad.userData.noInk = true;
  g.add(pad);
  return g;
}
