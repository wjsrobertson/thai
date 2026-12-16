// Two pitch trackers compared fairly (2026-12-15, trying our pYIN against YIN; the user: "let's try writing
// our own impl first"): each tracker's check model (speak_train_net.py --check, SPEAK_TRACKER=…) heard
// through speak.js on the held-out syllables BOTH trackers found a pitch in, so one isn't scored on
// syllables the other dropped. Also how many held-out syllables each found a pitch in at all.
//
//   node tools/speak_tracker_compare.mjs [yin] [pyin]
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { TONES, hearTone } from '../speak.js';
import { buildRows } from './speak_net_data.mjs';

const MFA = join(homedir(), 'Development/datasets/thai-speech/mfa');
const [A, B] = [process.argv[2] || 'yin', process.argv[3] || 'pyin'];
const model = (how) => { const m = JSON.parse(readFileSync(join(MFA, `net-check${how === 'yin' ? '' : '-' + how}.json`), 'utf8')); m.shape.own = true; return m; };
const side = Object.fromEntries([A, B].map((how) => [how, { m: model(how), rows: new Map(buildRows(how).filter((r) => r.test).map((r) => [r.key, r])) }]));
const both = [...side[A].rows.keys()].filter((k) => side[B].rows.has(k));
console.log(`held-out syllables with a pitch: ${A} ${side[A].rows.size}, ${B} ${side[B].rows.size}, both ${both.length}`);
const line = (how, kind, keys) => {
  const rs = keys.map((k) => side[how].rows.get(k)), ok = rs.map((r) => hearTone(r.c, { model: side[how].m[kind], dead: r.dead, span: r.span, more: r.m }).tone === r.tone);
  const per = TONES.map((t) => { const i = rs.map((r, j) => [r, ok[j]]).filter(([r]) => r.tone === t); return (i.filter(([, o]) => o).length / i.length) * 100; });
  return `${Math.round((ok.filter(Boolean).length / ok.length) * 100)}%  5-tone avg ${Math.round(per.reduce((a, v) => a + v, 0) / 5)}%  ` + TONES.map((t, i) => `${t} ${Math.round(per[i])}`).join(' ');
};
for (const kind of ['height', 'shape']) {
  console.log(`\n${kind}, on the syllables both found:`);
  for (const [name, f] of [['real, all', (r) => r.src !== 'synthetic'], ['real, 200 ms and over', (r) => r.src !== 'synthetic' && r.dur >= 0.2], ['synthetic words', (r) => r.src === 'synthetic']]) {
    const keys = both.filter((k) => f(side[A].rows.get(k)));
    for (const how of [A, B]) console.log(`  ${name.padEnd(24)} ${how.padEnd(5)} ${line(how, kind, keys)}   (${keys.length})`);
  }
}
