// Scopes: what a page goes through, whether a topic, a group, a category or one of your lists.
import { ALPHA_QUIZZES, alphaQuizNow, onAlphaQuiz } from './alphabet-quiz.js';
import { ALPHA_SETS, alphaListNow, alphaScope, alphaSetNow, onAlphabet, onTones, ownSection } from './alphabet.js';
import { preloadDeckAudio, stopAudio } from './audio.js';
import { placeChanging } from './back-forward.js';
import { bringEntry, buildFlashcardQueue, discardModes, renderCard, renderReviewOnly, resetRecognition } from './cards.js';
import { clfFlashScope, clfSet, clfSetLabel } from './classifiers.js';
import { cardKey, mergeProgressIntoCards, nameUnder, topicIdOf } from './data.js';
import { grammarCardsScope, grammarChapter, onGrammar } from './grammar-page.js';
import { isScriptPiece } from './known.js';
import { kindNoun, listById, listKind } from './lists.js';
import { nextEntry, presentEntry, renderToday, reviewPool } from './recall.js';
import { els, state } from './state.js';
import { getSettings, loadStore, setPreferences } from './store.js';
import { READING_COMMON, renderReading, stopReadStories, storyRunOn } from './stories.js';
import { savedStories, storyListById } from './story-lists.js';
import { onSoloStory } from './story-practice.js';
import { renderToneDeckButton, toneCardsScope } from './tones-page.js';
import { typingChoice } from './typing-page.js';
import { lineIcon, PAGE_ICONS } from './ui.js';
import { isPhraseCard } from './word-dialog.js';
import { renderWordlist, stopReadAloud } from './wordlist.js';

// ---------- scopes: a topic, a group of topics, a whole category, or a list ----------
// List, Cards and Reading show a scope (state.currentDeckId, prefs.currentDeckId). A scope id is a
// topic's id, `group:<category>::<group>`, `cat:<category>`, `list:<id>` (your lists), `stories:<id>`
// (your story lists, resolveStoriesScope), or 'all'
// (every topic: Recognition's wrong answers for a short list). resolveScope() gives { id, kind, name, label,
// description, decks, cards, deckOf }: cards are the decks' cards with repeats dropped (a word in
// two topics counts once), and deckOf maps a card key to the first of the scope's decks with it.
// A list has no decks: its cards are its words, and deckOf each word's first topic.
export const scopeCache = new Map();
export function resolveScope(id) {
  if (!id) return null;
  if (scopeCache.has(id)) return scopeCache.get(id);
  if (id.startsWith('try:')) return resolveTryScope(id); // Try next's words (not cached: they change)
  if (id.startsWith('list:') || id.startsWith('stories:')) {
    const scope = id.startsWith('list:') ? resolveListScope(id) : resolveStoriesScope(id);
    if (scope) scopeCache.set(id, scope);
    return scope;
  }
  const catOf = (d) => d.category || 'Uncategorized';
  let kind = 'topic';
  let name = '';
  let decks = [];
  // A category's or group's All is of one kind (2026-11-22, the picker's Words | Phrases): cat: and
  // group: its word topics, pcat: and pgroup: its topics of phrases.
  const phrasesId = /^p(cat|group):/.test(id);
  const ofKind = (d) => !!d.phrases === phrasesId;
  if (id === 'all') { // every topic's words (distractorPool); Cards and Reading had it as Everything until 2026-10-20
    [kind, name, decks] = ['all', 'Everything', state.decks.filter((d) => !d.passage)];
  } else if (/^p?cat:/.test(id)) {
    [kind, name] = ['category', id.slice(id.indexOf(':') + 1)];
    decks = state.decks.filter((d) => !d.section && catOf(d) === name && ofKind(d));
  } else if (/^p?group:/.test(id)) {
    const [cat, group] = id.slice(id.indexOf(':') + 1).split('::');
    [kind, name] = ['group', group];
    decks = state.decks.filter((d) => !d.section && catOf(d) === cat && d.group === group && ofKind(d));
  } else {
    const d = state.decks.find((x) => x.id === id && !x.section); // one a section took over: a saved choice of it falls back (startScopes)
    if (d) [name, decks] = [d.name, [d]];
  }
  if (!decks.length) return null;
  const deckOf = new Map();
  const cards = [];
  for (const d of decks) {
    for (const c of d.cards) {
      const key = cardKey(c);
      if (deckOf.has(key)) continue;
      deckOf.set(key, d);
      cards.push(c);
    }
  }
  const n = decks.length;
  const many = kind === 'group' || kind === 'category';
  const phrases = kind === 'topic' ? !!decks[0].phrases : phrasesId; // a topic of phrases, or a phrases All
  const scope = {
    id, kind, name, decks, cards, deckOf, phrases,
    description: many ? `All ${n} ${phrases ? 'phrase ' : ''}topics` : kind === 'all' ? 'Every topic' : decks[0].description || '',
    label: many ? `${name} · all ${n} ${phrases ? 'phrase ' : ''}topics` : name,
  };
  scopeCache.set(id, scope);
  return scope;
}
export const currentScope = () => resolveScope(state.currentDeckId);
export const groupScopeId = (cat, group, phrases = false) => `${phrases ? 'p' : ''}group:${cat}::${group}`;
export const catScopeId = (cat, phrases = false) => `${phrases ? 'p' : ''}cat:${cat}`;
// What a choice holds: 'phrases' (a topic of phrases, a phrases All, a phrase list) or 'words' (the
// rest, a story list too: its words, 2026-11-22).
export const scopeKind = (scope) => (scope?.phrases ? 'phrases' : 'words');

let deckById = null;
export const deckOfId = (id) => (deckById ||= new Map(state.decks.map((d) => [d.id, d]))).get(id);

// Try next's sets of words (2026-12-01): the words a suggestion goes over on Flashcards (fading,
// slipping), kept in store.trySets[name] = { label, keys } rather than as lists of yours, which they'd
// clutter. Its own kind, so the List page has no list tools for it.
function resolveTryScope(id) {
  const set = loadStore().trySets?.[id.slice(4)];
  if (!set) return null;
  const wordsOnly = /^try:(fading|slipping)/.test(id); // a set made before 2026-12-28 can have vowels in it
  const cards = [];
  const deckOf = new Map();
  for (const key of set.keys) {
    const entry = state.cardIndex.get(key);
    if (!entry || (wordsOnly && isScriptPiece(entry.card))) continue;
    cards.push(entry.card);
    deckOf.set(key, deckOfId(topicIdOf(entry.deckIds)));
  }
  const phrases = set.kind === 'phrases';
  return { id, kind: 'try', phrases, name: set.label, decks: [], cards, deckOf, description: `${cards.length} ${kindNoun(phrases ? 'phrases' : 'words', cards.length)}`, label: set.label };
}

function resolveListScope(id) {
  const list = listById(id.slice(5));
  if (!list) return null;
  const cards = [];
  const deckOf = new Map();
  // Newest added first, or oldest (Settings → List, the user's call, 2026-10-21: it was oldest).
  // list.words keeps the order they went in; a word put back goes in again, as the newest.
  const keys = getSettings().listOrder === 'oldest' ? list.words : [...list.words].reverse();
  for (const key of keys) {
    const entry = state.cardIndex.get(key);
    if (!entry) continue; // its card was edited or removed
    cards.push(entry.card);
    deckOf.set(key, deckOfId(topicIdOf(entry.deckIds)));
  }
  const n = cards.length;
  const phrases = listKind(list) === 'phrases'; // a phrase list (2026-11-22)
  return { id, kind: 'list', phrases, name: list.name, decks: [], cards, deckOf, description: `${n} ${kindNoun(phrases ? 'phrases' : 'words', n)}`, label: list.name };
}

// One of your story lists (2026-11-22, the user's call: in the picker, Topics | My Words | My Stories,
// rather than a switch on Read): Read shows its stories, newest saved first. Its cards are their
// words, which List and Cards showed till Stories became Read only, the same day (not their phrases), each once, the very common ones left out ("leave out the very common words": READING_COMMON,
// which Read leaves out when it matches stories to a topic). decks are the stories, for the List
// page's headings (groupOf: a word's first story in the list); deckOf is each word's first topic, as a
// word list's is, which grades and Tone Pairs' partners go by. A word's card is its topic's (with its
// note), not the story's copy.
export const storiesScopeId = (id) => `stories:${id}`;
function resolveStoriesScope(id) {
  const list = storyListById(id.slice(8));
  if (!list) return null;
  const decks = savedStories(list);
  const cards = [];
  const deckOf = new Map();
  const groupOf = new Map();
  for (const d of decks) {
    for (const c of d.cards) {
      const key = cardKey(c);
      // Its words only (2026-11-22): a phrase belongs in a phrase list, so Add all stays one kind.
      if (groupOf.has(key) || READING_COMMON.has(c.thai) || isPhraseCard(c)) continue;
      const entry = state.cardIndex.get(key);
      const topic = [deckOfId(topicIdOf(entry?.deckIds))].find((x) => x && !x.passage);
      groupOf.set(key, d);
      deckOf.set(key, topic || d);
      cards.push(topic?.cards.find((t) => cardKey(t) === key) || c);
    }
  }
  const n = decks.length;
  return { id, kind: 'stories', name: list.name, decks, cards, deckOf, groupOf, description: `${n} ${n === 1 ? 'story' : 'stories'}`, label: list.name };
}

// What Cards and Reading show: the topic or list the List page shows, the picker's one choice. Cards
// had Everything as well from 2026-10-07 (prefs.flashcardsBy; every word you'd added), and Reading
// with it in the lists spike (every story, by level); the user dropped it on 2026-10-20 as not useful,
// so the picker is the same on all three pages.
export function flashScope() {
  if (state.section === 'alphabet') return alphaScope();
  if (state.section === 'tones') return toneCardsScope();
  if (state.section === 'grammar') return grammarCardsScope();
  if (state.section === 'classifiers') return clfFlashScope();
  return currentScope();
}

// The topic's cards for the Topics page, and Flashcards': the same list By topic; on Everything
// every topic's cards. Both keep resolveScope's order, so a queue's indices stay valid across a reload.
export function loadCards() {
  if (state.section === 'alphabet') { // the letters, every one (nothing to add first)
    state.cards = mergeProgressIntoCards(alphaScope().cards);
    return;
  }
  if (state.section === 'tones') { // Tones' Cards: the deck of facts in use, every card
    state.cards = mergeProgressIntoCards(toneCardsScope().cards);
    return;
  }
  if (state.section === 'grammar') { // Grammar's Cards: the chapter's patterns, every one
    state.cards = mergeProgressIntoCards(grammarCardsScope().cards);
    return;
  }
  if (state.section === 'classifiers') { // the set's (or list's) classifiers, every one
    state.cards = mergeProgressIntoCards(clfFlashScope().cards);
    return;
  }
  const topic = currentScope();
  state.listCards = topic ? mergeProgressIntoCards(topic.cards) : [];
  state.cards = state.listCards;
}

// A new Flashcards round for its current scope. In Review mode, a new session for it.
export function reloadFlashcards() {
  if (state.review) stopAudio();
  discardModes();
  resetRecognition();
  state.learnAnswers = new Map();
  loadCards();
  state.flashScopeId = flashScope()?.id || null;
  state.queue = buildFlashcardQueue();
  state.pos = 0;
  renderReviewOnly();
  renderCard();
  enterReview();
}

// Changing what Review covers (the topic, the direction, the mode) starts the stream afresh.
// Grades are saved as you go.
export function leaveReviewSession() {
  if (!state.review) return;
  stopAudio();
  state.review = null;
  renderToday();
}

// Recall's stream starts when you choose the mode, a direction or a topic, or come to Flashcards in
// Recall with none running. It's kept while you're in another mode or on another page. `brought` is the card
// (its key) that was on screen in the mode you came from, shown first (bringEntry).
export function enterReview(brought = null) {
  if (state.orderMode !== 'review') return;
  // Back in Recall: carry on with its stream, the same card from its front.
  if (state.review && state.view === 'flashcards' && !bringEntry(brought)) presentEntry();
  if (!state.review && state.view === 'flashcards' && state.cardIndex.size) {
    const pool = reviewPool();
    if (pool.length) {
      state.review = {
        count: 0,             // cards shown so far
        shownAt: new Map(),   // itemKey -> count when last shown
        returnAt: new Map(),  // itemKey -> count from which a missed or hard card comes back
        sinceNew: 0,          // cards since the last new word
        lastKey: null,
        current: null,
        kept: null,           // the stream's own card, while one brought from another mode is shown first
        revealed: false,
        answered: false,
      };
      preloadDeckAudio({ cards: pool.map((e) => state.cardIndex.get(e.key).card) });
      if (!bringEntry(brought)) nextEntry();
    }
  }
  renderToday();
}

// Tones' title: the icon alone where the word won't fit beside its tabs (2026-12-15, the user's call: with
// Speak a fifth tab, a 390-wide phone cut it to "T…"; "getting rid of the title", and on its icon: "do it").
// Only where it doesn't fit, so a wider screen keeps the word. Hidden, not removed: a screen reader still
// says "Tones".
export function fitToneTitle() {
  const l = els.deckButtonLabel;
  l.classList.remove('icon-only');
  if (onTones() && l.scrollWidth > l.clientWidth + 1) l.classList.add('icon-only');
}

// The topic button's name: whole where it fits, else without the start its heading in the picker says (nameUnder,
// 2026-12-24: "Idioms & Proverbs: Words i…" named none of them), so Isan: Food keeps its Isan.
export function fitTopicName() {
  const l = els.deckButtonLabel;
  const { full, short } = l.dataset;
  if (!short) return;
  l.textContent = full;
  if (l.scrollWidth > l.clientWidth + 1) l.textContent = short;
}

// List or Cards on a list for now (openTrySet), which has a ‹ beside its name, back to where it was opened from.
const onTrySet = () => ['wordlist', 'flashcards'].includes(state.view) && !ownSection() && !!state.currentDeckId?.startsWith('try:');

// The topic button: what the page shows (Flashcards can be on Everything).
export function renderDeckButton() {
  els.listBack.hidden = !onTrySet();
  // Tones has nothing to choose: the button is the name, not to be tapped or tabbed to (styles.css).
  const nameOnly = onTones();
  els.deckButton.tabIndex = nameOnly ? -1 : 0;
  els.deckButton.setAttribute('aria-disabled', String(nameOnly));
  els.deckButtonLabel.classList.remove('icon-only');
  delete els.deckButtonLabel.dataset.short; // a topic's, set at the end
  if (onTones()) {
    els.deckButtonLabel.textContent = 'Tones';
    renderToneDeckButton(); // Cards' deck of facts, under the bar
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.tones));
    requestAnimationFrame(fitToneTitle); // once the page's switch is laid out beside it
    return;
  }
  if (onGrammar()) { // its chapter (toggleGrammarMenu)
    els.deckButtonLabel.textContent = grammarChapter().name;
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.grammar));
    return;
  }
  if (state.view === 'typing') { // Typing's choice (2026-12-10): a stage, a set, a topic or list
    els.deckButtonLabel.textContent = typingChoice().name;
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.typing));
    return;
  }
  if (state.view === 'classifiers' || (state.view === 'flashcards' && state.section === 'classifiers')) { // its set (openClfPicker)
    els.deckButtonLabel.textContent = clfSetLabel(clfSet());
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.classifiers));
    return;
  }
  if (onAlphabet()) { // the Alphabet's set or list (renderAlphaPicker); on Quiz, its drill (toggleAlphaQuizMenu)
    els.deckButtonLabel.textContent = onAlphaQuiz() ? ALPHA_QUIZZES.find(([id]) => id === alphaQuizNow())[1] : alphaListNow()?.name || ALPHA_SETS[alphaSetNow()].label;
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.alphabet));
    return;
  }
  if (onSoloStory()) { // Home's suggestion, not from the list or topic chosen here (2026-12-23)
    els.deckButtonLabel.textContent = 'Suggested story';
    els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.reading));
    return;
  }
  const scope = state.view === 'flashcards' || state.view === 'reading' ? flashScope() : currentScope();
  els.deckButtonLabel.textContent = scope?.label || 'Choose a topic';
  const short = scope?.kind === 'topic' ? nameUnder(scope.decks[0]) : '';
  if (short && short !== scope.label) {
    Object.assign(els.deckButtonLabel.dataset, { full: scope.label, short });
    requestAnimationFrame(fitTopicName);
  }
  const icon = !scope ? 'topics' : scope.kind === 'topic' ? (scope.phrases ? 'phrases' : 'topics') : scope.kind === 'list' ? 'mylist' : scope.kind === 'stories' ? 'reading' : 'group';
  els.deckButtonIcon.replaceChildren(lineIcon('page-icon', '0 0 24 24', PAGE_ICONS[icon]));
}

export function selectDeck(deckId) {
  const deck = resolveScope(deckId);
  if (!deck || deck.kind === 'all') return;
  placeChanging();
  if (state.reading.active) stopReadAloud();
  if (storyRunOn()) stopReadStories();
  state.currentDeckId = deckId;
  state.kindScopes[state.kind] = deckId;
  setPreferences({ scopes: { ...state.kindScopes } });
  if (deckId !== state.flashScopeId) reloadFlashcards(); // a new topic starts Cards afresh
  else state.listCards = mergeProgressIntoCards(deck.cards);
  renderDeckButton();
  if (state.orderMode !== 'review' || state.view !== 'flashcards') preloadDeckAudio(deck); // a session preloads its own
  renderWordlist();
  if (state.view === 'reading') { // Reading lists the new topic's stories
    state.readingId = null;
    renderReading();
  }
}
