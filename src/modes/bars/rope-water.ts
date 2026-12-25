/**
 * El agua de la montaña de la cuerda (las reglas del usuario: «el agua, realista, no una mancha azul: ondas que el viento eriza
 * a rachas, reflejo del cielo y destellos; en el río, corriente con espuma y estelas en las piedras»): el río y los arroyos
 * (cintas que siguen su cauce, con la corriente que baja, espuma en las orillas y más agitada donde cae una cascada) y el lago
 * (un disco quieto, con ondas, reflejo y destellos). Y la bruma al pie de cada cascada.
 *
 * Las mallas se hacen al empezar la ronda (en plena ronda no se crea nada) en las coordenadas del recorrido, colgadas del grupo
 * que baja contigo al subir; el dibujo del agua va pegado a ella (no patina al moverse el mundo). Sin contorno de tinta.
 */
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { COMIC } from '../../style/comic.js';
import { sharedWaterTexture, SLOPE_K, WATER_GLSL } from '../arcs/river-water.js';
import type { Fall, RopeCourse, WaterPt } from './rope.js';

const VERT = /* glsl */ `
attribute vec2 aUv;
attribute vec4 aW;
varying vec2 vUv;
varying vec2 vP;
varying vec4 vK;
varying vec3 vW;
void main() {
  vUv = aUv; vK = aW; vP = position.xz;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// (`vUv`: a lo ancho, de −1 a 1, y a lo largo, los metros aguas abajo; `vK`: lo deprisa que corre —0, el lago—, lo que rompe, el medio
// ancho del cauce y lo que se ve: la boca del río se funde con el lago)
const FRAG = /* glsl */ `
uniform float uT;
uniform vec3 uSky;
uniform vec3 uHorizon;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uFog;
uniform float uDens;
uniform vec3 uSun;
uniform vec3 uLit;
varying vec2 vUv;
varying vec2 vP;
varying vec4 vK;
varying vec3 vW;
${WATER_GLSL}
// una capa del agua, estirada a lo largo de la corriente
vec2 rslope(vec2 p, vec2 sc, float run, float amp) {
  return (texture2D(uN, (p - vec2(0.0, run)) / sc).rg * 2.0 - 1.0) * ${SLOPE_K.toFixed(1)} * amp / sc;
}
void main() {
  float d = length(cameraPosition - vW), flow = clamp(vK.x, 0.0, 1.0), run = uT * vK.x * 2.2;
  vec2 p = vec2(vUv.x * vK.z, vUv.y);
  vec2 s = flow < 0.01 ? wslopes(mod(vP, 96.0), d, 0.6)
    : (rslope(p, vec2(3.2, 7.5), run, 0.05) + rslope(p, vec2(1.15, 2.6), run * 1.15, 0.016)) * mix(1.0, 0.45, smoothstep(8.0, 60.0, d));
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 R = reflect(-V, n);
  vec3 sky = mix(uHorizon, uSky, smoothstep(0.02, 0.55, R.y));
  // lo que falta para la orilla (m), con su borde irregular: hondo en medio y, junto a ella, poco fondo
  float fn = texture2D(uN, (p - vec2(0.0, run)) / vec2(0.9, 1.7)).b, bn = texture2D(uN, p / vec2(2.3, 4.1) + 0.31).b;
  float e = vK.z * (1.0 - abs(vUv.x)) - (0.15 + 0.5 * (bn - 0.35)) * flow;
  vec3 body = mix(uDeep, uShallow, smoothstep(min(1.6, vK.z * 0.8), 0.0, e)) * uLit;
  body *= 0.85 + 2.5 * clamp(dot(s, vec2(0.3, 0.6)), -0.1, 0.25);
  vec3 col = mix(body, sky, fres);
  float nh = max(dot(n, normalize(uSun + V)), 0.0);
  col += vec3(1.0, 0.94, 0.82) * (pow(nh, 700.0) * 3.5 + pow(nh, 70.0) * 0.12);
  // la espuma: donde lame la orilla, en hebras que bajan con la corriente y donde el agua rompe (los saltos y el pie de una cascada)
  float fl = texture2D(uN, (p - vec2(0.0, run)) / vec2(1.4, 11.0)).b;
  float edge = smoothstep(0.42, 0.0, e) * smoothstep(0.35, 0.8, fn + 0.2) * flow, streak = smoothstep(0.76, 0.92, fl) * 0.25 * flow * (1.0 - smoothstep(25.0, 70.0, d));
  float broke = smoothstep(1.02 - vK.y, 1.3 - vK.y, fl * 0.62 + fn * 0.38 + 0.1) * step(0.02, vK.y);
  col = mix(col, vec3(0.9, 0.94, 0.95) * mix(vec3(1.0), uLit, 0.85), clamp(edge * 0.8 + streak + broke * 0.85, 0.0, 0.92));
  float f = 1.0 - exp(-pow(d * uDens, 2.0));
  gl_FragColor = vec4(mix(col, uFog, f), vK.w * mix(1.0, smoothstep(0.0, 0.3, e), flow));
  #include <colorspace_fragment>
}`;

/** La bruma al pie de una cascada: una nube blanca y blanda que se mueve y respira. */
const MIST_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MIST_FS = `uniform float uT; varying vec2 vUv;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 c = vUv - vec2(0.5, 0.25);
  float r = length(c * vec2(1.0, 1.6)), n = vnoise(vUv * 5.0 + vec2(0.0, -uT * 0.6)) * 0.6 + vnoise(vUv * 11.0 + vec2(uT * 0.3, -uT)) * 0.4;
  float a = smoothstep(0.55, 0.0, r) * (0.35 + 0.65 * n) * smoothstep(0.0, 0.1, vUv.y);
  gl_FragColor = vec4(vec3(0.96, 0.98, 1.0), a * 0.55);
}`;

export class RopeWater {
  readonly mat: ShaderMaterial;
  readonly mistMat: ShaderMaterial;
  /** Las mallas de esta ronda (el río, el lago, los arroyos y las brumas), colgadas de `parent`. */
  private meshes: Mesh[] = [];

  constructor() {
    this.mat = new ShaderMaterial({
      uniforms: {
        uT: { value: 0 },
        uN: { value: sharedWaterTexture() },
        uSky: { value: new Color(0x7fb2e0) },
        uHorizon: { value: new Color(0xd8e8f0) },
        uDeep: { value: new Color(0x245f66) },
        uShallow: { value: new Color(0x4f9c95) },
        uFog: { value: new Color(0xcfe4ee) },
        uDens: { value: 0.006 },
        uSun: { value: new Vector3(0.3, 0.55, -0.78).normalize() },
        uLit: COMIC.land.sun,
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true, // (las orillas, deshechas: cortadas a filo se veía la cinta)
      toneMapped: false,
      side: DoubleSide,
    });
    this.mistMat = new ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: MIST_VS, fragmentShader: MIST_FS, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false });
  }

  /** Las mallas de prueba (para compilar sus sombreadores en el menú: warmKeep). */
  samples(): Mesh[] {
    // (el agua, dos veces: los ríos no llevan normales y el lago sí, y para Three son dos sombreadores)
    return [new Mesh(ribbon([{ h: 0, u: 0, y: 0 }, { h: 1, u: 0, y: 0 }], 1, 1, [], null), this.mat), new Mesh(new PlaneGeometry(1, 1), this.mat), new Mesh(new PlaneGeometry(1, 1), this.mistMat)];
  }

  /** Rehace el agua de la ronda (C) en `parent` (el grupo del recorrido). */
  build(C: RopeCourse | null, parent: { add(m: Mesh): void; remove(m: Mesh): void }): void {
    for (const m of this.meshes) {
      parent.remove(m);
      if (m.material !== this.mistMat) m.geometry.dispose();
    }
    this.meshes = [];
    if (!C) return;
    const add = (g: BufferGeometry, mat: ShaderMaterial = this.mat): Mesh => {
      const m = new Mesh(g, mat);
      m.userData.noInk = true;
      m.frustumCulled = false;
      m.receiveShadow = false;
      parent.add(m);
      this.meshes.push(m);
      return m;
    };
    const L = C.lake;
    if (C.river.length > 1) add(ribbon(C.river, 4.8, 1, C.falls, L));
    for (const S of C.streams) add(ribbon(S.pts, S.w, 0.85, C.falls, L));
    // el lago: un disco quieto, a su nivel (su orilla lo tapa por los bordes); el río y los arroyos se pintan encima, fundidos
    const lg = new CircleGeometry(L.r, 48).rotateX(-Math.PI / 2);
    const lp = lg.attributes.position, n = lp.count, uv = new Float32Array(n * 2), k = new Float32Array(n * 4);
    // (a lo ancho, lo lejos del centro: el borde, poco hondo)
    for (let i = 0; i < n; i++) {
      uv[i * 2] = Math.hypot(lp.getX(i), lp.getZ(i)) / L.r;
      k[i * 4 + 2] = L.r;
      k[i * 4 + 3] = 1;
    }
    lg.setAttribute('aUv', new BufferAttribute(uv, 2));
    lg.setAttribute('aW', new BufferAttribute(k, 4));
    const lake = add(lg);
    lake.position.set(L.u, L.y, -L.h);
    lake.renderOrder = -1;
    // la bruma al pie de cada cascada
    for (const F of C.falls) {
      const m = add(new PlaneGeometry(F.w * 2.2, Math.min(7, 2 + F.w)).translate(0, Math.min(7, 2 + F.w) * 0.25, 0), this.mistMat);
      m.position.set(F.u + Math.sin(F.face) * 0.8, F.bot, -F.h + Math.cos(F.face) * 0.8);
      m.rotation.y = F.face;
      m.renderOrder = 2;
    }
  }

  /** Cada fotograma: el reloj y el color de la niebla (la del horizonte de la foto de fondo). */
  update(t: number, fog: number, dens: number): void {
    const U = this.mat.uniforms;
    U.uT.value = t;
    (U.uFog.value as Color).setHex(fog);
    (U.uHorizon.value as Color).setHex(fog);
    U.uDens.value = dens;
    this.mistMat.uniforms.uT.value = t;
  }
}

/** El cauce con más puntos y sin esquinas (tres por tramo: una curva que pasa por todos; las alturas, sin subir nunca). */
function smoothPts(P: WaterPt[]): WaterPt[] {
  if (P.length < 3) return P;
  const out: WaterPt[] = [], cr = (a: number, b: number, c: number, d: number, t: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    for (let q = 0; q < 3; q++) {
      const t = q / 3;
      out.push({ h: cr(a.h, b.h, c.h, d.h, t), u: cr(a.u, b.u, c.u, d.u, t), y: b.y + (c.y - b.y) * t });
    }
  }
  out.push(P[P.length - 1]);
  return out;
}

/** Una cinta de agua por los puntos de su cauce (h, u, y; ancho `w`): a lo ancho, de −1 a 1; a lo largo, los metros aguas abajo desde
 * su nacimiento. `flow`: lo deprisa que corre. Rompe en espuma donde cae una cascada y donde el cauce baja muy empinado, y su boca
 * se funde con el lago. */
function ribbon(raw: WaterPt[], w: number, flow: number, falls: Fall[], lake: { h: number; u: number; r: number } | null): BufferGeometry {
  const pts = smoothPts(raw), n = pts.length, pos = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2), K = new Float32Array(n * 2 * 4), idx: number[] = [];
  // (la corriente baja: de lo más alto a lo más bajo; el río va de abajo —el lago— arriba, así que a lo largo se cuenta al revés)
  const down = pts[n - 1].y < pts[0].y;
  let along = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
    let dh = b.h - a.h, du = b.u - a.u;
    const L = Math.hypot(dh, du) || 1e-3, steep = Math.abs(b.y - a.y) / L;
    dh /= L;
    du /= L;
    if (i) along += Math.hypot(p.h - pts[i - 1].h, p.u - pts[i - 1].u, p.y - pts[i - 1].y);
    let foam = 0.75 * Math.max(0, Math.min(1, (steep - 0.45) / 0.9));
    for (const F of falls) foam = Math.max(foam, 1 - Math.min(1, Math.hypot(F.h - p.h, F.u - p.u) / 7));
    const see = lake ? Math.max(0, Math.min(1, (Math.hypot(p.h - lake.h, p.u - lake.u) - lake.r + 3.2) / 3)) : 1;
    // (el cauce, a trozos más ancho y más estrecho)
    const hw = (w / 2) * (1 + 0.13 * Math.sin(along * 0.37) + 0.08 * Math.sin(along * 0.91 + 1.3));
    for (let k = 0; k < 2; k++) {
      const sd = k ? 1 : -1, j = i * 2 + k;
      // (a lo ancho: perpendicular al cauce, en horizontal)
      pos[j * 3] = p.u + sd * hw * dh;
      pos[j * 3 + 1] = p.y;
      pos[j * 3 + 2] = -(p.h - sd * hw * du);
      uv[j * 2] = sd;
      uv[j * 2 + 1] = down ? along : -along;
      K[j * 4] = flow;
      K[j * 4 + 1] = foam;
      K[j * 4 + 2] = hw;
      K[j * 4 + 3] = see;
    }
    if (i) {
      const a0 = (i - 1) * 2, b0 = i * 2;
      idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aUv', new BufferAttribute(uv, 2));
  g.setAttribute('aW', new BufferAttribute(K, 4));
  g.setIndex(idx);
  return g;
}
