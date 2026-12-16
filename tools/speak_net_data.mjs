// The tone network's training data (2026-12-15; the user: "can we make the speech section the best we can in
// the meantime ... as a baseline"). Each syllable's features exactly as the app makes them (speak.js
// toneFeatures, and the voiced part's length), so what's trained is what the app computes. Real speech
// (mfa/contours.json: Gowajee, FLEURS, read by speak.js's tracker) and the synthetic one-syllable words
// (speak_check.mjs --dump: Niwat, Premwadee). Two kinds, as the app has: `height`, the curve from the
// speaker's middle (their mid, live syllables' median; the synthetic voices' set the same way), and
// `own`, from the syllable's own median (for before the learner's middle is known).
//
//   node tools/speak_net_data.mjs      → mfa/net-data.json (rows) and mfa/net-{height,own}.f32 (features)
//
// Held out for testing: a fifth of the real speakers (by hash) and a fifth of the synthetic words (by
// hash of the word: held out in both voices).
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TONES, median, toneFeatures } from '../speak.js';

// SPEAK_TRACKER=pyin (2026-12-15, trying our pYIN against YIN): tracks with it, and its files get -pyin.
const MFA = join(homedir(), 'Development/datasets/thai-speech/mfa');
const HOW = process.env.SPEAK_TRACKER || 'yin', SFX = HOW === 'yin' ? '' : `-${HOW}`;
const sfx = (how) => (how === 'yin' ? '' : `-${how}`);
const hash = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
export const extra = (span) => [Math.min(span, 1)]; // speak.js netFeatures adds the same

// how: whose tracks (default SPEAK_TRACKER's). Each row has a key, the same syllable's under any tracker
// (speaker, word, the aligner's span, and which of those it is), for comparing trackers on what both heard.
export function buildRows(how = HOW) {
  const rows = [], seen = new Map(), keyOf = (k) => { const n = seen.get(k) || 0; seen.set(k, n + 1); return `${k}|${n}`; };
  // SPEAK_SETS=lotus,… (2026-12-15): other sets' syllables too (speech_tracks.mjs --set NAME), their speakers
  // held out by the same hash.
  const real = JSON.parse(readFileSync(join(MFA, `contours${sfx(how)}.json`), 'utf8'));
  for (const set of (process.env.SPEAK_SETS || '').split(',').filter(Boolean)) {
    for (const r of JSON.parse(readFileSync(join(MFA, `contours-${set}${sfx(how)}.json`), 'utf8'))) real.push(r);
  }
  const bySpk = new Map();
  for (const r of real) { if (!bySpk.has(r.spk)) bySpk.set(r.spk, []); bySpk.get(r.spk).push(r); }
  for (const [spk, rs] of bySpk) {
    const mids = rs.filter((r) => r.tone === 'mid' && !r.dead).map((r) => median(r.c));
    if (mids.length < 5) continue;
    const ref = median(mids), test = hash(spk) % 5 === 0;
    for (const r of rs) if (r.m) rows.push({ key: keyOf(`${r.src}|${r.spk}|${r.word}|${r.dur}`), src: r.src, tone: r.tone, dead: r.dead, span: r.span, dur: r.dur, test, c: r.c.map((v) => v - ref), m: r.m });
  }
  for (const r of JSON.parse(readFileSync(join(MFA, `synth${sfx(how)}.json`), 'utf8')).rows) {
    if (!r.m) continue;
    rows.push({ key: keyOf(`${r.voice}|${r.thai}`), src: 'synthetic', tone: r.tone, dead: r.dead, span: r.span, dur: r.span, test: hash(r.thai) % 5 === 0, c: r.c, m: r.m });
  }
  return rows;
}
const own = (c) => { const m = median(c); return c.map((v) => v - m); }; // speak.js does the same for an `own` model
export { own };
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
const rows = buildRows();
for (const kind of ['height', 'own']) {
  // m (2026-12-16): the voice's strength and loudness (speak.js moreOf), after the pitch's features
  const D = toneFeatures(rows[0].c, false).length + 1 + rows[0].m.length, X = new Float32Array(rows.length * D);
  rows.forEach((r, i) => X.set([...toneFeatures(kind === 'own' ? own(r.c) : r.c, r.dead), ...extra(r.span), ...r.m], i * D));
  writeFileSync(join(MFA, `net-${kind}${SFX}.f32`), Buffer.from(X.buffer));
}
writeFileSync(join(MFA, `net-data${SFX}.json`), JSON.stringify({ D: toneFeatures(rows[0].c, false).length + 1 + rows[0].m.length, rows: rows.map(({ c, key, m, ...r }) => ({ ...r, y: TONES.indexOf(r.tone) })) }));
console.log(`${rows.length} rows (${rows.filter((r) => r.src === 'synthetic').length} synthetic), ${rows.filter((r) => r.test).length} held out`);
}
