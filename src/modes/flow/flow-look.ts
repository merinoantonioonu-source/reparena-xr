/**
 * Lo que se ve del Flow (pedido del usuario: las dianas «como las de FitXR o Supernatural, la que veas mejor, pero que sean
 * realistas»): con sombreado propio (luz, brillo y reflejo del cielo), no el de cómic, que las aplanaba.
 *
 * - **La diana** (la gota de cristal elegida por el usuario): una bola de cristal oscuro y pulido con un núcleo de energía del
 *   color de su mano que se arremolina dentro, el borde encendido, el brillo del sol y el reflejo del cielo, y **su capirote**
 *   de cristal escarchado semitransparente, con nervios en relieve, que apunta hacia dónde va el golpe; entre los dos, una
 *   franja de luz; y un halo (sin estela: se veía como rayos).
 * - **La fuerte**: más grande, con una coraza de placas de metal dorado y vetas de luz entre ellas; al golpearla floja, las
 *   vetas se abren (agrietada).
 * - **El bastón**: pomo y virola de metal, empuñadura de goma con anillos, caña de fibra de carbono y la punta, un tubo de
 *   energía del color de su mano.
 * - **El triángulo**: un marco de acero con un tubo de luz por dentro y una lámina de luz tenue.
 * - **Las esquirlas** de cristal al romperse (vuelan, giran y caen).
 *
 * Todo se hace al empezar y se reutiliza: en plena partida no se crea nada.
 */
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, RingGeometry, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3 } from '@iwsdk/core';

/** Los colores de cada mano (los de las espadas: azul la izquierda, naranja la derecha) y el oro de la fuerte. */
export const FLOW_COL = [0x3aa8ff, 0xff8a2a] as const;
export const POWER_COL = 0xffc23a;

// ---------------------------------------------------------------- el sombreado «real»

/** Lo común: la luz del sol (de arriba, delante y a un lado), el cielo que se refleja y el brillo. */
const LIT = /* glsl */ `
  const vec3 SUN = normalize(vec3(0.45, 0.8, 0.35));
  vec3 skyRefl(vec3 r) {
    float h = clamp(r.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 ground = vec3(0.16, 0.15, 0.13), horizon = vec3(0.78, 0.84, 0.9), zenith = vec3(0.32, 0.52, 0.85);
    return h < 0.5 ? mix(ground, horizon, smoothstep(0.35, 0.5, h)) : mix(horizon, zenith, smoothstep(0.5, 0.95, h));
  }
`;

const REAL_VS = /* glsl */ `
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
  void main() {
    vUv = uv; vL = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

/** Un material «real»: su color, lo metálico (0-1), lo áspero (0-1), su brillo propio y, si lo lleva, el tejido de la fibra de
 * carbono o los anillos de la goma (en la coordenada `v` de la pieza). */
export function realMat(o: { color: number; metal?: number; rough?: number; emit?: number; emitCol?: number; weave?: number; rings?: number }): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uCol: { value: new Color(o.color) },
      uMetal: { value: o.metal ?? 0 },
      uRough: { value: o.rough ?? 0.5 },
      uEmit: { value: o.emit ?? 0 },
      uEmitCol: { value: new Color(o.emitCol ?? o.color) },
      uWeave: { value: o.weave ?? 0 },
      uRings: { value: o.rings ?? 0 },
    },
    vertexShader: REAL_VS,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uMetal; uniform float uRough; uniform float uEmit; uniform vec3 uEmitCol;
      uniform float uWeave; uniform float uRings;
      varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
      ${LIT}
      void main() {
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        if (!gl_FrontFacing) N = -N;
        vec3 base = uCol;
        float rough = uRough;
        // (la fibra de carbono: un tejido en damero que cambia de brillo según se mira)
        if (uWeave > 0.0) {
          vec2 g = vec2(vUv.x * 40.0, vUv.y * uWeave);
          float chk = step(0.5, fract(floor(g.x) * 0.5 + floor(g.y) * 0.5));
          float thread = 0.5 + 0.5 * sin((chk > 0.5 ? g.x : g.y) * 6.2832);
          base *= 0.7 + 0.5 * thread;
          rough = mix(rough, rough * 0.5, chk);
        }
        // (la goma de la empuñadura: anillos)
        if (uRings > 0.0) base *= 0.75 + 0.35 * smoothstep(0.2, 0.5, abs(fract(vUv.y * uRings) - 0.5));
        vec3 H = normalize(SUN + V);
        float ndl = max(dot(N, SUN), 0.0), ndh = max(dot(N, H), 0.0), ndv = max(dot(N, V), 0.0);
        float shin = mix(180.0, 8.0, rough);
        vec3 spec = mix(vec3(0.04), base, uMetal) * pow(ndh, shin) * (shin * 0.04 + 1.0);
        vec3 amb = mix(vec3(0.18, 0.17, 0.16), vec3(0.42, 0.5, 0.62), N.y * 0.5 + 0.5);
        vec3 diff = base * (1.0 - uMetal) * (amb + ndl * vec3(1.0, 0.96, 0.9));
        float fr = pow(1.0 - ndv, 5.0);
        vec3 env = skyRefl(reflect(-V, N)) * mix(mix(0.04, 1.0, uMetal) * mix(1.0, base.g + 0.3, uMetal), 1.0, fr) * (1.0 - rough * 0.85);
        vec3 c = diff + spec * vec3(1.0, 0.97, 0.9) + env + uEmitCol * uEmit;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
}

// ---------------------------------------------------------------- la diana

/** El material de las dianas: el de su mano (o el oro de la fuerte, con la coraza). Uno por diana: su grieta, su destello. */
export function orbMat(col: number, power: boolean): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uCol: { value: new Color(col) }, uT: { value: 0 }, uPower: { value: power ? 1 : 0 }, uCrack: { value: 0 }, uFlash: { value: 0 } },
    vertexShader: REAL_VS,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uT; uniform float uPower; uniform float uCrack; uniform float uFlash;
      varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
      ${LIT}
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      // (las placas de la coraza: celdas de Voronoi sobre la esfera; devuelve la distancia al borde)
      float cells(vec3 p) {
        vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
          vec3 g = vec3(x, y, z), o = vec3(hash(i + g), hash(i + g + 7.1), hash(i + g + 3.7));
          float d = length(g + o - f);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        return d2 - d1;
      }
      void main() {
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW), n = normalize(vL);
        float ndv = max(dot(N, V), 0.0), fr = pow(1.0 - ndv, 3.0);
        vec3 H = normalize(SUN + V);
        // (el brillo del sol se mueve por la bola según llega, y un brillo ancho a su alrededor)
        float spec = pow(max(dot(N, H), 0.0), 90.0) * 2.6 + pow(max(dot(N, H), 0.0), 12.0) * 0.32;
        vec3 env = skyRefl(reflect(-V, N));
        // el claroscuro (pedido del usuario: «no veo que el brillo de las esferas vaya cambiando según el origen de la luz a
        // medida que se acerca»): el lado del sol, claro; el contrario, en sombra, con la sombra suave del cristal
        float ndl = dot(N, SUN), lit = 0.42 + 0.78 * smoothstep(-0.35, 0.75, ndl);
        // el cristal: oscuro, pulido, con el núcleo de energía que se ve a través (más vivo hacia el centro) y se arremolina
        float swirl = noise(n * 3.0 + vec3(0.0, uT * 1.3, uT * 0.7)) * 0.6 + noise(n * 7.0 - uT * 0.9) * 0.4;
        float core = pow(ndv, 2.2) * (0.55 + 0.6 * swirl);
        vec3 c = uCol * 0.05 + uCol * core * 1.6 + vec3(1.0) * pow(ndv, 9.0) * 0.35;
        c = mix(c, env, 0.12 + fr * 0.55) * lit;
        c += uCol * fr * (0.55 + 0.7 * lit) + vec3(1.0, 0.98, 0.92) * spec;
        if (uPower > 0.5) {
          // la coraza: placas de metal dorado con vetas de luz; agrietada, las vetas se abren y laten
          float e = cells(n * 2.6);
          float seam = 1.0 - smoothstep(0.02, 0.07 + uCrack * 0.12, e);
          vec3 metal = vec3(0.55, 0.4, 0.16) * (0.35 + 0.65 * max(dot(N, SUN), 0.0)) + env * vec3(0.9, 0.75, 0.45) * 0.55 + vec3(1.0, 0.9, 0.6) * spec;
          float glow = seam * (0.9 + uCrack * (1.6 + 0.8 * sin(uT * 25.0)));
          c = mix(metal, c, uCrack * 0.35) + uCol * glow * 2.2;
        }
        c += vec3(1.0) * uFlash;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
}

/** Una textura redonda que se desvanece (el halo y la estela). */
let glowTex: CanvasTexture | null = null;
export function glowTexture(): CanvasTexture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  glowTex = new CanvasTexture(c);
  return glowTex;
}

/** Una diana lista: su grupo (el cuerpo, el capirote —que apunta hacia +Y: hacia dónde va el golpe—, su franja de luz y el
 * halo que mira a la cámara), su material y el del capirote. */
export interface OrbLook {
  g: Group;
  mat: ShaderMaterial;
  cap: ShaderMaterial;
  halo: Mesh;
  power: boolean;
  hand: number;
}

const ORB_GEO = new SphereGeometry(1, 40, 28);
const HALO_GEO = new PlaneGeometry(1, 1);
/** Lo que mide el capirote desde el centro de la bola hasta la punta (× el radio). */
export const CAP_TIP = 2.1;

/** El capirote (pedido del usuario: «una bola con un capirote que indica la dirección del golpe… semitransparente, como en la
 * captura, y con su relieve»): de la mitad de arriba de la bola a la punta, de radio 1. Con nervios (el relieve). */
function capGeometry(): LatheGeometry {
  // (cubre la bola desde algo por encima del ecuador hasta donde la toca la recta que baja de la punta, y de ahí, recto a la
  // punta: la gota)
  const R = 1.03, tan = Math.asin(R / CAP_TIP), pts: Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = CAP_RIM + (i / 8) * (tan - CAP_RIM);
    pts.push(new Vector2(Math.cos(a) * R, Math.sin(a) * R));
  }
  const x0 = Math.cos(tan) * R, y0 = Math.sin(tan) * R;
  for (let i = 1; i <= 12; i++) {
    const k = i / 12;
    pts.push(new Vector2(Math.max(0.001, x0 * (1 - k)), y0 + (CAP_TIP - y0) * k));
  }
  return new LatheGeometry(pts, 64);
}
/** Dónde empieza el capirote sobre la bola (rad por encima del ecuador). */
const CAP_RIM = 0.12;
const CAP_GEO = capGeometry();
const BAND_GEO = new TorusGeometry(Math.cos(CAP_RIM) * 1.04, 0.035, 10, 64).rotateX(Math.PI / 2).translate(0, Math.sin(CAP_RIM) * 1.04, 0);

/** El cristal escarchado del capirote: semitransparente, del color de su mano apenas, con sus nervios en relieve (la luz y el
 * brillo los dibujan), el borde encendido y más vivo hacia la punta. */
function capMat(col: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uCol: { value: new Color(col) }, uFlash: { value: 0 } },
    vertexShader: REAL_VS,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uFlash;
      varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vL;
      ${LIT}
      void main() {
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        // (los nervios: la normal se tuerce alrededor, como un cristal tallado en gajos)
        float ang = atan(vL.x, vL.z), rib = sin(ang * 14.0);
        vec3 T = normalize(vec3(cos(ang), 0.0, -sin(ang)));
        N = normalize(N + T * rib * 0.5);
        float ndv = abs(dot(N, V)), fr = pow(1.0 - ndv, 2.5);
        vec3 H = normalize(SUN + V);
        float sp = pow(max(dot(N, H), 0.0), 90.0) * 1.8;
        float up = clamp(vL.y / ${CAP_TIP.toFixed(2)}, 0.0, 1.0);
        vec3 frost = mix(vec3(0.86, 0.93, 0.97), uCol, 0.18) * (0.45 + 0.4 * max(dot(N, SUN), 0.0));
        vec3 c = frost + skyRefl(reflect(-V, N)) * (0.2 + fr * 0.6) + uCol * fr * 0.8 + vec3(sp) + uCol * pow(up, 3.0) * 0.6 + vec3(uFlash);
        float a = 0.42 + 0.4 * fr + 0.15 * up;
        gl_FragColor = vec4(c, clamp(a, 0.0, 0.92));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
}

/** Una diana de la mano `hand` (0, 1), normal o fuerte, de radio `r` (m). Su capirote apunta hacia +Y de su grupo. */
export function makeOrb(hand: number, power: boolean, r: number): OrbLook {
  const col = power ? POWER_COL : FLOW_COL[hand], g = new Group();
  const mat = orbMat(power ? FLOW_COL[hand] : col, power);
  const ball = new Mesh(ORB_GEO, mat);
  ball.scale.setScalar(r);
  const cap = capMat(col), capM = new Mesh(CAP_GEO, cap);
  capM.scale.setScalar(r);
  capM.renderOrder = 4;
  const band = new Mesh(BAND_GEO, new MeshBasicMaterial({ color: col, toneMapped: false }));
  band.scale.setScalar(r);
  const halo = new Mesh(HALO_GEO, new MeshBasicMaterial({ map: glowTexture(), color: col, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.scale.setScalar(r * 4);
  halo.renderOrder = 3;
  for (const o of [ball, capM, band, halo]) {
    o.userData.noInk = true;
    o.frustumCulled = false;
  }
  g.add(ball, band, capM, halo);
  g.visible = false;
  return { g, mat, cap, halo, power, hand };
}

// ---------------------------------------------------------------- el bastón

/** El bastón de la mano `hand`: a lo largo de −Z desde el puño (la caña va de `base` a `base + len`). */
/** Los radios del bastón (m): en la empuñadura, en la mitad y en la punta (como un bate: lo grueso, donde se golpea). */
export const BAT_R = { grip: 0.017, mid: 0.021, tip: 0.046 };

export function makeBat(hand: number, len: number, base: number): { g: Group; core: ShaderMaterial } {
  const g = new Group(), col = FLOW_COL[hand];
  const metal = realMat({ color: 0x9aa3ad, metal: 1, rough: 0.28 });
  const rubber = realMat({ color: 0x1c1d20, rough: 0.85, rings: 22 });
  const carbon = realMat({ color: 0x2a2d33, metal: 0.35, rough: 0.32, weave: 60 });
  // (de pie en Y, y luego tumbado a lo largo de −Z)
  const part = (geo: BufferGeometry, m: ShaderMaterial, y0: number): Mesh => {
    const me = new Mesh(geo.translate(0, y0, 0).rotateX(-Math.PI / 2), m);
    me.userData.noInk = true;
    g.add(me);
    return me;
  };
  // el pomo, la empuñadura (por dentro del puño, hacia atrás), la virola y la caña
  part(new SphereGeometry(0.024, 16, 10), metal, -0.13);
  part(new CylinderGeometry(0.019, 0.021, 0.2, 18, 1), rubber, -0.03);
  part(new CylinderGeometry(0.022, 0.022, 0.025, 18), metal, base);
  // (como un bate, pedido del usuario: fino hasta la mitad y cada vez más grueso hacia la punta, donde se golpea)
  const shaftL = len * 0.45;
  part(new CylinderGeometry(BAT_R.mid, BAT_R.grip, shaftL, 18, 1), carbon, base + 0.0125 + shaftL / 2);
  // la punta: un tubo de energía (cristal con su luz dentro) que se ensancha, y su remate redondo
  const coreL = len * 0.55 - 0.02;
  const core = orbMat(col, false);
  const tube = new Mesh(new CylinderGeometry(BAT_R.tip, BAT_R.mid + 0.002, coreL, 24, 1, false).translate(0, base + shaftL + coreL / 2, 0).rotateX(-Math.PI / 2), core);
  tube.userData.noInk = true;
  g.add(tube);
  const capPts: Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    capPts.push(new Vector2(Math.cos(a) * (BAT_R.tip + 0.002), Math.sin(a) * BAT_R.tip * 0.7));
  }
  part(new LatheGeometry(capPts, 20), metal, base + shaftL + coreL);
  part(new LatheGeometry([new Vector2(0.0, 0), new Vector2(0.024, 0.004), new Vector2(0.024, 0.012), new Vector2(0, 0.016)], 16), metal, base + shaftL - 0.004);
  g.visible = false;
  return { g, core };
}

// ---------------------------------------------------------------- el triángulo

/** El triángulo (de pie, con la base siempre paralela al suelo y la punta arriba; pedido del usuario: «es el vértice
 * superior el que varía para obligar al usuario a moverse»): el marco de acero con su tubo de luz y la lámina. `w` de base,
 * `h` de alto y `ax`, lo que se aparta la punta a un lado (m). */
export function makeTri(w: number, h: number, ax = 0): { g: Group; light: MeshBasicMaterial; sheet: MeshBasicMaterial } {
  const g = new Group(), steel = realMat({ color: 0xb7bec7, metal: 1, rough: 0.22 });
  const light = new MeshBasicMaterial({ color: 0x8ff7ff, toneMapped: false });
  const P = [new Vector3(-w / 2, 0, 0), new Vector3(w / 2, 0, 0), new Vector3(ax, h, 0)];
  const up = new Vector3(0, 1, 0), q = new Quaternion();
  for (let i = 0; i < 3; i++) {
    const a = P[i], b = P[(i + 1) % 3], d = new Vector3().subVectors(b, a), L = d.length();
    q.setFromUnitVectors(up, d.normalize());
    for (const [r, m, inset] of [[0.035, steel, 0], [0.014, light, 0.03]] as const) {
      const me = new Mesh(new CylinderGeometry(r, r, L + 0.07, 12, 1), m);
      me.quaternion.copy(q);
      me.position.addVectors(a, b).multiplyScalar(0.5);
      me.position.z += inset;
      me.userData.noInk = true;
      g.add(me);
    }
  }
  const tri = new BufferGeometry().setFromPoints(P);
  tri.setIndex([0, 1, 2]);
  const sheet = new MeshBasicMaterial({ color: 0x8ff7ff, transparent: true, opacity: 0.08, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
  const s = new Mesh(tri, sheet);
  s.userData.noInk = true;
  g.add(s);
  g.visible = false;
  return { g, light, sheet };
}

// ---------------------------------------------------------------- las esquirlas

/** Las esquirlas de cristal (una malla instanciada): cada rotura lanza unas cuantas que vuelan, giran, caen y se encogen. */
export class Shards {
  readonly mesh: InstancedMesh;
  private readonly p: Float32Array;
  private readonly v: Float32Array;
  private readonly w: Float32Array;
  private readonly life: Float32Array;
  private readonly q: Quaternion[] = [];
  private i = 0;
  private readonly m = new Matrix4();
  private readonly s = new Vector3();
  private readonly t = new Vector3();
  private readonly dq = new Quaternion();
  private readonly ax = new Vector3();
  private readonly col = new Color();

  constructor(private readonly n = 160) {
    const mat = new ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vN; varying vec3 vW; varying vec3 vC;
        void main() {
          vC = instanceColor;
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vN; varying vec3 vW; varying vec3 vC;
        ${LIT}
        void main() {
          vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
          float ndv = abs(dot(N, V)), fr = pow(1.0 - ndv, 3.0);
          vec3 H = normalize(SUN + V);
          float sp = pow(max(dot(N, H), 0.0), 90.0) * 2.0;
          vec3 c = vC * (0.35 + 0.9 * fr) + skyRefl(reflect(-V, N)) * (0.15 + fr * 0.5) + vec3(sp);
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    });
    this.mesh = new InstancedMesh(new IcosahedronGeometry(1, 0), mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.userData.noInk = true;
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.w = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      this.q.push(new Quaternion());
      this.mesh.setMatrixAt(k, this.m.makeScale(0, 0, 0));
      this.mesh.setColorAt(k, this.col.set(0xffffff));
    }
  }

  /** Revienta en `at` (en el mundo) con `count` esquirlas del color `hex`, lanzadas hacia `dir` (y alrededor) a `speed` m/s. */
  burst(at: Vector3, hex: number, count: number, dir: Vector3, speed: number): void {
    this.col.set(hex);
    for (let c = 0; c < count; c++) {
      const k = this.i;
      this.i = (this.i + 1) % this.n;
      const o = k * 3, rx = Math.random() * 2 - 1, ry = Math.random() * 2 - 1, rz = Math.random() * 2 - 1;
      this.p[o] = at.x + rx * 0.05;
      this.p[o + 1] = at.y + ry * 0.05;
      this.p[o + 2] = at.z + rz * 0.05;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.v[o] = dir.x * s + rx * speed * 0.5;
      this.v[o + 1] = dir.y * s + ry * speed * 0.5 + 1.2;
      this.v[o + 2] = dir.z * s + rz * speed * 0.5;
      this.w[o] = Math.random() * 14 - 7;
      this.w[o + 1] = Math.random() * 14 - 7;
      this.w[o + 2] = Math.random() * 14 - 7;
      this.life[k] = 0.7 + Math.random() * 0.5;
      this.q[k].set(Math.random(), Math.random(), Math.random(), Math.random()).normalize();
      this.mesh.setColorAt(k, this.col);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  step(dt: number): void {
    let any = false;
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue;
      any = true;
      const o = k * 3;
      this.life[k] -= dt;
      this.v[o + 1] -= 9.8 * dt;
      this.p[o] += this.v[o] * dt;
      this.p[o + 1] += this.v[o + 1] * dt;
      this.p[o + 2] += this.v[o + 2] * dt;
      const wl = Math.hypot(this.w[o], this.w[o + 1], this.w[o + 2]);
      this.ax.set(this.w[o], this.w[o + 1], this.w[o + 2]).multiplyScalar(1 / Math.max(1e-3, wl));
      this.q[k].multiply(this.dq.setFromAxisAngle(this.ax, wl * dt));
      const sc = this.life[k] > 0 ? 0.028 * Math.min(1, this.life[k] * 2.5) : 0; // (más grandes: el golpe se nota más)
      this.m.compose(this.t.set(this.p[o], this.p[o + 1], this.p[o + 2]), this.q[k], this.s.set(sc, sc * 0.6, sc * 1.4));
      this.mesh.setMatrixAt(k, this.m);
    }
    this.mesh.visible = any;
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.life.fill(0);
    for (let k = 0; k < this.n; k++) this.mesh.setMatrixAt(k, this.m.makeScale(0, 0, 0));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = false;
  }
}

/** El fogonazo de un golpe: un aro de luz blando (se abre y se apaga; lo mueve FlowSystem). */
export function makeFlash(): Mesh {
  const G = new RingGeometry(0.55, 1, 48, 2), pos = G.getAttribute('position'), uv = G.getAttribute('uv');
  // (la textura, a lo ancho del aro: de dentro afuera)
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - 0.55) / 0.45, 0.5);
  const m = new Mesh(G, new MeshBasicMaterial({ map: ringTexture(), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide }));
  m.userData.noInk = true;
  m.frustumCulled = false;
  m.renderOrder = 6;
  m.visible = false;
  return m;
}

let ringTex: CanvasTexture | null = null;
// (blando: más vivo en su mitad, desvanecido hacia dentro y hacia fuera)
function ringTexture(): CanvasTexture {
  if (ringTex) return ringTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 8;
  const x = c.getContext('2d')!, gr = x.createLinearGradient(0, 0, 128, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.45, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 8);
  ringTex = new CanvasTexture(c);
  return ringTex;
}
