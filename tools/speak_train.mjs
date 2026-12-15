// The tone guess's training (2026-12-15): a softmax over speak.js's toneFeatures, by gradient descent with
// a little L2, the features standardised first (mu, sd). Shared by tools/speak_check.mjs (synthetic
// voices) and tools/speech_check.mjs (real ones). `data`: [{ c, dead, tone }].
import { TONES, toneFeatures } from '../speak.js';

export function train(data, { iters = 800 } = {}) {
  const X = data.map((r) => toneFeatures(r.c, r.dead)), D = X[0].length;
  const mu = Array.from({ length: D }, (_, i) => X.reduce((a, x) => a + x[i], 0) / X.length);
  const sd = mu.map((m, i) => Math.sqrt(X.reduce((a, x) => a + (x[i] - m) ** 2, 0) / X.length) || 1);
  const Z = X.map((x) => [...x.map((v, i) => (v - mu[i]) / sd[i]), 1]);
  const Y = data.map((r) => TONES.indexOf(r.tone));
  const w = TONES.map(() => new Array(D + 1).fill(0));
  for (let it = 0; it < iters; it++) {
    const g = TONES.map(() => new Array(D + 1).fill(0));
    Z.forEach((z, n) => {
      const e = w.map((wk) => wk.reduce((a, v, i) => a + v * z[i], 0)), top = Math.max(...e);
      const ex = e.map((v) => Math.exp(v - top)), sum = ex.reduce((a, v) => a + v, 0);
      ex.forEach((v, k) => { const d = v / sum - (k === Y[n] ? 1 : 0); for (let i = 0; i <= D; i++) g[k][i] += d * z[i]; });
    });
    w.forEach((wk, k) => wk.forEach((v, i) => { wk[i] -= 0.1 * (g[k][i] / Z.length + 0.01 * v); }));
  }
  const round = (a) => a.map((v) => +v.toFixed(4));
  return { mu: round(mu), sd: round(sd), w: w.map(round) };
}
