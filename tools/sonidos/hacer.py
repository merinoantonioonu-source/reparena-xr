"""Hace los sonidos de serie (en paralelo) y los guarda en sounds/de-serie/: hacer.py [grupo…] [-n nombre…]

Grupos: avisos, golpes, monstruos, espadas, ambiente. En los nombres vale el asterisco: -n 'voz-*'. Ver LEEME.md."""
import sys, os, time, importlib
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from concurrent.futures import ProcessPoolExecutor

OUT = os.path.join(AQUI, '..', '..', 'sounds', 'de-serie')
GRUPOS = ['avisos', 'golpes', 'monstruos', 'espadas', 'ambiente']


def uno(a):
    g, name = a
    import reg, lib
    if name not in reg.REG:
        sys.modules.pop('g_' + g, None)
    importlib.import_module('g_' + g)
    x = reg.make(name)
    lib.save(os.path.join(OUT, name + '.ogg'), x)
    return f"{name:24s} {len(x) / lib.SR:5.2f} s  fuerte {lib.loud(x):6.1f} dB  {' '.join(sorted(lib.USED))}"


if __name__ == '__main__':
    A, nombres = sys.argv[1:], None
    if '-n' in A:
        i = A.index('-n'); nombres = A[i + 1:]; A = A[:i]
    import reg
    W = []
    for g in A or GRUPOS:
        reg.REG.clear()
        importlib.import_module('g_' + g)
        W += [(g, k) for k in reg.REG if not nombres or any(k == q or (q.endswith('*') and k.startswith(q[:-1])) for q in nombres)]
    t = time.time()
    with ProcessPoolExecutor(4) as ex:
        for linea in ex.map(uno, W):
            print(linea)
    print(f'{len(W)} sonidos en {time.time() - t:.0f} s')
