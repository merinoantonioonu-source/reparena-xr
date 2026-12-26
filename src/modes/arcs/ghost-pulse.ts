/** Cómo late la cabeza fantasma de los abdominales (pura; la pinta ghost-head.ts): su brillo, su parpadeo y su temblor de holograma. */

/** Cada cuánto parpadea (s, de media) y lo que tarda en cerrar, lo que aguanta cerrada y lo que tarda en abrir. */
const BLINK = 3.4, SHUT = 0.08, HELD = 0.05, OPEN = 0.13;

/** El brillo (0,86 a 1), el párpado (0 abierto, 1 cerrado) y el temblor (altura, ancho y lo que se corre la franja, m) en cada instante. */
export function ghostPulse(t: number): { glow: number; lid: number; y: number; w: number; dx: number } {
  const beat = Math.floor(t / BLINK), own = Math.abs(Math.sin(beat * 12.9898) * 43758.5453) % 1;
  // (parpadea cada tres segundos y pico, nunca a compás, y a veces dos veces seguidas)
  const lidAt = (d: number): number => (d < 0 || d > SHUT + HELD + OPEN ? 0 : d < SHUT ? d / SHUT : d < SHUT + HELD ? 1 : 1 - (d - SHUT - HELD) / OPEN);
  const d = t - beat * BLINK - 0.4 - 2.2 * own, lid = Math.max(lidAt(d), own > 0.72 ? lidAt(d - 0.36) : 0);
  const slot = Math.floor(t * 1.7), jit = Math.abs(Math.sin(slot * 78.233) * 12543.123) % 1, into = t * 1.7 - slot;
  const dx = jit > 0.7 && into < 0.16 ? 0.011 * (jit > 0.85 ? 1 : -1) : 0;
  return { glow: 0.93 + 0.07 * Math.sin(t * 2.6), lid: lid * lid * (3 - 2 * lid), y: 0.12 - 0.26 * ((jit * 7.3) % 1), w: 0.02 + 0.02 * ((jit * 3.1) % 1), dx };
}
