/**
 * El suelo de cerca de la batalla diminuta (flexiones, plancha con un brazo e inchworm): arenilla y piedrecitas nítidas bajo tu cara, del
 * color de cada sitio, y a los lados lo que crece en él, en pequeño (tréboles, setitas, huesecillos). **Las piedrecitas saltan con cada
 * flexión.** Dónde va cada cosa, en src/combat/tiny-puts.ts. Son tres o cuatro dibujos: la arenilla es una sola lámina con un dibujo que
 * se repite; las piedras, una malla de instancias. El dibujo se hace en el menú, unas pocas piedras por fotograma.
 */
import { Box3, BufferAttribute, CanvasTexture, Color, DynamicDrawUsage, Euler, FrontSide, Group, IcosahedronGeometry, InstancedMesh, LinearMipmapLinearFilter, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping, ShaderMaterial, Vector3, type BufferGeometry } from '@iwsdk/core';
import type { GatePlace } from '../env/gate-look.js';
import { kitParts } from '../env/scenery.js';
import { NOISE_GLSL } from '../scene-assets/lib/noise.js';
import { asLand } from '../style/daylight.js';
import { COMIC } from '../style/comic.js';
import { warmKeep } from '../style/warm.js';
import { PEBBLES, TINY_LOOK, tinyPuts, type TinyPut } from './tiny-puts.js';

/** La arenilla: lo que mide su dibujo (m y puntos), cuántas piedras lleva y hasta dónde llega (m). */
const TILE = 0.8, PX = 1024, GRAINS = 2600, FAR = 2.3;
const G = 7.5;

/** El dibujo de la arenilla (en rojo, la luz de cada grano; en verde, cuál de los tres colores del sitio; en la transparencia, dónde hay). */
class Grains {
  private readonly cv = document.createElement('canvas');
  private readonly c: CanvasRenderingContext2D;
  private i = 0;
  tex: CanvasTexture | null = null;
  constructor() {
    this.cv.width = this.cv.height = PX;
    this.c = this.cv.getContext('2d')!;
  }
  /** Pinta otras `n`; al acabar, la imagen. */
  step(n: number): boolean {
    if (this.tex) return true;
    const { c } = this, R = Math.random;
    for (; n-- > 0 && this.i < GRAINS; this.i++) {
      // (de lo más fino a lo más gordo)
      const u = this.i / GRAINS, thread = this.i % 23 === 0, r = u < 0.6 ? 0.7 + 1.5 * R() : u < 0.94 ? 1.8 + 2.6 * R() : 4 + 7 * R() * R(), x = R() * PX, y = R() * PX, k = Math.floor(R() * 3) * 127, a0 = R() * 6.283;
      const nv = r < 2 ? 5 : 8, pts = Array.from({ length: nv }, (_, j) => [Math.cos(a0 + (j / nv) * 6.283) * r * (0.78 + 0.4 * R()), Math.sin(a0 + (j / nv) * 6.283) * r * (0.62 + 0.36 * R())]);
      const bend = (R() - 0.5) * 26, len = 14 + 34 * R();
      // (lo que se sale por un lado, por el otro: el dibujo se repite sin costura)
      for (const ox of x < 60 ? [0, PX] : x > PX - 60 ? [0, -PX] : [0]) for (const oy of y < 60 ? [0, PX] : y > PX - 60 ? [0, -PX] : [0]) {
        c.save();
        c.translate(x + ox, y + oy);
        if (thread) {
          c.rotate(a0);
          for (const [w, d, col] of [[2.2, 1.3, 'rgba(10,127,0,0.35)'], [1.3, 0, `rgb(${150 + 90 * R()},${k},0)`]] as const) {
            c.strokeStyle = col;
            c.lineWidth = w;
            c.beginPath();
            c.moveTo(-len / 2, d);
            c.quadraticCurveTo(0, bend * 0.5 + d, len / 2, d);
            c.stroke();
          }
        } else {
          const path = (dx: number, dy: number, q: number): void => {
            c.beginPath();
            pts.forEach(([px, py], j) => (j ? c.lineTo(px * q + dx, py * q + dy) : c.moveTo(px * q + dx, py * q + dy)));
            c.closePath();
          };
          c.fillStyle = 'rgba(8,127,0,0.42)';
          path(r * 0.32, r * 0.42, 1.12);
          c.fill();
          const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.15), L = 175 + 75 * R();
          g.addColorStop(0, `rgb(${Math.min(255, L + 25)},${k},0)`);
          g.addColorStop(0.55, `rgb(${L * 0.8},${k},0)`);
          g.addColorStop(1, `rgb(${L * 0.42},${k},0)`);
          c.fillStyle = g;
          path(0, 0, 1);
          c.fill();
        }
        c.restore();
      }
    }
    if (this.i < GRAINS) return false;
    const t = (this.tex = new CanvasTexture(this.cv));
    t.wrapS = t.wrapT = RepeatWrapping;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 4;
    return true;
  }
}

/** Una piedrecita: un canto de pocas caras (20: son muchas y pequeñas), algo aplastado y con la tinta fina. */
function pebble(): BufferGeometry {
  const g = new IcosahedronGeometry(0.5, 0), p = g.attributes.position, n = g.attributes.normal, v = new Vector3(), out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.2 * Math.sin(v.x * 9.1 + 1) * Math.sin(v.y * 7.3 + 2) + 0.14 * Math.sin(v.z * 11.7 + v.x * 5);
    p.setXYZ(i, v.x * k * 1.12, v.y * k * 0.66, v.z * k * 0.9);
    v.set(v.x / 1.12, v.y / 0.66, v.z / 0.9).normalize(); // (redonda: la misma normal en todas las caras que se juntan en esa punta)
    n.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(0.4).toArray(out, i * 3);
  }
  g.setAttribute('aOutN', new BufferAttribute(out, 3));
  return g;
}

export class TinyFloor {
  readonly grp = new Group();
  private readonly grains = new Grains();
  private readonly U = { tMap: { value: null as CanvasTexture | null }, uA: { value: new Color() }, uB: { value: new Color() }, uC: { value: new Color() }, uSun: COMIC.land.sun };
  private readonly dust: Mesh;
  private readonly stones: InstancedMesh;
  private plants: InstancedMesh[] = [];
  private puts: TinyPut[] = [];
  /** Las que están en el aire: lo que llevan subido, su velocidad y lo que giran. */
  private readonly y = new Float32Array(PEBBLES);
  private readonly v = new Float32Array(PEBBLES);
  private readonly a = new Float32Array(PEBBLES);
  private moving = false;
  private key = '';
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly col = new Color();

  constructor() {
    const g = new PlaneGeometry(2 * FAR, 2 * FAR);
    g.rotateX(-Math.PI / 2);
    this.dust = new Mesh(g, new ShaderMaterial({
      uniforms: this.U, transparent: true, depthWrite: false, toneMapped: false, side: FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      vertexShader: 'varying vec2 vP;\nvoid main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform vec3 uA, uB, uC, uSun;
        varying vec2 vP;
        ${NOISE_GLSL}
        void main() {
          float fade = smoothstep(${FAR.toFixed(2)}, ${(FAR * 0.4).toFixed(2)}, length(vP));
          if (fade < 0.004) discard;
          // (dos veces el mismo dibujo, girado, a corros: que no se le vea repetirse)
          vec2 u = vP / ${TILE.toFixed(2)};
          vec4 t = mix(texture2D(tMap, u), texture2D(tMap, mat2(0.8, -0.6, 0.6, 0.8) * u * 0.83 + 0.37), smoothstep(0.44, 0.56, nz(vP * 2.1 + 5.0)));
          vec3 c = t.g < 0.5 ? mix(uA, uB, t.g * 2.0) : mix(uB, uC, t.g * 2.0 - 1.0);
          gl_FragColor = vec4(c * (0.16 + 1.02 * t.r) * uSun, t.a * fade * (0.3 + 0.7 * smoothstep(0.2, 0.75, nz(vP * 3.3 + 11.0))));
          #include <colorspace_fragment>
        }`,
    }));
    this.dust.name = 'arenilla';
    this.dust.position.y = 0.003;
    this.dust.renderOrder = -3;
    this.dust.frustumCulled = false;
    this.dust.userData.noInk = true;
    const mat = asLand(new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }));
    mat.name = 'piedrecitas';
    const mk = (n: number): InstancedMesh => {
      const im = new InstancedMesh(geo, mat, n);
      for (let i = 0; i < n; i++) im.setColorAt(i, this.col.setHex(0xffffff));
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.frustumCulled = false;
      im.name = 'piedrecitas';
      return im;
    }, geo = pebble();
    this.stones = mk(PEBBLES);
    this.grp.name = 'suelo-de-cerca';
    this.grp.add(this.dust, this.stones);
    this.grp.visible = false;
    warmKeep(mk(1));
  }

  /** En el menú: se va haciendo el dibujo de la arenilla (y se compila su sombreador al acabar). */
  prepare(n = 130): void {
    if (this.U.tMap.value || !this.grains.step(n)) return;
    this.U.tMap.value = this.grains.tex;
    warmKeep(this.dust.clone());
  }

  /** Lo coloca en `origin` con lo de ese sitio (o lo quita). `seed`: otro reparto en cada partida. */
  set(on: boolean, place: GatePlace, hatches: readonly [number, number][], origin: Vector3, seed: number): void {
    this.grp.visible = on;
    if (!on) return;
    this.prepare(GRAINS);
    this.grp.position.set(origin.x, 0, origin.z);
    const key = `${place}:${seed}:${hatches[0][0]}`, L = TINY_LOOK[place];
    if (key === this.key) return;
    this.key = key;
    this.U.uA.value.setHex(L.colors[0]);
    this.U.uB.value.setHex(L.colors[1]);
    this.U.uC.value.setHex(L.colors[2]);
    this.puts = tinyPuts(L, hatches, seed);
    const st = this.puts.filter((o) => !o.kind);
    this.stones.count = st.length;
    st.forEach((o, i) => this.stones.setColorAt(i, this.col.setHex(L.colors[i % 7 === 6 ? 2 : i % 2]).multiplyScalar(0.85 + 0.25 * ((i * 0.618) % 1))));
    this.stones.instanceColor!.needsUpdate = true;
    this.y.fill(0);
    this.v.fill(0);
    this.place();
    // lo que crece: los modelos del kit del sitio, a su altura
    for (const im of this.plants) {
      this.grp.remove(im);
      im.dispose();
    }
    this.plants = [];
    const kit = L.kit && kitParts(L.kit), box = new Box3();
    if (kit) L.grows.forEach((g, k) => {
      const parts = kit[g.name], list = this.puts.filter((o) => o.kind === k + 1);
      if (!parts || !list.length) return;
      box.makeEmpty();
      for (const pt of parts) {
        pt.geo.computeBoundingBox();
        box.union(pt.geo.boundingBox!);
      }
      const h = Math.max(1e-3, box.max.y - box.min.y);
      for (const pt of parts) {
        const im = new InstancedMesh(pt.far ?? pt.geo, pt.mat, list.length);
        list.forEach((o, i) => {
          const q = o.size / h;
          im.setMatrixAt(i, this.m.compose(this.p.set(o.x, -box.min.y * q - 0.004, o.z), this.q.setFromEuler(this.e.set(0, o.yaw, 0)), this.s.setScalar(q)));
        });
        im.frustumCulled = false;
        im.userData.noInk = true;
        this.plants.push(im);
        this.grp.add(im);
      }
    });
  }

  private place(): void {
    for (let i = 0; i < this.stones.count; i++) {
      const o = this.puts[i], a = this.a[i];
      this.stones.setMatrixAt(i, this.m.compose(this.p.set(o.x, o.size * 0.2 + this.y[i], o.z), this.q.setFromEuler(this.e.set(a * 1.3, o.yaw + a, a * 0.7)), this.s.setScalar(o.size)));
    }
    this.stones.instanceMatrix.needsUpdate = true;
  }

  /** El golpe de una flexión en (x, z), respecto al centro, con alcance `reach` (m): las piedrecitas saltan, más cuanto más cerca. */
  jolt(x: number, z: number, reach: number, k = 1): void {
    if (!this.grp.visible) return;
    for (let i = 0; i < this.stones.count; i++) {
      const o = this.puts[i], f = 1 - Math.hypot(o.x - x, o.z - z) / (reach * 1.35);
      if (f <= 0) continue;
      this.v[i] = (0.3 + 0.75 * f) * (0.65 + 0.6 * Math.random()) * k * (o.size > 0.03 ? 0.6 : 1);
      this.moving = true;
    }
  }

  step(dt: number): void {
    if (!this.moving || !this.grp.visible) return;
    this.moving = false;
    for (let i = 0; i < this.stones.count; i++) {
      if (!this.v[i] && !this.y[i]) continue;
      this.y[i] += this.v[i] * dt;
      this.v[i] -= G * dt;
      this.a[i] += dt * 7;
      if (this.y[i] <= 0) {
        this.y[i] = 0;
        this.v[i] = this.v[i] < -0.35 ? -this.v[i] * 0.3 : 0; // (un botecito)
      }
      if (this.v[i] || this.y[i]) this.moving = true;
    }
    this.place();
  }
}
