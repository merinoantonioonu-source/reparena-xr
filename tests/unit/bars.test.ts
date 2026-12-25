// El modo Barras (src/modes/bars): colgarse, contar dominadas por la altura de la cabeza, caerse, el colgado por
// segundos, reventar los objetivos con la cabeza y colocar la barra con las manos.
import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { mkHand, type Hand, type Side } from '../../src/input/hand-model.js';
import type { BarEvent, BarsEnv, PlaceEnv } from '../../src/modes/bars/env.js';
import { BarDetector, handsOff } from '../../src/modes/bars/detect.js';
import { BarField, buildBarWave, HeadTarget } from '../../src/modes/bars/targets.js';
import { Placer, PLACE_HOLD, type PlaceEvent } from '../../src/modes/bars/place.js';
import { EQUIP_KEY, eqLocal, eqWorld, loadEquip } from '../../src/modes/bars/equip.js';

const DT = 1 / 72;
const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

function mkWorld(over: Record<string, unknown> = {}) {
  const settings: Record<string, unknown> = { exercise: 'pullup', dipBars: '2', barTarget: 'bubbles', barMix: 0, barOffset: 30, barWait: 0, barArrive: 2, pullRange: 30, rowRange: 25, fallMargin: 12, perfectTime: 1.2, powHold: 1.5, powHoldInc: 0.5, doorH: 210, doorW: 90, dipH: 100, dipGap: 55, dipLen: 100, repsWave: 5, repsInc: 1, hangTime: 10, hangInc: 5, waves: 0, ...over };
  const mem = new Map<string, string>();
  const store = (k: string, v?: unknown): unknown => (v === undefined ? JSON.parse(mem.get(k) ?? 'null') : (mem.set(k, JSON.stringify(v)), null));
  const hands: Record<Side, Hand> = { left: mkHand(), right: mkHand() };
  const env: PlaceEnv & BarsEnv = {
    s: (k) => settings[k] as number,
    str: (k) => settings[k] as string,
    dv: (k) => settings[k] as number,
    rnd: rng(7),
    head: { p: new Vector3(0, 1.6, 0), q: new Quaternion(), speed: 0 },
    hands,
    state: 'idle',
    arena: { x: 0, z: 0, ry: 0 },
    eq: loadEquip(store),
    preview: false,
    gates: [],
    arenaFromHead() {},
    sesWave: () => 0,
    nWaves: () => 0,
    setSetting: (k, v) => (settings[k] = v),
    store,
  };
  // la barra de puerta, en el origen, a lo largo de x
  Object.assign(env.eq.xr.door, { x: 0, z: 0, yaw: 0, set: true });
  const bar = new BarDetector(), field = new BarField(bar), out: BarEvent[] = [];
  const top = (settings.doorH as number) / 100;
  // agarrado: las manos en la barra; colgado: la cabeza 45 cm por debajo
  const grip = (on = true) => {
    for (const s of ['left', 'right'] as Side[]) {
      hands[s].ok = true;
      hands[s].wrist.set(s === 'left' ? -0.3 : 0.3, on ? top : top - 0.7, 0);
    }
  };
  const hangY = top - 0.45;
  let t = 0;
  /** Un fotograma con la cabeza a la altura y (velocidad de la cabeza según cuánto se mueve). */
  const step = (y: number, x = 0) => at(y, 0.1, x);
  const at = (y: number, z: number, x = 0) => {
    t += DT;
    const prev = env.head.p.clone();
    env.head.p.set(x, y, z);
    env.head.speed = env.head.speed * 0.85 + (prev.distanceTo(env.head.p) / DT) * 0.15;
    if (env.state === 'mount') bar.mountStep(DT, env, out);
    apply();
    if (env.state === 'play') bar.detect(t, DT, env, out, field);
    apply();
    if (env.state === 'play') field.spawnStep(DT, env, out);
    apply();
    field.update(DT, t, env, out);
    apply();
  };
  const log: BarEvent[] = [];
  const apply = () => {
    for (const ev of out) {
      log.push(ev);
      if (ev.type === 'mounted') {
        env.state = 'play';
        if (!ev.resume) field.startWave(env, ev.wave);
      } else if (ev.type === 'fall') {
        bar.toMount(0, true);
        env.state = 'mount';
      }
    }
    out.length = 0;
  };
  /** Colgarse: quieto bajo la barra con las manos arriba hasta que empieza la oleada. */
  const mount = () => {
    bar.reset();
    bar.toMount(0);
    env.state = 'mount';
    grip();
    for (let i = 0; i < 72 * 6 && env.state !== 'play'; i++) step(hangY);
  };
  /** Una dominada: sube `amp` metros en `up` s y baja en `down` s. */
  const pull = (amp: number, up = 1, down = 1, hold = 0) => {
    for (let i = 0; i < 72 * up; i++) step(hangY + amp * (i / (72 * up)));
    for (let i = 0; i < 72 * hold; i++) step(hangY + amp);
    for (let i = 0; i < 72 * down; i++) step(hangY + amp * (1 - i / (72 * down)));
    for (let i = 0; i < 36; i++) step(hangY);
  };
  return { settings, env, bar, field, log, step, at, mount, pull, grip, hangY, top, count: (type: string) => log.filter((e) => e.type === type).length };
}

describe('el modo Barras', () => {
  it('se cuelga quieto bajo la barra con las manos arriba y empieza la oleada', () => {
    const w = mkWorld();
    w.mount();
    expect(w.env.state).toBe('play');
    expect(w.count('mounted')).toBe(1);
    expect(w.bar.ref).toBeCloseTo(w.hangY, 5);
    expect(w.field.queue.length).toBe(5);
  });

  it('con las manos abajo a la vista no estás colgado: no empieza', () => {
    const w = mkWorld();
    w.bar.toMount(0);
    w.env.state = 'mount';
    w.grip(false);
    expect(handsOff(w.env)).toBe(true);
    for (let i = 0; i < 72 * 8; i++) w.step(w.hangY);
    expect(w.env.state).toBe('mount');
    expect(w.bar.phase).toBe('place');
  });

  it('una dominada que pasa el recorrido cuenta; una a medias, no (y avisa)', () => {
    const w = mkWorld();
    w.mount();
    w.pull(0.36, 1.2);
    expect(w.count('rep')).toBe(1);
    w.pull(0.2, 1.2);
    expect(w.count('rep')).toBe(1);
    expect(w.log.some((e) => e.type === 'partial' && e.text === '¡Más arriba!')).toBe(true);
    w.pull(0.4, 1.0);
    expect(w.count('rep')).toBe(2);
  });

  it('aguantar arriba carga ×2 y, al bajar, sale la onda', () => {
    const w = mkWorld();
    w.mount();
    w.pull(0.36, 1, 1, 2);
    expect(w.log.some((e) => e.type === 'cheer' && e.text === 'CARGA ×2')).toBe(true);
    expect(w.log.some((e) => e.type === 'cheer' && e.text === '¡ONDA ×2!')).toBe(true);
    expect(w.bar.pw).toBe(1);
  });

  it('en el parapente sobre el mapa aguantar arriba frena: ni carga ni onda (el remo cuenta igual)', () => {
    const w = mkWorld();
    w.env.lenient = w.env.noPower = true;
    w.mount();
    w.pull(0.36, 1, 1, 2);
    expect(w.count('rep')).toBe(1);
    expect(w.log.some((e) => e.type === 'cheer' && /CARGA|ONDA/.test(e.text))).toBe(false);
    expect(w.bar.pw).toBe(1);
  });

  it('bajar más del margen es caerse: vuelve a colgarse y sigue la oleada', () => {
    const w = mkWorld();
    w.mount();
    for (let i = 0; i < 40; i++) w.step(w.hangY - (0.3 * i) / 40);
    const f = w.log.find((e) => e.type === 'fall');
    expect(f && f.type === 'fall' && f.reason).toBe('la cabeza bajó más de 12 cm');
    expect(f && f.type === 'fall' && f.door).toBe(true);
    expect(w.env.state).toBe('mount');
    expect(w.bar.phase).toBe('place');
    // de vuelta, colgado y quieto: sigue (sin empezar otra oleada)
    for (let i = 0; i < 72 * 6 && w.env.state !== 'play'; i++) w.step(w.hangY);
    expect(w.env.state).toBe('play');
    const m = w.log.filter((e) => e.type === 'mounted');
    expect(m.length).toBe(2);
    expect(m[1].type === 'mounted' && m[1].resume).toBe(true);
  });

  it('soltar las manos (abajo, a la vista) también es caerse', () => {
    const w = mkWorld();
    w.mount();
    w.grip(false);
    for (let i = 0; i < 30; i++) w.step(w.hangY);
    const f = w.log.find((e) => e.type === 'fall');
    expect(f && f.type === 'fall' && f.reason).toBe('tus manos se vieron por debajo de la barra');
  });

  it('las manos que el juego calcula al perderlas no dicen que te has soltado (salían bajo el suelo)', () => {
    const w = mkWorld();
    w.mount();
    // las gafas dejan de ver las manos y el juego las coloca con el cuerpo, muy abajo
    w.grip(false);
    w.env.hands.left.est = w.env.hands.right.est = 'body';
    for (let i = 0; i < 60; i++) w.step(w.hangY);
    expect(w.log.some((e) => e.type === 'fall')).toBe(false);
    expect(handsOff(w.env)).toBe(false);
    // al verlas de verdad abajo, sí
    w.env.hands.left.est = w.env.hands.right.est = null;
    for (let i = 0; i < 30; i++) w.step(w.hangY);
    expect(w.log.some((e) => e.type === 'fall')).toBe(true);
  });

  it('en el parapente (sin castigar las manos) soltar una mano no es caerse; irse del aparato, sí', () => {
    const w = mkWorld();
    w.env.lenient = true;
    w.mount();
    w.grip(false);
    for (let i = 0; i < 60; i++) w.step(w.hangY);
    expect(w.log.some((e) => e.type === 'fall')).toBe(false);
    for (let i = 0; i < 10; i++) w.step(w.hangY, 1.2);
    const f = w.log.find((e) => e.type === 'fall');
    expect(f && f.type === 'fall' && f.reason).toBe('te alejaste del aparato');
  });

  it('colgado: un punto por segundo agarrado, y la oleada pide sus segundos', () => {
    const w = mkWorld({ exercise: 'hang' });
    w.mount();
    expect(w.bar.need).toBe(10);
    expect(w.field.queue.length).toBe(0);
    for (let i = 0; i < 72 * 3.5; i++) w.step(w.hangY);
    const secs = w.log.filter((e) => e.type === 'hangSec');
    expect(secs.map((e) => e.type === 'hangSec' && e.s)).toEqual([1, 2, 3]);
    expect(w.bar.hold).toBeGreaterThan(3.4);
  });

  it('la pompa revienta al alcanzarla con la cabeza subiendo (y esa subida cuenta)', () => {
    const w = mkWorld();
    w.mount();
    for (let i = 0; i < 72 * 4; i++) w.step(w.hangY);
    const tg = w.field.front();
    expect(tg && tg.mode).toBe('wait');
    w.pull(0.36, 1.5);
    const rep = w.log.find((e) => e.type === 'rep');
    expect(rep && rep.type === 'rep' && rep.contact).toBe(true);
    expect(w.log.some((e) => e.type === 'killed' && e.target === tg)).toBe(true);
    expect(w.count('rep')).toBe(1); // (la subida no cuenta otra vez al llegar arriba)
  });

  it('la perfecta sale subiendo a ritmo normal y pasando un poco de lo pedido, con pompa o sin ella; justa o de un tirón, no', () => {
    // (sin pompa a la vista)
    const alone = (amp: number, up: number, hold = 0): string[] => {
      const w = mkWorld();
      w.mount();
      w.field.clear();
      w.pull(amp, up, 1, hold);
      return w.log.filter((e) => e.type === 'rep' || e.type === 'better').map((e) => (e.type === 'rep' ? (e.perfect ? 'perfecta' : 'bien') : 'mejor'));
    };
    expect(alone(0.36, 1.5)).toEqual(['perfecta']); // (despacio: se sabe al llegar)
    expect(alone(0.36, 0.7, 0.2)).toEqual(['bien', 'mejor']); // (a ritmo normal: al empezar a bajar)
    expect(alone(0.318, 0.7, 0.2)).toEqual(['bien']); // (lo justo)
    expect(alone(0.36, 0.3)).toEqual(['bien']); // (de un tirón)
    // con una pompa esperando: cuenta al reventarla y, al llegar arriba, resulta perfecta
    const w = mkWorld();
    w.mount();
    for (let i = 0; i < 72 * 4; i++) w.step(w.hangY);
    w.pull(0.36, 0.9, 1, 0.2);
    expect([w.count('rep'), w.count('better')]).toEqual([1, 1]);
    // (casi arriba, sin llegar, no; pero si ya ha contado, tampoco se le dice «¡Más arriba!»)
    const v = mkWorld();
    v.mount();
    for (let i = 0; i < 72 * 4; i++) v.step(v.hangY);
    v.pull(0.26, 0.9, 1, 0.2);
    expect([v.count('rep'), v.count('better'), v.count('partial')]).toEqual([1, 0, 0]);
    // (a medias, no cuenta: tampoco con la pompa esperando en su sitio)
    const h = mkWorld();
    h.mount();
    for (let i = 0; i < 72 * 4; i++) h.step(h.hangY);
    h.pull(0.22, 0.9, 1, 0.2);
    expect([h.count('rep'), h.count('partial')]).toEqual([0, 1]);
  });

  it('a tu ritmo, cada subida revienta la suya con la cabeza y a la vista: ninguna se va sin verse', () => {
    for (const ex of ['pullup', 'row']) for (const [up, down, rest] of [[0.5, 0.5, 0.4], [0.8, 1, 0.5], [1.2, 1.5, 1.2], [1.5, 2, 3]]) {
      const w = mkWorld({ exercise: ex, repsWave: 12, repsInc: 0, barArrive: 4, powHold: 9 });
      if (ex === 'row') Object.assign(w.env.eq.xr.dip, { x: 0, z: 0, yaw: 0, set: true });
      const base = ex === 'row' ? 0.5 : w.hangY, amp = ex === 'row' ? 0.3 : 0.36, z = ex === 'row' ? 0.45 : 0.1;
      w.env.head.p.set(0, base, z);
      w.bar.reset();
      w.bar.mounted(w.env, []);
      w.env.state = 'play';
      w.field.startWave(w.env, 0);
      const at: number[] = [], seen = new Map<HeadTarget, number>(), who = `${ex}, ${up + down + rest} s`;
      const go = (y: number): void => {
        const n = w.log.length;
        w.at(y, z);
        for (const t of w.field.targets) if (t.kind !== 'mini') seen.set(t, (seen.get(t) ?? 0) + DT);
        for (const e of w.log.slice(n)) if (e.type === 'killed' && e.target.kind !== 'mini') at.push(e.target.deadAt!.distanceTo(w.env.head.p));
      };
      for (let r = 0; r < 12; r++) {
        for (let i = 0; i < 72 * rest; i++) go(base);
        for (let i = 0; i < 72 * up; i++) go(base + amp * (0.5 - 0.5 * Math.cos((Math.PI * i) / (72 * up))));
        for (let i = 0; i < 72 * down; i++) go(base + amp * (0.5 + 0.5 * Math.cos((Math.PI * i) / (72 * down))));
      }
      expect(at, who).toHaveLength(12);
      expect(Math.max(...at), `${who}: revienta en la cabeza`).toBeLessThan(up < 0.6 ? 0.4 : 0.3);
      const t = [...seen.values()].slice(1); // (la primera, si empiezas a la primera de cambio, acude)
      expect(Math.min(...t), `${who}: se ve venir`).toBeGreaterThan(0.9);
      expect(w.field.targets.length + w.field.queue.length).toBe(0);
    }
  });

  it('arriba, la siguiente espera apartada: ni dentro de la cara ni delante del racimo; en el remo, por donde se mira', () => {
    for (const ex of ['pullup', 'row']) {
      const w = mkWorld({ exercise: ex, powHold: 9 });
      if (ex === 'row') Object.assign(w.env.eq.xr.dip, { x: 0, z: 0, yaw: 0, set: true });
      const base = ex === 'row' ? 0.5 : w.hangY, amp = ex === 'row' ? 0.33 : 0.36, z = ex === 'row' ? 0.45 : 0.1;
      w.env.head.p.set(0, base, z);
      w.bar.reset();
      w.bar.mounted(w.env, []);
      w.env.state = 'play';
      w.field.queue = [{ kind: 'bubble', hp: 1, split: 3 }, { kind: 'bubble', hp: 1 }, { kind: 'bubble', hp: 1 }];
      w.field.spawnTimer = 0;
      for (let i = 0; i < 72 * 6; i++) w.at(base, z);
      expect(w.field.alive()).toBe(2);
      if (ex === 'row') expect(w.field.targets[1].pos.z, 'hacia los pies').toBeLessThan(w.field.targets[0].pos.z - 0.2);
      for (let i = 0; i < 60; i++) w.at(base + amp * (i / 60), z);
      let near = 9;
      for (let i = 0; i < 72 * 1.6; i++) {
        w.at(base + amp, z);
        if (i > 20) for (const t of w.field.targets) if (t.kind === 'bubble') near = Math.min(near, t.center(new Vector3(), w.env).distanceTo(w.env.head.p));
      }
      expect(near, ex).toBeGreaterThan(0.35);
      expect(w.count('bonus')).toBe(3);
      // (al bajar, vuelve a su sitio)
      for (let i = 0; i < 40; i++) w.at(base + amp * (1 - i / 40), z);
      for (let i = 0; i < 72 * 4; i++) w.at(base, z);
      expect(w.field.front()!.mode).toBe('wait');
    }
  });
  it('la perfecta le quita al jefe el otro punto de vida', () => {
    const w = mkWorld();
    w.mount();
    w.field.queue = [{ kind: 'bigbubble', hp: 4 }];
    w.field.targets.length = 0;
    w.field.spawnTimer = 0;
    for (let i = 0; i < 72 * 4; i++) w.step(w.hangY);
    const boss = w.field.front()!;
    expect(boss.kind).toBe('bigbubble');
    w.pull(0.36, 0.9, 1, 0.2);
    expect(boss.hp).toBe(2);
  });

  it('la oleada del jefe: los normales y, al final, uno grande que aguanta varios cabezazos', () => {
    const w = mkWorld({ repsWave: 10, repsInc: 0, barTarget: 'bugs' });
    const q = buildBarWave(w.env, 4);
    expect(q.length).toBe(8); // (10 repeticiones: 7 avispas y la reina, que aguanta 3)
    expect(q[7]).toEqual({ kind: 'queen', hp: 3 });
    expect(q.slice(0, 7).every((s) => s.kind === 'wasp' && s.hp === 1)).toBe(true);
    expect(buildBarWave(mkWorld({ exercise: 'hang' }).env, 0)).toEqual([]);
  });

  it('no son todas iguales: sueltas, de dos en dos y en racimo, a la misma media, y la última dorada', () => {
    const kinds = { dos: 0, racimo: 0, una: 0 };
    let waits = 0, n = 0;
    for (let seed = 1; seed < 60; seed++) {
      const w = mkWorld({ repsWave: 12, repsInc: 0 });
      w.env.rnd = rng(seed);
      const q = buildBarWave(w.env, 0);
      expect(q).toHaveLength(12);
      expect(q.every((s) => s.hp === 1 && s.kind === 'bubble')).toBe(true);
      expect(q.filter((s) => s.gold)).toEqual([q[11]]);
      expect(q[0].split || q[0].wait).toBeFalsy(); // (la primera, una suelta: abre boca)
      q.slice(0, 11).forEach((s, i) => {
        if (s.split) expect(q[i + 1].split, 'dos racimos seguidos').toBeFalsy();
        if (s.split) kinds.racimo++;
        else if (s.wait === 0.25) kinds.dos++;
        else if (!s.wait) kinds.una++;
        waits += s.wait ?? 1;
        n++;
      });
    }
    expect(waits / n).toBeGreaterThan(0.93);
    expect(waits / n).toBeLessThan(1.07);
    expect(Math.min(...Object.values(kinds))).toBeGreaterThan(50);
    const bugs = mkWorld({ repsWave: 12, repsInc: 0, barTarget: 'bugs' });
    expect(buildBarWave(bugs.env, 0).some((s) => s.split || s.gold)).toBe(false);
  });

  it('el racimo: sus tres pequeñas revientan una a una mientras aguantas arriba; si bajas, se van', () => {
    const go = (hold: number): { w: ReturnType<typeof mkWorld>; bonus: BarEvent[]; near: number } => {
      const w = mkWorld({ powHold: 9 }); // (sin la onda del aguante)
      w.mount();
      w.field.queue = [{ kind: 'bubble', hp: 1, split: 3 }, { kind: 'bubble', hp: 1 }];
      w.field.targets.length = 0;
      w.field.spawnTimer = 0;
      for (let i = 0; i < 72 * 3; i++) w.step(w.hangY);
      let near = 9;
      const old = w.env.head.p, look = (): void => {
        for (const t of w.field.targets) if (t.kind === 'mini' && t.alive) near = Math.min(near, t.center(new Vector3(), w.env).distanceTo(old));
      };
      for (let i = 0; i < 60; i++) w.step(w.hangY + 0.36 * (i / 60));
      expect(w.field.targets.filter((t) => t.kind === 'mini')).toHaveLength(3);
      for (let i = 0; i < 72 * hold; i++) {
        w.step(w.hangY + 0.36);
        look();
      }
      for (let i = 0; i < 72; i++) w.step(w.hangY + 0.36 * (1 - i / 72));
      for (let i = 0; i < 72 * 2; i++) w.step(w.hangY);
      return { w, bonus: w.log.filter((e) => e.type === 'bonus'), near };
    };
    const a = go(1.35);
    expect(a.bonus.map((e) => e.type === 'bonus' && [e.pts, e.text])).toEqual([[50, ''], [50, ''], [200, '¡RACIMO ENTERO!']]);
    expect(a.near).toBeGreaterThan(0.12); // (a la vista, nunca dentro de la cara)
    expect(a.w.count('rep')).toBe(1);
    expect(a.w.field.alive()).toBe(1); // (la siguiente ya está esperando; las pequeñas no cuentan)
    // (vale aguantar donde reventó la grande, aunque no llegues a lo más alto)
    const c = mkWorld({ powHold: 9 });
    c.mount();
    c.field.queue = [{ kind: 'bubble', hp: 1, split: 3 }];
    c.field.targets.length = 0;
    c.field.spawnTimer = 0;
    for (let i = 0; i < 72 * 3; i++) c.step(c.hangY);
    c.pull(0.26, 0.8, 1, 1.4);
    expect(c.count('bonus')).toBe(3);
    const b = go(0);
    expect(b.bonus.length).toBeLessThan(3);
    expect(b.w.field.targets.some((t) => t.kind === 'mini')).toBe(false);
    expect(b.w.log.some((e) => e.type === 'comboReset')).toBe(false); // (no pasa nada si se van)
  });

  it('en el remo, lo que llega baja por donde se mira colgado (unos 30° hacia arriba, hacia los pies), no a plomo', () => {
    const gaze = new Vector3(0, Math.sin(Math.PI / 6), -Math.cos(Math.PI / 6));
    for (const kind of ['bubble', 'wasp']) for (const barMix of [0, 100]) for (const dipBars of ['1', '2']) {
      const w = mkWorld({ exercise: 'row', barMix, dipBars });
      Object.assign(w.env.eq.xr.dip, { x: 0, z: 0, yaw: dipBars === '1' ? Math.PI / 2 : 0, set: true });
      // tumbado bajo las paralelas, con la cabeza hacia +z y los pies hacia −z
      w.bar.ref = 0.5;
      w.bar.refXZ.set(0, 0, 0.5);
      w.bar.mountXZ.set(0, 0, 0.5);
      w.env.head.p.set(0, 0.5, 0.5);
      for (let i = 0; i < 12; i++) {
        const T = new HeadTarget({ kind, hp: 1 }, w.field, w.env, []), d = T.pos.clone().sub(w.env.head.p);
        expect(d.length(), 'sale de lejos').toBeGreaterThan(1.4);
        expect(d.angleTo(gaze) * 57.3, `${kind}, mezcla ${barMix}, ${dipBars} paralela(s)`).toBeLessThan(42);
      }
    }
  });

  it('las abejas de las dominadas salen de una compuerta que tengas delante; si ninguna lo está, llegan de donde miras', () => {
    for (const back of [false, true]) {
      const w = mkWorld({ barTarget: 'bugs' });
      w.env.gates = [{ x: -4.6, z: -10, ry: 0.43, scale: 1 }, { x: 0, z: -11, ry: 0, scale: 1 }, { x: 4.6, z: -10, ry: -0.43, scale: 1 }];
      if (back) w.env.head.q.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI); // (la barra, de espaldas a las compuertas)
      w.bar.ref = w.hangY;
      const doors = new Set<number>();
      for (let i = 0; i < 30; i++) {
        const out: BarEvent[] = [], T = new HeadTarget({ kind: 'wasp', hp: 1 }, w.field, w.env, out), g = out.find((e) => e.type === 'gate');
        if (g && g.type === 'gate') doors.add(g.index);
        expect(!!g).toBe(!back);
        expect(back ? T.pos.z : -T.pos.z, 'delante de ti').toBeGreaterThan(2);
      }
      expect(doors.size).toBe(back ? 0 : 3);
    }
  });

  it('la abeja que espera encima de ti se inclina para mirarte a la cara', () => {
    const w = mkWorld({ barTarget: 'bugs' });
    w.mount();
    for (let i = 0; i < 72 * 4; i++) w.step(w.hangY);
    const T = w.field.front()!;
    expect(T.mode).toBe('wait');
    expect(T.disp.y).toBeGreaterThan(w.hangY + 0.25);
    expect(T.rotX).toBeGreaterThan(0.8);
  });

  it('al picarte se planta delante de los ojos y se va por delante: nunca se mete dentro de la cara, mires hacia donde mires', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI]) {
      const w = mkWorld({ barTarget: 'bugs', barWait: 1 });
      w.env.head.q.setFromAxisAngle(new Vector3(0, 1, 0), yaw);
      w.mount();
      const look = new Vector3(0, 0, -1).applyQuaternion(w.env.head.q), d = new Vector3();
      let T = w.field.front(), near = 9, bit = false;
      for (let i = 0; i < 72 * 9 && !(bit && !T?.alive); i++) {
        w.step(w.hangY);
        T ??= w.field.front();
        if (!T || (T.mode !== 'attack' && T.mode !== 'flee')) continue;
        near = Math.min(near, d.subVectors(T.disp, w.env.head.p).length());
        if (T.mode === 'flee') {
          bit = true;
          expect(d.dot(look), `mirando a ${yaw.toFixed(1)}`).toBeGreaterThan(0.2); // (siempre delante de ti)
        }
      }
      expect(bit).toBe(true);
      expect(w.count('hurt')).toBeGreaterThan(0);
      expect(near).toBeGreaterThan(0.24);
      expect(near).toBeLessThan(0.45);
    }
  });

  it('colocar la barra: 5 s quieto con las manos arriba y separadas; juntas, abajo o moviéndose, no', () => {
    const w = mkWorld();
    const pl = new Placer(), out: PlaceEvent[] = [], e = w.env;
    const hold = (secs: number, d: number, up = true, wobble = 0) => {
      for (let i = 0; i < 72 * secs; i++) {
        const m = wobble * Math.sin(i * 0.2);
        e.hands.left.ok = e.hands.right.ok = true;
        e.hands.left.wrist.set(1 - d / 2 + m, up ? 1.95 : 1.2, -0.5);
        e.hands.right.wrist.set(1 + d / 2 + m, up ? 1.95 : 1.2, -0.5);
        pl.step(DT, e, out);
      }
    };
    e.head.p.set(1, 1.7, 0);
    pl.start(e, out);
    hold(6, 0.15);
    expect(pl.on).toBe(true);
    expect(pl.ok).toBe(false);
    hold(6, 0.7, false);
    expect(pl.on && !pl.up).toBe(true);
    hold(6, 0.7, true, 0.1);
    expect(pl.on).toBe(true);
    hold(PLACE_HOLD - 0.2, 0.7);
    expect(pl.on).toBe(true);
    hold(0.4, 0.7);
    expect(pl.on).toBe(false);
    expect(pl.wait).toBe(true);
    expect(w.settings.doorH).toBe(197);
    const d = e.eq.xr.door;
    expect(d.x).toBeCloseTo(1, 9);
    expect(d.z).toBeCloseTo(-0.5, 9);
    expect(d.yaw).toBeCloseTo(0, 9);
    expect(d.set).toBe(true);
    expect(pl.note).toBe('Barra colocada a 197 cm de altura');
    // de pie, salen los ajustes finos; «Listo» la guarda con la clave de RepArena
    out.length = 0;
    for (let i = 0; i < 72 * 2; i++) pl.step(DT, e, out);
    expect(out.some((ev) => ev.type === 'adjust')).toBe(true);
    pl.done(e);
    expect((e.store(EQUIP_KEY) as Record<string, { x: number }>).door.x).toBeCloseTo(1, 9);
    expect(e.eq.pending).toEqual(['door']);
  });

  it('las coordenadas del aparato: ida y vuelta', () => {
    const E = { x: 0.4, z: -1.2, yaw: 0.7 }, p = new Vector3(1.1, 1.5, -0.3);
    const l = eqLocal(E, p, new Vector3());
    expect(eqWorld(E, l.x, l.y, l.z, new Vector3()).distanceTo(p)).toBeLessThan(1e-12);
  });
});
