// Los indicadores de los abdominales: cada reto (y el jefe) dice qué hacer, en pocas palabras, y la mano de cada fruta.
import { describe, expect, it } from 'vitest';
import { ABS_KINDS } from '../../src/modes/arcs/abs';
import { ABSX_KINDS } from '../../src/modes/arcs/abs-plus';
import { ABS_HINT, absHand, absHintText } from '../../src/modes/arcs/abs-hints';

describe('los indicadores de los abdominales', () => {
  it('cada reto tiene el suyo, breve', () => {
    for (const k of [...ABS_KINDS, ...ABSX_KINDS, 'boss-high', 'boss-low', 'boss-side', 'boss-dizzy'] as const) {
      const H = ABS_HINT[k];
      expect(H, k).toBeTruthy();
      expect(H.t.length).toBeLessThanOrEqual(20);
      expect(H.how.length).toBeLessThanOrEqual(52);
    }
  });
  it('la piña, con la mano de su lado; las uvas, cruzando', () => {
    expect(absHand('grab', 1)).toBe('D');
    expect(absHand('grab', -1)).toBe('I');
    expect(absHand('twist', 1)).toBe('I');
    expect(absHand('twist', -1)).toBe('D');
    expect(absHand('beam', 1)).toBe('');
    expect(absHintText('twist', 1).how).toContain('izquierda');
  });
});
