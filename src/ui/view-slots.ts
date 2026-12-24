/**
 * Dónde va cada aviso de la vista según la postura, para que se lea entero y sin tapar el marcador (docs/ERGONOMIA.md): de pie o
 * sentado, delante; boca abajo, en el suelo por delante de la cara (src/ui/view.ts: `floorRow`), por debajo del atril; boca arriba,
 * hacia los pies, que encima de la cara está el marcador (o el camino de los voladores, en el press de pecho); y de lado, con la
 * cabeza tumbada, por encima del atril. Los huecos ([x, y] en el espacio de los avisos: a la derecha y arriba), por orden: si en uno
 * se tapa algo, el siguiente. Lógica pura (sin IWSDK).
 */

/** La postura, para los avisos: de pie o sentado, boca abajo, boca arriba, boca arriba con los voladores bajando del cielo, o de lado
 * (la plancha lateral). */
export type ViewPose = 'up' | 'prone' | 'supine' | 'sky' | 'side';
export type Slots = readonly (readonly [number, number])[];

/** El aviso del centro y la caricatura del ejercicio (m, a `NOTE_Z`): juntos, en fila; de lado, uno sobre otro (tumbada la cabeza,
 * lo ancho es lo alto y en fila la mitad se metía en el suelo). `note` y `demo`, dónde va cada uno desde el centro de los dos. */
export const NOTE = { w: 0.75, h: 0.3 }, DEMO = { w: 0.575, h: 0.345 }, NOTE_Z = -1.1, TOAST_Z = -1.2;
export interface PairLayout {
  w: number;
  h: number;
  note: readonly [number, number];
  demo: readonly [number, number];
}
const GAP = 0.04, ROW = NOTE.w + GAP + DEMO.w, STACK = NOTE.h + GAP + DEMO.h;
export const PAIR_ROW: PairLayout = { w: ROW, h: DEMO.h, note: [(NOTE.w - ROW) / 2, 0], demo: [(ROW - DEMO.w) / 2, 0] };
export const PAIR_STACK: PairLayout = { w: NOTE.w, h: STACK, note: [0, (STACK - NOTE.h) / 2], demo: [0, (DEMO.h - STACK) / 2] };
/** El aviso solo (sin caricatura) y la caricatura sola. */
export const PAIR_NOTE: PairLayout = { w: NOTE.w, h: NOTE.h, note: [0, 0], demo: [0, 0] };
export const pairOf = (pose: ViewPose, demo: boolean): PairLayout => (!demo ? PAIR_NOTE : pose === 'side' ? PAIR_STACK : PAIR_ROW);

const CENTER: Record<ViewPose, Slots> = {
  up: [[0, -0.08], [0, -0.24], [0, 0.42], [0, -0.5]],
  prone: [[0, -0.06], [0, -0.32], [0.4, -0.12], [-0.4, -0.12]],
  supine: [[0, -0.52], [0, 0.5], [0, -0.75]],
  sky: [[0, -0.45], [0, -0.26], [0.6, -0.45], [-0.6, -0.45]],
  side: [[0.42, 0], [0.42, 0.45], [0.42, -0.45]],
};
const TOAST: Record<ViewPose, Slots> = {
  up: [[0, -0.4], [0, 0.4], [-0.5, -0.24], [0.5, -0.24]],
  prone: [[0, -0.02], [0, -0.38], [-0.55, -0.12], [0.55, -0.12], [0, 0.26]],
  supine: [[0, -0.6], [0, 0.5], [-0.75, -0.3], [0.75, -0.3]],
  sky: [[0.65, -0.32], [-0.65, -0.32], [0, -0.6]],
  side: [[0.34, -0.42], [0.34, 0.42], [0.6, 0]],
};
// (de lado, la x del aviso es lo alto del mundo o lo bajo, según el costado sobre el que estés)
const flip = (S: Slots): Slots => S.map(([x, y]) => [-x, y] as const);
const CENTER_SIDE = [flip(CENTER.side), CENTER.side], TOAST_SIDE = [flip(TOAST.side), TOAST.side];

/** Los huecos del aviso del centro y del breve en la postura `pose`; de lado, `up`: hacia dónde queda lo alto del mundo en la x del
 * aviso (1, a su derecha; −1, a su izquierda). */
export const centerSlots = (pose: ViewPose, up = 1): Slots => (pose === 'side' ? CENTER_SIDE[up > 0 ? 1 : 0] : CENTER[pose]);
export const toastSlots = (pose: ViewPose, up = 1): Slots => (pose === 'side' ? TOAST_SIDE[up > 0 ? 1 : 0] : TOAST[pose]);

/** Los avisos grandes, a `BIG_Z`: el logro y el panel entre oleadas, que nunca se pisan (de pie, el logro arriba y el panel justo
 * debajo; boca abajo, igual, más juntos; boca arriba, el panel hacia los pies). [x, y], con la x de lado como arriba. */
export const BIG_Z = -1.6;
export const TROPHY = { w: 1.25, h: 0.42 }, WAVE = { w: 1.2, h: 0.5 };
const BIG: Record<ViewPose, { trophy: readonly [number, number]; wave: readonly [number, number] }> = {
  up: { trophy: [0, 0.56], wave: [0, -0.02] },
  prone: { trophy: [0, 0.03], wave: [0, -0.52] },
  supine: { trophy: [0, 0.56], wave: [0, -0.86] },
  sky: { trophy: [0, 0.56], wave: [0, -0.66] },
  side: { trophy: [0.5, 0.56], wave: [0.5, -0.02] },
};
export const bigSpot = (pose: ViewPose, what: 'trophy' | 'wave'): readonly [number, number] => BIG[pose][what];
