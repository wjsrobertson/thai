// Each aligned syllable's pitch, by speak.js's own tracker (2026-12-15, Speaking: real voices to train and
// test the tone guess on; tools/speech_corpus.py makes mfa/syllables.json, this reads it).
//
//   node tools/speech_tracks.mjs [--jobs 8] [--set lotus]
//
// --set NAME (2026-12-15): another set's syllables (mfa/syllables-NAME.json, e.g. tools/speech_lotus.py's)
// → mfa/contours-NAME.json (-pyin after it with SPEAK_TRACKER=pyin).
//
// Each recording is decoded once (ffmpeg, 16 kHz) and tracked whole, as the app tracks a take, and each
// syllable is its span of that track (voiced: the ends trimmed). Its contour is kept in semitones from
// 100 Hz, so measuring from any middle is a subtraction later (a speaker's isn't known till all their
// syllables are in). 8 jobs, not one a core: the user's call (2026-12-15), the box does other work.
// Writes ~/Development/datasets/thai-speech/mfa/contours.json: each syllable's contour, its span (the voiced
// part's length, as the app measures a take's) and dur (the aligner's syllable).
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { trackOf, voiced, contour, pyTune } from '../speak.js';

// SPEAK_TRACKER=pyin (2026-12-15, trying our pYIN against YIN): tracks with it, and its files get -pyin.
const MFA = join(homedir(), 'Development/datasets/thai-speech/mfa');
const HOW = process.env.SPEAK_TRACKER || 'yin', SFX = HOW === 'yin' ? '' : `-${HOW}`;
// SPEAK_PYIN='{"stay":0.995}' (2026-12-16, tools/speak_pyin_tune.mjs): pYIN with other settings, its file
// tagged SPEAK_TAG (contours-lotus-pyin-TAG.json), so the app's tracks aren't overwritten.
if (process.env.SPEAK_PYIN) pyTune(JSON.parse(process.env.SPEAK_PYIN));
const TAG = process.env.SPEAK_TAG ? `-${process.env.SPEAK_TAG}` : '';
const SET = process.argv.includes('--set') ? `-${process.argv[process.argv.indexOf('--set') + 1]}` : '';

if (isMainThread) {
  const i = process.argv.indexOf('--jobs'), JOBS = i < 0 ? 8 : +process.argv[i + 1];
  const rows = JSON.parse(readFileSync(join(MFA, `syllables${SET}.json`), 'utf8'));
  const byWav = new Map();
  rows.forEach((r, k) => { if (!byWav.has(r.wav)) byWav.set(r.wav, []); byWav.get(r.wav).push(k); });
  const wavs = [...byWav.keys()], out = new Array(rows.length).fill(null);
  let done = 0;
  await Promise.all(Array.from({ length: JOBS }, (_, j) => new Promise((resolve, reject) => {
    const mine = wavs.filter((_, k) => k % JOBS === j).map((w) => ({ wav: w, spans: byWav.get(w).map((k) => [k, rows[k].s, rows[k].e]) }));
    const wk = new Worker(new URL(import.meta.url), { workerData: mine });
    wk.on('message', (m) => {
      for (const [k, c] of m) out[k] = c;
      if (++done % 1000 === 0) process.stderr.write(`  ${done} of ${wavs.length} recordings\n`);
    });
    wk.on('error', reject);
    wk.on('exit', resolve);
  })));
  const kept = rows.map((r, k) => out[k] && { src: r.src, spk: r.spk, word: r.word, tone: r.tone, dead: r.dead, final: r.final, dur: +(r.e - r.s).toFixed(3), ...out[k] }).filter(Boolean);
  writeFileSync(join(MFA, `contours${SET}${SFX}${TAG}.json`), JSON.stringify(kept));
  console.log(`${kept.length} of ${rows.length} syllables with a pitch, from ${wavs.length} recordings`);
} else {
  for (const { wav, spans } of workerData) {
    let track;
    try {
      const raw = execFileSync('ffmpeg', ['-v', 'quiet', '-i', wav, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], { maxBuffer: 1 << 28 });
      track = trackOf(new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), 16000, HOW);
    } catch { parentPort.postMessage([]); continue; }
    parentPort.postMessage(spans.map(([k, s, e]) => {
      const pts = voiced(track, s, e), c = contour(pts, 100);
      // span: the voiced part's length (s), as the app measures a take's (spSay: its voiced points' first to last)
      return [k, c && { c: c.map((v) => +v.toFixed(2)), span: +(pts[pts.length - 1].t - pts[0].t).toFixed(3) }];
    }));
  }
}
