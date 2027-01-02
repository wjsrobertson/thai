// Moving about: the pages, the tab bar, and the phone's More list.
import { alphaPageNow } from './alphabet-learn.js';
import { ownSection, renderAlphabet, SECTION_PREFS, sectionHasDirection, sectionHasMode } from './alphabet.js';
import { stopAudio } from './audio.js';
import { placeChanging, toFront } from './back-forward.js';
import {
  advance, answeringMode, currentCard, fitCardText, ORDER_MODES, rebuildCurrentQueue, renderCard, renderReviewOnly, reviewOnlySignature,
  startQuiet,
} from './cards.js';
import { clfData, goClfPage, paintClfSwitch, renderClf, stopReadAllClf } from './classifiers.js';
import { listedTopic } from './data.js';
import { renderDictionary } from './dictionary.js';
import { paintGrammarSwitch, renderGrammar, toggleGrammarMenu } from './grammar-page.js';
import { arriveLessons, lessonTop } from './lessons.js';
import { listOpened } from './lists.js';
import { renderNumbers } from './numbers-page.js';
import { foldTryNext } from './progress.js';
import { renderToday } from './recall.js';
import { enterReview, reloadFlashcards, renderDeckButton, resolveScope, scopeKind, storiesScopeId } from './scopes.js';
import { closeSettings, openSettings } from './settings.js';
import { renderSetup, setupPending } from './setup.js';
import { spQuiet } from './speaking.js';
import { els, state } from './state.js';
import { getPreferences, setPreferences } from './store.js';
import { isPassage, renderReading, stopReadStories, storyRunOn } from './stories.js';
import { getStoryLists } from './story-lists.js';
import { onSoloStory } from './story-practice.js';
import { renderStudyLearn } from './study-learn.js';
import { renderTimeSection } from './time-page.js';
import { paintToneSwitch, renderTones } from './tones-page.js';
import { keysPractice, renderTyping } from './typing-page.js';
import { PHONE_LAYOUT, TOUCH_SCREEN } from './ui.js';
import { closeVocabCheck } from './vocab-stories.js';
import { renderVocab } from './vocab.js';
import { hideWordPop } from './word-dialog.js';
import { freshListCards, renderWordlist, stopReadAloud } from './wordlist.js';

// Whose cards the Cards engine holds. Words', Phrases', Stories' (2026-11-22) and the Alphabet's
// each keep theirs (place, mode, direction, Recall stream, the List page's cards) while another's are
// in; one starts afresh on its first visit, in its saved mode and direction (the Alphabet's own,
// prefs.alphaOrderMode, alphaDirection; the three sections share prefs.orderMode, direction), on the
// section's choice (state.currentDeckId: setView swaps it in first).
const ENGINE_STATE = ['cards', 'listCards', 'flashScopeId', 'queue', 'pos', 'showingBack', 'orderMode', 'direction', 'relearn', 'carry', 'trail', 'ahead', 'modeSnap', 'brought', 'learnAnswers', 'review', 'reviewOnlySig'];
export const sectionEngines = {};
function useSection(section) {
  if (state.section === section) return;
  sectionEngines[state.section] = Object.fromEntries(ENGINE_STATE.map((k) => [k, state[k]]));
  state.section = section;
  els.stage.dataset.section = section;
  const saved = sectionEngines[section];
  if (saved) {
    Object.assign(state, saved);
  } else {
    const p = getPreferences();
    const [mode, dir] = (SECTION_PREFS[section] || ['orderMode', 'direction']).map((k) => p[k]);
    Object.assign(state, {
      orderMode: ORDER_MODES.includes(mode) && sectionHasMode(section, mode) ? mode : 'practice',
      direction: ['th-en', 'en-th', 'listen'].includes(dir) && sectionHasDirection(section, dir) ? dir : 'th-en',
      cards: [], queue: [], pos: 0, showingBack: false, flashScopeId: null, relearn: new Map(), carry: [], trail: [], ahead: [],
      modeSnap: { practice: null, test: null, type: null }, brought: null, learnAnswers: new Map(), review: null, reviewOnlySig: '',
    });
  }
  els.stage.dataset.order = state.orderMode;
  els.orderButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.order === state.orderMode ? 'true' : 'false'));
  els.directionButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.direction === state.direction ? 'true' : 'false'));
  if (saved) {
    // The "none in Cards" message is the stage's, so it's redrawn for this section even in Recall,
    // which has no renderCard: it was the other's, the Topics message over the Alphabet's Recall
    // and none on Topics' empty one (the user's report, 2026-10-20).
    renderReviewOnly();
    if (state.orderMode !== 'review') renderCard();
  } else {
    reloadFlashcards();
  }
  renderToday();
}

// ---------- the phone's More list ----------

// More, the phone's last tab, lists the pages without a tab of their own (Home and Settings since
// 2026-10-22; the user's call, 2026-10-14, so new pages fit; Dictionary and Time since 2026-11-22, the
// user's call, for Phrases and Stories). Its tab is lit while one of them shows (markMore), but not on
// Home as the app opens: only once you've been somewhere else and come back (the user's call,
// 2026-10-22; `state.leftHome`). On a wider screen (2026-11-22) it's a list under its tab of what has
// no tab there. Which sections are tabs and which are here is the user's since 2026-12-16 (Settings → Menu;
// index.html's MENU): .no-phone and .no-desk leave a row or a tab out of that layout.
export const moreRows = () => [...els.moreItems].filter((b) => !b.classList.contains(PHONE_LAYOUT.matches ? 'no-phone' : 'no-desk'));
const moreViews = () => new Set(moreRows().map((b) => b.dataset.view).filter(Boolean));

export function openMore() {
  state.moreOpen = true;
  // Under its tab on a wider screen, its left edge kept on screen (styles.css); a phone's sits on the bar.
  const r = els.tabMore.getBoundingClientRect();
  els.moreMenu.style.setProperty('--more-top', `${Math.round(r.bottom + 6)}px`);
  els.moreMenu.style.setProperty('--more-left', `${Math.round(Math.max(8, Math.min(r.left, innerWidth - 248)))}px`);
  els.moreMenu.hidden = false;
  document.documentElement.classList.add('more-open');
  els.tabMore.setAttribute('aria-expanded', 'true');
  markMore();
  if (!TOUCH_SCREEN) moreRows()[0].focus();
}

export function closeMore(refocus = false) {
  if (!state.moreOpen) return;
  state.moreOpen = false;
  els.moreMenu.hidden = true;
  document.documentElement.classList.remove('more-open');
  els.tabMore.setAttribute('aria-expanded', 'false');
  if (refocus) els.tabMore.focus();
}

export function markMore() {
  const here = state.settingsOpen ? 'settings' : pageNow();
  els.tabMore.classList.toggle('current', moreViews().has(pageNow()) && (pageNow() !== 'home' || state.leftHome));
  for (const b of els.moreItems) {
    if ((b.dataset.view || b.dataset.action) === here) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
}

export function pickMore(b) {
  closeMore();
  if (b.dataset.href) { location.href = b.dataset.href; return; } // a page outside the app: Speaking's mock-up (2026-12-14)
  if (b.dataset.action === 'settings') {
    if (state.settingsOpen) return;
    els.tabMore.focus({ preventScroll: true }); // where focus returns when Settings closes
    openSettings();
    return;
  }
  if (state.settingsOpen) closeSettings();
  if (toFront(b.dataset.view) && b.dataset.view === pageNow()) window.scrollTo(0, 0);
  goTo(b.dataset.view);
}

// The Topics section (2026-10-14, the user's calls; "Study" for a day, still its internal name): the
// topic's List, Cards and Reading as one section, its pages picked by the .study-switch.
const STUDY_VIEWS = new Set(['wordlist', 'flashcards', 'reading', 'learn']); // 'learn': Words' and Phrases' lessons (2026-12-20)
// Words, Phrases and Stories, sections of their own (2026-11-22, the user's call: "the Words section is
// getting too cumbersome"; till then the topic picker's Words | Phrases | Stories, in one section),
// Words and Phrases each with List | Cards; Stories Read only (the user's calls, the same day: Stories
// "doesn't need the Read|List|Cards buttons", then "Phrases and Words don't need the Read section
// now"; for a few hours all three had all three, Words' and Phrases' Read the stories that use a
// topic's words or a list's phrases, a story list's List and Cards its stories' words). Each keeps its
// choice (kindScopes, prefs.scopes), its page (prefs.pages) and its Cards (useSection).
export const STUDY_KINDS = ['words', 'phrases', 'stories'];
const kindPage = (kind) => {
  if (kind === 'stories') return 'reading';
  const p = getPreferences();
  const page = p.pages?.[kind] ?? (kind === 'words' ? p.studyPage : null); // studyPage: the one section's, before
  return page === 'flashcards' || page === 'learn' ? page : 'wordlist';
};

// The page a tab, a home card or More's row names: Words, Phrases, Stories and the Alphabet open on
// whichever of their pages you were last on.
// Another page from the tab bar, More or Home starts at its top (2026-12-01, the user's report: Home
// opened as far down as Vocabulary had been scrolled, so on an iPhone its cards were under the status
// bar, which iOS 26 fades: "the very top of this page is faded black").
export function goTo(view) {
  const p = getPreferences();
  const from = pageNow();
  if (STUDY_KINDS.includes(view)) setView(kindPage(view), { section: view });
  else if (view === 'alphabet' && p.alphaPage === 'cards') setView('flashcards', { section: 'alphabet' });
  else if (view === 'classifiers' && p.clfPage === 'flashcards') goClfPage('flashcards'); // the page last on (2026-11-29)
  else if (view === 'tones' && p.tonePage === 'cards') setView('flashcards', { section: 'tones' }); // likewise
  else if (view === 'grammar' && p.grammarPage === 'cards') setView('flashcards', { section: 'grammar' });
  else setView(view);
  if (pageNow() !== from) {
    window.scrollTo(0, lessonTop());
    nudgeTopEdge();
  }
}

// iOS 26 decides whether to fade the page's top under the status bar (no solid bar there) only when it
// scrolls: Home's or Vocabulary's state stayed on the next page till then (2026-12-01, the user: "if I
// scroll down the list pages … and back up the fading is gone. It stays gone until I browse to home
// page or Vocabulary"). So a new page is scrolled 1px and back, which makes it look again. A page too short
// to scroll is 1px taller meanwhile (html.nudging, mobile.css): skipped till 2026-12-17, Tones' Learn had the
// fade over its page switch (the user's screenshot). html.scrolled isn't touched meanwhile (markScrolled).
export let nudgingTop = false;
export function nudgeTopEdge() {
  if (!TOUCH_SCREEN || !PHONE_LAYOUT.matches) return;
  requestAnimationFrame(() => {
    if (window.scrollY !== 0 || nudgingTop) return;
    const root = document.documentElement;
    nudgingTop = true;
    root.classList.toggle('nudging', root.scrollHeight <= window.innerHeight);
    window.scrollTo(0, 1);
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      // A moment before the page is its own height again, so iOS has both scrolls first.
      setTimeout(() => { root.classList.remove('nudging'); nudgingTop = false; }, 100);
    });
  });
}

// Which tab's page is showing: List, Cards and Read are their section's; the Alphabet's Cards page is the Alphabet's.
export const pageNow = () => (ownSection() ? state.section : STUDY_VIEWS.has(state.view) ? state.kind : state.view);

// Each section's choice as the app opens: its saved one (prefs.scopes), or before 2026-11-22 the one
// choice the sections shared (prefs.currentDeckId) if it's of that kind, or the first topic of its
// kind (Stories': your first story list, or Words' topic). A topic that was split or regrouped lists
// its old ids in `formerIds` (decks.json), so a saved one still resolves. Stories can show a word
// topic (its stories), not a phrase one.
export function startScopes(prefs) {
  const ofKind = (id, kind) => {
    if (!id || isPassage(id)) return null;
    const scope = resolveScope(id) || resolveScope(state.decks.find((d) => d.formerIds?.includes(id))?.id);
    if (!scope || scope.kind === 'all') return null;
    const k = scope.kind === 'stories' ? 'stories' : scopeKind(scope);
    return k === kind || (kind === 'stories' && k === 'words') ? scope.id : null;
  };
  const saved = prefs.scopes || {};
  const old = prefs.currentDeckId;
  const first = (phrases) => state.decks.find((d) => listedTopic(d) && !!d.phrases === phrases)?.id || null;
  const words = ofKind(saved.words, 'words') || ofKind(old, 'words') || first(false);
  const storyList = getStoryLists()[0];
  return {
    words,
    phrases: ofKind(saved.phrases, 'phrases') || ofKind(old, 'phrases') || first(true),
    stories: ofKind(saved.stories, 'stories') || (old?.startsWith('stories:') && ofKind(old, 'stories'))
      || (storyList ? storiesScopeId(storyList.id) : words),
  };
}

// Another section's choice in: the one showing keeps its own (and its Add words) for its return.
function switchKind(kind) {
  if (kind === state.kind) return;
  if (state.reading.active) stopReadAloud();
  if (storyRunOn()) stopReadStories();
  state.kindAdding[state.kind] = state.addingTo;
  state.kind = kind;
  state.currentDeckId = state.kindScopes[kind] || null;
  state.addingTo = state.kindAdding[kind] || null;
}

// ---------- view switching ----------

// The list of yours (or topic, or set) the page coming up shows, for the lists' order (listOpened): coming back to one is using it.
function listOnShow() {
  const { view, section } = state;
  if (view === 'alphabet' || (view === 'flashcards' && section === 'alphabet')) return getPreferences().alphaSet;
  if (view === 'classifiers' || (view === 'flashcards' && section === 'classifiers')) return getPreferences().clfSet;
  if (view === 'wordlist' || view === 'flashcards' || (view === 'reading' && !onSoloStory())) return state.currentDeckId;
  return null;
}

// `section`: a kind, Words, Phrases or Stories, for its List, Cards or Read (the one showing, or last
// shown, if not given); or on Cards, the Alphabet's (its Cards page). Anywhere else the engine holds
// the last kind's (useSection).
export function setView(view, { section = state.kind } = {}) {
  placeChanging(); // for back and forward, before anything moves (app/back-forward.js)
  if (setupPending() && view !== 'home') view = 'home'; // the setup first: nowhere else till it's done (2026-12-03)
  const leaving = state.view;
  const leavingSection = state.section;
  const leavingKind = state.kind;
  const leavingPage = pageNow();
  if (leaving === 'typing' && view !== 'typing' && keysPractice()) state.typingRun = null; // Keys' practice, left part-way: back at Keys on return (2026-12-21)
  // Quiet from the start, as switchKind and useSection below can draw a card that says itself; kept only
  // if the tab changes (below).
  const quietAsBefore = startQuiet();
  if (view !== 'flashcards' && ownSection(section)) section = state.kind;
  if (!ownSection(section)) switchKind(section); // before useSection, whose first visit loads the kind's choice
  // Stories is one view, 'reading', its Read | Listen | Build within it (storyPage, 2026-12-01); Words and
  // Phrases have no Read.
  if (section === 'stories' && STUDY_VIEWS.has(view)) view = 'reading';
  else if (!ownSection(section) && view === 'reading') view = 'wordlist';
  const kindChanged = state.kind !== leavingKind;
  const wasCards = leaving === 'flashcards';
  // Leaving a Cards page (Flashcards, or the Alphabet's): Recall's audio stops, and a Recognition
  // card's pending move waits for the return (below).
  if (wasCards && (view !== 'flashcards' || section !== leavingSection)) {
    if (state.review) stopAudio();
    state.answerSeq += 1;
    if (document.activeElement === els.typeBox) els.typeBox.blur(); // and a phone's keyboard goes
  }
  useSection(section);
  const entering = view === 'flashcards' && (!wasCards || section !== leavingSection);
  state.view = view;
  listOpened(listOnShow());
  if (view !== 'home') foldTryNext(); // Try next's Show more folds on leaving Home
  if (view !== 'home') state.leftHome = true; // Home lights More from now on (markMore)
  els.stage.dataset.view = view;
  els.stage.dataset.kind = state.kind;
  const page = pageNow();
  if (page === leavingPage) quietAsBefore(); // the same tab: as it was
  else arriveLessons(page);
  els.tabs.forEach((t) => {
    t.setAttribute('aria-selected', t.dataset.view === page ? 'true' : 'false');
  });
  markMore();
  els.alphaSection.hidden = view !== 'alphabet';
  if (view === 'alphabet') renderAlphabet();
  els.studyPageButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.studyPage === view ? 'true' : 'false'));
  const alphaPage = view !== 'alphabet' ? 'cards' : alphaPageNow() === 'cards' ? 'letters' : alphaPageNow();
  els.alphaPageButtons.forEach((b) => b.setAttribute('aria-checked', b.dataset.alphaPage === alphaPage ? 'true' : 'false'));
  els.studyLearnSection.hidden = view !== 'learn';
  if (view === 'learn') renderStudyLearn(); // each time: Words' lesson or Phrases', with the section lessonsOpen has
  els.wordlistSection.hidden = view !== 'wordlist';
  if (view === 'wordlist' && (leaving !== 'wordlist' || kindChanged)) { // a list's words may have changed meanwhile
    freshListCards();
    state.takenOut.clear();
    state.addedHere.clear();
    renderWordlist();
  }
  els.readingSection.hidden = view !== 'reading';
  els.dictSection.hidden = view !== 'dictionary';
  if (view === 'dictionary') renderDictionary();
  els.timeSection.hidden = view !== 'time';
  if (view === 'time') renderTimeSection();
  els.numbersSection.hidden = view !== 'numbers';
  if (view === 'numbers') renderNumbers();
  els.typingSection.hidden = view !== 'typing';
  if (view === 'typing') renderTyping();
  else if (document.activeElement === els.tyBox) els.tyBox.blur(); // a phone's keyboard goes with the page
  if (leaving === 'tones' && view !== 'tones') spQuiet(); // the microphone closes with Speak's page
  els.tonesSection.hidden = view !== 'tones';
  paintToneSwitch();
  if (view === 'tones') renderTones();
  toggleGrammarMenu(false);
  els.grammarSection.hidden = view !== 'grammar';
  paintGrammarSwitch();
  if (view === 'grammar') renderGrammar();
  els.clfSection.hidden = view !== 'classifiers';
  if (clfData) paintClfSwitch();
  if (view === 'classifiers') renderClf();
  else stopReadAllClf();
  els.vocabSection.hidden = view !== 'vocab';
  if (view !== 'vocab') state.vocabFromHome = false; // gone elsewhere since: Done is Vocabulary's own again
  if (view !== 'vocab' && state.vocabRun?.dialog) { // Check new words' dialog doesn't outlast its page
    state.vocabRun = null;
    closeVocabCheck();
  }
  if (view === 'vocab') renderVocab();
  if (view === 'home') renderSetup(); // the first-time setup, or Progress
  if (view === 'reading') renderReading();
  else hideWordPop();
  if (view !== 'wordlist' && state.reading.active) stopReadAloud();
  if (view !== 'reading' && storyRunOn()) stopReadStories();
  renderDeckButton(); // Flashcards' button can say Everything
  if (view === 'flashcards') fitCardText(); // laid out only now if the card was hidden
  // Words added to or taken out of Review elsewhere (Wordlists, Review) apply on coming back.
  if (entering && state.flashScopeId && reviewOnlySignature() !== state.reviewOnlySig) {
    rebuildCurrentQueue();
    renderReviewOnly();
  }
  // Flashcards reopens in the mode you left, where you left it (the user's request, 2026-10-08;
  // that morning it always opened on Browse and leaving ended the streams). Direction is kept too
  // (prefs, like the mode).
  if (entering) {
    if (state.orderMode === 'review') enterReview(); // Recall's stream: its card, or a new stream
    if (answeringMode()) {
      const c = currentCard();
      if (c && state.learnAnswers.has(c.key)) advance(); // answered (and saved) just before leaving
    }
    if (state.orderMode === 'type' && !TOUCH_SCREEN) els.typeBox.focus({ preventScroll: true }); // a phone's keyboard waits for a tap
  }
  setPreferences({ view, section, kind: state.kind, ...(STUDY_VIEWS.has(view) && !ownSection(section) ? { pages: { ...getPreferences().pages, [state.kind]: view } } : {}) });
}
