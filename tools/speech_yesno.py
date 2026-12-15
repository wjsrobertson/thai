"""Yes/no tone models against the five-way one, in drill terms (2026-12-15; the user: "Have we tried single
tone yes/no models?"). On the full real-speech set with Praat's measures (mfa/praat_feats.json, made by the
praat_feats step: pitch, voicing strength, loudness), speakers held out (a fifth, by hash):

  - five yes/no networks, each one tone against the rest, weighted 50/50;
  - the five-way network (balanced by tone), its probability for the asked tone used as the yes/no score.

For each tone: AUC (how well the score separates that tone from the rest); with the threshold set so 90%
of right takes are accepted, how many of each other tone slip through. All syllables, and those of 200 ms
and over. (A "verdicts with not sure allowed" measure was dropped the same day: in running speech each
tone is a minority, so rejecting nearly everything was "90% right" by itself; it measured how often each
tone occurs, not a drill.)

  OPENBLAS_NUM_THREADS=8 OMP_NUM_THREADS=8 nice python3 -I tools/speech_yesno.py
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
third = lambda a: [np.mean(a[:8]), np.mean(a[8:16]), np.mean(a[16:])]
def feats(r):
    c = np.array(r['c']) - ref[r['spk']]; s = np.array(r['S']); i = np.array(r['I'])
    return np.concatenate([c, np.diff(c), [c.mean(), c[-1] - c[0], c.max() - c.min(), float(r['dead']), r['dur'] * 5, min(r['n'], 40) / 20],
                           s, third(s), i, third(i), [r['Ipeak'], r['vfrac']]])
X = np.array([feats(r) for r in rows]); X = (X - X.mean(0)) / (X.std(0) + 1e-6)
y = np.array([TONES.index(r['tone']) for r in rows])
test = np.array([zlib.crc32(r['spk'].encode()) % 5 == 0 for r in rows])
long_ = np.array([r['dur'] >= .2 for r in rows])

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
def report(name, score_of):
    print(f'\n{name}')
    for sel_name, sel in (('all', test), ('200 ms+', test & long_)):
        print(f'  {sel_name}:  tone      AUC   slip through at 90% of right takes accepted ({", ".join(TONES)})')
        for k, t in enumerate(TONES):
            sc = score_of(k)[sel]; yy = y[sel]; pos, neg = sc[yy == k], sc[yy != k]
            thr = np.quantile(pos, 0.10)  # 90% of right takes score above it
            slip = '  '.join(f'{(sc[yy == j] >= thr).mean()*100:4.0f}%' if j != k else '   — ' for j in range(5))
            print(f'    {t:10} {auc(pos, neg)*100:4.0f}%   {slip}')

print(f'{len(rows)} syllables, {len(ref)} speakers, {test.sum()} held out ({(test & long_).sum()} of 200 ms and over)', flush=True)
five = fit(X[~test], y[~test], 5)(X)
report('five-way network, its probability for the asked tone', lambda k: five[:, k])
yes = {}
for k, t in enumerate(TONES):
    yes[k] = fit(X[~test], (y[~test] == k).astype(int), 2)(X)[:, 1]
report('yes/no networks, one per tone', lambda k: yes[k])
both = lambda k: (five[:, k] + yes[k]) / 2
report('the two averaged', both)
