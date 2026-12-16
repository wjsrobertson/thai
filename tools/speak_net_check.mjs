// The check models (tools/speak_train_net.py --check) run through speak.js's own hearTone on the held-out
// syllables: the accuracy should match Python's, so the app hears what was trained (2026-12-15).
//   node tools/speak_net_check.mjs
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { TONES, hearTone, judgeTone } from '../speak.js';
import { buildRows } from './speak_net_data.mjs';

const m = JSON.parse(readFileSync(join(homedir(), 'Development/datasets/thai-speech/mfa', `net-check${(process.env.SPEAK_TRACKER || 'yin') === 'yin' ? '' : '-' + process.env.SPEAK_TRACKER}.json`), 'utf8'));
m.shape.own = true;
const rows = buildRows().filter((r) => r.test);
for (const kind of ['height', 'shape']) {
  console.log(`${kind}, through speak.js:`);
  for (const [name, f] of [['real, all', (r) => r.src !== 'synthetic'], ['real, 200 ms and over', (r) => r.src !== 'synthetic' && r.dur >= 0.2], ['synthetic words', (r) => r.src === 'synthetic']]) {
    const rs = rows.filter(f), ok = rs.map((r) => hearTone(r.c, { model: m[kind], dead: r.dead, span: r.span, more: r.m }).tone === r.tone);
    const per = TONES.map((t) => { const k = rs.map((r, i) => [r, ok[i]]).filter(([r]) => r.tone === t); return k.filter(([, o]) => o).length / k.length * 100; });
    console.log(`  ${name.padEnd(30)} ${Math.round(ok.filter(Boolean).length / ok.length * 100)}%   5-tone avg ${Math.round(per.reduce((a, v) => a + v, 0) / 5)}%   ` + TONES.map((t, i) => `${t} ${Math.round(per[i])}%`).join('  '));
  }
}

// How strict Speak is (2026-12-16; the user: "too strict (verified by a native speaker)"): its verdict (speak.js
// judgeTone, on `shape`) for held-out native speakers. Each syllable is asked as its own tone (marked wrong:
// should be near none) and as each other tone (marked wrong: a mistake caught). "Was": wrong unless it was
// the tone heard, as until then. Mid and low asked for each other are left out of caught (let through on purpose).
console.log('\nSpeak\u2019s verdicts:');
const LIVE = new Set(['mid', 'rising']); // asked only of live words
const SETS = [null, ['high', 'rising'], ['mid', 'low'], ['falling', 'high']];
for (const [name, f] of [['single words (ccost)', (r) => r.src === 'ccost'], ['real, 200 ms and over', (r) => r.src !== 'synthetic' && r.dur >= 0.2]]) {
  const rs = rows.filter(f);
  for (const among of SETS) {
    const tones = among || TONES, n = { own: {}, was: {}, caught: [0, 0], wasCaught: [0, 0] };
    for (const r of rs) {
      if (!tones.includes(r.tone)) continue;
      const p = hearTone(r.c, { model: m.shape, dead: r.dead, span: r.span, more: r.m, ...(among && { among }) }).p;
      const top = TONES.reduce((a, t) => (p[t] > p[a] ? t : a));
      for (const asked of tones) {
        if (r.dead && LIVE.has(asked)) continue;
        const wrong = judgeTone(p, asked, among) === 'wrong', was = top !== asked;
        if (asked === r.tone) { (n.own[asked] ||= []).push(wrong); (n.was[asked] ||= []).push(was); }
        else if (among || ![asked, r.tone].every((t) => t === 'mid' || t === 'low')) { n.caught[0] += wrong; n.caught[1]++; n.wasCaught[0] += was; n.wasCaught[1]++; }
      }
    }
    const pc = (a) => Math.round((a.filter(Boolean).length / a.length) * 100);
    console.log(`  ${name}, ${among ? among.join(' or ') : 'the five'}: right ones marked wrong ` + tones.map((t) => `${t} ${pc(n.own[t])}% (was ${pc(n.was[t])}%)`).join(', ')
      + `; mistakes caught ${Math.round((n.caught[0] / n.caught[1]) * 100)}% (was ${Math.round((n.wasCaught[0] / n.wasCaught[1]) * 100)}%)`);
  }
}
