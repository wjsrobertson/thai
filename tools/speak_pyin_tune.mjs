// Tries pYIN settings against each other (2026-12-16; the user: "have you tried pyin tuning"). speak.js's
// pYIN has the paper's settings; this tracks LOTUS's and C-COST's syllables (hand-timed, with clean tone
// labels, about 45,000: a few minutes a setting, not the 20 all the sets take) with each setting given,
// builds the height features as speak_net_data.mjs does, and has tools/speak_pyin_eval.py train and test
// the tone network five times over, each fifth of the speakers held out once.
//
//   node tools/speak_pyin_tune.mjs base '{}' stay995 '{"stay":0.995}' …
//
// Each pair is a tag and the settings (speak.js pyTune: beta, none, lo, hi, jump, stay, voice); the tracks
// go to mfa/contours-SET-pyin-TAG.json (base: the app's settings). 8 jobs, niced (the user's call,
// 2026-12-15: the box does other work). A syllable a setting finds no pitch in counts as wrong in "all",
// since the app can't hear a tone there either.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TONES, median, toneFeatures } from '../speak.js';
import { extra } from './speak_net_data.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const MFA = join(homedir(), 'Development/datasets/thai-speech/mfa'), OUT = join(MFA, 'tune');
const SETS = ['lotus', 'ccost'];
// SPEAK_MORE=1 (2026-12-16): the features have the voice's strength and loudness too (speak.js moreOf), for
// trying them against pitch alone on the same tracks.
const MORE = !!process.env.SPEAK_MORE;
// SPEAK_FLOOR=1 (2026-12-16, working on low): each speaker's floor and ceiling too (their pitch's 10th and
// 90th percentiles over every syllable, any tone, from their middle): what the app could learn from takes.
const FLOOR = !!process.env.SPEAK_FLOOR;
mkdirSync(OUT, { recursive: true });
const total = SETS.reduce((n, s) => n + JSON.parse(readFileSync(join(MFA, `syllables-${s}.json`), 'utf8')).length, 0);

const args = process.argv.slice(2);
for (let i = 0; i + 1 < args.length; i += 2) {
  const [tag, opts] = [args[i], args[i + 1]];
  for (const set of SETS) {
    const file = join(MFA, `contours-${set}-pyin-${tag}.json`);
    if (existsSync(file)) continue; // tracked already: settings are named by their tag
    const r = spawnSync('nice', ['node', join(HERE, 'speech_tracks.mjs'), '--jobs', '8', '--set', set],
      { env: { ...process.env, SPEAK_TRACKER: 'pyin', SPEAK_PYIN: opts, SPEAK_TAG: tag }, encoding: 'utf8' });
    if (r.status) throw new Error(r.stderr);
  }
  // As speak_net_data.mjs buildRows: each speaker's middle is their live mid syllables' median.
  const real = SETS.flatMap((s) => JSON.parse(readFileSync(join(MFA, `contours-${s}-pyin-${tag}.json`), 'utf8'))).filter((r) => !MORE || r.m);
  const bySpk = new Map();
  for (const r of real) { if (!bySpk.has(r.spk)) bySpk.set(r.spk, []); bySpk.get(r.spk).push(r); }
  const rows = [];
  for (const [spk, rs] of bySpk) {
    const mids = rs.filter((r) => r.tone === 'mid' && !r.dead).map((r) => median(r.c));
    if (mids.length < 5) continue;
    const ref = median(mids);
    const all = rs.flatMap((r) => r.c).sort((a, b) => a - b), pc = (q) => all[Math.floor(q * (all.length - 1))] - ref;
    const fl = FLOOR ? [pc(0.1), pc(0.9)] : [];
    for (const r of rs) rows.push({ spk, src: r.src, y: TONES.indexOf(r.tone), dead: r.dead, dur: r.dur, x: [...toneFeatures(r.c.map((v) => v - ref), r.dead), ...extra(r.span), ...(MORE ? r.m : []), ...fl] });
  }
  const D = rows[0].x.length, X = new Float32Array(rows.length * D);
  rows.forEach((r, k) => X.set(r.x, k * D));
  const name = tag + (MORE ? '-more' : '') + (FLOOR ? '-floor' : '');
  writeFileSync(join(OUT, `${name}.f32`), Buffer.from(X.buffer));
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify({ D, total, rows: rows.map(({ x, ...r }) => r) }));
  const e = spawnSync('nice', ['python3', '-I', join(HERE, 'speak_pyin_eval.py'), join(OUT, name)],
    { env: { ...process.env, OPENBLAS_NUM_THREADS: '8', OMP_NUM_THREADS: '8' }, encoding: 'utf8' });
  console.log(`${name.padEnd(12)} ${opts.padEnd(28)} ${(e.stdout || e.stderr).trim()}`);
}
