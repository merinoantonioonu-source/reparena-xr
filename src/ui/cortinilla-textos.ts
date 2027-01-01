/**
 * Lo que dice la cortinilla de cada ejercicio (la pantalla grande de antes de cada ronda; cómo se pinta, cortinilla.ts): qué dibujo
 * lleva, sus dos o tres momentos (qué hago y qué consigo), cómo se carga más y qué aparato hace falta. Sale de los mismos pasos que el
 * panel de inicio (src/exercise/how.ts) y de los ajustes que cambian el ejercicio (la puntería, la cuerda, el vuelo, el remolino…):
 * así nunca dice algo que hoy no es verdad. Sin IWSDK: con pruebas en tests/unit/cortinilla.test.ts.
 */
import { exDrawn } from '../core/catalog.js';

/** Cómo sale el rayo con los brazos libres (sentadilla, zancada, patinador) y en los demás. */
export type Fire = 'hands' | 'gaze' | 'auto' | 'pistol' | 'fists' | 'sword';

/** Lo que mira: el modo, el ejercicio y los ajustes que cambian cómo se hace. */
export interface CortIn {
  mode: string;
  exercise: string;
  fire: Fire;
  /** Segundos de plancha lateral por disparo y los de arriba del superman. */
  splHold: number;
  supHold: number;
  /** Barras: lo que hay debajo («pool» o «vortex») y las otras dos formas del remo. */
  hangPit: string;
  barRope: boolean;
  barPara: string;
  /** Travesía: el avance solo, volando en plancha (y si se sube a aletazos) y volando de pie sobre el mapa. */
  trekAuto: boolean;
  trekFly: boolean;
  flap: boolean;
  standFly: boolean;
  /** Toques: la postura del combinado («stand», «floor» o «abs»), sus movimientos y si van en orden, y los de los abdominales. */
  comboBase: string;
  comboMoves: string[];
  comboSeq: boolean;
  absMoves: string[];
  /** Flow taichí con las piernas. */
  flowLegs: boolean;
  /** Flexiones: el aro de la perfecta en el suelo. */
  perfRing: boolean;
}

/** Cómo se reparten las viñetas: dos (la segunda, ancha: con el enemigo), dos iguales o tres. */
export type CortKind = 'duo' | 'par' | 'trio';
/** Lo que hay entre dos viñetas: '>' (primero una y luego la otra, con su número), 'o' (lo que puede venir: una u otra) o '+' (además). */
export type CortLink = '>' | 'o' | '+';

export interface Cort {
  /** El dibujo: public/cortinillas/<art>.webp. */
  art: string;
  kind: CortKind;
  /** Cada momento: el gesto (en grande) y lo que consigues. */
  steps: [string, string][];
  /** Cómo se leen: lo que hay entre cada dos (sin ponerlo, pasos seguidos). */
  links?: CortLink[];
  /** Con los movimientos a elegir (Toques), de qué viñeta de su hoja sale cada momento (cortinilla.ts, `cortSlot`). */
  cards?: number[];
  /** Dónde se aguanta para cargar ×2, ×3 y ×4 («Aguanta abajo»…); vacío, si no se puede. */
  hold?: string;
  /** Lo demás que conviene saber, en una línea (si hay `hold`, va detrás). */
  tip?: string;
  /** El aparato que hace falta. */
  kit?: string;
}

/** El reparto de las viñetas de cada dibujo (lo usa también quien los pinta: tests/cortinillas). */
export const CORT_KIND: Record<string, CortKind> = {
  'combat-plank1': 'par',
  'arcs-squat': 'trio', 'arcs-abs': 'trio',
  'bars-row': 'par', 'bars-row-cuerda': 'par', 'bars-row-parapente': 'par', 'bars-pullup': 'par', 'bars-hang': 'par', 'bars-hang-remolino': 'par',
  'touch-slam': 'trio', 'touch-jump': 'par', 'touch-abs': 'trio', 'touch-pushup': 'par', 'touch-combo': 'trio', 'touch-combo-suelo': 'trio',
  'trek-squat': 'trio', 'trek-lunge': 'trio', 'trek-pushup': 'trio', 'trek-jsquat': 'trio', 'trek-frontsq': 'trio', 'trek-curl': 'trio', 'trek-curl2': 'trio', 'trek-pushup-vuelo': 'trio', 'trek-pie-vuelo': 'trio',
  'flow-flowbat': 'par', 'flow-flowtai': 'par',
};
export const kindOf = (art: string): CortKind => CORT_KIND[art] ?? 'duo';

/** Cómo sale el rayo, dicho en corto (con los brazos libres y con las manos ocupadas). */
const FIRE_FREE: Record<Fire, string> = { hands: 'Sacude la mano: sale el rayo', gaze: 'El rayo va a donde miras', auto: 'El rayo sale solo', pistol: 'Dispara con el gatillo', fists: 'Golpea con el puño cargado', sword: 'Corta con un tajo' };
const FIRE_BUSY: Record<Fire, string> = { ...FIRE_FREE, hands: 'El rayo va a donde miras', pistol: 'El rayo va a donde miras', fists: 'El rayo va a donde miras', sword: 'El rayo va a donde miras' };

/** Dónde se guarda la carga: la bola, el arma, los puños o la hoja. */
const LOAD: Record<Fire, string> = { hands: 'la bola', gaze: 'la bola', auto: 'la bola', pistol: 'la pistola', fists: 'los puños', sword: 'la espada' };

const DOWN = 'Aguanta abajo', UP = 'Aguanta arriba';

/** Lo de cada ejercicio de Combate: los dos gestos, dónde se aguanta y su aparato. (`F`: cómo sale el rayo.) */
function combat(ex: string, I: CortIn): Omit<Cort, 'art' | 'kind'> | null {
  const F = FIRE_FREE[I.fire], B = FIRE_BUSY[I.fire], C = 'Cargas ' + LOAD[I.fire], sec = (s: number): string => String(s).replace('.', ',') + ' s';
  switch (ex) {
    case 'squat': return { steps: [['Baja', C], ['Sube', F]], hold: DOWN };
    case 'lunge': return { steps: [['Baja en zancada', C], ['Sube', F]], hold: DOWN, tip: 'Cambia de pierna cada vez' };
    case 'jsquat': return { steps: [['Baja', 'Cargas la bola'], ['Salta', 'El salto dispara']], hold: DOWN };
    case 'slunge': return { steps: [['Paso al lado', 'Baja: cargas ' + LOAD[I.fire]], ['Vuelve', F]], hold: DOWN, tip: 'Una a cada lado' };
    case 'skater': return { steps: [['Salta de lado', 'Al salir, cargas'], ['Cae flexionando', 'Al caer, disparas']], tip: 'De una pierna a la otra, sin parar' };
    case 'thruster': return { steps: [['Baja', 'Pesas al hombro: cargas'], ['Empuja arriba', B]], hold: DOWN, kit: 'Pesas' };
    case 'frontsq': return { steps: [['Baja', 'Cargas la bola'], ['Sube', 'Brazos al frente: disparas']], hold: DOWN, kit: 'Mancuernas' };
    case 'swing': return { steps: [['Cadera atrás', 'Espalda recta: cargas'], ['Lánzala al frente', 'Hasta el pecho: disparas']], kit: 'Kettlebell' };
    case 'dlrow': return { steps: [['Baja el peso', 'Cadera atrás: cargas'], ['Ponte de pie', B]], hold: DOWN, kit: 'Barra o pesas' };
    case 'curl': return { steps: [['Sube la pesa', 'Hasta el hombro: cargas'], ['Bájala', B]], hold: UP, tip: 'Cada brazo, la suya', kit: 'Mancuernas' };
    case 'curl2': return { steps: [['Sube al hombro', 'Con las dos manos: cargas'], ['Baja', B]], hold: UP, kit: 'Barra o kettlebell' };
    case 'fraise': return { steps: [['Sube al frente', 'Brazos estirados: cargas'], ['Baja', B]], hold: UP, kit: 'Una pesa' };
    case 'twist': return { steps: [['Escurre', 'Gira las muñecas: cargas'], ['Gira al revés', 'El rayo sale solo']], hold: 'Aguanta escurrida', kit: 'Barra flexible' };
    case 'dips': return { steps: [['Baja', 'Codos a 90°: cargas'], ['Estira', B]], hold: DOWN, kit: 'Silla estable' };
    case 'splank': return { steps: [['Cadera arriba', 'De lado, cuerpo recto'], ['Aguanta', `Cada ${sec(I.splHold)}, un disparo`]], tip: 'Si cae la cadera, vuelve a empezar' };
    case 'superman': return { steps: [['Sube y aguanta', `${sec(I.supHold)}: la bola se llena`], ['Baja', 'El rayo sale solo']], hold: UP };
    case 'pushup': return { steps: [['Baja el pecho', 'Cargas, y el suelo tiembla'], ['Sube', 'El rayo busca al que te ataca']], hold: DOWN, tip: I.perfRing ? 'Con el aro del suelo dorado, sube: es perfecta' : 'Baja cuando te salten a la cara: los esquivas' };
    case 'plank1': return { steps: [['Levanta un brazo', 'Disparas a ese lado'], ['Haz una flexión', 'Cargas el siguiente']], hold: DOWN };
    case 'fpress': return { steps: [['Baja las pesas', 'Hasta el pecho: cargas'], ['Empuja', 'Disparas al cielo']], hold: DOWN, kit: 'Mancuernas' };
    case 'inchworm': return { steps: [['Camina', 'Con las manos, a la línea'], ['Vuelve y levántate', 'Sale la onda']], hold: 'Flexión en la línea' };
  }
  return null;
}

/** Los movimientos de Toques que se eligen, en el orden de las viñetas de su hoja: de pie, en plancha y boca arriba (estos, también los
 * abdominales): su clave, el gesto y lo que se toca. */
export const TOUCH_MOVES: Record<string, { art: string; moves: [string, string, string][] }> = {
  stand: { art: 'touch-combo', moves: [['squat', 'Baja', 'La cabeza, por el aro'], ['lunge', 'Zancada', 'Al aro de delante'], ['jump', 'Salta', 'Hasta el aro alto'], ['punch', 'Golpea', 'Cada mano, su color'], ['reach', 'Estírate', 'Al diamante alto']] },
  floor: { art: 'touch-combo-suelo', moves: [['push', 'Baja el pecho', 'La cabeza, por el aro'], ['plank', 'Aguanta', 'Quieto en el aro'], ['tap', 'Una mano', 'Toca el diamante']] },
  abs: { art: 'touch-abs', moves: [['crunch', 'Sube', 'La cabeza, al aro'], ['knee', 'Estírate', 'Las manos, al diamante'], ['twist', 'Cruza', 'Con la mano contraria'], ['side', 'Inclínate', 'Al diamante del lado']] },
};
/** Las viñetas de los movimientos elegidos (`keys`; las tres primeras) y, si hay más, cuáles. */
function touchCards(base: string, keys: string[], seq: boolean, sword: boolean): Omit<Cort, 'kind'> {
  const { art, moves } = TOUCH_MOVES[base] ?? TOUCH_MOVES.stand;
  let at = keys.map((k) => moves.findIndex((m) => m[0] === k)).filter((i) => i >= 0);
  if (!at.length) at = [0];
  const step = (i: number): [string, string] => (sword && (moves[i][0] === 'punch' || moves[i][0] === 'reach') ? ['Corta', 'Con la espada'] : [moves[i][1], moves[i][2]]);
  const more = at.slice(3).map((i) => step(i)[0].toLowerCase()), cards = at.slice(0, 3);
  return { art, cards, steps: cards.map(step), links: cards.slice(1).map(() => (seq ? '>' : 'o')), tip: more.length ? 'Y también: ' + more.join(' · ') : base === 'stand' ? 'Entre uno y otro, vuelve a ponerte de pie' : base === 'floor' ? 'Entre uno y otro, brazos estirados' : 'Entre uno y otro, vuelve a tumbarte' };
}

/** La cortinilla del modo y ejercicio con tus ajustes (null, si ese ejercicio no está en ese modo). */
export function cortOf(I: CortIn): Cort | null {
  const { mode, exercise: ex } = I;
  if (!exDrawn(mode, ex)) return null;
  const mk = (art: string, o: Omit<Cort, 'art' | 'kind'>): Cort => ({ art, kind: kindOf(art), ...o });
  const own = `${mode}-${ex}`;
  if (mode === 'combat') {
    const o = combat(ex, I);
    return o && mk(own, o);
  }
  const ANY: CortLink[] = ['o', 'o']; // (lo que puede venir, no pasos seguidos)
  if (mode === 'arcs')
    return ex === 'abs'
      ? mk(own, { steps: [['Túmbate', 'Bajo el puente'], ['Siéntate', 'A por la fruta'], ['Ladéate', 'Entre las rocas']], links: ANY, tip: 'La cabeza de cristal enseña por dónde pasar' })
      : mk(own, { steps: [['Agáchate', 'Por debajo del arco'], ['Salta', 'Por encima de la valla'], ['Apártate', 'Al lado alto, y baja']], links: ANY, tip: 'Si te da, pierdes una vida y la racha' });
  if (mode === 'bars') {
    if (ex === 'hang') return mk(I.hangPit === 'vortex' ? 'bars-hang-remolino' : own, { steps: [['Cuélgate', 'Brazos estirados'], ['Aguanta', I.hangPit === 'vortex' ? 'Hasta que el remolino se cierre' : 'Lejos de los tentáculos']], kit: 'Barra de dominadas' });
    if (ex === 'pullup') return mk(own, { steps: [['Cuélgate', 'Brazos estirados'], ['Sube', 'Con la cabeza, revienta la pompa']], hold: UP, kit: 'Barra de dominadas' });
    if (I.barPara) return mk('bars-row-parapente', { steps: [['Cuélgate', 'Cuerpo recto, talones al suelo'], ['Tira', 'Cada remo te sube en el aire']], tip: 'Un remo explosivo: más velocidad', kit: 'Paralelas' });
    if (I.barRope) return mk('bars-row-cuerda', { steps: [['Cuélgate', 'Cuerpo recto, talones al suelo'], ['Tira', 'Cada remo te sube por la cuerda']], tip: 'Un remo explosivo: aparta lo que estorba', kit: 'Paralelas' });
    return mk(own, { steps: [['Cuélgate', 'Cuerpo recto, talones al suelo'], ['Tira', 'Con la cabeza, revienta la pompa']], hold: UP, kit: 'Paralelas' });
  }
  if (mode === 'touch') {
    const sword = I.fire === 'sword', cards = (base: string, keys: string[], seq: boolean): Cort => { const o = touchCards(base, keys, seq, sword); return { ...o, kind: kindOf(o.art) }; };
    if (ex === 'combo') return cards(I.comboBase, I.comboMoves, I.comboSeq);
    if (ex === 'abs') return cards('abs', I.absMoves, false);
    if (ex === 'pushup') return mk(own, { steps: [['Baja', 'La cabeza, por el aro'], ['Sube', 'Y a por el siguiente']], tip: 'Entre uno y otro, brazos estirados' });
    const tip = sword ? 'Los diamantes, con la espada' : 'Azul, la izquierda; naranja, la derecha';
    if (ex === 'jump') return mk(own, { steps: [['Flexiona', 'Coge impulso'], ['Salta', 'Cabeza al aro, mano al diamante']], tip });
    return mk(own, { steps: [['Al suelo', sword ? 'Corta el diamante' : 'Toca el diamante'], ['A un lado', 'La cabeza, por el aro'], ['Salta', 'Hasta el aro alto']], links: ANY, tip });
  }
  if (mode === 'trek') {
    if (ex === 'pushup' && I.trekFly) return mk('trek-pushup-vuelo', { steps: [['Ladéate', 'Vas a ese lado'], I.flap ? ['Haz una flexión', 'Un aletazo: subes'] : ['Estira', 'Brazos rectos: subes'], ['Baja el pecho', I.flap ? 'Aguanta abajo: en picado' : 'Bajas']], links: ANY, tip: 'Empujón adelante: una marcha más' });
    if ((ex === 'squat' || ex === 'lunge') && I.standFly) return mk('trek-pie-vuelo', { steps: [['De pie', 'Subes'], ['Agáchate', 'Bajas'], [ex === 'lunge' ? 'Tronco a un lado' : 'Zancada al lado', 'Viras a ese lado']], links: ANY, tip: 'Aguanta agachado: en picado · Sacude la mano: rayo' });
    const links: CortLink[] = ['>', '+'], auto = I.trekAuto && (ex === 'lunge' || ex === 'pushup'), push = auto ? 'El camino viene solo' : 'Cada una te empuja', fast = 'Más honda y rápida: más deprisa';
    if (ex === 'pushup') return mk(own, { steps: [['Baja el pecho', 'Pasas por debajo'], ['Sube', push], ['Salta el hueco', 'Flexión explosiva']], links, tip: auto ? 'Ladéate para esquivar' : 'Sin flexiones, te paras' });
    if (ex === 'lunge') return mk(own, { steps: [['Baja en zancada', 'Cambia de pierna'], ['Sube', push], ['Salta', 'Los huecos']], links, tip: auto ? 'Inclínate para esquivar' : fast });
    const all = 'Con todo el recorrido', curl = ex === 'curl' || ex === 'curl2';
    const two: Record<string, [string, string][]> = { jsquat: [['Baja', all], ['Sube saltando', push]], frontsq: [['Baja', all], ['Sube', 'Brazos al frente']], curl: [['Sube la pesa', all], ['Bájala', 'Cada curl te empuja']], curl2: [['Sube al hombro', all], ['Baja', 'Cada curl te empuja']] };
    return mk(own, { steps: [...(two[ex] ?? [['Baja', all], ['Sube', push]]), ['Salta', 'Los huecos']], links, tip: curl ? 'Completos y seguidos: más deprisa' : ex === 'frontsq' ? 'Cada una te empuja · ' + fast.toLowerCase() : fast, kit: ex === 'curl' || ex === 'frontsq' ? 'Mancuernas' : ex === 'curl2' ? 'Barra o kettlebell' : undefined });
  }
  if (ex === 'flowtai') return mk(own, { steps: [['Sigue tu cinta', 'Amarilla, izquierda; malva, derecha'], I.flowLegs ? ['Baja con ella', 'En sentadilla o en zancada'] : ['Acompáñala', 'Sin prisa, sin soltarla']], links: ['+'], tip: 'Toma aire al abrir y suéltalo al cerrar' });
  return mk(own, { steps: [['Golpea', 'La diana de tu color'], ['Métete dentro', 'La cabeza, en el triángulo']], links: ['+'], tip: 'La punta dice hacia dónde · la dorada, con fuerza' });
}
