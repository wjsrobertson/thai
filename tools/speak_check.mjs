// How well speak.js hears the tones (2026-12-15, for Speaking): its tracker and tone guess run over the
// app's own one-syllable clips, whose tone the card's transliteration gives (à low, â falling, á high,
// ǎ rising, unmarked mid). Prints how many it names right, and which it mixes up.
//
//   node tools/speak_check.mjs [--n 3000] [--write] [--shapes] [--dump file.json]
//
// It trains speak.js's model (a softmax over each contour's features) on four fifths of the words and
// tests it on the fifth it hasn't seen, five times over, for each of the model's two kinds (`height`:
// measured from the voice's middle; `shape`: from each word's own). --write then trains on them all
// and writes data/speak-model.json, which the app loads. --n: how many words (an equal number of each
// tone, as far as there are; about 2,100 in all on 2026-12-15). --shapes: each tone's mean contour.
// --dump: every word's contour and tone, for trying other guesses offline.
// The clips are one synthetic voice (edge-tts, Niwat), not a learner's: what's right here is a floor
// for the tracker, not proof the guess hears a person (docs/speaking.md).
// Tracks are cached in ~/.cache/learnthai/speak-tracks.json (by clip), as decoding takes a while.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TONES, N, median, trackOf, voiced, contour, hearTone, toneFeatures, deadOf } from '../speak.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i < 0 ? dflt : process.argv[i + 1]; };
const COUNT = +arg('--n', 3000);
const CACHE = join(homedir(), '.cache/learnthai/speak-tracks.json');

const TONE_OF = { '̀': 'low', '̂': 'falling', '́': 'high', '̌': 'rising' };
export const toneOfTranslit = (tl) => TONE_OF[(tl || '').normalize('NFD').match(/[̀̂́̌]/)?.[0]] || 'mid';

const files = JSON.parse(readFileSync(join(ROOT, 'data/audio/manifest.json'), 'utf8')).th.files;
const decks = JSON.parse(readFileSync(join(ROOT, 'data/decks.json'), 'utf8')).decks;
const seen = new Set(), byTone = Object.fromEntries(TONES.map((t) => [t, []]));
for (const d of decks) for (const c of d.cards) {
  const tl = (c.translit || '').trim();
  if (!tl || /[\s\-–.,/(]/.test(tl) || !/^[ก-๎]+$/.test(c.thai) || seen.has(c.thai) || !files[c.thai]) continue;
  seen.add(c.thai);
  byTone[toneOfTranslit(tl)].push({ thai: c.thai, tl, tone: toneOfTranslit(tl), dead: deadOf(tl), file: files[c.thai] });
}
// The same words each run: every k-th of each tone's list.
const each = Math.ceil(COUNT / 5);
const words = TONES.flatMap((t) => { const l = byTone[t], k = Math.max(1, l.length / each); return Array.from({ length: Math.min(each, l.length) }, (_, i) => l[Math.floor(i * k)]); });

const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
let fresh = 0;
function trackFor(file) {
  if (cache[file]) return cache[file];
  const raw = execFileSync('ffmpeg', ['-v', 'quiet', '-i', join(ROOT, 'data/audio', file), '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], { maxBuffer: 1 << 26 });
  const x = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
  const tr = trackOf(x, 16000).map((p) => [+p.t.toFixed(3), Math.round(p.f * 10) / 10]);
  cache[file] = tr;
  if (++fresh % 200 === 0) { process.stderr.write(`  ${fresh} decoded\n`); save(); }
  return tr;
}
function save() { mkdirSync(dirname(CACHE), { recursive: true }); writeFileSync(CACHE, JSON.stringify(cache)); }
const ptsOf = (w) => voiced(trackFor(w.file).map(([t, f]) => ({ t, f })));

// The voice's middle: its mid-tone live words' median pitch, as a learner's is set from มา มา มา.
const mids = words.filter((w) => w.tone === 'mid' && !w.dead).slice(0, 80);
const ref = median(mids.flatMap((w) => ptsOf(w).map((p) => p.f)));
const rows = [];
for (const w of words) {
  const pts = ptsOf(w), c = contour(pts, ref), own = contour(pts, median(pts.map((p) => p.f)));
  if (c) rows.push({ ...w, c, own });
}
if (fresh) save();
console.log(`${rows.length} words (of ${words.length}; ${words.length - rows.length} without a voice), the voice's middle ${ref.toFixed(1)} Hz`);

// A softmax over the features, by gradient descent, with a little L2. Standardised first (mu, sd).
function train(data) {
  const X = data.map((r) => toneFeatures(r.c, r.dead)), D = X[0].length;
  const mu = Array.from({ length: D }, (_, i) => X.reduce((a, x) => a + x[i], 0) / X.length);
  const sd = mu.map((m, i) => Math.sqrt(X.reduce((a, x) => a + (x[i] - m) ** 2, 0) / X.length) || 1);
  const Z = X.map((x) => [...x.map((v, i) => (v - mu[i]) / sd[i]), 1]);
  const Y = data.map((r) => TONES.indexOf(r.tone));
  const w = TONES.map(() => new Array(D + 1).fill(0));
  for (let it = 0; it < 800; it++) {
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
const asKind = (kind) => rows.map((r) => ({ ...r, c: kind === 'height' ? r.c : r.own }));
const report = (kind, heard) => {
  const right = heard.filter((r) => r.heard === r.tone).length;
  console.log(`\n${kind}: ${right} of ${heard.length} right (${Math.round((right / heard.length) * 100)}%), on words it wasn't trained on`);
  console.log('said ↓ heard →  ' + TONES.map((t) => t.padStart(8)).join(''));
  for (const t of TONES) {
    const r = heard.filter((x) => x.tone === t);
    console.log(`${t.padEnd(14)} ${TONES.map((h) => String(r.filter((x) => x.heard === h).length).padStart(8)).join('')}   ${Math.round((r.filter((x) => x.heard === t).length / (r.length || 1)) * 100)}%`);
  }
  for (const [name, f] of [['live', (r) => !r.dead], ['dead', (r) => r.dead]]) {
    const r = heard.filter(f);
    console.log(`  ${name}: ${r.filter((x) => x.heard === x.tone).length} of ${r.length}`);
  }
};
const model = {};
for (const kind of ['height', 'shape']) {
  const data = asKind(kind), heard = [];
  for (let k = 0; k < 5; k++) { // every fifth word held out in turn
    const m = train(data.filter((_, i) => i % 5 !== k));
    data.forEach((r, i) => { if (i % 5 === k) heard.push({ ...r, heard: hearTone(r.c, { model: m, dead: r.dead }).tone }); });
  }
  report(kind, heard);
  if (process.argv.includes('--write')) model[kind] = train(data);
}
// Each tone's typical height: the median of its words' mean contour, from the voice's middle. A take's own
// middle and its tone's height give the speaker's middle (speak.js voiceFrom), so the app learns a voice
// from the words said, with nothing to set (2026-12-15, the user's call: no Voice page).
const heights = Object.fromEntries(TONES.map((t) => [t, +median(rows.filter((r) => r.tone === t).map((r) => r.c.reduce((a, v) => a + v, 0) / N)).toFixed(2)]));
console.log('\neach tone\'s typical height (semitones from the middle):', heights);
if (process.argv.includes('--write')) {
  const out = { note: 'speak.js hearTone: written by tools/speak_check.mjs --write from the app\'s one-syllable clips. Do not edit.', made: new Date().toISOString().slice(0, 10), words: rows.length, ref: +ref.toFixed(1), heights, ...model }; // ref: the recorded voice's middle (Hz), for drawing its clips
  writeFileSync(join(ROOT, 'data/speak-model.json'), JSON.stringify(out) + '\n');
  console.log('\nwrote data/speak-model.json');
}
if (process.argv.includes('--shapes')) {
  console.log('\neach tone\'s mean contour (semitones from the middle), at 0, ¼, ½, ¾, 1:');
  for (const t of TONES) {
    const cs = rows.filter((r) => r.tone === t && !r.dead).map((r) => r.c);
    const at = (i) => +(cs.reduce((s, c) => s + c[i], 0) / cs.length).toFixed(1);
    console.log(`  ${t.padEnd(8)} [${[0, 6, 12, 17, N - 1].map(at).join(', ')}]  (${cs.length} live)`);
  }
}
const dump = arg('--dump');
if (dump) writeFileSync(dump, JSON.stringify({ ref, rows: rows.map(({ thai, tl, tone, dead, c }) => ({ thai, tl, tone, dead, c: c.map((v) => +v.toFixed(2)) })) }));
