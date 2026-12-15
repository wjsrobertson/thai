"""Scores the trackers' syllables (tools/speech_trackers.py): a small network (64 hidden, numpy), balanced
by tone, held-out speakers (a fifth, by hash), mean of 3 seeds; pitch alone, then with voicing strength
and loudness. 8 threads (the user's call: the box does other work).

  OPENBLAS_NUM_THREADS=8 OMP_NUM_THREADS=8 python3 -I tools/speech_score.py OUT.json praat,pyin,crepe
"""
import json, os, zlib, numpy as np


import sys
TONES = ['mid', 'low', 'falling', 'high', 'rising']
FEATS, KS = sys.argv[1], sys.argv[2].split(',')
rows = [r for r in json.load(open(FEATS)) if r['I'] and all(r.get(k, {}).get('c') and r[k]['S'] for k in KS)]
refs = {}
for k in KS:
    ref = {}
    for r in rows:
        if r['tone'] == 'mid' and not r['dead']: ref.setdefault(r['spk'], []).append(np.median(r[k]['c']))
    refs[k] = {s: np.median(v) for s, v in ref.items() if len(v) >= 5}
rows = [r for r in rows if all(r['spk'] in refs[k] for k in KS)]
y = np.array([TONES.index(r['tone']) for r in rows]); test = np.array([zlib.crc32(r['spk'].encode()) % 5 == 0 for r in rows])
dur = np.array([r['dur'] for r in rows]); long_ = dur[test] >= .2
third = lambda a: [np.mean(a[:8]), np.mean(a[8:16]), np.mean(a[16:])]
def X_of(k, extra):
    X = []
    for r in rows:
        c = np.array(r[k]['c']) - refs[k][r['spk']]
        f = [c, np.diff(c), [c.mean(), c[-1] - c[0], c.max() - c.min(), float(r['dead']), r['dur'] * 5, min(r[k]['n'], 40) / 20]]
        if extra: a = np.array(r[k]['S']); b = np.array(r['I']); f += [a, third(a), b, third(b), [r['Ipeak']]]
        X.append(np.concatenate(f))
    X = np.array(X); return (X - X.mean(0)) / (X.std(0) + 1e-6)
def softmax(z): z = z - z.max(1, keepdims=True); e = np.exp(z); return e / e.sum(1, keepdims=True)
def fit(X, y, hidden=0, epochs=60, lr=1e-3, balanced=False):
    D = X.shape[1]; Y = np.eye(5)[y]
    cw = (len(y) / (5 * np.bincount(y, minlength=5))) if balanced else np.ones(5)
    sw = cw[y]  # a rarer tone's mistakes count for more: each example's error weighted
    W = [rng.normal(0, 0.1, (D, hidden or 5)), np.zeros(hidden or 5)] + ([rng.normal(0, 0.1, (hidden, 5)), np.zeros(5)] if hidden else [])
    m = [np.zeros_like(w) for w in W]; v = [np.zeros_like(w) for w in W]; t = 0
    for ep in range(epochs):
        idx = rng.permutation(len(X))
        for b in range(0, len(X), 256):
            i = idx[b:b + 256]; x, yy, ww = X[i], Y[i], sw[i][:, None]
            if hidden:
                h = np.maximum(0, x @ W[0] + W[1]); p = softmax(h @ W[2] + W[3]); g = (p - yy) * ww / len(i)
                gh = (g @ W[2].T) * (h > 0)
                grads = [x.T @ gh, gh.sum(0), h.T @ g, g.sum(0)]
            else:
                p = softmax(x @ W[0] + W[1]); g = (p - yy) * ww / len(i); grads = [x.T @ g, g.sum(0)]
            t += 1
            for k in range(len(W)):
                grads[k] = grads[k] + 1e-4 * W[k]
                m[k] = 0.9 * m[k] + 0.1 * grads[k]; v[k] = 0.999 * v[k] + 0.001 * grads[k] ** 2
                W[k] -= lr * (m[k] / (1 - 0.9 ** t)) / (np.sqrt(v[k] / (1 - 0.999 ** t)) + 1e-8)
    return lambda x: (softmax(np.maximum(0, x @ W[0] + W[1]) @ W[2] + W[3]) if hidden else softmax(x @ W[0] + W[1])).argmax(1)


print(f"{len(rows)} syllables every tracker read ({test.sum()} held out, {long_.sum()} of 200 ms and over); network, balanced, mean of 3 seeds")
print(f"{'':30} {'all':>5} {'200ms+':>6}   " + '  '.join(f'{t:>7}' for t in TONES) + '   5-tone avg   high 200+')
for k in KS:
    for extra in (False, True):
        X = X_of(k, extra); oks = []
        for seed in (0, 1, 2):
            rng = np.random.default_rng(seed)
            oks.append(fit(X[~test], y[~test], 64, balanced=True)(X[test]) == y[test])
        ok = np.mean(oks, 0); yt = y[test]; per = [ok[yt == i].mean() * 100 for i in range(5)]
        name = k + (' + strength, loudness' if extra else ' pitch')
        print(f"{name:30} {ok.mean()*100:4.0f}% {ok[long_].mean()*100:5.0f}%   " + '  '.join(f'{v:6.0f}%' for v in per) + f"   {np.mean(per):9.0f}%   {ok[long_ & (yt == 3)].mean()*100:7.0f}%", flush=True)
