/**
 * Cómo se ve la tormenta roja (src/env/storm.ts): una capa delante del cielo que haya —el dibujado de la fortaleza, el de día o la
 * foto— y detrás de todo lo demás, pegada al infinito como la cúpula de IWSDK. Nubarrones en dos alturas que corren arrastrados
 * por el viento, encendidos por debajo desde el horizonte; el relámpago los ilumina por dentro, más cerca de donde cae, y se ve
 * el rayo quebrado, con sus ramas, bajar hasta el horizonte. Con la tormenta entera, el cielo de debajo ni se pinta (EnvSystem
 * lo esconde): no cuesta más que él.
 */
import { BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector3, Vector4 } from '@iwsdk/core';
import type { Storm } from './storm.js';

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  // (como la cúpula de IWSDK: solo la dirección, en la profundidad del infinito)
  vDir = mat3(modelMatrix) * position;
  vec4 c = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(vDir, 1.0);
  gl_Position = c.xyww;
}`;

const FRAG = /* glsl */ `
uniform float uK, uF, uT;
uniform vec4 uBolt; // (hacia dónde, su semilla y su brillo)
uniform vec3 uFog;
varying vec3 vDir;
// (sin seno: en las Quest, sin(números grandes) pierde precisión y el ruido salía en bloques rectos)
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
// lo que se tuerce el rayo a cada altura (de lejos, quiebros grandes; de cerca, pequeños)
float jag(float h, float s) {
  return (vnoise(vec2(h * 7.0, s)) - 0.5) * 0.3 + (vnoise(vec2(h * 26.0, s + 5.0)) - 0.5) * 0.085 + (vnoise(vec2(h * 90.0, s + 9.0)) - 0.5) * 0.02;
}
float line(float d, float w) { return smoothstep(w + max(fwidth(d), 0.0008), w * 0.35, abs(d)); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y, up = max(h, 0.0), az = atan(d.x, -d.z), da = az - uBolt.x;
  da -= 6.28318 * floor(da / 6.28318 + 0.5);
  // los nubarrones: un techo que corre, con bultos grandes que arrastran a los pequeños
  vec2 p = d.xz / (up + 0.24) * 1.35, w = vec2(uT * 0.05, uT * 0.022);
  float big = vnoise(p * 0.6 + w * 0.7);
  vec2 q = p + (big - 0.5) * vec2(1.3, 0.9) + w;
  float n = vnoise(q) * 0.52 + vnoise(q * 2.17 + 3.1) * 0.3 + vnoise(q * 4.6 + 7.7) * 0.18;
  float cl = smoothstep(0.3, 0.72, n), low = smoothstep(0.42, -0.02, h);
  // entre ellos, rojo de brasa; ellos, casi negros, con la panza encendida cerca del horizonte
  vec3 c = mix(vec3(0.46, 0.045, 0.02), vec3(0.075, 0.01, 0.014), cl);
  c += vec3(0.62, 0.085, 0.03) * low * low * (1.0 - 0.5 * cl) + vec3(0.2, 0.02, 0.01) * smoothstep(0.55, 0.4, abs(n - 0.42) * 6.0) * low;
  // el relámpago: enciende las nubes por dentro, más hacia donde cae
  float at_ = exp(-da * da * 2.6);
  c += uF * vec3(1.0, 0.46, 0.36) * (0.1 + 0.62 * at_) * (0.22 + 0.78 * (1.0 - cl)) * smoothstep(-0.08, 0.16, h);
  if (uBolt.z > 0.01 && abs(da) < 0.62 && h > -0.01 && h < 0.66) {
    float s = uBolt.y, x = da - jag(h, s) + jag(0.0, s), top = smoothstep(0.66, 0.46, h);
    float b = line(x, 0.0042) + 0.32 * exp(-abs(x) / 0.024);
    // dos ramas, que se separan bajando
    for (int i = 0; i < 2; i++) {
      float fi = float(i), h0 = 0.44 - 0.17 * fi, sd = i == 0 ? 1.0 : -1.0, t = h0 - h;
      if (t > 0.0 && t < 0.24) {
        float xb = da - (jag(h0, s) - jag(0.0, s)) - sd * (t * 0.62 + (vnoise(vec2(h * 34.0, s + 20.0 + fi)) - 0.5) * 0.07 * smoothstep(0.0, 0.05, t)), fd = smoothstep(0.24, 0.05, t);
        b += (line(xb, 0.0024) * 0.8 + 0.14 * exp(-abs(xb) / 0.014)) * fd;
      }
    }
    c += vec3(1.0, 0.72, 0.64) * b * uBolt.z * top;
  }
  // a ras del horizonte y por debajo, el color de la niebla: sin raya con el suelo lejano
  c = mix(c, uFog, smoothstep(0.045, -0.015, h));
  gl_FragColor = vec4(c, uK);
}`;

export class StormDome {
  readonly mesh: Mesh;
  private readonly U = { uK: { value: 0 }, uF: { value: 0 }, uT: { value: 0 }, uBolt: { value: new Vector4() }, uFog: { value: new Vector3() } };
  constructor() {
    const mat = new ShaderMaterial({ uniforms: this.U, vertexShader: VERT, fragmentShader: FRAG, side: BackSide, transparent: true, depthWrite: false, fog: false, toneMapped: false });
    this.mesh = new Mesh(new SphereGeometry(1, 32, 16), mat);
    this.mesh.name = 'tormenta';
    this.mesh.renderOrder = -9e7; // (después del cielo y de sus nubes, antes que cualquier otra cosa transparente)
    this.mesh.frustumCulled = false;
    this.mesh.userData.noInk = true;
    this.mesh.visible = false;
  }
  /** Otra igual, con el mismo material (para compilarlo en el menú). */
  copy(): Mesh {
    const m = new Mesh(this.mesh.geometry, this.mesh.material);
    m.userData.noInk = true;
    return m;
  }
  /** Al día con la tormenta `S`; `fog`, el color de la niebla que se ve (el de la pantalla, 0 a 1). */
  step(S: Storm, fog: { r: number; g: number; b: number }): void {
    this.mesh.visible = S.k > 0;
    if (!this.mesh.visible) return;
    const U = this.U;
    U.uK.value = S.k > 0.995 ? 1 : S.k;
    U.uF.value = Math.min(1.5, S.f);
    U.uT.value = S.t;
    U.uBolt.value.set(S.az, S.seed, Math.min(1.4, S.f * 1.5), 0);
    U.uFog.value.set(fog.r, fog.g, fog.b);
  }
}
