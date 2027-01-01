// The Alphabet: its sets, your lists of letters, the letters' tiles and lists, vowels.
import { consonantClass } from '../spell.js';
import { CLASS_NAMES, MARK_NAMES, toneBreakdown } from '../tones.js';
import { alphaPageNow, goAlphaPage, renderAlphaLearn } from './alphabet-learn.js';
import { showAlphaQuiz } from './alphabet-quiz.js';
import { sayingNow, speak, speakerPress } from './audio.js';
import { fitCardText, toneOfTranslit } from './cards.js';
import { cardKey, cardSay } from './data.js';
import { showLetterPop, showMarkPop, showVowelPop } from './letter-dialogs.js';
import { folderedRows, inFolderNamed, newListButtons } from './list-folders.js';
import { askListName, listCount, listGone, listNames, listOpened, newListId, openMoveWords, recentFirst, stampList, undoableDelete } from './lists.js';
import { sectionEngines } from './nav.js';
import { ofCount, ofTargetName, openMoveItems, openRemoveItems, openSort } from './one-by-one.js';
import { closeDeckPicker, ICON_MOVE, ICON_REMOVE, listRowTools, openDeckPicker } from './picker.js';
import { reloadFlashcards, renderDeckButton } from './scopes.js';
import { els, state } from './state.js';
import { getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { pauseReadStories } from './stories.js';
import { toneCurve } from './tone-view.js';
import {
  cap, confirmDialog, fmtCount, lineIcon, noteText, onLongPress, PAGE_ICONS, plural, popEl, SCROLL_BEHAVIOR, speakerIcon, toast,
} from './ui.js';
import { popEnter, popFrom, showWordModal, showWordPop } from './word-dialog.js';
import { COL_META, wordlistColumns } from './wordlist.js';
import { renderWrite, writeCard, writeItems } from './write.js';

// ---------- the Alphabet ----------

// The Alphabet (2026-10-14, the user's design): the 44 consonants in a grid like the Words page's,
// each opening a dialog (showLetterPop) with its picture, name, class and sound; and its own Browse,
// Recognition and Recall (its Cards page). The letters are Alphabet in Order's cards, with their
// own progress (cardKey: abc:ก) and their own place, mode and direction (useSection).
// The Alphabet's sets (2026-10-14, the user's call): the topic button picks one for both its pages.
// Each set's cards come from Thai Script topics, with their own progress (cardKey).
export const ALPHA_SETS = {
  consonants: { label: 'Consonants', topics: ['script-consonants-all'], desc: 'The 44 letters, each with a picture' },
  // Vowels Before a Final too (2026-11-10, the user's call: ั was on the page only inside อัว).
  vowels: { label: 'Vowels', topics: ['script-vowels', 'script-diphthongs', 'script-closed-vowels'], desc: 'The 30 vowels, and their shapes before a final' },
  // Symbols and Digits (2026-12-06, the user's call: ๆ "isn't in the alphabet section"). Symbols: Tone Marks
  // & Symbols' cards, the four tone marks too since 2026-12-14 (the user's call: Tones, the set that had
  // them, became a page of its own), not its ไม้เอก word card. Digits: Thai Numerals' cards written in
  // digits (not its ๐–๙ overview); the ten, then the numbers (renderGlyphGrid's sections).
  // The vowel marks and their names too since 2026-12-16 (the user: "Vowel Symbol Names -> add it to alphabet
  // symbols?"), their topic's cards; ◌็ and ◌ั, in both topics, once (buildAlphabet).
  symbols: { label: 'Symbols', topics: ['script-marks', 'script-vowel-names'], has: (c) => /^(◌.|.◌|[ๆฯอยว]|ฯลฯ)$/.test(c.thai),
    desc: 'The tone marks, the vowel marks and their names, and the other signs' },
  digits: { label: 'Digits', topics: ['numbers-thai-numerals'], has: (c) => /^[๐-๙]/.test(c.thai) && !/^[๐-๙] [๐-๙]/.test(c.thai),
    desc: 'Thai\'s own 0 to 9, and numbers written in them' },
};
// The tone words (the Alphabet's third set till 2026-12-14): a scope built as the sets' are, for Tones'
// Cards, and the words its quizzes ask (pickToneWord). Their cards are still keyed abc:tones:… (cardKey),
// so their progress came with them.
const TONES_SET = { label: 'Tones', topics: ['script-read-tone'] };
export const isVowelMark = (thai) => /^(◌[ะาิีืั็ํุู]|[เใไโ]◌|[อยว])$/.test(thai); // a mark vowels are written with, in Symbols
export const isToneMark = (thai) => /^[◌อ][่้๊๋]$/.test(thai); // a tone mark's card, or its Write item on the faint อ
// The sets drawn as plain tiles (renderGlyphGrid). Which can be written From memory: TRACE_ONLY_SETS.
export const GLYPH_SETS = new Set(['symbols', 'digits']);
// Every letter's picture (images/letters/, SVG; all 44 since 2026-10-14). A letter without one would show none.
const LETTER_PICS = {
  ก: 'chicken', ข: 'egg', ฃ: 'bottle', ค: 'buffalo', ฅ: 'person', ฆ: 'bell', ง: 'snake',
  จ: 'plate', ฉ: 'cymbals', ช: 'elephant', ซ: 'chain', ฌ: 'tree', ญ: 'woman', ฎ: 'headdress',
  ฏ: 'ox-goad', ฐ: 'pedestal', ฑ: 'montho', ฒ: 'old-man', ณ: 'novice-monk', ด: 'child',
  ต: 'turtle', ถ: 'bag', ท: 'soldier', ธ: 'flag', น: 'mouse', บ: 'leaf', ป: 'fish', ผ: 'bee',
  ฝ: 'lid', พ: 'tray', ฟ: 'tooth', ภ: 'junk', ม: 'horse', ย: 'giant', ร: 'boat', ล: 'monkey',
  ว: 'ring', ศ: 'pavilion', ษ: 'hermit', ส: 'tiger', ห: 'chest', ฬ: 'kite', อ: 'basin', ฮ: 'owl'
};
export const alphaSets = {}; // set -> a scope as resolveScope makes them, for the Cards engine (flashScope)
// Each set is one list again since 2026-12-16 (the user's call, with lists of your own there: "Make consonants just one
// list again ... Same for Vowels. User can create their own list if they want"). From 2026-11-30 Consonants had All and
// Common, and Vowels its grid's sections, as parts to pick.
// The rare consonants: ฃ ฅ obsolete, the rest under 0.05% of the letters in the app's Thai (ฌ ฒ ฑ ฏ ฆ ฬ
// ฎ, counted 2026-11-30); the next, ฐ and ฮ at 0.08% (รัฐบาล, ฮา), are kept. The common ones are the other 35.
export const RARE_CONSONANTS = new Set([...'ฃฅฌฒฑฏฆฬฎ']);
export let alphaCards = [];  // the consonants: their grid, and their dialog's same-sound and look-alike letters
// The set in use; with a list of your own in use (prefs.alphaSet 'list:<id>', alphaListNow), Consonants, which
// nothing should then show. Write asks writeSet, the set its item is from: a list mixes them.
export const alphaSetNow = () => (ALPHA_SETS[getPreferences().alphaSet] ? getPreferences().alphaSet : 'consonants');
export const alphaScope = () => {
  const list = alphaListNow();
  if (list) return alphaListScope(list);
  return alphaSets[alphaSetNow()];
};
export const tonesScope = () => { addToneDrill(); return alphaSets.tones; };
export const onAlphabet = () => state.view === 'alphabet' || state.section === 'alphabet';
export const onTones = () => state.view === 'tones' || state.section === 'tones'; // its pages, and its Cards on Flashcards
// The sections with cards of their own on Flashcards, not a kind's (Words, Phrases, Stories): the
// Alphabet's (2026-10-14), and Classifiers' (2026-11-29, the user's call: Flashcards "the same layout
// and features as Alphabet/Words/Phrases", its cards Words' Grammar → Classifiers cards, progress shared).
const OWN_SECTIONS = new Set(['alphabet', 'classifiers', 'tones', 'grammar']); // Tones' Cards since 2026-12-14
export const ownSection = (s = state.section) => OWN_SECTIONS.has(s);
export const SECTION_PREFS = { alphabet: ['alphaOrderMode', 'alphaDirection'], classifiers: ['clfOrderMode', 'clfDirection'], tones: ['toneOrderMode', 'toneDirection'], grammar: ['grammarOrderMode', 'grammarDirection'] };
// Tones' Cards are Browse and Recognition, one way (2026-12-14). Browse only for a few hours, while its
// cards were 2,000 words (the user: "type for example should not be there", "EN-TH in Tones/cards is
// pointless", "only keep browse"); Recognition came back with the decks of facts (toneFactDecks: things to
// know by heart are worth being tested on). No Recall or Type, and no direction switch (styles.css).
// Grammar's (2026-12-16) ask for a pattern: Browse, Recognition and Recall, one way; a pattern isn't a thing to type.
export const sectionHasMode = (section, mode) => (section === 'grammar' ? mode !== 'type' : section !== 'tones' || mode === 'practice' || mode === 'test');
export const sectionHasDirection = (section, direction) => !['tones', 'grammar'].includes(section) || direction === 'th-en';

export function buildAlphabet() {
  for (const [set, def] of Object.entries({ ...ALPHA_SETS, tones: TONES_SET })) {
    const cards = def.topics.flatMap((id) => state.decks.find((d) => d.id === id)?.cards || []).filter(def.has || (() => true))
      .filter((c, i, all) => all.findIndex((x) => x.thai === c.thai) === i)
      .map((c) => ({ ...c, alpha: true, alphaSet: set, pic: set === 'consonants' ? LETTER_PICS[c.thai] || null : null }));
    const id = `alphabet:${set}`;
    const deck = { id, name: def.label, cards };
    alphaSets[set] = { id, kind: 'alphabet', name: def.label, label: def.label, description: '', decks: [deck], cards, deckOf: new Map(cards.map((c) => [cardKey(c), deck])) };
  }
  alphaCards = alphaSets.consonants.cards;
}

// The Tones set's cards: Read the Tone's 25, then every one-syllable word in the topics whose tone
// follows the rules (tones.js; not the loanwords and the like in tone_exceptions.txt, which would
// teach the wrong rule), the most used first: about 1,700 (the user's call, 2026-10-14: 25 was far
// too few). Built the first time the set is used, not at startup: a toneBreakdown each.
let toneDrillAdded = false;
export function addToneDrill() {
  if (toneDrillAdded || !alphaSets.tones) return;
  toneDrillAdded = true;
  const scope = alphaSets.tones;
  const have = new Set(scope.cards.map((c) => c.thai));
  const scriptIds = new Set(state.decks.filter((d) => d.category === 'Thai Script').map((d) => d.id));
  const best = new Map(); // thai -> its most used card
  for (const { card, deckIds } of state.cardIndex.values()) {
    if (card.alpha || have.has(card.thai) || !/^[\u0E00-\u0E7F]+$/.test(card.thai) || /[\s-]/.test(card.translit || '')) continue;
    if (deckIds.every((id) => scriptIds.has(id))) continue; // Thai Script's spelling examples
    if ((best.get(card.thai)?.n || 0) >= deckIds.length) continue;
    best.set(card.thai, { card, n: deckIds.length });
  }
  const deck = scope.decks[0];
  for (const { card } of [...best.values()].sort((x, y) => y.n - x.n)) {
    const syl = toneBreakdown(card.thai, card.translit);
    if (syl?.length !== 1 || syl[0].exception) continue;
    const c = { thai: card.thai, translit: card.translit, english: `${syl[0].tone} tone — ${card.english}`, note: toneReason(syl[0]),
      ...(card.say ? { say: card.say } : {}), alpha: true, alphaSet: 'tones', pic: null };
    scope.cards.push(c); // also the deck's (the same array)
    scope.deckOf.set(cardKey(c), deck);
    state.cardIndex.set(cardKey(c), { card: c, deckIds: [scope.id] });
  }
  // The 25, in fives by tone, mixed among themselves, so they still come first, then the words. Browse's
  // order is the same each visit, so the mix and the rare third go by the card, not at random.
  const mix = (c) => [...c.thai].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7);
  const rare = (c) => mix(c) % 10 === 0;
  const tone = (c) => toneOfTranslit(c.translit);
  const first = spreadTones(scope.cards.slice(0, have.size).sort((x, y) => mix(x) * 7919 % 9973 - mix(y) * 7919 % 9973), { rare });
  const rest = spreadTones(scope.cards.slice(have.size), { rare, before: first.slice(-2).map(tone) });
  scope.cards.splice(0, scope.cards.length, ...first, ...rest); // in place: the deck's array too
}

// Tones' cards in an order that rarely says one tone three times running (2026-12-12, the user: "I went
// through about 5 mid tones and no others ... it should be unlikely to get 3+ but it might be possible on
// a rare occasion"; Read the Tone's 25 are in fives, mid first, and the words after fell as they came).
// `cards` stay in order but for a third of a tone in a row, which waits for the next card of another
// tone; one time in ten (`rare`) it's let through, so two alike don't give the third away. `before`:
// the tones just shown. With only one tone left, they come as they are.
export function spreadTones(cards, { tone = (c) => toneOfTranslit(c.translit), rare = () => Math.random() < 0.1, before = [] } = {}) {
  const left = cards.slice();
  const out = [];
  const tones = before.slice(-2);
  while (left.length) {
    const [a, b] = tones.slice(-2);
    let i = 0;
    if (b && a === b && tone(left[0]) === b && !rare(left[0])) i = Math.max(0, left.findIndex((c) => tone(c) !== b));
    const [c] = left.splice(i, 1);
    out.push(c);
    tones.push(tone(c));
  }
  return out;
}

// Why a syllable has its tone, from toneBreakdown's reading of it: "High class + ไม้โท: falling."
export function toneReason(s) {
  const cls = `${cap(CLASS_NAMES[s.cls])} class` + (s.clsWhy ? ` (${s.clsWhy})` : '');
  const how = s.mark ? ` + ${MARK_NAMES[s.mark]}` : s.column === 'live' ? ', live, no mark' : `, dead (${s.column === 'deadShort' ? 'short' : 'long'}), no mark`;
  return `${cls}${how}: ${s.tone}.`;
}

// ---- Your own lists of letters (2026-12-16) ----
// The user: "There is no way to make custom lists, as per words/phrases". Any mix of consonants, vowels, symbols and
// digits, used by Letters, Cards and Write as a set is. store.alphaLists, [{ id, name, letters: [card key…] }] (abc:ก,
// abc:vowels:อะ), stamped for merging as the other lists are (stampList; backup.js's `letters` section). Shown in the
// Alphabet's own order, the list last used first (recentFirst). The target (prefs.alphaTargetId) is where a bookmark puts a letter.
export const ALPHA_DEFAULT_LIST = 'My letters';
const getAlphaLists = () => (loadStore().alphaLists || []).map((l) => Object.assign(l, { letters: l.letters || [] }));
export const alphaListById = (id) => getAlphaLists().find((l) => l.id === id) || null;
export function alphaListNow() {
  const set = getPreferences().alphaSet || '';
  return set.startsWith('list:') ? alphaListById(set.slice(5)) : null;
}
export function alphaTarget() {
  const lists = getAlphaLists();
  return alphaListNow() || lists.find((l) => l.id === getPreferences().alphaTargetId) || lists[0] || null; // the list on show, first
}
export const setAlphaTarget = (id) => setPreferences({ alphaTargetId: id });
export const alphaListCards = (list, sets = Object.keys(ALPHA_SETS)) => {
  const has = new Set(list.letters);
  return sets.flatMap((s) => alphaSets[s].cards.filter((c) => has.has(cardKey(c))));
};
function alphaListScope(list) {
  const cards = alphaListCards(list);
  return { id: `alphabet:list:${list.id}`, kind: 'alphabet', name: list.name, label: list.name, description: '', decks: [], cards,
    deckOf: new Map(cards.map((c) => [cardKey(c), alphaSets[c.alphaSet].decks[0]])) };
}
export function createAlphaList(name, { target = true } = {}) {
  const store = loadStore();
  const list = { id: newListId(), name, letters: [], changed: Date.now() };
  (store.alphaLists ||= []).push(list);
  saveStore(store);
  if (target) setAlphaTarget(list.id);
  return list;
}
function changeAlphaList(id, change) {
  const store = loadStore();
  const list = (store.alphaLists ||= []).find((l) => l.id === id);
  if (!list) return null;
  list.letters ||= [];
  const before = [...list.letters];
  const name = list.name;
  change(list);
  stampList(list, 'letters', before, name);
  saveStore(store);
  alphaListsChanged();
  return list;
}
export const ALPHA_LISTS = {
  lists: () => recentFirst(getAlphaLists()), change: changeAlphaList, create: createAlphaList, setTarget: setAlphaTarget,
  key: 'letters', one: 'letter', many: 'letters', of: 'letters', also: 'Add new letters there too',
};
// After a change: the bookmarks; Cards made again when next opened; on the list's own page a letter taken out stays,
// faded, to put back (as a classifier's does).
function alphaListsChanged() {
  document.querySelectorAll('.alpha-save').forEach((b) => b.paint?.());
  const list = alphaListNow();
  if (list && state.section !== 'alphabet') delete sectionEngines.alphabet;
  if (state.view !== 'alphabet') return;
  renderDeckButton();
  renderAlphaActions();
  if (list) els.alphaList.querySelectorAll('.letter-tile').forEach((b) => b.classList.toggle('taken-out', !list.letters.includes(b.dataset.key)));
  if (list) els.alphaRows.querySelectorAll('tr[data-key]').forEach((tr) => tr.classList.toggle('row-removed', !list.letters.includes(tr.dataset.key))); // faded, its bookmark puts it back (as a Words list's)
}

// A letter's bookmark (its panel and its dialog), as a classifier's: filled in the target list, a dot in another.
export function alphaSaveButton(card) {
  const c = alphaSets[card.alphaSet]?.cards.find((x) => cardKey(x) === cardKey(card)) || card;
  const key = cardKey(c);
  const b = document.createElement('button');
  b.type = 'button';
  b.append(lineIcon('bookmark-icon', '0 0 24 24', PAGE_ICONS.mylist));
  b.paint = () => {
    const target = alphaTarget();
    const saved = !!target?.letters.includes(key);
    const others = saved ? [] : getAlphaLists().filter((l) => l.letters.includes(key));
    b.className = 'story-save alpha-save' + (saved ? ' saved' : others.length ? ' elsewhere' : '');
    b.title = saved ? `Remove ${c.thai} from '${target.name}'`
      : `Add ${c.thai} to '${target?.name || ALPHA_DEFAULT_LIST}'` + (others.length ? ` (it's in ${listNames(others)})` : '');
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(saved));
  };
  b.paint();
  b.addEventListener('click', () => toggleAlphaSaved(key, c.thai, !alphaTarget()?.letters.includes(key)));
  return b;
}
export function toggleAlphaSaved(key, thai, on) {
  const list = alphaTarget() || createAlphaList(ALPHA_DEFAULT_LIST);
  putAlpha(list.id, key, on);
  if (on) toast(`✓ Added ${thai} to '${list.name}'`, { tone: 'good', action: { label: 'Change', fn: () => openMoveWords([key], thai, list.id, ALPHA_LISTS) } });
  else toast(`Removed ${thai} from '${list.name}'`, { action: { label: 'Move', fn: () => openMoveWords([key], thai, null, ALPHA_LISTS) } });
}
export const putAlpha = (id, key, on) => changeAlphaList(id, (l) => {
  l.letters = l.letters.filter((k) => k !== key);
  if (on) l.letters.push(key);
});

async function renameAlphaList(id) {
  const list = alphaListById(id);
  const name = list && await askListName('Rename list', list.name, 'Save', 'Name, e.g. This week');
  if (!name || name === list.name) return;
  changeAlphaList(id, (l) => { l.name = name; });
  renderDeckButton();
}
async function deleteAlphaList(id, { ask = true } = {}) {
  const list = alphaListById(id);
  if (!list) return;
  const n = list.letters.length;
  const ok = !ask || await confirmDialog({
    title: `Delete '${list.name}'?`,
    message: n ? `Its ${plural(n, 'letter')} stay in the Alphabet, and your progress on them is kept.` : 'It has no letters.',
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  const deleted = undoableDelete('alphaLists', id, 'alphaTargetId');
  const showing = alphaListNow()?.id === id;
  const store = loadStore();
  store.alphaLists = (store.alphaLists || []).filter((l) => l.id !== id);
  listGone(store, id);
  saveStore(store);
  if (getPreferences().alphaTargetId === id) setAlphaTarget(recentFirst(store.alphaLists)[0]?.id || null);
  if (showing) setAlphaSet(alphaBaseSet());
  alphaListsChanged();
  deleted(() => {
    if (showing) setAlphaSet(`list:${id}`);
    alphaListsChanged();
  });
}

const alphaBaseSet = () => (ALPHA_SETS[getPreferences().alphaBase] ? getPreferences().alphaBase : 'consonants'); // the set last on

// The buttons over the letters, as Words' and Classifiers' (clfActions; 2026-12-16, the user's call, for a Choose letters
// of its own that ticked tiles: "which users will be familiar with from words"). A set's: Select into list and Add all to
// list, or All in list. A list's: Add letters, then with letters in it Move items and Remove items.
function renderAlphaActions() {
  const list = alphaListNow();
  const box = els.alphaActions;
  const button = (label, icon, title, fn) => {
    const b = popEl('button', 'ghost');
    b.type = 'button';
    b.title = title;
    b.append(typeof icon === 'string' ? lineIcon('page-icon list-action-icon', '0 0 24 24', icon) : icon, label);
    b.addEventListener('click', fn);
    return b;
  };
  const mark = (filled = false) => lineIcon('page-icon list-action-icon' + (filled ? ' filled' : ''), '0 0 24 24', PAGE_ICONS.mylist);
  const cards = alphaScope().cards;
  box.className = `list-actions ${list ? 'alpha-list-actions' : 'topic-actions'}${list && !cards.length ? ' only-add' : ''}`;
  if (list) {
    box.replaceChildren(addLettersButton(list), ...(cards.length ? [
      button('Move items', ICON_MOVE, 'Move letters to another list, one by one', () => openMoveItems('letters', list.id)),
      button('Remove items', ICON_REMOVE, 'Take letters out of the list, one by one', () => openRemoveItems('letters', list.id))] : []));
    return;
  }
  const target = alphaTarget();
  const out = () => { const have = new Set(alphaTarget()?.letters || []); return cards.filter((c) => !have.has(cardKey(c))); };
  if (target && !out().length) {
    box.replaceChildren(button('All in list', mark(true), `Remove them all from '${target.name}'`, () => removeAllAlpha(cards)));
    return;
  }
  box.replaceChildren(
    button('Select into list', mark(), `Go through them one by one, adding the ones you want to '${ofTargetName('letters')}'`, () => openSort('letters', out().map((c) => ({ card: c, letter: true })), { intoTarget: true })),
    button('Add all to list', mark(), `Add all to '${ofTargetName('letters')}'`, () => addAllAlpha(out)));
}
// An empty list's Cards and Write have it too.
function addLettersButton(list) {
  const b = popEl('button', 'ghost');
  b.type = 'button';
  b.title = 'Choose a set or list, then add its letters one by one';
  b.append(lineIcon('page-icon list-action-icon', '0 0 24 24', PAGE_ICONS.mylist), 'Add letters');
  b.addEventListener('click', () => openAddLetters(list.id));
  return b;
}
export function openAddLetters(id) {
  setAlphaTarget(id);
  openDeckPicker({ letters: true, addTo: id });
}
async function addAllAlpha(outOf) {
  const ok = await confirmDialog({
    change: { kind: 'letters', text: () => {
      const to = ofTargetName('letters');
      const n = outOf().length;
      return { title: `Add all to '${to}'?`, message: n ? `Add ${n === 1 ? 'this letter' : `these ${fmtCount(n)} letters`} to '${to}'?` : `They're all in '${to}' already.`, confirmLabel: n ? `Add ${fmtCount(n)}` : 'OK' };
    } },
  });
  const out = ok ? outOf().map(cardKey) : [];
  if (!out.length) return renderAlphaActions(); // another list may have been chosen meanwhile
  const list = alphaTarget() || createAlphaList(ALPHA_DEFAULT_LIST);
  changeAlphaList(list.id, (l) => { l.letters.push(...out.filter((k) => !l.letters.includes(k))); });
  toast(`✓ ${ofCount('letters', out.length)} added to '${list.name}'`, { tone: 'good' });
}
async function removeAllAlpha(cards) {
  const list = alphaTarget();
  if (!list) return;
  const ok = await confirmDialog({
    title: `Remove all from '${list.name}'?`,
    message: `Remove ${cards.length === 1 ? 'this letter' : `these ${fmtCount(cards.length)} letters`} from '${list.name}'?`,
    confirmLabel: `Remove ${fmtCount(cards.length)}`,
  });
  if (!ok) return;
  const out = new Set(cards.map(cardKey));
  changeAlphaList(list.id, (l) => { l.letters = l.letters.filter((k) => !out.has(k)); });
  toast(`Removed ${ofCount('letters', cards.length)} from '${list.name}'`);
}

// The set or list, chosen in the topic dialog (2026-12-16, the user's call: "more like the topic picker, with the app
// default groups on the left button and the user named lists on the right"): Alphabet | My Letters, as Classifiers' is.
// Its search keeps the sets with a letter that matches: its Thai, how it's said or what it is.
const alphaMatches = (c, q) => c.thai.includes(q) || [c.translit, c.english].some((s) => (s || '').toLowerCase().includes(q));
export function renderAlphaPicker() {
  const q = state.pickerFilter.trim().toLowerCase();
  const on = alphaListNow() ? null : alphaSetNow();
  const rows = Object.entries(ALPHA_SETS).map(([set, def]) => {
    const all = alphaSets[set].cards;
    const hits = q ? all.filter((c) => alphaMatches(c, q)) : all;
    if (!hits.length) return null;
    const b = popEl('button', `deck-row clf-set-row${!state.addTo && set === on ? ' current' : ''}`);
    b.type = 'button';
    const main = popEl('span', 'deck-row-main');
    main.append(popEl('span', 'deck-row-name', def.label), popEl('span', 'deck-row-desc', q ? hits.slice(0, 8).map((c) => c.thai).join(' ') + (hits.length > 8 ? '…' : '') : def.desc));
    b.append(main, popEl('span', 'deck-row-count', q ? `${hits.length} of ${all.length}` : `${all.length}`));
    b.addEventListener('click', () => pickAlphaSet(set));
    return b;
  }).filter(Boolean);
  els.deckPickerTree.replaceChildren(...(rows.length ? rows : [popEl('div', 'modal-empty', `Nothing matches "${state.pickerFilter.trim()}".`)]));
}
export function renderAlphaListsPane() {
  const q = state.pickerFilter.trim().toLowerCase();
  const adding = !!state.addTo;
  const on = alphaListNow()?.id;
  const lists = recentFirst(getAlphaLists()).filter((l) => (!adding || l.id !== state.addTo)
    && (!q || l.name.toLowerCase().includes(q) || inFolderNamed(l, 'letters', q) || alphaListCards(l).some((c) => alphaMatches(c, q))));
  const rows = folderedRows(lists, 'letters', (l) => {
    const b = popEl('button', `deck-row list-row${!adding && l.id === on ? ' current' : ''}`);
    b.type = 'button';
    const main = popEl('span', 'deck-row-main');
    main.append(popEl('span', 'deck-row-name', l.name), listCount(alphaListCards(l).length));
    b.append(main);
    b.addEventListener('click', () => pickAlphaSet(`list:${l.id}`));
    return adding ? b : listRowTools(b, l.name, () => renameAlphaList(l.id), (o) => deleteAlphaList(l.id, o), { l, of: 'letters' });
  }, q);
  if (!lists.length) {
    rows.push(popEl('div', 'modal-empty', q ? `No list matches "${state.pickerFilter.trim()}".` : adding ? 'No other lists yet.'
      : 'No lists yet. Make one, then add letters to it from a set, or with a letter\'s bookmark.'));
  }
  if (!adding) {
    rows.unshift(newListButtons('letters', async () => {
      const name = await askListName('New list', '', 'Make list', 'Name, e.g. This week');
      if (!name) return;
      pickAlphaSet(`list:${createAlphaList(name).id}`);
      if (state.view !== 'alphabet' || alphaPageNow() !== 'letters') goAlphaPage('letters'); // to add letters to it
    }));
  }
  els.deckPickerTree.replaceChildren(...rows);
}
function pickAlphaSet(set) {
  const { addTo } = state;
  listOpened(set);
  closeDeckPicker();
  if (!addTo) {
    setAlphaSet(set);
    window.scrollTo(0, 0);
    return;
  }
  const list = alphaListById(addTo); // a list's Add letters: One by one over those not in it yet
  const from = set.startsWith('list:') ? alphaListById(set.slice(5)) : null;
  const queue = (from ? alphaListCards(from) : alphaSets[set].cards).filter((c) => !list?.letters.includes(cardKey(c))).map((c) => ({ card: c, letter: true }));
  if (!queue.length) toast(`All of '${from?.name || ALPHA_SETS[set].label}' is in '${list?.name}' already`);
  else openSort('letters', queue, { listId: addTo });
}
// A letter's dialog, whichever set it's in.
export const openLetter = (b, c) => (c.alphaSet === 'consonants' ? showLetterPop(b, c) : c.alphaSet === 'vowels' ? showVowelPop(b, c) : isToneMark(c.thai) ? showMarkPop(b, c) : showWordPop(b, c));
// Letters as a list (2026-12-20, the user's request: "the letters should be displayed in a list, styled after the
// other lists in the app - e.g. words list with bookmark and speaker buttons, with the letter/symbol still clickable
// to open the letter dialog"): the Words table's rows (.wordtable), a set's sections its headings. The letter opens
// its dialog; so do its name and what it is, as a word's row. No panel over the tab bar: the row says what it had.
const alphaLayoutNow = () => (getPreferences().alphaLayout === 'list' ? 'list' : 'blocks');
function alphaRowSections(list) {
  if (list) {
    const groups = Object.keys(ALPHA_SETS).map((s) => ({ title: ALPHA_SETS[s].label, cards: alphaListCards(list, [s]) })).filter((g) => g.cards.length);
    return groups.length > 1 ? groups : groups.map((g) => ({ cards: g.cards }));
  }
  const set = alphaSetNow();
  if (set === 'vowels') {
    const byThai = new Map(alphaSets.vowels.cards.map((c) => [c.thai, c]));
    const placed = new Set(VOWEL_GROUPS.flat());
    const rest = alphaSets.vowels.cards.filter((c) => !placed.has(c.thai)); // any the sections miss
    return [...VOWEL_SECTIONS.map((x) => ({ title: x.title, note: x.note, cards: x.groups.flat().map((v) => byThai.get(v)).filter(Boolean) })), ...(rest.length ? [{ title: 'Others', cards: rest }] : [])];
  }
  if (GLYPH_SETS.has(set)) return glyphSections(set).filter((x) => x.cards.length);
  return [{ cards: alphaScope().cards }];
}
function alphaRow(c, cols) {
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const tr = el('tr', '');
  tr.dataset.key = cardKey(c);
  const open = (from) => openLetter(from, c);
  let thai = null;
  for (const key of cols) {
    const td = el('td', COL_META[key].cls, c[key] || '');
    if (key === 'thai') {
      thai = td;
      td.lang = 'th';
      td.tabIndex = 0;
      td.setAttribute('role', 'button');
      td.title = `Show ${c.thai}`;
      const cls = c.alphaSet === 'consonants' && CLASS_NAMES[letterFacts(c).cls];
      if (cls) td.classList.add(`cls-${cls}`); // a consonant in its class's colour, as its tile's panel and dialog have it
      td.addEventListener('click', (e) => { e.preventDefault(); open(td); });
      td.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(td); } });
    } else {
      td.classList.add('opens-word');
      td.addEventListener('click', () => open(thai));
      if (key === 'english' && c.note) td.append(noteText(el('span', 'col-note'), c.note));
    }
    tr.append(td);
  }
  const tools = el('td', 'col-audio');
  const say = el('button', 'row-speak' + (sayingNow(cardSay(c)) ? ' playing' : ''));
  say.type = 'button';
  say.dataset.say = cardSay(c);
  say.title = `Hear ${c.thai}`;
  say.setAttribute('aria-label', say.title);
  say.append(speakerIcon());
  say.addEventListener('click', () => speakerPress(say, cardSay(c)));
  tools.append(alphaSaveButton(c), say);
  tr.append(tools);
  return tr;
}
function renderAlphaRows(list) {
  const body = els.alphaRows.tBodies[0];
  const cols = wordlistColumns();
  const sections = alphaRowSections(list);
  if (!sections.length) { // an empty list
    const tr = document.createElement('tr');
    tr.innerHTML = '<td class="empty" colspan="4"></td>';
    tr.firstChild.textContent = 'No letters in this list yet. Add some from a set, or with the bookmark on any letter.';
    body.replaceChildren(tr);
    return;
  }
  const frag = document.createDocumentFragment();
  for (const x of sections) {
    if (x.title) {
      const head = document.createElement('tr');
      head.className = 'wl-topic';
      head.innerHTML = '<td colspan="4"></td>';
      head.firstChild.textContent = x.note ? `${x.title} · ${x.note}` : x.title;
      frag.append(head);
    }
    for (const c of x.cards) frag.append(alphaRow(c, cols));
  }
  body.replaceChildren(frag);
}
export function setAlphaLayout(layout) {
  if (layout === alphaLayoutNow()) return;
  setPreferences({ alphaLayout: layout });
  renderAlphabet();
  window.scrollTo(0, 0);
}
// A list's own page: its letters by set, as their own grids have them.
function renderAlphaList(list) {
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const groups = Object.keys(ALPHA_SETS).map((s) => [s, alphaListCards(list, [s])]).filter(([, cards]) => cards.length);
  if (!groups.length) {
    els.alphaList.replaceChildren(el('p', 'alpha-list-empty', 'No letters in this list yet. Add some from a set, or with the bookmark on any letter.'));
    return;
  }
  els.alphaList.replaceChildren(...groups.map(([s, cards]) => {
    const section = el('section', 'vowel-section');
    const grid = el('div', 'dict-grid glyph-grid');
    grid.append(...cards.map((c) => {
      const b = el('button', `dict-letter letter-tile${[...c.thai].length > 3 ? ' long' : ''}${c.thai.includes(' ') ? ' two-line' : ''}`, c.thai);
      b.type = 'button';
      b.lang = 'th';
      b.title = `${c.translit}: ${c.english}`;
      b.dataset.say = cardSay(c); // lit while it plays (markSpeakers)
      b.dataset.key = cardKey(c);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => pickAlpha(els.alphaList, b, c, s, () => openLetter(b, c)));
      onLongPress(b, () => openLetter(b, c));
      return b;
    }));
    if (groups.length > 1) section.append(el('h3', 'vowel-head', ALPHA_SETS[s].label));
    section.append(grid);
    return section;
  }));
  fitListTiles();
}
// A list's tiles, each as large as its tile has room for. Till 2026-12-20 any of more than three characters was 20 px
// (.long), marks counted: เออะ was 38 wide in a 66 tile, and เอีย 31 (the user's report: "text for one of the vowels
// is too small - it is long, but I think there is space for a bit larger text"); and three wide letters at the full 44
// (แอะ, เออ) ran to the tile's edges or past them. Now the stylesheet's size, or what leaves 4 clear each side
// (เอะ, 58 wide at 44 px, stays as it was).
export function fitListTiles() {
  if (!els.alphaList?.offsetParent) return; // drawn while hidden: nothing to measure (sizeLetterTiles comes again)
  const range = document.createRange();
  for (const t of els.alphaList.querySelectorAll('.letter-tile:not(.two-line)')) { // ๑๙.๓๐ น. stays 20 px on its two lines: 13 on one
    t.style.fontSize = '';
    t.classList.remove('long'); // the 20 px is only for a tile not measured yet
    const base = parseFloat(getComputedStyle(t).fontSize);
    range.selectNodeContents(t);
    const w = range.getBoundingClientRect().width;
    const room = t.clientWidth - 8;
    if (w > room && room > 0) t.style.fontSize = `${Math.floor(base * (room / w))}px`;
  }
}
// A new set: both pages show it; its cards start afresh (as a new topic does on Cards).
export function setAlphaSet(set) {
  const list = set.startsWith('list:') ? alphaListById(set.slice(5)) : null; // one of your own
  if ((!ALPHA_SETS[set] && !list) || set === getPreferences().alphaSet) return;
  setPreferences({ alphaSet: set, ...(list ? { writeListIndex: 0 } : { alphaBase: set }) });
  if (list) setAlphaTarget(list.id);
  delete sectionEngines.alphabet;
  if (state.section === 'alphabet') {
    reloadFlashcards();
    fitCardText();
  }
  renderDeckButton();
  if (state.view === 'alphabet') renderAlphabet();
}

export const picSrc = (pic) => `images/letters/${pic}.svg`;

// A card's picture on its back (renderCard, presentEntry): only the Alphabet's have one.
export function showPic(img, card) {
  img.hidden = !card?.pic;
  if (!card?.pic) return;
  img.src = picSrc(card.pic);
  img.alt = (card.english.split(' — ')[1] || '').replace(/ \(.*\)$/, '');
}

// A tone card's back (Tones' Cards): its tone's curve on the staff, in the tone's colour, over the
// transliteration (2026-12-14, the user: "we should have the coloured tone image on the back").
export function showCardTone(card) {
  // .curve: a Tones fact card's (the chart's, a tone's name, an example word of one syllable):
  // the user, 2026-12-14: "add the tone coloured picture to the back of the cards where appropriate".
  const tone = card?.curve || (card?.alphaSet === 'tones' ? toneOfTranslit(card.translit) : null);
  els.cardTone.hidden = !tone;
  if (!tone) { els.cardTone.replaceChildren(); return; }
  const curve = toneCurve(tone);
  curve.classList.add(`tone-${tone}`);
  curve.setAttribute('role', 'img');
  curve.setAttribute('aria-label', `${tone} tone`);
  els.cardTone.replaceChildren(curve);
}

// A letter's facts, from its card: the sound it starts a syllable with and ends one with (its note
// says "Final: -k", "Never a final", or "No longer used"), its class, and whether it's obsolete.
export function letterFacts(c) {
  const [sound, word] = c.english.split(' — ');
  const final = c.note?.match(/Final: (-[a-zʔ]+)/)?.[1] || null;
  const obsolete = /No longer used/.test(c.note || '');
  const cls = consonantClass(c.thai);
  return { sound, word: word?.replace(/ \(obsolete\)$/, ''), final, obsolete, cls };
}

export function renderAlphabet() {
  const writing = getPreferences().alphaPage === 'write';
  const learning = alphaPageNow() === 'learn';
  els.alphaLearn.hidden = !learning;
  els.stage.classList.toggle('alpha-learning', learning); // its topic button goes: nothing to choose (styles.css)
  const quizzing = alphaPageNow() === 'quiz';
  els.alphaQuiz.hidden = !quizzing;
  if (learning || quizzing) {
    closeAlphaPanel();
    for (const x of [els.alphaTop, els.alphaGrid, els.alphaVowels, els.alphaGlyphs, els.alphaList, els.alphaRows, els.alphaWrite]) x.hidden = true;
    if (quizzing) showAlphaQuiz();
    else renderAlphaLearn(); // each time, with the section lessonsOpen has (back from Tones)
    return;
  }
  const list = alphaListNow();
  const set = list ? 'list' : alphaSetNow();
  els.alphaWrite.hidden = !writing;
  closeAlphaPanel();
  els.alphaTop.hidden = writing;
  els.alphaList.hidden = !list || writing;
  els.alphaRows.hidden = true;
  if (writing) {
    for (const el of [els.alphaGrid, els.alphaVowels, els.alphaGlyphs]) el.hidden = true;
    if (!writeItems().length) { // a list with none, or only marks Write doesn't have
      els.alphaWrite.hidden = true;
      els.alphaList.hidden = false;
      els.alphaList.replaceChildren(Object.assign(document.createElement('p'), { className: 'alpha-list-empty',
        textContent: list.letters.length ? 'Nothing in this list to write: its marks are written with their vowels.' : 'No letters in this list yet.' }), ...(list.letters.length ? [] : [addLettersButton(list)]));
      return;
    }
    renderWrite();
    // Arriving (a tab, the page switch, another set): its name or sound, as moving to it does (the
    // user's call, 2026-10-15). Only straight after a tap: not when the app opens on Write.
    if (navigator.userActivation?.isActive ?? true) speak(cardSay(writeCard()));
    return;
  }
  renderAlphaActions(); // where a hint was ("Tap a letter to hear its name") till 2026-12-16
  const rows = alphaLayoutNow() === 'list';
  for (const b of els.alphaLayout.children) b.setAttribute('aria-checked', String(b.dataset.alphaLayout === alphaLayoutNow()));
  if (rows) { // List: one table, whichever set or list
    for (const x of [els.alphaGrid, els.alphaVowels, els.alphaGlyphs, els.alphaList]) x.hidden = true;
    els.alphaRows.hidden = false;
    renderAlphaRows(list);
    return;
  }
  els.alphaGrid.hidden = set !== 'consonants';
  els.alphaVowels.hidden = set !== 'vowels';
  els.alphaGlyphs.hidden = !GLYPH_SETS.has(set);
  if (GLYPH_SETS.has(set) && els.alphaGlyphs.dataset.set !== set) renderGlyphGrid(set);
  if (set === 'vowels') {
    if (!els.alphaVowels.childElementCount) renderVowelGrid();
    sizeVowelTiles();
  }
  if (set === 'consonants' && !els.alphaGrid.childElementCount) els.alphaGrid.replaceChildren(...alphaCards.map((c) => { // drawn once
    const f = letterFacts(c);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dict-letter letter-tile' + (f.obsolete ? ' obsolete' : '');
    b.lang = 'th';
    b.textContent = c.thai;
    b.title = `${c.thai} ${c.say?.split(' ')[1] || ''}: ${c.english}`;
    b.dataset.say = cardSay(c); // lit while it plays (markSpeakers)
    b.dataset.key = cardKey(c);
    b.setAttribute('aria-pressed', 'false');
    // The line: its name in the transliteration's yellow, its sound and picture word, and its class
    // in the class's colour, as the dialog has it (2026-10-15, the user's request).
    b.addEventListener('click', () => pickAlpha(els.alphaGrid, b, c, 'consonants', () => showLetterPop(b, c)));
    onLongPress(b, () => showLetterPop(b, c));
    return b;
  }));
  if (list) renderAlphaList(list);
}

// Small tappable chips in a dialog's facts (other letters, a vowel's partner): each opens its own.
export function chipRow(items, label, onPick, cls = () => '') {
  const box = document.createElement('div');
  box.className = 'letter-chips';
  for (const item of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `letter-chip ${cls(item)}`;
    b.lang = 'th';
    b.textContent = item.thai;
    b.title = label(item);
    b.addEventListener('click', () => onPick(item));
    box.append(b);
  }
  return box;
}

// Opens the word dialog's frame on these contents (the vowel, tone and mark dialogs); `open` shows
// them again, for ‹ (popEnter).
export function openPop(anchor, tr, en, parts, open) {
  if (state.storyReading.active) pauseReadStories();
  popFrom(anchor);
  els.wordModalTr.textContent = tr;
  els.wordModalEn.textContent = en;
  popEnter(open, { home: true }); // a vowel's, a mark's, the tone table
  els.wordModalBody.replaceChildren(...parts);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  els.wordModalClose.focus({ preventScroll: true });
}

export function factList() {
  const dl = document.createElement('dl');
  dl.className = 'letter-facts';
  dl.add = (label, ...value) => {
    const dd = document.createElement('dd');
    dd.append(...value);
    dl.append(Object.assign(document.createElement('dt'), { textContent: label }), dd);
  };
  return dl;
}

export function playButton(say, title, beside = null) {
  const actions = document.createElement('div');
  actions.className = 'pop-actions';
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'row-speak' + (sayingNow(say) ? ' playing' : '');
  play.dataset.say = say;
  play.title = title;
  play.setAttribute('aria-label', title);
  play.append(speakerIcon());
  play.addEventListener('click', () => speakerPress(play, say));
  actions.append(play, ...(beside ? [beside] : []));
  return actions;
}

// ---------- the Alphabet's vowels ----------

// The grid's sections (2026-10-15, the user's call: split by kind, in the order Thai schools teach,
// which reads straight through them): the nine short and long pairs, three to a row; the diphthongs;
// the extra vowels, the four with a final built in and ฤ ฤๅ; then (2026-11-10, the user's call) the
// shapes vowels take before a final, two rows of four in the order of the vowels they come from.
export const VOWEL_SECTIONS = [
  { title: 'The nine vowels', note: 'short and long',
    groups: [['อะ', 'อา'], ['อิ', 'อี'], ['อึ', 'อือ'], ['อุ', 'อู'], ['เอะ', 'เอ'], ['แอะ', 'แอ'], ['โอะ', 'โอ'], ['เอาะ', 'ออ'], ['เออะ', 'เออ']] },
  { title: 'Diphthongs', note: 'two vowels in one', groups: [['เอียะ', 'เอีย'], ['เอือะ', 'เอือ'], ['อัวะ', 'อัว']] },
  { title: 'Extra vowels (สระเกิน)', note: 'four with a final built in, and two from Sanskrit',
    groups: [['อำ', 'ใอ', 'ไอ', 'เอา'], ['ฤ', 'ฤๅ']], cls: 'vowel-extras' },
  { title: 'Before a final', note: 'how some vowels change',
    groups: [['อั', 'อื', 'เอ็', 'แอ็'], ['อ็อ', 'เอิ', 'เอย', 'อว']], cls: 'vowel-extras' },
];
export const VOWEL_GROUPS = VOWEL_SECTIONS.flatMap((s) => s.groups);
// Each shape before a final -> the vowel it's a shape of: its length, and the dialog's links both
// ways. โอะ has none: before a final it isn't written at all (คน), which its dialog says.
export const VOWEL_FORM_OF = { อั: 'อะ', อื: 'อือ', เอ็: 'เอะ', แอ็: 'แอะ', อ็อ: 'เอาะ', เอิ: 'เออ', เอย: 'เออ', อว: 'อัว' };
export const VOWEL_LIVE_SHORT = new Set(['อำ', 'ใอ', 'ไอ', 'เอา']); // short, but ending in -m, -i, -o: live
export const vowelShort = (v) => {
  v = VOWEL_FORM_OF[v] || v;
  return v.endsWith('ะ') || ['อิ', 'อึ', 'อุ', 'ฤ'].includes(v) || VOWEL_LIVE_SHORT.has(v);
};
// The marks a vowel is written with (Vowel Symbol Names' names). ◌ึ: only the part that's sure.
const VOWEL_PART_NAMES = {
  'ะ': ['วิสรรชนีย์'], 'ั': ['ไม้หันอากาศ'], '็': ['ไม้ไต่คู้'], 'า': ['ลากข้าง'], 'ำ': ['หยาดน้ำค้าง', 'ลากข้าง'],
  'ิ': ['พินทุ์อิ'], 'ี': ['พินทุ์อิ', 'ฝนทอง'], 'ึ': ['พินทุ์อิ'], 'ื': ['พินทุ์อิ', 'ฟันหนู'], 'ุ': ['ตีนเหยียด'], 'ู': ['ตีนคู้'],
  'เ': ['ไม้หน้า'], 'แ': ['ไม้หน้า', 'ไม้หน้า'], 'ใ': ['ไม้ม้วน'], 'ไ': ['ไม้มลาย'], 'โ': ['ไม้โอ'],
  'อ': ['ตัวออ'], 'ย': ['ตัวยอ'], 'ว': ['ตัววอ'],
};
export function vowelParts(v) {
  if (v === 'ฤ') return ['ตัวรึ'];
  if (v === 'ฤๅ') return ['ตัวรือ'];
  return [...v.replace('อ', '')].flatMap((ch) => VOWEL_PART_NAMES[ch] || []); // the first อ only holds the place
}
// A mark's name -> how it's drawn (Vowel Symbol Names' cards: ◌า for ลากข้าง).
let markGlyphs = null;
export const markGlyph = (name) => {
  markGlyphs ||= new Map((state.decks.find((d) => d.id === 'script-vowel-names')?.cards || []).map((c) => [c.say, c.thai]));
  return markGlyphs.get(name) || { ตัวรึ: 'ฤ', ตัวรือ: 'ฤๅ' }[name] || '';
};

// Symbols' and Digits' tiles (2026-12-06): a section each of the ten digits and of numbers; Symbols one.
// A tile says its name or number; held, or Details, the word dialog (as a Tones syllable's).
// Symbols' and Digits' sections: the tiles' (renderGlyphGrid) and the rows' (renderAlphaRows).
function glyphSections(set) {
  const cards = alphaSets[set].cards;
  return set === 'digits'
    ? [{ title: 'The ten digits', cards: cards.filter((c) => /^[๐-๙]$/.test(c.thai)) }, { title: 'Numbers', cards: cards.filter((c) => !/^[๐-๙]$/.test(c.thai)), wide: true }]
    : [{ title: 'Tone marks', cards: cards.filter((c) => isToneMark(c.thai)) }, { title: 'Vowel marks', note: 'their names, for spelling aloud', cards: ['เ◌', 'แ◌', 'โ◌', 'ใ◌', 'ไ◌', '◌ะ', '◌า', '◌ิ', '◌ี', '◌ื', '◌ุ', '◌ู', '◌ั', '◌็', '◌ํ', 'อ', 'ย', 'ว'].map((t) => cards.find((c) => c.thai === t)).filter(Boolean) },
      { title: 'Other marks and signs', cards: cards.filter((c) => !isToneMark(c.thai) && !isVowelMark(c.thai)) }];
}
function renderGlyphGrid(set) {
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const cards = alphaSets[set].cards;
  const sections = glyphSections(set);
  // A tone mark's dialog is its own (the tone it gives each class), as on the Tones page.
  const open = (b, c) => (isToneMark(c.thai) ? showMarkPop(b, c) : showWordPop(b, c));
  els.alphaGlyphs.dataset.set = set;
  els.alphaGlyphs.replaceChildren(...sections.filter((x) => x.cards.length).map((x) => {
    const section = el('section', 'vowel-section');
    const grid = el('div', `dict-grid glyph-grid${x.wide ? ' wide' : ''}`);
    grid.append(...x.cards.map((c) => {
      const b = el('button', 'dict-letter letter-tile', c.thai);
      b.type = 'button';
      b.lang = 'th';
      b.title = `${c.translit}: ${c.english}`;
      b.dataset.say = cardSay(c); // lit while it plays (markSpeakers)
      b.dataset.key = cardKey(c);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => pickAlpha(els.alphaGlyphs, b, c, set, () => open(b, c)));
      onLongPress(b, () => open(b, c));
      return b;
    }));
    const head = el('h3', 'vowel-head', x.title);
    if (x.note) head.append(el('span', 'vowel-head-note', ` · ${x.note}`));
    section.append(head, grid);
    return section;
  }));
}

function renderVowelGrid() {
  const byThai = new Map(alphaSets.vowels.cards.map((c) => [c.thai, c]));
  const placed = new Set(VOWEL_GROUPS.flat());
  const rest = alphaSets.vowels.cards.map((c) => c.thai).filter((v) => !placed.has(v)); // any the sections miss
  const sections = [...VOWEL_SECTIONS, ...(rest.length ? [{ title: 'Others', groups: [rest] }] : [])];
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  els.alphaVowels.replaceChildren(...sections.map((s) => {
    const section = el('section', 'vowel-section');
    const head = el('h3', 'vowel-head', s.title);
    if (s.note) head.append(el('span', 'vowel-head-note', ` · ${s.note}`));
    const rows = el('div', `letter-groups vowel-rows ${s.cls || ''}`.trim());
    rows.append(...s.groups.map((group) => {
      const g = el('div', 'letter-group');
      for (const v of group) {
        const c = byThai.get(v);
        if (!c) continue;
        const b = el('button', 'dict-letter letter-tile', v);
        b.type = 'button';
        b.lang = 'th';
        b.title = `${c.translit}: ${c.english}`;
        b.dataset.say = cardSay(c); // lit while it plays (markSpeakers)
        b.dataset.key = cardKey(c);
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => pickAlpha(els.alphaVowels, b, c, 'vowels', () => showVowelPop(b, c)));
        onLongPress(b, () => showVowelPop(b, c));
        g.append(b);
      }
      return g;
    }));
    section.append(head, rows);
    return section;
  }));
}

// The line a consonant, vowel or tone mark gets atop Write (and over the Letters page's grid till 2026-12-16)
// (renderWrite), as rows (the user's calls, 2026-10-15): a consonant's transliteration (yellow, as
// everywhere), its sound and picture word, its class in its colour ("mid class", no ●); a vowel's
// sound (yellow), then what it is (the card's English split at its dash: "ʉa — short (almost
// unused)"); a mark's Thai name, transliteration, what it is. `short`: without the English's bracket.
function alphaLineText(c, set, short) {
  const span = (className, ...kids) => { const el = Object.assign(document.createElement('span'), { className }); el.append(...kids); return el; };
  const trim = (t) => (short ? t.replace(/ \(.*\)$/, '') : t);
  if (set === 'vowels') {
    const [sound, ...rest] = c.english.split(' — ');
    const what = rest.join(' — ');
    return what ? [span('alpha-line-row alpha-line-tr', sound), span('alpha-line-desc', trim(what))] : [c.english];
  }
  if (set === 'symbols') return [span('alpha-line-row', c.say || ''), span('alpha-line-row alpha-line-tr', c.translit), span('alpha-line-row', c.english)];
  if (set === 'digits') return [span('alpha-line-row alpha-line-tr', c.translit), span('alpha-line-row', trim(c.english))];
  const name = CLASS_NAMES[letterFacts(c).cls];
  return [span('alpha-line-row alpha-line-tr', c.translit), span('alpha-line-row', trim(c.english)), ...(name ? [span(`alpha-line-row cls-${name}`, `${name} class`)] : [])];
}

// Fills a line's text box (in the page already, to be measured): the full text, or, if it doesn't
// fit (ฑ's "(Ramakien queen)" at the larger text sizes), without the bracket; then "…" (CSS).
export function fillAlphaText(words, c, set) {
  const fill = (short) => words.replaceChildren(...alphaLineText(c, set, short));
  fill(false);
  const over = () => words.scrollHeight > words.clientHeight + 1 || [...words.querySelectorAll('.alpha-line-row')].some((r) => r.scrollWidth > r.clientWidth + 1)
    || [...words.querySelectorAll('.alpha-line-desc')].some((r) => r.scrollHeight > r.clientHeight + 1);
  if (over()) fill(true);
}

// A letter, vowel or mark tapped (2026-10-15, the user's calls: usually just to hear it): it's said and its
// tile marked, and the panel over the tab bar says what it is: the letter large, its name or sound, its whole
// description, its bookmark and a speaker. (A word it's in too for a few hours: the user didn't need it, the dialog has them.) A tap on its text calls `open` (its dialog), as a long
// press on the tile does (onLongPress). Till 2026-12-16 a line over the grid, 52 px for all of it, at 14 px
// with Details ›; the user: "The info section for each letter is tiny", and of this panel, "great".
function pickAlpha(grid, b, c, set, open) {
  speakerPress(b, cardSay(c));
  grid.querySelectorAll('.letter-tile[aria-pressed="true"]').forEach((t) => t.setAttribute('aria-pressed', 'false'));
  b.setAttribute('aria-pressed', 'true');
  showAlphaPanel(b, c, set, open);
}

// What the panel says of a card: rows of [class, text], the first its name or sound. A consonant's class in its
// colour heads the rest of its note ("Final: -k").
function alphaPanelRows(c, set) {
  if (set === 'vowels') {
    const [sound, ...rest] = c.english.split(' — ');
    return [['ap-name', sound], ['ap-what', rest.join(' — ')], ['ap-note', c.note]];
  }
  if (set === 'symbols' || set === 'digits') return [['ap-name', c.translit], ['ap-what', c.english], ['ap-note', c.note]];
  const name = CLASS_NAMES[letterFacts(c).cls];
  return [['ap-name', c.translit], ['ap-what', c.english], ['ap-note', (c.note || '').replace(/^(Low|Mid|High) class\.?\s*/, ''), name && `cls-${name}`, name && `${cap(name)} class`]];
}

function showAlphaPanel(tile, c, set, open) {
  const panel = els.alphaPanel;
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const button = (className, label, fn) => {
    const x = el('button', className);
    x.type = 'button';
    x.title = label;
    x.setAttribute('aria-label', label);
    x.addEventListener('click', fn);
    return x;
  };
  const glyph = el('button', `ap-glyph${[...c.thai].length > 4 ? ' long' : ''}${set === 'digits' && [...c.thai].length > 3 ? ' wide' : ''}`, c.thai); // ๒๕๐ บาท, ๒๕๖๙
  glyph.type = 'button';
  glyph.lang = 'th';
  glyph.title = `Hear ${c.thai}`;
  glyph.addEventListener('click', () => speak(cardSay(c)));
  // The words are the way to the rest (More ›): a tap on them, but not on the Thai in the note, which is said.
  const [[, nameText], ...rest] = alphaPanelRows(c, set);
  const name = el('p', 'ap-name', nameText);
  const text = el('div', 'ap-text');
  for (const [cls, words, headCls, head] of rest) {
    if (!words && !head) continue;
    const row = el('p', cls);
    if (words) noteText(row, words);
    if (head) row.prepend(el('b', headCls, head), words ? '. ' : '');
    text.append(row);
  }
  const more = el('button', 'ap-more', 'More ›');
  more.type = 'button';
  more.setAttribute('aria-label', `More about ${c.thai}`);
  if (!text.childElementCount) text.append(el('p', 'ap-note'));
  text.lastChild.append(' ', more); // at the end of its words, not a line of its own
  for (const x of [name, text]) x.addEventListener('click', (e) => { if (!e.target.closest('.say')) open(); });
  const say = button('row-speak write-speak', 'Hear it', () => speakerPress(say, cardSay(c)));
  say.dataset.say = cardSay(c); // lit while it plays (markSpeakers)
  say.append(speakerIcon());
  const close = button('ap-close', 'Close', closeAlphaPanel);
  close.textContent = '✕';
  const tools = el('div', 'ap-tools');
  tools.append(alphaSaveButton(c), say, close);
  panel.replaceChildren(glyph, name, tools, text);
  panel.hidden = false;
  panel.scrollTop = 0;
  placeAlphaPanel(tile);
}
// Its height, for the page's foot and the toasts (mobile.css), and the tile tapped brought out from under it.
function placeAlphaPanel(tile) {
  const panel = els.alphaPanel;
  if (panel.hidden) return;
  document.documentElement.style.setProperty('--alpha-panel-h', `${panel.offsetHeight}px`);
  const under = tile.getBoundingClientRect().bottom + 12 - panel.getBoundingClientRect().top;
  if (under > 0) window.scrollBy({ top: under, behavior: SCROLL_BEHAVIOR() });
}
function closeAlphaPanel() {
  els.alphaPanel.hidden = true;
  els.alphaPanel.replaceChildren();
  document.querySelectorAll('#alphabet-section .letter-tile[aria-pressed="true"]').forEach((t) => t.setAttribute('aria-pressed', 'false'));
}

// Every vowel tile one width, the widest one's (so the columns line up from section to section), no
// wider than lets a row of three pairs fit; then their side padding shrinks (.tight), and if the
// widest (เอือะ) still doesn't fit, every tile's text a little smaller (.shrunk; on a phone).
export function sizeVowelTiles() {
  const box = els.alphaVowels;
  if (box.hidden || !box.offsetParent) return;
  box.style.removeProperty('--tile-w');
  box.style.removeProperty('--tile-fs');
  box.classList.remove('tight', 'shrunk');
  const widest = Math.ceil(Math.max(...[...box.querySelectorAll('.letter-tile')].map((t) => t.getBoundingClientRect().width)));
  const rows = [...box.querySelectorAll('.vowel-rows')].find((r) => r.offsetParent);
  if (!(widest > 0) || !rows) return;
  const groupGap = parseFloat(getComputedStyle(rows).columnGap) || 0;
  const pairGap = parseFloat(getComputedStyle(rows.firstElementChild).columnGap) || 0;
  const room = Math.floor((rows.clientWidth - 2 * groupGap - 3 * pairGap) / 6);
  box.style.setProperty('--tile-w', `${Math.min(widest, room)}px`);
  box.classList.toggle('tight', room < widest);
  const tiles = [...box.querySelectorAll('.letter-tile')];
  const over = Math.max(...tiles.map((t) => t.scrollWidth / t.clientWidth));
  if (over > 1) {
    box.style.setProperty('--tile-fs', `${Math.floor(parseFloat(getComputedStyle(tiles[0]).fontSize) / over) - 1}px`);
    box.classList.add('shrunk');
  }
}
