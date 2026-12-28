# Original score of Scorchline 16. Each battle track is two loops of equal length that play in lockstep:
# "base" for the quiet front and "heat" that fades in with the fighting.
# python3 tools/audio/music.py <outdir> [iron|cinder|furnace|horizon ...]
import sys, os, subprocess
import numpy as np
from synth import *

CH = {'E': 'E2', 'F': 'F2', 'G': 'G2', 'A': 'A2', 'Bb': 'Bb2', 'B': 'B2', 'C': 'C2', 'D': 'D2', 'Eb': 'Eb2', 'Ab': 'Ab1', 'F#': 'F#2', 'C#': 'C#2'}


def tri(root, minor=True, inv=0): r = n(root); return [r, r + (3 if minor else 4), r + 7][inv:] + [x + 12 for x in [r, r + (3 if minor else 4), r + 7][:inv]]


def riff(m, bus, bar, steps, div=16, gain=1.0, base=0):
    """steps: list of (step, note, length in steps, muted)."""
    s = 4 / div
    for st, note, ln, mute in steps:
        for side, pan in ((0, -.82), (1, .82)): m.put(bus, guitar(n(note) + base, round(ln * s * m.beat, 4), mute, side), bar, st * s + (.004 if side else 0), gain * (.9 if mute else 1), pan)


def line(m, bus, fn, bar, notes, gain=1, pan=0, up=0, **k):
    for beat, note, ln in notes: m.put(bus, fn(n(note) + up, round(ln * m.beat, 4), **k), bar, beat, gain, pan)


def iron():
    b, h = Mix(126, 48), Mix(126, 48); A = [*range(0, 16), *range(32, 40)]; B = [*range(16, 24), *range(40, 48)]; X = range(24, 32); kicks = []
    r1 = [(0, 'E2', 1, 1), (2, 'E2', 1, 1), (3, 'E2', 1, 1), (5, 'E2', 1, 1), (6, 'G2', 2, 0), (8, 'E2', 1, 1), (10, 'E2', 1, 1), (11, 'E2', 1, 1), (12, 'Bb2', 2, 0), (14, 'A2', 1, 0), (15, 'G2', 1, 0)]
    r2 = [(0, 'E2', 1, 1), (2, 'E2', 1, 1), (3, 'E2', 1, 1), (5, 'E2', 1, 1), (6, 'G2', 2, 0), (8, 'A2', 2, 0), (10, 'G2', 2, 0), (12, 'D2', 2, 0), (14, 'D#2', 2, 0)]
    prog = ['C', 'D', 'E', 'G', 'C', 'D', 'B', 'B']; minor = {'E', 'B', 'A'}
    for bar in range(48):
        odd = bar % 2; last = bar % 8 == 7
        # groove of the quiet layer
        for q in range(8): b.put('hat', hat(0, q % 3), bar, q * .5, .55 if q % 2 else .32, .35)
        if bar in X:
            b.put('kick', kick(.8), bar, 0, .9); kicks.append((bar, 0)); b.put('steel', anvil(410, 1), bar, 2, .75, -.4); b.put('steel', anvil(620), bar, 3.5, .4, .5)
        else:
            for q in (0, 2.5) if odd else (0, 2): b.put('kick', kick(.8), bar, q, .85); kicks.append((bar, q))
            b.put('steel', anvil(520), bar, 1, .42, .45); b.put('steel', anvil(520), bar, 3, .42, .45)
            if odd: b.put('steel', anvil(780), bar, 3.75, .3, -.6)
        root = 'E' if bar in A else prog[bar % 8] if bar in B else ['A', 'A', 'F', 'F', 'C', 'C', 'B', 'B'][bar % 8]
        rn = n(CH[root]) - (12 if n(CH[root]) > 43 else 0)
        pat = [(0, 0), (.5, 0), (.75, 0), (1.5, 0), (2, 0), (2.5, 3 if bar in A else 0), (3, 0), (3.5, -2 if odd and bar in A else 7)]
        if bar in X: pat = [(0, 0), (1.5, 0), (2, 0), (3.5, 0)]
        for q, d in pat: b.put('bass', bass(rn + d, .42 * b.beat if bar not in X else 1.2 * b.beat), bar, q, .9)
        ch = tri(root + '3', root in minor or bar in A)
        if bar % 2 == 0 or bar in B or bar in X:
            for i, x in enumerate(ch): b.put('pad', strings(x + 12 if i == 0 else x, (4 if bar in B or bar in X else 8) * b.beat), bar, 0, .8, (-.6, .1, .6)[i])
        if bar >= 8:
            up = [0, 7, 12, 15, 12, 7, 3, 7] if root in minor or bar in A else [0, 7, 12, 16, 12, 7, 4, 7]
            for q in range(16):
                if (q + bar) % 5 != 3: b.put('arp', arp(n(root + '3') + up[q % 8], .2 * b.beat, 1500 + 900 * np.sin(bar * .7 + q * .39)), bar, q * .25, .42 if q % 4 else .6, .55 if q % 2 else -.55)
        # the battle layer
        if bar in X:
            h.put('kick', kick(), bar, 0); h.put('kick', kick(), bar, 1.75, .8); h.put('snare', snare(), bar, 2); h.put('tom', tom(82), bar, 3.25, .7, -.3); h.put('tom', tom(66), bar, 3.5, .8, .3)
            riff(h, 'gtr', bar, [(0, CH[root], 14, 0)] if bar % 2 == 0 else [(0, CH[root], 6, 0), (8, CH[root], 1, 1), (10, CH[root], 1, 1), (11, CH[root], 1, 1), (12, CH[root], 4, 0)], gain=.9, base=0)
            for i, x in enumerate(tri(root + '4', root in minor)): h.put('choir', choir(x, 3.8 * h.beat), bar, 0, .9, (-.5, 0, .5)[i])
        else:
            for q in (0, .75, 2, 2.5) + ((3.5,) if odd else ()): h.put('kick', kick(), bar, q)
            for q in (1, 3): h.put('snare', snare(), bar, q)
            for q in range(4): h.put('hat', hat(1 if q == 3 and odd else 0), bar, q + .5, .7, -.3)
            if bar in A: riff(h, 'gtr', bar, r2 if odd else r1)
            else:
                c = CH[prog[bar % 8]]; riff(h, 'gtr', bar, [(0, c, 5, 0), (6, c, 2, 0), (8, c, 1, 1), (10, c, 1, 1), (11, c, 1, 1), (12, c, 4, 0)])
        if bar % 8 == 0: h.put('crash', crash(), bar, 0, .9, .3)
        if last:
            for q, f in ((2, 120), (2.25, 120), (2.5, 96), (3, 82), (3.25, 82), (3.5, 64), (3.75, 64)): h.put('tom', tom(f), bar, q, .9, (f - 90) / 60)
    hook = [[(0, 'E5', 1.5), (1.5, 'D5', .5), (2, 'E5', 1), (3, 'G5', 1)], [(0, 'F#5', 1.5), (1.5, 'D5', .5), (2, 'B4', 2)], [(0, 'E5', 1.5), (1.5, 'D5', .5), (2, 'E5', 1), (3, 'Bb5', 1)], [(0, 'A5', 1), (1, 'G5', 1), (2, 'E5', 2)]]
    for s in (8, 12, 32, 36):
        for i, x in enumerate(hook): line(h, 'lead', lead, s + i, x, .8, .1)
    tune = [[(0, 'G5', 2), (2, 'E5', 1), (3, 'G5', 1)], [(0, 'A5', 2), (2, 'F#5', 1), (3, 'A5', 1)], [(0, 'B5', 3), (3, 'A5', 1)], [(0, 'G5', 2), (2, 'D5', 2)], [(0, 'E5', 2), (2, 'G5', 2)], [(0, 'F#5', 2), (2, 'A5', 2)], [(0, 'B5', 4)], [(0, 'D#5', 2), (2, 'F#5', 2)]]
    for s in (16, 40):
        for i, x in enumerate(tune): line(h, 'lead', lead, s + i, x, .85, -.08); line(b, 'horn', brass, s + i, x, .55, .15, up=-12)
    b.pump('pad', kicks, .4); b.pump('bass', kicks, .3)
    return (b.render(dict(kick=0.62, hat=1.38, steel=0.85, bass=0.663, pad=0.76, arp=0.966, horn=0.945), dict(steel=(.5, .3), pad=(.35, 0), arp=(.25, .55), horn=(.4, .2), hat=(.05, 0)), 2.4, .75), h.render(dict(kick=0.8, snare=0.975, hat=1.08, tom=0.49, crash=0.6, gtr=0.624, lead=1.116, choir=0.627), dict(snare=(.16, 0), tom=(.25, 0), gtr=(.06, 0), lead=(.28, .5), choir=(.5, 0), crash=(.2, 0)), 1.8, .75, drive=.62))


def cinder():
    b, h = Mix(100, 40), Mix(100, 40); kicks = []; prog = ['D', 'D', 'Bb', 'Bb', 'G', 'G', 'A', 'A']; minor = {'D', 'G'}
    for bar in range(40):
        root = prog[bar % 8] if bar < 32 else ['Eb', 'Eb', 'D', 'D', 'Eb', 'C', 'D', 'D'][bar % 8]; mi = root in minor or root == 'C'; rn = n(CH[root]); rn -= 12 if rn > 43 else 0; dead = 16 <= bar < 20
        if bar % 4 == 0: b.put('drone', drone(38, 16 * b.beat), bar, 0, 1)
        for q in (0, 1.5, 2.75): b.put('bass', bass(rn, .9 * b.beat, .7), bar, q, .95)
        if not dead: b.put('kick', kick(.7), bar, 0, .9); b.put('kick', kick(.7), bar, 2.5, .6); kicks += [(bar, 0), (bar, 2.5)]
        # a press line far away: the machine keeps its own rhythm
        for q, f, g in ((.75, 700, .3), (1.5, 420, .5), (2.25, 700, .26), (3, 330, .6), (3.5, 880, .22)): b.put('steel', anvil(f), bar, q, g, np.sin(q * 5 + bar))
        for q in range(16):
            if q % 4 != 0: b.put('hat', hat(0, q % 3), bar, q * .25, .22 + .12 * (q % 3 == 0), -.4 if q % 2 else .4)
        for i, x in enumerate(tri(root + '3', mi, bar // 8 % 2)): b.put('pad', strings(x, 4 * b.beat, 1500), bar, 0, .9, (-.7, 0, .7)[i])
        if bar % 8 in (0, 4) and not dead: b.put('boom', boom(), bar, 0, .6)
        if 8 <= bar < 32:
            for q, d in enumerate((0, 3, 7, 12, 7, 3)): b.put('arp', arp(n(root + '4') + (d if mi or d != 3 else 4), .3 * b.beat, 1900), bar, q * .667, .5, np.cos(q * 1.4) * .7)
        h.put('kick', kick(), bar, 0); h.put('snare', snare(), bar, 2, 1.0); h.put('kick', kick(), bar, 2.75, .85)
        if bar % 2: h.put('kick', kick(), bar, .75, .8); h.put('snare', snare(1), bar, 3.75, .5)
        for q in range(8): h.put('hat', hat(1 if q == 7 else 0, q % 2), bar, q * .5, .7 if q % 2 == 0 else .4, .3)
        c = CH[root]
        if bar % 2 == 0: riff(h, 'gtr', bar, [(0, c, 6, 0), (7, c, 1, 1), (8, c, 2, 0), (11, c, 1, 1), (12, c, 1, 1), (13, c, 1, 1), (14, c, 2, 0)])
        else: riff(h, 'gtr', bar, [(0, c, 3, 0), (4, c, 1, 1), (5, c, 1, 1), (6, c, 2, 0), (10, c, 1, 1), (11, c, 1, 1), (12, 'F2' if root == 'D' else c, 2, 0), (14, 'Eb2' if root == 'D' else c, 2, 0)])
        for i, x in enumerate(tri(root + '4', mi)): h.put('choir', choir(x, 3.8 * h.beat, 'o' if bar < 16 else 'a'), bar, 0, .8, (-.6, 0, .6)[i])
        if bar % 8 == 0: h.put('crash', crash(), bar, 0, .8, -.3); h.put('boom', boom(), bar, 0, .7)
        if bar % 8 == 7:
            for k, f in enumerate((110, 110, 92, 92, 74, 74, 58, 58)): h.put('tom', tom(f), bar, 2 + k * .25, .85, .7 - k * .2)
    theme = [[(0, 'D4', 3), (3, 'F4', 1)], [(0, 'E4', 2), (2, 'D4', 2)], [(0, 'F4', 3), (3, 'G4', 1)], [(0, 'F4', 2), (2, 'D4', 2)], [(0, 'Bb4', 3), (3, 'A4', 1)], [(0, 'G4', 4)], [(0, 'A4', 2), (2, 'G4', 1), (3, 'E4', 1)], [(0, 'C#4', 4)]]
    for s in (8, 24):
        for i, x in enumerate(theme): line(h, 'horn', brass, s + i, x, 1.0, 0); line(h, 'horn', brass, s + i, x, .7, 0, up=-12)
    for i, x in enumerate(theme): line(b, 'horn', brass, 24 + i, x, .5, .2)
    for s in (32, 36): line(h, 'lead', lead, s, [(0, 'G5', 1), (1, 'Bb5', 1), (2, 'G5', 2)], .8); line(h, 'lead', lead, s + 2, [(0, 'A5', 1.5), (1.5, 'F5', .5), (2, 'D5', 2)], .8)
    b.pump('pad', kicks, .35, .22); b.pump('drone', kicks, .35, .22)
    return (b.render(dict(kick=0.62, hat=1.196, steel=1.054, bass=0.697, pad=0.8, arp=0.92, drone=0.8, boom=0.7, horn=0.81), dict(steel=(.8, .45), pad=(.45, 0), arp=(.35, .6), horn=(.5, .3), boom=(.3, 0)), 3.2, .75), h.render(dict(kick=0.85, snare=1.062, hat=0.972, tom=0.51, crash=0.55, gtr=0.655, choir=0.594, horn=1.105, lead=0.99, boom=0.5), dict(snare=(.28, 0), tom=(.3, 0), gtr=(.08, 0), choir=(.55, 0), horn=(.3, 0), lead=(.3, .5)), 2.4, .75, drive=.62))


def furnace():
    # A shuffle: twelve steps to the bar.
    b, h = Mix(138, 48), Mix(138, 48); T = 4 / 12; kicks = []; prog = ['B', 'B', 'G', 'A', 'B', 'B', 'E', 'F#']; minor = {'B', 'E'}
    for bar in range(48):
        sec = bar // 8; root = prog[bar % 8] if sec in (0, 1, 3, 4) else ['E', 'E', 'G', 'G', 'A', 'A', 'F#', 'F#'][bar % 8]; mi = root in minor or (root == 'F#' and False); rn = n(CH[root]); rn -= 12 if rn > 41 else 0; calm = sec == 3
        for q in (0, 6): b.put('kick', kick(.8), bar, q * T, .85); kicks.append((bar, q * T))
        if bar % 2: b.put('kick', kick(.8), bar, 11 * T, .6)
        for q in range(12):
            if q % 3 != 1: b.put('hat', hat(0, q % 3), bar, q * T, .5 if q % 3 == 0 else .3, .3)
        for q in (3, 9): b.put('steel', anvil(560), bar, q * T, .5, -.35)
        if bar % 4 == 3: b.put('steel', anvil(300, 1), bar, 10 * T, .6, .5)
        for q, d in ((0, 0), (2, 0), (3, 0), (5, 0), (6, 12), (8, 0), (9, 0), (11, -2 if mi else 0)): b.put('bass', bass(rn + d, .8 * T * b.beat), bar, q * T, .95)
        for i, x in enumerate(tri(root + '3', mi)):
            if sec: b.put('pad', strings(x + 12, 4 * b.beat, 2600), bar, 0, .7, (-.6, .1, .6)[i])
        if sec in (1, 2, 4, 5):
            for q, d in enumerate((0, 7, 12, 3 if mi else 4, 7, 12, 15 if mi else 16, 12, 7, 12, 7, 0)): b.put('arp', arp(n(root + '3') + d, .7 * T * b.beat, 1500 + 700 * np.cos(bar * .8)), bar, q * T, .5, -.6 if q % 2 else .6)
        if calm: h.put('kick', kick(), bar, 0); h.put('snare', snare(), bar, 6 * T); h.put('tom', tom(70), bar, 9 * T, .8, -.3); h.put('tom', tom(58), bar, 11 * T, .8, .3)
        else:
            for q in (0, 2, 6, 8) + ((11,) if bar % 2 else ()): h.put('kick', kick(), bar, q * T, 1 if q % 6 == 0 else .8)
            for q in (3, 9): h.put('snare', snare(), bar, q * T)
            for q in (0, 3, 6, 9): h.put('hat', hat(1, 1), bar, (q + 2) * T, .5, -.3)
        c = CH[root] if root != 'B' else 'B1'
        if sec in (0, 1, 4): st = [(0, c, 1, 1), (2, c, 1, 1), (3, c, 2, 0), (5, c, 1, 1), (6, c, 1, 1), (8, c, 1, 1), (9, 'D2' if root == 'B' else c, 2, 0), (11, 'E2' if root == 'B' else c, 1, 0)] if bar % 2 == 0 else [(0, c, 1, 1), (2, c, 1, 1), (3, c, 2, 0), (5, c, 1, 1), (6, 'F2' if root == 'B' else c, 2, 0), (8, 'E2' if root == 'B' else c, 1, 0), (9, 'D2' if root == 'B' else c, 3, 0)]
        elif calm: st = [(0, c, 11, 0)]
        else: st = [(0, c, 4, 0), (5, c, 1, 1), (6, c, 2, 0), (8, c, 1, 1), (9, c, 1, 1), (11, c, 1, 1)]
        riff(h, 'gtr', bar, st, div=12)
        if calm or sec == 5:
            for i, x in enumerate(tri(root + '4', mi)): h.put('choir', choir(x, 3.8 * h.beat), bar, 0, .9, (-.5, 0, .5)[i])
        if bar % 8 == 0: h.put('crash', crash(), bar, 0, .9, .3)
        if bar % 8 == 7:
            for k, f in enumerate((120, 104, 90, 76, 66, 58)): h.put('tom', tom(f), bar, (6 + k) * T, .9, .6 - k * .24)
    tune = [[(0, 'B4', 2), (2, 'D5', 1), (3, 'F#5', 1)], [(0, 'E5', 1), (1, 'D5', 1), (2, 'B4', 2)], [(0, 'G5', 2), (2, 'F#5', 1), (3, 'D5', 1)], [(0, 'E5', 2), (2, 'C#5', 2)], [(0, 'B4', 2), (2, 'D5', 1), (3, 'F#5', 1)], [(0, 'B5', 3), (3, 'A5', 1)], [(0, 'G5', 2), (2, 'E5', 2)], [(0, 'F#5', 2), (2, 'A#4', 2)]]
    for s in (8, 32):
        for i, x in enumerate(tune): line(h, 'lead', lead, s + i, x, .85, .1)
    high = [[(0, 'E5', 3), (3, 'G5', 1)], [(0, 'B5', 4)], [(0, 'D5', 3), (3, 'G5', 1)], [(0, 'B5', 4)], [(0, 'C#5', 3), (3, 'E5', 1)], [(0, 'A5', 4)], [(0, 'A#5', 2), (2, 'F#5', 2)], [(0, 'C#5', 2), (2, 'F#5', 2)]]
    for s in (16, 40):
        for i, x in enumerate(high): line(h, 'lead', lead, s + i, x, .8, -.1); line(h, 'horn', brass, s + i, x, .8, .1, up=-12); line(b, 'horn', brass, s + i, x, .45, 0, up=-12)
    b.pump('pad', kicks, .4); b.pump('bass', kicks, .25, .1)
    return (b.render(dict(kick=0.62, hat=1.288, steel=0.884, bass=0.68, pad=0.68, arp=0.92, horn=0.945), dict(steel=(.5, .35), pad=(.35, 0), arp=(.25, .5), horn=(.4, .2)), 2.2, 2 / 3), h.render(dict(kick=0.8, snare=1.0, hat=0.918, tom=0.51, crash=0.6, gtr=0.64, lead=1.08, choir=0.594, horn=0.91), dict(snare=(.16, 0), tom=(.25, 0), gtr=(.06, 0), lead=(.28, .5), choir=(.5, 0), horn=(.3, 0)), 1.8, 2 / 3, drive=.62))


def horizon():
    # The menu march.
    m = Mix(108, 32); prog = ['C', 'Ab', 'F', 'G', 'C', 'Eb', 'Bb', 'G']; minor = {'C', 'F'}; kicks = []
    for bar in range(32):
        root = prog[bar % 8]; mi = root in minor; rn = n(CH[root]); rn += 12 if rn < 33 else 0; full = bar >= 8; loud = bar >= 16
        for q in (0, 2): m.put('kick', kick(.8), bar, q, .9 if full else .6); kicks.append((bar, q))
        for q, g in ((0, .5), (1, .8), (1.5, .3), (1.75, .35), (2, .45), (3, .85), (3.25, .3), (3.5, .4), (3.75, .5)): m.put('roll', snare(1) * .8, bar, q, g * (.9 if full else .55), .15)
        for q in (0, .5, 1, 1.5, 2, 2.5, 3, 3.5): m.put('bass', bass(rn - 12 if rn > 43 else rn, .4 * m.beat, .8), bar, q, .85 if q % 1 == 0 else .6)
        for i, x in enumerate(tri(root + '3', mi)): m.put('pad', strings(x + 12, 4 * m.beat), bar, 0, .9, (-.6, 0, .6)[i])
        if full and bar % 4 == 0: m.put('crash', crash(), bar, 0, .6, .3); m.put('boom', boom(), bar, 0, .5)
        if bar % 2: m.put('steel', anvil(420, 1), bar, 3, .5, -.4)
        if loud:
            c = CH[root]; riff(m, 'gtr', bar, [(0, c, 3, 0), (4, c, 1, 1), (6, c, 1, 1), (7, c, 1, 1), (8, c, 3, 0), (12, c, 1, 1), (14, c, 1, 1), (15, c, 1, 1)]); m.put('snare', snare(), bar, 1, .7); m.put('snare', snare(), bar, 3, .7)
            for i, x in enumerate(tri(root + '4', mi)): m.put('choir', choir(x, 3.7 * m.beat), bar, 0, .9, (-.5, 0, .5)[i])
        if bar % 8 == 7:
            for k, f in enumerate((110, 110, 92, 92, 74, 74, 60, 60)): m.put('tom', tom(f), bar, 2 + k * .25, .8, .6 - k * .17)
    theme = [[(0, 'G4', 1.5), (1.5, 'C5', .5), (2, 'Eb5', 2)], [(0, 'D5', 1), (1, 'C5', 1), (2, 'Ab4', 2)], [(0, 'C5', 1.5), (1.5, 'Bb4', .5), (2, 'Ab4', 1), (3, 'F4', 1)], [(0, 'G4', 3), (3, 'B4', 1)], [(0, 'C5', 1.5), (1.5, 'D5', .5), (2, 'Eb5', 2)], [(0, 'G5', 2), (2, 'F5', 1), (3, 'Eb5', 1)], [(0, 'F5', 2), (2, 'D5', 2)], [(0, 'D5', 2), (2, 'B4', 2)]]
    for s in (8, 16, 24):
        for i, x in enumerate(theme):
            line(m, 'horn', brass, s + i, x, .95, 0); line(m, 'horn', brass, s + i, x, .6, .2, up=-12)
            if s == 24: line(m, 'lead', lead, s + i, x, .5, -.2, up=12)
    m.pump('pad', kicks, .3)
    return (m.render(dict(kick=.72, roll=.8, snare=.8, bass=.72, pad=.95, crash=.5, boom=.5, steel=.5, gtr=.42, choir=.6, horn=1.2, tom=.55, lead=.8), dict(roll=(.3, 0), snare=(.2, 0), pad=(.4, 0), steel=(.6, .3), choir=(.5, 0), horn=(.35, .1), lead=(.3, .4), tom=(.3, 0)), 2.8, .75), None)


if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); tracks = dict(iron=iron, cinder=cinder, furnace=furnace, horizon=horizon)
    for name in sys.argv[2:] or tracks:
        for part, x in zip(('base', 'heat'), tracks[name]()):
            if x is None: continue
            x = level(x, -17.5 if part == 'base' else -15.5); f = os.path.join(out, name + ('-' + part if name != 'horizon' else '')); p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', f + '.mp3'], stdin=subprocess.PIPE); p.communicate(x.T.astype(np.float32).tobytes())
            np.save(f + '.npy', x.astype(np.float32)); print(name, part, round(x.shape[1] / SR, 3), 's', os.path.getsize(f + '.mp3') // 1024, 'KB', 'peak', round(float(np.abs(x).max()), 2), flush=True)
