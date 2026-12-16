#!/usr/bin/env node
// Checks the Numbers section's Thai (numbers.js): known numbers, every phrase read back to its number, the Numbers
// topics' cards said the same way, every word with a clip, and thousands of Quiz questions with their wrong answers.
//   node tools/numbers_check.mjs
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const N = await import(`data:text/javascript;base64,${Buffer.from(read('numbers.js')).toString('base64')}`); // no package.json "type", as grammar_check
const { thaiNumber } = await import(`data:text/javascript;base64,${Buffer.from(read('time.js')).toString('base64')}`);
let bad = 0;
const fail = (...m) => { bad += 1; if (bad < 30) console.log('✗', ...m); };
const same = (what, got, want) => got === want || fail(what, 'is', got, 'not', want);

for (const [n, th] of [[0, 'ศูนย์'], [1, 'หนึ่ง'], [10, 'สิบ'], [11, 'สิบเอ็ด'], [20, 'ยี่สิบ'], [21, 'ยี่สิบเอ็ด'], [101, 'หนึ่งร้อยเอ็ด'], [111, 'หนึ่งร้อยสิบเอ็ด'], [250, 'สองร้อยห้าสิบ'],
  [12000, 'หนึ่งหมื่นสองพัน'], [250000, 'สองแสนห้าหมื่น'], [1000001, 'หนึ่งล้านเอ็ด'], [10000000, 'สิบล้าน'], [11000000, 'สิบเอ็ดล้าน'], [2569, 'สองพันห้าร้อยหกสิบเก้า'], [1000000000, 'หนึ่งพันล้าน']]) same(n, N.numberPhrase(n).th, th);
for (const [n, th] of [[1500, 'พันห้า'], [25000, 'สองหมื่นห้า'], [120000, 'แสนสอง'], [1100, 'หนึ่งพันหนึ่งร้อยบาท'], [250, 'สองร้อยห้าสิบบาท']]) same(`short ${n}`, N.pricePhrase(n, true).th, th);
same('phone', N.phonePhrase('0812345678').th, 'ศูนย์แปดหนึ่ง สองสามสี่ ห้าหกเจ็ดแปด');
for (const [n, en] of [[250000, 'two hundred and fifty thousand'], [2569, 'two thousand five hundred and sixty-nine'], [1005, 'one thousand and five'], [21, 'twenty-one']]) same(n, N.englishNumber(n), en);
for (let n = 1; n < 60; n++) { const t = thaiNumber(n); const p = N.numberPhrase(n); same(`time.js ${n}`, p.th, t.th); same(`time.js ${n}`, p.tl.replace(/ /g, '-'), t.tl); }

// Read back: the words to a number.
const DIGIT = Object.fromEntries(N.DIGITS.map((d, i) => [d.th, i])); DIGIT['เอ็ด'] = 1; DIGIT['ยี่'] = 2;
const PLACE = Object.fromEntries(N.PLACES.map((p, i) => [p?.th, 10 ** i]).slice(1));
const back = (th) => {
  let total = 0, part = 0, digit = null;
  for (const w of th.match(/ศูนย์|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|เอ็ด|ยี่|สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน|./g)) {
    if (w in DIGIT) digit = DIGIT[w];
    else if (w === 'ล้าน') { total = (total + part + (digit || 0)) * 1e6; part = 0; digit = null; }
    else if (PLACE[w]) { part += (digit ?? 1) * PLACE[w]; digit = null; }
    else return NaN;
  }
  return total + part + (digit || 0);
};
const files = JSON.parse(read('data/audio/manifest.json')).th.files;
const clips = (p, what) => p.parts.forEach((w) => w === ' ' || files[w] || fail('no clip', w, what));
const tryIt = (n) => { const p = N.numberPhrase(n); same(p.th, back(p.th), n); same(`parts of ${n}`, p.parts.join(''), p.th); clips(p, n); };
for (let n = 0; n < 120000; n++) tryIt(n);
for (let i = 0; i < 100000; i++) tryIt(Math.floor(Math.random() * 10 ** (1 + Math.random() * 9)));

// The topics' cards: "25 — twenty-five".
let cards = 0;
for (const d of JSON.parse(read('data/decks.json')).decks.filter((x) => /^numbers/.test(x.id))) {
  for (const c of d.cards) {
    const m = /^([\d,]+) — /.exec(c.english);
    if (!m) continue;
    const p = N.numberPhrase(+m[1].replace(/,/g, ''));
    const drop = (s) => s.replace(/^(หนึ่ง|nʉ̀ng[- ])(?=.)/, ''); // ร้อย for หนึ่งร้อย
    cards += 1;
    if (/[๐-๙]/.test(c.thai)) same(c.thai, N.thaiDigits(m[1]), c.thai);
    else same(`card ${c.english}`, drop(p.th), drop(c.thai));
    same(`card ${c.english}`, drop(p.tl).replace(/-/g, ' '), drop(c.translit).replace(/-/g, ' '));
  }
}

const seen = {};
for (const set of N.SETS) {
  for (let i = 0; i < 20000; i++) {
    const q = N.randomQuestion(set);
    const p = N.sayQuestion(q);
    clips(p, q.n);
    if (set === 'phone' ? !/^0\d{9}$/.test(q.n) : !(Number.isInteger(q.n) && q.n > 0 && q.n < 1e7)) fail(set, q.n);
    if (q.short && !N.canShorten(q.n)) fail('short', q.n);
    const ds = N.decoys(q);
    if (ds.length !== 3 || new Set([q, ...ds].map((x) => N.sayQuestion(x).th)).size !== 4) fail('wrong answers of', set, q.n, JSON.stringify(ds));
    (seen[set] ||= []).push(N.showDigits(q) + (q.short ? '*' : ''));
  }
}
for (const [set, l] of Object.entries(seen)) console.log(set.padEnd(6), l.slice(0, 9).join('  '));
console.log(`${cards} cards`);
console.log(bad ? `${bad} problems` : 'All fine.');
process.exit(bad ? 1 : 0);
