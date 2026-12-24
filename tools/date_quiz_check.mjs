#!/usr/bin/env node
// Date's Quiz questions (app/date-page.js, makeDateQuestion; 2026-12-16): makes thousands in each direction and checks
// each has four different answers, none empty, the right one first (the page shuffles them).
//
//   node tools/date_quiz_check.mjs
//
// It lifts the question code out of its module (which needs a page to load), with date.js and time.js.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const asUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const time = await import(asUrl(read('time.js')));
const date = await import(asUrl(read('date.js').replace("from './time.js'", `from '${asUrl(read('time.js'))}'`)));
const src = (read('app/date-page.js') + read('app/ui.js')).replace(/^export /gm, '');
const lift = (start) => {
  const i = src.indexOf(start);
  if (i < 0) throw new Error(`not in date-page.js or ui.js: ${start}`);
  return src.slice(i, src.indexOf('\n}\n', i) + 3);
};
const line = (start) => { const i = src.indexOf(`\n${start}`) + 1; return src.slice(i, src.indexOf('\n', i)); }; // at a line's start: there are local ones of the same name
const body = [line('const pick = '), line('const wrapIndex = '), line('const MONTH_LIKE = '),
  lift('function monthDecoys'), lift('function dayDecoys'), lift('function makeDateQuestion'), 'return makeDateQuestion;'].join('\n');
const shuffled = (a) => [...a].sort(() => Math.random() - 0.5);
const make = new Function('WEEKDAYS', 'MONTHS', 'RELATIVE', 'datePhrase', 'daysIn', 'thaiNumber', 'shuffled', 'sayDateText', body)(
  date.WEEKDAYS, date.MONTHS, date.RELATIVE, date.datePhrase, date.daysIn, time.thaiNumber, shuffled, (p) => p.th);

const N = 4000;
const kinds = {};
const bad = {};
for (const dir of ['th', 'en', 'listen']) {
  for (let i = 0; i < N; i++) {
    const q = make(dir);
    kinds[q.kind] = (kinds[q.kind] || 0) + 1;
    const texts = q.answers.map((a) => a.text);
    const wrong = texts.length !== 4 || new Set(texts).size !== 4 || texts.some((t) => !t || /undefined|NaN/.test(t))
      || (q.kind === 'date' && texts[0] !== (dir === 'en' ? q.th : q.en));
    if (wrong) (bad[`${q.kind} ${dir}`] ||= []).push(texts.join(' / '));
  }
}
console.log(`${3 * N} questions:`, kinds);
for (const [k, v] of Object.entries(bad)) console.log(`BAD ${k}: ${v.length}, e.g.`, v.slice(0, 3));
process.exit(Object.keys(bad).length ? 1 : 0);
