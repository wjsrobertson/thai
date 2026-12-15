"""A ceiling check for the tone guess (2026-12-15; the user: "try the ceiling check"). How much tone a large
pretrained speech model hears in the same syllables: XLS-R (facebook/wav2vec2-xls-r-300m: pretrained on
128 languages, Thai among them; not fine-tuned), frozen. Each syllable: the model's frames (20 ms) over its
span, averaged in thirds, at layers 6, 12, 18 and 24. On the Gowajee slice the tracker tests used (every
6th recording, in the same order as tools/speech_trackers.py, so rows line up with its output).

  nice conda run -n aligner python -I tools/speech_ceiling.py embed OUT.npz       # on the GPU
  OPENBLAS_NUM_THREADS=8 nice conda run -n aligner python -I tools/speech_ceiling.py score OUT.npz TRACKERS.json [12] [--words]

score: the same small balanced network (numpy, 3 seeds, held-out speakers) on each layer's thirds, on
Praat's features (pitch, voicing strength, loudness: the best so far), and on both together.
Too big for the app (1.2 GB): this only asks whether there's more to get from this speech.
"""
import json, os, sys, zlib
import numpy as np

MFA = os.path.expanduser('~/Development/datasets/thai-speech/mfa')
LAYERS = (6, 12, 18, 24)
TONES = ['mid', 'low', 'falling', 'high', 'rising']


def slice_rows():
    rows = [r for r in json.load(open(os.path.join(MFA, 'syllables.json'), encoding='utf8')) if r['src'] == 'gowajee']
    wavs = list(dict.fromkeys(r['wav'] for r in rows))[::6]
    by = {}
    for r in rows: by.setdefault(r['wav'], []).append(r)
    return [(w, by[w]) for w in wavs]


def embed(out):
    import torch, soundfile as sf
    from transformers import Wav2Vec2Model
    dev = 'cuda'
    model = Wav2Vec2Model.from_pretrained('facebook/wav2vec2-xls-r-300m').to(dev).half().eval()
    E, meta = [], []
    for n, (wav, sy) in enumerate(slice_rows()):
        x, sr = sf.read(wav, dtype='float32')
        if x.ndim > 1: x = x.mean(1)
        if sr != 16000:
            import librosa; x = librosa.resample(x, orig_sr=sr, target_sr=16000)
        x = (x - x.mean()) / (x.std() + 1e-7)
        with torch.no_grad():
            hs = model(torch.tensor(x, device=dev).half()[None], output_hidden_states=True).hidden_states
        H = torch.stack([hs[l][0] for l in LAYERS]).float().cpu().numpy()  # layers, frames, 1024
        t = (np.arange(H.shape[1]) + 0.5) * 0.02  # each frame's middle
        for r in sy:
            i = np.where((t >= r['s']) & (t <= r['e']))[0]
            if len(i) < 3:  # a very short syllable: the 3 frames nearest its middle
                i = np.sort(np.argsort(np.abs(t - (r['s'] + r['e']) / 2))[:3])
            parts = np.array_split(i, 3)
            E.append(np.stack([H[:, p].mean(1) for p in parts], 1).astype(np.float16))  # layers, 3, 1024
            meta.append((r['spk'], r['tone'], r['dead'], r['e'] - r['s']))
        if n % 500 == 0: print(f'  {n} recordings', flush=True)
    np.savez(out, E=np.stack(E), spk=[m[0] for m in meta], tone=[m[1] for m in meta], dead=[m[2] for m in meta], dur=[m[3] for m in meta])
    print(len(meta), 'syllables')


def softmax(z): z = z - z.max(1, keepdims=True); e = np.exp(z); return e / e.sum(1, keepdims=True)
def fit(X, y, K=5, hidden=64, epochs=60, lr=1e-3, seed=0, l2=1e-4):
    rng = np.random.default_rng(seed); D = X.shape[1]; Y = np.eye(K)[y]
    sw = (len(y) / (K * np.bincount(y, minlength=K)))[y][:, None]
    W = [rng.normal(0, 0.1 / np.sqrt(D / 64), (D, hidden)), np.zeros(hidden), rng.normal(0, 0.1, (hidden, K)), np.zeros(K)]
    m = [np.zeros_like(w) for w in W]; v = [np.zeros_like(w) for w in W]; t = 0
    for ep in range(epochs):
        idx = rng.permutation(len(X))
        for b in range(0, len(X), 256):
            i = idx[b:b + 256]; x = X[i]
            h = np.maximum(0, x @ W[0] + W[1]); p = softmax(h @ W[2] + W[3]); g = (p - Y[i]) * sw[i] / len(i)
            gh = (g @ W[2].T) * (h > 0); grads = [x.T @ gh, gh.sum(0), h.T @ g, g.sum(0)]; t += 1
            for k in range(4):
                gk = grads[k] + l2 * W[k]
                m[k] = 0.9 * m[k] + 0.1 * gk; v[k] = 0.999 * v[k] + 0.001 * gk ** 2
                W[k] -= lr * (m[k] / (1 - 0.9 ** t)) / (np.sqrt(v[k] / (1 - 0.999 ** t)) + 1e-8)
    return lambda x: softmax(np.maximum(0, x @ W[0] + W[1]) @ W[2] + W[3])


def score(npz, trackers):
    d = np.load(npz); E = d['E'].astype(np.float32)
    T = json.load(open(trackers))
    assert len(T) == len(E), (len(T), len(E))  # the same syllables, in the same order
    for k, r in enumerate(T): assert r['spk'] == d['spk'][k] and r['tone'] == d['tone'][k]
    # Praat's features, as speech_score.py: from each speaker's middle
    ok_p = np.array([bool(r['I'] and r['praat']['c'] and r['praat']['S']) for r in T])
    ref = {}
    for r, o in zip(T, ok_p):
        if o and r['tone'] == 'mid' and not r['dead']: ref.setdefault(r['spk'], []).append(np.median(r['praat']['c']))
    ref = {s: np.median(v) for s, v in ref.items() if len(v) >= 5}
    keep = np.array([o and r['spk'] in ref for r, o in zip(T, ok_p)])  # syllables Praat read, so every row is scored on the same ones
    third = lambda a: [np.mean(a[:8]), np.mean(a[8:16]), np.mean(a[16:])]
    def praat(r):
        c = np.array(r['praat']['c']) - ref[r['spk']]; s = np.array(r['praat']['S']); i = np.array(r['I'])
        return np.concatenate([c, np.diff(c), [c.mean(), c[-1] - c[0], c.max() - c.min(), float(r['dead']), r['dur'] * 5, min(r['praat']['n'], 40) / 20], s, third(s), i, third(i), [r['Ipeak']]])
    idx = np.where(keep)[0]
    P = np.array([praat(T[k]) for k in idx])
    y = np.array([TONES.index(T[k]['tone']) for k in idx])
    words = [r['word'] for _, sy in slice_rows() for r in sy]  # the same order as E and T
    by_word = '--words' in sys.argv
    if by_word:
        # Held out by word as well as speaker (the user's check, 2026-12-15): XLS-R hears the consonants and
        # vowels too, and a word's tone is fixed, so it could know the word and recall its tone without
        # hearing it. Tested: syllables of held-out words from held-out speakers; trained: neither.
        hw = np.array([zlib.crc32(words[k].encode()) % 5 == 0 for k in idx]); hs = np.array([zlib.crc32(T[k]['spk'].encode()) % 5 == 0 for k in idx])
        test = hw & hs; train_ = ~hw & ~hs
    else:
        test = np.array([zlib.crc32(T[k]['spk'].encode()) % 5 == 0 for k in idx]); train_ = ~test
    long_ = np.array([T[k]['dur'] >= .2 for k in idx])
    std = lambda X: (X - X[train_].mean(0)) / (X[train_].std(0) + 1e-6)
    print(f'{len(idx)} syllables, {train_.sum()} trained on ({"held-out words and speakers" if by_word else "held-out speakers"}: {test.sum()} tested, {(test & long_).sum()} of 200 ms and over); network, balanced, mean of 3 seeds')
    print(f"{'':34} {'all':>5} {'200ms+':>6}   " + '  '.join(f'{t:>7}' for t in TONES) + '   5-tone avg   high 200+')
    def run(name, X, hidden=64):
        X = std(X); oks = []
        for seed in (0, 1, 2):
            oks.append(fit(X[train_], y[train_], hidden=hidden, seed=seed)(X[test]).argmax(1) == y[test])
        ok = np.mean(oks, 0); yt = y[test]; lt = long_[test]; per = [ok[yt == i].mean() * 100 for i in range(5)]
        print(f"{name:34} {ok.mean()*100:4.0f}% {ok[lt].mean()*100:5.0f}%   " + '  '.join(f'{v:6.0f}%' for v in per) + f"   {np.mean(per):9.0f}%   {ok[lt & (yt == 3)].mean()*100:7.0f}%", flush=True)
    run('Praat: pitch, strength, loudness', P)
    dur = np.array([[T[k]['dur'] * 5, float(T[k]['dead'])] for k in idx])
    for li, l in enumerate(LAYERS):
        X = np.concatenate([E[idx, li].reshape(len(idx), -1), dur], 1)
        run(f'XLS-R layer {l}', X, hidden=128)
    best = int(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4].isdigit() else 12
    li = LAYERS.index(best)
    run(f'XLS-R layer {best} + Praat', np.concatenate([E[idx, li].reshape(len(idx), -1), dur, P], 1), hidden=128)


if __name__ == '__main__':
    {'embed': lambda: embed(sys.argv[2]), 'score': lambda: score(sys.argv[2], sys.argv[3])}[sys.argv[1]]()
