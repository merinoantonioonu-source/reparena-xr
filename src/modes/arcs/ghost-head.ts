/**
 * La cabeza fantasma de los abdominales (pedido del usuario: «en lugar de un recuadro verde para que meta la cabeza por ahí,
 * lo ideal sería que hubiera como una cabeza de ser humano fantasmal que parpadeara ligeramente»; y luego, «el dibujo es muy
 * poco realista y tosco»): una persona de verdad (public/models/cabeza.glb: el cuerpo de MakeHuman, con su pelo y sus ojos;
 * lo hace tests/cabeza-glb.mjs) de cristal de luz azul, puesta donde tiene que pasar tu cabeza en cada reto y con la postura
 * que pide (tumbada, medio tumbada, sentada o ladeada hacia el hueco). Te sigue con los ojos y parpadea; brilla en su silueta,
 * unas líneas finas la recorren y, de vez en cuando, tiembla una franja, como un holograma. El cuello se esfuma. De cerca de los
 * ojos se desvanece (no llena la vista).
 *
 * Son dos dibujos de la misma malla: el primero solo deja escrito dónde está (sin color) y el segundo pinta lo de delante: así, lo de
 * detrás —la otra oreja, la nuca, lo de dentro de la boca— no se trasluce por la cara. Una geometría de cerca y otra de lejos, y los
 * mismos materiales para todas; se hacen en el menú (sin crear nada en la partida).
 */
import { AssetManager, FrontSide, Group, Mesh, ShaderMaterial } from '@iwsdk/core';
import type { BufferGeometry } from '@iwsdk/core';
import { ghostPulse } from './ghost-pulse.js';

/** A partir de qué distancia de tus ojos se pinta la de lejos (m), y lo echada hacia atrás que va tumbada (rad). */
const FAR = 4, LYING = 1.16;

const VERT = /* glsl */ `
attribute vec4 _mark; // los huecos (0 hondo, 1 a la vista) · qué es (0 piel, ½ pelo, 1 ojo) · lo oscuro (cejas, pestañas) · lo que se ve (el cuello se esfuma)
attribute vec2 _flow; // el pelo: por qué mechón y a cuánto de la coronilla; el ojo: dónde cae en el globo
attribute vec3 _lid;  // hacia dónde baja el párpado
uniform float uLid;
uniform vec3 uGl;
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;
varying vec4 vK;
varying vec2 vF;
varying float vY;
varying float vD;
flat varying vec2 vG;
flat varying float vCut;
flat varying float vCap;
varying float vNeck;
uniform vec2 uCut;
invariant gl_Position;
void main() {
  vec3 p = position + _lid * uLid;
  p.x += uGl.z * smoothstep(uGl.y, 0.0, abs(p.y - uGl.x)); // (el temblor: una franja que se corre un instante)
  vec4 w = modelMatrix * vec4(p, 1.0), mv = viewMatrix * w;
  // (dónde quedan tus ojos, vistos desde los suyos: hacia ahí mira)
  vec3 e = normalize(transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz));
  vG = clamp(e.xy / max(e.z, 0.3), vec2(-0.5, -0.34), vec2(0.5, 0.3));
  vCut = smoothstep(0.7, 0.88, -e.y); // (vista desde abajo, tumbada: el cuello no se esfuma, se corta limpio)
  vCap = _mark.x > 0.995 && _mark.w < 0.005 && _flow.y == 0.0 && position.z < 0.03 ? 1.0 : 0.0;
  vNeck = position.y + uCut.y * (position.z + 0.05) - uCut.x; // (a lo largo del cuello, desde el corte)
  vN = normalMatrix * normal;
  vV = -mv.xyz;
  vP = position;
  vK = _mark;
  vF = _flow;
  vY = w.y;
  vD = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

/** Lo que se ve del cuello: de frente se esfuma hacia los hombros; desde abajo (tumbada), un corte limpio, con su tapa. */
const SEEN = /* glsl */ `
flat varying float vCut;
flat varying float vCap;
varying float vNeck;
varying vec2 vF;
float seen() { return vCap > 0.5 ? vCut * mix(0.45, 0.95, smoothstep(0.6, 1.0, vF.x)) : vNeck < 0.0 ? vK.w * (1.0 - vCut) : mix(vK.w, 1.0, vCut); }`;

const FRAG = /* glsl */ `
uniform float uT;
uniform float uGlow;
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;
varying vec4 vK;
varying float vY;
varying float vD;
flat varying vec2 vG;
${SEEN}
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
const vec3 DEEP = vec3(0.03, 0.15, 0.36), BODY = vec3(0.34, 0.7, 0.96), PALE = vec3(0.87, 0.98, 1.0);
void main() {
  vec3 n = normalize(vN), v = normalize(vV), up = viewMatrix[1].xyz;
  float nv = clamp(dot(n, v), 0.0, 1.0), ao = vK.x, rim = pow(1.0 - nv, 2.4) * smoothstep(0.2, 0.5, ao); // (en los huecos —entre los labios, la nariz— no se enciende)
  // la luz, de arriba y de un lado, como la de un retrato: el relieve de la cara se lee
  float key = smoothstep(-0.2, 1.0, dot(n, normalize(up * 0.75 + vec3(-0.5, 0.0, 0.7)))) * smoothstep(0.1, 0.75, ao);
  float spec = pow(clamp(dot(n, normalize(v + normalize(up * 0.9 + vec3(-0.6, 0.0, 0.5)))), 0.0, 1.0), 26.0) * ao;
  float hair = smoothstep(0.12, 0.38, vK.y) * step(vK.y, 0.75), eye = step(0.75, vK.y);
  if (hair > 0.01) {
    // (el pelo: hebras a lo largo de cada mechón, con su brillo)
    float near = smoothstep(4.5, 1.2, vD), s = mix(0.5, 0.55 * n2(vec2(vF.x * 48.0, vF.y * 3.0)) + 0.45 * n2(vec2(vF.x * 130.0, vF.y * 6.0)), near);
    key *= mix(1.0, 0.42 + 0.72 * s, hair);
    spec = mix(spec, spec * 2.4 * s * s, hair);
  }
  vec3 col = mix(DEEP, BODY, smoothstep(0.0, 0.55, key));
  col = mix(col, PALE, 0.62 * smoothstep(0.45, 1.0, key) + 0.5 * spec);
  float br = vK.z * (0.55 + 0.6 * n2(vec2((vP.x + vP.y * sign(vP.x) * 0.9) * 1500.0, vP.y * 260.0)) * smoothstep(3.0, 1.0, vD)); // (las cejas, a pelos)
  col = mix(col, DEEP, clamp(br + 0.3 * hair * (1.0 - key), 0.0, 1.0));
  float a = mix(0.52, 0.8, 1.0 - key) + 0.12 * hair + 0.2 * smoothstep(0.45, 0.1, ao);
  if (eye > 0.5) {
    // el ojo: el blanco, el iris con sus fibras y su aro, la pupila y el brillo; el iris te busca
    vec2 g = vF - vG;
    float r = length(g), fib = n2(vec2(atan(g.y, g.x) * 9.0, r * 5.0)), iris = smoothstep(0.52, 0.47, r), pu = smoothstep(0.23, 0.19, r);
    vec3 ball = mix(PALE * mix(0.45, 1.0, smoothstep(0.15, 0.6, ao)), mix(vec3(0.05, 0.3, 0.62), vec3(0.45, 0.95, 1.0), smoothstep(0.46, 0.24, r) * (0.55 + 0.6 * fib)), iris);
    col = mix(ball, vec3(0.0, 0.03, 0.1), max(pu, 0.7 * smoothstep(0.42, 0.5, r) * iris));
    col += vec3(1.0) * smoothstep(0.1, 0.06, length(g - vec2(-0.16, 0.2)));
    a = 0.96;
    rim = 0.0;
  }
  // el borde, encendido (lo que la dibuja contra el cielo y contra el agua)
  col = mix(col, PALE, clamp(rim * 1.15, 0.0, 1.0));
  a = mix(a, 1.0, clamp(rim * 1.2 + 0.6 * vK.z, 0.0, 1.0));
  // las líneas del holograma (de cerca; de lejos harían aguas) y la franja de luz que la recorre hacia abajo
  float line = smoothstep(0.35, 0.65, abs(fract(vY * 210.0 + uT * 1.4) - 0.5) * 2.0), band = (vP.y - mix(0.2, -0.24, fract(uT * 0.32))) / 0.022;
  col *= 1.0 - 0.1 * line * smoothstep(2.2, 1.0, vD);
  col += (1.0 - col) * 0.42 * exp(-band * band);
  if (vCap > 0.5) col = mix(mix(DEEP, BODY, 0.4 + 0.35 * vF.x), PALE, smoothstep(0.78, 1.0, vF.x)); // (el corte del cuello, con su aro de luz)
  // (se enciende y se apaga apenas; cerca de los ojos, se desvanece)
  a *= seen() * uGlow * smoothstep(0.22, 0.55, vD);
  gl_FragColor = vec4(col * mix(0.9, 1.06, uGlow), a);
}`;

/** Lo común a todas las cabezas (una vez). */
export class GhostKit {
  private near: BufferGeometry | null = null;
  private far: BufferGeometry | null = null;
  private lid = 0.012;
  private readonly own = { uT: { value: 0 }, uGlow: { value: 1 }, uLid: { value: 0 }, uGl: { value: [0, 0.02, 0] }, uCut: { value: [-0.18, 0.34] } };
  readonly mat = new ShaderMaterial({ uniforms: this.own, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: FrontSide, toneMapped: false, fog: false });
  /** El primer dibujo: solo la profundidad (algo más atrás, para que el segundo pase siempre). */
  readonly body = new ShaderMaterial({
    uniforms: this.own, vertexShader: VERT, fragmentShader: `varying vec4 vK;\n${SEEN}\nvoid main() { if (seen() < 0.35) discard; gl_FragColor = vec4(0.0); }`, transparent: true, depthWrite: true, colorWrite: false, side: FrontSide,
    toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
  });

  /** ¿Ya ha llegado el modelo? (lo carga el catálogo después de arrancar). */
  ready(): boolean {
    if (this.near) return true;
    const S = AssetManager.getGLTF('ghost-head')?.scene, a = S?.getObjectByName('cabeza') as Mesh | undefined, b = S?.getObjectByName('lejos') as Mesh | undefined;
    if (!a?.geometry || !b?.geometry) return false;
    this.near = a.geometry;
    this.far = b.geometry;
    this.lid = (a.userData.lid as number) ?? this.lid;
    this.own.uCut.value = [(a.userData.cut as number) ?? -0.18, (a.userData.lean as number) ?? 0.34];
    return true;
  }

  /** Una cabeza nueva (para el grupo de cada reto; se reutilizan). Nula, si su modelo aún no ha llegado. */
  make(): GhostHead | null {
    return this.ready() ? new GhostHead(this.near!, this.far!, this.body, this.mat) : null;
  }

  /** El reloj: el brillo, el parpadeo y el temblor. */
  tick(t: number): void {
    const p = ghostPulse(t), U = this.own;
    U.uT.value = t % 1000;
    U.uGlow.value = p.glow;
    U.uLid.value = p.lid * this.lid;
    U.uGl.value[0] = p.y;
    U.uGl.value[1] = p.w;
    U.uGl.value[2] = p.dx;
  }
}

export class GhostHead {
  readonly g = new Group();
  private readonly parts: Mesh[];

  constructor(private readonly near: BufferGeometry, private readonly far: BufferGeometry, body: ShaderMaterial, mat: ShaderMaterial) {
    this.parts = [body, mat].map((M, i) => {
      const m = new Mesh(near, M);
      m.userData.noInk = true;
      m.renderOrder = 6 + i * 0.1;
      this.g.add(m);
      return m;
    });
    this.g.userData.noInk = true;
  }

  /**
   * Dónde va (en el grupo del reto; sus ojos, donde irán los tuyos) y su postura: `up` de 0 (tumbada) a 1 (sentada: derecha,
   * mirándote); `lean`, lo que se ladea a un lado (rad; positivo, hacia +x). Tumbada no mira al cielo: con la barbilla recogida, como
   * quien mira lo que llega (así se le ve la cara, no solo el cuello).
   */
  place(x: number, y: number, z: number, up: number, lean: number): void {
    this.g.position.set(x, y, z);
    this.g.rotation.set(-LYING * (1 - Math.max(0, Math.min(1, up))), 0, -lean, 'ZXY');
  }

  /** A cuánto está de tus ojos (m): de lejos, con menos triángulos. */
  at(dist: number): void {
    const geo = dist > FAR ? this.far : this.near;
    for (const m of this.parts) m.geometry = geo;
  }
}
