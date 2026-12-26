"""Las espadas: la de acero y la láser."""
from reg import *


def acero(f, d, seed, tau=.35):
    """La hoja que canta: modos de barra, altos y largos, que baten."""
    k = [1, 2.76, 5.40, 8.93, 13.3]
    return norm(modal([f * q * z for q in k for z in (1, 1.004)], [tau / (1 + .5 * j) for j in range(5) for _ in (0, 1)], [a for a in (.5, 1, .8, .5, .3) for _ in (0, 1)], d, seed, 2))


def haz(f, d, seed=0):
    """El haz láser: un zumbido grave y lleno que tiembla."""
    fr = np.broadcast_to(f, (n(d),)).astype(float)
    t = np.arange(n(d)) / SR
    x = saw(fr, None, 26, .9) + .8 * saw(fr * 1.008, None, 26, .9) + .5 * saw(fr * .5, None, 20)
    return x * (1 + .12 * np.sin(2 * np.pi * 9.5 * t) + .08 * np.sin(2 * np.pi * 50 * t))


for _i in range(3):
    @snd('espada-aire' + S(_i), L=-17)
    def _(i=_i):
        # el tajo al aire: fino, rápido y con el filo que silba
        d = (.3, .26, .34)[i]
        a = swish(d, [(0, 700), (.45, (3800, 4600, 3300)[i]), (1, 900)], q=1.3, peak=.48, a=2.6, b=2.4, seed=('tajo', i))
        b = swish(d, [(0, 300), (.5, 1100), (1, 350)], q=.8, peak=.45, a=2, b=2, seed=('tajo2', i))
        z = sweep(white(d, i), curve([(0, 2600), (.45 * d, 6200), (d, 3000)], d, 'exp'), 16) * swell(d, .5, 3, 3)
        return room(mix((lv(a), 0, 0), (lv(b), 0, -5), (lv(z), 0, -11)), .25, -21, seed='aire libre')

    @snd('espada-aire-laser' + S(_i), L=-15)
    def _(i=_i):
        # la láser al moverse: el zumbido que se dobla con el gesto
        d = (.42, .36, .48)[i]
        f = curve([(0, 92), (.42 * d, (168, 185, 152)[i]), (d, 88)], d, 'exp')
        h = sweep(haz(f, d), curve([(0, 420), (.45 * d, 2900), (d, 380)], d, 'exp'), 1.3, 'lp') * swell(d, .45, 1.6, 1.8)
        a = swish(d, [(0, 500), (.45, 2200), (1, 500)], q=.8, peak=.45, a=2, b=2, seed=('las', i))
        return room(mix((lv(h), 0, 0), (lv(a), 0, -6)), .25, -21, seed='nave')

for _i in range(2):
    @snd('desenvainar' + S(_i), L=-17, lo=160, keep=.62, out=.14)
    def _(i=_i):
        # una hoja grande que sale de su funda (los robots de Arcos): el roce del acero, que sube, y lo que canta al soltarse
        k = hit(src(('rpg:drawKnife1', 'rpg:drawKnife3')[i]))[: n(.42)]
        d = .3
        z = sweep(white(d, ('saca', i)), curve([(0, 1500), (.8 * d, (5200, 4700)[i]), (d, 4200)], d, 'exp'), 5) * swell(d, .72, 1.7, 1.2)
        g = sweep(pink(d, ('saca2', i)), curve([(0, 420), (d, 1100)], d, 'exp'), 1.4) * swell(d, .6, 1.4, 1.4)
        c = acero((1240, 1130)[i], .5, ('canta', i), .12)
        y = mix((lv(speed(k, .84)), 0, 0), (lv(z), 0, -6), (lv(g), 0, -8), (lv(c), .2, -12))
        return room(eq(y, (3400, -2, .8)), .3, -19, seed='aire libre')

for _i in range(2):
    @snd('espada-corte' + S(_i), L=-13)
    def _(i=_i):
        # la hoja que parte algo: el filo que entra y lo que se abre
        k = hit(src(('rpg:knifeSlice', 'rpg:knifeSlice2')[i]))[: n(.3)]
        w = hit(src(('oga:wood_chop-4', 'oga:wood_chop-2')[i]))
        a = swish(.22, [(0, 1500), (.3, 5200), (1, 1400)], q=1, peak=.25, seed=('corte', i))
        y = mix((lv(a), 0, 0), (lv(k), .02, -4), (lv(speed(w, 1.1)), .05, -4), (lv(acero(1150, .5, i, .16)), .05, -10), (lv(hit(src('imp:impactPunch_medium_000'))), .05, -7))
        return room(y, .3, -19, seed='aire libre')

    @snd('espada-corte-laser' + S(_i), L=-12.5)
    def _(i=_i):
        d = .55
        t = np.arange(n(d)) / SR
        q = bp(white(d, i) * (.35 + .65 * np.abs(np.sin(2 * np.pi * 60 * t)) ** 3), 1800, 9000) * decay(d, .13, .004)
        f = curve([(0, 210), (.08, 120), (d, 88)], d, 'exp')
        h = sweep(haz(f, d), curve([(0, 3800), (.12, 1600), (d, 300)], d, 'exp'), 1.4, 'lp') * decay(d, .16, .003)
        y = mix((lv(q), .01, 0), (lv(h), 0, -2), (lv(crackle(d, np.array([500, 160, 30]), ('cl', i), 2500, 11000)), 0, -8), (lv(hit(src('imp:impactPunch_medium_001'))), 0, -7))
        return room(y, .35, -18, seed='nave')

    @snd('espada-golpe' + S(_i), L=-10.5)
    def _(i=_i):
        # el tajo cargado que da en el robot: acero contra chapa
        a = hit(src(('oga:hammer-5', 'oga:clang-4')[i]))
        m = hit(src(f'imp:impactMetal_light_00{i}'))
        p = plate((262, 312)[i], 26, .7, .13, ('golpe', i), tilt=.1, damp=.25, hard=2)
        b = hit(src(f'imp:impactPunch_heavy_00{i}'))
        y = mix((lv(acero((940, 1060)[i], .9, i, .3)), 0, -4), (lv(speed(a, .8)), 0, -4), (lv(speed(m, .7)), 0, -1), (lv(drive(norm(p) * .7, 1.8)), 0, -3), (lv(b), 0, -3), (lv(swish(.2, [(0, 4000), (1, 900)], peak=.1, seed=i)), 0, -9))
        return room(eq(y, (3600, -2.5, .8)), .45, -17, seed='nave')

    @snd('espada-golpe-laser' + S(_i), L=-10.5)
    def _(i=_i):
        d = .7
        t = np.arange(n(d)) / SR
        z = bp(white(d, ('gl', i)) * (.3 + .7 * np.abs(np.sin(2 * np.pi * 55 * t)) ** 4), 1500, 8500) * decay(d, .15, .001)
        f = curve([(0, 340), (.05, 130), (d, 76)], d, 'exp')
        h = sweep(haz(f, d), curve([(0, 5200), (.1, 1500), (d, 260)], d, 'exp'), 1.4, 'lp') * decay(d, .18, .001)
        b = hit(src(f'imp:impactPunch_heavy_00{i}'))
        m = hit(src(f'imp:impactMetal_light_00{i + 1}'))
        y = mix((lv(z), 0, -1), (lv(h), 0, 0), (lv(b), 0, -2), (lv(speed(m, .6)), 0, -7), (lv(crackle(d, np.array([600, 200, 60, 10]), ('gc', i), 2500, 11000)), 0, -8))
        return room(y, .45, -17, seed='nave')

    @snd('espada-bloqueo' + S(_i), L=-10)
    def _(i=_i):
        # parar el golpe: el choque limpio y la hoja que canta
        a = hit(src(('oga:hammer-3', 'oga:hammer-5')[i]))
        k = hit(src(f'imp:impactMetal_light_00{(2, 0)[i]}'))
        s = lead(src('rpg:drawKnife1'))[: n(.2)]
        y = mix((lv(acero((1244, 1108)[i], 1.2, i + 4, .5)), 0, 0), (lv(a), 0, -3), (lv(k), 0, -2), (lv(s), .01, -10), (lv(hit(src('imp:impactPunch_medium_002'))), 0, -5))
        return room(eq(y, (4200, -3, .8)), .6, -15, seed='nave')

    @snd('espada-bloqueo-laser' + S(_i), L=-10)
    def _(i=_i):
        d = .8
        t = np.arange(n(d)) / SR
        f = curve([(0, 250), (.06, 176), (d, 98)], d, 'exp') * (1.2, 1.1)[i]
        h = sweep(haz(f, d), curve([(0, 6000), (.15, 2400), (d, 320)], d, 'exp'), 1.5, 'lp') * decay(d, .2, .001)
        z = bp(white(d, ('bl', i + 1)) * (.25 + .75 * np.abs(np.sin(2 * np.pi * 50 * t)) ** 6), 2200, 10000) * curve([(0, 1), (.25, .7), (d, 0)], d) ** 1.4
        y = mix((lv(h), 0, 0), (lv(z), 0, -2), (lv(hit(src('imp:impactPunch_heavy_002'))), 0, -4), (lv(crackle(d, np.array([700, 300, 80, 10]), ('bc', i + 1), 2500, 12000)), 0, -7), (lv(fm(np.full(n(d), 587.0), 1.41, 2.4 * np.exp(-t / .08)) * decay(d, .14)), 0, -8))
        return room(y, .5, -16, seed='nave')

    @snd('espada-choque-laser' + S(_i), L=-12)
    def _(i=_i):
        # el haz roza algo duro: el estallido de luz y las chispas que saltan
        d = .5
        t = np.arange(n(d)) / SR
        f = curve([(0, 330), (.06, 190), (d, 110)], d, 'exp') * (1.24, 1.12)[i]
        h = sweep(haz(f, d), curve([(0, 7000), (.1, 2200), (d, 420)], d, 'exp'), 1.2, 'lp') * decay(d, .09, .001)
        z = sweep(white(d, ('ch', i + 1)), curve([(0, 7500), (.2, 4200), (d, 3000)], d, 'exp'), .8) * decay(d, .06, .001)
        k = hit(src(f'imp:impactMetal_light_00{i + 2}'))
        c = crackle(d, np.array([420, 140, 40, 5]), ('cc', i + 1), 3000, 12000)
        y = mix((lv(z), 0, 0), (lv(h), 0, -4), (lv(speed(k, 1.15)), 0, -4), (lv(c), .01, -5), (lv(fm(np.full(n(d), 780.0 + 90 * i), 1.41, 2 * np.exp(-t / .05)) * decay(d, .09)), 0, -8))
        return room(y, .4, -17, seed='nave')


@snd('espada-cargada', L=-23, loop=True, lo=80)
def _():
    # la hoja cargada: corriente que corre por el filo, con chispas sueltas
    d = 5.0
    t = np.arange(n(d)) / SR
    r = rng('cargada')
    len_ = lambda c, k: k * (lambda q: q / np.std(q))(lp(r.standard_normal(n(d) + n(1)), c)[n(1):])
    h = (tone(120.0, d, ((1, .6), (2, 1), (3, .5), (4, .6), (6, .35), (8, .2)))) * (1 + len_(3, .18))
    z = bp(white(d, 'z') * (.3 + .7 * np.abs(np.sin(2 * np.pi * 60 * t)) ** 5), 2400, 9000) * np.clip(.5 + len_(4, .5), .05, 2)
    c = crackle(d, 26, 'cargada', 2500, 11000, .0009)
    return looped(mix((lv(h), 0, 0), (lv(z), 0, -5), (lv(c), 0, -5)), 1.0)

@snd('espada-laser-zumbido', L=-24, loop=True, lo=60)
def _():
    # la láser encendida: grave, viva y constante
    d = 5.0
    r = rng('laser')
    w = lp(r.standard_normal(n(d) + n(1)), 1.4)[n(1):]
    return looped(lp(haz(92 * 2 ** (.02 * w / np.std(w)), d), 900) * (1 + .1 * w / np.std(w)), 1.0)
