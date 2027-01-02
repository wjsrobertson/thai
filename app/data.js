// The topics, stories and recordings as loaded, the card index, and saved progress following a card whose key
// changed.
import { expandDecks } from '../decks.js';
import { goAlphaPage } from './alphabet-learn.js';
import { alphaSets, setAlphaSet } from './alphabet.js';
import { setView } from './nav.js';
import { itemKeyOf, splitItemKey } from './review.js';
import { deckOfId } from './scopes.js';
import { els, state } from './state.js';
import { getSettings, loadStore, saveStore, setPreferences, setSettings } from './store.js';
import { goStudyLearn } from './study-learn.js';
import { goTonePage } from './tones-page.js';

// Where card keys that have gone went (2026-12-03, docs/backup.md step 1; the user's call: saved
// progress and backups must survive any change, CLAUDE.md). A card's key is its Thai and English, and
// the English is edited often; data/card-history.json (tools/card_history.py, checked by
// audit_decks.py and the commit hook) records each old key's new one, or null for a card removed.
// Everything saved under an old key moves to the card's key now, on every start: a file loaded from
// an old backup is caught up the same way. It replaced the one-off CARD_RENAMES of 2026-10-13, whose
// 278 renames are the file's first entries; 61 more (renames from then until now) brought back what
// was saved under them.
export let cardHistory = {};
export async function loadCardHistory() {
  try {
    const res = await fetch('data/card-history.json', { cache: 'no-cache' });
    if (res.ok) cardHistory = await res.json();
  } catch {
    // none: nothing moves this time; the next start tries again
  }
}

// A key's card now: itself if it's not in the history; the end of its chain (a card renamed twice goes
// the whole way); null if the card was removed, or the chain ends at a card this version doesn't have.
function cardKeyNow(key) {
  const seen = new Set();
  let k = key;
  while (cardHistory[k] && !seen.has(k)) {
    seen.add(k);
    k = cardHistory[k].to;
    if (k == null) return null;
  }
  return state.cardIndex.has(k) ? k : null;
}

// The newer of two copies of one item: reviewed later, or on a tie answered more (docs/backup.md's
// merge rule, the same for two old keys merged into one card as for two devices later).
const newerItem = (a, b) => ((a.last || 0) - (b.last || 0) || (a.reps || 0) - (b.reps || 0)) > 0;

export function followCardHistory() {
  const store = loadStore();
  let changed = false;
  // A removed card's things stay under its old key, unused, in case it comes back.
  const moved = (key) => {
    if (!(key in cardHistory)) return key;
    const to = cardKeyNow(key);
    if (!to || to === key) return key;
    changed = true;
    return to;
  };
  const items = store.items || {};
  for (const [itemKey, it] of Object.entries(items)) {
    const [key, dir] = splitItemKey(itemKey);
    const to = moved(key);
    if (to === key) continue;
    const toItem = itemKeyOf(to, dir);
    if (!items[toItem] || newerItem(it, items[toItem])) items[toItem] = it;
    delete items[itemKey];
  }
  const words = store.reviewWords || {}; // the old Cards words (kept since the lists, migrateLists)
  for (const [key, at] of Object.entries(words)) {
    const to = moved(key);
    if (to === key) continue;
    words[to] = Math.min(at, words[to] ?? at);
    delete words[key];
  }
  const byCard = store.knownCards || {}; // Vocabulary's answers by meaning (2026-12-21): the later of two
  for (const [key, e] of Object.entries(byCard)) {
    const to = moved(key);
    if (to === key) continue;
    if (!byCard[to] || (e.at || 0) > (byCard[to].at || 0)) byCard[to] = e;
    delete byCard[key];
  }
  // Its answers by spelling (known, knownAt, knownSince), for a word respelt: ช้าๆ is ช้า ๆ since 2026-12-28, and till then
  // these stayed under a spelling no card has. The later of two answers; the first time known, of two Yeses.
  const known = store.known || {};
  const at = (store.knownAt ||= {});
  const since = (store.knownSince ||= {});
  let spelt = null; // the spellings cards have
  for (const key of Object.keys(cardHistory)) {
    const was = key.slice(0, key.indexOf('::'));
    if (!(was in known)) continue;
    const to = cardKeyNow(key);
    const thai = to && to.slice(0, to.indexOf('::'));
    spelt ||= new Set([...state.cardIndex.keys()].map((k) => k.slice(0, k.indexOf('::'))));
    if (!thai || spelt.has(was)) continue;
    const firsts = known[was] === 1 && known[thai] === 1 ? [since[was] || at[was], since[thai] || at[thai]].filter(Boolean) : [];
    if (!(thai in known) || (at[was] || 0) > (at[thai] || 0)) {
      known[thai] = known[was];
      for (const m of [at, since]) if (m[was]) m[thai] = m[was]; else delete m[thai];
    }
    if (firsts.length && Math.min(...firsts) < (at[thai] || 0)) since[thai] = Math.min(...firsts);
    for (const m of [known, at, since]) delete m[was];
    changed = true;
  }
  const keyList = (keys) => [...new Set(keys.map(moved))]; // in order, a merged card once
  for (const l of store.lists || []) l.words = keyList(l.words || []);
  for (const t of Object.values(store.trySets || {})) if (t.keys) t.keys = keyList(t.keys);
  for (const name of ['wordChoices', 'phraseChoices']) { // Vocabulary's sorted words and phrases
    const choices = store[name] || {};
    for (const [key, v] of Object.entries(choices)) {
      const to = moved(key);
      if (to === key) continue;
      if (!(to in choices)) choices[to] = v;
      delete choices[key];
    }
  }
  if (changed) saveStore(store);
}

// ---------- data loading ----------

// Topics a learner can leave out (2026-12-03, the user's call: some "may not want to see Swearing /
// Slang / Isan / Northern or other dialects"; Settings → Display → Topics, and the setup's Slang step).
// Left out as the decks load (shownDecks), so no page has them: the topic picker, Everything, the
// Dictionary, Vocabulary, Stories. A story goes too if it uses a word only a left-out topic has. Their
// progress and list entries stay saved (a list skips a card it can't find), back when they're ticked
// again. A change applies by a reload, as caches all over are built from the decks once.
export const TOPIC_GROUPS = [
  { id: 'swearing', name: 'Swearing and insults', is: (d) => d.category === 'Slang & Swearing' && d.group === 'Swearing & Insults' },
  { id: 'slang', name: 'Slang', is: (d) => d.category === 'Slang & Swearing' && d.group !== 'Swearing & Insults' },
  { id: 'isan', name: 'Isan (north-east)', is: (d) => d.category === 'Isan Thai' },
  { id: 'northern', name: 'Northern Thai', is: (d) => d.category === 'Northern Thai' },
  { id: 'southern', name: 'Southern Thai', is: (d) => d.category === 'Southern Thai' },
];
// Topics a section teaches, kept as its data but in no list of topics (2026-12-16, the user: "remove those 14 and
// add the links", once Alphabet and Tones did what their tiles had done). decks.json `section`: where it's taught
// (SECTION_LINKS). They're still in state.decks: the Alphabet's sets, Tones' pairs and the letters' saved answers
// come from them. Anything that lists topics, or opens one, asks listedTopic.
// The rest of Thai Script went the same way on 2026-12-21 (the user: "completely remove the Thai script section from
// the Topics", as the Alphabet, Tones and Words have it), so the category is in no list now. Eight of them could
// still be opened from their Learn page's button, for an hour: the user, "I don't really want links back to topics
// from Learn sections. Can we inline in Learn where useful and succinct?", so what they had that the lessons lacked
// is on the lessons, and no Learn page opens a section's topic.
export const listedTopic = (d) => !!d && !d.passage && !d.section;

// A topic's name under a heading that says its start already (2026-12-24, the user: on a phone every idioms topic read
// "Idioms & Proverbs: Words i…"; "strip out the 'Idioms & Proverbs...' from the titles so we can see what is in them"):
// Wisdom under Idioms & Proverbs, ลูก & นัก under Word Building. The start goes where it's the heading's own name, or all
// the heading's topics have it (Southern: under Southern Thai). `name` stays whole for everywhere with no heading: names
// must be unique, and Isan and Northern each have a Food. `by`: 'group', the picker's nearest heading (the category, for a
// topic in no group), or 'category', for a tree without groups.
const nameStart = (d) => (d.name.includes(': ') ? d.name.slice(0, d.name.indexOf(': ')) : '');
const headingKey = (d, by) => (by === 'category' ? d.category : `${d.category}::${d.group || ''}`);
let sharedStarts = null; // heading -> the start all its topics' names have, '' if they differ
export function nameUnder(d, by = 'group') {
  const start = d.passage ? '' : nameStart(d);
  if (!start) return d.name;
  if (!sharedStarts) {
    const topics = new Map();
    for (const t of allDecks.filter(listedTopic)) for (const key of [headingKey(t, 'group'), headingKey(t, 'category')]) topics.set(key, [...(topics.get(key) || []), t]);
    sharedStarts = new Map([...topics].map(([key, ts]) => [key, ts.length > 1 && ts.every((t) => nameStart(t) === nameStart(ts[0])) ? nameStart(ts[0]) : '']));
  }
  const said = start === d.category || (by === 'group' && start === d.group) || start === sharedStarts.get(headingKey(d, by));
  return said ? d.name.slice(start.length + 2) : d.name;
}
// The topic a card is named by, of the ids it's in: a listed one first, a story's only if there's no other.
export const topicIdOf = (ids = []) => ids.find((id) => listedTopic(deckOfId(id))) || ids.find((id) => !deckOfId(id)?.passage) || ids[0];
// The places that took over topics, for the links to them in the picker.
export const SECTION_LINKS = {
  'alphabet:consonants': ['Alphabet: Letters', 'The 44, in order'],
  'alphabet:vowels': ['Alphabet: Vowels', 'Short, long and combined'],
  'alphabet:symbols': ['Alphabet: Symbols', 'Tone marks, vowel marks and other signs'],
  'tones:learn': ['Tones: Learn', 'Letter classes, tone marks and the rules'],
  'tones:listen': ['Tones: Listen', 'Words that differ only in tone'],
  'alphabet:learn': ['Alphabet: Learn', 'Final sounds, odd spellings, word breaks and sound pairs'],
  'tones:read': ['Tones: Read', 'A word’s tone from its spelling'],
  'words:learn': ['Words: Learn', 'Where Thai words come from'],
};
export function openSectionLink(to) {
  const [section, at] = to.split(':');
  if (section === 'tones') return goTonePage(at || 'learn');
  if (section === 'words') return goStudyLearn('words');
  if (at === 'learn') return goAlphaPage('learn');
  setPreferences({ alphaPage: 'letters' });
  if (at) setAlphaSet(at);
  setView('alphabet');
}

export let allDecks = [];       // every topic and story, as loaded; state.decks is those shown
let topicsApplied = '';  // the hidden groups the decks were filtered by, to tell a change
export function useDecks(decks) {
  allDecks = decks;
  topicsApplied = [...(getSettings().hiddenTopics || [])].sort().join(',');
  state.decks = shownDecks(allDecks, getSettings().hiddenTopics || []);
}

function shownDecks(all, hidden) {
  const groups = TOPIC_GROUPS.filter((g) => hidden.includes(g.id));
  if (!groups.length) return all;
  const hiddenIds = new Set(all.filter((d) => !d.passage && groups.some((g) => g.is(d))).map((d) => d.id));
  const shownKeys = new Set();
  const hiddenKeys = new Set();
  for (const d of all) if (!d.passage) for (const c of d.cards) (hiddenIds.has(d.id) ? hiddenKeys : shownKeys).add(`${c.thai}::${c.english}`);
  const onlyHidden = (c) => { const k = `${c.thai}::${c.english}`; return hiddenKeys.has(k) && !shownKeys.has(k); };
  return all.filter((d) => !hiddenIds.has(d.id) && !(d.passage && d.cards.some(onlyHidden)));
}

// The hidden groups saved differ from those the decks were filtered by: reload to apply them.
export function applyTopicsIfChanged(message = 'Topics updated') {
  if ([...(getSettings().hiddenTopics || [])].sort().join(',') === topicsApplied) return false;
  try { sessionStorage.setItem('learnthai:toast', message); } catch { /* no toast then */ }
  location.reload();
  return true;
}

export function toggleHiddenTopic(id, shown) {
  const hidden = new Set(getSettings().hiddenTopics || []);
  if (shown) hidden.delete(id);
  else hidden.add(id);
  setSettings({ hiddenTopics: TOPIC_GROUPS.map((g) => g.id).filter((g) => hidden.has(g)) });
}

// Settings → Display → Topics: a box a group, ticked when shown.
export function renderTopicBoxes() {
  const hidden = getSettings().hiddenTopics || [];
  els.settingTopics.replaceChildren(...TOPIC_GROUPS.map((g) => {
    const label = Object.assign(document.createElement('label'), { className: 'topic-box' });
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !hidden.includes(g.id) });
    box.addEventListener('change', () => toggleHiddenTopic(g.id, box.checked));
    label.append(box, g.name);
    return label;
  }));
}

export async function loadDecks() {
  // Each data file asks the server whether it's changed (no-cache): a page not under the service worker
  // (a hard reload) otherwise got the browser's own copy, which Firefox keeps a while for a server that
  // gives no cache headers (2026-12-02, the user on localhost: 1.0.468's code with 29 November's
  // classifiers.json, so no classifiers in the word dialog). Under the worker its copy is used anyway.
  const res = await fetch('data/decks.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Failed to load decks: ${res.status}`);
  return expandDecks(await res.json()); // a story's cards are keys in the file
}

// Built by tools/gen_audio.py. If it's missing, everything just uses browser TTS.
export async function loadAudioManifest() {
  const files = { th: {}, en: {}, sp: {} };   // sp: spelling parts (tools/spelling.mjs); the rest (zh, km, ms…): origins' words
  try {
    const res = await fetch('data/audio/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return files;
    const m = await res.json();
    for (const lang of new Set([...Object.keys(files), ...Object.keys(m)])) files[lang] = m[lang]?.files || {};
  } catch {
    // fall through with empty maps
  }
  return files;
}

// What a card's Thai sound is filed under: its `say` when it has one (a letter, read by its name: ก
// is กอ ไก่), else its Thai. gen_audio keys both, so a plain card with the same Thai (ณ "at") keeps
// its own reading (2026-10-12).
export const cardSay = (card) => card.say || card.thai;

export function cardKey(card) {
  // The Alphabet's letters have their own progress (the user's call, 2026-10-14), apart from the
  // same letters' cards in Thai Script's topics: abc:ก.
  // A Tones fact card (toneFactDecks) is keyed by what it asks, not its example: abc:tf-rule:M-live.
  if (card.alpha) return card.alphaSet === 'consonants' ? `abc:${card.thai}` : `abc:${card.alphaSet}:${card.fact || card.thai}`;
  // Stable id per card; thai+english is unique enough for hand-curated decks.
  return `${card.thai}::${card.english}`;
}

// Deck mode's view of progress: each card with its item in the current direction.
export function mergeProgressIntoCards(deckCards) {
  const items = loadStore().items || {};
  return deckCards.map((c) => {
    const key = cardKey(c);
    const it = items[itemKeyOf(key, state.direction)];
    // dueAt 0 = never answered (always eligible).
    return { ...c, key, seen: it?.reps || 0, dueAt: it ? it.due : 0 };
  });
}

// cardKey -> { card, deckIds, note, lessonNotes }: Today's review works across all decks. `note` is an ordinary topic's,
// `lessonNotes` those for their own topic alone, each with its topic's id: Thai Script's practice decks' ("Falling tone. Compare
// เข่า (low) knee") and a card's with `noteHere` (Rhyme & Alliteration's "Doesn't rhyme with กัน"): cardNote keeps them apart.
export function buildCardIndex() {
  state.cardIndex = new Map();
  for (const d of state.decks) {
    for (const c of d.cards) {
      const key = cardKey(c);
      if (!state.cardIndex.has(key)) state.cardIndex.set(key, { card: c, deckIds: [] });
      const e = state.cardIndex.get(key);
      e.deckIds.push(d.id);
      if (!c.note || d.passage) continue; // a story's cards are its topics'
      if (d.category === 'Thai Script' || c.noteHere) (e.lessonNotes ||= new Map()).set(c.note, d.id);
      else e.note ||= c.note;
    }
  }
  for (const scope of Object.values(alphaSets)) for (const c of scope.cards) state.cardIndex.set(cardKey(c), { card: c, deckIds: [scope.id] });
}
