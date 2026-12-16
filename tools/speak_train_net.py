"""Trains Speaking's tone network and writes data/speak-model.json (2026-12-15; the user: "make the speech
section the best we can in the meantime ... as a baseline"). Reads tools/speak_net_data.mjs's output: each
syllable's features as speak.js makes them. A small network (one hidden layer of 64), each tone weighted
by its rarity so none wins by default; the synthetic words weighted up to a quarter of the whole (careful
single words, nearer what a learner says than syllables cut from sentences). Two of it, as the app uses:
`height` (from the learner's middle, once known) and `shape` (from the take's own median, before).

  OPENBLAS_NUM_THREADS=8 OMP_NUM_THREADS=8 nice python3 -I tools/speak_train_net.py [--share 0.25] [--check] [--write]

--share: the synthetic words' part of the training weight.

--check: train on four fifths, report on the fifth held out (real speakers it hasn't heard; synthetic
words it hasn't seen), and write the check models to mfa/net-check.json for speak_net_check.mjs (the same
syllables through speak.js, to show the app hears them alike). --write: train on everything and write
data/speak-model.json.
"""
import json, os, sys
from datetime import date
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
MFA = os.path.expanduser('~/Development/datasets/thai-speech/mfa')
TONES = ['mid', 'low', 'falling', 'high', 'rising']
# SPEAK_TRACKER=pyin (2026-12-15, trying our pYIN against YIN): its files have -pyin; the model records it.
HOW = os.environ.get('SPEAK_TRACKER', 'yin'); SFX = '' if HOW == 'yin' else '-' + HOW
meta = json.load(open(os.path.join(MFA, f'net-data{SFX}.json')))
D, rows = meta['D'], meta['rows']
y = np.array([r['y'] for r in rows]); test = np.array([r['test'] for r in rows])
synth = np.array([r['src'] == 'synthetic' for r in rows]); dur = np.array([r['dur'] for r in rows])
dead = np.array([r['dead'] for r in rows])
src = np.array([r['src'] for r in rows])
# --skip NAME (2026-12-15): a set's syllables left out of training, still tested on (does adding it help?)
skip = np.isin(src, sys.argv[sys.argv.index('--skip') + 1].split(',')) if '--skip' in sys.argv else np.zeros(len(rows), bool)
SHARE = float(sys.argv[sys.argv.index('--share') + 1]) if '--share' in sys.argv else 0.25
X = {k: np.fromfile(os.path.join(MFA, f'net-{k}{SFX}.f32'), dtype=np.float32).reshape(len(rows), D).astype(np.float64) for k in ('height', 'own')}

def softmax(z): z = z - z.max(1, keepdims=True); e = np.exp(z); return e / e.sum(1, keepdims=True)
DEAD_MASK = np.array([0, 1, 1, 1, 0], bool)  # speak.js: a dead syllable is low, falling or high
def predict(m, Xr, deadr):
    Z = (Xr - m['mu']) / m['sd']
    z = np.maximum(0, Z @ m['W1'] + m['b1']) @ m['W2'] + m['b2']
    z[deadr[:, None] & ~DEAD_MASK[None, :]] = -np.inf
    return softmax(z)
def fit(Xr, yr, sr, hidden=64, epochs=15, lr=1e-3, seed=0):
    rng = np.random.default_rng(seed)
    mu, sd = Xr.mean(0), Xr.std(0) + 1e-6; Z = (Xr - mu) / sd
    w = (len(yr) / (5 * np.bincount(yr, minlength=5)))[yr]  # each tone by its rarity
    w = np.where(sr, w * (SHARE / (1 - SHARE)) * (~sr).sum() / max(sr.sum(), 1), w)  # synthetic: SHARE of the weight
    w = w / w.mean()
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
def as_json(m):  # rounded: ~4 significant figures is plenty; more: its last features are speak.js moreOf's (2026-12-16)
    return {'net': True, 'more': True, **{k: np.round(v, 4).tolist() for k, v in m.items()}}

def report(name, p, sel):
    ok = p[sel].argmax(1) == y[sel]; yy = y[sel]
    per = [ok[yy == k].mean() * 100 for k in range(5)]
    print(f'  {name:30} {ok.mean()*100:4.0f}%   5-tone avg {np.mean(per):3.0f}%   ' + '  '.join(f'{t} {v:3.0f}%' for t, v in zip(TONES, per)), flush=True)

if '--check' in sys.argv:
    out = {}
    for kind, key in (('height', 'height'), ('shape', 'own')):
        m = fit(X[key][~test & ~skip], y[~test & ~skip], synth[~test & ~skip])
        p = predict(m, X[key], dead)
        print(f'{kind} (trained on four fifths; heard in the fifth held out):')
        report('real, all', p, test & ~synth)
        report('real, 200 ms and over', p, test & ~synth & (dur >= .2))
        report('synthetic words', p, test & synth)
        for s_ in sorted(set(src) - {'synthetic'}):  # each source's held-out speakers
            report(f'  {s_}, all', p, test & (src == s_))
            report(f'  {s_}, 200 ms and over', p, test & (src == s_) & (dur >= .2))
        out[kind] = as_json(m)
    json.dump(out, open(os.path.join(MFA, f'net-check{SFX}.json'), 'w'))

if '--write' in sys.argv:
    path = os.path.join(ROOT, 'data/speak-model.json')
    old = json.load(open(path))
    model = {}
    for kind, key in (('height', 'height'), ('shape', 'own')):
        model[kind] = as_json(fit(X[key], y, synth))
    model['shape']['own'] = True  # speak.js: measure the curve from its own median first
    out = {'note': 'speak.js hearTone: written by tools/speak_train_net.py from real speech (`sets`) and synthetic one-syllable clips. Do not edit.',
           'made': date.today().isoformat(), 'words': len(rows), 'heights': old['heights'], **model,
           # the tracker it was trained on, which the app then tracks with (speak.js trackOf); and the app's
           # voice's middle as that tracker hears it (speak_check.mjs --dump), for drawing its clips
           'tracker': HOW, 'sets': ['gowajee', 'fleurs', *[x for x in os.environ.get('SPEAK_SETS', '').split(',') if x]], 'ref': round(json.load(open(os.path.join(MFA, f'synth{SFX}.json')))['ref'], 1)}
    json.dump(out, open(path, 'w'), separators=(',', ':'))
    print('wrote', path, os.path.getsize(path) // 1024, 'KB')
