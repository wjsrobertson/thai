// Speaking (2026-12-15, the user: "make the speaking section real… using the mock up as a starting
// part"): the pitch tracker and the tone guess, with no page in them, so the app (app.js) and the
// checker (tools/speak_check.mjs, which runs them over the app's own clips) use the same code.
// The plan is docs/speaking.md; mockups/speaking.html was where these started.
//
// Pitch is never compared in Hz: a take is semitones from the speaker's own middle (`ref`), so a deep
// voice and a high one draw the same tone the same way (docs/speaking.md, "Relative pitch").

export const TONES = ['mid', 'low', 'falling', 'high', 'rising'];
export const N = 24; // points in a contour, once it's stretched to 0–1 in time

export const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
export const st = (f, ref) => 12 * Math.log2(f / ref);
// A shape of any length, as n points.
export const lerpShape = (pts, n = N) => Array.from({ length: n }, (_, i) => {
  const x = (i / (n - 1)) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(x));
  return pts[k] + (pts[k + 1] - pts[k]) * (x - k);
});

// ---------- The tracker: YIN, on sound thinned to about 16 kHz ----------
// One 40 ms window of `x` from `off`: YIN's normalised difference (d[tau], low where the sound repeats
// after tau samples), or null where it's too quiet to have a pitch.
function diffAt(x, off, sr) {
  const W = Math.round(sr * 0.04), hi = Math.ceil(sr / 70);
  if (off < 0 || off + W + hi > x.length) return null;
  let e = 0;
  for (let j = 0; j < W; j++) e += x[off + j] * x[off + j];
  if (Math.sqrt(e / W) < 0.004) return null;
  const d = new Float32Array(hi + 1);
  let run = 0;
  for (let tau = 1; tau <= hi; tau++) {
    let s = 0;
    for (let j = 0; j < W; j++) { const v = x[off + j] - x[off + j + tau]; s += v * v; }
    run += s;
    d[tau] = run ? (s * tau) / run : 1;
  }
  return d;
}
// The period at a dip, between samples (a parabola through it and its neighbours), as Hz.
const hzAt = (d, tau, sr) => { const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a + c - 2 * b; return sr / (tau + (den ? (a - c) / (2 * den) : 0)); };
// One 40 ms window of `x` from `off`: the pitch in Hz, or 0 where there's no clear one (breath, ส, silence).
export function pitchAt(x, off, sr) {
  return pitchOf(diffAt(x, off, sr), sr);
}
function pitchOf(d, sr) {
  if (!d) return 0;
  const lo = Math.floor(sr / 480), hi = d.length - 1;
  let best = 0, bestV = 1;
  for (let tau = lo; tau < hi; tau++) {
    if (d[tau] < 0.12 && d[tau] <= d[tau + 1]) { best = tau; bestV = d[tau]; break; } // the first dip: no octave below
    if (d[tau] < bestV) { best = tau; bestV = d[tau]; }
  }
  if (bestV > 0.4 || best <= lo) return 0;
  return hzAt(d, best, sr);
}
// ---------- pYIN: YIN with every threshold weighed, then the likeliest path through the take ----------
// Written from the paper (Mauch & Dixon, "pYIN: a fundamental frequency estimator using probabilistic
// threshold distributions", ICASSP 2014), not ported from any code (the user's call, 2026-12-15: our own
// first; the paper's cited in Settings → About). YIN takes the first dip under one threshold (0.12 here),
// so a frame near it can flip an octave; pYIN tries a hundred thresholds, weighted by a prior, which
// gives each dip a probability, and then a hidden Markov model picks the path through the frames that
// keeps pitch near where it was and voicing as it was. In the tracker test on real Thai speech (2026-12-15)
// librosa's pYIN beat our YIN by 2–3 points.
const PY_S = Array.from({ length: 100 }, (_, k) => (k + 1) / 100); // the thresholds
// The settings below are the paper's (the app's); `let`, so the tools can try others with pyTune
// (tools/speak_pyin_tune.mjs, 2026-12-16; the user: "have you tried pyin tuning"). The app never calls it.
let PY_PRIOR; // a Beta(2, b) prior over the thresholds (b 11.33: mean 0.15, the paper's middle choice), summing to 1
let PY_NONE = 0.01; // where no dip is under a threshold, the deepest one, at this much of its weight
let PY_LO = 70, PY_HI = 480, PY_M; const PY_BIN = 10; // 10-cent bins, 70–480 Hz
let PY_JUMP = 25; // the most bins pitch moves in a frame (2.5 semitones in 10 ms; the paper's 25)
let PY_STAY = 0.99, PY_VOICE = 0.5; // keep voicing as it was; how far to trust a dip's probability
export function pyTune({ beta = 11.33, none = 0.01, lo = 70, hi = 480, jump = 25, stay = 0.99, voice = 0.5 } = {}) {
  const w = PY_S.map((s) => s * (1 - s) ** (beta - 1)), t = w.reduce((a, b) => a + b, 0);
  PY_PRIOR = w.map((v) => v / t);
  PY_NONE = none; PY_LO = lo; PY_HI = hi; PY_JUMP = jump; PY_STAY = stay; PY_VOICE = voice;
  PY_M = Math.ceil((1200 / PY_BIN) * Math.log2(PY_HI / PY_LO)) + 1;
}
pyTune();
const pyBin = (f) => Math.round((1200 / PY_BIN) * Math.log2(f / PY_LO));
// A frame's candidates: [{ f, p }], each dip that some threshold would pick, with its probability.
function pyCandidates(d, sr) {
  if (!d) return [];
  const lo = Math.floor(sr / PY_HI), hi = d.length - 1, dips = [];
  for (let tau = Math.max(lo, 2); tau < hi; tau++) if (d[tau] < d[tau - 1] && d[tau] <= d[tau + 1]) dips.push(tau);
  if (!dips.length) return [];
  const p = new Map(), deepest = dips.reduce((a, b) => (d[b] < d[a] ? b : a));
  PY_S.forEach((s, k) => {
    const tau = dips.find((t) => d[t] < s);
    const at = tau ?? deepest, w = tau ? PY_PRIOR[k] : PY_PRIOR[k] * PY_NONE;
    p.set(at, (p.get(at) || 0) + w);
  });
  return [...p].map(([tau, v]) => ({ f: hzAt(d, tau, sr), p: v })).filter((c) => c.f >= PY_LO && c.f <= PY_HI);
}
// The likeliest path (Viterbi) through 2M states (each bin, voiced or not); a frame's pitch, or 0.
function pyPath(frames) {
  const M = PY_M, T = frames.length;
  if (!T) return [];
  const tw = Array.from({ length: PY_JUMP + 1 }, (_, k) => PY_JUMP + 1 - k), tsum = tw[0] + 2 * tw.slice(1).reduce((a, b) => a + b, 0);
  const lt = tw.map((v) => Math.log(v / tsum)), ls = Math.log(PY_STAY), lw = Math.log(1 - PY_STAY);
  const obs = (cs) => { // log probabilities: voiced bins, then the unvoiced
    const v = new Float64Array(M).fill(-30), tot = cs.reduce((a, c) => a + c.p, 0);
    const pb = new Float64Array(M);
    for (const c of cs) { const b = pyBin(c.f); if (b >= 0 && b < M) pb[b] += c.p; }
    for (let b = 0; b < M; b++) if (pb[b]) v[b] = Math.log(PY_VOICE * pb[b]);
    return { v, u: Math.log(Math.max(1e-13, (1 - PY_VOICE * tot) / M)) };
  };
  let o = obs(frames[0]), V = new Float64Array(2 * M);
  for (let b = 0; b < M; b++) { V[b] = o.v[b]; V[M + b] = o.u; }
  const back = [];
  for (let t = 1; t < T; t++) {
    o = obs(frames[t]);
    const W = new Float64Array(2 * M), from = new Int32Array(2 * M);
    for (let b = 0; b < M; b++) {
      let bv = -Infinity, fv = 0, bu = -Infinity, fu = 0;
      for (let k = -PY_JUMP; k <= PY_JUMP; k++) {
        const a = b + k;
        if (a < 0 || a >= M) continue;
        const l = lt[Math.abs(k)], fromV = V[a], fromU = V[M + a];
        if (fromV + l + ls > bv) { bv = fromV + l + ls; fv = a; } // voiced to voiced
        if (fromU + l + lw > bv) { bv = fromU + l + lw; fv = M + a; }
        if (fromU + l + ls > bu) { bu = fromU + l + ls; fu = M + a; } // to unvoiced
        if (fromV + l + lw > bu) { bu = fromV + l + lw; fu = a; }
      }
      W[b] = bv + o.v[b]; from[b] = fv; W[M + b] = bu + o.u; from[M + b] = fu;
    }
    back.push(from); V = W;
  }
  let s = 0;
  for (let i = 1; i < 2 * M; i++) if (V[i] > V[s]) s = i;
  const path = new Int32Array(T);
  path[T - 1] = s;
  for (let t = T - 1; t > 0; t--) path[t - 1] = back[t - 1][path[t]];
  return Array.from(path, (st_, t) => { // a voiced frame: its own candidate in the bin, else the bin's middle
    if (st_ >= M) return 0;
    const c = frames[t].filter((q) => pyBin(q.f) === st_).sort((a, b) => b.p - a.p)[0];
    return c ? c.f : PY_LO * 2 ** ((st_ * PY_BIN) / 1200);
  });
}
// Thinned by averaging neighbours (a rough low-pass, enough under 500 Hz).
export function thin(x, sr) {
  const k = Math.max(1, Math.round(sr / 16000)), out = new Float32Array(Math.floor(x.length / k));
  for (let i = 0; i < out.length; i++) { let s = 0; for (let j = 0; j < k; j++) s += x[i * k + j]; out[i] = s / k; }
  return [out, sr / k];
}
// A whole recording's track: [{ t (seconds), f, v, db }], every 10 ms. how: 'yin' (each frame alone) or
// 'pyin' (the whole take weighed together; the app's since 2026-12-15). v: how voiced the frame is, 0–1 (pYIN's
// probability that it has a pitch; for YIN, how deep its deepest dip is); db: its loudness. v and db are for
// moreOf (2026-12-16: the model hears the voice's strength and loudness too, not only its pitch).
export function trackOf(samples, rate, how = 'yin') {
  const [x, sr] = thin(samples, rate), hop = Math.round(sr * 0.01), W = Math.round(sr * 0.04), out = [];
  const loud = (off) => { // the 40 ms window's power, in dB
    let e = 0;
    const n = Math.min(W, x.length - off);
    for (let j = 0; j < n; j++) e += x[off + j] * x[off + j];
    return n > 0 ? 10 * Math.log10(e / n + 1e-10) : -100;
  };
  if (how === 'pyin') {
    const offs = [], frames = [];
    for (let off = 0; off + hop < x.length; off += hop) { offs.push(off); frames.push(pyCandidates(diffAt(x, off, sr), sr)); }
    const f = pyPath(frames);
    return offs.map((off, i) => ({ t: off / sr, f: f[i], v: Math.min(1, frames[i].reduce((a, c) => a + c.p, 0)), db: loud(off) }));
  }
  for (let off = 0; off + hop < x.length; off += hop) {
    const d = diffAt(x, off, sr);
    let low = 1;
    if (d) for (let tau = Math.floor(sr / 480); tau < d.length; tau++) low = Math.min(low, d[tau]);
    out.push({ t: off / sr, f: pitchOf(d, sr), v: 1 - low, db: loud(off) });
  }
  return out;
}
// A take's voice beyond its pitch (2026-12-16; the user, of the ideas: "Can you go ahead with #1 please?"):
// over its voiced part (pts, from voiced(track)), every frame, voiced or not, so a creaky dropout shows:
// how voiced, at MORE_N points; how loud, from its loudest, at MORE_N points; and the share of frames with a
// pitch. Low and falling often end creaky and quiet, which the pitch curve alone misses. On Praat's
// measures (2026-12-15) strength and loudness added about 3 points (high 7). null where it can't tell.
export const MORE_N = 8;
export function moreOf(track, pts) {
  if (!track?.length || !pts || pts.length < 4 || track[0].v == null) return null;
  const a = pts[0].t, b = pts[pts.length - 1].t, fr = track.filter((p) => p.t >= a - 1e-9 && p.t <= b + 1e-9);
  if (fr.length < 3) return null;
  const top = Math.max(...fr.map((p) => p.db));
  const at = (key, t) => { // linear between frames
    let k = 0;
    while (k < fr.length - 2 && fr[k + 1].t < t) k++;
    const p = fr[k], q = fr[k + 1], u = Math.min(1, Math.max(0, (t - p.t) / (q.t - p.t || 1)));
    return p[key] + (q[key] - p[key]) * u;
  };
  const ts = Array.from({ length: MORE_N }, (_, i) => a + (i / (MORE_N - 1)) * (b - a));
  return [...ts.map((t) => at('v', t)), ...ts.map((t) => Math.max(-40, at('db', t) - top)), fr.filter((p) => p.f).length / fr.length];
}
// Where the syllable is in a take (2026-12-16): its longest run of voice, with the gaps a creaky voice leaves
// (up to 0.12 s) kept in. The whole take was read before, from its first voiced frame to its last, so a
// breath, a click or a word from someone else before it was read as part of the tone. { from, to } (s).
export function syllableIn(track, gap = 0.12) {
  let best = null, run = null;
  for (const p of track) {
    if (!p.f) continue;
    if (run && p.t - run.to <= gap) { run.to = p.t; run.n++; } else run = { from: p.t, to: p.t, n: 1 };
    if (!best || run.n > best.n) best = run;
  }
  return best ? { from: best.from, to: best.to } : { from: 0, to: Infinity };
}
// The voiced part of a track, tidied: strays an octave off dropped, smoothed, the ends trimmed (a
// syllable's last tenth of a second trails off or creaks, well under its tone).
// trim: the share cut from each end (the tools try others: SPEAK_TRIM in speech_tracks.mjs, 2026-12-16).
export function voiced(track, from = 0, to = Infinity, trim = [0.08, 0.1]) {
  let pts = track.filter((p) => p.f && p.t >= from && p.t <= to);
  if (pts.length < 5) return [];
  const mid = median(pts.map((p) => p.f));
  pts = pts.filter((p) => Math.abs(st(p.f, mid)) < 9);
  pts = pts.map((p, i) => ({ t: p.t, f: median(pts.slice(Math.max(0, i - 2), i + 3).map((q) => q.f)) }));
  return pts.slice(Math.floor(pts.length * trim[0]), pts.length - Math.floor(pts.length * trim[1]));
}
// A take as N semitone values from `ref`, start to end.
export function contour(pts, ref) {
  if (pts.length < 4) return null;
  const t0 = pts[0].t, span = pts[pts.length - 1].t - t0 || 1;
  let k = 0;
  return Array.from({ length: N }, (_, i) => {
    const t = t0 + (i / (N - 1)) * span;
    while (k < pts.length - 2 && pts[k + 1].t < t) k++;
    const a = pts[k], b = pts[k + 1], u = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1)));
    return st(a.f + (b.f - a.f) * u, ref);
  });
}

// ---------- The tone guess ----------
// What hears the tone (data/speak-model.json), two of it: `height`, for a take measured from the speaker's
// middle, and `shape`, for one measured from its own median (mid and low then differ only in shape, the
// hard part). The app uses only `shape` since 2026-12-16: anyone may be speaking (a friend on the phone), so
// there's no middle to measure from. The tools still compare the two.
// 2026-12-15, the first version: a softmax over toneFeatures, trained on two synthetic voices (82% on
// their words; 44% on real speakers). The same day, a small network (one hidden layer), trained by
// tools/speak_train_net.py on real speech (Gowajee, FLEURS: about 3,800 speakers, read by this tracker)
// and the synthetic words, each tone weighted alike, with the take's voiced length as well
// (docs/implementation-notes.md, "Speaking: a network trained on real speech"). hearTone reads either.
export function toneFeatures(c, dead) {
  const slope = c.map((v, i) => (c[Math.min(N - 1, i + 1)] - c[Math.max(0, i - 1)]) / (i && i < N - 1 ? 2 : 1));
  const mean = c.reduce((a, v) => a + v, 0) / N;
  let hi = 0, lo = 0;
  c.forEach((v, i) => { if (v > c[hi]) hi = i; if (v < c[lo]) lo = i; });
  const d = dead ? 1 : 0;
  return [...c, ...slope, mean, c[N - 1] - c[0], c[hi] - c[N - 1], hi / (N - 1), lo / (N - 1), d, ...c.map((v) => v * d)];
}
// Dead, as the model was trained to read it: a stop at the end (-k, -t, -p), from the transliteration.
// (A short open vowel is dead too, but the transliteration doesn't show length surely.)
export const deadOf = (tl) => /[ktp]$/.test((tl || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim());
// A dead syllable (a short vowel, or -k -t -p) is low, high or falling: mid and rising come only on a
// live one (the tone chart: tones.js). The few exceptions (loanwords) aren't worth a wrong guess.
const DEAD_TONES = new Set(['low', 'falling', 'high']);
// `c`: a contour (N semitones); `model`: one of the file's two; `span`: the take's voiced length (s), for
// a network; `among`: the only tones to choose between (Five: its set's), else all five.
// { tone, p: { tone: probability }, sure, second }.
// more: the take's moreOf, for a model trained with it (model.more, 2026-12-16); where there's none (a take
// read live, not from its recording), the training's average stands in.
export function hearTone(c, { model, dead = false, span = 0.4, among = TONES, more = null }) {
  let z;
  if (model.net) {
    const m = median(c), cc = model.own ? c.map((v) => v - m) : c; // `own`: from the take's own median
    const base = [...toneFeatures(cc, dead), Math.min(span, 1)];
    if (model.more) base.push(...(more || model.mu.slice(base.length)));
    const x = base.map((v, i) => (v - model.mu[i]) / model.sd[i]);
    const h = model.b1.map((b, j) => Math.max(0, x.reduce((a, v, i) => a + v * model.W1[i][j], b)));
    z = TONES.map((_, k) => h.reduce((a, v, j) => a + v * model.W2[j][k], model.b2[k]));
  } else {
    const x = toneFeatures(c, dead).map((v, i) => (v - model.mu[i]) / model.sd[i]);
    z = TONES.map((t, k) => model.w[k].reduce((a, w, i) => a + w * (i < x.length ? x[i] : 1), 0));
  }
  z = z.map((v, k) => ((dead && !DEAD_TONES.has(TONES[k])) || !among.includes(TONES[k]) ? -Infinity : v));
  const top = Math.max(...z), e = z.map((v) => Math.exp(v - top)), sum = e.reduce((a, v) => a + v, 0);
  const p = Object.fromEntries(TONES.map((t, k) => [t, e[k] / sum]));
  const [first, second] = TONES.slice().sort((a, b) => p[b] - p[a]);
  return { tone: first, p, sure: p[first] - p[second] > 0.3, second };
}
// Was it the tone asked for? (2026-12-16; the user, a native speaker having said so: "it being too strict".)
// Not "which of the five was it?", which marked 19% of native speakers' own single words wrong (by shape; low
// 37%), but "could it have been this one?": wrong only when the asked tone is under SPEAK_DOUBT likely.
// A mid heard as low, or a low as mid, always passes: by shape alone they're too alike to fail anyone on (the
// user: "even if it means letting a low through as mid etc or vice versa, that is fine"). Between two tones only
// (`among`), each has more to go on, so the line's higher, and mid or low is asked as itself.
// 'right': the tone heard; 'close': another was likelier, but it could be; 'wrong'. Measured by
// tools/speak_net_check.mjs.
export const SPEAK_DOUBT = 0.1, SPEAK_DOUBT_PAIR = 0.2;
const LEVEL = ['mid', 'low'];
export function judgeTone(p, asked, among = null) {
  const top = TONES.reduce((a, t) => ((p[t] || 0) > (p[a] || 0) ? t : a));
  if (top === asked) return 'right';
  const pair = among?.length === 2;
  if (!pair && LEVEL.includes(asked) && LEVEL.includes(top)) return 'close';
  return (p[asked] || 0) >= (pair ? SPEAK_DOUBT_PAIR : SPEAK_DOUBT) ? 'close' : 'wrong';
}

// Each tone's shape for drawing (the band behind a take), in semitones from the middle, start to end:
// the mock-up's (2026-12-14), the textbook's, a little declination left in. Not the clips' own means
// (speak_check --shapes): in the recorded voice mid and low are nearly the same curve, half a
// semitone apart, which would teach nothing. The model, not these, does the hearing.
export const SHAPES = {
  mid: [0.8, 0.3, -0.3, -1.0, -1.8], low: [-1.0, -2.5, -4.0, -5.0, -5.5], falling: [3.0, 4.0, 3.5, 0, -5.0],
  high: [0.5, -0.3, 0, 2.5, 5.0], rising: [-1.5, -3.0, -2.5, 1.0, 4.0],
};
