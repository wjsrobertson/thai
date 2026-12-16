"""Scores one pYIN setting's tracks for tools/speak_pyin_tune.mjs (2026-12-16; the user: "have you tried pyin
tuning"): the tone network (height) trained five times, each fifth of the speakers held out once, so every
speaker is heard new and the score is steadier than one fifth's. The network and its training are
speak_train_net.py's (fit and predict, copied: that script reads its files as it loads), without the
synthetic words.

  python3 -I tools/speak_pyin_eval.py ~/Development/datasets/thai-speech/mfa/tune/base

Prints: right of every syllable (one with no pitch counts as wrong), right of those with a pitch, the
five tones' average, each tone, and each set.
"""
import json, sys
import numpy as np

TONES = ['mid', 'low', 'falling', 'high', 'rising']
DEAD_MASK = np.array([0, 1, 1, 1, 0], bool)  # speak.js: a dead syllable is low, falling or high


def softmax(z): z = z - z.max(1, keepdims=True); e = np.exp(z); return e / e.sum(1, keepdims=True)


def predict(m, Xr, deadr):
    Z = (Xr - m['mu']) / m['sd']
    z = np.maximum(0, Z @ m['W1'] + m['b1']) @ m['W2'] + m['b2']
    z[deadr[:, None] & ~DEAD_MASK[None, :]] = -np.inf
    return softmax(z)


def fit(Xr, yr, hidden=64, epochs=15, lr=1e-3, seed=0):
    rng = np.random.default_rng(seed)
    mu, sd = Xr.mean(0), Xr.std(0) + 1e-6; Z = (Xr - mu) / sd
    w = (len(yr) / (5 * np.bincount(yr, minlength=5)))[yr]; w = w / w.mean()  # each tone by its rarity
    Y = np.eye(5)[yr]
    W = [rng.normal(0, 0.1, (Z.shape[1], hidden)), np.zeros(hidden), rng.normal(0, 0.1, (hidden, 5)), np.zeros(5)]
    m_ = [np.zeros_like(a) for a in W]; v_ = [np.zeros_like(a) for a in W]; t = 0
    for ep in range(epochs):
        idx = rng.permutation(len(Z))
        for b in range(0, len(Z), 256):
            i = idx[b:b + 256]; x = Z[i]
            h = np.maximum(0, x @ W[0] + W[1]); p = softmax(h @ W[2] + W[3]); g = (p - Y[i]) * w[i][:, None] / len(i)
            gh = (g @ W[2].T) * (h > 0); grads = [x.T @ gh, gh.sum(0), h.T @ g, g.sum(0)]; t += 1
            for k in range(4):
                gk = grads[k] + 1e-4 * W[k]
                m_[k] = 0.9 * m_[k] + 0.1 * gk; v_[k] = 0.999 * v_[k] + 0.001 * gk ** 2
                W[k] -= lr * (m_[k] / (1 - 0.9 ** t)) / (np.sqrt(v_[k] / (1 - 0.999 ** t)) + 1e-8)
    return {'mu': mu, 'sd': sd, 'W1': W[0], 'b1': W[1], 'W2': W[2], 'b2': W[3]}


def jhash(s):  # speak_net_data.mjs's hash, so the folds are its held-out fifths and their neighbours
    h = 7
    for ch in s: h = (h * 31 + ord(ch)) & 0xffffffff
    return h


base = sys.argv[1]
meta = json.load(open(base + '.json'))
rows = meta['rows']
X = np.fromfile(base + '.f32', dtype=np.float32).reshape(len(rows), meta['D']).astype(np.float64)
y = np.array([r['y'] for r in rows]); dead = np.array([r['dead'] for r in rows]); src = np.array([r['src'] for r in rows])
fold = np.array([jhash(r['spk']) % 5 for r in rows])
ok = np.zeros(len(rows), bool)
for f in range(5):
    m = fit(X[fold != f], y[fold != f])
    ok[fold == f] = predict(m, X[fold == f], dead[fold == f]).argmax(1) == y[fold == f]
per = [ok[y == k].mean() * 100 for k in range(5)]
sets = '  '.join(f'{s} {ok[src == s].mean() * 100:.1f}' for s in sorted(set(src)))
if '--detail' in sys.argv:  # (2026-12-16, working on low) what each tone is heard as, live and dead, by set
    heard = np.zeros(len(rows), int)
    for f in range(5):
        m = fit(X[fold != f], y[fold != f])
        heard[fold == f] = predict(m, X[fold == f], dead[fold == f]).argmax(1)
    for s_ in sorted(set(src)):
        for d_, name in ((False, 'live'), (True, 'dead')):
            sel = (src == s_) & (dead == d_)
            print(f'{s_} {name}: said ↓ heard →  ' + ' '.join(f'{t[:4]:>5}' for t in TONES))
            for k, t in enumerate(TONES):
                r = sel & (y == k)
                if r.sum(): print(f'  {t:8} {r.sum():6}       ' + ' '.join(f'{(heard[r] == j).mean() * 100:5.0f}' for j in range(5)))
print(f'all {ok.sum() / meta["total"] * 100:.1f}%  pitched {ok.mean() * 100:.1f}% ({len(rows)})  avg {np.mean(per):.1f}  '
      + ' '.join(f'{t[:4]} {v:.0f}' for t, v in zip(TONES, per)) + f'  | {sets}')
