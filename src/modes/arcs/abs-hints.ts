/**
 * Los indicadores de los abdominales (pedido del usuario: «se le debería indicar al usuario qué tiene que hacer en cada caso,
 * quizás con indicadores que queden a su izquierda, breves; por ejemplo, no se sabe qué tiene que hacer para sacar el escudo,
 * a veces le golpean cosas que caen del cielo y no se sabe qué son ni cómo esquivarlas»): de cada reto que llega, su nombre y
 * lo que hay que hacer, en pocas palabras. Lo pinta abs-hints-look.ts, a tu izquierda. Sin IWSDK (se prueba sola).
 */
import type { AbsKind } from './abs.js';
import type { AbossShot, AbsXKind } from './abs-plus.js';

/** Lo que se indica: un reto, o el jefe con lo que lanza o mareado. */
export type HintKey = AbsKind | AbsXKind | 'boss' | `boss-${AbossShot}` | 'boss-dizzy';

/** Cada reto: su nombre, lo que hay que hacer y su color (el del dibujo de su punto). */
export const ABS_HINT: Record<HintKey, { t: string; how: string; col: string }> = {
  beam: { t: 'Puente', how: 'Túmbate y aguanta debajo', col: '#c9b79a' },
  wave: { t: 'Fruta', how: 'Incorpórate y cómela', col: '#ffd166' },
  liana: { t: 'Liana con hormigas', how: 'Manos atrás, estira los brazos: la cabeza por encima', col: '#d0473a' },
  tilt: { t: 'Paso entre rocas', how: 'Siéntate e inclínate al hueco', col: '#9ad0ff' },
  tunnel: { t: 'Cascada', how: 'Medio tumbado, aguanta', col: '#7fd4ff' },
  reach: { t: 'Sandía', how: 'Incorpórate y tócala', col: '#5cff9d' },
  grab: { t: 'Piña', how: 'Gira y cógela cruzando', col: '#ffd166' },
  zig: { t: 'Rápidos en zigzag', how: 'Medio tumbado, de hueco a hueco', col: '#9ad0ff' },
  long: { t: 'Peña larga', how: 'Inclínate, a la liana y aguanta', col: '#c9b79a' },
  twist: { t: 'Uvas', how: 'Gira y cógelas cruzando', col: '#c99bff' },
  snake: { t: 'Perlas', how: 'Cógelas con la cabeza', col: '#ffd166' },
  shield: { t: 'Bolas de plasma', how: 'Medio tumbado, brazos arriba ante la cara: escudo', col: '#3cf0c6' },
  bugs: { t: 'Bichos', how: 'Abdominal explosivo: la onda los revienta', col: '#ffe14d' },
  boss: { t: 'El jefe', how: 'Esquiva lo que lanza', col: '#ff3b5c' },
  'boss-high': { t: 'Piedra alta', how: 'Túmbate', col: '#ff3b5c' },
  'boss-low': { t: 'Piedra que rueda', how: 'Incorpórate', col: '#ff3b5c' },
  'boss-side': { t: 'Piedra a la cara', how: 'Aparta la cabeza', col: '#ff3b5c' },
  'boss-dizzy': { t: 'Jefe mareado', how: 'Abdominal explosivo', col: '#fff27a' },
};

/** La mano con que se coge una fruta a un lado (`side`: +1, a tu derecha): la contraria, cruzando (así gira el
 * tronco), también al pasar entre las rocas del zigzag y al agarrar la liana de la peña larga. 'I' o 'D'; '' si no va con una mano concreta. */
export function absHand(kind: string, side: number): '' | 'I' | 'D' {
  if (kind === 'grab' || kind === 'twist' || kind === 'zig' || kind === 'long') return side > 0 ? 'I' : 'D';
  return '';
}

/** Lo que dice el indicador de un reto (con la mano, si la pide). */
export function absHintText(key: HintKey, side: number): { t: string; how: string; col: string } {
  const H = ABS_HINT[key], hand = absHand(key, side);
  return hand ? { ...H, how: `${H.how}: mano ${hand === 'I' ? 'izquierda (I)' : 'derecha (D)'}` } : H;
}
