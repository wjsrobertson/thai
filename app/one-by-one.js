// One by one: Select into, Add, Move and Remove, a card at a time.
import {
  ALPHA_DEFAULT_LIST, ALPHA_LISTS, ALPHA_SETS, alphaListCards, alphaTarget, createAlphaList, openLetter, playButton, putAlpha,
  renderAlphabet, setAlphaTarget,
} from './alphabet.js';
import { preloadDeckAudio, speak } from './audio.js';
import { advance, answeringMode, goNext, goPrev, streamBack } from './cards.js';
import {
  changeClfList, CLF_DEFAULT_LIST, CLF_LISTS, clfListClfs, clfSetLabel, clfTarget, createClfList, renderClf, setClfTarget,
} from './classifiers.js';
import { cardKey, cardSay } from './data.js';
import { knownView, VOCAB_ASIDE, VOCAB_PRELOAD, vocabIndex } from './known.js';
import {
  askListName, changeList, DEFAULT_LIST, keyKind, LIST_KINDS, listById, listKind, listScopeId, movedTo, openListChooser, setInTarget, setTarget,
  targetList, targetWords,
} from './lists.js';
import { currentScope, reloadFlashcards, resolveScope, scopeKind } from './scopes.js';
import { els, state } from './state.js';
import { loadStore, saveStore } from './store.js';
import { listedStories, renderReadingList, sentenceText } from './stories.js';
import { changeStoryList, createStoryList, savedStories, setStoryTarget, STORY_LISTS, storyListById, storyTarget } from './story-lists.js';
import { appendPhraseParts, phraseSpans, phraseWords } from './tone-view.js';
import { EINK, fmtCount, hideToast, noteText, setModalOpen, STILL, swallowClicks, toast } from './ui.js';
import { madeOf, phraseDone, vocabPhraseList } from './vocab-lists.js';
import { storyNewCard } from './vocab-stories.js';
import { renderVocab, showVocabPop, vocabRowButton } from './vocab.js';
import { hideWordPop, isPhraseCard, placeUnderRow, showWordPop, vocabPopId } from './word-dialog.js';
import { freshListCards, renderWordlist } from './wordlist.js';

// One by one (2026-11-26, the user's request: "the option to go through a wizard to add phrases to a
// phrase list. It should pop up like the phrase dialog, but simplified and with a yes / no button +
// swipe left/right… The app should remember the user has chosen and not show them again on the
// phrases 'all known' and one word short lists… by default they are hidden"). A dialog laid out as
// the phrase dialog: a phrase at a time (its topic, Thai, transliteration, meaning, and in One word
// short the word to learn lit), said as it shows; No or Add, or a swipe left or right on it (a
// shortcut: the buttons are the way, style guide §2); Undo. Each answer is kept (phraseChoices), and
// Add puts it in your phrase list (the target, as Add all). It goes through the list the page shows,
// in its order, leaving out what's in your list already. Keys: ← N No, → Y Add, Backspace U Undo,
// P play, Esc close.
const PS_SWIPE = 80; // px across that decides a swipe
export let phraseSort = null; // { of, queue, i, added, history: [{ p, prev, wasIn, listId }] }
// Sort into for words too (2026-11-26, the user's request: a "'sort into xxxx' option as well" beside
// Add the 4 you didn't know to My words): `of` 'words' goes into your word list, remembered in
// store.wordChoices (so Sort into doesn't ask again, and Compound words from your words, whose answers these
// are too (2026-12-23), leaves it out); 'phrases' as above.
export const SORT_CHOICES = { phrases: 'phraseChoices', words: 'wordChoices', stories: 'storyChoices' }; // stories: Stories from your words (2026-11-29)
export const sortChoices = (of) => loadStore()[SORT_CHOICES[of]] || {};

export function phraseSortQueue(list) {
  const isDone = phraseDone();
  return list.filter((p) => !isDone(p));
}

export function openPhraseSort() {
  openSort(state.vocabPhraseOf, phraseSortQueue(vocabPhraseList(state.vocabPhrases)));
}

// The words of a Vocabulary list you said No to, not in your word list nor sorted yet: { card, deck }
// (the card the list shows, its first topic).
export function wordSortQueue(src, known = knownView(src).known) {
  const choices = sortChoices('words');
  const target = targetWords('words');
  const seen = new Set();
  const queue = [];
  for (const w of src.words) {
    if (known[w] !== 0) continue;
    const card = src.shown(w)?.card;
    const key = card && cardKey(card);
    if (!key || seen.has(key) || keyKind(key) !== 'words' || key in choices || target.has(key)) continue;
    seen.add(key);
    const decks = vocabIndex().get(w)?.cards.find((e) => e.card === card)?.decks || [];
    const deck = decks.find((d) => !VOCAB_ASIDE.has(d.category)) || decks[0]; // not a Thai Script topic's name (ให้: The 20 ใ Words)
    queue.push({ card, deck });
  }
  return queue;
}

// A list's Add words (2026-11-27, the user's request: "after you select a topic or my phrases/words
// list you should have the same 'select' wizard used by the vocabulary section… you can't change the
// list the words are being selected into. Once the wizard is closed, the user is dropped back at
// their list"): One by one over the topic's or list's cards not in the list yet, in its order, each
// Add putting it in this list (`listId`: no Change). The list stays on the page under it. Its answers
// aren't Vocabulary's sorted choices (wordChoices, phraseChoices), so they hide nothing there.
export function sortIntoList(listId, scopeId) {
  const list = listById(listId);
  const scope = resolveScope(scopeId);
  if (!list || !scope) return;
  const kind = listKind(list);
  const have = new Set(list.words);
  const queue = scope.cards.filter((c) => keyKind(cardKey(c)) === kind && !have.has(cardKey(c)))
    .map((card) => ({ card, deck: scope.deckOf.get(cardKey(card)) }));
  if (!queue.length) {
    toast(`All of '${scope.name}' is in '${list.name}' already`);
    return;
  }
  openSort(kind, queue, { listId });
}

// A story list's Add stories (2026-11-27, the user's request: an empty story list was "a lot more bare
// then Phrases or Words. There is no 'Add stories' button… for consistency we should have an add
// stories wizard"): as a word list's (sortIntoList), over the topic's stories (best matches first, as
// Read lists them) or another list's, not in this one yet.
export function sortStoriesIntoList(listId, scopeId) {
  const list = storyListById(listId);
  const scope = resolveScope(scopeId);
  if (!list || !scope) return;
  const queue = listedStories(scope).filter((d) => !list.stories.includes(d.id)).map((story) => ({ story }));
  if (!queue.length) {
    toast(listedStories(scope).length ? `All of '${scope.name}' is in '${list.name}' already` : `No stories for ${scope.name} yet`);
    return;
  }
  openSort('stories', queue, { listId });
}

// Move items (2026-11-27, the user's request: "a [Move items] button next to [Delete list] - it opens a
// wizard very similar to the selector wizard… for moving items in the list to another list… instead
// of 'add to...' at the top of the wizard it says 'Move to ...'. as well as adding to the other list,
// it removes from the current one. Done as you go"): One by one over a word, phrase or story list's
// items, in the order its page shows them. Move takes one out of this list and puts it in the other
// at once; Undo puts it back where it was. The other list: your list of the kind (the target) if it
// isn't this one, else your first other; Change picks another (not this one: `exclude`), for this
// dialog only; with no other list, a new one is named first. The last answer goes back to the list.
export const listKindsOf = (of) => (of === 'stories' ? STORY_LISTS : of === 'clf' ? CLF_LISTS : of === 'letters' ? ALPHA_LISTS : LIST_KINDS[of]);
// Your list of a kind, words, phrases or stories (2026-11-27, for Stories' Add all and Select into):
// where its Add all, Select into and bookmarks go; its name ("My stories" before there's one); setting
// it; and "3 stories".
// 'clf': your classifier lists' (2026-11-29), of nouns.
export const ofTarget = (of) => (of === 'stories' ? storyTarget() : of === 'clf' ? clfTarget() : of === 'letters' ? alphaTarget() : targetList(of));
export const ofTargetName = (of) => ofTarget(of)?.name || (of === 'stories' ? 'My stories' : of === 'clf' ? CLF_DEFAULT_LIST : of === 'letters' ? ALPHA_DEFAULT_LIST : DEFAULT_LIST[of]);
export const ofSetTarget = (of, id) => (of === 'stories' ? setStoryTarget(id) : of === 'clf' ? setClfTarget(id) : of === 'letters' ? setAlphaTarget(id) : setTarget(id));
export const ofCount = (of, n) => `${fmtCount(n)} ${n === 1 ? listKindsOf(of).one : listKindsOf(of).many}`;
export async function openMoveItems(of, fromId) {
  const kind = listKindsOf(of);
  const from = kind.lists().find((l) => l.id === fromId);
  if (!from) return;
  const queue = of === 'stories' ? savedStories(from).map((story) => ({ story }))
    : of === 'clf' ? clfListClfs(from).map((c) => ({ clf: c }))
    : of === 'letters' ? alphaListCards(from).map((c) => ({ card: c, letter: true }))
    : (resolveScope(listScopeId(fromId))?.cards || []).map((card) => ({ card, deck: resolveScope(listScopeId(fromId)).deckOf.get(cardKey(card)) }));
  if (!queue.length) return;
  const others = kind.lists().filter((l) => l.id !== fromId);
  const target = ofTarget(of);
  let to = target && target.id !== fromId ? target.id : others[0]?.id;
  if (!to) { // nowhere to move to yet: a new list, named first
    const name = await askListName(`Move ${of} to a new list`, '', 'Make list');
    if (!name) return;
    to = kind.create(name, { target: false }).id;
  }
  openSort(of, queue, { move: { kind, from: fromId, to } });
}

// Remove items (2026-11-27, the user's request: "a [Remove items] button and wizard? buttons should say
// [Remove] [Keep]"): One by one over the list's items as Move items, each Remove taking it out at once
// (Undo puts it back where it was). Remove is the left, red button (←, a swipe left), Keep the right.
export function openRemoveItems(of, fromId) {
  const kind = listKindsOf(of);
  const from = kind.lists().find((l) => l.id === fromId);
  if (!from) return;
  const scope = ['stories', 'clf', 'letters'].includes(of) ? null : resolveScope(listScopeId(fromId));
  const queue = of === 'stories' ? savedStories(from).map((story) => ({ story }))
    : of === 'clf' ? clfListClfs(from).map((c) => ({ clf: c }))
    : of === 'letters' ? alphaListCards(from).map((c) => ({ card: c, letter: true }))
    : (scope?.cards || []).map((card) => ({ card, deck: scope.deckOf.get(cardKey(card)) }));
  openSort(of, queue, { remove: { kind, from: fromId } });
}

// A topic's Select into (2026-11-27, the user's request: "we have 'Add all to xxx' button. We should
// also have the 'Select into xxx' button which opens a dialog like in vocabulary section"): One by one
// over the topic's words (or phrases) not in your list of the kind, in the page's order, Add putting
// each in that list at once. As Vocabulary's, Change picks another list (making it your list of the
// kind, so Add all and the bookmarks follow); unlike it, no choices are kept, so nothing's hidden.
export function openSelectInto() {
  const scope = currentScope();
  if (!scope) return;
  const of = scopeKind(scope);
  const have = targetWords(of);
  const queue = state.listCards.filter((c) => keyKind(c.key) === of && !have.has(c.key))
    .map((c) => ({ card: c, deck: scope.deckOf.get(c.key) }));
  openSort(of, queue, { intoTarget: true });
}

// What One by one says for an item: a card's Thai, or a story's first line.
const sortSay = (p) => (p.story ? sentenceText(p.story.passage[0].th) : p.clf ? p.clf.thai : cardSay(p.card));
// What an item's key is in its list: a story's id, a classifier's Thai, a card's key.
const sortKey = (p) => (p.story ? p.story.id : p.clf ? p.clf.thai : cardKey(p.card));

export function openSort(of, queue, { listId = null, move = null, remove = null, intoTarget = false } = {}) {
  if (!queue.length) return;
  // A toast from just before (a bookmark's "✓ Added… Change") sat over No and Add on a phone, taking
  // the first taps (2026-11-29, the classifier lists' probe): it goes as the dialog opens.
  if (!els.toast.hidden) {
    hideToast();
    els.toast.hidden = true;
  }
  // From a Vocabulary list's dialog (showVocabPop), which is over this one and takes its keys: that goes while this is
  // open, and is back when it closes (2026-12-24, the user's report: Select into list "opens behind" it).
  const vocabList = vocabPopId;
  if (vocabList) hideWordPop();
  phraseSort = { of, queue, listId, move, remove, intoTarget, vocabList, i: 0, added: 0, history: [], lastFocus: document.activeElement };
  els.psChange.hidden = !!listId || !!remove; // into that list, and no other; Remove items has none
  // The two buttons: [No] [Add]; Move items' [Keep] [Move] (2026-11-27, the user's call; it said No);
  // Remove items' [Remove] [Keep], Remove the red one on the left.
  const [no, yes] = remove ? ['Remove', 'Keep'] : move ? ['Keep', 'Move'] : ['No', 'Add'];
  els.psNo.textContent = no;
  els.psNo.title = `${no} (←)`;
  els.psYes.textContent = yes;
  els.psYes.title = `${yes} (→)`;
  renderPhraseSortTitle();
  placeUnderRow(els.phraseSort);
  els.phraseSort.hidden = false;
  setModalOpen(true);
  renderPhraseSort();
  els.psYes.focus({ preventScroll: true });
}

export function closePhraseSort() {
  if (!phraseSort) return;
  const { lastFocus, of, vocabList } = phraseSort;
  const intoList = phraseSort.listId || phraseSort.move?.from || phraseSort.remove?.from || phraseSort.intoTarget;
  phraseSort = null;
  els.phraseSort.hidden = true;
  setModalOpen(!!document.querySelector('.modal:not([hidden])'));
  if (state.view === 'vocab') renderVocab(); // what was gone through leaves the list
  if (intoList && state.view === 'wordlist') { // back at the list, with what was added
    freshListCards();
    renderWordlist();
  }
  if (intoList && state.view === 'reading') renderReadingList();
  if (state.view === 'classifiers') renderClf(); // a classifier list's nouns, the bookmarks
  if (of === 'letters') { // the Alphabet's page, or its Cards on an empty list
    if (state.view === 'alphabet') renderAlphabet();
    else if (state.section === 'alphabet') reloadFlashcards();
  }
  if (vocabList && state.view === 'vocab') { // the list's dialog again, over its row (just drawn afresh)
    const row = vocabRowButton(vocabList);
    row?.focus({ preventScroll: true }); // where closing the dialog puts the focus
    showVocabPop(vocabList, row);
    return;
  }
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
}

function renderPhraseSort(opts) {
  renderPhraseSortCard(opts);
  fitSortCard();
}

// Select into's card fits its words, as Flashcards' does (fitText, fitBack): a long phrase at 40 px
// wrapped over three lines, ran off the card's foot and took its swipe with it (2026-11-30, the user's
// screenshot: "the text is too large and it spills off the card… other cards shrink text"). The big
// Thai shrinks first, to 60%; then every line together, to 70%; past that the card scrolls, as before.
export function fitSortCard() {
  const card = els.psCard;
  const lines = [...card.children].filter((e) => e.tagName === 'P'); // not ▶'s button
  lines.forEach((line) => { line.style.fontSize = ''; });
  card.classList.remove('ps-tight');
  if (!card.offsetParent || card.classList.contains('ps-end')) return;
  const over = () => card.scrollHeight > card.clientHeight + 1;
  // A compound's has one line more than a phrase's, its parts: its spacing goes first (Largest at 390 x 664, 2026-12-23).
  if (card.querySelector(':scope > .ps-made')) card.classList.toggle('ps-tight', over());
  const thai = card.querySelector(':scope > .ps-thai');
  if (thai) {
    const base = parseFloat(getComputedStyle(thai).fontSize);
    for (let k = 0.96; k > 0.59 && over(); k -= 0.04) thai.style.fontSize = `${base * k}px`;
  }
  const bases = lines.map((line) => parseFloat(getComputedStyle(line).fontSize));
  for (let k = 0.94; k > 0.69 && over(); k -= 0.06) lines.forEach((line, i) => { line.style.fontSize = `${bases[i] * k}px`; });
}

function renderPhraseSortCard({ say = true } = {}) {
  const ps = phraseSort;
  const p = ps.queue[ps.i];
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  els.phraseSortCount.textContent = p ? `${fmtCount(ps.i + 1)} of ${fmtCount(ps.queue.length)}` : '';
  const last = ps.history[ps.history.length - 1];
  const [yesText, noText] = ps.remove ? ['✓ Kept', '✗ Removed'] : ps.move ? ['✓ Moved', '✗ Kept'] : ['✓ Added', '✗ Not added'];
  els.psLastText.textContent = last ? `${last.p.story ? `“${last.p.story.name}”` : last.p.clf ? last.p.clf.thai : last.p.card.thai} ${last.yes ? yesText : noText}` : '';
  els.psUndo.classList.toggle('off', !last);
  els.psAnswers.classList.toggle('off', !p);
  els.psCard.style.transform = '';
  els.psCard.classList.remove('ps-going', 'ps-yes', 'ps-no');
  if (!p) { // the end
    const n = ps.history.length;
    els.psCard.classList.add('ps-end');
    const close = el('button', 'ghost vocab-go', 'Done');
    close.type = 'button';
    close.addEventListener('click', closePhraseSort);
    els.psCard.replaceChildren(el('p', 'ps-thai ps-done', `All ${fmtCount(n)} gone through`),
      el('p', 'ps-en', `${fmtCount(ps.added)} added`), close); // perhaps to more than one list
    close.focus({ preventScroll: true });
    return;
  }
  els.psCard.classList.remove('ps-end');
  // Its words open the word dialog over this one, closing back to it (2026-11-28, the user's call: "it
  // should be possible to click/tap words and have the word dialog open"): a phrase's each word, a
  // word's the whole of it, and One word short's new word in its line too.
  const tapWord = (w, text, cls = 'ps-word') => {
    const span = el('span', cls, text);
    span.lang = 'th';
    span.tabIndex = 0;
    span.setAttribute('role', 'button');
    span.title = `Open ${w.thai}`;
    const open = (e) => {
      e.preventDefault();
      e.stopPropagation(); // not the card's play
      showWordPop(span, w);
    };
    span.addEventListener('click', open);
    span.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
    return span;
  };
  if (p.clf) { // a classifier (2026-11-29): its set, the classifier, its translit, what it counts, a few examples, said
    const c = p.clf;
    const th = el('p', 'ps-thai', c.thai);
    th.lang = 'th';
    const ex = el('p', 'ps-story-th', c.nouns.slice(0, 3).map((n) => n.phrase).join(' · '));
    ex.lang = 'th';
    els.psCard.replaceChildren(el('p', 'ps-topic', clfSetLabel(`cat:${c.category}`)), th, el('p', 'ps-tr', c.translit),
      el('p', 'ps-en', c.counts), ex, playButton(c.thai, `Play ${c.thai} (P)`));
    if (say) speak(c.thai);
    return;
  }
  if (p.letter) { // a letter, vowel, symbol or digit (2026-12-16): its set, itself (a tap: its dialog), its name, what it is
    const c = p.card;
    const th = el('p', 'ps-thai');
    const open = tapWord(c, c.thai);
    open.addEventListener('click', (e) => { e.stopImmediatePropagation(); openLetter(open, c); }, { capture: true });
    th.append(open);
    const note = el('p', 'ps-story-desc');
    if (c.note) noteText(note, c.note);
    els.psCard.replaceChildren(el('p', 'ps-topic', ALPHA_SETS[c.alphaSet].label), th, el('p', 'ps-tr', c.translit), el('p', 'ps-en', c.english), ...(c.note ? [note] : []),
      playButton(cardSay(c), `Play ${c.thai} (P)`));
    if (say) speak(cardSay(c));
    return;
  }
  if (p.story) { // its group, title, what it's about, and its first line, said
    const d = p.story;
    const line = d.passage[0];
    const first = sentenceText(line.th);
    const th = el('p', 'ps-story-th', first);
    th.lang = 'th';
    // From Stories from your words, its new words too (2026-11-29), each opening its word.
    const fresh = [];
    if (p.newWords) {
      const line2 = el('p', 'ps-missing', p.newWords.length ? (p.newWords.length === 1 ? 'New word: ' : 'New words: ') : 'No new words');
      p.newWords.forEach((t, i) => {
        const card = storyNewCard(d, t);
        line2.append(...(i ? [' · '] : []), tapWord(card, t, 'ps-word vp-missing'), ` ${card.english}`);
      });
      fresh.push(line2);
    }
    els.psCard.replaceChildren(el('p', 'ps-topic', d.group || ''), el('p', 'ps-story-title', d.name),
      ...(d.description ? [el('p', 'ps-story-desc', d.description)] : []), th, el('p', 'ps-en', line.en), ...fresh,
      playButton(first, 'Play the first line (P)'));
    if (say) speak(first);
    return;
  }
  const thai = el('p', 'ps-thai');
  thai.lang = 'th';
  // A compound (Compound words from your words) opens whole, its parts being on a line of their own.
  const compound = p.words && !isPhraseCard(p.card);
  const words = compound ? null : p.words || (isPhraseCard(p.card) ? phraseWords(p.card) : null);
  if (words?.length && phraseSpans(p.card.thai, words)) {
    appendPhraseParts(thai, p.card.thai, words, (w, text) => tapWord(w, text, p.missing?.includes(w.thai) ? 'ps-word vp-missing' : 'ps-word'));
  } else thai.append(tapWord(p.card, p.card.thai));
  const play = playButton(cardSay(p.card), `Play ${p.card.thai} (P)`);
  const parts = [el('p', 'ps-topic', p.deck?.name || ''), thai, el('p', 'ps-tr', p.card.translit), el('p', 'ps-en', p.card.english)];
  if (compound) {
    const line = el('p', 'ps-missing ps-made');
    line.append(...madeOf(p, tapWord));
    parts.push(line);
  } else if (p.missing?.length) { // "New word: …", or two (Two words short)
    const line = el('p', 'ps-missing', p.missing.length === 1 ? 'New word: ' : 'New words: ');
    p.missing.forEach((t, i) => {
      const w = p.words.find((x) => x.thai === t);
      line.append(...(i ? [' · '] : []), tapWord(w, w.thai), ` ${w.english}`);
    });
    parts.push(line);
  }
  parts.push(play);
  els.psCard.replaceChildren(...parts);
  if (say) speak(cardSay(p.card));
  if (ps.i + 1 < ps.queue.length) preloadDeckAudio({ cards: ps.queue.slice(ps.i + 1, ps.i + 1 + VOCAB_PRELOAD).map((x) => x.card) });
}

function answerPhraseSort(yes) {
  const ps = phraseSort;
  const p = ps?.queue[ps.i];
  if (!p) return;
  const key = sortKey(p);
  if (ps.remove) { // Remove items: `yes` is Keep; a No takes it out now
    const { kind, from } = ps.remove;
    const fromList = kind.lists().find((l) => l.id === from);
    ps.history.push({ p, yes, at: fromList?.[kind.key].indexOf(key) ?? -1 });
    if (!yes) {
      kind.change(from, (l) => { l[kind.key] = l[kind.key].filter((k) => k !== key); });
      ps.added += 1; // how many removed
    }
    ps.i += 1;
    if (ps.i >= ps.queue.length) { // the last one: back to the list
      const n = ps.added;
      const name = fromList?.name || '';
      closePhraseSort();
      toast(n ? `Removed ${fmtCount(n)} ${n === 1 ? kind.one : kind.many} from '${name}'` : 'Nothing removed');
      return;
    }
    renderPhraseSort();
    return;
  }
  if (ps.move) { // Move items: out of this list, into the other, now
    const { kind, from, to } = ps.move;
    const fromList = kind.lists().find((l) => l.id === from);
    const toList = kind.lists().find((l) => l.id === to);
    ps.history.push({ p, yes, to, at: fromList?.[kind.key].indexOf(key) ?? -1, wasInTo: !!toList?.[kind.key].includes(key) });
    if (yes) {
      kind.change(from, (l) => { l[kind.key] = l[kind.key].filter((k) => k !== key); });
      kind.change(to, (l) => { if (!l[kind.key].includes(key)) l[kind.key].push(key); });
      movedTo(kind, to); // a row's swipe offers it next (app/row-swipe.js)
      ps.added += 1;
    }
    ps.i += 1;
    if (ps.i >= ps.queue.length) { // the last one: back to the list (as Add words)
      const { added } = ps;
      const into = kind.lists().find((l) => l.id === to)?.name || '';
      closePhraseSort();
      const what = `${fmtCount(added)} ${added === 1 ? kind.one : kind.many}`;
      toast(added ? `✓ ${what} moved to '${into}'` : `Nothing moved`, added ? { tone: 'good' } : {});
      return;
    }
    renderPhraseSort();
    return;
  }
  if (ps.intoTarget) { // a topic's Select into: your list of the kind, now; no choices kept
    ps.history.push({ p, yes, wasIn: false });
    if (yes) {
      if (p.clf) { // a classifier list: yours, or My classifiers made (2026-11-29)
        const list = clfTarget() || createClfList(CLF_DEFAULT_LIST);
        changeClfList(list.id, (l) => { if (!l.clfs.includes(key)) l.clfs.push(key); });
        ps.history[ps.history.length - 1].listId = list.id;
      } else if (p.letter) {
        const list = alphaTarget() || createAlphaList(ALPHA_DEFAULT_LIST);
        putAlpha(list.id, key, true);
        ps.history[ps.history.length - 1].listId = list.id;
      } else if (p.story) { // a story list: yours, or My stories made (2026-11-27)
        const list = storyTarget() || createStoryList('My stories');
        changeStoryList(list.id, (l) => { if (!l.stories.includes(key)) l.stories.push(key); });
        ps.history[ps.history.length - 1].listId = list.id;
      } else {
        setInTarget([key], true, ps.of); // makes My words (or My phrases) if there's none
        ps.history[ps.history.length - 1].listId = targetList(ps.of).id;
      }
      ps.added += 1;
      renderPhraseSortTitle();
    }
    ps.i += 1;
    if (ps.i >= ps.queue.length) { // the last one: back to the topic (as Add words)
      const { added } = ps;
      closePhraseSort();
      toast(`${added ? '✓ ' : ''}${ofCount(ps.of, added)} added to '${ofTargetName(ps.of)}'`, added ? { tone: 'good' } : {});
      return;
    }
    renderPhraseSort();
    return;
  }
  if (ps.listId) { // a list's Add words: into it, no choices kept
    ps.history.push({ p, yes, wasIn: false, listId: ps.listId });
    if (yes) {
      if (p.letter) putAlpha(ps.listId, key, true);
      else if (p.clf) changeClfList(ps.listId, (l) => { if (!l.clfs.includes(key)) l.clfs.push(key); });
      else if (p.story) changeStoryList(ps.listId, (l) => { if (!l.stories.includes(key)) l.stories.push(key); });
      else changeList(ps.listId, (l) => { if (!l.words.includes(key)) l.words.push(key); });
      ps.added += 1;
    }
    ps.i += 1;
    // The last one answered: straight back to the list, without the end's "All 20 gone through" and
    // Done (2026-11-27, the user's call); a toast says how many went in.
    if (ps.i >= ps.queue.length) {
      const { added, listId } = ps;
      closePhraseSort();
      const what = ofCount(ps.of, added);
      const into = listKindsOf(ps.of).lists().find((l) => l.id === listId)?.name || '';
      toast(`${added ? '✓ ' : ''}${what} added to '${into}'`, added ? { tone: 'good' } : {});
      return;
    }
    renderPhraseSort();
    return;
  }
  const store = loadStore();
  const choices = (store[SORT_CHOICES[ps.of]] ||= {});
  const was = ofTarget(ps.of);
  ps.history.push({ p, yes, prev: choices[key], wasIn: !!(p.story ? was?.stories : was?.words)?.includes(key) });
  choices[key] = yes ? 1 : 0;
  saveStore(store);
  if (yes && p.story) { // Stories from your words: into your story list (My stories made if there's none)
    const list = storyTarget() || createStoryList('My stories');
    changeStoryList(list.id, (l) => { if (!l.stories.includes(key)) l.stories.push(key); });
    ps.history[ps.history.length - 1].listId = list.id;
    ps.added += 1;
    renderPhraseSortTitle();
  } else if (yes) { // in the list now, not at the end
    setInTarget([key], true, ps.of); // makes My phrases (or My words) if there's none
    ps.history[ps.history.length - 1].listId = targetList(ps.of).id;
    ps.added += 1;
    renderPhraseSortTitle(); // a first list made: its name
  }
  ps.i += 1;
  renderPhraseSort();
}

function undoPhraseSort() {
  const ps = phraseSort;
  const last = ps?.history.pop();
  if (!last) return;
  const key = sortKey(last.p);
  if (ps.remove) { // back where it was
    if (!last.yes) {
      const { kind, from } = ps.remove;
      kind.change(from, (l) => {
        if (l[kind.key].includes(key)) return;
        l[kind.key].splice(last.at < 0 ? l[kind.key].length : Math.min(last.at, l[kind.key].length), 0, key);
      });
      ps.added -= 1;
    }
    ps.i -= 1;
    renderPhraseSort();
    return;
  }
  if (ps.move) { // back where it was in this list; out of the other unless it was there before
    if (last.yes) {
      const { kind, from } = ps.move;
      if (!last.wasInTo) kind.change(last.to, (l) => { l[kind.key] = l[kind.key].filter((k) => k !== key); });
      kind.change(from, (l) => {
        if (l[kind.key].includes(key)) return;
        l[kind.key].splice(last.at < 0 ? l[kind.key].length : Math.min(last.at, l[kind.key].length), 0, key);
      });
      ps.added -= 1;
    }
    ps.i -= 1;
    renderPhraseSort();
    return;
  }
  if (ps.intoTarget) {
    if (last.yes && last.p.letter) putAlpha(last.listId, key, false);
    else if (last.yes && last.p.clf) changeClfList(last.listId, (l) => { l.clfs = l.clfs.filter((k) => k !== key); });
    else if (last.yes && last.p.story) changeStoryList(last.listId, (l) => { l.stories = l.stories.filter((k) => k !== key); });
    else if (last.yes) changeList(last.listId, (l) => { l.words = l.words.filter((k) => k !== key); });
    if (last.yes) {
      ps.added -= 1;
    }
    ps.i -= 1;
    renderPhraseSort();
    return;
  }
  if (ps.listId) {
    if (last.yes && last.p.letter) putAlpha(last.listId, key, false);
    else if (last.yes && last.p.clf) changeClfList(last.listId, (l) => { l.clfs = l.clfs.filter((k) => k !== key); });
    else if (last.yes && last.p.story) changeStoryList(last.listId, (l) => { l.stories = l.stories.filter((k) => k !== key); });
    else if (last.yes) changeList(last.listId, (l) => { l.words = l.words.filter((k) => k !== key); });
    if (last.yes) {
      ps.added -= 1;
    }
    ps.i -= 1;
    renderPhraseSort();
    return;
  }
  const store = loadStore();
  const choices = (store[SORT_CHOICES[ps.of]] ||= {});
  if (choices[key] && !last.wasIn) { // out of the list it went into, though another's chosen since
    if (last.p.story) changeStoryList(last.listId, (l) => { l.stories = l.stories.filter((k) => k !== key); });
    else changeList(last.listId, (l) => { l.words = l.words.filter((k) => k !== key); });
    ps.added -= 1;
  }
  if (last.prev === undefined) delete choices[key];
  else choices[key] = last.prev;
  saveStore(store);
  ps.i -= 1;
  renderPhraseSort();
}

// A swipe: the card follows the finger across (a vertical drag scrolls, touch-action: pan-y), tinted
// green to the right, red to the left; let go past PS_SWIPE and it goes that way and answers, else it
// springs back. A tap that doesn't move is a tap (its play button, a lit word).
// Flashcards' swipe (2026-11-28, the user's request: "swiping on a card should work the same as left
// nav or right nav buttons"): a swipe left on the card is ›, right is ‹ (goNext, goPrev), only while
// they show and work (Browse and Recall, not Recognition or Type; not with one card). The card
// follows the finger across; let go past CARD_SWIPE and the next card slides in from that side,
// short of it springs back. A drag more up than across is left to scroll (touch-action: pan-y), and
// the click after a swipe is swallowed, so it doesn't also turn the card. A shortcut beside the
// buttons (style guide §2), as One by one's swipe.
const CARD_SWIPE = 60; // px across that decides it
export function bindCardSwipe() {
  const card = els.card;
  let from = null;
  let dx = 0;
  // Recognition and Type swipe too (2026-11-28, the user's pick): left skips the card, unanswered,
  // to the next (advance, as an answer does; it comes round again in its pass); right goes back to the
  // card before as it was left (streamBack, the same day), or springs back at the stream's start.
  const canGo = () => state.queue.length > 1 && (answeringMode() || (!!els.nextBtn.getClientRects().length && !els.nextBtn.disabled));
  card.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary || !canGo()) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId, across: false };
    dx = 0;
  });
  card.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    dx = e.clientX - from.x;
    if (!from.across) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(e.clientY - from.y) > Math.abs(dx)) { from = null; return; } // a scroll
      from.across = true;
      card.setPointerCapture(e.pointerId);
      card.classList.add('swiping');
    }
    if (!EINK()) card.style.transform = `translateX(${dx}px)`; // E-ink: the card stays put, not redrawn at every step
  });
  const end = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const across = from.across;
    from = null;
    if (!across) return;
    swallowClicks(300); // not a turn of the card
    card.classList.remove('swiping');
    if (Math.abs(dx) < CARD_SWIPE || e.type === 'pointercancel' || !canGo()) {
      card.style.transform = ''; // springs back (.card's transition)
      return;
    }
    const next = dx < 0;
    if (answeringMode()) {
      if (!next && !state.trail.length) {
        card.style.transform = '';
        return;
      }
      state.answerSeq += 1; // cancels a pending move on after an answer
      if (next) advance();
      else streamBack();
    } else if (next) goNext();
    else goPrev();
    if (STILL()) {
      card.style.transform = '';
      return;
    }
    // The new card comes in from the side the finger left from.
    card.classList.add('swiping');
    card.style.transform = `translateX(${next ? 48 : -48}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      card.classList.remove('swiping');
      card.style.transform = '';
    }));
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}

// A card swiped right for Yes, left for No: it follows the finger, tilting, lit green or red past
// PS_SWIPE, then flies off that way and `answer(yes)` (at once with reduced motion); short of it, it
// springs back. Only while `can()`; `alive()` once it's off (the dialog or run may have closed).
// One by one's first; Vocabulary's run's too (2026-11-28, the user's call: "we should allow swiping
// for yes / no actions"). Whoever draws the next card clears the transform and classes.
export function bindYesNoSwipe(card, { can, answer, alive = can }) {
  let from = null;
  let dx = 0;
  card.addEventListener('pointerdown', (e) => {
    if (!can() || e.button !== 0) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId, across: false };
    dx = 0;
  });
  card.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    dx = e.clientX - from.x;
    if (!from.across) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(e.clientY - from.y) > Math.abs(dx)) { from = null; return; } // a scroll
      from.across = true;
      card.setPointerCapture(e.pointerId);
      card.classList.add('swiping'); // no easing while it follows the finger (Cards' .card has one)
    }
    if (!EINK()) card.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`; // E-ink: still; its edge says Yes or No
    card.classList.toggle('ps-yes', dx > PS_SWIPE);
    card.classList.toggle('ps-no', dx < -PS_SWIPE);
  });
  const end = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const across = from.across;
    from = null;
    if (!across) return;
    swallowClicks(300); // not a tap on what was under the finger
    card.classList.remove('swiping');
    if (Math.abs(dx) < PS_SWIPE || e.type === 'pointercancel' || !can()) {
      card.classList.remove('ps-yes', 'ps-no');
      card.style.transform = '';
      return;
    }
    const yes = dx > 0;
    if (STILL()) return answer(yes);
    card.classList.add('ps-going');
    card.style.transform = `translateX(${yes ? '120%' : '-120%'}) rotate(${yes ? 12 : -12}deg)`;
    setTimeout(() => { if (alive()) answer(yes); }, 180);
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}

export function bindPhraseSortSwipe() {
  const card = els.psCard;
  bindYesNoSwipe(card, { can: () => !!phraseSort?.queue[phraseSort.i], alive: () => !!phraseSort, answer: answerPhraseSort });
  card.addEventListener('click', (e) => {
    if (e.target.closest('button, .ps-word')) return; // a word opens its dialog
    const p = phraseSort?.queue[phraseSort.i];
    if (p) speak(sortSay(p)); // the card: play it
  });
  els.psNo.addEventListener('click', () => answerPhraseSort(false));
  els.psYes.addEventListener('click', () => answerPhraseSort(true));
  els.psUndo.addEventListener('click', undoPhraseSort);
  els.psChange.addEventListener('click', () => {
    const { move, of } = phraseSort;
    if (move) { // Move items: where the rest go, for this dialog only (no list of its own here)
      openListChooser({ title: `Move ${of} to`, kind: move.kind, current: move.to, exclude: move.from,
        pick: (id) => { move.to = id; renderPhraseSortTitle(); els.psChange.focus({ preventScroll: true }); } });
      return;
    }
    openListChooser({
      title: `Add ${of} to`, kind: listKindsOf(of), current: ofTarget(of)?.id,
      pick: (id) => { ofSetTarget(of, id); renderPhraseSortTitle(); els.psChange.focus({ preventScroll: true }); },
    });
  });
  els.phraseSort.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closePhraseSort));
}

// "Add to 'My phrases'?" with Change beside it (the user's call, 2026-11-26: "keep the list name in
// title… add a change button… reuse that dialog"; for an hour it was an Add to [list] dropdown). The
// list is your phrase list (targetList): Change makes another that (setTarget), so Add all and a
// bookmark go there too. With none yet, My phrases, made by the first Add.
function renderPhraseSortTitle() {
  const remove = phraseSort?.remove;
  if (remove) {
    els.phraseSortTitle.textContent = `Remove from '${remove.kind.lists().find((l) => l.id === remove.from)?.name || ''}'?`;
    return;
  }
  const move = phraseSort?.move;
  if (move) {
    els.phraseSortTitle.textContent = `Move to '${move.kind.lists().find((l) => l.id === move.to)?.name || ''}'?`;
    return;
  }
  const into = phraseSort?.listId && listKindsOf(phraseSort.of).lists().find((l) => l.id === phraseSort.listId);
  els.phraseSortTitle.textContent = `Add to '${into ? into.name : ofTargetName(phraseSort?.of || 'phrases')}'?`;
}

export function handlePhraseSortKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const p = phraseSort.queue[phraseSort.i];
  const act = { escape: closePhraseSort, backspace: undoPhraseSort, u: undoPhraseSort,
    ...(p ? { arrowright: () => answerPhraseSort(true), y: () => answerPhraseSort(true), arrowleft: () => answerPhraseSort(false),
      n: () => answerPhraseSort(false), p: () => speak(sortSay(p)) } : {}) }[e.key.toLowerCase()];
  if (!act) return;
  e.preventDefault();
  act();
}
