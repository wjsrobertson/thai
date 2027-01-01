// Vocabulary: stories you can read with the words you know.
import { cardKey } from './data.js';
import { PROGRESS_SOLID } from './day-log.js';
import { isPersonName } from './dictionary.js';
import { knownLook, knownMap, multiCard, VOCAB_ASIDE, vocabWordCard } from './known.js';
import { goTo } from './nav.js';
import { ofCount, ofTargetName, openSort } from './one-by-one.js';
import { itemKeyOf } from './review.js';
import { deckOfId } from './scopes.js';
import { els, state } from './state.js';
import { loadStore, saveStore } from './store.js';
import { showStoryPop } from './stories.js';
import { changeStoryList, createStoryList, storySaveButton, storyTarget } from './story-lists.js';
import { confirmDialog, fmtCount, plural, popEl, reviewIcon, setModalOpen, toast } from './ui.js';
import { fromWordsTile } from './vocab-lists.js';
import { renderVocab, setVocabPass, startVocabRun } from './vocab.js';
import { placeUnderRow, showWordPop } from './word-dialog.js';

// ---------- Stories from your words (2026-11-29) ----------
// The user's request, after "stories ranked by what you know" was suggested: "'Stories from your words'
// in vocabulary - a bit like the 'Phrases from your words' feature". A story has a median of 29 words
// against a phrase's two to five, so all known or one short would find almost nothing (knowing the
// most-used 1,500: 5 with every word known). The lists are by how few new words instead (the user's
// calls, 2026-11-29): **Ready**, 0 or 1 new word, and **Almost**, 2 or 3. Known is a Yes in Vocabulary
// only (Recall's progress may count later); a word not answered is new. Each different word once,
// however often it comes (KISS, the user's call). A story's words are the ones its reader lets you tap:
// each token of its passage with a card of the story's own (a compound card such as ต่อมา, whose parts
// the passage splits, isn't one). Knowing the most-used 1,500: 41 ready and 111 almost.
// Sorted as the phrases are (store.storyChoices, story id -> 1 added, 0 not), into your story list.
export const VOCAB_STORY_PAGE = 20;
const VOCAB_STORY_READY = 1;  // new words at most, for Ready
const VOCAB_STORY_ALMOST = 3; // and for Almost
const STORY_OPENERS = 10;     // words at most in Home's "words that open stories"
const STORY_OPENERS_MIN = 2;  // and the stories they must open for it to be offered
let storyWordCache = null; // story id -> its words' Thai, each once, in the order they come
let storyWordCard = null;  // Thai -> a story's card for it, for a word with no topic card shown (vocabWordCard)
let storyOwnCards = null;  // story id -> Thai -> its own card for the word: the meaning it has there (2026-12-21)

export function storyWordsOf(d) {
  if (!storyWordCache) { // every story's at once, so storyWordCard has every word
    storyWordCache = new Map();
    storyWordCard = new Map();
    storyOwnCards = new Map();
    for (const x of state.decks) if (x.passage) storyWordsOf(x);
  }
  if (!storyWordCache.has(d.id)) {
    const own = new Map(d.cards.map((c) => [c.thai, c]));
    storyOwnCards.set(d.id, own);
    const out = new Set();
    for (const line of d.passage) {
      for (const chunk of line.th.split(' ')) {
        for (const tok of chunk.split('|')) { // as renderReader reads them: a label's colon off, _ a space
          const w = (tok.endsWith(':') ? tok.slice(0, -1) : tok).replace(/_/g, ' ');
          if (!own.has(w)) continue;
          out.add(w);
          if (!storyWordCard.has(w)) storyWordCard.set(w, own.get(w));
        }
      }
    }
    storyWordCache.set(d.id, [...out]);
  }
  return storyWordCache.get(d.id);
}

// Every story with its new words (those not answered Yes), Ready's and Almost's, fewest new first,
// then fewest words, then by title.
// A story's word is known in the meaning it has there (Known by meaning, 2026-12-21): หลัง the classifier is new
// in a story about houses though its "back" is known. `known` is by spelling (any meaning; Try next's and Home's
// count a card solid on Flashcards too, `solid`); where the spelling's answers are by card, the story's own decides.
export function storyKnows(d, t, known, look, solid = false) {
  return wordKnown(t, storyOwnCards?.get(d.id)?.get(t), known, look, solid);
}
// The same of a word and the card that says its meaning (a line's: storyExamples, word-dialog.js).
// A person's name is never new (2027-01-01, the user's call: "Names only"): แนน "Nan (nickname)" counted as a word to learn.
export function wordKnown(t, card, known, look, solid = false) {
  if (card && isPersonName(card)) return true;
  if (known[t] !== 1) return false;
  const c = look.split(t) && card;
  if (!c || look.card(c) === 1) return true;
  return solid && (loadStore().items?.[itemKeyOf(cardKey(c), 'th-en')]?.s || 0) >= PROGRESS_SOLID;
}
// The card a story's new word opens and is asked by: its own where the spelling has several, else as Most used shows it.
export const storyNewCard = (d, t) => (multiCard(t) && storyOwnCards?.get(d.id)?.get(t)) || storyWordShown(t).card;

export function vocabStorySets(known = knownMap(), { solid = false } = {}) {
  const ready = [];
  const almost = [];
  const far = []; // too many new for either, but within reach of a few words (storyOpeners)
  const look = knownLook();
  for (const d of state.decks) {
    if (!d.passage) continue;
    const words = storyWordsOf(d);
    const missing = words.filter((t) => !storyKnows(d, t, known, look, solid));
    if (missing.length > VOCAB_STORY_READY + STORY_OPENERS) continue;
    (missing.length <= VOCAB_STORY_READY ? ready : missing.length <= VOCAB_STORY_ALMOST ? almost : far).push({ story: d, words, missing });
  }
  const order = (a, b) => a.missing.length - b.missing.length || a.words.length - b.words.length || a.story.name.localeCompare(b.story.name);
  return { ready: ready.sort(order), almost: almost.sort(order), far };
}

// The few words that would make the most more stories Ready (2027-01-01, the user: "only suggest learning <= 10 words as it can
// be quite hard to learn words… only suggest if it would help with reading new stories"), for Home's Try next: { cards, stories },
// or null. `sets` is vocabStorySets', `wanted` which stories count (not read, not turned down), `learning` whether a card's been
// started: those lead, so the words suggested are kept to until they're known, rather than new ones each day.
// One at a time, the word in most stories, one nearly Ready counting far more than one with many to go; then any that turned
// out to open nothing is dropped. Not the best set there is, but quick (10 to 30 ms on a desktop). Knowing the most used 1,000, 50 chosen so took the
// Ready stories from 70 to 124, and the next 50 most used to 77.
export function storyOpeners(sets, { wanted = () => true, learning = () => false } = {}) {
  const cards = new Map(); // key -> card
  const aside = new Set(); // keys of those not to suggest
  const left = [...sets.almost, ...sets.far].filter((x) => wanted(x.story)).map(({ story, missing }) => ({
    story, need: new Set(missing.map((t) => {
      const card = storyNewCard(story, t);
      const key = cardKey(card);
      if (!cards.has(key) && (!state.cardIndex.has(key) || setAside(card))) aside.add(key);
      cards.set(key, card);
      return key;
    })),
  })).filter((x) => ![...x.need].some((k) => aside.has(k)));
  const rests = left.map((x) => new Set(x.need)); // what's still new in each, as words are picked
  const opened = (picked) => left.filter((x) => [...x.need].filter((k) => !picked.has(k)).length <= VOCAB_STORY_READY);
  const picked = new Set();
  while (picked.size < STORY_OPENERS) {
    const worth = new Map();
    for (const rest of rests) {
      const over = rest.size - VOCAB_STORY_READY;
      if (over < 1 || over > STORY_OPENERS - picked.size) continue; // Ready already, or out of reach
      for (const k of rest) worth.set(k, (worth.get(k) || 0) + (learning(cards.get(k)) ? 1.5 : 1) / over ** 2);
    }
    if (!worth.size) break;
    const best = [...worth].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    picked.add(best);
    for (const rest of rests) rest.delete(best);
  }
  let stories = opened(picked);
  for (const k of [...picked].reverse()) {
    picked.delete(k);
    if (opened(picked).length < stories.length) picked.add(k);
  }
  stories = opened(picked).map((x) => x.story);
  return stories.length >= STORY_OPENERS_MIN ? { cards: [...picked].map((k) => cards.get(k)), stories } : null;
}
// A word only a dialect's or slang's topics have: not one to suggest to everyone, as Most used doesn't.
function setAside(card) {
  const topics = (state.cardIndex.get(cardKey(card))?.deckIds || []).map(deckOfId).filter((d) => d && !d.passage);
  return topics.length > 0 && topics.every((d) => VOCAB_ASIDE.has(d.category) || d.category === 'Slang & Swearing');
}

const storyChoices = () => loadStore().storyChoices || {};
// Dealt with, as the phrases' (phraseDone): sorted, or in your story list already (2026-11-30).
function storyDone(choices = storyChoices(), have = new Set(storyTarget()?.stories || [])) {
  return (s) => s.story.id in choices || have.has(s.story.id);
}

function vocabStoryList(kind, sets = vocabStorySets(), { done = false } = {}) {
  const isDone = storyDone();
  return sets[kind].filter((s) => done || !isDone(s));
}

// The page's row, under the phrases': as theirs, hidden till a story is in either list.
export function renderStoryPanel(known) {
  const sets = vocabStorySets(known);
  // Always shown (2026-11-29, the user couldn't find it: hidden till a story was within 3 new words, which takes about 500
  // words known); with none yet, it doesn't open.
  const n = (k) => vocabStoryList(k, sets).length; // not sorted yet
  const empty = !sets.ready.length && !sets.almost.length;
  fromWordsTile(els.vocabStoryPanel, 'Stories', empty ? ['None yet'] : [`${fmtCount(n('ready'))} ready`, `${fmtCount(n('almost'))} almost`],
    n('ready') || n('almost') ? () => openVocabStories('ready') : null);
}

// Over a run left part-way or the phrases' list, both of which showed instead when it was opened from Home (till
// 2026-12-23). The run's place is kept (vocabPasses), to continue from Vocabulary's page.
export function openVocabStories(kind, { fromHome = false } = {}) { // fromHome: Done goes back to Home
  state.vocabRun = null;
  state.vocabPhrases = null;
  state.vocabFamilies = 0;
  state.vocabFromHome = fromHome;
  state.vocabStories = kind;
  state.vocabStoryShown = VOCAB_STORY_PAGE;
  renderVocab();
  window.scrollTo(0, 0);
}

export function leaveVocabStories() {
  state.vocabStories = null;
  if (state.vocabFromHome) {
    goTo('home');
    return;
  }
  renderVocab();
  window.scrollTo(0, 0);
}

// A list: Ready | Almost with their counts, what it is, Check new words, Select into list and Add all
// to list, then the stories as Read's rows, each with its new words under it (a tap opens the word,
// whose "I know this word" moves the story up), 20 at a time.
export function renderVocabStories() {
  const kind = state.vocabStories;
  const sets = vocabStorySets();
  els.vocabStoryKinds.forEach((b) => {
    const k = b.dataset.storyKind;
    b.setAttribute('aria-checked', String(k === kind));
    b.replaceChildren(popEl('span', 'seg-kind-name', k === 'ready' ? 'Ready' : 'Almost'), popEl('span', 'seg-kind-count', fmtCount(vocabStoryList(k, sets).length))); // as Phrases' (2026-12-04)
  });
  els.vocabStoryHelp.textContent = kind === 'ready'
    ? 'Stories where you know every word, or all but one. Tap a new word to see it, and if you know it, say so there.'
    : 'Stories with two or three words you don\'t know yet. Learn those, and they\'re ready to read.';
  const list = vocabStoryList(kind, sets, { done: state.vocabStoryShowDone });
  const choices = storyChoices();
  const isDone = storyDone(choices);
  const unsorted = list.filter((s) => !isDone(s)); // not sorted, nor in your list
  // Check new words: a Vocabulary run over the new words here you haven't answered, which count as new
  // till you do. Most of a story's new words are these, so a minute of Yes and No moves stories up.
  const known = knownMap();
  const unanswered = storyUnanswered(list, known);
  els.vocabStoryCheck.hidden = !unanswered.length;
  els.vocabStoryCheck.textContent = `Check new words · ${fmtCount(unanswered.length)}`;
  els.vocabStoryCheck.title = `Say whether you know the ${plural(unanswered.length, 'word')} in these stories you haven't answered yet`;
  els.vocabStoryCheck.onclick = () => checkStoryWords(storyUnanswered(vocabStoryList(state.vocabStories), knownMap()));
  // Select into list and Add all to list, as the phrases' (a bookmark, the list's name in the title).
  const toSort = storySortQueue(list);
  els.vocabStorySort.hidden = !toSort.length;
  els.vocabStorySort.replaceChildren(reviewIcon(), 'Select into list');
  els.vocabStorySort.title = `Go through the ${ofCount('stories', toSort.length)} not in '${ofTargetName('stories')}' one at a time, adding the ones you want`;
  els.vocabStorySort.onclick = () => openSort('stories', storySortQueue(vocabStoryList(state.vocabStories)));
  els.vocabStoryAdd.hidden = !unsorted.length;
  els.vocabStoryAdd.replaceChildren(reviewIcon(), 'Add all to list');
  els.vocabStoryAdd.title = `Add them all to '${ofTargetName('stories')}'`;
  els.vocabStoryAdd.onclick = () => addAllVocabStories(unsorted.map((s) => s.story.id));
  const done = sets[kind].filter(isDone).length; // sorted, or in your list already
  els.vocabStoryDoneToggle.hidden = !done;
  els.vocabStoryDoneToggle.textContent = `${state.vocabStoryShowDone ? 'Hide' : 'Show'} ${fmtCount(done)} already sorted`;
  const rows = list.slice(0, state.vocabStoryShown).map((s) => vocabStoryEntry(s, choices, isDone));
  if (!list.length && !done) {
    rows.push(Object.assign(document.createElement('div'), { className: 'reading-empty',
      textContent: kind === 'ready' ? 'None yet: say which words you know, and the stories you can read come here.' : 'None two or three words short.' }));
  }
  els.vocabStoryRows.replaceChildren(...rows);
  const left = list.length - state.vocabStoryShown;
  els.vocabStoryMore.hidden = left <= 0;
  els.vocabStoryMore.textContent = `Show ${Math.min(left, VOCAB_STORY_PAGE)} more · ${fmtCount(left)} left`;
}

// A story's row: Read's (its title, what it's about, the bookmark, ›), its new words under it in the
// same card, each tappable. Opened, its new words are highlighted in it (showStoryPop's markNew).
function vocabStoryEntry(s, choices, isDone) {
  const d = s.story;
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const entry = el('div', 'reading-entry vs-entry');
  entry.dataset.id = d.id;
  const head = el('div', 'reading-head');
  const item = el('button', 'reading-item');
  item.type = 'button';
  item.setAttribute('aria-haspopup', 'dialog');
  const main = el('span', 'reading-item-main');
  const name = el('span', 'reading-item-name');
  name.append(el('span', 'reading-item-title', d.name));
  main.append(name, el('span', 'reading-item-desc', d.description || ''));
  item.append(main, el('span', 'reading-item-chevron', '›'));
  item.lastChild.setAttribute('aria-hidden', 'true');
  item.addEventListener('click', () => showStoryPop(item, d, { markNew: true }));
  head.append(item, storySaveButton(d));
  const line = el('p', 'vs-new');
  if (!s.missing.length) line.textContent = `No new words · ${plural(s.words.length, 'word')}`;
  else {
    line.append(s.missing.length === 1 ? 'New word: ' : 'New words: ');
    s.missing.forEach((t, i) => {
      if (i) line.append(' · ');
      const card = storyNewCard(d, t);
      const w = el('span', 'vp-missing', t);
      w.lang = 'th';
      w.tabIndex = 0;
      w.setAttribute('role', 'button');
      w.title = `${t}: ${card.english}`;
      const open = (e) => {
        e.preventDefault();
        showWordPop(w, card);
      };
      w.addEventListener('click', open);
      w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
      line.append(w, ` ${card.english}`);
    });
  }
  const choice = choices[d.id];
  if (isDone(s)) { // one in your list without being sorted: In list
    entry.classList.add('vp-chosen');
    line.append(el('span', 'vp-chosen-tag', choice === undefined ? 'In list' : choice ? 'Added' : 'Not added'));
  }
  const body = el('div', 'vs-body'); // what a swipe moves, inside the card's border (app/row-swipe.js)
  body.append(head, line);
  entry.append(body);
  return entry;
}

// A word as Check new words shows it: Most used's way (vocabWordCard), else the story's own card.
function storyWordShown(thai) {
  const shown = vocabWordCard(thai);
  if (shown) return shown;
  if (!storyWordCard) { const d = state.decks.find((x) => x.passage); if (d) storyWordsOf(d); }
  const card = storyWordCard.get(thai);
  return { card, meanings: [card.english] };
}

// The new words of these stories not answered yet, each once, in the stories' order.
// Where a spelling's answers are by card, by the story's own (2026-12-21), which the run then asks by
// (`.cards` on the list returned: Thai -> that card), so answering it is answering what the story needs.
function storyUnanswered(list, known) {
  const look = knownLook();
  const seen = new Map();
  for (const s of list) {
    for (const t of s.missing) {
      if (seen.has(t)) continue;
      const own = multiCard(t) && storyOwnCards?.get(s.story.id)?.get(t);
      if (own && look.split(t) ? look.card(own) === undefined : known[t] === undefined) seen.set(t, own || null);
    }
  }
  return Object.assign([...seen.keys()], { cards: seen });
}

// Check new words: a run of its own, its words fixed as it begins (so the count holds as stories move
// between the lists), not added to the page's recent lists. Done goes back to the stories.
export const VOCAB_STORY_WORDS = 'story-words';
export let storyCheckSrc = null;
function checkStoryWords(words) {
  if (!words.length) return;
  const own = (t) => words.cards?.get(t);
  storyCheckSrc = { id: VOCAB_STORY_WORDS, name: 'New words in these stories', words: [...words],
    shown: (t) => (own(t) ? { card: own(t), meanings: [own(t).english] } : storyWordShown(t)) };
  setVocabPass(VOCAB_STORY_WORDS, null); // a pass left from an earlier one is for other words
  startVocabRun(VOCAB_STORY_WORDS);
}

// Check new words in a dialog (2026-11-30, the user's call: it opened as a page under the stories'
// list, at its foot, scrolled to and hard to scroll): the run's own parts moved into the dialog's
// body, from under the pinned row to the tab bar on a phone, as One by one's. ✕, the backdrop and
// Escape close it back to the list (closeVocabCheck), its counts and new words brought up to date;
// a word opened from its card closes back to it; Select into from its end opens over it.
export function openVocabCheck() {
  placeUnderRow(els.vocabCheck);
  els.vocabCheckBody.append(els.vocabRun);
  els.vocabCheck.hidden = false;
  setModalOpen(true);
}

export function closeVocabCheck() {
  if (els.vocabCheck.hidden) return;
  els.vocabCheck.hidden = true;
  els.vocabRun.hidden = true;
  els.vocabStories.after(els.vocabRun); // back where it was, for a run of its own
  setModalOpen(!!document.querySelector('.modal:not([hidden])'));
}

function storySortQueue(list) {
  const isDone = storyDone();
  return list.filter((s) => !isDone(s)).map((s) => ({ story: s.story, newWords: s.missing }));
}

// Add all, as the phrases' (addAllVocabPhrases): asks first, then puts in your story list those not in
// it, and counts every one as sorted, so they leave the list.
async function addAllVocabStories(ids) {
  const n = ids.length;
  const outOf = () => { const have = new Set(storyTarget()?.stories || []); return ids.filter((id) => !have.has(id)); };
  const ok = await confirmDialog({
    change: { kind: 'stories', text: () => {
      const name = ofTargetName('stories');
      const out = outOf();
      return {
        title: `Add all to '${name}'?`,
        message: !out.length ? `They're all in '${name}' already. Count the ${ofCount('stories', n)} as sorted, so they leave this list?`
          : out.length === n ? `Add ${n === 1 ? 'this story' : `these ${fmtCount(n)} stories`} to '${name}'? They then count as sorted, so they leave this list.`
          : `Add the ${ofCount('stories', out.length)} not in '${name}' yet? All ${fmtCount(n)} then count as sorted, so they leave this list.`,
        confirmLabel: out.length ? `Add ${fmtCount(out.length)}` : 'Count as sorted',
      };
    } },
  });
  if (!ok) return;
  const out = outOf();
  const store = loadStore();
  const choices = (store.storyChoices ||= {});
  for (const id of ids) choices[id] = 1;
  saveStore(store);
  if (out.length) {
    const list = storyTarget() || createStoryList('My stories');
    changeStoryList(list.id, (l) => { l.stories.push(...out.filter((id) => !l.stories.includes(id))); });
    toast(`✓ ${ofCount('stories', out.length)} added to '${list.name}'`, { tone: 'good' });
  } else {
    toast(`✓ ${ofCount('stories', n)} counted as sorted`, { tone: 'good' });
  }
  if (state.view === 'vocab') renderVocab();
}
