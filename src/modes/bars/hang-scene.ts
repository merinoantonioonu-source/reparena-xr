/**
 * Lo que hay debajo (y alrededor) de quien cuelga de la barra de puerta: el charco oscuro con cinco tentáculos que se mecen y se
 * lanzan a tus pies (y te agarran si caes; el agua, src/modes/bars/pit-look.ts), el remolino que se abre al colgarte y se cierra
 * según aguantas (si te sueltas, te engulle) y, colgado, el bosque de noche que tapa la arena (src/modes/bars/grove-look.ts; también
 * es el sitio del taichí de Flow). Es solo lo que se ve y se oye: cuándo cuelga, cuánto ha aguantado y si te soltaste lo dicen el
 * detector y el sistema de Barras, que llaman aquí.
 */
import {
  AdditiveBlending, AnimationMixer, AssetManager, BufferGeometry, CircleGeometry, Color, DoubleSide, FogExp2, Float32BufferAttribute, Group, LoopOnce, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import type { AnimationAction, AnimationClip, Object3D, SkinnedMesh } from '@iwsdk/core';
import { loopSound, SND, type SoundLoop } from '../../audio/sound.js';
import { GAME, LITE, VIEW } from '../../core/state.js';
import { on as setOn, str } from '../../core/values.js';
import { haptic } from '../../input/hand-system.js';
import { GROVE_DIR } from '../../style/daylight.js';
import { FUNNEL, funnelY } from './grove.js';
import { Grove, GROVE_FOG } from './grove-look.js';
import { PIT, PitLook, tentAt } from './pit-look.js';

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (t: number): number => t * t * (3 - 2 * t);
const rnd = Math.random;
const rand = (a: number, b: number): number => a + rnd() * (b - a);
const wrapAng = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const noInk = <T extends Object3D>(o: T): T => {
  o.userData.noInk = true;
  return o;
};

// ---------------------------------------------------------------------------------------------- el remolino
const VX_RMIN = FUNNEL.rmin, VX_R0 = FUNNEL.r0, funY = funnelY;
function funnelGeo(seg = 56, rings = 24): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const v = j / rings, r = 1 + (VX_RMIN - 1) * Math.pow(v, 0.6), y = funY(r);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * TAU;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uv.push(i / seg, v);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const A = j * (seg + 1) + i, B = A + seg + 1;
    idx.push(A, B, A + 1, B, B + 1, A + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
// estrías magenta en espiral que giran y fluyen hacia dentro, más claras cuanto más hondo, hasta un núcleo blanco; en la boca, la tierra
// del borde, que se deshace hacia dentro
const SWIRL = `
float vxHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vxNoise(vec2 p, float P) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float i1 = mod(i.x + 1.0, P); i.x = mod(i.x, P);
  return mix(mix(vxHash(i), vxHash(vec2(i1, i.y)), f.x), mix(vxHash(vec2(i.x, i.y + 1.0)), vxHash(vec2(i1, i.y + 1.0)), f.x), f.y); }
vec3 swirl(float a, float z, float t, float spin, float flow) {
  float s = a + z * 2.2 - t * spin, u = s / 6.2831853, w = z * 8.0 - t * flow;
  float n = 0.5 * vxNoise(vec2(u * 5.0, w), 5.0) + 0.3 * vxNoise(vec2(u * 9.0, w * 2.1 + 3.0), 9.0) + 0.2 * vxNoise(vec2(u * 16.0, w * 4.3 + 7.0), 16.0);
  float b = n * 0.8 + (0.5 + 0.5 * sin(2.0 * s)) * 0.2;
  vec3 c = mix(vec3(0.2, 0.03, 0.11), vec3(0.62, 0.09, 0.33), smoothstep(0.25, 0.75, b));
  return c + vec3(0.9, 0.5, 0.7) * pow(smoothstep(0.55, 0.95, n), 2.0) * 0.8;
}`;
function vortexMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSpin: { value: 1.6 }, uFlow: { value: 1.5 } },
    side: DoubleSide,
    vertexShader: 'varying vec2 vUv; varying float vR; void main(){ vUv = uv; vR = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uSpin; uniform float uFlow; varying vec2 vUv; varying float vR;${SWIRL}
void main() {
  float d = vUv.y;
  vec3 c = swirl(vUv.x * 6.2831853, -log(max(vR, 0.02)), uTime, uSpin, uFlow);
  c *= 0.75 + 0.55 * smoothstep(0.0, 0.9, d);
  c += vec3(0.95, 0.35, 0.65) * pow(d, 3.0) * 0.4;
  c = mix(c, vec3(1.0, 0.9, 0.96), smoothstep(0.72, 1.0, d) * 0.95);
  float bite = vxNoise(vec2(vUv.x * 40.0, vR * 9.0 - uTime * 0.25), 40.0);
  c = mix(vec3(0.075, 0.056, 0.042) * (0.55 + 0.9 * bite), c, smoothstep(0.015, 0.16, d + 0.07 * (bite - 0.5)));
  gl_FragColor = vec4(c, 1.0);
}`,
  });
}

interface Tent {
  root: Group;
  mixer: AnimationMixer;
  idle: AnimationAction | null;
  hit: AnimationAction | null;
  hitT: number;
  hitDur: number;
  k: number;
  ts: number;
  a: number;
  s: number;
  clips: Record<string, AnimationClip>;
}

const TENT_K = 0.062;

/** Lo que se ve alrededor del que cuelga de la barra de puerta. */
export class HangScene {
  private readonly pool = new Group();
  private readonly pit = new PitLook();
  private readonly grove = new Grove();
  private readonly vortex = new Group();
  private readonly vxBody = new Group();
  private readonly tents: Tent[] = [];
  private tentBuilt = false;
  private readonly vxMat = vortexMaterial();
  private vxHalo!: MeshBasicMaterial;
  private vxCore!: Mesh;
  private R = 0;
  private engulfT = 0;
  private lungeT = 5;
  private grabT = 0;
  private excite = 0;
  private buzzT = 0;
  forestOn = false;
  private savedFog: { color: Color; density: number } | null = null;
  private readonly tmp = new Vector3();
  private readonly feet = new Vector3();
  /** Lo que se esconde mientras es de noche en el bosque (la arena de siempre). */
  private hidden: Object3D[] = [];
  /** Cómo encontrar esos objetos (la escena los carga después de arrancar los sistemas) y, de ellos, el aro de tu sitio. */
  arenaOf: () => Object3D[] = () => [];
  padOf: () => Object3D | null = () => null;

  constructor(private readonly root: Group, private readonly scene: { fog: unknown }) {
    root.add(this.pool, this.grove.root, this.vortex);
    this.pool.visible = this.vortex.visible = false;
    this.pool.add(this.pit.mesh);
    // el remolino
    this.vxBody.add(noInk(new Mesh(funnelGeo(), this.vxMat)));
    this.vxCore = noInk(new Mesh(new CircleGeometry(VX_RMIN, 24), new MeshBasicMaterial({ color: 0xfff0f8, toneMapped: false })));
    this.vxCore.rotation.x = -Math.PI / 2;
    this.vxCore.position.y = funY(VX_RMIN);
    this.vxBody.add(this.vxCore);
    this.vxHalo = new MeshBasicMaterial({ color: 0xffa8d8, transparent: true, opacity: 0.6, depthWrite: false, blending: AdditiveBlending, toneMapped: false, side: DoubleSide });
    const halo = noInk(new Mesh(new PlaneGeometry(0.7, 0.7), this.vxHalo));
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = funY(VX_RMIN) + 0.08;
    this.vxBody.add(halo);
    this.vortex.add(this.vxBody);
  }

  // ---------------------------------------------------------------- el bosque

  /** El bosque de la próxima ronda (su semilla: 0, siempre el mismo) y si el de ahora ya se ha jugado. */
  private seed = 0;
  private used = false;
  /** ¿Está ya puesto en su sitio? (colgado, con la barra; no la sigue si apenas se mueve) */
  private placed = false;

  /** Cada fotograma con el bosque a la vista o por venir (colgado o en el taichí): en el menú se hace, a trozos, el de la ronda siguiente
   * —con «Entorno distinto en cada partida», otro cada vez— y se cambia al empezarla, con todo en negro. Si en el menú no dio tiempo,
   * se acaba mientras no se ve (con la carátula del duelo o, para colgarse, hasta que te cuelgas). */
  private stage(): void {
    const playing = GAME.phase === 'playing';
    if (!playing) {
      if (!setOn('envVary')) this.seed = 0;
      else if (!this.seed || this.used) this.seed = 1 + Math.floor(rnd() * 999983);
      this.used = false;
      this.late = true;
    } else this.used = true;
    const unseen = VIEW.duel || !this.forestOn;
    if ((!playing || (this.late && unseen)) && this.grove.prepare(this.seed, str('board') === 'gate') && playing) {
      this.grove.take();
      this.late = false;
      this.dip = 3;
    }
    // (colgado, aparece en plena ronda: antes se pinta un par de fotogramas encogido en un punto, y sus mallas y sus dibujos quedan
    // ya subidos)
    const early = this.dip > 0 && !this.forestOn;
    if (this.dip > 0) this.dip--;
    this.grove.root.scale.setScalar(early ? 1e-4 : 1);
    this.grove.root.visible = early || this.forestOn;
  }
  /** ¿Falta poner el bosque de esta ronda? Y los fotogramas que quedan de pintarlo encogido. */
  private late = false;
  private dip = 0;

  /** Entra o sale de la noche: esconde la arena (`pad`: también el aro de tu sitio) y pone la bruma del bosque; al salir, como estaba. */
  private setForest(on: boolean, pad = false): void {
    if (on && !this.forestOn && !this.grove.ready && !(GAME.phase === 'playing' && this.grove.ensure(this.seed, str('board') === 'gate'))) on = false; // (en el menú, cuando esté hecho)
    if (on === this.forestOn) return;
    this.forestOn = on;
    this.placed = false;
    const sc = this.scene as unknown as { fog: FogExp2 | null; background: unknown };
    if (on) {
      if (sc.fog) this.savedFog = { color: sc.fog.color.clone(), density: sc.fog.density };
      this.hidden = this.arenaOf().filter((o) => pad || o !== this.padOf());
    } else if (sc.fog && this.savedFog) {
      sc.fog.color.copy(this.savedFog.color);
      sc.fog.density = this.savedFog.density;
    }
    this.grove.root.visible = on;
    this.grove.root.scale.setScalar(1);
    for (const o of this.hidden) o.visible = !on;
  }
  /** La bruma del bosque y su paso: `dt`, lo que ha pasado (s); la boca del remolino (en la sala, m; `R` 0, cerrada). */
  private stepForest(dt: number, how: keyof typeof GROVE_FOG, x = 0, z = 0, R = 0): void {
    const fog = (this.scene as unknown as { fog: FogExp2 | null }).fog;
    if (fog) {
      fog.color.setHex(GROVE_FOG[how].c);
      fog.density = GROVE_FOG[how].d;
    }
    this.grove.lite(LITE.on);
    this.grove.step(dt, fog?.color ?? null, x, z, R);
  }
  /** De dónde viene la luz de la luna en la sala (el claro gira con la barra). */
  moonDir(out: Vector3): void {
    const y = this.grove.root.rotation.y, c = Math.cos(y), s = Math.sin(y);
    out.set(GROVE_DIR[0] * c + GROVE_DIR[2] * s, GROVE_DIR[1], -GROVE_DIR[0] * s + GROVE_DIR[2] * c).normalize();
  }
  /**
   * El bosque de noche sin la barra (el taichí de Flow; pedido del usuario: «el bosque de barra colgado, algo nemoroso que
   * incite a la relajación»): solo el bosque, su cielo con luna y su niebla, con el suelo entero y centrado donde estás (`x`,
   * `z`). Lo llama el sistema de Barras por FlowSystem (fuera de Barras, su `update` no corre y no lo apaga).
   */
  calm(on: boolean, t: number, x: number, z: number): void {
    if (on) this.stage();
    this.setForest(on);
    this.pool.visible = this.vortex.visible = false;
    const dt = t - this.calmT;
    this.calmT = t;
    if (!this.forestOn) return;
    this.grove.place(x, z, 0);
    this.stepForest(dt > 0 && dt < 0.25 ? dt : 0, 'calm');
  }
  private calmT = 0;

  // ---------------------------------------------------------------- el charco y los tentáculos

  private ensureTentacles(): void {
    if (this.tentBuilt) return;
    const probe = AssetManager.getGLTF('tentacle');
    if (!probe) return;
    this.tentBuilt = true;
    for (let i = 0; i < PIT.n; i++) {
      const g = AssetManager.getGLTF('tentacle');
      if (!g) continue;
      const root = new Group(), model = g.scene, mixer = new AnimationMixer(model), clips: Record<string, AnimationClip> = {};
      for (const c of g.animations) clips[c.name.replace('Tentacle_', '')] = c;
      model.traverse((m) => {
        const s = m as SkinnedMesh;
        if (s.isMesh) {
          s.frustumCulled = false; // (se doblan mucho fuera de su caja)
          const mat = s.material as MeshStandardMaterial;
          if (mat && 'roughness' in mat) mat.roughness = 0.4;
        }
      });
      root.add(model);
      const idle = clips.Idle ? mixer.clipAction(clips.Idle) : null;
      const T: Tent = { root, mixer, idle, hit: null, hitT: 0, hitDur: 0, k: 0, ts: rand(0.8, 1.2), a: tentAt(i), s: rand(0.8, 1.15), clips };
      if (idle) {
        idle.time = rand(0, clips.Idle.duration);
        idle.play();
      }
      this.pool.add(root);
      this.tents.push(T);
    }
  }
  private tentHit(T: Tent, name: string, ts = 1): void {
    const clip = T.clips[name];
    if (!clip) return;
    T.hit?.stop();
    const A = T.mixer.clipAction(clip);
    A.reset();
    A.setLoop(LoopOnce, 1);
    A.clampWhenFinished = true;
    A.timeScale = ts;
    A.fadeIn(0.12).play();
    T.idle?.fadeOut(0.12);
    T.hit = A;
    T.hitT = 0;
    T.hitDur = clip.duration;
  }
  /** Un tentáculo se lanza a por tus pies (cada tanto, mientras cuelgas). */
  private lunge(): void {
    const free = this.tents.filter((t) => !t.hit);
    if (!free.length) return;
    const T = free[Math.floor(rnd() * free.length)];
    this.tentHit(T, rnd() < 0.5 ? 'Poke' : 'Attack');
    SND.tentacle(T.root.getWorldPosition(this.tmp));
  }
  /** Te soltaste de la barra de puerta: todos te agarran y se excitan. */
  grab(at: Vector3): void {
    this.grabT = 1.6;
    this.excite = 6;
    SND.horror(at);
    for (const T of this.tents) this.tentHit(T, 'Attack2', rand(1, 1.3));
  }
  /** Te soltaste con el remolino abierto: te traga. */
  engulf(at: Vector3): void {
    this.engulfT = 1.4;
    SND.engulf(at);
    haptic('left', 1, 350);
    haptic('right', 1, 350);
  }

  // ---------------------------------------------------------------- cada fotograma

  /**
   * `door`: la barra de puerta con el modo Barras en marcha; `hang`: colgado; `pit`: 'pool' o 'vortex' (colgado);
   * `mounting`: colgándose; `playing`: oleada en marcha; `frac`: lo aguantado de la oleada (0 a 1); `x`, `z`, `yaw`: dónde está la
   * barra; `face`: hacia dónde miras colgado;
   * `feet`: dónde pisas, en la barra. Devuelve si el remolino acaba de cerrarse del todo (para avisar).
   */
  update(dt: number, t: number, s: { door: boolean; hang: boolean; pit: string; mounting: boolean; playing: boolean; frac: number; x: number; z: number; yaw: number; face: number; px: number; pz: number; paused: boolean }): void {
    if (s.paused) {
      if (this.forestOn) this.grove.lite(LITE.on); // (con el menú de la pausa abierto, sin árboles)
      return;
    }
    const vortexOn = s.door && s.hang && s.pit === 'vortex', poolOn = s.door && !vortexOn;
    if (GAME.phase !== 'playing') this.ensureTentacles(); // (en el menú: hechos al colgarte, los cinco de golpe, la imagen se paraba)
    if (s.hang) this.stage();
    this.setForest(s.door && s.hang, true); // (el aro de tu sitio, tampoco: tu sitio es la barra, y flotaba sobre el remolino)
    // (el claro, alrededor de la barra y de cara a donde miras colgado; si solo se ajusta un poco, no se mueve)
    if (this.forestOn) {
      const P = this.grove.root;
      if (!this.placed || Math.hypot(s.x - P.position.x, s.z - P.position.z) > 0.6 || Math.abs(wrapAng(s.face - P.rotation.y)) > 0.44) this.grove.place(s.x, s.z, s.face);
      this.placed = true;
    }
    // ---- el charco
    this.pool.visible = poolOn;
    if (poolOn) {
      this.ensureTentacles();
      this.pool.position.set(s.x, 0, s.z);
      this.pool.rotation.y = s.yaw;
      this.pit.step(t, 0.35 + 0.2 * Math.sin(t * 2.3) + this.grabT * 0.3, (this.scene as { fog: FogExp2 | null }).fog?.color ?? null);
      this.excite = Math.max(0, this.excite - dt);
      const ex = Math.min(1, this.excite / 3);
      if (s.playing || ex > 0) {
        this.lungeT -= dt * (1 + 3 * ex);
        if (this.lungeT <= 0) {
          this.lungeT = s.hang ? rand(2.5, 6) : rand(5, 11);
          this.lunge();
        }
      }
      if (this.grabT > 0) this.grabT = Math.max(0, this.grabT - dt);
      // tus pies, en las coordenadas del charco
      const c = Math.cos(s.yaw), sn = Math.sin(s.yaw), dx = s.px - s.x, dz = s.pz - s.z;
      this.feet.set(dx * c - dz * sn, 0, dx * sn + dz * c);
      for (const T of this.tents) {
        const a = T.a, r = PIT.r * PIT.base;
        T.root.position.set(Math.cos(a) * r, -PIT.sunk * T.root.scale.x, Math.sin(a) * r);
        if (T.hit) {
          T.hitT += dt * T.hit.timeScale;
          if (T.hitT >= T.hitDur - 0.15) {
            T.hit.fadeOut(0.2);
            if (T.idle) {
              T.idle.enabled = true;
              T.idle.fadeIn(0.2).play();
            }
            T.hit = null;
          }
        }
        T.k += ((T.hit ? 1 : 0) - T.k) * Math.min(1, dt * 8);
        const k = smooth(T.k);
        if (T.idle) T.idle.timeScale = T.ts * (1 + 2.2 * ex);
        // al lanzarse, hacia tus pies y lo bastante largo para llegar
        const P = T.root.position, fx = this.feet.x - P.x, fz = this.feet.z - P.z, rest = Math.atan2(-P.x, -P.z), base = TENT_K * T.s;
        T.root.rotation.y = rest + wrapAng(Math.atan2(fx, fz) - rest) * k;
        T.root.scale.setScalar(base + (clamp(Math.hypot(fx, fz) / 8, base, base * 1.6) - base) * k);
        T.mixer.update(dt);
      }
    }
    // ---- el remolino: abierto mientras te cuelgas; colgado, se cierra con lo que aguantas
    const target = !vortexOn ? 0 : s.mounting ? 1 : s.playing ? clamp(1 - s.frac, 0, 1) : 0, was = this.R;
    this.R += (target - this.R) * Math.min(1, dt * (s.playing ? 8 : 2.5));
    if (vortexOn && was > 0.04 && this.R <= 0.04 && !s.mounting) {
      SND.vortexClose(this.tmp.set(s.x, 0.05, s.z));
      haptic('left', 0.5, 80);
      haptic('right', 0.5, 80);
    }
    this.vortex.visible = vortexOn && this.R > 0.01;
    // (lo que chupa: más fuerte y más grave cuanto más abierto; al cerrarse, se apaga)
    if (vortexOn && this.R > 0.04) {
      this.suck ??= loopSound('remolino', 0.1);
      this.suck?.set(this.tmp.set(s.x, 0.1, s.z));
      this.suck?.mix(0.25 + 0.75 * this.R, 1.18 - 0.2 * this.R);
    } else this.hush();
    if (this.engulfT > 0) this.engulfT -= dt;
    if (this.vortex.visible) {
      const R = VX_R0 * this.R;
      this.vortex.position.set(s.x, 0, s.z);
      this.vortex.rotation.y = s.yaw;
      this.vxBody.scale.setScalar(R);
      this.vxMat.uniforms.uTime.value = t % 600;
      this.vxMat.uniforms.uSpin.value = 1.6 + (1 - this.R) * 2 + (this.engulfT > 0 ? 4 : 0);
      this.vxMat.uniforms.uFlow.value = 1.5 + (1 - this.R);
      this.vxHalo.opacity = 0.6 + 0.25 * Math.sin(t * 3.1);
      this.buzzT -= dt;
      if (s.playing && this.buzzT <= 0) {
        this.buzzT = 0.6;
        const k = 0.04 + 0.12 * this.R;
        haptic('left', k, 40);
        haptic('right', k, 40);
      }
    }
    // (el suelo deja ver el embudo: su hueco sigue a la boca; sin remolino, entero)
    if (this.forestOn) this.stepForest(dt, 'hang', s.x, s.z, this.vortex.visible ? VX_R0 * this.R : 0);
  }

  /** El ruido del remolino, mientras está abierto. */
  private suck: SoundLoop | null = null;
  private hush(): void {
    this.suck?.stop();
    this.suck = null;
  }

  /** Quita todo (al acabar la ronda). */
  clear(): void {
    this.hush();
    this.setForest(false);
    this.pool.visible = this.vortex.visible = false;
    this.R = 0;
    this.engulfT = 0;
  }
}
