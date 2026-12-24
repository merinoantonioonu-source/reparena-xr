/**
 * Las nubes de dibujo del estilo Cómic (RepArena, src/38_comic.js): blancas, con la panza lavanda y el borde entintado
 * (de grosor fijo en pantalla), que derivan muy despacio. El cielo de detrás (el degradado de melocotón a azul) es el de
 * IWSDK (DomeGradient, en la escena); esto es una capa transparente delante de él, pegada al infinito como su cúpula:
 * sigue a la cabeza y nunca se recorta. La tapan todas las cosas de la escena (y las montañas del fondo).
 * El juego mueve las nubes con el reloj: uniforme uT del material de «comic-clouds» (ComicSystem). Y con la hora y el tiempo de
 * la oleada (src/env/arena-sky.ts; lo pone EnvSystem) cambian sus colores y lo que cubren, y se ven el sol al atardecer, la luna y
 * las estrellas y el fogonazo del relámpago; de día, como siempre.
 */
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3, Vector4 } from '@iwsdk/core';
import { SKY_NIGHT_GLSL } from './lib/sky-glsl.js';

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  // (como la cúpula de IWSDK: solo la dirección, en la profundidad del infinito)
  vDir = mat3(modelMatrix) * position;
  vec4 c = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(vDir, 1.0);
  gl_Position = c.xyww;
}`;

const FRAG = /* glsl */ `
uniform float uT, uCover, uStars, uFlash;
uniform vec3 uTop, uBelly, uInk, uSun;
uniform vec4 uDisc; // (el color del sol y cuánto se ve)
uniform float uMoon;
varying vec3 vDir;
${SKY_NIGHT_GLSL}
// (sin seno: en las Quest, sin(números grandes) pierde precisión y el ruido salía en bloques rectos)
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.6; for (int i = 0; i < 3; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.42; } return v / 0.9564; }
// bultos redondos junto al borde de cada nube: las ondas de una nube de dibujo (hacia el horizonte, sin bultos)
float bumps(vec2 p){ vec2 i = floor(p), f = fract(p); float m = 1.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); vec2 q = o + vec2(hash(i + o), hash(i + o + 17.3)) * 0.8 + 0.1; m = min(m, length(q - f)); } return 1.0 - m; }
float cloudF(vec2 p, float h){ float f = fbm(p); return f * 0.88 + bumps(p * 5.0) * 0.14 * smoothstep(0.42, 0.58, f) * smoothstep(0.06, 0.3, h); }
void main() {
  vec3 d = normalize(vDir); float h = d.y;
  // en una cúpula que apenas se estira hacia el horizonte; allí no se cortan: encogen (el umbral sube)
  vec2 uv = d.xz / (max(h, 0.0) + 0.5) * 2.0 + vec2(uT * 0.008, uT * 0.003);
  float cv = clamp(uCover, 0.0, 1.0), n = cloudF(uv, h), thr = 0.63 - 0.55 * uCover + 0.22 * (1.0 - cv) * (1.0 - smoothstep(0.05, 0.3, h));
  float fw = max(fwidth(n), 1e-4), cl = smoothstep(thr - fw, thr, n), ink = (smoothstep(thr - fw * 3.5, thr - fw * 2.5, n) - cl) * (1.0 - smoothstep(0.5, 0.95, cv));
  // por dentro: clara arriba y con la panza en sombra (la sombra, por el lado de abajo de cada nube); con el cielo cubierto, a
  // bultos más anchos (si no, era una capa lisa)
  vec2 u2 = uv - d.xz * 0.12; float top = smoothstep(mix(thr, 0.3, cv), mix(thr + 0.09, 0.74, cv), cloudF(u2, h));
  vec3 cloud = mix(uBelly, uTop, top);
  vec3 col = mix(cloud, uInk, ink * 0.85 / max(cl + ink * 0.85, 1e-4));
  float a = clamp(cl + ink * 0.85, 0.0, 1.0) * smoothstep(-0.01, 0.06, h); // (por debajo del horizonte, nada)
  // detrás de las nubes: las estrellas y la luna, o el sol con su resplandor (se suman al degradado de detrás)
  vec3 back = vec3(0.0);
  float s = max(dot(d, uSun), 0.0), up = smoothstep(-0.02, 0.03, h);
  if (uStars > 0.01) back += skStars(d, uT) * uStars;
  if (uMoon > 0.01) {
    vec4 m = skMoon(d, uSun);
    back += (m.rgb + vec3(0.5, 0.6, 0.9) * m.a) * uMoon * up;
  }
  if (uDisc.a > 0.01) {
    float disc = smoothstep(0.9986, 0.9989, s);
    back += (uDisc.rgb * (pow(s, 90.0) * 0.3 + pow(s, 9.0) * 0.24) + vec3(1.0, 0.95, 0.8) * disc * 0.9) * uDisc.a * up;
    // (el sol, tras una nube, le enciende el borde)
    col += uDisc.rgb * pow(s, 14.0) * uDisc.a * (0.22 + 0.4 * (1.0 - top) * cl);
  }
  // el relámpago de la tormenta: por dentro de las nubes y en todo el cielo
  vec3 bolt = vec3(0.75, 0.8, 1.0) * uFlash * up;
  gl_FragColor = vec4(back * (1.0 - a) + col * a + bolt * (0.25 + 0.5 * a), a);
}`;

/** La capa de nubes (una esfera de radio 1: el sombreador la lleva al infinito). */
export function createComicClouds(): Mesh {
  // (los colores, ya de la pantalla: 0 a 1, tal cual; la mezcla, multiplicada de antemano: las nubes tapan y la luz se suma)
  const rgb = (r: number, g: number, b: number): Color => new Color().setRGB(r, g, b);
  const mat = new ShaderMaterial({
    uniforms: { uT: { value: 0 }, uTop: { value: rgb(1, 1, 1) }, uBelly: { value: rgb(0.82, 0.78, 0.97) }, uInk: { value: rgb(0.2, 0.13, 0.25) }, uCover: { value: 0 }, uStars: { value: 0 }, uMoon: { value: 0 }, uFlash: { value: 0 }, uDisc: { value: new Vector4(1, 0.9, 0.7, 0) }, uSun: { value: new Vector3(-0.5, 0.62, 0.6).normalize() } },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
  });
  mat.side = BackSide; // (se ve desde dentro)
  const m = new Mesh(new SphereGeometry(1, 48, 24), mat);
  m.name = 'comic-clouds';
  m.renderOrder = -1e8; // (justo después de la cúpula del cielo de IWSDK, antes que cualquier otra cosa transparente)
  m.frustumCulled = false;
  m.userData.iwsdkPreviewBounds = 'exclude';
  return m;
}
