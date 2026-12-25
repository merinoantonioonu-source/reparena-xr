"""Las voces: cada bicho, con su garganta (perros, ranas, vacas, cuervos y gruñidos de verdad, moldeados), y sus pasos."""
from reg import *


def lvs(x):
    return lv(x) if PAR['sub'] else x * 0


def body(*L, rt=0.35, wet=-18, sat=1.4, eqs=(), dur=None):
    y = mix(*L)
    y = drive(norm(y) * 0.9, sat * PAR['sat']) if sat else y
    if PAR['st']:
        y = speed(y, 2 ** (PAR['st'] / 12))
    if PAR['air']:
        y = eq(y, ('hi', 2500, PAR['air']))
    if eqs:
        y = eq(y, *eqs)
    if dur:
        y = y[: n(dur)] * curve([(0, 1), (dur * 0.7, 1), (dur, 0)], dur)[: len(y[: n(dur)])]
    return room(y, rt, wet, seed='garganta', bright=0.8)


# ---------------------------------------------------------------- los de tierra
for _i in range(3):
    @snd('rugido-diablillo' + S(_i), L=-12)
    def _(i=_i):
        # el diablillo: un gruñido rasposo y burlón, de garganta pequeña
        a = lead(src(('dm:dsbgsit1', 'dm:dsbgsit2', 'dm:dsbgdth1')[i]))[: n(0.75)]
        b = lead(src(('oga:zombie-3', 'oga:zombie-5', 'oga:zombie-3')[i]))
        b = pitch(b, (6, 5, 8)[i], (0.85, 1, .8)[i])
        c = lead(src('oga:cat-3'), 0.2)[: n(0.7)]
        a = speed(a, (1.02, 1.0, 1.05)[i])
        r = rasp(b, 44, 0.6, i)
        return body((lv(a), 0, 0), (lv(r), 0.02, -2), (lv(speed(c, 1.15)), 0.04, -10), (lv(air(a, 3000, 10000, i, 8, .4)), 0, -12), sat=1.7, eqs=((420, -2, 1), (1900, 3, .9)), dur=(0.85, 0.9, 0.75)[i])

for _i in range(3):
    @snd('rugido-puglin' + S(_i), L=-12)
    def _(i=_i):
        # el puglin: un perrillo rabioso con garganta de duende (dos ladridos y el gruñido que queda)
        d1, d2 = lead(src(('oga:dog-2', 'oga:dog-1', 'oga:dog-3')[i])), lead(src(('oga:dog-1', 'oga:dog-2', 'oga:dog-2')[i]))
        g = rasp(pitch(lead(src(('oga:zombie-5', 'oga:zombie-3', 'oga:zombie-4')[i])), (9, 11, 10)[i], .8), 52, .7, i)
        k = lead(src(('oga:frog-3', 'oga:frog-2', 'oga:frog-3')[i]))[: n(.35)]
        t = (0.2, 0.17, 0.23)[i]
        L = [(lv(speed(d1, 1.12)), 0.0, 0), (lv(speed(d2, 1.2)), t, -1), (lv(g), 0.0, -4), (lv(speed(k, 1.1)), 0.05, -9), (lv(air(speed(d1, 1.12), 3000, 9500, i)), 0, -13)]
        if i == 2:
            L.append((lv(speed(d1, 1.25)), 0.42, -2))
        return body(*L, sat=1.8, eqs=((900, 2, .9),), dur=(0.7, 0.65, 0.8)[i])

for _i in range(3):
    @snd('rugido-zombi' + S(_i), L=-13)
    def _(i=_i):
        # el zombi: el lamento ronco de una garganta seca
        a = lead(src(('oga:zombie-1', 'oga:zombie-5', 'oga:zombie-4')[i]), 0.05)
        a = pitch(a[: n((1.6, .65, .83)[i])], (0, -3, -2)[i], (1, 1.9, 1.45)[i])
        b = sub(a, 0.62)
        return body((lv(a), 0, 0), (lv(b), 0.02, -7), (lv(air(a, 1800, 7000, i, 14)), 0, -13), sat=1.3, eqs=((2400, 2, .8), ('lo', 110, -4)), dur=(1.6, 1.2, 1.2)[i])

for _i in range(3):
    @snd('rugido-zombi-verde' + S(_i), L=-13)
    def _(i=_i):
        # el zombi verde: más joven y más húmedo, gorgotea
        a = lead(src(('oga:zombie-3', 'oga:zombie-5', 'dm:dsmandth')[i]), 0.05)
        a = pitch(a, (1, 2, 3)[i], (1.35, 1.5, 1.25)[i])
        w = lead(src(('oga:bubbles-2', 'oga:bubbles-5', 'oga:bubbles-2')[i]))
        w = np.tile(w, 3)[: len(a)]
        g = 1 + 0.18 * np.sin(2 * np.pi * np.cumsum(curve([(0, 13), (len(a) / SR, 8)], len(a) / SR)[: len(a)]) / SR)
        a2 = a[: len(g)] * g[: len(a)]
        return body((lv(a2), 0, 0), (lv(w * env(a, 30)), 0, -13), (lv(air(a, 2200, 8000, i, 10)), 0, -13), sat=1.5, eqs=((1300, 2.5, 1),), dur=(1.05, 1.0, 0.95)[i])

for _i in range(3):
    @snd('rugido-zombi-gordo' + S(_i), L=-12.5)
    def _(i=_i):
        # el zombi gordo: un pecho enorme, lento y empachado
        a = lead(src(('oga:zombie-4', 'oga:zombie-2', 'oga:roar-5')[i]), 0.05)
        a = speed(a, (.72, .74, .8)[i])[: n(1.5)]
        b = lead(src('pi:misc_burp'))
        b = pitch(b, -5, 1.2)
        w = lead(src('oga:bubbles-1'))[: len(a)]
        return body((lv(a), 0, 0), (lv(b), (0.12, 0.3, 0.1)[i], -8), (lv(speed(w, .7)[: len(a)] * env(a, 40)[: len(speed(w, .7)[: len(a)])]), 0, -10), (lv(air(a, 1500, 6000, i, 16)), 0, -13), sat=1.5, eqs=((260, 2, 1), (1500, 2, .8), ('lo', 90, -4)), dur=(1.3, 1.5, 1.1)[i])

for _i in range(3):
    @snd('voz-demonio' + S(_i), L=-12)
    def _(i=_i):
        # el demonio: un rugido de fiera pequeña con fuego en la garganta
        a = lead(src(('dm:dsmansit', 'dm:dsmanatk', 'dm:dsmansit')[i]), 0.06)
        a = speed(a, (1.16, 1.3, 1.45)[i])
        d = len(a) / SR
        f = hp(brown(d, i) + pink(d, i + 3), 300) * env(a, 20)
        c = crackle(d, 140, ('dem', i), 1500, 9000, .0014) * env(a, 30)
        return body((lv(rasp(a, 36, .35, i)), 0, 0), (lvs(sub(a, .7)), 0, -7), (lv(sweep(f, curve([(0, 900), (.3 * d, 2600), (d, 700)], d, 'exp')[: len(f)], 1)), 0, -9), (lv(c), 0, -14), (lv(air(a, 3000, 9500, i)), 0, -13), sat=1.8, eqs=((700, 2, 1),), dur=min(d, 1.05))

for _i in range(3):
    @snd('voz-demonio-verde' + S(_i), L=-12)
    def _(i=_i):
        # el demonio verde: un bulldog del infierno, a mordiscos
        a = lead(src(('dm:dssgtatk', 'dm:dssgtdth', 'dm:dspepain')[i]), 0.05)[: n(.8)]
        b = lead(src(('oga:dog-3', 'oga:dog-1', 'oga:dog-3')[i]))
        a = speed(a, (1.05, 1.1, .95)[i])
        g = rasp(pitch(lead(src('oga:zombie-2'))[: n(.8)], 3), 30, .8, i)
        return body((lv(a), 0, 0), (lv(speed(b, .8)), 0, -3), (lv(g), 0.08, -5), (lv(air(a, 2800, 9000, i)), 0, -13), sat=1.8, eqs=((550, 2, 1), (3000, 1.5, 1)), dur=(.85, .85, .9)[i])

for _i in range(3):
    @snd('voz-ciclope' + S(_i), L=-11.5)
    def _(i=_i):
        # el cíclope: el bramido de un grandullón
        a = lead(src(('dm:dsbrsdth', 'dm:dsmanatk', 'dm:dsdmact')[i]), 0.05)[: n(1.35)]
        a = speed(a, (1.0, .86, 1.0)[i])
        c = lead(src('oga:cow-1'))
        c = pitch(c, -9, .9, False)[: len(a)]
        return body((lv(rasp(a, 27, .3, i)), 0, 0), (lv(c), 0.03, -9), (lvs(sub(a, .6)), 0, -6), (lv(air(a, 1800, 7500, i, 14)), 0, -13), sat=1.7, eqs=((330, 1.5, 1), (1400, 2, .8), ('lo', 90, -3)), dur=(1.35, 1.3, 1.1)[i], rt=.5)

for _i in range(3):
    @snd('voz-calavera' + S(_i), L=-13)
    def _(i=_i):
        # la calavera: los dientes que castañetean y un aliento hueco de otro mundo
        r = rng(('dientes', i))
        k = [hit(src(q))[: n(.09)] for q in ('oga:wood_chop-5', 'cas:die-throw-1', 'cas:die-throw-3', 'imp:impactWood_light_001')]
        L, t = [], 0.0
        for j in range((9, 11, 8)[i]):
            L.append((lv(speed(k[int(r.integers(0, 4))], float(r.uniform(1.15, 1.6)))), t, -4 - 5 * abs(j - 4) / 5))
            t += (0.062, 0.05, 0.07)[i] * float(r.uniform(.85, 1.2))
        b = lead(src('oga:breath-1'))
        z = pitch(lead(src(('oga:zombie-1', 'oga:zombie-3', 'dm:dssklatk')[i]), .05)[: n(.9)], (4, 5, -4)[i])
        h = sweep(white(.9, i), curve([(0, 700), (.35, 1500), (.9, 600)], .9, 'exp'), 7) * swell(.9, .3, 1.2, 1.6)
        return body(*L, (lv(z), .05, -3), (lv(h), 0.0, -5), (lv(speed(b, .7)), 0, -9), (lv(air(z, 3000, 9000, i)), .05, -12), sat=1.3, dur=1.0, rt=.7, wet=-13)

for _i in range(3):
    @snd('voz-alien' + S(_i), L=-13)
    def _(i=_i):
        # el alien: un trino gutural que se retuerce, ni pájaro ni rana
        a = lead(src(('oga:frog-2', 'oga:frog-3', 'oga:cat-2')[i]), .1)[: n(.55)]
        a = pitch(a, (3, 0, 5)[i], (1, 1.3, 1)[i])
        d = len(a) / SR
        t = np.arange(len(a)) / SR
        w = warp(a, np.array([.85, 1.35, .8, 1.5, 1.0]))
        q = ring(w, curve([(0, 90), (d, 170)], d)[0] if False else 118, .6)
        tr = (.35 + .65 * (np.sin(2 * np.pi * (24, 19, 28)[i] * np.arange(len(q)) / SR) > -.2))
        q = q * lp(tr.astype(float), 120)
        s = hit(src('kit:pops/pop-small-bubble'))
        L = [(lv(q), 0, 0), (lv(phaser(w, 3, .8, 1400, .5, .7)), 0.03, -5), (lv(air(q, 3500, 10000, i, 6)), 0, -13)]
        for j in range(4):
            L.append((lv(speed(s, 1.2 + .2 * j)), .05 + j * .07, -10))
        return body(*L, sat=1.5, eqs=((1700, 2, 1),), dur=.75, rt=.3)

for _i in range(3):
    @snd('voz-alien-alto' + S(_i), L=-12.5)
    def _(i=_i):
        # el alien alto: una garganta larga y doble, que grazna por debajo
        a = lead(src(('oga:crow-1', 'pi:misc_crow', 'oga:horse-1')[i]), .1)[: n(.8)]
        a = speed(a, (.52, .5, .5)[i])[: n(1.1)]
        b = pitch(a, 5, 1)
        q = ring(a, (47, 39, 53)[i], .55)
        c = lead(src('dm:dsvilact'))[: n(.8)]
        return body((lv(q), 0, 0), (lv(ring(b, 71, .7)), .04, -5), (lv(speed(c, .8)), 0, -9), (lv(air(a, 2500, 9000, i, 8, .5)), 0, -12), sat=1.7, eqs=((900, 2, 1),), dur=(1.0, .95, 1.1)[i], rt=.5, wet=-16)

for _i in range(3):
    @snd('voz-cangrejo' + S(_i), L=-14)
    def _(i=_i):
        # el cangrejo: las pinzas que chascan y la espuma de la boca
        r = rng(('pinzas', i))
        k = [hit(src(q)) for q in ('cas:die-throw-2', 'oga:wood_chop-2', 'cas:chip-lay-2', 'oga:hammer-2')]
        L, t = [], 0.0
        for j in range((3, 4, 3)[i]):
            q = k[int(r.integers(0, 4))][: n(.12)]
            L += [(lv(speed(q, .95)), t, -1 - j), (lv(speed(q, 1.35)), t + .035, -4 - j)]
            t += float(r.uniform(.12, .19))
        f = lead(src('oga:bubbles-4'))[n(i * .8): n(i * .8 + .8)]
        h = bp(lead(src('oga:campfire-2'))[: n(.7)], 1500, 9000) * swell(.7, .25, 1, 1.5)
        s = lead(src('oga:hiss-2'))[: n(.6)]
        return body(*L, (lv(speed(f, 1.5) * swell(len(speed(f, 1.5)) / SR, .3, 1, 1.5)[: len(speed(f, 1.5))]), .02, -4), (lv(h), 0, -9), (lv(lp(s, 7000)), 0.05, -11), sat=1.2, dur=.8, rt=.25)

for _i in range(3):
    @snd('voz-seta' + S(_i), L=-14)
    def _(i=_i):
        # la seta: un gruñidito blando y la nube de esporas
        a = lead(src(('oga:frog-4', 'oga:frog-1', 'oga:frog-3')[i]), .1)[: n(.4)]
        a = pitch(a, (4, 5, 2)[i], (1.7, 1.0, 1.0)[i])
        p = sweep(pink(.55, i), curve([(0, 2600), (.55, 700)], .55, 'exp'), .8) * decay(.55, .13, .02)
        q = hit(src(('oga:squish-4', 'oga:squish-5', 'oga:squish-3')[i]))
        o = lead(src(('oga:bubbles-3', 'oga:bubbles-5', 'oga:bubbles-3')[i]))
        return body((lv(a), 0, 0), (lv(p), .06, -4), (lv(speed(q, .8)), 0, -7), (lv(o), .02, -6), sat=1.3, eqs=((600, 2, 1),), dur=.65, rt=.25)

for _i in range(3):
    @snd('voz-esqueleto' + S(_i), L=-13)
    def _(i=_i):
        # el esqueleto: los huesos que entrechocan y una voz seca, sin pulmones
        r = rng(('huesos', i))
        s = lead(src(f'cas:dice-shake-{i + 1}'))[: n(.6)]
        w = [hit(src(q))[: n(.12)] for q in ('imp:impactWood_light_000', 'imp:impactWood_light_002', 'oga:wood_chop-5', 'elec' if False else 'oga:wood_chop-3')]
        L = []
        for j in range(6):
            L.append((lv(speed(w[int(r.integers(0, 4))], float(r.uniform(1.3, 1.9)))), float(r.uniform(0, .45)), -7 - 4 * j / 6))
        z = lead(src(('oga:zombie-1', 'dm:dsskesit', 'oga:zombie-5')[i]), .05)[: n(.95)]
        z = hp(pitch(z, (3, 2, 1)[i], (1, 1, 1.4)[i]), 260)
        v = air(z, 900, 6500, i, 8, .6)
        return body((lv(speed(s, .95)), 0, -3), *L, (lv(rasp(z, 28, .7, i)), 0.03, -1), (lv(v), .03, -5), sat=1.5, eqs=((2200, 2, .9),), dur=.95, rt=.45, wet=-16)

for _i in range(3):
    @snd('voz-capitan' + S(_i), L=-12)
    def _(i=_i):
        # el capitán: el «¡arrr!» de un pirata curtido
        a = lead(src(('dm:dsposit1', 'dm:dskntsit', 'dm:dsposit1')[i]), .05)[: n(1.1)]
        a = pitch(a, (-1, -3, 2)[i], (.95, .95, .7)[i])
        b = pitch(lead(src('oga:zombie-4'), .05), 0, 1.2)
        return body((lv(rasp(a, 26, .5, i)), 0, 0), (lv(b), .04, -7), (lv(air(a, 1800, 7000, i, 12)), 0, -13), sat=1.6, eqs=((1200, 2.5, .8), ('lo', 110, -3)), dur=(1.05, 1.1, .8)[i], rt=.45)

for _i in range(3):
    @snd('voz-tiburon' + S(_i), L=-12)
    def _(i=_i):
        # Sharky: un rugido corto con la boca llena de agua, y la dentellada
        a = lead(src(('oga:roar-4', 'oga:roar-5', 'oga:roar-4')[i]), .08)
        a = pitch(a, (4, 5, 7)[i], (1, 1.05, .85)[i])
        w = lead(src('oga:bubbles-1'))[n(.4 * i): n(.4 * i + .9)]
        s = lead(src(('oga:splash-5', 'oga:splash-2', 'oga:swim-1')[i]))[: n(.5)]
        k = hit(src('oga:wood_chop-3'))
        return body((lv(rasp(a, 40, .35, i)), 0, 0), (lv(speed(w, 1.2)), 0, -11), (lv(lp(s, 5000)), .02, -14), (lv(speed(k, 1.4)), .42, -7), (lv(air(a, 2500, 8500, i)), 0, -12), sat=1.7, eqs=((800, 2, 1), (2500, 2, 1)), dur=.85, rt=.35)

for _i in range(3):
    @snd('voz-tiburon-gris' + S(_i), L=-12)
    def _(i=_i):
        # Mako: más grande y más hondo, con el agua por dentro
        a = lead(src(('oga:roar-5', 'oga:roar-4', 'oga:roar-4')[i]), .08)
        a = pitch(a, (0, -2, 1)[i], (1.35, 1.1, 1.3)[i])
        w = lead(src('oga:water_flow-3'))[n(1 + i): n(2.2 + i)]
        b = lead(src('oga:bubbles-1'))[n(1 + .5 * i): n(2 + .5 * i)]
        return body((lv(rasp(a, 24, .3, i)), 0, 0), (lvs(sub(a, .7)), 0, -7), (lv(speed(b, .8)), 0, -12), (lv(lp(w, 3500) * swell(1.2, .3, 1.5, 2)), 0, -16), (lv(air(a, 1800, 7000, i, 14)), 0, -12), sat=1.7, eqs=((450, 1, 1), (1600, 3, .8), ('lo', 100, -3)), dur=1.05, rt=.45)


# ---------------------------------------------------------------- los que vuelan
def alas(d, f, seed, wob=.03, harm=22, tilt=1.05, am=.25):
    """El zumbido de unas alas: un pulso por batida, con su desafinado y su temblor, y el aire que mueven."""
    r = rng(('alas', seed))
    j = lp(r.standard_normal(n(d) + n(1)), 6)[n(1):]
    j = j / np.std(j)
    fr = np.broadcast_to(f, (n(d),)) * 2 ** (wob * j)
    s = saw(fr, None, harm, tilt) + .5 * saw(fr * 1.013, None, harm, tilt)
    g = 1 + am * lp(r.standard_normal(n(d) + n(1)), 14)[n(1):] / .024
    s = s * np.clip(g, .3, 1.8)
    w = r.standard_normal(n(d)) * (.4 + .6 * np.abs(np.sin(np.pi * np.cumsum(fr) / SR))) * .35
    return s + bp(w, 1500, 7000)

for _i in range(2):
    @snd('voz-abeja' + S(_i), L=-13)
    def _(i=_i):
        # la abeja que se lanza: el zumbido que se enfada y te pasa por la oreja
        d = .8
        f = curve([(0, 205), (.25, 300), (.5, 330), (d, 235)], d, 'exp') * (1, 1.09)[i]
        a = alas(d, f, i, .04) * swell(d, .45, 1.2, 1.6)
        a = eq(hp(a, 180), (480, 4, 1.4), (1250, 5, 1.6), (3200, 3, 1.5))
        return body((lv(a), 0, 0), (lv(ring(a, 27, .5)), 0, -8), sat=1.3, rt=.2, wet=-22)

for _i in range(3):
    @snd('voz-murcielago' + S(_i), L=-14)
    def _(i=_i):
        # el murciélago: los chillidos agudos, a ráfagas, y las alas de cuero
        r = rng(('murci', i))
        L, t = [], 0.0
        s = lead(src(('oga:seagull-4', 'oga:seagull-5', 'oga:seagull-2')[i]), .1)
        for j in range((4, 5, 4)[i]):
            d = float(r.uniform(.05, .11))
            q = fade(speed(s[n(.05 * j):][: n(d * 1.7)], float(r.uniform(1.5, 1.85))), .004, .02)
            f = curve([(0, float(r.uniform(5200, 6200))), (d * .3, float(r.uniform(6400, 7400))), (d, float(r.uniform(3600, 4300)))], d, 'exp')
            c = tone(f, None, ((1, 1), (2, .3))) * swell(d, .25, 1, 1.6) * (1 + .5 * np.sin(2 * np.pi * 170 * np.arange(n(d)) / SR))
            L += [(lv(q), t, -1 - j), (lv(c), t, -4 - j)]
            t += d + float(r.uniform(.015, .05))
        w = lead(src('oga:wing_flap-2'))
        return body(*L, (lv(speed(w, 1.1)), .02, -7), (lv(speed(w, 1.2)), .24, -9), sat=1.2, rt=.35, wet=-17, eqs=(('hi', 9000, -3),))

for _i in range(3):
    @snd('voz-cthulhu' + S(_i), L=-12)
    def _(i=_i):
        # cthulhu: el gorgoteo de algo antiguo bajo el agua
        a = lead(src(('oga:roar-3', 'oga:roar-2', 'oga:roar-3')[i]), .1)[n((.6, 1.0, 1.4)[i]): n((1.9, 2.3, 2.6)[i])]
        a = pitch(a, (5, 0, 7)[i], .85)
        c = pitch(lead(src('oga:cow-1')), -14, .8)
        b = lead(src('oga:bubbles-1'))[n(2 * .5 * i): n(2 * .5 * i + 1.2)]
        g = 1 + .5 * np.sin(2 * np.pi * np.cumsum(curve([(0, 9), (len(a) / SR, 15)], len(a) / SR)[: len(a)]) / SR)
        a = a[: len(g)] * g[: len(a)]
        return body((lv(chorus(a, 1.3, .5, .5)), 0, 0), (lv(ring(c, 31, .5)), .03, -6), (lv(speed(b, .85)), 0, -7), (lv(air(a, 1500, 6000, i, 12)), 0, -12), sat=1.6, eqs=((700, 3, .8), ('lo', 100, -3)), dur=1.1, rt=.8, wet=-14)


def vuelo(d, f, seed, name, sp=.7, lo=900, asym=.35):
    """Un ala grande que bate en bucle: cada batida, el cuero y el aire (justo un número entero de batidas: empalma sin corte)."""
    k = max(2, int(round(d * f)))
    T = k / f
    r = rng(('vuelo', seed))
    y = np.zeros(n(T) + n(1.2))
    w = lead(src('oga:wing_flap-2'))
    for j in range(k):
        q = mix((lv(speed(w, sp * float(r.uniform(.93, 1.07)))), 0, -2), (lv(swish(.6 / f + .05, [(0, 200), (.4, lo * float(r.uniform(.85, 1.2))), (1, 220)], q=.7, peak=.35, a=1.5, b=1.8, seed=(seed, j))), 0, 0))
        q = q * db(float(r.uniform(-1.5, 1.5)))
        q = q[: n(1.0)]
        i = n(j / f)
        y[i: i + len(q)] += q
        # (la vuelta del ala, más floja)
        h = lv(swish(.4 / f + .03, [(0, 300), (.5, lo * .7), (1, 260)], q=.7, peak=.5, seed=(seed, j, 'v')), -23)
        i2 = n((j + .5 + asym * .2) / f)
        y[i2: i2 + len(h)] += h[: max(0, len(y) - i2)]
    m = n(T)
    y[: len(y) - m] += y[m:]  # (lo que se pasa del final, al principio)
    return y[:m]

def enjambre(d, f, seed, am=.5, wob=.05):
    """Un insecto de verdad no da una nota: cada batida sale distinta y el cuerpo se mueve."""
    r = rng(('insecto', seed))
    N = n(d)
    lenta = lambda c, k: k * (lambda q: q / np.std(q))(lp(r.standard_normal(N + n(1)), c)[n(1):])
    fr = f * 2 ** (lenta(2.2, wob) + lenta(30, .025))
    ph = np.cumsum(fr) / SR
    k = np.floor(ph).astype(int)
    a = np.clip(1 + r.standard_normal(k[-1] + 2) * .35, .1, 2)[k]
    u = ph - k
    p = np.exp(-((u - .28) / .07) ** 2) - .8 * np.exp(-((u - .62) / .1) ** 2)
    y = p * a + bp(r.standard_normal(N), 1200, 8000) * (.25 + np.abs(np.sin(2 * np.pi * ph))) * .5
    return hp(y, 150) * np.clip(1 + lenta(5, am * .4) + lenta(1.2, am * .5), .15, 2.2)

@snd('vuelo-abeja', L=-21, loop=True, lo=120)
def _():
    # la abeja: un zumbido cálido que va y viene
    return looped(eq(enjambre(5, 225, 'abeja'), (450, 4, 1.4), (1150, 3, 1.4)), 1.0)

@snd('zumbido-avispa', L=-20, loop=True, lo=120)
def _():
    # el avispón: más grave, más áspero y con peor idea
    return looped(eq(drive(norm(enjambre(5, 158, 'avispa', .4)), 2), (380, 3, 1.4), (900, 4, 1.6), (2600, 3, 1.5)), 1.0)

def batir(d, f, seed, col=700, peso=-8, cuero=-6, sp=.6):
    """Un ala que bate en bucle (un número entero de batidas: empalma sin corte): el aire que empuja, el cuero y la vuelta."""
    k = max(2, int(round(d * f)))
    m = n(k / f)
    r = rng(('batir', seed))
    y = np.zeros(m + n(1.5))
    w = lp(lead(src('oga:wing_flap-2')), 3500)
    c = lp(lead(src('rpg:cloth4')), 2200)
    def pon(x, t):
        i = n(t)
        y[i: i + len(x)] += x[: len(y) - i]
    for j in range(k):
        t, g = j / f, float(r.uniform(-2, 1))
        q = float(r.uniform(.92, 1.08))
        pon(lv(swish(.62 / f, [(0, 170 * q), (.35, col * q), (1, 190 * q)], q=.6, peak=.4, a=1.5, b=1.6, seed=(seed, j)), -14 + g), t)
        pon(lv(fade(speed(w, sp * q), .02, .05), -14 + g + cuero), t + .06 / f)
        pon(lv(fade(speed(c, sp * q)[: n(.5 / f)], .02, .06), -14 + g + cuero - 4), t + .1 / f)
        pon(lv(thump(58, .5 / f, .14 / f, 1.3, .1 / f), -14 + g + peso), t + .05 / f)
        pon(lv(swish(.4 / f, [(0, 260), (.5, col * .8), (1, 240)], q=.6, peak=.5, seed=(seed, j, 'v')), -22 + g), t + .55 / f)
    y[: len(y) - m] += y[m:].copy()
    return y[:m]

@snd('vuelo-murcielago', L=-24, loop=True)
def _():
    return batir(3.0, 6.8, 'murcielago', 1200, -14, -7, 1.0)

@snd('vuelo-cthulhu', L=-22, loop=True)
def _():
    x = batir(3.1, 2.6, 'cthulhu', 700, -9, -7, .7)
    b = np.tile(lead(src('oga:bubbles-1'))[: n(4)], 2)[: len(x) + n(.6)]
    return x + looped(lv(b, -26), .6)[: len(x)]

@snd('vuelo-dragon', L=-20, loop=True)
def _():
    return batir(3.4, 1.8, 'dragon', 560, -6, -5, .5)


# ---------------------------------------------------------------- pasos
for _i in range(3):
    @snd('paso-robot' + S(_i), L=-17)
    def _(i=_i):
        # la pisada de un robot: el pistón, la plancha del pie y el peso
        a = hit(src(f'imp:impactMetal_heavy_00{i}'))
        b = hit(src(f'imp:impactPlate_heavy_00{(1, 2, 1)[i]}'))
        k = hit(src(('oga:unlock-4', 'oga:lever-1', 'oga:lever-2')[i]))[: n(.14)]
        p = plate((186, 171, 203)[i], 16, .35, .07, ('pie', i), tilt=.4, damp=.4)
        h = lp(hp(white(.16, i), 900), 5000) * swell(.16, .3, 1, 2)
        y = mix((lv(h), 0, -13), (lv(speed(k, .8)), .02, -10), (lv(speed(a, .75)), .05, -2), (lv(speed(b, .7)), .05, 0), (lv(p), .05, -6), (lv(thump(58, .28, .06)), .05, -4))
        return room(y, .35, -19, seed='nave')

for _i in range(3):
    @snd('paso-pesado' + S(_i), L=-15.5)
    def _(i=_i):
        # la pisada de una mole: el suelo que cede y la tierra
        a = hit(src(f'imp:impactSoft_heavy_00{i}'))
        b = hit(src(f'imp:impactPunch_medium_00{i}'))
        g = hit(src(f'imp:footstep_snow_00{i}'))
        d = hit(src(f'imp:footstep_grass_00{i}'))[: n(.3)]
        return room(mix((lv(a), 0, -3), (lv(speed(b, .7)), 0, 0), (lv(speed(g, .7)), .005, -4), (lv(speed(d, .7)), .01, -8), (lv(thump(54, .32, .075)), 0, -5)), .35, -19, seed='aire libre')

for _i in range(2):
    @snd('servo' + S(_i), L=-21)
    def _(i=_i):
        # el motor de un brazo de robot: arranca, sube y frena
        m = lp(speed(lead(src(('oga:drill-2', 'oga:drill-1')[i]))[: n(.6)], 1.2), 4500) * curve([(0, 0), (.05, 1), (.36, .8), (.5, 0)], .5)
        d = .5
        f = curve([(0, 240), (.12, 620), (.34, 700), (d, 330)], d, 'exp') * (1, 1.12)[i]
        s = (tone(f, None, ((1, 1), (2, .6), (3, .5), (5, .3), (7, .2)))) * curve([(0, 0), (.04, 1), (.36, .9), (d, 0)], d)
        s = s * (1 + .3 * np.sin(2 * np.pi * np.cumsum(f / 7) / SR))
        k = hit(src('oga:lever-1'))[: n(.08)]
        return room(mix((lv(m), 0, 0), (lv(lp(s, 3500)), 0, -4), (lv(k), .42, -8)), .3, -19, seed='nave')

for _i in range(3):
    @snd('patas-arana' + S(_i), L=-22, lo=160)
    def _(i=_i):
        # ocho patas que corren: toquecitos secos, a pares, con su ritmo
        r = rng(('patas', i))
        pz = [hit(src(q))[: n(.05)] for q in ('ui:tick_002', 'ui:tick_004', 'cas:die-throw-1', 'cas:card-place-1', 'kit:interface/click-tap-firm', 'oga:wood_chop-2')]
        L, t = [], 0.0
        for j in range((13, 15, 11)[i]):
            L.append((lv(speed(pz[int(r.integers(0, len(pz)))], float(r.uniform(1.2, 2.0)))), t, float(r.uniform(-5, 0)) - 3 * abs(j / 12 - .4)))
            t += float(r.uniform(.014, .03)) if j % 2 == 0 else float(r.uniform(.03, .05))
        w = lead(src('oga:leaves-3'))[: n(t)]
        return room(mix(*L, (lv(w * swell(len(w) / SR, .4, 1, 1)[: len(w)]), 0, -13)), .2, -22, seed='aire libre')
