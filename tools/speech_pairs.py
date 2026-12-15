"""Pair models and speaker range normalisation (2026-12-15; the user: "yes, try pair models and speaker range
normalisation"). On the full real-speech set with Praat's measures (as tools/speech_yesno.py), speakers
held out (a fifth, by hash), each figure the mean of 3 seeds.

  1. Range: each speaker's curves from their middle (as now), or also divided by their pitch spread (the
     interquartile range of all their pitch values, as a standard deviation). The five-way network
     (balanced by tone), with each.
  2. Pairs: a network on just two tones, with features made for the contrast (start, lowest and end
     heights; the dip's depth and when, in ms; the rise after it; the last third's movement; where the
     peak is, in ms), against the five-way network's own choice between the same two.
     Accuracy (each tone weighted equally) and, set to accept 90% of the asked tone, how often the other
     slips through. All syllables, and those of 200 ms and over.

  OPENBLAS_NUM_THREADS=8 OMP_NUM_THREADS=8 nice python3 -I tools/speech_pairs.py
"""
import json, os, zlib
import numpy as np

TONES = ['mid', 'low', 'falling', 'high', 'rising']
rows = [r for r in json.load(open(os.path.expanduser('~/Development/datasets/thai-speech/mfa/praat_feats.json')))
        if r['c'] and r['S'] and r['I']]
ref = {}
for r in rows:
    if r['tone'] == 'mid' and not r['dead']: ref.setdefault(r['spk'], []).append(np.median(r['c']))
ref = {k: np.median(v) for k, v in ref.items() if len(v) >= 5}
rows = [r for r in rows if r['spk'] in ref]
spread = {}  # each speaker's pitch spread, in semitones (IQR / 1.349: a standard deviation, robust)
pool = {}
for r in rows: pool.setdefault(r['spk'], []).extend(r['c'])
for k, v in pool.items():
    q1, q3 = np.percentile(v, [25, 75]); spread[k] = max((q3 - q1) / 1.349, 0.5)
typical = np.median(list(spread.values()))
third = lambda a: [np.mean(a[:8]), np.mean(a[8:16]), np.mean(a[16:])]
def curve(r, ranged):
    c = np.array(r['c']) - ref[r['spk']]
    return c / spread[r['spk']] * typical if ranged else c  # ranged: in a typical speaker's semitones
def feats(r, ranged):
    c = curve(r, ranged); s = np.array(r['S']); i = np.array(r['I'])
    return np.concatenate([c, np.diff(c), [c.mean(), c[-1] - c[0], c.max() - c.min(), float(r['dead']), r['dur'] * 5, min(r['n'], 40) / 20],
                           s, third(s), i, third(i), [r['Ipeak'], r['vfrac']]])
def contrast(r, ranged):
    c = curve(r, ranged); ms = r['dur'] * 1000; lo, hi = int(c.argmin()), int(c.argmax())
    return [c[0], c.min(), c[-1], c[0] - c.min(), lo / 23 * ms, c[-1] - c.min(), c[-1] - c[16], c[16] - c[8], hi / 23 * ms, (23 - lo) / 23 * ms]
y = np.array([TONES.index(r['tone']) for r in rows])
test = np.array([zlib.crc32(r['spk'].encode()) % 5 == 0 for r in rows])
long_ = np.array([r['dur'] >= .2 for r in rows])
def std(X): return (X - X.mean(0)) / (X.std(0) + 1e-6)
def softmax(z): z = z - z.max(1, keepdims=True); e = np.exp(z); return e / e.sum(1, keepdims=True)
def fit(X, y, K, hidden=64, epochs=15, lr=1e-3, seed=0):
    """A one-hidden-layer network, Adam, each class's errors weighted by its rarity (balanced)."""
    rng = np.random.default_rng(seed); D = X.shape[1]; Y = np.eye(K)[y]
    sw = (len(y) / (K * np.bincount(y, minlength=K)))[y][:, None]
    W = [rng.normal(0, 0.1, (D, hidden)), np.zeros(hidden), rng.normal(0, 0.1, (hidden, K)), np.zeros(K)]
    m = [np.zeros_like(w) for w in W]; v = [np.zeros_like(w) for w in W]; t = 0
    for ep in range(epochs):
        idx = rng.permutation(len(X))
        for b in range(0, len(X), 256):
            i = idx[b:b + 256]; x = X[i]
            h = np.maximum(0, x @ W[0] + W[1]); p = softmax(h @ W[2] + W[3]); g = (p - Y[i]) * sw[i] / len(i)
            gh = (g @ W[2].T) * (h > 0); grads = [x.T @ gh, gh.sum(0), h.T @ g, g.sum(0)]; t += 1
            for k in range(4):
                gk = grads[k] + 1e-4 * W[k]
                m[k] = 0.9 * m[k] + 0.1 * gk; v[k] = 0.999 * v[k] + 0.001 * gk ** 2
                W[k] -= lr * (m[k] / (1 - 0.9 ** t)) / (np.sqrt(v[k] / (1 - 0.999 ** t)) + 1e-8)
    return lambda x: softmax(np.maximum(0, x @ W[0] + W[1]) @ W[2] + W[3])

def auc(pos, neg):
    s = np.concatenate([pos, neg]); r = s.argsort().argsort() + 1
    return (r[:len(pos)].sum() - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg))
SEEDS = (0, 1, 2)
print(f'{len(rows)} syllables, {len(ref)} speakers, {test.sum()} held out ({(test & long_).sum()} of 200 ms and over); '
      f'speakers\' spread: median {typical:.2f} semitones, middle half {np.percentile(list(spread.values()), 25):.2f}-{np.percentile(list(spread.values()), 75):.2f}', flush=True)
five = {}
for ranged in (False, True):
    X = std(np.array([feats(r, ranged) for r in rows]))
    ps = [fit(X[~test], y[~test], 5, seed=s)(X) for s in SEEDS]
    five[ranged] = np.mean(ps, 0)
    for name, sel in (('all', test), ('200 ms+', test & long_)):
        accs = [(p[sel].argmax(1) == y[sel]) for p in ps]; yy = y[sel]
        per = [np.mean([a[yy == k].mean() for a in accs]) * 100 for k in range(5)]
        aucs = [auc(five[ranged][sel][yy == k, k], five[ranged][sel][yy != k, k]) * 100 for k in range(5)]
        print(f"five-way, {'middle and range' if ranged else 'middle only':17} {name:8} acc {np.mean([a.mean() for a in accs])*100:3.0f}%  5-tone avg {np.mean(per):3.0f}%  "
              + '  '.join(f'{t} {v:3.0f}%' for t, v in zip(TONES, per)) + '   AUC ' + ' '.join(f'{v:.0f}' for v in aucs), flush=True)

def pair_report(name, sc, yy, a):
    """sc: a score for tone a over syllables of a and b. Balanced accuracy at 0.5; the other's slip-through at 90% of a accepted, and the same with the roles swapped."""
    pa, pb = sc[yy == a], sc[yy != a]
    bal = ((pa >= .5).mean() + (pb < .5).mean()) / 2
    slip_b = (pb >= np.quantile(pa, .1)).mean(); slip_a = (pa <= np.quantile(pb, .9)).mean()
    return f'{name:26} acc {bal*100:3.0f}%  AUC {auc(pa, pb)*100:3.0f}%  {TONES[a]} asked, other slips {slip_b*100:3.0f}%  other asked, {TONES[a]} slips {slip_a*100:3.0f}%'
for a, b in (('high', 'rising'), ('low', 'rising'), ('mid', 'falling'), ('mid', 'low')):
    ka, kb = TONES.index(a), TONES.index(b)
    print(f'\n{a} or {b}', flush=True)
    sel_all = (y == ka) | (y == kb)
    for ranged in (False, True):
        R = [r for r, s in zip(rows, sel_all) if s]
        X = std(np.array([np.concatenate([feats(r, ranged), contrast(r, ranged)]) for r in R]))
        yy = (y[sel_all] == ka).astype(int); tt = test[sel_all]; ll = long_[sel_all]
        sc = np.mean([fit(X[~tt], yy[~tt], 2, seed=s)(X)[:, 1] for s in SEEDS], 0)
        f5 = five[ranged][sel_all]; f5 = f5[:, ka] / (f5[:, ka] + f5[:, kb])  # the five-way's choice between the two
        yk = np.where(yy == 1, ka, kb)
        for name, sel in (('all', tt), ('200 ms+', tt & ll)):
            tag = 'range' if ranged else 'middle'
            print('  ' + pair_report(f'five-way, {tag}, {name}', f5[sel], yk[sel], ka))
            print('  ' + pair_report(f'pair model, {tag}, {name}', sc[sel], yk[sel], ka), flush=True)
