"""El ambiente: agua, viento, pájaros y lo que se oye a lo lejos."""
from reg import *


def viento(d, seed, base=420, hollow=5.0):
    r = rng(('viento', seed))
    slow = lambda c, k: k * (lambda q: q / np.std(q))(lp(r.standard_normal(n(d) + n(2)), c)[n(2):])
    x = pink(d, ('v', seed))
    y = sweep(x, base * 2 ** np.clip(slow(.5, .45), -1, 1), .9, 'lp')
    for k, q, g in ((1.0, hollow, 1.2), (1.9, hollow * 1.6, .7), (3.3, hollow * 1.2, .35)):
        y = y + g * sweep(pink(d, ('v', seed, k)), base * k * 2 ** np.clip(slow(.7, .4), -1, 1), q) * np.clip(1 + slow(.8, .5), .15, 2.4)
    return y * np.clip(1 + slow(.6, .28), .4, 1.8)


def cose(xs, d, xf=1.0, seed=0, gap=0.0, g=2.0):
    """Un fondo largo cosido con trozos de grabaciones reales, fundidos uno con otro."""
    r = rng(('cose', seed))
    y = np.zeros(n(d + 20))
    t, j, last = 0.0, 0, -1
    while t < d + xf:
        k = int(r.integers(0, len(xs)))
        if k == last:
            k = (k + 1) % len(xs)
        last = k
        x = lv(xs[k]) * db(float(r.uniform(-g, g)))
        u = np.linspace(0, np.pi / 2, min(n(xf), len(x) // 2))
        x = x.copy()
        x[: len(u)] *= np.sin(u)
        x[-len(u):] *= np.cos(u)
        i = n(t)
        y[i: i + len(x)] += x[: len(y) - i]
        t += len(x) / SR - xf + gap
        j += 1
    return y[: n(d + xf)]


@snd('ambiente-isla', L=-22, loop=True)
def _():
    # la playa: cada ola llega, rompe y se retira; debajo, el mar abierto y la brisa
    d, xf = 22.0, 2.0
    r = rng('isla')
    y = np.zeros(n(d + xf) + n(8))
    t, j = 0.0, 0
    while t < d + xf - 1:
        w = lead(src(f'oga:ocean_wave-{(2, 4, 3, 1)[j % 4]}'))
        w = pitch(w, float(r.uniform(-2, 0)), 1.35)
        L = len(w) / SR
        w = w * swell(L, .38, 1.1, 1.3)[: len(w)] if len(swell(L, .38, 1.1, 1.3)) >= len(w) else w
        i = n(t)
        y[i: i + len(w)] += (lv(lp(w, 7000)) * db(float(r.uniform(-4, 0))))[: len(y) - i]
        t += L * .62 + float(r.uniform(.2, 1.3))
        j += 1
    sea = lp(brown(d + xf, 'mar') + .5 * pink(d + xf, 'mar2'), 900)
    y = y[: n(d + xf)] + lv(sea, -27) + lv(viento(d + xf, 'isla', 380), -30)
    return looped(y, xf)

@snd('ambiente-naturaleza', L=-24, loop=True, lo=90)
def _():
    # la brisa entre las hojas: rachas que llegan, mueven las ramas y se van
    d, xf = 22.0, 2.0
    r = rng('hojas')
    N = n(d + xf)
    e = lp(r.standard_normal(N + n(3)), .22)[n(3):]
    e = np.clip(.5 + .45 * e / np.std(e), .06, 1.6)
    hj = [lead(src(f'oga:leaves-{k}')) for k in (2, 4, 3)]
    h = lp(sum(grains(q, d + xf, .8, 2.2, ('hojas', i), 2) for i, q in enumerate(hj)), 9000)
    v = viento(d + xf, 'bosque', 420, 5)
    return looped(lv(h * e ** 1.3, -14) + lv(v * (.5 + .5 * e), -17), xf)

@snd('rio', L=-21, loop=True, lo=90)
def _():
    # el río: el arroyo que corre entre las piedras, de cerca y de lejos
    d, xf = 16.0, 1.5
    a = cose([lead(src('oga:water_flow-2'))[n(.5): n(8.2)], pitch(lead(src('oga:water_flow-2'))[n(.8): n(7.8)], 2, 1)], d, xf, 'rio', 0, .5)
    b = speed(cose([lead(src('oga:rain-1'))[n(.5): n(14)]], d * .75, .8, 'rio2', 0, .5), .72)[: len(a)]
    b = np.pad(b, (0, max(0, len(a) - len(b))))
    w = lp(brown(d + xf, 'cauce'), 420)[: len(a)]
    return looped(lv(a, -14) + lv(lp(hp(b, 500), 5500), -24), xf)

@snd('lluvia', L=-21, loop=True, lo=90)
def _():
    # la lluvia: la cortina de fondo y las gotas cercanas
    d, xf = 16.0, 1.5
    a = cose([lead(src('oga:rain-2'))[n(.5): n(10.4)], pitch(lead(src('oga:rain-2'))[n(1): n(10)], 1.5, 1)], d, xf, 'lluvia', 0, .5)
    f = bp(white(d + xf, 'cortina'), 1800, 9500)[: len(a)]
    g = crackle(d + xf, 60, 'gotas', 1200, 6500, .0016)[: len(a)]
    return looped(lv(a, -14) + lv(f, -21) + lv(g, -21), xf)

@snd('viento', L=-21, loop=True)
def _():
    # el aire en la cara, volando
    d, xf = 12.0, 1.5
    v = viento(d + xf, 'vuelo', 480, 5)
    b = bp(pink(d + xf, 'cara'), 700, 6000)
    r = rng('cara')
    e = lp(r.standard_normal(n(d + xf) + n(1)), 2.2)[n(1):]
    return looped(lv(lp(v, 1500), -14) + lv(b * np.clip(1 + .3 * e / np.std(e), .3, 2), -25), xf)

@snd('remolino', L=-19, loop=True)
def _():
    # el remolino que chupa: el agua que gira y el hueco del centro
    d, xf = 8.0, 1.0
    t = np.arange(n(d + xf)) / SR
    a = cose([lead(src('oga:water_flow-3'))[n(.4): n(6.8)]], d, xf, 'rem', 0, .5)
    g = .65 + .35 * np.sin(2 * np.pi * 1.25 * t)[: len(a)]
    s = sweep(pink(d + xf, 'rem'), 360 * 2 ** (.7 * np.sin(2 * np.pi * 1.25 * t)), 3.2)[: len(a)]
    b = cose([lead(src('oga:bubbles-1'))[: n(4)], speed(lead(src('oga:bubbles-1'))[: n(4)], .8)], d, xf, 'burb', 0, .5)[: len(a)]
    return looped(lv(a, -14) + lv(s, -20) + lv(b * g, -17), xf)

@snd('arco-zumbido', L=-23, loop=True, lo=70)
def _():
    # el láser del arco: energía contenida
    d = 5.0
    r = rng('arcoz')
    w = lp(r.standard_normal(n(d) + n(1)), 2)[n(1):]
    w = w / np.std(w)
    h = saw(np.full(n(d), 110.0), None, 30) + .8 * saw(110.6 * 2 ** (.006 * w), None, 30) + .4 * saw(np.full(n(d), 220.4), None, 14)
    h = sweep(h, 1100 * 2 ** (.35 * w), 1.6, 'lp')
    z = bp(white(d, 'az') * (.4 + .6 * np.abs(np.sin(2 * np.pi * 55 * np.arange(n(d)) / SR)) ** 4), 2500, 8000)
    return looped(lv(h, -14) + lv(z * np.clip(1 + .5 * w, .1, 2), -23), 1.0)


# ---------------------------------------------------------------- lo que canta y lo que cruje
_B = [('oga:bird-5', 0, 2.7, 0), ('oga:bird-1', .2, 2.2, 0), ('oga:bird-2', .3, 2.4, 1), ('oga:bird-3', .1, 2.2, 0)]
for _i in range(4):
    @snd('pajaro' + S(_i), L=-20, lo=900)
    def _(i=_i):
        f, a, b, st = _B[i]
        x = fade(hp(lead(src(f))[n(a): n(b)], 1100, 4), .02, .15)
        return room(speed(x, 2 ** (st / 12)), .9, -13, seed='bosque')

for _i in range(3):
    @snd('metal-lejano' + S(_i), L=-22)
    def _(i=_i):
        # un golpe de hierro al otro lado de la fortaleza: casi todo es la nave
        a = hit(src(('oga:clang-1', 'oga:clang-2', 'oga:clang-3')[i]))
        p = plate((148, 122, 181)[i], 22, 1.2, .3, ('lejos', i), tilt=.35, damp=.45)
        y = mix((lv(lp(speed(a, .7), 1700)), 0, 0), (lv(lp(p, 1500)), 0, -4))
        return lp(room(y, 2.6, -3, seed='fortaleza', bright=.5, pre=.03), 2600)

for _i in range(3):
    @snd('crujido' + S(_i), L=-18)
    def _(i=_i):
        # la cuerda que se tensa: la madera y las fibras que rechinan al cargar el peso
        a = lead(src(('rpg:doorOpen_2', 'rpg:doorOpen_1', 'rpg:doorOpen_2')[i]))
        a = a[n((.05, .1, .55)[i]):][: n(.8)]
        c = lead(src(('rpg:creak2', 'rpg:creak1', 'rpg:creak2')[i]))
        c = speed(c, (.42, .38, .5)[i])[: n(.8)]
        g = 1 + .5 * lp(rng(('cr', i)).standard_normal(len(c) + n(1)), 40)[n(1):] / .04
        c = drive(norm(c * np.clip(g, .1, 2)), 3)
        l = lead(src(('rpg:cloth1', 'rpg:cloth3', 'rpg:clothBelt2')[i]))
        k = hit(src('oga:twig_snap'))[: n(.1)] if has('oga:twig_snap') else hit(src('oga:wood_chop-3'))[: n(.08)]
        y = mix((lv(a), 0, -2), (lv(eq(c, (700, 3, 1), ('hi', 3500, -4))), .04, 0), (lv(speed(l, .8)), 0, -6), (lv(speed(k, .8)), .3, -9))
        return room(y, .3, -19, seed='aire libre')


# ---------------------------------------------------------------- el foso, el remolino y los portales
@snd('caida-foso', L=-11)
def _():
    # el foso: te tragan, y lo que vive dentro se revuelve
    s = [hit(src(f'oga:squish-{k}')) for k in (3, 1, 4, 5)]
    L = [(lv(speed(s[j % 4], (.6, .7, .55, .65)[j % 4])), .1 + .16 * j + .03 * (j % 2), -7 - j * .8) for j in range(6)]
    b = lead(src('oga:bubbles-1'))[: n(1.6)]
    a = pitch(lead(src('oga:roar-3'), .1)[n(.6): n(2.0)], 3, 1)
    y = mix(*L, (lv(speed(b, .75)[: n(1.6)] * swell(1.6, .25, 1, 1.4)), 0, -2), (lv(a * swell(len(a) / SR, .35, 1, 1.4)[: len(a)]), .15, 0), (lv(thump(52, .7, .18, 2.4)), 0, -4), (lv(swish(.6, [(0, 1800), (1, 200)], q=.8, peak=.15, seed='foso')), 0, -5))
    return room(y, .9, -13, seed='sala grande', bright=.6)

@snd('remolino-engulle', L=-11)
def _():
    # el remolino te traga: la succión que se acelera y se cierra
    d = 1.5
    t = np.arange(n(d)) / SR
    w = pitch(lead(src('oga:water_flow-3'))[: n(d)], 2, 1)[: n(d)]
    f = curve([(0, 240), (1.05, 1900), (1.2, 500), (d, 120)], d, 'exp')
    g = 1 + .5 * np.sin(2 * np.pi * np.cumsum(curve([(0, 3), (1.1, 15), (d, 16)], d)) / SR)
    s = sweep(pink(d, 'eng'), f, 2.4) * g * curve([(0, .1), (1.05, 1), (1.25, .5), (d, 0)], d)
    return room(mix((lv(s), 0, 0), (lv(np.pad(w, (0, n(d) - len(w))) * curve([(0, .3), (1.0, 1), (d, 0)], d)), 0, -4), (lv(lead(src('oga:bubbles-1'))[: n(1.3)] * curve([(0, .4), (1.0, 1), (1.3, 0)], 1.3)), 0, -4), (lv(thump(50, .5, .13)), 1.08, -2)), .8, -14, seed='sala grande')

@snd('remolino-cierra', L=-12)
def _():
    # se cierra: el último sorbo y el «plop» del agua al juntarse
    d = .7
    s = sweep(pink(d, 'cie'), curve([(0, 420), (.4, 2300), (d, 900)], d, 'exp'), 2.4) * curve([(0, 0), (.38, 1), (.46, .15), (d, 0)], d)
    o = hit(src('oga:bubbles-3'))
    p = hit(src('oga:splash-4'))
    return room(mix((lv(s), 0, -2), (lv(speed(o, .7)), .4, 0), (lv(p), .42, -6), (lv(thump(64, .4, .1, 1.6)), .4, -3)), .8, -14, seed='sala grande')

@snd('portal', L=-12)
def _():
    # el portal: la luz que gira, se abre y te deja al otro lado
    d = 1.7
    t = np.arange(n(d)) / SR
    a = swish(d, [(0, 260), (.55, 3400), (.7, 1500), (1, 400)], q=.9, peak=.55, a=1.8, b=1.8, seed='portal') * (1 + .18 * np.sin(2 * np.pi * np.cumsum(curve([(0, 3), (1, 7), (d, 4)], d)) / SR))
    M = lambda m: 440 * 2 ** ((m - 69) / 12)
    c = sum(tone(M(m) * 2 ** (.004 * np.sin(2 * np.pi * (4 + k) * t)), None, ((1, 1), (2, .3))) for k, m in enumerate((50, 57, 62, 66, 69))) * swell(d, .58, 1.6, 1.8)
    s = crackle(d, np.array([20, 120, 260, 60, 10]), 'portal', 5000, 13000, .003) * swell(d, .6, 1.4, 1.6)
    return room(mix((lv(a), 0, 0), (lv(chorus(c, .9, .5)), 0, -3), (lv(s), 0, -13), (lv(thump(56, .6, .16, 1.6)), .95, -5)), 1.2, -12, seed='sala grande')
