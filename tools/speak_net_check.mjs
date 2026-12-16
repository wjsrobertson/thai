// The check models (tools/speak_train_net.py --check) run through speak.js's own hearTone on the held-out
// syllables: the accuracy should match Python's, so the app hears what was trained (2026-12-15).
//   node tools/speak_net_check.mjs
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { TONES, hearTone } from '../speak.js';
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
