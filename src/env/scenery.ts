/**
 * Los entornos de día de RepArena (Entorno → «Entorno (en VR)»): el claro del bosque (Stylized Nature MegaKit, Quaternius) y la
 * playa de la isla pirata (Pirate Kit, Quaternius), con su cielo y su suelo; en la isla, el mar con olas y espuma. Cada modelo se
 * dibuja con instancias (una pieza por modelo y material) para que vaya fluido en las Quest. Dónde va cada cosa lo dice
 * `placement.ts` (de RepArena); aquí se carga, se pinta y se quita. La fortaleza de siempre es la escena de IWSDK.
 */
import {
  AssetManager, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, FogExp2, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Object3D, Quaternion, RepeatWrapping,
  RingGeometry, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3, Vector4,
} from '@iwsdk/core';
import type { Material, Texture } from '@iwsdk/core';
import { cemeteryLayout, CLIFF_EDGE, cliffLayout, hillH, ISL_SHORE, islandLayout, natureLayout, rng, SKY_EDGE, skyLayout, villageLayout, type Gate, type Models, type Put } from './placement.js';
import { CloudSea } from '../modes/trek/cloud-sea.js';
import { blobR, blobTexture, groundLook } from '../modes/trek/ground-look.js';
import { onTrack, trackSize } from '../modes/arcs/track-look.js';
import { gateDecoPuts } from './gate-look.js';

// (lo que mide la sombra de contacto de cada modelo: los de la Travesía y, además, las palmeras de la isla)
const shadeR = (n: string): number => blobR(n) || (n.startsWith('PalmTree') ? 1.5 : 0);
import type { SkyLook } from './sky-plan.js';

/** Los entornos de día: el bosque y la isla pirata (los de RepArena) y los mundos de la Travesía (RepArena XR). */
export type SceneKind = 'nature' | 'island' | 'cliff' | 'sky' | 'village' | 'cemetery';

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);

// el material del modelo → [textura, con transparencia (hojas, flores), por las dos caras]
const NAT_TEX: Record<string, [string, boolean?, boolean?]> = {
  Bark_NormalTree: ['bark_tree'], Bark_DeadTree: ['bark_dead'], Leaves_NormalTree: ['leaves_tree', true], Leaves_Pine: ['leaves_pine', true], Leaves_TwistedTree: ['leaves_bush', true],
  Leaves: ['leaves', true], Flowers: ['flowers', true], Grass: ['grass', false, true], Mushrooms: ['mushrooms'], Rocks: ['rocks'],
};

export interface Part {
  geo: BufferGeometry;
  mat: Material;
}

// Atributos comprimidos (enteros normalizados) → números con decimales, para poder colocar cada pieza en su sitio
function natFloat(a: BufferAttribute): BufferAttribute {
  // (siempre una copia: luego se le aplica la colocación de su nodo, y varias piezas pueden compartir los mismos vértices
  // —las 8 rodajas de la sandía—: sin copia, cada una movía y encogía la de las demás y salía un trocito diminuto, repetido)
  if (!a.normalized && a.array instanceof Float32Array) return a.clone();
  const n = a.count, k = a.itemSize, f = new Float32Array(n * k), get = ['getX', 'getY', 'getZ', 'getW'] as const;
  const div = a.normalized ? ({ Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 } as Record<string, number>)[a.array.constructor.name] || 1 : 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) f[i * k + j] = Math.max(-1, a[get[j]](i) / div);
  return new BufferAttribute(f, k);
}

/** El cielo de día: azul arriba, claro en el horizonte, nubes blandas que pasan despacio y el resplandor del sol. Con la hora y
 * el tiempo (src/env/sky-plan.ts): sus colores, el sol, lo nublado, las estrellas de noche y el fogonazo del relámpago; con el
 * mar de nubes (`uSea`), lo de debajo del horizonte es suyo. */
function daySky(): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { time: { value: 0 }, uTop: { value: new Color(0x5294e0) }, uHor: { value: new Color(0xc7e0ee) }, uSun: { value: new Vector3(-0.5, 0.62, 0.6).normalize() }, uSunCol: { value: new Color(0xfff2dc) }, uCloud: { value: 0.4 }, uStars: { value: 0 }, uFlash: { value: 0 }, uSea: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time, uCloud, uStars, uFlash, uSea; uniform vec3 uTop, uHor, uSun, uSunCol; varying vec3 vP;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x), mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x), f.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=a*vnoise(p); p*=2.03; a*=0.5; } return v; }
void main(){
  vec3 d = normalize(vP); float h = d.y;
  if (uSea > 0.5 && h < 0.03) discard; // (el mar de nubes, debajo)
  vec3 c = mix(uHor, uTop, smoothstep(-0.02, 0.6, h));
  vec2 uv = d.xz / (max(h, 0.0) + 0.25) * 1.2 + vec2(time*0.006, time*0.002);
  float cl = smoothstep(0.75 - 0.45 * uCloud, 0.95 - 0.3 * uCloud, fbm(uv)) * smoothstep(0.0, 0.15, h);
  vec3 cloudCol = mix(vec3(1.0), uHor, 0.35) * (0.55 + 0.45 * dot(uTop + uHor, vec3(0.3)));
  c = mix(c, cloudCol, cl * (0.55 + 0.35 * uCloud));
  float s = max(dot(d, uSun), 0.0), veil = 1.0 - 0.8 * smoothstep(0.7, 1.0, uCloud);
  c += uSunCol * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.18) * veil;
  // de noche, estrellas (donde no hay nubes)
  vec2 sp = floor(d.xz / (h + 0.3) * 140.0); float st = step(0.996, hash(sp)) * smoothstep(0.05, 0.3, h) * (1.0 - cl);
  c += vec3(0.9, 0.95, 1.0) * st * uStars * (0.6 + 0.4 * sin(time * 2.0 + hash(sp) * 40.0));
  c += vec3(0.75, 0.8, 1.0) * uFlash * (0.6 + 0.4 * cl); // (el relámpago)
  gl_FragColor = vec4(c, 1.0);
}`,
  });
}

/** El mar: del turquesa de la orilla al azul profundo, con olas, brillos del sol y espuma en la orilla. */
function seaMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    fog: false,
    uniforms: { time: { value: 0 }, shore: { value: ISL_SHORE }, uStorm: { value: new Vector4() } },
    vertexShader: `uniform float time; varying vec2 vXZ; varying float vR;
void main(){ vec3 p = position; vXZ = (modelMatrix * vec4(p, 1.0)).xz; vR = length(p.xy);
  p.z += (sin(vXZ.x * 0.35 + time * 1.1) + sin(vXZ.y * 0.27 - time * 0.8)) * 0.06 * smoothstep(20.0, 40.0, vR);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float time, shore; uniform vec4 uStorm; varying vec2 vXZ; varying float vR;
void main(){
  float w = sin(vXZ.x * 1.3 + time * 1.7) * sin(vXZ.y * 1.1 - time * 1.3) + sin((vXZ.x + vXZ.y) * 2.7 + time * 2.3) * 0.4;
  vec3 c = mix(vec3(0.22, 0.78, 0.76), vec3(0.04, 0.27, 0.48), smoothstep(shore, shore + 22.0, vR));
  c += vec3(0.9, 0.95, 1.0) * smoothstep(1.1, 1.35, w) * 0.35;
  float foam = smoothstep(shore + 1.4, shore, vR) * (0.55 + 0.45 * sin(time * 1.2 + vR * 2.0));
  c = mix(c, vec3(0.95, 0.97, 0.95), clamp(foam, 0.0, 1.0) * 0.8);
  c = mix(c, vec3(0.75, 0.87, 0.92), smoothstep(45.0, 130.0, vR));
  // (en la tormenta roja, el agua la refleja)
  c = mix(c, mix(vec3(0.2, 0.03, 0.03) + vec3(0.62, 0.16, 0.12) * pow(dot(c, vec3(0.3, 0.5, 0.2)), 2.0), uStorm.rgb, smoothstep(25.0, 75.0, vR)), uStorm.a);
  gl_FragColor = vec4(c, 1.0); }`,
  });
}

/** El suelo: manchas de colores que se mezclan, con su grano (hierba o arena), en una textura que se repite. */
export function groundTexture(kind: 'nature' | 'island' | 'cliff' | 'cemetery'): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d') as CanvasRenderingContext2D, R = rng(kind === 'nature' ? 11 : kind === 'cliff' ? 29 : kind === 'cemetery' ? 37 : 17);
  if (kind === 'cemetery') {
    // (el cementerio: hierba oscura y musgosa, con calvas de tierra y hojas secas)
    x.fillStyle = '#3d4a2e';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 230; i++) {
      const rr = 6 + R() * 22, X = R() * 256, Y = R() * 256, k = R();
      x.fillStyle = k < 0.45 ? 'rgba(48,60,36,0.4)' : k < 0.75 ? 'rgba(92,74,50,0.3)' : 'rgba(150,92,40,0.22)';
      for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
        x.beginPath();
        x.arc(X + dx, Y + dy, rr, 0, TAU);
        x.fill();
      }
    }
    for (let i = 0; i < 3500; i++) {
      x.fillStyle = R() < 0.5 ? 'rgba(28,36,20,0.5)' : 'rgba(120,130,70,0.35)';
      x.fillRect(R() * 256, R() * 256, 1, 2 + R() * 2);
    }
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(40, 40);
    t.colorSpace = SRGBColorSpace;
    return t;
  }
  if (kind === 'cliff') {
    // (el risco: roca gris parda, con manchas de liquen y grano)
    x.fillStyle = '#8b857a';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 220; i++) {
      const rr = 6 + R() * 24, X = R() * 256, Y = R() * 256, k = R();
      x.fillStyle = k < 0.45 ? 'rgba(110,104,96,0.35)' : k < 0.8 ? 'rgba(160,152,140,0.3)' : 'rgba(110,130,80,0.25)';
      for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
        x.beginPath();
        x.arc(X + dx, Y + dy, rr, 0, TAU);
        x.fill();
      }
    }
    for (let i = 0; i < 3000; i++) {
      x.fillStyle = R() < 0.5 ? 'rgba(70,66,60,0.45)' : 'rgba(200,192,180,0.4)';
      x.fillRect(R() * 256, R() * 256, 1, 1);
    }
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(14, 14);
    t.colorSpace = SRGBColorSpace;
    return t;
  }
  x.fillStyle = kind === 'nature' ? '#5f8f3a' : '#d8c08a';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    const r = 6 + R() * 26, X = R() * 256, Y = R() * 256, k = R();
    x.fillStyle = kind === 'nature' ? (k < 0.45 ? 'rgba(78,124,44,0.35)' : k < 0.85 ? 'rgba(120,160,64,0.3)' : 'rgba(120,96,58,0.22)') : k < 0.5 ? 'rgba(200,170,110,0.35)' : k < 0.85 ? 'rgba(240,220,170,0.3)' : 'rgba(170,140,90,0.25)';
    for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
      x.beginPath();
      x.arc(X + dx, Y + dy, r, 0, TAU);
      x.fill();
    }
  }
  for (let i = 0; i < 4000; i++) {
    x.fillStyle = kind === 'nature' ? (R() < 0.5 ? 'rgba(40,80,24,0.5)' : 'rgba(150,190,80,0.4)') : R() < 0.5 ? 'rgba(150,120,80,0.45)' : 'rgba(255,245,210,0.5)';
    x.fillRect(R() * 256, R() * 256, 1, kind === 'nature' ? 2 + R() * 3 : 1);
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(kind === 'nature' ? 40 : 26, kind === 'nature' ? 40 : 26);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Las piezas de un kit (el bosque, la isla o las frutas), cargadas una vez y compartidas: cada modelo (nodo de primer nivel), en metros
 * y con +Y hacia arriba, con su material mate (lo usan el entorno y la Travesía). Nulo mientras carga. */
const KIT_PARTS: Record<'nature' | 'island' | 'food' | 'cemetery', Record<string, Part[]> | null> = { nature: null, island: null, food: null, cemetery: null };
export function kitParts(kind: 'nature' | 'island' | 'food' | 'cemetery'): Record<string, Part[]> | null {
  if (KIT_PARTS[kind]) return KIT_PARTS[kind];
  const gltf = AssetManager.getGLTF(kind === 'nature' ? 'nature-kit' : kind === 'food' ? 'food-kit' : kind === 'cemetery' ? 'cemetery-kit' : 'island-kit');
  if (!gltf) return null;
  const mats: Record<string, Material> = {};
  if (kind === 'nature') {
    for (const [n, [f, alpha, both]] of Object.entries(NAT_TEX)) {
      const t = AssetManager.getTexture(`nature-${f}`) as Texture | undefined;
      if (!t) return null; // (aún cargando las texturas)
      t.flipY = false;
      t.colorSpace = SRGBColorSpace;
      const m = new MeshStandardMaterial({ map: t, roughness: 1, metalness: 0, alphaTest: alpha ? 0.5 : 0, side: alpha || both ? DoubleSide : 0 });
      m.name = n;
      mats[n] = m;
    }
  }
  gltf.scene.updateMatrixWorld(true);
  const out: Record<string, Part[]> = {};
  for (const node of gltf.scene.children) {
    const parts: Part[] = [];
    node.traverse((o: Object3D) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const geo = new BufferGeometry();
      for (const a of ['position', 'normal', 'uv', 'color'] as const) if (m.geometry.attributes[a]) geo.setAttribute(a, natFloat(m.geometry.attributes[a] as BufferAttribute));
      if (m.geometry.index) geo.setIndex(m.geometry.index);
      geo.applyMatrix4(m.matrixWorld); // en metros y con +Y hacia arriba
      const src = m.material as MeshStandardMaterial, key = src.name || src.uuid;
      if (!mats[key]) {
        // mate, como pintado (sin brillos de metal)
        mats[key] = kind !== 'nature' ? new MeshStandardMaterial({ map: src.map || null, color: src.color, roughness: 0.95, metalness: 0, vertexColors: !!m.geometry.attributes.color }) : src;
      }
      parts.push({ geo, mat: mats[key] });
    });
    out[node.name] = parts;
  }
  KIT_PARTS[kind] = out;
  return out;
}

/** Un entorno ya montado: sus árboles y rocas (instancias), su suelo, su mar y lo que no se puede atravesar. */
interface Built {
  kind: SceneKind;
  plants: Group;
  ground: Mesh;
  sea: Mesh | null;
  solids: { x: number; z: number; r: number }[];
  sunYaw: number;
  /** Lo que se ha quitado de en medio de la pasarela de Arcos (`lane`) y de cuál. */
  lane?: number;
  cut?: { im: InstancedMesh; i: number; m: Matrix4 }[];
}

/** Un entorno de día: se carga la primera vez que hace falta y se pone y se quita sin rehacerlo (salvo si cambia la distancia de
 * las compuertas o la semilla). Se guardan montados los de la partida (el viaje por portales de Combate: `prepare`, en el
 * menú), para que cambiar de uno a otro en plena ronda sea solo enseñar uno y esconder otro, sin tirones. */
export class Scenery {
  readonly root = new Group();
  private kind: SceneKind | '' = '';
  /** El mar de nubes del risco y de las islas en el cielo (el de la Travesía). */
  private readonly clouds = new CloudSea();
  private readonly sky = daySky();
  private readonly sea = seaMaterial();
  private readonly blobTex = blobTexture();
  private skyMesh: Mesh;
  /** Los montados (por su clave: sitio, compuertas, foto y semilla) y el que se ve. */
  private readonly built = new Map<string, Built>();
  private cur: Built | null = null;
  /** Lo que comparten los montados (compuertas, foto y semilla): si cambia, se tiran los de antes. */
  private builtTail = '';
  private readonly foot = new Map<string, number>();
  private savedFog: { color: Color; density: number } | null = null;
  private birdT = 3;
  /** Los círculos de lo que no se puede atravesar (troncos, rocas, arbustos), para quien los quiera. */
  solids: { x: number; z: number; r: number }[] = [];

  constructor(private readonly scene: { fog: unknown }) {
    this.skyMesh = new Mesh(new SphereGeometry(85, 32, 16), this.sky);
    this.skyMesh.renderOrder = -10;
    this.skyMesh.userData.noInk = true;
    this.root.add(this.skyMesh, this.clouds.mesh);
    this.root.visible = false;
  }

  // ---------------------------------------------------------------- cargar los modelos
  private load(kind: SceneKind): Record<string, Part[]> | null {
    if (kind === 'nature' || kind === 'island') return kitParts(kind);
    // (el cementerio: su kit de KayKit y la hierba del bosque)
    if (kind === 'cemetery') {
      const c = kitParts('cemetery'), n = kitParts('nature');
      return c && n ? { ...n, ...c } : null;
    }
    // (los mundos de la Travesía usan los dos kits: los nombres no se repiten)
    const n = kitParts('nature'), i = kitParts('island');
    return n && i ? { ...n, ...i } : null;
  }
  private models(kind: SceneKind, P: Record<string, Part[]>): Models {
    const foot = (n: string): number => {
      const k = `${kind}:${n}`, hit = this.foot.get(k);
      if (hit !== undefined) return hit;
      let m = 0;
      const tree = /Tree|Pine|Palm/.test(n), lim = /Palm/.test(n) ? 0.5 : 0.8;
      for (const p of P[n] || []) {
        if (/Tree|Pine/.test(n) && !/Bark/.test(p.mat.name || '')) continue;
        const a = p.geo.attributes.position;
        for (let i = 0; i < a.count; i++) if (a.getY(i) < lim) m = Math.max(m, Math.hypot(a.getX(i), a.getZ(i)));
      }
      const v = (tree && /Palm/.test(n) ? Math.min(m, 0.45) : m * 0.85) || 0.4;
      this.foot.set(k, v);
      return v;
    };
    const rad = (n: string): number => {
      const k = `r:${kind}:${n}`, hit = this.foot.get(k);
      if (hit !== undefined) return hit;
      let m = 0;
      for (const p of P[n] || []) {
        const a = p.geo.attributes.position;
        for (let i = 0; i < a.count; i++) m = Math.max(m, Math.hypot(a.getX(i), a.getZ(i)));
      }
      this.foot.set(k, m || 1);
      return m || 1;
    };
    const top = (n: string): number => {
      const k = `t:${kind}:${n}`, hit = this.foot.get(k);
      if (hit !== undefined) return hit;
      let m = 0;
      for (const p of P[n] || []) {
        const a = p.geo.attributes.position;
        for (let i = 0; i < a.count; i++) m = Math.max(m, a.getY(i));
      }
      this.foot.set(k, m || 1);
      return m || 1;
    };
    return { has: (n) => !!P[n], foot, rad, top };
  }

  // ---------------------------------------------------------------- poner y quitar
  /** Tira un entorno montado (sus instancias y su suelo; los modelos y sus materiales, compartidos, se quedan). */
  private drop(b: Built): void {
    for (const c of [...b.plants.children]) (c as InstancedMesh).dispose?.();
    this.root.remove(b.plants, b.ground);
    b.ground.geometry.dispose();
    const gm = b.ground.material as MeshStandardMaterial;
    gm.map?.dispose();
    gm.dispose();
    if (b.sea) {
      this.root.remove(b.sea);
      b.sea.geometry.dispose();
    }
  }

  /** Lo monta (escondido) si aún no lo está; null si sus modelos aún cargan. */
  private build(kind: SceneKind, D: number, op: boolean, gates: Gate[], seed: number): Built | null {
    const tail = `${D.toFixed(2)}:${op ? 'p' : ''}:${seed}`, key = `${kind}:${tail}`;
    const have = this.built.get(key);
    if (have) return have;
    const P = this.load(kind);
    if (!P) return null;
    // (otras compuertas, otra foto u otra semilla: los de antes ya no sirven)
    if (tail !== this.builtTail) {
      for (const b of this.built.values()) this.drop(b);
      this.built.clear();
      this.cur = null;
      this.builtTail = tail;
    }
    // (con la semilla de la partida, otro reparto cada vez; 0, el de siempre)
    const M = this.models(kind, P), L = kind === 'nature' ? natureLayout(D, op, gates, M, seed) : kind === 'island' ? islandLayout(D, gates, M, seed) : kind === 'cliff' ? cliffLayout(D, gates, M, seed) : kind === 'sky' ? skyLayout(D, gates, M, seed) : kind === 'cemetery' ? cemeteryLayout(D, gates, M, seed) : villageLayout(D, gates, M, seed);
    const plants = new Group();
    // (junto a cada compuerta, adornos del kit del sitio: src/env/gate-look.ts)
    this.place(P, [...L.puts, ...gateDecoPuts(kind, gates, M.has)], plants, kind);
    const [ground, sea] = this.makeGround(kind, seed);
    plants.visible = ground.visible = false;
    if (sea) sea.visible = false;
    this.root.add(plants, ground);
    if (sea) this.root.add(sea);
    const b: Built = { kind, plants, ground, sea, solids: L.solids, sunYaw: seed ? ((seed % 360) * Math.PI) / 180 : 0 };
    this.built.set(key, b);
    return b;
  }

  /** Lo deja montado para luego, sin enseñarlo (el viaje por portales, en el menú: uno cada vez). Devuelve si ya lo está. */
  prepare(kind: SceneKind, D: number, op: boolean, gates: Gate[], seed = 0): boolean {
    return !!this.build(kind, D, op, gates, seed);
  }

  /** Lo pone (si ya cargó): `D`, la distancia de las compuertas; `op`, con fondo realista (bosque); `gates`, dónde están. Devuelve si ya se ve. */
  show(kind: SceneKind, D: number, op: boolean, gates: Gate[], seed = 0): boolean {
    this.skyMesh.visible = !op; // (con la foto de fondo, sin el cielo dibujado)
    const b = this.build(kind, D, op, gates, seed);
    if (!b) return false;
    if (b !== this.cur) {
      if (this.cur) {
        this.cur.plants.visible = this.cur.ground.visible = false;
        if (this.cur.sea) this.cur.sea.visible = false;
      }
      this.cur = b;
      this.kind = kind;
      this.solids = b.solids;
      this.sunYaw = b.sunYaw;
      b.ground.visible = true;
      if (b.sea) b.sea.visible = true;
      b.plants.visible = !this.liteOn;
    }
    if (!this.root.visible) {
      this.root.visible = true;
      const sc = this.scene as { fog: FogExp2 | null };
      if (sc.fog) this.savedFog = { color: sc.fog.color.clone(), density: sc.fog.density };
    }
    // la niebla clara de cada sitio
    const sc = this.scene as { fog: FogExp2 | null };
    if (sc.fog && !this.looked) {
      sc.fog.color.setHex(kind === 'island' ? 0xbfe2ee : kind === 'cliff' ? 0xc9d6e2 : kind === 'sky' ? 0xd8dfee : kind === 'cemetery' ? 0x1b2430 : 0xc4dcea);
      sc.fog.density = this.fogBase();
    }
    return true;
  }

  /** La niebla de cada sitio (la del mar de nubes, más ligera: se ve lejos). */
  fogBase(): number {
    const k = this.kind;
    return k === 'island' ? 0.009 : k === 'cliff' || k === 'sky' ? 0.007 : k === 'cemetery' ? 0.022 : 0.014;
  }

  /** ¿Está puesta la hora y el tiempo de la oleada? (entonces la niebla la pone ella) */
  private looked = false;
  private readonly sunDir = new Vector3();
  /** Hacia dónde sale el sol (rad; cada partida, otro con la semilla). */
  private sunYaw = 0;

  /** La hora y el tiempo (src/env/sky-plan.ts): el cielo y la niebla; `flash`, el relámpago (0 a 1). null: el de siempre. */
  setLook(L: SkyLook | null, flash: number): void {
    const u = this.sky.uniforms, sc = this.scene as { fog: FogExp2 | null };
    this.looked = !!L;
    if (!L) {
      (u.uTop.value as Color).setHex(0x5294e0);
      (u.uHor.value as Color).setHex(0xc7e0ee);
      (u.uSunCol.value as Color).setHex(0xfff2dc);
      (u.uSun.value as Vector3).set(-0.5, 0.62, 0.6).normalize();
      u.uCloud.value = 0.4;
      u.uStars.value = 0;
      u.uFlash.value = 0;
      return;
    }
    (u.uTop.value as Color).setHex(L.top);
    (u.uHor.value as Color).setHex(L.hor);
    (u.uSunCol.value as Color).setHex(L.sun);
    // (el sol, bajo al alba y al ocaso; de noche, la luna)
    (u.uSun.value as Vector3).copy(this.sunDir.set(-0.5, Math.max(0.02, L.sunY) * 1.2, 0.6).normalize().applyAxisAngle(UP, this.sunYaw));
    u.uCloud.value = L.cloud;
    u.uStars.value = L.stars;
    u.uFlash.value = flash;
    if (sc.fog && this.root.visible) {
      sc.fog.color.setHex(L.fog);
      sc.fog.density = this.fogBase() * L.fogK;
    }
  }

  private place(P: Record<string, Part[]>, puts: Put[], plants: Group, kind: SceneKind): void {
    const by = new Map<string, Matrix4[]>(), q = new Quaternion(), p = new Vector3(), s = new Vector3();
    for (const u of puts) {
      const m = new Matrix4().compose(p.set(u.x, u.y, u.z), q.setFromAxisAngle(UP, u.ry), s.setScalar(u.s));
      const l = by.get(u.n);
      if (l) l.push(m);
      else by.set(u.n, [m]);
    }
    for (const [n, list] of by)
      for (const part of P[n]) {
        const im = new InstancedMesh(part.geo, part.mat, list.length);
        list.forEach((m, i) => im.setMatrixAt(i, m));
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        im.castShadow = !/Ship|Cliff/.test(n);
        im.receiveShadow = true;
        plants.add(im);
      }
    // las sombras de contacto (como en la Travesía): una suave bajo cada árbol, arbusto y roca, que las sombras de verdad solo
    // llegan a lo de cerca y, sin ellas, lo de alrededor parecía flotar sobre la hierba
    const sh = puts.filter((u) => shadeR(u.n) > 0);
    if (sh.length) {
      const bg = new PlaneGeometry(1, 1);
      bg.rotateX(-Math.PI / 2);
      const im = new InstancedMesh(bg, new MeshBasicMaterial({ color: kind === 'island' ? 0x2e2008 : kind === 'cemetery' ? 0x050604 : 0x0a1004, map: this.blobTex, transparent: true, opacity: kind === 'cemetery' ? 0.6 : 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), sh.length);
      sh.forEach((u, i) => {
        const w = 2 * shadeR(u.n) * u.s;
        im.setMatrixAt(i, new Matrix4().compose(p.set(u.x, u.y + 0.03, u.z), q.identity(), s.set(w, 1, w)));
      });
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.renderOrder = -1;
      im.userData.noInk = true;
      plants.add(im);
    }
  }

  /** El suelo de cada sitio (hierba, arena o roca; en el risco y la isla del cielo, hasta el borde, y más allá el vacío) y, en
   * la isla, el mar. */
  private makeGround(kind: SceneKind, seed = 0): [Mesh, Mesh | null] {
    const hilly = (kind === 'nature' || kind === 'village') && seed !== 0;
    const tex = kind === 'island' ? 'island' : kind === 'cliff' ? 'cliff' : kind === 'cemetery' ? 'cemetery' : 'nature', rad = kind === 'nature' || kind === 'village' || kind === 'cemetery' ? 70 : kind === 'cliff' ? CLIFF_EDGE : kind === 'sky' ? SKY_EDGE : 30;
    // (con desniveles: un anillo con muchas vueltas, cada punto a la altura del terreno; llano donde se juega)
    let geo: BufferGeometry = new CircleGeometry(rad, 72);
    if (hilly) {
      geo = new RingGeometry(0, rad, 96, 40);
      const a = geo.attributes.position;
      for (let i = 0; i < a.count; i++) a.setZ(i, hillH(a.getX(i), -a.getY(i), seed));
      geo.computeVertexNormals();
    }
    const gm = new MeshStandardMaterial({ map: groundTexture(tex), roughness: 1, metalness: 0 });
    // (la hierba, como la de la Travesía: menos chillona y con manchas grandes más verdes y más secas, que no se repiten)
    if (tex === 'nature') groundLook(gm, false);
    const ground = new Mesh(geo, gm);
    if (kind === 'cliff' || kind === 'sky') (ground.material as MeshStandardMaterial).map!.repeat.set((2 * rad) / 3.5, (2 * rad) / 3.5); // (cada baldosa, unos 3,5 m)
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.005;
    ground.receiveShadow = true;
    ground.userData.noInk = true;
    let sea: Mesh | null = null;
    if (kind === 'island') {
      sea = new Mesh(new RingGeometry(ISL_SHORE - 1.5, 140, 96, 8), this.sea);
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = 0.01;
      sea.userData.noInk = true;
    }
    return [ground, sea];
  }

  /** En Arcos (`on`), la hierba, las flores y los adornos que caen en la pasarela (con las compuertas a `D` m y los inclinados de
   * `tiltW` cm) se quitan de en medio: la cinta los atravesaba. Sin rehacer el entorno: cada copia de más se encoge a nada, y se
   * guarda cómo estaba para devolverla. */
  lane(on: boolean, D: number, tiltW: number): void {
    const b = this.cur, key = on ? Math.round(D * 100) * 1000 + tiltW : 0;
    if (!b || (b.lane ?? 0) === key) return;
    b.lane = key;
    for (const c of b.cut ?? []) {
      c.im.setMatrixAt(c.i, c.m);
      c.im.instanceMatrix.needsUpdate = true;
    }
    b.cut = [];
    if (!on) return;
    const S = trackSize(D, tiltW), m = new Matrix4(), none = new Matrix4().makeScale(0, 0, 0);
    for (const o of b.plants.children) {
      const im = o as InstancedMesh;
      if (!im.isInstancedMesh) continue;
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m);
        if (!onTrack(m.elements[12], m.elements[14], S, 0.25)) continue;
        b.cut.push({ im, i, m: m.clone() });
        im.setMatrixAt(i, none);
        im.instanceMatrix.needsUpdate = true;
      }
    }
  }

  /** Lo quita (vuelve la fortaleza) y deja la niebla como estaba. */
  hide(): void {
    if (!this.root.visible) return;
    this.root.visible = false;
    const sc = this.scene as { fog: FogExp2 | null };
    if (sc.fog && this.savedFog) {
      sc.fog.color.copy(this.savedFog.color);
      sc.fog.density = this.savedFog.density;
    }
  }
  /** La tormenta roja de la fiebre (src/env/storm.ts): el mar y el mar de nubes la reflejan (`fog`, su niebla en pantalla, 0 a 1) y,
   * entera (`k` = 1), el cielo de siempre no se pinta: lo tapa. */
  storm(k: number, fog: { r: number; g: number; b: number }): void {
    (this.sea.uniforms.uStorm.value as Vector4).set(fog.r, fog.g, fog.b, k);
    this.clouds.storm(fog, k);
    this.skyMesh.visible = k < 0.995;
  }
  /** Con un menú abierto en las gafas: sin árboles, rocas ni plantas (el suelo y el cielo se quedan). */
  lite(on: boolean): void {
    this.liteOn = on;
    if (this.cur && this.cur.plants.visible === on) this.cur.plants.visible = !on;
  }
  private liteOn = false;
  get visible(): boolean {
    return this.root.visible;
  }

  /** Cada fotograma: el cielo y el mar se mueven (el cielo, siempre centrado en ti) y, de vez en cuando, canta un pájaro o grita una gaviota. */
  update(dt: number, t: number, head: Vector3, bird: (at: Vector3, island: boolean, night: boolean) => void): void {
    if (!this.root.visible) return;
    this.sky.uniforms.time.value = t % 600;
    this.sea.uniforms.time.value = t % 600;
    // el mar de nubes, en el risco y las islas (y el cielo deja ver lo de debajo del horizonte)
    const cloudy = this.kind === 'cliff' || this.kind === 'sky';
    this.sky.uniforms.uSea.value = cloudy ? 1 : 0;
    this.clouds.update(cloudy, t, (this.scene as { fog: FogExp2 | null }).fog?.color.getHex() ?? 0xc8d6e4);
    this.skyMesh.position.set(head.x, 0, head.z);
    this.birdT -= dt;
    if (this.birdT <= 0) {
      const isl = this.kind === 'island', a = TAU * Math.random(), r = isl ? 12 + Math.random() * 18 : 8 + Math.random() * 10;
      this.birdT = isl ? 3 + Math.random() * 6 : 2.5 + Math.random() * 4.5;
      bird(new Vector3(Math.sin(a) * r, (isl ? 5 : 3) + Math.random() * (isl ? 7 : 4), -Math.cos(a) * r), isl, this.kind === 'cemetery');
    }
  }
}
