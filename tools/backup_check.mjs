// Every backup the app has ever written still loads (2026-12-03, docs/backup.md; CLAUDE.md "Saved
// progress and backups", the user's call: "forward and backwards compatible for any changes we make").
// Loads each golden file in tools/fixtures/backups/ into backup.js against today's decks and card
// history, and checks:
//   - nothing lost: every item placed under the card's key now, or kept under its old one;
//   - loading twice changes nothing; A then B is B then A;
//   - export and load back gives the same store;
//   - a newer file's parts this version can't read come back out of an export;
//   - a broken file is refused, not half-read.
// Never edit or remove a golden file; add one when the format changes (`--write-current` freezes this
// version's export as v<SCHEMA>-<date>.json).
//
//     node tools/backup_check.mjs [--write-current]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as Backup from '../backup.js';
import { expandDecks } from '../decks.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIR = path.join(ROOT, 'tools/fixtures/backups');
const decks = expandDecks(JSON.parse(readFileSync(path.join(ROOT, 'data/decks.json'), 'utf8')));
const history = JSON.parse(readFileSync(path.join(ROOT, 'data/card-history.json'), 'utf8'));
const phraseTopics = new Set(decks.filter((d) => d.phrases).map((d) => d.id));
const ctxFor = (deviceId) => Backup.makeContext({
  decks, history, deviceId, deviceName: 'Test', app: 'check', now: Date.parse('2026-12-03T12:00:00Z'),
  // As app.js isPhraseCard, near enough: a card in a topic of phrases.
  isPhrase: (key) => decks.some((d) => phraseTopics.has(d.id) && d.cards.some((c) => `${c.thai}::${c.english}` === key)),
  settingsMigrations: ['pause-1000', 'pause-1500', 'review-manual', 'spelling-letters', 'spelling-vowels', 'review-by-topic', 'read-repeats-2', 'text-size-larger'],
});
const ctx = ctxFor('d-checker');

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${!ok && detail ? `: ${detail}` : ''}`);
};
// Order-free comparison: objects by sorted keys; list entries as sets (their order is the device's).
const norm = (x, k = '') => {
  if (Array.isArray(x)) return /^(words|stories|clfs|letters|keys)$/.test(k) ? [...x].map((v) => norm(v)).sort() : x.map((v) => norm(v));
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).sort().map((kk) => [kk, norm(x[kk], kk)]));
  return x;
};
const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
const load = (store, text, opts) => {
  const read = Backup.readFile(text);
  if (!read.ok) throw new Error(read.why);
  return Backup.mergeInto(store, read, ctx, opts);
};

const files = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
const good = files.filter((f) => !f.startsWith('bad-'));
const texts = Object.fromEntries(files.map((f) => [f, readFileSync(path.join(DIR, f), 'utf8')]));

for (const f of files.filter((f) => f.startsWith('bad-'))) check(`${f}: refused`, !Backup.readFile(texts[f]).ok);
check('a truncated file: refused', !Backup.readFile(texts[good[0]].slice(0, Math.floor(texts[good[0]].length / 2))).ok);

for (const f of good) {
  const read = Backup.readFile(texts[f]);
  check(`${f}: read`, read.ok, read.why);
  if (!read.ok) continue;
  const { store, report } = Backup.mergeInto({}, read, ctx, { mode: 'replace' });
  // Nothing lost: every item is under its card's key now, or its own.
  const lost = Object.keys(read.sections.progress?.items || {}).filter((ik) => {
    const [k, dir] = ik.split('##');
    const r = Backup.resolveKey(k, read.sections.cards?.cards?.[k], ctx);
    return !store.items[`${r.key}##${dir}`] && !store.items[ik];
  });
  check(`${f}: every item placed or kept`, !lost.length, lost.slice(0, 3).join(', '));
  check(`${f}: every day kept`, Object.values(read.sections.days?.byDevice || {}).every((log) => Object.keys(log).every((d) => d in Backup.combinedDaily(store))));
  // Twice is once.
  const again = load(store, texts[f]).store;
  check(`${f}: loading it again changes nothing`, same(again, store));
  // Out and back.
  const out = JSON.stringify(Backup.exportFrom(store, ctx));
  const back = load({ prefs: store.prefs }, out, { mode: 'replace' }).store;
  check(`${f}: export and load back`, same(back, store));
  // A newer file's parts come back out.
  for (const name of report.held) check(`${f}: held section '${name}' exported again`, name in (JSON.parse(out).sections.held?.sections || {}));
}

// In either order, the same.
for (let i = 0; i < good.length; i++) {
  for (let j = i + 1; j < good.length; j++) {
    const ab = load(load({}, texts[good[i]]).store, texts[good[j]]).store;
    const ba = load(load({}, texts[good[j]]).store, texts[good[i]]).store;
    const strip = (s) => ({ ...s, settings: undefined, settingsMigrations: undefined, held: undefined, lists: (s.lists || []).map((l) => ({ ...l, name: undefined })).sort((x, y) => (x.id < y.id ? -1 : 1)) }); // and the lists' order is the device's // settings aren't merged; a list's name goes to the later-named
    check(`${good[i]} + ${good[j]} = the other way round`, same(strip(ab), strip(ba)));
  }
}

// What the golden files are there to show.
{
  const s = load({}, texts['v1-2026-12-03.json']).store;
  check('v1: a renamed spelling rule follows to its vowel card', !!s.items['อั::a — short, before a final##th-en']);
  check('v1: two old keys of one card, the later review kept', s.items['กลัว::to be afraid / scared##th-en']?.reps === 9);
  check('v1: a removed card kept under its old key', !!s.items['หาบ::to carry on a shoulder pole##th-en']);
  check('v1: its list follows the rename too', s.lists[0].words.includes('อั::a — short, before a final'));
  check("v1: settings not taken in a merge", s.settings === undefined);
  const r = load({}, texts['v1-2026-12-03.json'], { mode: 'replace' }).store;
  check('v1: settings taken in a replace', r.settings?.theme === 'black');
  const old = load({}, texts['v1-2026-10-10-before-lists.json']).store;
  check('v1 before the lists: the old Cards words become My words', old.lists?.[0]?.name === 'My words' && old.lists[0].words.length === 2);
  const fut = load({}, texts['v3-2027-06-01-future.json']);
  check('future: an unknown section held', fut.report.held.includes('speaking'));
  check('future: a newer version of a known section held', fut.report.held.includes('stories'));
  check('future: a field from the future kept on its item', Object.values(fut.store.items).some((it) => it.x9 === 'a field from 2027'));
  check("future: a key renamed in a version this one hasn't got, found by its description", !!fut.store.items['สามี::husband##th-en']);
  check('future: a card this version lacks, kept under its key', !!fut.store.items['ฟ้าผ่า::lightning (a card from 2027)##th-en']);
  check("future: another device's days kept apart", !!fut.store.dailyOthers?.['d-future01']);
  // The Alphabet's Quiz (2026-12-19): its answers are counters two deep in a day (aq.final.ร), in no section of their own.
  const aq = load({}, texts['v2-2026-12-19-alphabet-quiz.json']).store;
  const aqDay = (st, day) => Backup.combinedDaily(st)[day]?.aq;
  check('quiz: a day\'s answers kept, by drill and what was asked', aqDay(aq, '2026-12-18')?.final?.['ร'] === 5 && aqDay(aq, '2026-12-18').final['รok'] === 3 && aqDay(aq, '2026-12-19')?.ear?.['t / th'] === 4);
  const aqFile = JSON.parse(texts['v2-2026-12-19-alphabet-quiz.json']);
  const later = JSON.parse(JSON.stringify(aqFile));
  Object.assign(later.sections.days.byDevice['d-quiz0001']['2026-12-19'].aq, { final: { 'ร': 6, 'รok': 5 }, ear: { 't / th': 3, 'p / ph': 2 } });
  const aqBoth = load(aq, JSON.stringify(later)).store;
  check('quiz: the same device\'s later file raises a count, never lowers one, and adds a new one',
    aqDay(aqBoth, '2026-12-19').final['ร'] === 6 && aqDay(aqBoth, '2026-12-19').ear['t / th'] === 4 && aqDay(aqBoth, '2026-12-19').ear['p / ph'] === 2 && aqDay(aqBoth, '2026-12-19').breaks['3ok'] === 5);
  check('quiz: its answers come back out of an export', JSON.stringify(Backup.exportFrom(aq, ctx).sections.days.byDevice['d-quiz0001']) === JSON.stringify(aqFile.sections.days.byDevice['d-quiz0001']));
  const ty = load({}, texts['v2-2026-12-09-typing.json']).store;
  check('typing: its keys, stages and rounds kept', ty.typing?.keys?.['ฉ']?.n === 6 && ty.typing.stages.top5.done > 0 && ty.typing.rounds.length === 3);
  const tyLater = { typing: { keys: { 'ฉ': { n: 9, ok: 7, r: 0.8, at: Date.parse('2026-12-10T00:00:00Z') } }, stages: { top10: { done: Date.parse('2026-12-10T00:00:00Z'), best: 0.92, rounds: 2, at: Date.parse('2026-12-10T00:00:00Z') } }, rounds: [{ at: Date.parse('2026-12-10T00:00:00Z'), stage: 'top10', cpm: 40, acc: 0.92, words: 10 }] } };
  const tyBoth = load(tyLater, texts['v2-2026-12-09-typing.json']).store.typing;
  check('typing: a key answered later on this device stays', tyBoth.keys['ฉ'].n === 9 && tyBoth.keys['ณ'].n === 4);
  check("typing: a stage's best the higher, its first done kept, the rounds together", tyBoth.stages.top10.best === 0.92 && !!tyBoth.stages.top10.done && tyBoth.stages.top5.done > 0 && tyBoth.rounds.length === 4);
  const ks = load({}, texts['v2-2026-12-14-known-since.json']).store;
  check('known: when a word was first known kept, beside when it was last asked', ks.knownSince?.['กา'] < ks.knownAt['กา'] && !ks.knownSince['ไป']);
  const [t1, t2, t3] = [1e12, 2e12, 3e12];
  const kFile = (st) => JSON.stringify(Backup.exportFrom(st, ctxFor('d-other')));
  const [kA, kB, kNo] = [{ known: { 'กา': 1 }, knownAt: { 'กา': t3 }, knownSince: { 'กา': t2 } }, { known: { 'กา': 1 }, knownAt: { 'กา': t1 } }, { known: { 'กา': 0 }, knownAt: { 'กา': 4e12 } }];
  for (const [x, y] of [[kA, kB], [kB, kA]]) {
    const m = load(x, kFile(y)).store;
    check('known: on two devices, the earlier first known and the later asked', m.knownSince?.['กา'] === t1 && m.knownAt['กา'] === t3);
  }
  for (const [x, y] of [[kA, kNo], [kNo, kA]]) check('known: a later No takes first known away', load(x, kFile(y)).store.known['กา'] === 0 && !load(x, kFile(y)).store.knownSince?.['กา']);
  const both = load(load({}, texts['v1-2026-12-03.json']).store, texts['v3-2027-06-01-future.json']).store;
  check('future after v1: the later review of สามี wins', both.items['สามี::husband##th-en']?.reps === 12);
}

// Vocabulary's answers by meaning (2026-12-21): a spelling with several cards is answered per card; `known` stays, by
// spelling. `senses` here stands in for app.js's knownSenses: หลัง's main card as Most used leads with it.
{
  const perThai = new Map();
  for (const d of decks) if (!d.passage) for (const c of d.cards) { const k = `${c.thai}::${c.english}`; const l = perThai.get(c.thai) || perThai.set(c.thai, []).get(c.thai); if (!l.includes(k)) l.push(k); }
  const MAIN = { 'หลัง': 'หลัง::behind / after' };
  const senses = (thai) => ((perThai.get(thai) || []).length > 1 ? { keys: perThai.get(thai), mains: MAIN[thai] ? [MAIN[thai]] : perThai.get(thai) } : null);
  const kctx = Object.assign(ctxFor('d-checker'), { senses });
  const kload = (store, text, opts) => Backup.mergeInto(store, Backup.readFile(text), kctx, opts);
  const [BACK, CLF, ALL] = ['หลัง::back', 'หลัง::(classifier) houses, mosquito nets', 'หลัง::behind / after'];
  const gold = texts['v2-2026-12-21-known-cards.json'];
  const g = kload({}, gold).store;
  check('by meaning: each card its own answer', g.knownCards?.[BACK]?.k === 1 && g.knownCards[CLF]?.k === 0 && g.known['หลัง'] === 1);
  check('by meaning: an answer under a card\'s old key follows it', g.knownCards['กะ::with / and']?.k === 1 && !g.knownCards['กะ::with']);
  check('by meaning: loading it again changes nothing', same(kload(g, gold).store, g));
  check('by meaning: export and load back', same(kload({}, JSON.stringify(Backup.exportFrom(g, kctx)), { mode: 'replace' }).store, kload({}, gold, { mode: 'replace' }).store));
  // An app from before it: the section is one it doesn't know, so it's held and written out again; `known` still merges.
  const oldApp = JSON.parse(gold);
  oldApp.sections.futureKnown = oldApp.sections.knownCards; delete oldApp.sections.knownCards;
  const o = load({}, JSON.stringify(oldApp));
  check('by meaning: a reader that doesn\'t know the section holds it and still has the answer by spelling', o.report.held.includes('futureKnown') && o.store.known['หลัง'] === 1 && 'futureKnown' in JSON.parse(JSON.stringify(Backup.exportFrom(o.store, ctx))).sections.held.sections);
  // A file from before it: an answer by spelling goes to the main card, at its time.
  const before = kload({}, texts['v2-2026-12-14-known-since.json']).store;
  check('by meaning: an old file with no such spellings is as it was', same({ ...before, knownCards: undefined }, load({}, texts['v2-2026-12-14-known-since.json']).store) && Object.keys(before.knownCards || {}).every((k) => !k.startsWith('หลัง')));
  const legacy = { known: { 'หลัง': 1 }, knownAt: { 'หลัง': 5 } };
  const lg = kload({}, JSON.stringify(Backup.exportFrom(legacy, ctxFor('d-other')))).store;
  check('by meaning: an answer by spelling becomes its main card\'s, not the classifier\'s', lg.knownCards?.[ALL]?.k === 1 && lg.knownCards[ALL].at === 5 && !lg.knownCards[CLF] && lg.known['หลัง'] === 1 && lg.knownAt['หลัง'] === 5);
  // Two devices, either order: each card the later; the spelling known if any meaning is.
  const a = { known: { 'หลัง': 1 }, knownAt: { 'หลัง': 100 }, knownCards: { [BACK]: { k: 1, at: 100 } } };
  const b = { known: { 'หลัง': 0 }, knownAt: { 'หลัง': 200 }, knownCards: { [CLF]: { k: 0, at: 200 }, [BACK]: { k: 0, at: 50 } } };
  const toFile = (st) => JSON.stringify(Backup.exportFrom(st, ctxFor('d-other')));
  const [ab, ba] = [kload(a, toFile(b)).store, kload(b, toFile(a)).store];
  check('by meaning: two devices, either order the same', same(ab, ba));
  check('by meaning: known on one, the classifier not on the other: the spelling known, asked when the later was', ab.known['หลัง'] === 1 && ab.knownAt['หลัง'] === 200 && ab.knownCards[BACK].k === 1 && ab.knownCards[CLF].k === 0);
  // Back from an older app that changed the answer by spelling: later than every card, so it's the main card's.
  const viaOld = { known: { 'หลัง': 0 }, knownAt: { 'หลัง': 900 }, knownCards: { [CLF]: { k: 1, at: 300 } } };
  const vo = kload({}, toFile(viaOld)).store;
  check('by meaning: a later answer by spelling (an older app\'s) is the main card\'s; the classifier keeps its own', vo.knownCards[ALL]?.k === 0 && vo.knownCards[ALL].at === 900 && vo.knownCards[CLF].k === 1 && vo.known['หลัง'] === 1 && vo.knownAt['หลัง'] === 900);
  check('by meaning: and settles: again changes nothing', !Backup.reconcileKnown(JSON.parse(JSON.stringify(vo)), senses));
  check('by meaning: Most used not fetched yet (no main card): the answer by spelling waits', !Backup.reconcileKnown({ known: { 'หลัง': 1 }, knownAt: { 'หลัง': 5 } }, (t) => (senses(t) ? { ...senses(t), mains: null } : null)));
  const held = Backup.releaseHeld({ known: { 'หลัง': 1 }, knownAt: { 'หลัง': 100 }, held: { sections: { knownCards: { v: 1, knownCards: { [CLF]: { k: 0, at: 100 } } } } } }, kctx);
  check('by meaning: held by an older app, merged in once this one knows it', held?.knownCards?.[CLF]?.k === 0 && !held.held);
}

// A word taken out of a list on one device stays out when the other's copy is merged.
{
  const a = { lists: [{ id: 'L', name: 'Mine', words: ['สามี::husband'], at: { 'สามี::husband': 100 } }] };
  const b = { lists: [{ id: 'L', name: 'Mine', words: [], at: { 'สามี::husband': 100 }, gone: { 'สามี::husband': 200 }, changed: 200 }] };
  const toFile = (s) => JSON.stringify(Backup.exportFrom(s, ctxFor('d-other')));
  check('a removal on another device wins over an older add', load(a, toFile(b)).store.lists[0].words.length === 0);
  check('and the other way round', load(b, toFile(a)).store.lists[0].words.length === 0);
  const c = { lists: [{ id: 'L', name: 'Mine', words: ['สามี::husband'], at: { 'สามี::husband': 300 }, changed: 300 }] };
  check('a later add wins over a removal', load(b, toFile(c)).store.lists[0].words.length === 1);
  const d = { lists: [], listsGone: { L: 250 } };
  check('a list deleted after its last change stays deleted', load(d, toFile(b)).store.lists.length === 0);
  check('a list changed after it was deleted elsewhere comes back', load(d, toFile(c)).store.lists.length === 1);
}

// Folders of lists (2027-01-01).
{
  const toFile = (s) => JSON.stringify(Backup.exportFrom(s, ctxFor('d-other')));
  const st = (l, folders, more = {}) => ({ lists: [{ id: 'L', name: 'Mine', words: [], changed: 100, ...l }], folders, ...more });
  const F = { id: 'F', name: 'Trip', of: 'words', changed: 100 }, G = { id: 'G', name: 'Work', of: 'words', changed: 100 };
  const both = (a, b) => [load(a, toFile(b)).store, load(b, toFile(a)).store];
  const agree = (name, a, b, ok) => check(`folders: ${name}, either way round`, both(a, b).every(ok), JSON.stringify(both(a, b).map((s) => [s.lists, s.folders])));
  agree('the later move wins', st({ folder: 'F', foldered: 200 }, [F]), st({ folder: 'G', foldered: 300 }, [G]), (s) => s.lists[0].folder === 'G' && s.folders.length === 2);
  agree('taken out later stays out', st({ folder: 'F', foldered: 200 }, [F]), st({ foldered: 300 }, [F]), (s) => !s.lists[0].folder);
  agree('a device with none yet takes them', st({}, undefined), st({ folder: 'F', foldered: 200 }, [F]), (s) => s.lists[0].folder === 'F' && s.folders[0].name === 'Trip');
  agree('the later name', st({}, [F]), st({}, [{ ...F, name: 'Holiday', named: 200, changed: 200 }]), (s) => s.folders.length === 1 && s.folders[0].name === 'Holiday');
  agree('one deleted stays deleted, its lists kept', st({ folder: 'F', foldered: 90 }, [F]), st({ foldered: 200 }, [], { foldersGone: { F: 200 } }), (s) => !s.folders.length && s.lists.length === 1 && !s.lists[0].folder);
  const one = st({ folder: 'F', foldered: 200 }, [F]);
  const old = JSON.parse(toFile(one));
  old.sections.futureFolders = old.sections.folders; delete old.sections.folders;
  const o = load({}, JSON.stringify(old));
  check('folders: an app from before them holds them, and the list keeps its folder', o.report.held.includes('futureFolders') && o.store.lists[0].folder === 'F');
  const released = Backup.releaseHeld({ ...st({ folder: 'F', foldered: 200 }, undefined), held: { sections: { folders: { v: 1, folders: [F] } } } }, ctx);
  check('folders: and has them once it knows them', released?.folders?.[0].name === 'Trip' && released.lists[0].folder === 'F');
}

// Your own lists of letters (2026-12-16), and a section held until the app knows it.
{
  const list = (letters, changed, more = {}) => ({ alphaLists: [{ id: 'L1', name: 'This week', letters, changed, at: Object.fromEntries(letters.map((k) => [k, changed])), ...more }] });
  const toFile = (s) => JSON.stringify(Backup.exportFrom(s, ctx));
  const a = list(['abc:ก', 'abc:vowels:อว'], 100), b = list(['abc:ก', 'abc:symbols:◌่'], 200);
  check('letter lists: two devices\' letters together', load(a, toFile(b)).store.alphaLists[0].letters.length === 3);
  check('letter lists: one deleted later stays deleted', !load({ listsGone: { L1: 300 } }, toFile(b)).store.alphaLists.length);
  const held = { held: { sections: { letters: { v: 1, ...a }, speaking: { v: 1, x: 1 } } } };
  const out = Backup.releaseHeld(held, ctx);
  check('held: a section now known is merged in, and held no more', out?.alphaLists?.[0].letters.length === 2 && !out.held.sections.letters);
  check('held: one still unknown stays held', out?.held.sections.speaking?.x === 1 && Backup.releaseHeld(out, ctx) === null);
  check('held: in another device\'s file, merged in too', load({}, toFile(held)).store.alphaLists?.length === 1);
  check('held: first known dates alone stay held', Backup.releaseHeld({ held: { sections: { knownSince: { v: 1, knownSince: {} } } } }, ctx) === null);
}

if (process.argv.includes('--write-current')) {
  const s = load({}, texts['v1-2026-12-03.json'], { mode: 'replace' }).store;
  const file = Backup.exportFrom(s, ctx);
  const name = `v${Backup.SCHEMA}-${file.exported.slice(0, 10)}.json`;
  writeFileSync(path.join(DIR, name), JSON.stringify(file, null, 1) + '\n');
  console.log('wrote', name);
}
console.log(failures ? `${failures} failed` : `all passed (${good.length} golden files)`);
process.exit(failures ? 1 : 0);
