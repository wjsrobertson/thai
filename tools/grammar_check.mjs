#!/usr/bin/env node
// Checks the Grammar section's content (grammar.js): every example is a card's or a story line's, every Thai
// said has a recording or is made of words that have one (no sentence is recorded for the section: the user's
// call, 2026-12-16), and every question has one right answer and choices that differ. Run it after changing
// grammar.js, or the cards and stories its examples come from.
//   node tools/grammar_check.mjs [--sentences]   (--sentences lists what Explore can say)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expandDecks } from '../decks.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const G = await import(`data:text/javascript;base64,${Buffer.from(read('grammar.js')).toString('base64')}`); // no package.json "type", as tones_check
const decks = expandDecks(JSON.parse(read('data/decks.json')));
const recorded = JSON.parse(read('data/audio/manifest.json')).th.files;
const bare = (t) => t.replace(/[\s|_]/g, '');
const known = new Map(); // a Thai sentence, spaces aside -> as it's written (and recorded)
for (const d of decks) for (const c of d.cards) if (!known.has(bare(c.thai))) known.set(bare(c.thai), c.say || c.thai);
for (const d of decks) for (const l of d.passage || []) if (!l.th.match(/^[^ ]+: /) && !known.has(bare(l.th))) known.set(bare(l.th), l.th.replace(/\|/g, '').replace(/_/g, ' '));
const errors = [];
const bad = (where, what) => errors.push(`${where}: ${what}`);
const source = (where, th) => { const t = known.get(bare(th)); if (!t) bad(where, `not a card or story line: ${th}`); else if (!recorded[t]) bad(where, `no recording: ${t}`); };
// A transliteration written in grammar.js against the cards' own, spaces and hyphens aside: the whole's card, or
// its words' (a word with two cards, as เขา, may have either).
const translits = new Map();
for (const d of decks) for (const c of d.cards) if (c.translit) translits.set(c.thai, (translits.get(c.thai) || new Set()).add(c.translit.toLowerCase().replace(/[\s-]/g, '')));
const spelt = (where, th, tl) => {
  const want = tl.toLowerCase().replace(/[\s-]/g, '');
  if (translits.get(th)?.has(want)) return;
  const parts = (G.SAY[th] || [th]).map((w) => [...(translits.get(w) || [])]);
  if (parts.some((p) => !p.length)) return; // a word with no card: nothing to hold it to
  const all = parts.reduce((out, p) => out.flatMap((a) => p.map((b) => a + b)), ['']);
  if (!all.includes(want)) bad(where, `"${tl}" isn't the cards' "${all[0]}"`);
};
const used = new Set();
const sayable = (where, th) => { used.add(th); if (!recorded[th] && !(G.SAY[th] || []).length) bad(where, `nothing to say it with: ${th}`); };
for (const [th, parts] of Object.entries(G.SAY)) { if (parts.join('') !== th) bad('SAY', `${th} isn't ${parts.join(' + ')}`); parts.forEach((p) => recorded[p] || bad('SAY', `no recording: ${p}`)); }
for (const [th, en] of Object.entries(G.CARD)) if (!decks.some((d) => d.cards.some((x) => x.thai === th && x.english === en))) bad('CARD', `no card ${th}: ${en}`);
for (const w of Object.keys(G.WORDS)) if (!recorded[w]) bad('WORDS', `no recording: ${w}`);
let lines = 0, means = 0, talks = 0;
const talkAsked = new Set();
for (const [th, parts] of Object.entries(G.SAY)) for (const p of parts) if (!recorded[p]) bad(`say ${th}`, `no recording: ${p}`);
const distinct = (where, list) => { if (new Set(list).size !== list.length) bad(where, `the same choice twice: ${list.join(' / ')}`); };
const ids = new Set();
for (const ch of G.CHAPTERS) {
  if (ids.has(ch.id)) bad(ch.id, 'chapter id used twice'); ids.add(ch.id);
  const frames = new Map(ch.frames.map((f) => [f.id, f]));
  if (frames.size !== ch.frames.length) bad(ch.id, 'frame id used twice');
  distinct(`${ch.id} frames`, ch.frames.map((f) => f.pat)); distinct(`${ch.id} asks`, ch.frames.map((f) => f.ask));
  const points = new Set([...frames.keys(), ...ch.sections.map((s) => s.id)]);
  for (const f of ch.frames) {
    source(`${ch.id}/${f.id}`, f.ex);
    const said = f.pat.split(' + ').filter((t) => /[\u0E00-\u0E7F]/.test(t)); // its card says these
    said.forEach((t) => recorded[t] || bad(`${ch.id}/${f.id}`, `no recording: ${t}`));
    if ((f.tl || '').split(' … ').length !== said.length || !f.tl) bad(`${ch.id}/${f.id}`, 'tl needs a part for each word');
    (f.tl || '').split(' … ').forEach((t, i) => said[i] && spelt(`${ch.id}/${f.id}`, said[i], t));
    if (f.mix.length !== 2 || f.mix.includes(f.id)) bad(`${ch.id}/${f.id}`, 'mix needs two other frames');
    f.mix.forEach((m) => frames.has(m) || bad(`${ch.id}/${f.id}`, `no frame ${m}`));
    if (!ch.sections.some((s) => s.frames?.includes(f.id))) bad(`${ch.id}/${f.id}`, 'in no section');
  }
  for (const s of ch.sections) {
    const at = `${ch.id}/${s.id}`;
    (s.ex || []).forEach((t) => { source(at, t); if (s.mark && !s.mark.some((m) => bare(t).includes(bare(m)))) bad(at, `nothing marked in ${t}`); });
    if (s.explore && (!G.WAYS[s.explore[0]] || !G.MOODS.some(([m]) => m === s.explore[1]))) bad(at, `nothing in Explore at ${s.explore}`);
    [...(s.frames || []), ...(s.asks || [])].forEach((f) => frames.has(f) || bad(at, `no frame ${f}`));
    (s.pair || []).forEach(([t, tl]) => { sayable(at, t); spelt(at, t, tl); });
    // The Thai in the text plays on a tap (noteText).
    for (const t of [...(s.text || []), ...(s.tips || []).map((x) => x[1])]) for (const run of t.match(/[฀-๿]+/g) || []) sayable(`${at} text`, run);
  }
  for (const [th, point, gap, wrong, why, o = {}] of ch.lines) {
    const at = `${ch.id} line ${th}`; lines += 1;
    source(at, th);
    if (!points.has(point)) bad(at, `no point ${point}`);
    const tiles = th.split('|');
    if (gap !== null) { if (tiles.filter((t) => t === gap).length !== 1) bad(at, `${gap} isn't one tile`); if (wrong.length !== 3) bad(at, 'needs three wrong answers'); distinct(at, [gap, ...wrong]); }
    let from = 0; // Which word finds each tile in the line as it's written (ๆ has a space before it)
    for (const t of tiles) { const i = (known.get(bare(th)) || '').indexOf(t, from); if (i < 0) { bad(at, `${t} isn't in the line as written`); break; } from = i + t.length; }
    for (const alt of o.alts || []) if ([...alt.split('|')].sort().join() !== [...tiles].sort().join()) bad(at, `not the same tiles: ${alt}`);
    if (!why) bad(at, 'no why');
    if (gap === null && o.order === false) bad(at, 'used by nothing');
    if (o.order !== false && tiles.length < 3) bad(at, 'too short to put in order');
  }
  for (const [who, th, gap, tl, en, why, wrong] of ch.talk || []) { // Who's talking?
    const at = `${ch.id} talk ${th}`; talks += 1;
    const tiles = th.split('|'), line = tiles.join('');
    if (talkAsked.has(who)) bad(at, 'the same situation twice'); talkAsked.add(who);
    if (known.has(line) && recorded[known.get(line)]) used.add(line); else sayable(at, line);
    spelt(at, line, tl);
    if (tiles.filter((t) => t === gap).length !== 1) bad(at, `${gap} isn't one tile`);
    if (wrong.length !== 3) bad(at, 'needs three wrong answers'); distinct(at, [gap, ...wrong.map(([w]) => w)]);
    for (const w of [gap, ...wrong.map(([x]) => x)]) recorded[w] || bad(at, `no recording: ${w}`);
    if (!who || !en || !tl) bad(at, 'a part missing');
    // Two of them show together in the card, beside its buttons: short, or a phone scrolls.
    for (const h of [why, ...wrong.map(([, x]) => x)]) { if (!h || h.length > 42 || /[.]$/.test(h)) bad(at, `the reason should be 1 to 42 letters with no full stop: ${h}`); for (const run of (h || '').match(/[\u0e00-\u0e7f]+/g) || []) sayable(at, run); }
  }
  if (ch.talk && !ch.sections.some((s) => s.id === 'which')) bad(ch.id, 'its talk questions are the section “which”’s');
  for (const [th, tl, right, wrong, point, why] of ch.means) {
    const at = `${ch.id} meaning ${th}`; means += 1;
    sayable(at, th); if (!tl || !why) bad(at, 'no transliteration or why'); else spelt(at, th, tl);
    if (!frames.has(point)) bad(at, `no frame ${point}`); if (wrong.length !== 3) bad(at, 'needs three wrong answers'); distinct(at, [right, ...wrong]);
  }
}
for (const th of Object.keys(G.SAY)) if (!used.has(th)) bad(`say ${th}`, 'said nowhere');
let said = 0;
for (const way of Object.keys(G.WAYS)) for (const [mood] of G.MOODS) for (let w = 0; w < G.WHO.length; w++) for (let a = 0; a < G.ACTS.length; a++) {
  if (mood === 'ask' && !w) continue;
  const s = G.sentence(way, mood, w, a); said += 1;
  if (/undefined/.test(JSON.stringify(s)) || !s.parts.every((p) => p.gloss && p.tl)) bad('Explore', `${way} ${mood}: ${JSON.stringify(s)}`);
  if (process.argv.includes('--sentences')) console.log(`${s.parts.map((p) => p.th).join(' ')} = ${s.en}`);
}
console.log(`${G.CHAPTERS.length} chapters, ${G.CHAPTERS.reduce((n, c) => n + c.frames.length, 0)} frames, ${lines} lines, ${means} meanings, ${talks} situations, ${said} sentences in Explore`);
if (errors.length) { console.error(`${errors.length} problems:\n  ${errors.join('\n  ')}`); process.exit(1); }
console.log('All fine.');
