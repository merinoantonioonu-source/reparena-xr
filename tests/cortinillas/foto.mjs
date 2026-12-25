// La «cámara» de las cortinillas (en el navegador, con three): fotografía mallas quietas con el aire de holograma del juego. Cada malla
// lleva por vértice su pieza (aId: qué tono le toca, ver PIEZA; aAlt: otra pieza y dónde empieza, para el pelo y la suela) y su brillo (aGlow: los músculos que trabajan; con el alfa negativo, el color propio de un modelo).
// Primero saca tres imágenes (color, normal con distancia y pieza) y luego las junta: sombras en los rincones, líneas de contorno y
// aumento ×2 para que los bordes salgan finos.
import { BufferAttribute, BufferGeometry, Color, FloatType, GLSL3, HalfFloatType, Mesh, NearestFilter, NoBlending, NoToneMapping, OrthographicCamera, PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget } from 'three';

/** Los tonos de cada pieza: [en sombra, a la luz, borde encendido, cuánto brilla sola]. Turquesa: tú. Naranja: los enemigos. */
export const PIEZA = {
  piel: ['#0d5a78', '#5ff0ee', '#d8fffb', 0.0], pelo: ['#04202f', '#14607c', '#5fd8e8', 0], camiseta: ['#06223f', '#2f95cf', '#9deaff', 0], pantalon: ['#04142a', '#1d5a92', '#86d8ff', 0],
  calcetin: ['#4f93a8', '#eafeff', '#ffffff', 0], zapatilla: ['#3f8296', '#f2ffff', '#ffffff', 0], suela: ['#a35312', '#ffb84a', '#ffe7b0', 0.15],
  casco: ['#5f93a4', '#ffffff', '#ffffff', 0.05], visor: ['#020a14', '#0c2c40', '#7fe9ff', 0], luz: ['#ffc24a', '#ffe08a', '#fff2c8', 1], correa: ['#123a4e', '#3f8fa8', '#a8f4ff', 0],
  metal: ['#2c4658', '#cfe6ee', '#ffffff', 0], pesa: ['#7a3a08', '#ffab3d', '#ffe2a6', 0.08], goma: ['#0a1c2a', '#27506a', '#8fd6ea', 0], madera: ['#143a50', '#3d8fa8', '#a8f0ff', 0],
  carga: ['#e01030', '#ff4636', '#ffc890', 0.7], turquesa: ['#10b8a8', '#3cf0c6', '#d6fff4', 0.9], azul: ['#1c62d8', '#4aa8ff', '#d2ebff', 0.9], naranja: ['#d8651a', '#ff9a3c', '#ffe3b8', 0.9], rosa: ['#d81a74', '#ff4fa3', '#ffd2ea', 0.9], oro: ['#d89a1a', '#ffd166', '#fff4cc', 0.9], malva: ['#6a3ed8', '#b48cff', '#ece0ff', 0.9], verde: ['#4aa81a', '#8fdc5a', '#e6ffce', 0.8], rojo: ['#8a0f1c', '#ff3b3b', '#ffc0a8', 0.6],
  enemigo: ['#5a1206', '#ff7a2e', '#ffd9a0', 0.05], enemigo2: ['#2e0a08', '#a83a1c', '#ff9a5a', 0], ojo: ['#ffe08a', '#fff6cc', '#ffffff', 1],
  suelo: ['#0a2a3e', '#1c5f7a', '#5fd8e8', 0], roca: ['#0c3346', '#3a8096', '#a0f0ff', 0], agua: ['#0a4a78', '#3aa8d8', '#c8f4ff', 0.3], vela: ['#7a2a10', '#ff8a3c', '#ffe0a8', 0.1], vela2: ['#5f93a4', '#f4ffff', '#ffffff', 0.05], ala: ['#0f6f86', '#8ef6ff', '#ffffff', 0.35], hoja: ['#0c4a40', '#4ac890', '#c8ffe0', 0],
};
const NAMES = Object.keys(PIEZA);
/** El número de una pieza por su nombre. */
export const piece = (n) => { const i = NAMES.indexOf(n); if (i < 0) throw new Error('pieza ' + n); return i; };
const vec = (h) => { const c = new Color(h); return new Vector3(c.r, c.g, c.b); }; // (en lineal: se vuelve a sRGB al juntar)

const VERT = `in float aId; in vec2 aAlt; out vec2 vAlt; in vec4 aGlow; out vec3 vN; out vec3 vW; out vec3 vV; flat out float vId; out vec4 vGlow; out float vD; uniform float uFlip;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 m = viewMatrix * w; vV = -m.xyz; vD = -m.z; vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * normal); vId = aId; vAlt = aAlt; vGlow = aGlow; gl_Position = projectionMatrix * m; }`;
const FRAG = `precision highp float; in vec3 vN; in vec3 vW; in vec3 vV; flat in float vId; in vec2 vAlt; in vec4 vGlow; in float vD;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oNor; layout(location=2) out vec4 oId;
uniform vec3 uDark[${NAMES.length}]; uniform vec3 uLight[${NAMES.length}]; uniform vec3 uRim[${NAMES.length}]; uniform float uSelf[${NAMES.length}]; uniform vec3 uKey; uniform vec3 uBack; uniform float uFade;
void main(){ float id = vAlt.y > 0.0 ? vAlt.x / max(vAlt.y, 1e-6) : vId; int k = int(id + 0.5); vec3 N = normalize(vN), V = normalize(vV); if (!gl_FrontFacing) N = -N;
  float d = dot(N, uKey), wrap = clamp(d * 0.62 + 0.38, 0.0, 1.0), up = 0.5 + 0.5 * N.y;
  float t = 0.52 * smoothstep(0.02, 0.98, wrap) + 0.3 * smoothstep(0.42, 0.62, wrap) + 0.18 * up;         // (luz suave con un escalón, como el cómic del juego)
  float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6), back = pow(clamp(dot(N, uBack), 0.0, 1.0), 1.5);
  vec3 c = mix(uDark[k], uLight[k], t);
  c += uRim[k] * (fr * 0.3 + back * fr * 0.55);
  c = mix(c, uLight[k] * 1.12, uSelf[k] * 0.8);
  float ga = abs(vGlow.a); c = mix(c, vGlow.rgb * (0.55 + 0.75 * t + 0.35 * fr) + uRim[k] * (back * fr * 0.5) * step(vGlow.a, 0.0), ga);       // (alfa negativo: el color propio de un modelo, sin que brille)
  float hd = pow(clamp(dot(reflect(-uKey, N), V), 0.0, 1.0), 26.0); c += uRim[k] * hd * 0.22 * (1.0 - uSelf[k]);
  c *= 0.965 + 0.035 * sin(vW.y * 420.0);                                                                      // (las líneas finas del holograma)
  oCol = vec4(c * uFade, 1.0); oNor = vec4(N, vD); oId = vec4(float(k) + 1.0, max(uSelf[k], vGlow.a * 0.8), vW.y, 1.0); }`;
const QV = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
// Juntar: los rincones (SSAO), las líneas (donde cambia la distancia, la normal o la pieza) y el color final con su transparencia
const QF = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tCol; uniform sampler2D tNor; uniform sampler2D tId; uniform vec2 uPx; uniform float uLine; uniform float uR; uniform vec3 uInk; uniform vec3 uEdge; uniform mat4 uProj; uniform vec2 uTan; uniform float uAlpha; uniform float uMode;
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 pos(vec2 u, float z){ return vec3((u * 2.0 - 1.0) * uTan * z, -z); }
void main(){ vec4 n0 = texture(tNor, vUv), i0 = texture(tId, vUv), c0 = texture(tCol, vUv); float on = step(0.5, i0.x);
  float z0 = on > 0.5 ? n0.w : 1e4; float edgeOut = 0.0, edgeIn = 0.0; vec2 e = uPx * uLine;
  float zMin = z0;
  for (int k = 0; k < 8; k++) { float a = float(k) * 0.785398; vec2 d = vec2(cos(a), sin(a)) * e; vec4 n1 = texture(tNor, vUv + d), i1 = texture(tId, vUv + d); float o1 = step(0.5, i1.x), z1 = o1 > 0.5 ? n1.w : 1e4;
    if (on < 0.5 && o1 > 0.5) edgeOut = 1.0;                                     // (por fuera de la figura)
    if (on > 0.5) { float dz = (z0 - z1); float slope = 0.012 + 0.03 * (1.0 - abs(n0.z));
      if (o1 > 0.5 && dz > slope * 1.6) edgeIn = max(edgeIn, smoothstep(slope * 1.6, slope * 4.0, dz));               // (lo de detrás, en sombra junto a lo de delante)
      if (o1 > 0.5 && abs(dz) < slope && i1.x != i0.x) edgeIn = max(edgeIn, 0.75);
      if (o1 > 0.5 && abs(dz) < slope && dot(n0.xyz, n1.xyz) < 0.35) edgeIn = max(edgeIn, 0.55); } }
  float ao = 0.0;
  if (on > 0.5) { vec3 P = pos(vUv, z0), N = n0.xyz; float a0 = h(gl_FragCoord.xy) * 6.28318; float w = 0.0;
    for (int k = 0; k < 22; k++) { float f = (float(k) + 0.5) / 22.0, a = a0 + float(k) * 2.39996, r = sqrt(f) * uR; vec2 u = vUv + vec2(cos(a), sin(a)) * r / z0 / uTan * 0.5; vec4 n1 = texture(tNor, u); if (texture(tId, u).x < 0.5) { w += 1.0; continue; } vec3 D = pos(u, n1.w) - P; float l = length(D); ao += max(0.0, dot(D / max(l, 1e-4), N) - 0.12) * smoothstep(uR * 1.6, uR * 0.2, l); w += 1.0; }
    ao = clamp(ao / w * 2.1, 0.0, 0.82); }
  if (uMode > 0.5) { o = vec4(vec3(on > 0.5 ? i0.y : 0.0) * srgb(c0.rgb), on * i0.y) * uAlpha; return; }        // (solo lo que brilla: para el resplandor)
  vec3 c = c0.rgb; c = mix(c, c * vec3(0.10, 0.20, 0.34), ao * (1.0 - i0.y)); c = mix(c, uInk, edgeIn * 0.72 * (1.0 - 0.6 * i0.y));
  vec3 s = srgb(clamp(c, 0.0, 1.0)); float al = on; if (on < 0.5) { s = uEdge; al = edgeOut * 0.92; }
  o = vec4(s * al, al) * uAlpha; }`;

export class Foto {
  constructor(ss = 2) {
    this.ss = ss;
    const r = (this.r = new WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: true }));
    r.toneMapping = NoToneMapping;
    r.setPixelRatio(1);
    r.setClearColor(0, 0);
    r.autoClear = false;
    this.scene = new Scene();
    this.cam = new PerspectiveCamera(24, 1, 0.05, 60);
    this.q = new Mesh(new PlaneGeometry(2, 2));
    this.qs = new Scene();
    this.qs.add(this.q);
    this.oc = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mat = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: 2, blending: NoBlending, uniforms: {
      uDark: { value: NAMES.map((n) => vec(PIEZA[n][0])) }, uLight: { value: NAMES.map((n) => vec(PIEZA[n][1])) }, uRim: { value: NAMES.map((n) => vec(PIEZA[n][2])) }, uSelf: { value: NAMES.map((n) => PIEZA[n][3]) },
      uKey: { value: new Vector3(-0.45, 0.62, 0.64).normalize() }, uBack: { value: new Vector3(0.75, 0.35, -0.55).normalize() }, uFade: { value: 1 }, uFlip: { value: 0 } } });
    this.join = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: QV, fragmentShader: QF, depthTest: false, depthWrite: false, blending: NoBlending, uniforms: { tCol: { value: null }, tNor: { value: null }, tId: { value: null }, uPx: { value: new Vector2() }, uLine: { value: 2 }, uR: { value: 0.12 }, uInk: { value: vec('#03101e') }, uEdge: { value: new Vector3(0.72, 1, 0.98) }, uProj: { value: null }, uTan: { value: new Vector2() }, uAlpha: { value: 1 }, uMode: { value: 0 } } });
    this.q.material = this.join;
  }
  size(w, h) {
    const W = Math.round(w * this.ss), H = Math.round(h * this.ss);
    if (this.rt && this.rt.width === W && this.rt.height === H) return;
    this.rt?.dispose();
    this.rt = new WebGLRenderTarget(W, H, { count: 3, format: RGBAFormat, type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: true });
    this.rt.textures[0].type = HalfFloatType;
    this.r.setSize(W, H, false);
  }
  /** Fotografía unas mallas ({ pos, nor, idx, id, glow }) con la cámara `c` ({ eye, at, fov }) en w × h px. Devuelve un lienzo. */
  shot(items, c, w, h, o = {}) {
    this.size(w, h);
    const cam = this.cam, s = this.scene;
    this.aim(c, w, h);
    for (const it of items) s.add((it.mesh ??= new Mesh(geo(it), this.mat)));
    for (const it of items) it.mesh.frustumCulled = false;
    const U = this.join.uniforms, P = cam.projectionMatrix.elements;
    this.r.setRenderTarget(this.rt);
    this.r.clear(true, true, true);
    this.mat.uniforms.uFade.value = 1;
    this.r.render(s, cam);
    this.r.setRenderTarget(null);
    this.r.clear(true, true, true);
    U.tCol.value = this.rt.textures[0]; U.tNor.value = this.rt.textures[1]; U.tId.value = this.rt.textures[2];
    U.uPx.value.set(1 / this.rt.width, 1 / this.rt.height); U.uTan.value.set(1 / P[0], 1 / P[5]); U.uLine.value = (o.line ?? 1.5) * this.ss; U.uAlpha.value = o.alpha ?? 1; U.uMode.value = o.glow ? 1 : 0;
    U.uEdge.value.set(...(o.edge ?? [0.72, 1, 0.98])); U.uR.value = o.ao ?? 0.11;
    this.r.render(this.qs, this.oc);
    s.clear();
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(this.r.domElement, 0, 0, w, h);
    return cv;
  }
  aim(c, w, h) {
    const cam = this.cam;
    cam.fov = c.fov ?? 22; cam.aspect = w / h; cam.position.set(...c.eye); cam.up.set(0, 1, 0); cam.lookAt(new Vector3(...c.at));
    // (dx, dy: mover la imagen sin mover la cámara, en partes del alto)
    cam.setViewOffset(w, h, (c.dx ?? 0) * h, (c.dy ?? 0) * h, w, h);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }
  /** Dónde cae un punto del espacio en la imagen (px), con la cámara `c`. */
  proj(c, w, h) { this.aim(c, w, h); const v = new Vector4(), cam = this.cam, M = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse); return (p) => { v.set(p[0], p[1], p[2], 1).applyMatrix4(M); return [((v.x / v.w) * 0.5 + 0.5) * w, (0.5 - (v.y / v.w) * 0.5) * h, v.w]; }; }
}

/** La malla de three de una pieza ya calculada. */
export function geo(it) {
  const g = new BufferGeometry(), n = it.pos.length / 3;
  g.setAttribute('position', new BufferAttribute(it.pos, 3));
  g.setAttribute('normal', new BufferAttribute(it.nor ?? normals(it.pos, it.idx), 3));
  g.setAttribute('aId', new BufferAttribute(typeof it.id === 'number' ? new Float32Array(n).fill(it.id) : Float32Array.from(it.id), 1));
  g.setAttribute('aAlt', new BufferAttribute(it.alt ?? new Float32Array(n * 2), 2));
  g.setAttribute('aGlow', new BufferAttribute(it.glow ?? new Float32Array(n * 4), 4));
  if (it.idx) g.setIndex(new BufferAttribute(it.idx, 1));
  return g;
}
/** Las normales suaves de una malla. */
export function normals(p, idx) {
  const N = new Float32Array(p.length), n = idx.length;
  for (let i = 0; i < n; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
