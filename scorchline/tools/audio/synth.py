# A small offline studio: drums, amped guitar, bass, strings, choir, lead. Everything is synthesised, no samples.
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter

SR = 32000
rng = np.random.default_rng(16)


def hz(n): return 440 * 2 ** ((n - 69) / 12)


NAMES = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}


def n(s): return NAMES[s[:-1]] + 12 * (int(s[-1]) + 1)


def filt(x, kind, f, order=2): return sosfilt(butter(order, np.array(f) / (SR / 2), kind, output='sos'), x)


def env(length, a, d, s, r, hold):
    """ADSR in seconds; hold is the gate length."""
    t = np.arange(length) / SR; e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    return e * np.where(t > hold, np.exp(-(t - hold) / max(r, 1e-4)), 1)


def saw(f, length, phase=None, vib=0, rate=5.2):
    t = np.arange(length) / SR; ph = (rng.random() if phase is None else phase) + f * t
    if vib: ph = ph + f * vib * np.sin(2 * np.pi * rate * t) / (2 * np.pi * rate)
    dt = f / SR; x = ph % 1; y = 2 * x - 1
    lo = x < dt; hi = x > 1 - dt; a = x / dt; b = (x - 1) / dt  # PolyBLEP keeps the top clean
    return y - np.where(lo, a + a - a * a - 1, 0) - np.where(hi, b * b + b + b + 1, 0)


def pulse(f, length, w=.5, vib=0):
    p = rng.random(); return .5 * (saw(f, length, p, vib) - saw(f, length, p + w, vib))


def sweep_lp(x, f0, f1, tau, q=.9):
    """Resonant low pass whose cutoff falls from f0 to f1; processed in short blocks."""
    out = np.zeros_like(x); z = np.zeros(2); block = 128
    for i in range(0, len(x), block):
        fc = f1 + (f0 - f1) * np.exp(-(i / SR) / tau); w = 2 * np.pi * min(fc, SR * .44) / SR; al = np.sin(w) / (2 * q); c = np.cos(w); a0 = 1 + al
        b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2]) / a0; a = np.array([1, -2 * c / a0, (1 - al) / a0]); out[i:i + block], z = lfilter(b, a, x[i:i + block], zi=z)
    return out


_cache = {}


def memo(f):
    def g(*a, **k):
        key = (f.__name__, a, tuple(sorted(k.items())))
        if key not in _cache: _cache[key] = f(*a, **k)
        return _cache[key]
    return g


@memo
def kick(hard=1.0):
    L = int(.42 * SR); t = np.arange(L) / SR; ph = 2 * np.pi * np.cumsum(46 + 150 * np.exp(-t / .028)) / SR
    x = np.sin(ph) * np.exp(-t / .13) + .5 * filt(rng.standard_normal(L), 'high', 1800) * np.exp(-t / .004); return np.tanh(x * 2.2 * hard) * .9


@memo
def snare(v=0):
    L = int(.5 * SR); t = np.arange(L) / SR; body = np.sin(2 * np.pi * (188 + 60 * np.exp(-t / .02)) * t) * np.exp(-t / .07)
    nz = filt(rng.standard_normal(L), 'band', [900, 9000]) * np.exp(-t / .11); gate = np.where(t < .19, 1, np.exp(-(t - .19) / .016)); room = filt(rng.standard_normal(L), 'band', [300, 3200]) * .32 * gate
    return np.tanh((body * .9 + nz * .85 + room) * 1.5) * .72


@memo
def hat(open_=0, v=0):
    L = int((.32 if open_ else .07) * SR); t = np.arange(L) / SR; x = sum(np.sign(np.sin(2 * np.pi * f * t + v)) for f in (3170, 4210, 5333, 6907, 8111)); return filt(x * .12 + rng.standard_normal(L) * .4, 'high', 7200) * np.exp(-t / (.11 if open_ else .016)) * .42


@memo
def crash():
    L = int(2.4 * SR); t = np.arange(L) / SR; x = rng.standard_normal(L) + sum(np.sin(2 * np.pi * f * t) for f in (2210, 3391, 4470, 5815, 7340)) * .4; return filt(x, 'high', 2600) * np.exp(-t / .55) * .3


@memo
def tom(f=95):
    L = int(.5 * SR); t = np.arange(L) / SR; return np.tanh((np.sin(2 * np.pi * np.cumsum(f * (1 + .7 * np.exp(-t / .04))) / SR) * np.exp(-t / .16) + .2 * filt(rng.standard_normal(L), 'low', 900) * np.exp(-t / .03)) * 1.8) * .7


@memo
def anvil(f=410, long=0):
    """Struck steel: inharmonic partials over a short scrape."""
    L = int((1.5 if long else .6) * SR); t = np.arange(L) / SR; x = np.zeros(L)
    for k, (r, a) in enumerate(((1, 1), (2.32, .8), (3.86, .7), (5.17, .5), (7.4, .42), (9.9, .3))): x += a * np.sin(2 * np.pi * f * r * t * (1 + .0015 * k) + k) * np.exp(-t * (3 + 2.6 * k) / (1.6 if long else .6))
    return np.tanh((x * .5 + filt(rng.standard_normal(L), 'band', [2000, 9000]) * np.exp(-t / .012) * .8) * 1.4) * .45


@memo
def boom():
    L = int(2.6 * SR); t = np.arange(L) / SR; return np.tanh((np.sin(2 * np.pi * np.cumsum(33 + 60 * np.exp(-t / .09)) / SR) * np.exp(-t / .7) + filt(rng.standard_normal(L), 'low', 240) * np.exp(-t / .4) * 1.2) * 1.4) * .8


@memo
def bass(note, dur, grit=1.0):
    L = int((dur + .1) * SR); f = hz(note); x = .6 * saw(f, L) + .4 * pulse(f * 1.003, L, .4) + .55 * np.sin(2 * np.pi * f * np.arange(L) / SR); x = sweep_lp(x, 1500 * grit + 200, 240, .11, 1.3) * env(L, .003, .18, .62, .03, dur); return np.tanh(x * 1.9) * .5


def cab(x): return filt(filt(filt(x, 'high', 95), 'low', 4300, 4), 'band', [70, 6000], 1)


@memo
def guitar(note, dur, mute=0, side=0, fifth=1):
    """One amped string pair, double tracked by calling with another side."""
    L = int((dur + .14) * SR); f = hz(note) * (1 + (.0021 if side else -.0018)); t = np.arange(L) / SR; x = saw(f, L) + .5 * pulse(f, L, .33)
    if fifth: x += .85 * saw(f * 1.4983, L) + .7 * saw(f * 2.002, L)
    x += filt(rng.standard_normal(L), 'band', [1500, 6000]) * np.exp(-t / .006) * 1.4
    if mute: x = sweep_lp(x, 2400, 420, .035, .8) * env(L, .001, .06, .1, .02, min(dur, .11))
    else: x = x * env(L, .002, 1.2, .72, .05, dur)
    x = np.tanh(filt(x, 'high', 110) * 5.5); x = np.tanh(x * 1.6 + .12); return cab(x) * (.40 if mute else .34)


@memo
def strings(note, dur, bright=2200):
    L = int((dur + .9) * SR); f = hz(note); x = sum(saw(f * d, L, vib=.0035, rate=4.6 + i * .4) for i, d in enumerate((.994, 1, 1.006))); return filt(x, 'low', bright, 2) * env(L, .34, 3, .85, .4, dur) * .13


@memo
def choir(note, dur, vowel='a'):
    L = int((dur + 1.1) * SR); f = hz(note); x = sum(saw(f * d, L, vib=.006, rate=4.9 + i * .33) for i, d in enumerate((.992, .998, 1.004, 1.011))); bands = {'a': ((730, 1), (1090, .6), (2440, .22)), 'o': ((450, 1), (800, .55), (2500, .12))}[vowel]
    return sum(filt(x, 'band', [b * .88, b * 1.14], 2) * g for b, g in bands) * env(L, .28, 3, .9, .5, dur) * .30


@memo
def brass(note, dur):
    L = int((dur + .22) * SR); f = hz(note); x = sum(saw(f * d, L, vib=.002) for d in (.997, 1.003, .5)); return np.tanh(sweep_lp(x, 700, 2600, .06, .8) * env(L, .028, .5, .75, .07, dur) * .8) * .33


@memo
def lead(note, dur, w=.28):
    L = int((dur + .25) * SR); f = hz(note); x = pulse(f, L, w, vib=.007) + .8 * saw(f * 1.006, L, vib=.007) + .4 * saw(f * .5, L); return np.tanh(filt(x, 'low', 3600) * env(L, .008, .5, .7, .08, dur) * 1.5) * .26


@memo
def arp(note, dur, cut=2600): L = int((dur + .1) * SR); f = hz(note); return sweep_lp(pulse(f, L, .25) + .5 * saw(f * 1.004, L), cut, 380, .07, 2.2) * env(L, .002, .1, .25, .04, dur) * .30


@memo
def drone(note, dur):
    L = int(dur * SR); t = np.arange(L) / SR; f = hz(note); x = sum(saw(f * d, L) for d in (.5, 1, 1.007)); lfo = 380 + 240 * np.sin(2 * np.pi * t / dur * 2); out = np.zeros(L); z = np.zeros(1)
    for i in range(0, L, 256): a = np.exp(-2 * np.pi * lfo[i] / SR); out[i:i + 256], z = lfilter([1 - a], [1, -a], x[i:i + 256], zi=z)
    return out * np.minimum(1, np.minimum(t / 1.2, (dur - t) / 1.2)) * .22


def room(seconds, dark=5200, seed=3):
    r = np.random.default_rng(seed); L = int(seconds * SR); t = np.arange(L) / SR; ir = np.stack([filt(r.standard_normal(L) * np.exp(-t / (seconds * .22)), 'low', dark) for _ in range(2)]); ir[:, :int(.012 * SR)] *= .2; return ir / np.sqrt((ir ** 2).sum(1, keepdims=True))


class Mix:
    """A looping stereo bus. Anything that rings past the end folds back to the start."""
    def __init__(self, bpm, bars, beats=4): self.bpm = bpm; self.beat = 60 / bpm; self.bars = bars; self.beats = beats; self.len = int(round(bars * beats * self.beat * SR)); self.tail = 5 * SR; self.bus = {}

    def put(self, bus, x, bar, beat, gain=1.0, pan=0.0):
        b = self.bus.setdefault(bus, np.zeros((2, self.len + self.tail))); i = int(round(((bar * self.beats + beat) * self.beat) * SR)) % self.len; e = min(b.shape[1], i + len(x)); l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
        b[0, i:e] += x[:e - i] * gain * l; b[1, i:e] += x[:e - i] * gain * r

    def pump(self, bus, kicks, depth=.45, rel=.16):
        """Side chain: the kick pushes the sustained parts down."""
        g = np.ones(self.len + self.tail); L = int(rel * 2.2 * SR); dip = 1 - depth * np.exp(-np.arange(L) / SR / rel)
        for bar, beat in kicks: i = int(((bar * self.beats + beat) * self.beat) * SR) % self.len; e = min(len(g), i + L); g[i:e] = np.minimum(g[i:e], dip[:e - i])
        if bus in self.bus: self.bus[bus] *= g

    def render(self, levels, sends, verb=1.9, delay=None, width=1.0, drive=1.0):
        out = np.zeros((2, self.len + self.tail)); wet = np.zeros_like(out); echo = np.zeros_like(out)
        for k, b in self.bus.items():
            if k not in levels: continue
            x = b * levels[k]; out += x; s = sends.get(k, (0, 0)); wet += x * s[0]; echo += x * s[1]
        if delay:
            d = int(delay * self.beat * SR); taps = np.zeros_like(out)
            for j in range(1, 6): taps[j % 2, d * j:] += echo[(j + 1) % 2, :-d * j] * .52 ** j
            out += filt(taps, 'band', [300, 4200], 1); wet += taps * .25
        ir = room(verb); rv = np.stack([fftconvolve(wet[c], ir[c])[:out.shape[1]] for c in (0, 1)]); out += filt(rv, 'high', 140) * 1.0
        loop = out[:, :self.len].copy(); t = out[:, self.len:]; loop[:, :t.shape[1]] += t
        loop = filt(np.concatenate([loop[:, -SR:], loop], 1), 'high', 28)[:, SR:]; m = loop.mean(0); loop = m + (loop - m) * width
        return np.tanh(loop * drive)


def level(x, rms_db, peak=.93):
    g = 10 ** (rms_db / 20) / np.sqrt((x ** 2).mean()); y = x * g; over = np.abs(y).max()
    if over > peak: y = np.tanh(y / peak * 1.05) * peak / np.tanh(max(1.05, over / peak * 1.05))
    return y
