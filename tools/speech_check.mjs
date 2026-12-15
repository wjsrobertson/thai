// How the tone guess hears real people (2026-12-15, Speaking). Reads the syllables of real speech that
// tools/speech_corpus.py and speech_tracks.mjs made (mfa/contours.json), and the synthetic voices'
// one-syllable words (speak_check.mjs --dump), and reports:
//   1. the shipped model (data/speak-model.json) on real speech;
//   2. models trained on real speech, tested on speakers they haven't heard (five folds, by speaker),
//      with and without the synthetic words added; and how those hear the synthetic words.
// Each by all syllables and by those that end a phrase (the nearest to a word said alone, as a learner
// says one in Say). Every speaker's middle: the median of their mid, live syllables (the synthetic
// voices' is set the same way); speakers with fewer than 5 such are left out.
//
//   node tools/speak_check.mjs --voices app,th-TH-PremwadeeNeural --dump /tmp/…/synth.json
//   node tools/speech_check.mjs --synth /tmp/…/synth.json [--per 4000] [--write]
//
// --per: training syllables of each tone (sampled; the softmax trains in plain JS). --write: train on all
// real speech and the synthetic words, and write data/speak-model.json's `height` and `heights` (its
// `shape` too, from each syllable's own middle), keeping `ref` (the app's voice, for drawing its clips).
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TONES, N, median, hearTone } from '../speak.js';
import { train } from './speak_train.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i < 0 ? dflt : process.argv[i + 1]; };
const PER = +arg('--per', 4000);
const MFA = join(homedir(), 'Development/datasets/thai-speech/mfa');

// Real: contours in semitones from 100 Hz → from the speaker's middle.
const raw = JSON.parse(readFileSync(join(MFA, 'contours.json'), 'utf8'));
const mean = (c) => c.reduce((a, v) => a + v, 0) / c.length;
const bySpk = new Map();
for (const r of raw) { if (!bySpk.has(r.spk)) bySpk.set(r.spk, []); bySpk.get(r.spk).push(r); }
const real = [];
for (const [spk, rs] of bySpk) {
  const mids = rs.filter((r) => r.tone === 'mid' && !r.dead).map((r) => median(r.c));
  if (mids.length < 5) continue;
  const ref = median(mids);
  for (const r of rs) real.push({ ...r, c: r.c.map((v) => v - ref) });
}
// A fold per speaker: the same speaker's syllables all in one.
const hash = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
real.forEach((r) => { r.fold = hash(r.spk) % 5; });
const synth = arg('--synth') ? JSON.parse(readFileSync(arg('--synth'), 'utf8')).rows.map((r) => ({ ...r, src: 'synthetic', final: true })) : [];
const own = (rows) => rows.map((r) => { const m = median(r.c); return { ...r, c: r.c.map((v) => v - m) }; });
console.log(`real: ${real.length} syllables from ${new Set(real.map((r) => r.spk)).size} speakers (of ${bySpk.size}); ${real.filter((r) => r.final).length} end a phrase. synthetic: ${synth.length}`);
for (const src of new Set(real.map((r) => r.src))) {
  const rs = real.filter((r) => r.src === src);
  console.log(`  ${src}: ${rs.length}, by tone ${JSON.stringify(Object.fromEntries(TONES.map((t) => [t, rs.filter((r) => r.tone === t).length])))}`);
}

// Up to `per` of each tone, the same ones each run.
const sample = (rows, per = PER) => TONES.flatMap((t) => {
  const l = rows.filter((r) => r.tone === t), k = Math.max(1, l.length / per);
  return Array.from({ length: Math.min(per, l.length) }, (_, i) => l[Math.floor(i * k)]);
});
const pct = (a, b) => `${Math.round((a / (b || 1)) * 100)}%`;
function report(name, heard, table = false) {
  const right = (rs) => rs.filter((r) => r.heard === r.tone).length;
  const line = (rs) => `${pct(right(rs), rs.length)} of ${rs.length}  [${TONES.map((t) => { const x = rs.filter((r) => r.tone === t); return `${t} ${pct(right(x), x.length)}`; }).join(', ')}]`;
  console.log(`\n${name}`);
  console.log(`  all          ${line(heard)}`);
  console.log(`  phrase-end   ${line(heard.filter((r) => r.final))}`);
  for (const src of new Set(heard.map((r) => r.src))) if (src !== 'synthetic') console.log(`  ${src.padEnd(12)} ${line(heard.filter((r) => r.src === src && r.final))} (phrase-end)`);
  if (table) {
    const f = heard.filter((r) => r.final);
    console.log('  phrase-end, said ↓ heard →  ' + TONES.map((t) => t.padStart(8)).join(''));
    for (const t of TONES) { const x = f.filter((r) => r.tone === t); console.log(`  ${t.padEnd(27)} ${TONES.map((h) => String(x.filter((r) => r.heard === h).length).padStart(8)).join('')}`); }
  }
}
const hear = (rows, model) => rows.map((r) => ({ ...r, heard: hearTone(r.c, { model, dead: r.dead }).tone }));

// 1. The shipped model.
const shipped = JSON.parse(readFileSync(join(ROOT, 'data/speak-model.json'), 'utf8'));
report(`1. the shipped model (trained on ${(shipped.voices || ['app']).join(' and ')}), on real speech`, hear(real, shipped.height), true);
report('   …its shape model (from each syllable\'s own middle)', hear(own(real), shipped.shape));

// 2. Trained on real speech: held-out speakers.
for (const [name, extra, finalOnly] of [['real speech', [], false], ['real speech, phrase-ends only', [], true], ['real speech and the synthetic words', synth, false]]) {
  const heard = [], heardSynth = [];
  for (let k = 0; k < 5; k++) {
    const m = train([...sample(real.filter((r) => r.fold !== k && (!finalOnly || r.final))), ...extra]);
    heard.push(...hear(real.filter((r) => r.fold === k), m));
    if (k === 0 && !extra.length) heardSynth.push(...hear(synth, m));
  }
  report(`2. trained on ${name}; heard in speakers it hasn't heard`, heard, true);
  if (heardSynth.length) report('   …and in the synthetic words', heardSynth);
}

if (process.argv.includes('--write')) {
  const all = [...sample(real), ...synth];
  const heights = Object.fromEntries(TONES.map((t) => [t, +median(all.filter((r) => r.tone === t).map((r) => mean(r.c))).toFixed(2)]));
  const out = { ...shipped, note: 'speak.js hearTone: written by tools/speech_check.mjs --write from real speech (Gowajee, FLEURS) and synthetic one-syllable clips. Do not edit.', made: new Date().toISOString().slice(0, 10), voices: [...new Set(all.map((r) => r.src))], words: all.length, heights, height: train(all), shape: train(own(all)) };
  writeFileSync(join(ROOT, 'data/speak-model.json'), JSON.stringify(out) + '\n');
  console.log('\nwrote data/speak-model.json; heights', heights);
}
