"""El registro: cada función con @snd('nombre', L=…) hace un sonido; loop=True, un bucle (no se le recorta la cola)."""
from lib import *
from lib import kw as kfilt

REG = {}
_A = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ajustes.json')
AJ = __import__('json').load(open(_A)) if os.path.exists(_A) else {}


def snd(name, L=-14, loop=False, **kw):
    """L: lo fuerte que se oye (dB, 0,12 s). kw: lo de master()."""
    def d(fn):
        REG[name] = (fn, L, loop, kw)
        return fn
    return d


def make(name, aj=None):
    PAR.update(rasp=1.0, sub=1.0, sat=1.0, air=0.0, st=0.0)
    PAR.update(AJ.get(name, {}) if aj is None else aj)
    fn, L, loop, kw = REG[name]
    USED.clear()
    x = fn()
    if loop:
        x = x - x.mean()
        y = np.concatenate([x[-n(0.5):], x, x[: n(0.5)]])  # (filtrar en círculo: que el empalme siga siendo exacto)
        y = hp(y, kw.get('lo', 60))[n(0.5): -n(0.5)]
        y = y * db(L - 20 * np.log10(np.sqrt(np.mean(kfilt(y) ** 2)) + 1e-9))
        pk = np.max(np.abs(y))
        return y * min(1, 0.89 / pk)
    return master(x, L, **kw)


