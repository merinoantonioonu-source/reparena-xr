/**
 * Lo que se ve del Flow (pedido del usuario: las dianas «como las de FitXR o Supernatural, la que veas mejor, pero que sean
 * realistas»): con sombreado propio (luz, brillo y reflejo del cielo), no el de cómic, que las aplanaba.
 *
 * - **La diana**: una esfera de cristal oscuro y pulido con un núcleo de energía del color de su mano que se arremolina dentro,
 *   el borde encendido (como el cristal visto de canto), el brillo del sol y el reflejo del cielo; un halo y una estela de luz
 *   detrás, que dicen lo deprisa que llega (como en Supernatural).
 * - **La fuerte**: más grande, con una coraza de placas de metal dorado y vetas de luz entre ellas; al golpearla floja, las
 *   vetas se abren (agrietada).
 * - **El bastón**: pomo y virola de metal, empuñadura de goma con anillos, caña de fibra de carbono y la punta, un tubo de
 *   energía del color de su mano.
 * - **El triángulo**: un marco de acero con un tubo de luz por dentro y una lámina de luz tenue.
 * - **Las esquirlas** de cristal al romperse (vuelan, giran y caen).
 *
 * Todo se hace al empezar y se reutiliza: en plena partida no se crea nada.
 */
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector2, Vector3 } from '@iwsdk/core';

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
        float spec = pow(max(dot(N, H), 0.0), 140.0) * 2.2 + pow(max(dot(N, H), 0.0), 18.0) * 0.18;
        vec3 env = skyRefl(reflect(-V, N));
        // el cristal: oscuro, pulido, con el núcleo de energía que se ve a través (más vivo hacia el centro) y se arremolina
        float swirl = noise(n * 3.0 + vec3(0.0, uT * 1.3, uT * 0.7)) * 0.6 + noise(n * 7.0 - uT * 0.9) * 0.4;
        float core = pow(ndv, 2.2) * (0.55 + 0.6 * swirl);
        vec3 c = uCol * 0.05 + uCol * core * 1.6 + vec3(1.0) * pow(ndv, 9.0) * 0.35;
        c = mix(c, env, 0.12 + fr * 0.55);
        c += uCol * fr * 1.1 + vec3(1.0, 0.98, 0.92) * spec;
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

/** Una diana lista: su grupo (la esfera, el halo que mira a la cámara y la estela detrás), su material y el tamaño. */
export interface OrbLook {
  g: Group;
  mat: ShaderMaterial;
  halo: Mesh;
  trail: Group;
  power: boolean;
  hand: number;
}

const ORB_GEO = new SphereGeometry(1, 40, 28);
const TRAIL_GEO = new PlaneGeometry(1, 1);

/** Una diana de la mano `hand` (0, 1), normal o fuerte, de radio `r` (m). */
export function makeOrb(hand: number, power: boolean, r: number): OrbLook {
  const col = power ? POWER_COL : FLOW_COL[hand], g = new Group();
  const mat = orbMat(power ? FLOW_COL[hand] : col, power);
  const ball = new Mesh(ORB_GEO, mat);
  ball.scale.setScalar(r);
  const halo = new Mesh(TRAIL_GEO, new MeshBasicMaterial({ map: glowTexture(), color: col, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.scale.setScalar(r * 4.2);
  // (la estela: una cinta de luz tendida detrás, hacia donde viene; se ve de canto si no se gira, así que va en cruz)
  const trailMat = new MeshBasicMaterial({ map: trailTexture(), color: col, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide });
  const trail = new Group();
  for (const rot of [0, Math.PI / 2]) {
    const m = new Mesh(TRAIL_GEO, trailMat);
    m.rotation.set(-Math.PI / 2, rot, 0, 'YXZ');
    m.renderOrder = 3;
    trail.add(m);
  }
  trail.scale.set(r * 1.6, 1, 1.6);
  trail.position.z = -0.8;
  for (const o of [ball, halo, ...(trail.children as Mesh[])]) {
    o.userData.noInk = true;
    o.frustumCulled = false;
  }
  halo.renderOrder = 3;
  g.add(ball, halo, trail);
  g.visible = false;
  return { g, mat, halo, trail, power, hand };
}

let trailTex: CanvasTexture | null = null;
function trailTexture(): CanvasTexture {
  if (trailTex) return trailTex;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const g = c.getContext('2d')!;
  const img = g.createImageData(32, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 32; x++) {
      const d = (x - 15.5) / 15.5, a = Math.pow(1 - y / 127, 1.6) * Math.exp(-d * d * 5);
      const o = (y * 32 + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(255 * a);
    }
  g.putImageData(img, 0, 0);
  trailTex = new CanvasTexture(c);
  return trailTex;
}

// ---------------------------------------------------------------- el bastón

/** El bastón de la mano `hand`: a lo largo de −Z desde el puño (la caña va de `base` a `base + len`). */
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
  const shaftL = len * 0.55;
  part(new CylinderGeometry(0.016, 0.019, shaftL, 18, 1), carbon, base + 0.0125 + shaftL / 2);
  // la punta: un tubo de energía (cristal con su luz dentro) y el remate
  const coreL = len * 0.45 - 0.02;
  const core = orbMat(col, false);
  const tube = new Mesh(new CylinderGeometry(0.02, 0.016, coreL, 20, 1, false).translate(0, base + shaftL + coreL / 2, 0).rotateX(-Math.PI / 2), core);
  tube.userData.noInk = true;
  g.add(tube);
  part(new CylinderGeometry(0.02, 0.012, 0.03, 16), metal, base + shaftL + coreL + 0.015);
  part(new LatheGeometry([new Vector2(0.0, 0), new Vector2(0.022, 0.004), new Vector2(0.022, 0.012), new Vector2(0, 0.016)], 16), metal, base + shaftL - 0.004);
  g.visible = false;
  return { g, core };
}

// ---------------------------------------------------------------- el triángulo

/** El triángulo (de pie, con la punta arriba): el marco de acero con su tubo de luz y la lámina. `w` de base y `h` de alto (m). */
export function makeTri(w: number, h: number): { g: Group; light: MeshBasicMaterial; sheet: MeshBasicMaterial } {
  const g = new Group(), steel = realMat({ color: 0xb7bec7, metal: 1, rough: 0.22 });
  const light = new MeshBasicMaterial({ color: 0x8ff7ff, toneMapped: false });
  const P = [new Vector3(-w / 2, 0, 0), new Vector3(w / 2, 0, 0), new Vector3(0, h, 0)];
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
      const sc = this.life[k] > 0 ? 0.018 * Math.min(1, this.life[k] * 2.5) : 0;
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
