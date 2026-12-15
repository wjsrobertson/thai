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
// One 40 ms window of `x` from `off`: the pitch in Hz, or 0 where there's no clear one (breath, ส, silence).
export function pitchAt(x, off, sr) {
  const W = Math.round(sr * 0.04), lo = Math.floor(sr / 480), hi = Math.ceil(sr / 70);
  if (off < 0 || off + W + hi > x.length) return 0;
  let e = 0;
  for (let j = 0; j < W; j++) e += x[off + j] * x[off + j];
  if (Math.sqrt(e / W) < 0.004) return 0;
  const d = new Float32Array(hi + 1);
  let run = 0, best = 0, bestV = 1;
  for (let tau = 1; tau <= hi; tau++) {
    let s = 0;
    for (let j = 0; j < W; j++) { const v = x[off + j] - x[off + j + tau]; s += v * v; }
    run += s;
    d[tau] = run ? (s * tau) / run : 1;
  }
  for (let tau = lo; tau < hi; tau++) {
    if (d[tau] < 0.12 && d[tau] <= d[tau + 1]) { best = tau; bestV = d[tau]; break; } // the first dip: no octave below
    if (d[tau] < bestV) { best = tau; bestV = d[tau]; }
  }
  if (bestV > 0.4 || best <= lo) return 0;
  const a = d[best - 1], b = d[best], c = d[best + 1], den = a + c - 2 * b;
  return sr / (best + (den ? (a - c) / (2 * den) : 0));
}
// Thinned by averaging neighbours (a rough low-pass, enough under 500 Hz).
export function thin(x, sr) {
  const k = Math.max(1, Math.round(sr / 16000)), out = new Float32Array(Math.floor(x.length / k));
  for (let i = 0; i < out.length; i++) { let s = 0; for (let j = 0; j < k; j++) s += x[i * k + j]; out[i] = s / k; }
  return [out, sr / k];
}
// A whole recording's track: [{ t (seconds), f }], every 10 ms.
export function trackOf(samples, rate) {
  const [x, sr] = thin(samples, rate), hop = Math.round(sr * 0.01), out = [];
  for (let off = 0; off + hop < x.length; off += hop) out.push({ t: off / sr, f: pitchAt(x, off, sr) });
  return out;
}
// The voiced part of a track, tidied: strays an octave off dropped, smoothed, the ends trimmed (a
// syllable's last tenth of a second trails off or creaks, well under its tone).
export function voiced(track, from = 0, to = Infinity) {
  let pts = track.filter((p) => p.f && p.t >= from && p.t <= to);
  if (pts.length < 5) return [];
  const mid = median(pts.map((p) => p.f));
  pts = pts.filter((p) => Math.abs(st(p.f, mid)) < 9);
  pts = pts.map((p, i) => ({ t: p.t, f: median(pts.slice(Math.max(0, i - 2), i + 3).map((q) => q.f)) }));
  return pts.slice(Math.floor(pts.length * 0.08), pts.length - Math.floor(pts.length * 0.1));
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
// middle (once the app has learnt it), and `shape`, for one measured from its own median (before; mid
// and low then differ only in shape, the hard part).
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
export function hearTone(c, { model, dead = false, span = 0.4, among = TONES }) {
  let z;
  if (model.net) {
    const m = median(c), cc = model.own ? c.map((v) => v - m) : c; // `own`: from the take's own median
    const x = [...toneFeatures(cc, dead), Math.min(span, 1)].map((v, i) => (v - model.mu[i]) / model.sd[i]);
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
// The speaker's middle (Hz) as one take shows it: where its points sit, less how high its tone sits
// (`heights`, the model file's, from the voices it was trained on: falling about 3 semitones over the
// middle, high 1, mid just under it, low and rising nearly 1 under). Over a few
// takes the median of these is a speaker's middle to half a semitone (tools/speak_check.mjs; 2026-12-15).
export function voiceFrom(pts, tone, heights) {
  if (pts.length < 4 || heights?.[tone] == null) return 0;
  const own = median(pts.map((p) => p.f)), c = contour(pts, own);
  return own * 2 ** ((c.reduce((a, v) => a + v, 0) / N - heights[tone]) / 12);
}

// Each tone's shape for drawing (the band behind a take), in semitones from the middle, start to end:
// the mock-up's (2026-12-14), the textbook's, a little declination left in. Not the clips' own means
// (speak_check --shapes): in the recorded voice mid and low are nearly the same curve, half a
// semitone apart, which would teach nothing. The model, not these, does the hearing.
export const SHAPES = {
  mid: [0.8, 0.3, -0.3, -1.0, -1.8], low: [-1.0, -2.5, -4.0, -5.0, -5.5], falling: [3.0, 4.0, 3.5, 0, -5.0],
  high: [0.5, -0.3, 0, 2.5, 5.0], rising: [-1.5, -3.0, -2.5, 1.0, 4.0],
};
