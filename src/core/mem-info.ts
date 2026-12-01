/**
 * Lo que ocupa la memoria, para el diagnóstico (con el del usuario: tras volar sobre el mapa todo iba a saltos hasta salir de
 * la VR, y no se sabía qué se quedaba ocupado). El navegador de las Quest (Chrome) dice lo que ocupa lo del juego en
 * JavaScript; otros navegadores, nada.
 */
export function jsHeap(): string {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
  return m ? ` · JS ${Math.round(m.usedJSHeapSize / 1048576)} de ${Math.round(m.jsHeapSizeLimit / 1048576)} MB` : '';
}
