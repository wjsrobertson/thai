"""Pitch trackers compared for Speaking (2026-12-15): Praat, pYIN (librosa) and CREPE (torchcrepe, tiny), on a
slice of Gowajee (every 6th recording). Each syllable: each tracker's curve (speak.js's clean-up, ported),
its voicing strength or probability, and Praat's loudness, stretched to 24 points. Run in the aligner env:

  OMP_NUM_THREADS=1 nice conda run -n aligner python -I tools/speech_trackers.py OUT.json

then tools/speech_score.py OUT.json praat,pyin,crepe. Results: docs/implementation-notes.md,
"Real speech: which tracker, which features"."""
import json, math, os, sys
from multiprocessing import Pool
import numpy as np
import parselmouth, librosa
try:
    import torch, torchcrepe
except ImportError:
    torchcrepe = None
MFA = os.path.expanduser('~/Development/datasets/thai-speech/mfa')
N = 24

def med(a): s = sorted(a); return s[len(s) // 2]  # speak.js median: the upper middle
def st(f, ref): return 12 * math.log2(f / ref)
def voiced(fr, s, e):  # speak.js voiced()
    pts = [(t, f) for t, f in fr if f > 0 and s <= t <= e]
    if len(pts) < 5: return []
    m = med([f for _, f in pts]); pts = [(t, f) for t, f in pts if abs(st(f, m)) < 9]
    pts = [(t, med([q for _, q in pts[max(0, i - 2):i + 3]])) for i, (t, _) in enumerate(pts)]
    return pts[int(len(pts) * 0.08):len(pts) - int(len(pts) * 0.1)]
def contour(pts):  # speak.js contour(), from 100 Hz
    if len(pts) < 4: return None
    t0, span = pts[0][0], (pts[-1][0] - pts[0][0]) or 1; out, k = [], 0
    for i in range(N):
        t = t0 + i / (N - 1) * span
        while k < len(pts) - 2 and pts[k + 1][0] < t: k += 1
        (ta, fa), (tb, fb) = pts[k], pts[k + 1]; u = min(1, max(0, (t - ta) / ((tb - ta) or 1)))
        out.append(st(fa + (fb - fa) * u, 100))
    return out
def stretch(ts, vs, s, e):  # a measure over the whole span, every frame, as 24 points
    sel = (ts >= s) & (ts <= e)
    if sel.sum() < 2: return None
    return np.interp(np.linspace(s, e, N), ts[sel], vs[sel]).round(3).tolist()


def one(job):
    wav, sy = job
    snd = parselmouth.Sound(wav)
    if snd.n_channels > 1: snd = snd.convert_to_mono()
    if snd.sampling_frequency != 16000: snd = snd.resample(16000)
    x = snd.values[0].astype(np.float32)
    p = snd.to_pitch(time_step=0.01, pitch_floor=70, pitch_ceiling=480)
    tracks = {'praat': (np.array(p.xs()), p.selected_array['frequency'], p.selected_array['strength'])}
    f0, vflag, vprob = librosa.pyin(x, fmin=70, fmax=480, sr=16000, frame_length=1024, hop_length=160, center=True)
    t = librosa.times_like(f0, sr=16000, hop_length=160)
    tracks['pyin'] = (t, np.where(vflag, np.nan_to_num(f0), 0.0), vprob)
    if torchcrepe is not None:
        audio = torch.tensor(x)[None]
        f, per = torchcrepe.predict(audio, 16000, 160, 70, 480, 'tiny', batch_size=512, device='cpu', return_periodicity=True)
        f, per = f[0].numpy(), per[0].numpy()
        per = torchcrepe.filter.median(torch.tensor(per)[None], 3)[0].numpy()
        tracks['crepe'] = (np.arange(len(f)) * 0.01, np.where(per > 0.21, f, 0.0), per)
    it = snd.to_intensity(minimum_pitch=70, time_step=0.01)
    iT, iv = it.xs(), it.values[0]
    loud = np.median(iv[iv > iv.max() - 40]) if len(iv) else 0
    out = []
    for x_ in sy:
        s, e = x_['s'], x_['e']
        I = stretch(iT, iv, s, e)
        row = {'spk': x_['spk'], 'tone': x_['tone'], 'dead': x_['dead'], 'dur': round(e - s, 3), 'I': I and [round(v - max(I), 2) for v in I], 'Ipeak': I and round(max(I) - loud, 2)}
        for k, (tt, ff, ss) in tracks.items():
            c = contour(voiced(list(zip(tt, ff)), s, e))
            sel = (tt >= s) & (tt <= e)
            row[k] = {'c': c and [round(v, 2) for v in c], 'S': stretch(tt, ss, s, e), 'n': int((ff[sel] > 0).sum())}
        out.append(row)
    return out

if __name__ == '__main__':
    if torchcrepe is not None: torch.set_num_threads(1)
    rows = [r for r in json.load(open(os.path.join(MFA, 'syllables.json'), encoding='utf8')) if r['src'] == 'gowajee']
    wavs = list(dict.fromkeys(r['wav'] for r in rows))[::6]
    by = {}
    for r in rows: by.setdefault(r['wav'], []).append(r)
    with Pool(8) as pool: res = pool.map(one, [(w, by[w]) for w in wavs], chunksize=10)
    out = [x for part in res for x in part]
    json.dump(out, open(sys.argv[1], 'w'))
    print(len(out), 'syllables;', {k: sum(1 for x in out if x.get(k, {}).get('c')) for k in ('praat', 'pyin', 'crepe')}, 'with a pitch')
