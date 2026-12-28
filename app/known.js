// The words you know, by meaning, and the most used words.
import * as Backup from '../backup.js';
import { cardKey } from './data.js';
import { isNickname, isPhrase, isScaleNote } from './dictionary.js';
import { renderProgress } from './progress.js';
import { deckOfId, resolveScope } from './scopes.js';
import { setupPending } from './setup.js';
import { state } from './state.js';
import { loadStore, saveStore } from './store.js';
import { countedThings, isClfCard } from './vocab-lists.js';
import { storyCheckSrc, VOCAB_STORY_WORDS } from './vocab-stories.js';
import { knownCheckSrc, markKnown, renderVocab, VOCAB_CHECK_KNOWN } from './vocab.js';

// ---------- Vocabulary (2026-11-14) ----------
// The user's request: a count of the words you know. You go through a list a word at a time, most used
// first (or a topic, a group or a list of yours), its sound playing, and answer "do you know this
// word?" with No or Yes. The English shows too (the user's call: "we can trust our users").
// - An answer is kept per Thai word, not per card (store.known: Thai -> 1 known, 0 not; store.knownAt
//   when, for going through again), so ไป counts
//   once however many topics have it, and a list skips the words answered in another. A word with two
//   meanings (ผม "I" and "hair") was one answer till 2026-12-21: now each card of such a spelling has its own
//   (Known by meaning, below), and store.known says whether any of them is known.
// - "Most used" is data/frequency.json (tools/frequency.py): the words with a card, in the subtitle
//   list's order, but not slang or swearing (vocabSlangOnly). Slang & Swearing was a list of its own
//   on the page till 2026-11-26; now it's a category like any other, from ＋ Another topic or list.
// - The count is of words; phrases (isPhrase) are counted apart.
export const VOCAB_MOST_USED = 'most-used';
export const VOCAB_BANDS = [100, 500, 1000, 2000];
export const VOCAB_PRELOAD = 8; // the next words' clips fetched ahead
// The topics and lists gone through, on the page after Most used, in a tree by category: all of them
// since 2026-11-30 (the last 6 till then, older ones falling off; vocabTree).

export let vocabFreq = null;    // { words, ranks } once fetched (loadVocabFreq), on the first visit
let vocabFreqLoad = null;
let scriptSpellings = null; // Thai only a piece of the script has (isScriptSpelling), built with it
let vocabByThai = null;  // Thai -> { cards: [{ card, decks }], phrase }, built once (vocabIndex)

export const knownMap = () => loadStore().known || {};

// ---------- Known by meaning (2026-12-21) ----------
// The user: หลัง came up as the classifier for houses "marked as a known word. I do not know this word as such. I
// know the same spelling as 'back'", then "marking words as known by Thai spelling alone is wrong and must be
// remedied". Of 8,980 spellings, 493 have more than one card (215 of the 1,000 most used; 171 a classifier beside
// an ordinary word). What was agreed:
// - An answer is for one card: a word's dialog its card; a topic's list that topic's card; Most used the card it
//   leads with (vocabWordCard's), not the other meanings under it: หลัง there has the classifier as its second
//   line, which is how a Yes meant for "back" came to cover it. Kept per card for such a spelling:
//   store.knownCards, a card's key -> { k: 1 or 0, at }.
// - A card is known when every meaning in its gloss is in one you've said you know: Yes to "back / behind / after"
//   covers "back", "after" and "behind / after"; Yes to "back" covers none of them; neither is the classifier. Its
//   own No stands unless a later Yes covers it.
// - store.known, knownAt and knownSince stay, by spelling: known if any meaning is (backup.js reconcileKnown). The
//   count of words known, the charts and Phrases from your words (a phrase lists its words by spelling) read that,
//   as does an older app given a newer backup.
// - An answer from before this, or from an older app, is by spelling: it goes to the card Most used leads with for
//   the word, or to every card of a spelling not in Most used (reconcileKnown, at each start and after a load).
//   Until that has run for a spelling (Most used's list not fetched), its cards all read its answer, as before.
let mostUsedWords = null;
export const multiCard = (thai) => (vocabIndex().get(thai)?.cards.length || 0) > 1;
export function knownSenses(thai) {
  if (!multiCard(thai)) return null;
  const keys = vocabIndex().get(thai).cards.map((x) => cardKey(x.card));
  if (!vocabFreq) return { keys, mains: null };
  mostUsedWords ||= new Set(vocabFreq.words);
  return { keys, mains: mostUsedWords.has(thai) ? [cardKey(vocabWordCard(thai).card)] : keys };
}
// At each start once Most used's list has come, and after a file or a sync is merged in (backup.js does it there).
export function reconcileKnownNow() {
  const store = loadStore();
  if (!Backup.reconcileKnown(store, knownSenses)) return;
  saveStore(store);
  if (state.view === 'vocab') renderVocab();
  else if (state.view === 'home' && !setupPending()) renderProgress();
}

// The answers as they stand, read by card: card(c) is 1, 0 or undefined (not answered); cardAt(c) when.
export function knownLook(store = loadStore()) {
  const known = store.known || {};
  const at = store.knownAt || {};
  const byThai = new Map(); // Thai -> its cards' answers, each with its gloss's meanings
  for (const [key, e] of Object.entries(store.knownCards || {})) {
    const i = key.indexOf('::');
    if (i < 0 || !e) continue;
    const thai = key.slice(0, i);
    (byThai.get(thai) || byThai.set(thai, []).get(thai)).push({ key, k: e.k, at: e.at || 0, parts: glossParts(key.slice(i + 2)) });
  }
  const split = (thai) => byThai.has(thai) && multiCard(thai);
  const card = (c) => {
    if (!split(c.thai)) return known[c.thai];
    const list = byThai.get(c.thai);
    const own = list.find((x) => x.key === cardKey(c));
    if (own?.k === 1) return 1;
    const have = new Set(list.filter((x) => x.k === 1 && (!own || x.at > own.at)).flatMap((x) => x.parts));
    if (glossParts(c.english).every((m) => have.has(m))) return 1;
    if (own) return 0;
    const led = list.find((x) => x.at < LEADS_CHANGED_AT && ledBefore(x.key, c));
    return led && cardKey(vocabWordCard(c.thai).card) === cardKey(c) ? led.k : undefined;
  };
  const cardAt = (c) => {
    if (!split(c.thai)) return at[c.thai];
    const list = byThai.get(c.thai);
    return (list.find((x) => x.key === cardKey(c)) || { at: Math.max(...list.map((x) => x.at)) }).at;
  };
  return { known, at, split, card, cardAt };
}

// A list's words read as it shows them (src.shown): Thai -> 1 or 0, and -> when, for what goes by a word
// (vocabProgress, a pass, the run). หลัง in Classifiers is the classifier's answer, in Body Parts the back's.
export function knownView(src, look = knownLook()) {
  const known = {};
  const at = {};
  for (const w of src.words) {
    const c = look.split(w) && src.shown(w)?.card;
    const [k, t] = c ? [look.card(c), look.cardAt(c)] : [look.known[w], look.at[w]];
    if (k !== undefined) known[w] = k;
    if (t !== undefined) at[w] = t;
  }
  return { known, at };
}

// An answer kept for cards of one spelling: per card where the spelling has several, else by spelling (markKnown).
export function markCards(store, thai, cards, yes, now = Date.now()) {
  const s = knownSenses(thai);
  if (!s || !cards.length) return markKnown(store, thai, yes, now);
  // An answer by spelling not yet given to its meanings (Most used's list hasn't come): to them all, as it's counted till now.
  Backup.reconcileKnown(store, (t) => (t === thai ? { keys: s.keys, mains: s.mains || s.keys } : null));
  const entries = (store.knownCards ||= {});
  for (const c of cards) entries[cardKey(c)] = { k: yes ? 1 : 0, at: now };
  return markKnown(store, thai, s.keys.some((k) => entries[k]?.k === 1), now);
}

export function loadVocabFreq() {
  vocabFreqLoad ||= fetch('data/frequency.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`frequency.json: ${res.status}`))))
    .then((data) => { vocabFreq = data; })
    .catch(() => { vocabFreqLoad = null; }); // tried again on the next visit
  return vocabFreqLoad;
}

// A piece of the script, or a lesson on it, not a word (2026-12-28, the user: "are numerals and letters included in
// vocab? … I think I've seen vowels in fading words"): a Thai digit (๒๕), and a card only Thai Script's topics have
// (อี "ii", ก "g — chicken", ปลา "true cluster"), but for a word in its letter names and pairs (ระฆัง "bell"). Not in
// Vocabulary, nor in Fading words or Slipping words.
const SCRIPT_WORD_TOPIC = /^script-(letter-names|tone-pairs|sound-pairs)/;
const SCRIPT_WORDS = new Set(['ฟันทอง', 'ฮ่อ']); // words, though only Low Class's rhyme has them
const isDigits = (thai) => /^[๐-๙]/.test(thai);
const scriptPieceIn = (c, decks) => isDigits(c.thai)
  || (decks.length > 0 && !SCRIPT_WORDS.has(c.thai) && decks.every((d) => d.category === 'Thai Script') && !decks.every((d) => SCRIPT_WORD_TOPIC.test(d.id)));
export const isScriptPiece = (c) => !!c.alpha || scriptPieceIn(c, (state.cardIndex.get(cardKey(c))?.deckIds || []).map(deckOfId).filter((d) => d && !d.passage));
// A spelling no word has: an answer to it isn't a word known.
export const isScriptSpelling = (thai) => { vocabIndex(); return scriptSpellings.has(thai); };

export function vocabIndex() {
  if (vocabByThai) return vocabByThai;
  vocabByThai = new Map();
  const seen = new Map(); // cardKey -> its entry: one a card, with every topic it's in
  for (const d of state.decks) {
    if (d.passage) continue;
    for (const c of d.cards) {
      if (c.alpha) continue;
      const key = cardKey(c);
      if (seen.has(key)) {
        seen.get(key).decks.push(d);
        continue;
      }
      let e = vocabByThai.get(c.thai);
      if (!e) vocabByThai.set(c.thai, (e = { cards: [], phrase: isPhrase(c) }));
      const entry = { card: c, decks: [d] };
      seen.set(key, entry);
      e.cards.push(entry);
    }
  }
  scriptSpellings = new Set();
  for (const [thai, e] of vocabByThai) {
    const words = e.cards.filter((x) => !scriptPieceIn(x.card, x.decks));
    if (words.length) e.cards = words;
    else {
      vocabByThai.delete(thai);
      scriptSpellings.add(thai);
    }
  }
  // Only in topics of phrases is a phrase too (13 isPhrase misses, as พูดช้าๆ): its dialog can mark it known
  // since 2026-12-14, and it isn't to count as a word.
  for (const e of vocabByThai.values()) if (!e.phrase && e.cards.every((x) => x.decks.every((d) => d.phrases))) e.phrase = true;
  return vocabByThai;
}

// A word as Most used shows it: Top 500 Spoken Words' card first (its gloss gives the word's main
// senses), else the card in the most topics, a classifier after an ordinary word (2026-12-28); then its other meanings, three at most, one that adds
// nothing left out (ที่'s "at", till it was merged, 2026-12-28). A card is ranked by every topic it's in: by its first alone, มี showed
// Music's "mi (E)", as its "to have" was first in a Thai Script topic (the user's report, 2026-11-14).
// A card only in Thai Script glosses a spelling rule ("said high, though spelt rising"), and one only in
// a dialect's topics isn't the standard word the list counts (Southern ยัง "to have"): a last resort.
export const VOCAB_ASIDE = new Set(['Thai Script', 'Southern Thai', 'Isan Thai', 'Northern Thai']);
const scriptOnly = ({ decks }) => decks.every((d) => VOCAB_ASIDE.has(d.category));
// Slang and swearing aren't in Most used (the user's call, 2026-11-26: "slang and swearing should not
// be in the vocabulary section by default… Users can still add it"): a word whose cards are all in
// Slang & Swearing is left out (172 of 5,131: แม่ง at 976, เหี้ย at 2,269), and a slang card's meaning
// isn't shown beside a word's others. A card in another topic too is a standard word's.
const vocabSlangOnly = ({ decks }) => decks.every((d) => d.category === 'Slang & Swearing');
// Nor people's nicknames, nor the notes of the scale (the user's OK, 2026-12-28): นก led with "Nok (nickname)", its
// "bird" second, and มี had "mi (E)" under "to have". A word that's only one of these (โอ๊ต "Oat") isn't in Most used;
// a run through their own topics still has them.
const vocabNameOnly = ({ card }) => isNickname(card) || isScaleNote(card);
export const vocabLeftOut = (e) => e.cards.every((x) => vocabSlangOnly(x) || vocabNameOnly(x));
// Till then a Yes to นก in Most used was kept on its nickname's card: it's read as the word's (knownLook). So is one
// to a classifier that counts the thing itself, which led till the same day (กล่อง "(classifier) boxes" before "box",
// vocabWordCard); เชือก's elephants aren't its rope, so that's asked again.
const LEADS_CHANGED_AT = Date.UTC(2026, 11, 29);
function ledBefore(key, c) {
  const was = { english: key.slice(key.indexOf('::') + 2) };
  if (isNickname(was)) return true;
  if (!isClfCard(was) || isClfCard(c)) return false;
  const [first] = [...vocabIndex().get(c.thai).cards].sort((a, b) => top(b) - top(a) || scriptOnly(a) - scriptOnly(b) || b.decks.length - a.decks.length);
  if (!isClfCard(first.card)) return false; // its ordinary word led already (วัน "day")
  const things = countedThings(was);
  return countedThings(c).some((m) => things.includes(m));
}
// A gloss's senses, to tell one that adds nothing: นาย's "Mr" is in "you… / boss / Mr.", and ของ's
// "of / belonging to" in "of, belonging to / thing" (both cut, 2026-12-28; some part-overlaps are left).
const top = ({ decks }) => decks.some((d) => d.group === 'Top 500 Spoken Words');
export const glossParts = (english) => english.toLowerCase().split(/\s*[\/,;]\s*/).map((m) => m.replace(/[.:]+$/, '').trim()).filter(Boolean);
export function vocabWordCard(thai) {
  const e = vocabIndex().get(thai);
  if (!e) return null;
  // frequency.json's `lead`: the everyday sense's card, added beside a rarer one that was all Most used
  // had to show (2026-12-03, the review of the first 5,000: ประธาน "president", not "subject (grammar)").
  const lead = vocabFreq?.lead?.[thai];
  const first = ({ card }) => card.english === lead;
  const cards = e.cards.filter((x) => !vocabSlangOnly(x) && !vocabNameOnly(x));
  const sorted = [...(cards.length ? cards : e.cards)].sort((a, b) => first(b) - first(a) || top(b) - top(a) || scriptOnly(a) - scriptOnly(b) || isClfCard(a.card) - isClfCard(b.card) || b.decks.length - a.decks.length);
  const meanings = [];
  const parts = new Set();
  for (const entry of sorted) {
    const { card } = entry;
    if (meanings.length === 3 || (scriptOnly(entry) && meanings.length)) break;
    const its = glossParts(card.english);
    if (its.every((m) => parts.has(m))) continue;
    its.forEach((m) => parts.add(m));
    meanings.push(card.english);
  }
  return { card: sorted[0].card, meanings };
}

// What a run goes through: its name, its words in order, and how each is shown. A topic's words show
// that topic's card (ฉัน in Monks is "to eat (of a monk)"); Most used's every meaning (vocabWordCard).
// Topics of phrases (`phrases: true` in decks.json: Small Talk, Sentence Patterns, Idioms…) are left
// out, a group's or category's too (the user's call, 2026-11-14): they're sayings, not vocabulary.
export function vocabSource(id) {
  if (id === VOCAB_CHECK_KNOWN) return knownCheckSrc; // Try next's Check words you know: its own 20
  if (id === VOCAB_STORY_WORDS) return storyCheckSrc; // Check new words (checkStoryWords): its words fixed when it began
  if (id === VOCAB_MOST_USED) {
    if (!vocabFreq) return null;
    const index = vocabIndex();
    return { id, name: 'Most used words', words: vocabFreq.words.filter((w) => index.has(w) && !vocabLeftOut(index.get(w))), shown: vocabWordCard };
  }
  const scope = resolveScope(id);
  if (!scope || scope.kind === 'all') return null;
  const cards = scope.kind === 'list' ? scope.cards : scope.decks.filter((d) => !d.phrases).flatMap((d) => d.cards); // a list has no topics
  const byThai = new Map();
  for (const c of cards) if (!c.alpha && !isScriptPiece(c) && !byThai.has(c.thai)) byThai.set(c.thai, c);
  return { id, name: scope.name, words: [...byThai.keys()], shown: (thai) => ({ card: byThai.get(thai), meanings: [byThai.get(thai).english] }) };
}

export function vocabProgress(words, known = knownMap()) {
  let yes = 0;
  let answered = 0;
  for (const w of words) {
    const k = known[w];
    if (k === undefined) continue;
    answered += 1;
    if (k === 1) yes += 1;
  }
  return { yes, answered, total: words.length };
}

// Every answer, wherever it was given: the words and phrases known.
export function vocabTotals() {
  const index = vocabIndex();
  let words = 0;
  let phrases = 0;
  let answered = 0;
  for (const [thai, k] of Object.entries(knownMap())) {
    if (isScriptSpelling(thai)) continue;
    answered += 1;
    if (k !== 1) continue;
    if (index.get(thai)?.phrase) phrases += 1;
    else words += 1;
  }
  return { words, phrases, answered };
}
