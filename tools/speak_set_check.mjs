// The app's tone model (data/speak-model.json) on a set of real speech it never trained on (2026-12-15:
// LOTUS, and the Chulalongkorn corpus's word lists, found when the user asked for single-word recordings).
// Every speaker is new to it, and so are the room and microphone: the nearest check to a new learner.
//
//   node tools/speak_set_check.mjs lotus      (mfa/contours-lotus-<tracker>.json, the model's tracker)
//
// Each speaker's middle: the median of their mid, live syllables' medians (at least 5), as training's.
// Reports all syllables, those of 200 ms and over, and those that end a phrase (or stand alone), by tone,
// with the `height` model (a middle known) and `shape` (from the take's own median, before one is).
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TONES, median, hearTone } from '../speak.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MFA = join(homedir(), 'Development/datasets/thai-speech/mfa');
const set = process.argv[2] || 'lotus';
// --model FILE (2026-12-16): another model than the app's, e.g. an earlier one, to compare
const mi = process.argv.indexOf('--model');
const model = JSON.parse(readFileSync(mi < 0 ? join(ROOT, 'data/speak-model.json') : process.argv[mi + 1], 'utf8'));
const how = model.tracker || 'yin';
// SPEAK_TAG (2026-12-16): tracks made another way (speech_tracks.mjs SPEAK_TAG, e.g. through a codec)
const tag = process.env.SPEAK_TAG ? `-${process.env.SPEAK_TAG}` : '';
const raw = JSON.parse(readFileSync(join(MFA, `contours-${set}${how === 'yin' ? '' : '-' + how}${tag}.json`), 'utf8'));
const bySpk = new Map();
for (const r of raw) { if (!bySpk.has(r.spk)) bySpk.set(r.spk, []); bySpk.get(r.spk).push(r); }
const rows = [];
for (const rs of bySpk.values()) {
  const mids = rs.filter((r) => r.tone === 'mid' && !r.dead).map((r) => median(r.c));
  if (mids.length < 5) continue;
  const ref = median(mids);
  for (const r of rs) rows.push({ ...r, c: r.c.map((v) => v - ref) });
}
console.log(`${set}: ${rows.length} syllables from ${new Set(rows.map((r) => r.spk)).size} speakers, the app's model (${how}, made ${model.made})`);
const pct = (a, b) => `${Math.round((a / (b || 1)) * 100)}%`;
for (const kind of ['height', 'shape']) {
  const m = model[kind];
  const heard = rows.map((r) => {
    const c = m.own ? r.c.map((v) => v - median(r.c)) : r.c;
    return { ...r, heard: hearTone(c, { model: m, dead: r.dead, span: r.span, more: r.m }).tone };
  });
  console.log(`\n${kind}:`);
  for (const [name, f] of [['all', () => true], ['200 ms and over', (r) => r.dur >= 0.2], ['ending a phrase', (r) => r.final]]) {
    const rs = heard.filter(f), right = (x) => x.filter((r) => r.heard === r.tone).length;
    const per = TONES.map((t) => { const x = rs.filter((r) => r.tone === t); return right(x) / (x.length || 1); });
    console.log(`  ${name.padEnd(16)} ${pct(right(rs), rs.length).padStart(4)}  5-tone avg ${pct(per.reduce((a, v) => a + v, 0), 5)}  ` + TONES.map((t, i) => `${t} ${Math.round(per[i] * 100)}`).join('  ') + `   (${rs.length})`);
  }
}
