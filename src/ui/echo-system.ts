/**
 * Lo que entiende el mando (src/core/ctrl-echo.ts), pintado: un letrero tenue que dice el resultado de cada movimiento
 * («◄ Giro a la izquierda», «Acelerón · marcha 2», «Frenada»…) y se apaga a los 2,5 s. De pie, en el suelo por delante de
 * tus pies; en plancha, en el suelo por delante de las manos; en el parapente (colgado boca arriba), entre las manos, de cara
 * a ti. Solo en los vuelos con asistente de calibración. Se repinta solo al cambiar lo que dice.
 */
import { CanvasTexture, createSystem, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from '@iwsdk/core';
import { ECHO } from '../core/ctrl-echo.js';
import { GAME } from '../core/state.js';
import { num, settings } from '../core/values.js';
import { hands, head } from '../input/hand-model.js';
import { FB, fitFont } from './canvas-kit.js';
import { bodyYaw } from './ra/menu-core.js';

const W = 1024, H = 200, LIFE = 2.5;

/** ¿Un vuelo con asistente? Y cuál: de pie, en plancha o colgado. */
function where(): 'stand' | 'prone' | 'hang' | null {
  const ex = settings.exercise;
  if (settings.mode === 'trek' && ex === 'pushup' && num('trekFly') > 0) return 'prone';
  if (settings.mode === 'trek' && (ex === 'squat' || ex === 'lunge') && num('standFly') > 0) return 'stand';
  if (settings.mode === 'bars' && ex === 'row' && !!settings.barPara) return 'hang';
  return null;
}

export class EchoSystem extends createSystem({}) {
  private mesh!: Mesh;
  private mat!: MeshBasicMaterial;
  private ctx!: CanvasRenderingContext2D;
  private tex!: CanvasTexture;
  private n = -1;
  private t = 9;
  private readonly v = new Vector3();

  init(): void {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    this.ctx = c.getContext('2d')!;
    this.tex = new CanvasTexture(c);
    this.mat = new MeshBasicMaterial({ map: this.tex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false });
    this.mesh = new Mesh(new PlaneGeometry(1, H / W), this.mat);
    this.mesh.userData.noInk = true;
    this.mesh.renderOrder = 25;
    this.mesh.visible = false;
    this.world.createTransformEntity(this.mesh);
  }

  private paint(): void {
    const g = this.ctx, txt = ECHO.text;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,8,24,0.55)';
    g.beginPath();
    g.roundRect(8, 20, W - 16, H - 40, 60);
    g.fill();
    const fs = fitFont(g, txt, W - 120, 110, FB);
    g.font = `800 ${fs}px ${FB}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = ECHO.col;
    g.fillText(txt, W / 2, H / 2 + 4);
    this.tex.needsUpdate = true;
  }

  update(dt: number): void {
    const w = GAME.phase === 'playing' && !GAME.paused ? where() : null;
    if (ECHO.n !== this.n) {
      this.n = ECHO.n;
      this.t = 0;
      if (w) this.paint();
    } else this.t += dt;
    const o = w && this.t < LIFE ? Math.min(1, (LIFE - this.t) / 0.5) * 0.9 : 0;
    this.mat.opacity = o;
    this.mesh.visible = o > 0.01;
    if (!this.mesh.visible) return;
    const m = this.mesh, p = head.p;
    if (w === 'hang') {
      // (colgado boca arriba: entre las manos, de cara hacia abajo, a ti; como el panel del asistente)
      const a = bodyYaw(), L = hands.left, R = hands.right;
      if (L.ok && R.ok && !L.est && !R.est) this.v.copy(L.wrist).add(R.wrist).multiplyScalar(0.5);
      else this.v.set(p.x, p.y + 0.4, p.z);
      this.v.x -= Math.sin(a) * 0.15;
      this.v.z -= Math.cos(a) * 0.15;
      m.position.copy(this.v);
      m.rotation.set(0.9, a, 0, 'YXZ');
      m.scale.setScalar(0.45);
      return;
    }
    // en el suelo, por delante (de pie, a 1,1 m; en plancha, delante de las manos), y lo de arriba del texto hacia delante
    const a = bodyYaw(), d = w === 'stand' ? 1.1 : 0.55;
    m.position.set(p.x - Math.sin(a) * d, 0.02, p.z - Math.cos(a) * d);
    m.rotation.set(-Math.PI / 2, a, 0, 'YXZ');
    m.scale.setScalar(w === 'stand' ? 0.9 : 0.6);
  }
}
