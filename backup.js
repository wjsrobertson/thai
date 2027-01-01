// Backups that last (2026-12-03, docs/backup.md; the user's call, CLAUDE.md "Saved progress and
// backups": "forward and backwards compatible for any changes we make"). No DOM here: app.js calls it
// for Settings → App → Backup, and tools/backup_check.mjs tests it in Node against the golden files in
// tools/fixtures/backups/.
//
// A file is independent sections, each with its own version. A reader keeps what it can't read (a
// section it doesn't know, or a newer version of one it does) in store.held and writes it out again,
// so an older app passes a newer file's parts through untouched. Loading merges by rules that give the
// same result in either order and change nothing the second time (docs/backup.md, "Merging"); Replace
// is a merge into an emptied store. Progress on a card this version can't place stays under its old
// key, unused, and is tried again on every load and start.
//
// Never edit or remove a released upgrader or a golden file: add a step and a file (CLAUDE.md).

export const BACKUP_FORMAT = 'learnthai-backup';
export const SCHEMA = 2;       // what this version writes
export const READABLE_BY = 2;  // the oldest reader that can merge what it writes; raised only for a real break

// Each section's version here, and the store's parts it carries. Anything else in the store goes in
// `extra`, so a part added later and missed here is still backed up. `prefs` (the page you were on)
// and `held` belong to the device and aren't sections.
const SECTIONS = {
  progress: { v: 1, parts: ['items'] },
  known: { v: 1, parts: ['known', 'knownAt'] },
  // When each word still known was first known (2026-12-14; knownAt is when it was last asked). A section of
  // its own, not a new version of `known`, which an older app would hold instead of merging.
  knownSince: { v: 1, parts: ['knownSince'] },
  // Vocabulary's answers by meaning (2026-12-21, the user: "marking words as known by Thai spelling alone is wrong
  // and must be remedied"; หลัง known as "back" had its classifier known too). A card's key -> { k: 1 known or 0
  // not, at: when }, for a spelling with more than one card. A section of its own, so an older app still merges
  // `known` (which stays, by spelling: 1 if any meaning is known) and holds this for a newer one. reconcileKnown.
  knownCards: { v: 1, parts: ['knownCards'] },
  lists: { v: 1, parts: ['lists', 'storyLists', 'clfLists', 'listsGone', 'phraseListsMoved'] },
  // Your own lists of letters (2026-12-16): a section of its own, as knownSince is, so an older app still merges `lists`.
  letters: { v: 1, parts: ['alphaLists'] },
  // Folders your lists are in (2027-01-01); which one is on the list itself (`folder`, `foldered`). Its own section, as letters is.
  folders: { v: 1, parts: ['folders', 'foldersGone'] },
  days: { v: 1, parts: ['daily', 'dailyOthers'] },
  stories: { v: 1, parts: ['storiesRead', 'storyPractice', 'storyChoices'] },
  choices: { v: 1, parts: ['wordChoices', 'phraseChoices', 'trySets', 'tryDone', 'reviewWords'] },
  settings: { v: 1, parts: ['settings', 'settingsMigrations'] },
  // The Typing section (2026-12-09): each key's answers, each stage's best, the rounds' speed.
  typing: { v: 1, parts: ['typing'] },
};
const DEVICE_PARTS = new Set(['prefs', 'held']);
const MAPPED = new Set(Object.values(SECTIONS).flatMap((s) => s.parts));
const DAY_LIMIT = 400; // as app.js dayLog
const THIS_DEVICE = '@this'; // a schema 1 file's days: the loading device's own

const isObj = (x) => x != null && typeof x === 'object' && !Array.isArray(x);
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

// ---------- cards: what a key is, and where it is now ----------

// What the merge needs to know about this version's cards, from the decks and data/card-history.json.
// isPhrase is app.js's (a phrase's key goes in a phrase list).
// senses is app.js's knownSenses: a spelling's cards where it has more than one, for reconcileKnown.
export function makeContext({ decks, history = {}, deviceId, deviceName = '', app = '', isPhrase = () => false, settingsMigrations = [], now = Date.now(), senses = () => null }) {
  const cards = new Map();
  const byThai = new Map();
  for (const d of decks) {
    for (const c of d.cards || []) {
      const key = `${c.thai}::${c.english}`;
      if (!cards.has(key)) {
        cards.set(key, { thai: c.thai, english: c.english, ...(c.translit ? { translit: c.translit } : {}), topics: [] });
        (byThai.get(c.thai) || byThai.set(c.thai, []).get(c.thai)).push(key);
      }
      cards.get(key).topics.push(d.id);
    }
  }
  return { cards, byThai, history, deviceId, deviceName, app, isPhrase, settingsMigrations: new Set(settingsMigrations), now, senses };
}

// A saved key's card in this version: { key, how } with how 'same', 'moved' (the history, or the
// file's own description of the card), 'removed' (the history says so) or 'unknown' (kept as it is).
export function resolveKey(key, desc, ctx) {
  if (key.startsWith('abc:') || ctx.cards.has(key)) return { key, how: 'same' };
  let k = key;
  const seen = new Set();
  while (ctx.history[k] && !seen.has(k)) {
    seen.add(k);
    k = ctx.history[k].to;
    if (k == null) return { key, how: 'removed' };
  }
  if (k !== key && ctx.cards.has(k)) return { key: k, how: 'moved' };
  // A key renamed in a version whose history this one hasn't got (a newer file): the card it describes.
  if (desc?.thai) {
    const same = ctx.byThai.get(desc.thai) || [];
    const match = same.filter((x) => {
      const c = ctx.cards.get(x);
      return c.english === desc.english || (desc.translit && c.translit === desc.translit);
    });
    const near = same.filter((x) => (desc.topics || []).some((t) => ctx.cards.get(x).topics.includes(t)));
    const pick = match.length === 1 ? match : same.length === 1 && near.length === 1 ? near : [];
    if (pick.length === 1) return { key: pick[0], how: 'moved' };
  }
  return { key, how: 'unknown' };
}

// ---------- writing ----------

// The day logs, this device's and the others' merged in (store.dailyOthers, by device id): what
// Progress shows. Each device's counters stay apart in the store, so a file loaded twice can't count
// a day twice (docs/backup.md: a G-counter).
export function combinedDaily(store) {
  const others = Object.values(store.dailyOthers || {});
  if (!others.length) return store.daily || {};
  const out = clone(store.daily || {});
  for (const log of others) for (const [day, d] of Object.entries(log)) out[day] = addCounters(out[day] || {}, d);
  return out;
}
function addCounters(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (typeof v === 'number') out[k] = (typeof out[k] === 'number' ? out[k] : 0) + v;
    else if (isObj(v)) out[k] = addCounters(isObj(out[k]) ? out[k] : {}, v);
    else if (!(k in out)) out[k] = v;
  }
  return out;
}

export function exportFrom(store, ctx) {
  const sections = {};
  const keysUsed = new Set();
  const noteKey = (k) => { if (typeof k === 'string' && k.includes('::')) keysUsed.add(k); };
  for (const [name, { v, parts }] of Object.entries(SECTIONS)) {
    const body = {};
    for (const p of parts) if (store[p] !== undefined) body[p] = clone(store[p]);
    if (name === 'days') {
      // This device's log under its own id, beside the others'.
      body.byDevice = { ...clone(store.dailyOthers || {}), ...(store.daily ? { [ctx.deviceId]: clone(store.daily) } : {}) };
      delete body.daily;
      delete body.dailyOthers;
    }
    sections[name] = { v, ...body };
  }
  const extra = {};
  for (const [p, val] of Object.entries(store)) if (!MAPPED.has(p) && !DEVICE_PARTS.has(p)) extra[p] = clone(val);
  if (Object.keys(extra).length) sections.extra = { v: 1, parts: extra };
  // Every card key referred to, described, so a version that's renamed it can still find it.
  Object.keys(store.items || {}).forEach((k) => noteKey(k.split('##')[0]));
  for (const l of store.lists || []) (l.words || []).forEach(noteKey);
  Object.keys(store.reviewWords || {}).forEach(noteKey);
  Object.keys(store.wordChoices || {}).forEach(noteKey);
  Object.keys(store.phraseChoices || {}).forEach(noteKey);
  Object.keys(store.knownCards || {}).forEach(noteKey);
  for (const t of Object.values(store.trySets || {})) (t.keys || []).forEach(noteKey);
  const cards = {};
  for (const k of [...keysUsed].sort()) {
    const c = ctx.cards.get(k) || store.held?.cards?.[k];
    if (c) cards[k] = clone(c);
  }
  sections.cards = { v: 1, cards };
  // What this version couldn't read when it was loaded, out again as it came.
  if (store.held?.sections && Object.keys(store.held.sections).length) sections.held = { v: 1, sections: clone(store.held.sections) };
  return {
    format: BACKUP_FORMAT,
    schema: SCHEMA,
    readable_by: READABLE_BY,
    app: ctx.app,
    exported: new Date(ctx.now).toISOString(),
    device: { id: ctx.deviceId, name: ctx.deviceName },
    about: 'A Learn Thai backup: Settings → App → Backup → Load from a file. Sections are independent, each with its own version; a reader keeps the ones it does not understand.',
    sections,
  };
}

// ---------- reading ----------

// A file's text to { ok, file, sections, notes } or { ok: false, why }. Upgrades any schema there's
// been to this one's sections. A newer file is read too: what's newer is held, not refused.
export function readFile(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, why: 'not JSON' };
  }
  if (!isObj(file) || file.format !== BACKUP_FORMAT) return { ok: false, why: 'not a backup' };
  const notes = [];
  let sections;
  const schema = file.schema ?? file.version ?? 1;
  if (schema === 1) {
    if (!isObj(file.data)) return { ok: false, why: 'no data' };
    sections = fromV1(file.data);
  } else {
    if (!isObj(file.sections)) return { ok: false, why: 'no sections' };
    sections = clone(file.sections);
    if ((file.readable_by ?? schema) > SCHEMA) notes.push('newer');
  }
  // A section's upgrades, oldest first (none yet: every section is at 1). A section newer than this
  // version knows, or one it doesn't know, is held.
  const held = {};
  for (const [name, sec] of Object.entries(sections)) {
    if (name === 'cards' || name === 'held') continue;
    const known = SECTIONS[name] || (name === 'extra' ? { v: 1 } : null);
    if (!known || !isObj(sec) || (sec.v ?? 1) > known.v) {
      held[name] = sec;
      delete sections[name];
    }
  }
  // What the device that wrote it was itself holding: ours to read if this version knows it, else held on.
  for (const [name, sec] of Object.entries(isObj(sections.held?.sections) ? sections.held.sections : {})) {
    const own = sections[name] && Object.keys(sections[name]).some((k) => k !== 'v'); // one written empty isn't in the way
    if (canRelease(name, sec) && !own) sections[name] = sec;
    else held[name] = sec;
  }
  delete sections.held;
  return { ok: true, file, sections, held, notes };
}

// Whether a held section can be merged now: one this version knows, at a version it reads. Not knownSince, which
// only means something beside its file's `known`.
const canRelease = (name, sec) => isObj(sec) && !!SECTIONS[name] && name !== 'knownSince' && (sec.v ?? 1) <= SECTIONS[name].v;

// The store with every held section this version can now read merged in and no longer held, or null if there's
// none (2026-12-16). The app asks at each start, so a part loaded before an update comes alive after it.
export function releaseHeld(store, ctx) {
  const all = store.held?.sections || {};
  const names = Object.keys(all).filter((n) => canRelease(n, all[n]));
  if (!names.length) return null;
  const read = { sections: Object.fromEntries(names.map((n) => [n, clone(all[n])])), held: {} };
  const out = mergeInto(store, read, ctx).store;
  for (const n of names) delete out.held.sections[n];
  if (!Object.keys(out.held.sections).length) delete out.held.sections;
  if (!Object.keys(out.held).length) delete out.held;
  return out;
}

// Schema 1 (2026-10-07 to 2026-12-03): { format, version: 1, exported, data } with `data` the raw
// store. Its parts into sections; anything else into `extra`. A file from before the lists
// (2026-10-20) has only the old Cards words (reviewWords): they become My words, as migrateLists does.
function fromV1(raw) {
  const data = clone(raw);
  if (!data.lists && isObj(data.reviewWords)) {
    const words = Object.keys(data.reviewWords).sort((a, b) => data.reviewWords[a] - data.reviewWords[b]);
    data.lists = words.length ? [{ id: `v1-${words.length}-${words[0]}`, name: 'My words', words }] : [];
  }
  const sections = {};
  for (const [name, { parts }] of Object.entries(SECTIONS)) {
    const body = {};
    for (const p of parts) if (data[p] !== undefined) body[p] = data[p];
    if (name === 'days') {
      // Whose days they were isn't known. Most were this device's own (one device was all there was),
      // so they merge into its log by the larger count: loading one twice, or one already in this
      // device's log, adds nothing. Days studied on two devices count the busier one's.
      body.byDevice = isObj(data.daily) ? { [THIS_DEVICE]: data.daily } : {};
      delete body.daily;
    }
    sections[name] = { v: 1, ...body };
  }
  const extra = {};
  for (const [p, val] of Object.entries(data)) if (!MAPPED.has(p) && !DEVICE_PARTS.has(p)) extra[p] = val;
  if (Object.keys(extra).length) sections.extra = { v: 1, parts: extra };
  sections.cards = { v: 1, cards: {} };
  return sections;
}

// ---------- merging ----------

// The Typing section's part (2026-12-09): { keys: { ch: { n, ok, r, at } }, stages: { id: { done, best,
// rounds, at } }, rounds: [{ at, stage, cpm, acc, words }] }. Each key the copy answered later (a tie,
// the one with more answers, then either: they're the same); each stage first done the earlier, the
// best and the rest the larger; the rounds together, by when, the last TYPING_ROUNDS. Fields it doesn't
// know are kept, as everywhere.
const TYPING_ROUNDS = 100; // as app.js
function mergeTyping(mine, theirs) {
  const out = isObj(mine) ? clone(mine) : {};
  for (const [k, v] of Object.entries(theirs)) if (!(k in out)) out[k] = clone(v);
  const keys = isObj(out.keys) ? out.keys : (out.keys = {});
  for (const [ch, k] of Object.entries(isObj(theirs.keys) ? theirs.keys : {})) {
    if (!isObj(k)) continue;
    const h = keys[ch];
    if (!isObj(h) || (k.at || 0) > (h.at || 0) || ((k.at || 0) === (h.at || 0) && (k.n || 0) > (h.n || 0))) keys[ch] = clone(k);
  }
  const stages = isObj(out.stages) ? out.stages : (out.stages = {});
  for (const [id, st] of Object.entries(isObj(theirs.stages) ? theirs.stages : {})) {
    if (!isObj(st)) continue;
    const m = isObj(stages[id]) ? stages[id] : {};
    const merged = { ...clone(st), ...m };
    const done = [m.done, st.done].filter((t) => typeof t === 'number');
    if (done.length) merged.done = Math.min(...done);
    for (const f of ['best', 'rounds', 'at']) if (typeof m[f] === 'number' || typeof st[f] === 'number') merged[f] = Math.max(m[f] || 0, st[f] || 0);
    stages[id] = merged;
  }
  const byWhen = new Map();
  for (const rd of [...(Array.isArray(out.rounds) ? out.rounds : []), ...(Array.isArray(theirs.rounds) ? theirs.rounds : [])]) {
    if (isObj(rd)) byWhen.set(`${rd.at}:${rd.stage}`, byWhen.get(`${rd.at}:${rd.stage}`) || clone(rd));
  }
  out.rounds = [...byWhen.values()].sort((a, b) => (a.at || 0) - (b.at || 0) || String(a.stage).localeCompare(String(b.stage))).slice(-TYPING_ROUNDS);
  return out;
}

// The newer of two copies of one item: reviewed later, or on a tie answered more (app.js newerItem).
const newerItem = (a, b) => ((a.last || 0) - (b.last || 0) || (a.reps || 0) - (b.reps || 0)) > 0;

// Counters merged by device: each the larger, objects (nd, t) field by field.
function maxCounters(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (typeof v === 'number') out[k] = Math.max(typeof out[k] === 'number' ? out[k] : 0, v);
    else if (isObj(v)) out[k] = maxCounters(isObj(out[k]) ? out[k] : {}, v);
    else if (!(k in out)) out[k] = v;
  }
  return out;
}
function mergeDays(into, from) {
  for (const [day, d] of Object.entries(from || {})) into[day] = maxCounters(into[day] || {}, isObj(d) ? d : {});
  const keys = Object.keys(into).sort((a, b) => dayOrder(a) - dayOrder(b));
  for (const old of keys.slice(0, Math.max(0, keys.length - DAY_LIMIT))) delete into[old];
  return into;
}
const dayOrder = (k) => { const [y, m, d] = k.split('-').map(Number); return (y * 12 + m) * 31 + d; };

// A list's last change: made, renamed, or a word in or out (app.js stampList).
const listChanged = (l) => Math.max(l.changed || 0, ...Object.values(l.at || {}), ...Object.values(l.gone || {}), 0);

// Two copies of one list (by id): a member is in if its last add is later than its last removal
// (an entry without an add time counts as added at 0); the name is the later-named one's; the order
// is this device's, then the file's new ones.
function mergeList(mine, theirs, field, mapKey) {
  const out = { ...theirs, ...mine };
  const latest = (a = {}, b = {}) => {
    const t = {};
    for (const [k, v] of Object.entries(b)) { const m = mapKey(k); t[m] = Math.max(t[m] || 0, v); }
    for (const [k, v] of Object.entries(a)) t[k] = Math.max(t[k] || 0, v);
    return t;
  };
  const at = latest(mine.at, theirs.at);
  const gone = latest(mine.gone, theirs.gone);
  const order = [...new Set([...(mine[field] || []), ...(theirs[field] || []).map(mapKey)])];
  // In on either side, and not taken out since it was last put in.
  out[field] = order.filter((k) => !(k in gone) || (at[k] || 0) > gone[k]);
  if (Object.keys(at).length) out.at = at; else delete out.at;
  if (Object.keys(gone).length) out.gone = gone; else delete out.gone;
  if ((theirs.named || 0) > (mine.named || 0)) { out.name = theirs.name; out.named = theirs.named; }
  // The folder it's in, or none: whichever was chosen later (app/list-folders.js).
  const place = (theirs.foldered || 0) > (mine.foldered || 0) ? theirs : mine;
  for (const k of ['folder', 'foldered']) if (place[k]) out[k] = place[k]; else delete out[k];
  out.changed = Math.max(mine.changed || 0, theirs.changed || 0);
  if (!out.changed) delete out.changed;
  return out;
}
function mergeLists(mine = [], theirs = [], field, mapKey, goneLists, report, label) {
  const out = mine.map((l) => ({ ...l }));
  for (const t of theirs) {
    const i = out.findIndex((l) => l.id === t.id);
    if (i < 0) {
      if (goneLists[t.id] && goneLists[t.id] >= listChanged(t)) continue; // deleted here after its last change there
      out.push({ ...t, [field]: [...new Set((t[field] || []).map(mapKey))] });
      report[label].added++;
    } else {
      const before = out[i][field]?.length || 0;
      out[i] = mergeList(out[i], t, field, mapKey);
      if ((out[i][field]?.length || 0) !== before) report[label].changed++;
    }
  }
  // A list deleted (here or in the file) after its last change.
  return out.filter((l) => !(goneLists[l.id] && goneLists[l.id] >= listChanged(l)));
}

// Merges a read file's sections into a copy of the store: { store, report }. mode 'replace' empties the
// store first (keeping the device's own prefs and id). takeSettings copies the file's settings over
// this device's.
export function mergeInto(storeIn, read, ctx, { mode = 'merge', takeSettings = mode === 'replace' } = {}) {
  const store = mode === 'replace' ? { prefs: clone(storeIn.prefs || {}) } : clone(storeIn);
  const s = read.sections;
  const desc = s.cards?.cards || {};
  const report = {
    items: { newer: 0, older: 0, added: 0, same: 0, moved: 0, held: 0 },
    known: { added: 0, newer: 0 }, days: 0,
    words: { added: 0, changed: 0 }, stories: { added: 0, changed: 0 }, clfs: { added: 0, changed: 0 }, letters: { added: 0, changed: 0 },
    held: Object.keys(read.held || {}), settings: false,
  };
  const heldCards = {};
  const place = (key) => {
    const r = resolveKey(key, desc[key], ctx);
    if (r.how === 'moved') report.items.moved++;
    if (r.how === 'removed' || r.how === 'unknown') { if (desc[key]) heldCards[key] = desc[key]; }
    return r;
  };
  const mapKey = (k) => (typeof k === 'string' && k.includes('::') ? place(k).key : k);

  // Progress.
  const items = (store.items ||= {});
  for (const [itemKey, it] of Object.entries(s.progress?.items || {})) {
    if (!isObj(it)) continue;
    const [key, dir] = itemKey.split('##');
    const r = place(key);
    const to = `${r.key}##${dir}`;
    if (r.how === 'removed' || r.how === 'unknown') report.items.held++;
    const have = items[to];
    if (!have) { items[to] = clone(it); if (r.how !== 'removed' && r.how !== 'unknown') report.items.added++; }
    else if (newerItem(it, have)) { items[to] = clone(it); report.items.newer++; }
    else if (newerItem(have, it)) report.items.older++;
    else report.items.same++;
  }

  // Vocabulary's answers: per word, the later.
  const known = (store.known ||= {});
  const knownAt = (store.knownAt ||= {});
  for (const [w, v] of Object.entries(s.known?.known || {})) {
    const t = s.known.knownAt?.[w] || 0;
    const [mineAt, mineSince, both] = [knownAt[w], store.knownSince?.[w], known[w] === 1 && v === 1];
    if (!(w in known)) { known[w] = v; if (t) knownAt[w] = t; report.known.added++; }
    else if (t > (knownAt[w] || 0)) { if (known[w] !== v) report.known.newer++; known[w] = v; knownAt[w] = t; }
    // First known: the earlier where both know it, else the kept answer's own.
    const theirSince = s.knownSince?.knownSince?.[w];
    const took = knownAt[w] !== mineAt || mineAt === undefined;
    const since = known[w] !== 1 ? 0 : both ? Math.min(...[mineSince || mineAt, theirSince || t].filter(Boolean)) : took ? theirSince : mineSince;
    if (since && since < (knownAt[w] || 0)) (store.knownSince ||= {})[w] = since;
    else delete store.knownSince?.[w];
  }

  // The same by meaning (2026-12-21): per card, the later; on a tie, the Yes. Then the two made to agree.
  if (isObj(s.knownCards?.knownCards)) {
    const mine = (store.knownCards ||= {});
    for (const [key, e] of Object.entries(s.knownCards.knownCards)) {
      if (!isObj(e)) continue;
      const r = resolveKey(key, desc[key], ctx);
      if ((r.how === 'removed' || r.how === 'unknown') && desc[key]) heldCards[key] = desc[key];
      const have = mine[r.key];
      if (!isObj(have) || (e.at || 0) > (have.at || 0) || ((e.at || 0) === (have.at || 0) && (e.k || 0) > (have.k || 0))) mine[r.key] = clone(e);
    }
  }
  reconcileKnown(store, ctx.senses);

  // Lists.
  const goneLists = { ...(s.lists?.listsGone || {}) };
  for (const [id, t] of Object.entries(store.listsGone || {})) goneLists[id] = Math.max(goneLists[id] || 0, t);
  if (Object.keys(goneLists).length) store.listsGone = goneLists;
  let theirWordLists = clone(s.lists?.lists || []);
  if (s.lists && !s.lists.phraseListsMoved && theirWordLists.length) {
    // A file from before phrase lists (2026-11-22): its phrases out of its word lists, as
    // migratePhraseLists does, into this device's My phrases or a new one.
    const moved = [];
    for (const l of theirWordLists) {
      if (l.kind === 'phrases') continue;
      l.words = (l.words || []).filter((k) => (ctx.isPhrase(mapKey(k)) ? (moved.push(k), false) : true));
    }
    if (moved.length) {
      const mine = (store.lists || []).find((l) => l.kind === 'phrases' && l.name === 'My phrases');
      theirWordLists.push({ id: mine?.id || `phrases-${moved[0]}`, name: 'My phrases', words: moved, kind: 'phrases' });
    }
  }
  store.lists = mergeLists(store.lists, theirWordLists, 'words', mapKey, goneLists, report, 'words');
  store.storyLists = mergeLists(store.storyLists, s.lists?.storyLists, 'stories', (k) => k, goneLists, report, 'stories');
  store.clfLists = mergeLists(store.clfLists, s.lists?.clfLists, 'clfs', (k) => k, goneLists, report, 'clfs');
  store.alphaLists = mergeLists(store.alphaLists, s.letters?.alphaLists, 'letters', (k) => k, goneLists, report, 'letters');
  if (!store.alphaLists.length && !storeIn.alphaLists && !s.letters?.alphaLists) delete store.alphaLists;
  for (const p of ['storyLists', 'clfLists']) if (!store[p].length && !storeIn[p] && !s.lists?.[p]) delete store[p];
  if (s.lists?.phraseListsMoved || storeIn.phraseListsMoved) store.phraseListsMoved = 1;

  // Folders: both devices', the later name; one deleted after its last change stays deleted, and its lists are then in none.
  const foldersGone = { ...(s.folders?.foldersGone || {}) };
  for (const [id, t] of Object.entries(store.foldersGone || {})) foldersGone[id] = Math.max(foldersGone[id] || 0, t);
  if (Object.keys(foldersGone).length) store.foldersGone = foldersGone;
  if (store.folders || s.folders?.folders) {
    const byId = new Map((store.folders || []).map((f) => [f.id, f]));
    for (const f of s.folders?.folders || []) {
      const mine = byId.get(f.id);
      if (!mine) byId.set(f.id, clone(f));
      else if ((f.changed || 0) > (mine.changed || 0)) byId.set(f.id, { ...mine, ...clone(f) });
    }
    store.folders = [...byId.values()].filter((f) => !(foldersGone[f.id] >= (f.changed || 0)));
  }

  // Days: by device.
  for (const [d, log] of Object.entries(s.days?.byDevice || {})) {
    if (!isObj(log)) continue;
    const dev = d === THIS_DEVICE ? ctx.deviceId : d;
    const before = JSON.stringify(dev === ctx.deviceId ? store.daily : store.dailyOthers?.[dev]);
    if (dev === ctx.deviceId) store.daily = mergeDays(store.daily || {}, log);
    else mergeDays(((store.dailyOthers ||= {})[dev] ||= {}), log);
    if (JSON.stringify(dev === ctx.deviceId ? store.daily : store.dailyOthers[dev]) !== before) report.days++;
  }

  // Stories: per story, the later.
  const later = (into, from) => { for (const [k, t] of Object.entries(from || {})) if (typeof t === 'number' && t > (into[k] || 0)) into[k] = t; return into; };
  if (s.stories?.storiesRead) store.storiesRead = later(store.storiesRead || {}, s.stories.storiesRead);
  for (const [kind, runs] of Object.entries(s.stories?.storyPractice || {})) {
    const mine = ((store.storyPractice ||= {})[kind] ||= {});
    for (const [id, run] of Object.entries(runs || {})) if (!mine[id] || (run?.at || 0) > (mine[id].at || 0)) mine[id] = clone(run);
  }
  // Choices (sorted or not, Try next): the file's where this device has none; Try next's day, the later.
  const union = (into, from, keyed) => { for (const [k, v] of Object.entries(from || {})) { const m = keyed ? mapKey(k) : k; if (!(m in into)) into[m] = clone(v); } return into; };
  if (s.stories?.storyChoices) store.storyChoices = union(store.storyChoices || {}, s.stories.storyChoices);
  if (s.choices?.wordChoices) store.wordChoices = union(store.wordChoices || {}, s.choices.wordChoices, true);
  if (s.choices?.phraseChoices) store.phraseChoices = union(store.phraseChoices || {}, s.choices.phraseChoices, true);
  if (s.choices?.trySets) {
    store.trySets ||= {};
    for (const [n, set] of Object.entries(s.choices.trySets)) if (!store.trySets[n]) store.trySets[n] = { ...clone(set), keys: (set.keys || []).map(mapKey) };
  }
  if (s.choices?.tryDone) store.tryDone = later(store.tryDone || {}, s.choices.tryDone);
  if (s.choices?.reviewWords) {
    const words = (store.reviewWords ||= {});
    for (const [k, at] of Object.entries(s.choices.reviewWords)) { const m = mapKey(k); words[m] = Math.min(at, words[m] ?? at); }
  }

  // Typing: each key the later answered (mergeTyping).
  if (isObj(s.typing?.typing)) store.typing = mergeTyping(store.typing, s.typing.typing);

  // Settings: this device's own unless asked. Taken, the file's settings migrations come with them
  // (so the ones it hasn't had run on the next start), and this store's other migrations stay.
  if (takeSettings && s.settings) {
    store.settings = clone(s.settings.settings || {});
    const theirs = new Set(s.settings.settingsMigrations || []);
    const mine = (storeIn.settingsMigrations || []).filter((m) => !ctx.settingsMigrations.has(m));
    store.settingsMigrations = [...new Set([...mine, ...[...theirs].filter((m) => ctx.settingsMigrations.has(m) || !mine.includes(m))])];
    report.settings = true;
  } else if (mode === 'replace') {
    store.settings = clone(storeIn.settings || {});
    store.settingsMigrations = clone(storeIn.settingsMigrations || []);
  }

  // Parts this version has no section for: the file's where this device has none.
  for (const [p, val] of Object.entries(s.extra?.parts || {})) if (!(p in store) && !DEVICE_PARTS.has(p)) store[p] = clone(val);

  // Kept for later: what this version couldn't read, and the descriptions of cards it couldn't place.
  const held = clone(storeIn.held || {});
  if (Object.keys(read.held || {}).length) held.sections = { ...(held.sections || {}), ...clone(read.held) };
  if (Object.keys(heldCards).length) held.cards = { ...(held.cards || {}), ...heldCards };
  if (Object.keys(held).length) store.held = held;
  return { store, report };
}

// Vocabulary's answers by spelling (known, knownAt) and by meaning (knownCards) made to agree (2026-12-21), for
// each spelling with more than one card. `senses(thai)` is app.js's knownSenses: null for a spelling with one card
// or none (its answer by spelling is all there is), else { keys: its cards' keys, mains: the one Most used leads
// with for it, every one where it isn't in Most used, or null while that list hasn't come }.
// - An answer by spelling later than every answer by meaning, or with none, was given before 2026-12-21 or in an
//   older app since. Which meaning was on screen wasn't kept, so it becomes the mains' answer at its own time
//   (the user's call: หลัง known is "back / behind / after", not the classifier too). With mains null it waits.
// - Then the spelling's answer is what its meanings give: known if any is, asked when the last of them was. An
//   older app reads that, as it always has.
// Changes the store in place; true if anything changed. Twice is once, and so is either order of two files:
// an answer by spelling counts as its mains' answers at its time, and each card keeps its latest.
export function reconcileKnown(store, senses) {
  if (typeof senses !== 'function') return false;
  const cards = isObj(store.knownCards) ? store.knownCards : {};
  const known = isObj(store.known) ? store.known : {};
  const knownAt = isObj(store.knownAt) ? store.knownAt : {};
  const thais = new Set([...Object.keys(known), ...Object.keys(cards).map((k) => k.split('::')[0])]);
  let changed = false;
  for (const thai of thais) {
    const s = senses(thai);
    if (!s) continue;
    const answered = () => s.keys.filter((k) => isObj(cards[k]));
    const lastAt = () => Math.max(0, ...answered().map((k) => cards[k].at || 0));
    if (thai in known && (!answered().length || (knownAt[thai] || 0) > lastAt())) {
      if (!s.mains) continue;
      for (const k of s.mains) cards[k] = { k: known[thai] === 1 ? 1 : 0, at: knownAt[thai] || 0 };
      changed = true;
    }
    if (!answered().length) continue;
    const any = answered().some((k) => cards[k].k === 1) ? 1 : 0;
    const at = lastAt();
    if (known[thai] === any && (knownAt[thai] || 0) === at) continue;
    if (!(any === 1 && known[thai] === 1)) delete store.knownSince?.[thai]; // no longer known, or known only now
    known[thai] = any;
    if (at) knownAt[thai] = at; else delete knownAt[thai];
    changed = true;
  }
  if (changed) Object.assign(store, { known, knownAt, knownCards: cards });
  return changed;
}

// What a store holds, in a line: for the preview and the golden files' checks.
export function countStore(store) {
  return {
    items: Object.keys(store.items || {}).length,
    known: Object.values(store.known || {}).filter((v) => v === 1).length,
    lists: (store.lists || []).length + (store.storyLists || []).length + (store.clfLists || []).length + (store.alphaLists || []).length,
    days: Object.keys(combinedDaily(store)).length,
  };
}
