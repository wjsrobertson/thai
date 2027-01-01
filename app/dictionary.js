// The Dictionary.
import { letterStep } from '../spell.js';
import { cardKey } from './data.js';
import { loadVocabFreq, vocabFreq } from './known.js';
import { targetWords } from './lists.js';
import { wordSearch } from './search.js';
import { els, state } from './state.js';
import { getSettings, setPreferences } from './store.js';
import { fmtCount } from './ui.js';
import { phraseSuggested } from './vocab-lists.js';
import { isPhraseCard } from './word-dialog.js';
import { COL_META, wordlistColumns, wordRow } from './wordlist.js';

// ---------- Dictionary (2026-10-12, the user's idea; an experiment) ----------

// Every word and phrase in the topics (not Thai Script's spelling examples, the stories' copies, or
// classifiers that count themselves; phrases since 2026-11-27), one row per card key, in Thai dictionary order (Intl.Collator
// 'th' files เ แ โ ใ ไ words under their
// consonant: เกิด under ก). The way in is a ก–ฮ grid with a search box above: a letter lists its
// words, and the search (wordSearch, as the topic picker's) lists its matches, both in a table like
// the Topics page's (wordRow), with its word dialog and buttons.
const DICT_LETTERS = 'กขฃคฅฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ';
const DICT_SHOWN = 200; // search matches listed
export let dictEntries = null;  // [card + { key, first }], sorted
let dictKeys = null;     // their keys, for wordSearch's filter

// The letter a word files under: its first consonant, past a leading vowel; ฤ and ฦ under ร and ล.
function dictLetterOf(thai) {
  const ch = thai.replace(/^[เแโใไ]/, '')[0];
  return ch === 'ฤ' ? 'ร' : ch === 'ฦ' ? 'ล' : ch;
}

// A guess at a phrase: a card that lists its words (`words`, from the story builder), or is written
// with a space (ขอ … หน่อย, เร็ว ๆ นี้); a doubled word (จริง ๆ) stays a word, and compounds
// (ข้าวเหนียว, ห้องน้ำ) have no `words`. Vocabulary goes by it. The Dictionary did too (words only,
// the user's call, 2026-10-12) till 2026-11-27, when it took phrases in, by the app's own rule
// (isPhraseCard: a card in a topic of phrases).
export function isPhrase(c) {
  return c.words?.length > 1 || /\s/.test(c.thai.replace(/\s+ๆ/g, 'ๆ'));
}

// Classifiers that count the word itself are left out (the user's call, 2026-10-27): ชาม's
// "(classifier) bowls" sat under "bowl" and added little. Those counting other things (คัน: cars,
// ตัว: animals) stay. A list, not a rule on the glosses, which would also catch ใบ, ต้น and รูป.
const DICT_SELF_CLASSIFIERS = new Set(('กระป๋อง กล่อง ขบวน คน จาน ชั่วโมง ชาม ชุด ตอน ถุง บท ปี ผล วง วัน '
  + 'ห้อง เครื่อง เพลง แห่ง ไร่ งาน ตารางวา').split(' ')); // the last three, land measures (2026-12-28)
function isSelfClassifier(c) {
  return DICT_SELF_CLASSIFIERS.has(c.thai) && c.english.startsWith('(classifier)');
}

// The notes of the scale, "la (A)", are left out too (the user's call, 2026-12-28): ลา, มี and ที are common words, and
// their notes sat among those meanings. Still in their topic (Notes, Scales & Chords).
export const isScaleNote = (c) => /^(do|re|mi|fa|sol|la|ti) \([A-G]\)$/.test(c.english);

// Three more kinds left out, still in their topics (the user's picks, 2026-12-28): people's nicknames (นก "Nok" beside
// "bird"); a drill's fill-ins (7 am, the 21st, two rooms), as Vocabulary goes by (phraseSuggested), but for a few that
// are entries of their own; and numbers made of others (14, 30, 200), not the odd ones (11, 20, 21) or the units.
export const isNickname = (c) => /\(nickname[;,)]/.test(c.english);
// Anyone's name on a card: those, and มาลี "Malee (a woman's name)". In a story it's who it's about, not a word to learn (wordKnown).
export const isPersonName = (c) => isNickname(c) || /\(a (wo)?man's name\)/.test(c.english);
const DICT_KEPT_FILL_INS = new Set(['ไม่ใช่', 'สองยาม', 'บ่ายโมง']);
const isFillIn = (d, c) => !phraseSuggested(d, c) && !DICT_KEPT_FILL_INS.has(c.thai);
const DICT_MADE_NUMBERS = new Set(('สิบสอง สิบสี่ สิบห้า สิบเก้า ยี่สิบห้า สามสิบ สี่สิบ ห้าสิบ หกสิบ เจ็ดสิบ แปดสิบ เก้าสิบ เก้าสิบเก้า '
  + 'หนึ่งร้อย ร้อยเอ็ด สองร้อย ห้าร้อย สองพัน สองพันห้าร้อย สิบล้าน').split(' '));
const isMadeNumber = (c) => DICT_MADE_NUMBERS.has(c.thai) && /^(\d[\d,]* — |fourteen$)/.test(c.english);
// Sentences that are there to show a pattern ("I got bitten by a dog"), too (the user's OK, the same day), but for those
// said as they are; one in another topic as well is in from there. Vocabulary still suggests them.
const DICT_EXAMPLE_TOPICS = new Set(['pronouns-in-practice', 'grammar-patterns-time', 'grammar-patterns-can-must', 'grammar-patterns-make-let-get', 'grammar-patterns-linking']);
const DICT_KEPT_EXAMPLES = new Set(['เสร็จแล้ว', 'ฟังไม่ทัน', 'ฟังไม่รู้เรื่อง', 'ต้องไปแล้ว', 'อย่าลืมนะ', 'ลองดูสิ', 'ไม่เข้าใจ', 'อร่อยจังเลย', 'ยิ่งเร็วยิ่งดี', 'เหมือนแต่ไม่เหมือน']);
const isExample = (d, c) => DICT_EXAMPLE_TOPICS.has(d.id) && !DICT_KEPT_EXAMPLES.has(c.thai);
const dictLeavesOut = (d, c) => isExample(d, c) || isSelfClassifier(c) || isScaleNote(c) || isNickname(c) || isFillIn(d, c) || isMadeNumber(c);

export function buildDictionary() {
  if (dictEntries) return;
  const seen = new Map();
  for (const d of state.decks) {
    if (d.passage || d.category === 'Thai Script') continue;
    for (const c of d.cards) {
      const key = cardKey(c);
      // Phrases too, mixed in (2026-11-27, the user's call: "all of them, mixed in. use the app's
      // definition"): a topic of phrases' cards, and the word topics' cards of several words (สีแดง,
      // สวัสดีครับ) the old rule had left out. A phrase's row opens the phrase dialog (wordRow).
      if (!seen.has(key) && /^[ก-ฮเ-ไฤฦ]/.test(c.thai) && !dictLeavesOut(d, c)) seen.set(key, { ...c, key, first: dictLetterOf(c.thai) });
    }
  }
  const thaiOrder = new Intl.Collator('th');
  dictEntries = [...seen.values()].sort((a, b) => thaiOrder.compare(a.thai, b.thai) || a.english.localeCompare(b.english));
  dictKeys = new Set(seen.keys());
}

// Whether it's in the Dictionary: word families leave out what it does (2026-12-31, the user's call: "sixty is not useful here").
export function inDictionary(key) {
  buildDictionary();
  return dictKeys.has(key);
}

// The English way in (2026-10-14, the user's design): A–Z, each letter's words English first. A word
// files under each of its meanings' headwords: "to have / there is" under H (have) and T (there is),
// "(classifier) leaves…" under L; "1,000 — thousand" under T.
let dictEnglish = null; // 'A'…'Z' -> [{ e: entry, head }], by headword
function englishHeads(english) {
  return english.split(/\s+\/\s+|;\s+/).map((alt) => {
    let h = alt.replace(/^\s*(\([^)]*\)\s*)+/, '').replace(/^[\s"'“‘…]+/, '');
    if (/^[\d,.]+\s+—\s+/.test(h)) h = h.replace(/^[\d,.]+\s+—\s+/, '');
    return h.replace(/^(to|a|an|the)\s+/i, '').trim();
  }).filter((h) => /^[a-z]/i.test(h.normalize('NFD')));
}
function buildEnglishIndex() {
  if (dictEnglish) return;
  buildDictionary();
  dictEnglish = new Map();
  for (const e of dictEntries) {
    const filed = new Set();
    for (const head of englishHeads(e.english)) {
      const letter = head.normalize('NFD')[0].toUpperCase();
      if (filed.has(letter)) continue; // once a letter, under its first meaning there
      filed.add(letter);
      if (!dictEnglish.has(letter)) dictEnglish.set(letter, []);
      dictEnglish.get(letter).push({ e, head });
    }
  }
  const order = new Intl.Collator('en', { sensitivity: 'base' });
  for (const list of dictEnglish.values()) list.sort((a, b) => order.compare(a.head, b.head) || order.compare(a.e.english, b.e.english));
}
const LATIN_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// "312 words · 20 phrases", or one of them alone: a letter's count, in its tooltip.
function dictCount(rows) {
  const p = rows.filter(isPhraseCard).length;
  const w = rows.length - p;
  const part = (n, noun) => `${fmtCount(n)} ${noun}${n === 1 ? '' : 's'}`;
  return !p ? part(w, 'word') : !w ? part(p, 'phrase') : `${part(w, 'word')} · ${part(p, 'phrase')}`;
}

export function renderDictionary() {
  buildDictionary();
  els.dictLangButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.dictLang === state.dictLang ? 'true' : 'false'));
  const q = state.dictQuery.trim();
  let rows = null;
  let heading = '';
  if (q) {
    if (!vocabFreq) loadVocabFreq().then(() => { if (vocabFreq && state.view === 'dictionary' && state.dictQuery.trim() === q) renderDictionary(); }); // the order goes by use
    const { hits, total } = wordSearch(q, { limit: DICT_SHOWN, keep: (w) => dictKeys.has(w.key) });
    const byKey = new Map(dictEntries.map((e) => [e.key, e]));
    rows = hits.map((h) => byKey.get(h.key));
    heading = total > hits.length ? `The first ${hits.length} of ${total} matches` : `${total} match${total === 1 ? '' : 'es'}`;
  } else if (state.dictLetter && state.dictLang === 'en') {
    buildEnglishIndex();
    rows = (dictEnglish.get(state.dictLetter) || []).map((x) => x.e);
    // No heading on a letter (2026-11-27, the user's call): "L · 457 words · 15 phrases" went; the
    // count's in the letter's tooltip. A search keeps its "12 matches".
    els.dictBack.textContent = '‹ All letters';
  } else if (state.dictLetter) {
    rows = dictEntries.filter((e) => e.first === state.dictLetter);
    els.dictBack.textContent = '‹ All letters';
  }
  els.dictGrid.hidden = !!rows;
  els.dictHead.hidden = !rows;
  els.dictBack.hidden = !!q; // a search's is the ✕ in its box (.search-clear; it was "✕ Clear search" here, which scrolled away)
  els.dictHeading.textContent = heading;
  els.dictEmpty.hidden = !(rows && !rows.length);
  els.dictEmpty.textContent = q ? `Nothing matches "${q}".` : 'No words yet.';
  els.dictTable.hidden = !rows?.length;
  if (!rows) {
    renderDictGrid();
    return;
  }
  els.dictTable.classList.toggle('show-spaces', !!getSettings().topicWordGaps);
  const cols = state.dictLang === 'en' ? ['english', 'thai', 'translit'] : wordlistColumns(); // English first, then Thai
  const head = document.createElement('tr');
  for (const key of cols) head.append(Object.assign(document.createElement('th'), { textContent: COL_META[key].label }));
  const audioTh = document.createElement('th');
  audioTh.setAttribute('aria-label', 'Audio');
  head.append(audioTh);
  els.dictTableHead.replaceChildren(head);
  const words = targetWords();
  const frag = document.createDocumentFragment();
  for (const c of rows) frag.append(wordRow(c, cols, words));
  els.dictTableBody.replaceChildren(frag);
}

// The 44 letters, just the letter on each (its name word and count went on 2026-10-12, the user's
// call; they're in its tooltip). A letter with no words is greyed out.
function renderDictGrid() {
  if (els.dictGrid.childElementCount && els.dictGrid.dataset.lang === state.dictLang) return; // drawn once a language: the words don't change while the app's open
  els.dictGrid.dataset.lang = state.dictLang;
  els.dictGrid.classList.toggle('latin', state.dictLang === 'en');
  if (state.dictLang === 'en') {
    buildEnglishIndex();
    els.dictGrid.replaceChildren(...[...LATIN_LETTERS].map((ch) => {
      const rows = (dictEnglish.get(ch) || []).map((x) => x.e);
      const n = rows.length;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dict-letter';
      b.disabled = !n;
      b.textContent = ch;
      b.title = `${ch}: ${dictCount(rows)}`;
      b.addEventListener('click', () => {
        state.dictLetter = ch;
        renderDictionary();
        window.scrollTo(0, 0);
      });
      return b;
    }));
    return;
  }
  const counts = new Map();
  for (const e of dictEntries) counts.set(e.first, (counts.get(e.first) || 0) + 1);
  const ofLetter = (ch) => dictEntries.filter((e) => e.first === ch);
  els.dictGrid.replaceChildren(...[...DICT_LETTERS].map((ch) => {
    const n = counts.get(ch) || 0;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dict-letter';
    b.disabled = !n;
    const name = (letterStep(ch)?.show || '').split(' ')[1] || '';
    b.lang = 'th';
    b.textContent = ch;
    b.title = n ? `${ch} ${name}: ${dictCount(ofLetter(ch))}` : `${ch} ${name}: no words (obsolete)`;
    b.addEventListener('click', () => {
      state.dictLetter = ch;
      renderDictionary();
      window.scrollTo(0, 0);
    });
    return b;
  }));
}

// The Dictionary's Thai | English: its own grid and order, starting from the grid.
export function setDictLang(lang) {
  if (lang === state.dictLang || !['th', 'en'].includes(lang)) return;
  state.dictLang = lang;
  state.dictLetter = null;
  setPreferences({ dictLang: lang });
  renderDictionary();
  window.scrollTo(0, 0);
}
