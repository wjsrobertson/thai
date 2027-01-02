// Back and forward through the places you've been (Settings → Install & Update → Dev features; 2027-01-02).
import { stopAudio } from './audio.js';
import { closeLessons, lessonsOpen, setLessonBack } from './lessons.js';
import { renderGrammar } from './grammar-page.js';
import { nudgeTopEdge, pageNow, sectionEngines, setView, STUDY_KINDS } from './nav.js';
import { goClfPage, clfData } from './classifiers.js';
import { fitCardText, startQuiet } from './cards.js';
import { isInstalled } from './offline.js';
import { foldTryNext, tryNextShown } from './progress.js';
import { reloadFlashcards, resolveScope, selectDeck } from './scopes.js';
import { closeSettings, settingsPlace, showSettingsPlace } from './settings.js';
import { els, state } from './state.js';
import { getPreferences, getSettings, setPreferences } from './store.js';
import { onSoloStory } from './story-practice.js';
import { putTrySet, trySetNow } from './try-next.js';
import { EINK, lineIcon, popEl, swallowClicks } from './ui.js';
import { setVocabPass } from './vocab.js';
import { atEdge, backButtons, DIALOG_SWIPE, EDGE, hideWordPop, popPlace, popRestore, wordPop } from './word-dialog.js';
import { renderWordlist } from './wordlist.js';

// The user: "you know what would be ideal is back and forward buttons throughout the app", then "I feel like the top would be
// a better place for it", and behind Dev features first. ← and → at the ends of a phone's top row (Home and Vocabulary, which
// have none, get one with their name), beside Home on a wider screen.
//
// A step is a page, a topic (a list, an Alphabet set, a Grammar chapter…), or a story, a word or Settings opened over it. Learn | List |
// Cards isn't one, nor is flipping a card, an answer or a setting: a place remembers which of its pages it was on, how
// far down, and what was open over it. Closing a dialog, or a page's own ‹, is a step back, so → has it again.
//
// How it's kept up: nothing says "I'm going somewhere". placeChanging(), called as anything that can move starts (and by
// every click and key), notes the place as it is, and once the move is over (settle) the place there is compared with it.
// So a link that changes the section, then the topic, then opens a story is one step.
//
// In a browser each place is an entry in its history too, so its own back button, Alt+← and a Safari tab's edge swipe do the
// same; till now Back left the app. Not once installed: there are no such buttons there, and iOS might add a swipe of its own. The
// edges are ours there (bindEdgeSwipe).
// Places are this visit's: ← starts with nowhere to go (`base`). After a reload the browser still has its entries, for its own
// back button: those open the page, without what was over it.
//
// With it on, the pages' own ‹ are gone (styles.css, .trail-on; the user, 2027-01-02: "'check words you know' and many others don't
// need the back buttons any more"), but for a swipe right, which was theirs (bindPageSwipe). Some were also the only way to a
// section's front page, once you'd left and come back: its tab is that now (toFront).
let trail = [];       // the places, the browser's history entries by number (after a reload, none before `at`)
let at = -1;          // the one showing; -1 while it's off
let base = 0;         // the first ← goes back to: where this visit began
let timer = 0;        // a move under way, to look at once it's over (settle)
let moving = false;   // a place being put back: no step of its own
let closing = false;  // the press that started it was a ‹ or Escape
let going = 0;        // when history was last told to move for a place already showing (a dialog closed), till it says it has
let covered = false;  // the press that's under way closed something (the picker) over the row
const inBrowser = () => !isInstalled();

// What of each section's choices a place keeps: its page, and its set, chapter or drill. `SETS` makes another place.
const PREFS = {
  stories: ['storyPage'], alphabet: ['alphaPage', 'alphaSet', 'alphaBase', 'alphaQuiz', 'writeListIndex'], tones: ['tonePage', 'toneDeck'],
  grammar: ['grammarPage', 'grammarChapter'], classifiers: ['clfPage', 'clfSet'], time: ['timePage', 'timeKind'], numbers: ['numberPage'],
  typing: ['typingPage', 'typingChoice'],
};
const SETS = ['alphaSet', 'toneDeck', 'grammarChapter', 'clfSet', 'typingChoice'];
const VOCAB = ['vocabRun', 'vocabPhraseOf', 'vocabPhrases', 'vocabPhraseShown', 'vocabStories', 'vocabStoryShown', 'vocabFamilies', 'vocabFamilyAll', 'vocabFromHome'];
const VOCAB_HOME = { vocabRun: null, vocabPhrases: null, vocabStories: null, vocabFamilies: 0, vocabFromHome: false };
const pick = (from, keys) => Object.fromEntries(keys.map((k) => [k, from[k]]));

function placeNow() {
  const page = pageNow();
  const p = {
    page, view: state.view, section: state.section, kind: state.kind, scroll: window.scrollY,
    prefs: pick(getPreferences(), PREFS[page] || []), lessons: [...lessonsOpen], pop: popPlace(), settings: settingsPlace(),
  };
  if (STUDY_KINDS.includes(page)) Object.assign(p, { scope: state.currentDeckId, trySet: trySetNow(), wordShown: state.wordShown });
  if (page === 'stories') Object.assign(p, { run: state.storyPractice, solo: onSoloStory() ? state.storyPractice.ids[0] : null });
  if (page === 'home') p.shown = tryNextShown();
  if (page === 'dictionary') p.dict = pick(state, ['dictLang', 'dictLetter', 'dictQuery']);
  if (page === 'grammar' && state.view === 'grammar' && state.grammarQuiz?.run) p.quiz = state.grammarQuiz; // a section's quiz
  if (page === 'typing') p.run = state.typingRun?.fromKeys ? null : state.typingRun;
  if (page === 'vocab') {
    p.vocab = pick(state, VOCAB);
    if (p.vocab.vocabRun?.dialog) p.vocab.vocabRun = null; // Check new words, a dialog over the stories' list
    p.pass = getPreferences().vocabPasses?.[p.vocab.vocabRun?.id] || null; // going through a list again
  }
  return p;
}

// The place under any dialog, by what makes it another; and which of its pages and all that's on it, which doesn't.
const vocabPart = (v) => (!v ? '' : v.vocabRun ? `run ${v.vocabRun.id}` : v.vocabPhrases ? `of ${v.vocabPhraseOf}` : v.vocabStories ? 'stories' : v.vocabFamilies ? 'families' : '');
const pageId = (p) => JSON.stringify([p.page, p.scope, p.trySet?.set, p.solo, p.dict?.dictLetter, vocabPart(p.vocab), p.quiz?.run.section.title, ...SETS.map((k) => p.prefs[k])]);
const partId = (p) => JSON.stringify([p.view, p.prefs, p.dict, p.vocab && [p.vocab.vocabPhrases, p.vocab.vocabStories, p.vocab.vocabFamilies]]);
// What's over it, a layer each: Settings and its section, or the word dialog's pages.
const layers = (p) => [...(p.settings ? ['settings', ...(p.settings.cat ? [`settings ${p.settings.cat}`] : [])] : []), ...(p.pop || []).map((x) => x.id)];
const same = (a, b) => !!a && !!b && pageId(a) === pageId(b) && layers(a).join() === layers(b).join();
// A list deleted since, or a topic left out of the app
const gone = (p) => !!p?.scope && !p.trySet && !resolveScope(p.scope);

// A dialog closed, or the one before shown again: the same page, its pages on top fewer.
function closed(was, now) {
  const [a, b] = [layers(was), layers(now)];
  return pageId(was) === pageId(now) && partId(was) === partId(now) && b.length < a.length && b.every((id, i) => id === a[i]);
}

export const placeAt = () => at; // for the tests

export function placeChanging() {
  if (at < 0 || moving || timer) return;
  const now = placeNow();
  if (same(now, trail[at])) trail[at] = now; // as it's left: its page, how far down
  timer = setTimeout(settle);
}

function settle() {
  timer = 0;
  if (at < 0) return;
  if (going && performance.now() - going < 500) { // history's still moving for the last one: after it
    timer = setTimeout(settle, 20);
    return;
  }
  const back = closing;
  closing = false;
  const was = trail[at];
  const now = placeNow();
  if (same(now, was)) {
    trail[at] = now;
    return;
  }
  const shut = closed(was, now);
  if (shut || back) {
    // Where it goes back to: the last such place, with only what was over this page since.
    let i = at - 1;
    while (i > 0 && trail[i] && !same(trail[i], now) && pageId(trail[i]) === pageId(was)) i -= 1;
    if (i >= 0 && same(trail[i], now)) {
      const by = i - at;
      trail[i] = now;
      at = i;
      if (inBrowser()) { going = performance.now(); history.go(by); }
      paint();
      return;
    }
  }
  // Closed to a page that was never on its own (Home's story opens over Stories): in the story's place, so ← is Home. And a
  // place that's gone (its list just deleted) isn't one to go back to.
  const instead = shut || gone(was);
  if (!instead) at += 1;
  trail.length = at;
  trail[at] = now;
  if (inBrowser()) history[instead ? 'replaceState' : 'pushState'](entry(now), '');
  paint();
}

// What the browser keeps of a place: plain data, for after a reload.
const entry = (p) => ({ trail: at, place: { ...pick(p, ['page', 'view', 'section', 'kind', 'scope', 'prefs', 'dict']), scroll: 0, lessons: [], pop: null } });

// Something open that isn't a place (the word dialog and Settings are): Back closes that.
const over = () => state.moreOpen || !els.grammarMenu.hidden || !els.toneDeckMenu.hidden || !!document.querySelector('.modal:not([hidden], #settings-modal, #word-modal)');
const overlaid = () => !wordPop && over();

// The next place that way, past any that's gone; -1 with none.
function placeThatWay(by) {
  let i = at + by;
  while (gone(trail[i])) i += by;
  return i < base || i >= trail.length ? -1 : i;
}

function step(by) {
  if (timer) { clearTimeout(timer); settle(); }
  const i = placeThatWay(by);
  if (i < 0) return false;
  if (inBrowser()) history.go(i - at);
  else show(i, trail[i]);
  return true;
}
// A swipe right on a page that had a ‹; false where there's nowhere to go back to (or it's off), for the ‹'s own way.
export const stepBack = () => at > base && step(-1);

// A tab, or More's row: the section's front page, not the run, list or letter it was left on, which ← has (the ‹ that went there
// is gone). True if there was one.
export function toFront(view) {
  const inside = at >= 0 && ((view === 'vocab' && !!vocabPart(state)) || (view === 'dictionary' && !!state.dictLetter));
  if (!inside) return false;
  stopAudio();
  if (view === 'vocab') Object.assign(state, VOCAB_HOME); // a list gone through again is paused, its row says
  else state.dictLetter = null;
  return true;
}

function onPop(e) {
  going = 0;
  const i = e.state?.trail;
  if (at < 0 || i === undefined || i === at) return; // off; not one of these; or a dialog closed, which shows already
  if (overlaid()) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    going = performance.now();
    history.go(at - i);
    return;
  }
  clearTimeout(timer);
  timer = 0;
  const now = placeNow();
  const from = at;
  if (i < base) base = 0; // the browser's own button, to before the reload: on from there
  const old = trail[i] ? null : e.state.place; // from before it
  show(i, trail[i] || old);
  if (old && i !== 0 && same(now, old)) { // Home as it opened, over an older Home: nothing would seem to happen
    going = performance.now();
    history.go(Math.sign(i - from));
  }
}

// A place put back. Its choices first, then the page, then what was over it.
function show(i, place) {
  const now = placeNow();
  if (same(now, trail[at])) trail[at] = now; // as it's left: a swipe, or the browser's button, is no click to note it on (placeChanging)
  const back = i < at;
  moving = true;
  try {
    const other = pageId(now) !== pageId(place) || partId(now) !== partId(place);
    hideWordPop();
    if (now.settings && (other || !place.settings)) {
      closeSettings();
      if (state.settingsOpen) return; // its topics changed: the app's reloading
    }
    if (other) showPage(now, place, back);
    if (place.settings) showSettingsPlace(place.settings);
    if (place.pop) popRestore(place.pop);
  } finally {
    moving = false;
    closing = false;
  }
  at = i;
  trail[i] = placeNow(); // as it is now, should something in it be gone
  paint();
}

function showPage(now, place, back) {
  const { page, scope } = place;
  startQuiet();
  stopAudio();
  // Left by ←, as by its own ‹: a list for now gives Words back its topic, Vocabulary's pages close.
  if (back && page !== now.page) {
    const own = now.scope?.startsWith('try:') && getPreferences().tryFrom?.[now.kind];
    if (own) selectDeck(own);
    if (now.page === 'vocab') Object.assign(state, VOCAB_HOME);
  }
  // A list being gone through again ends there, as by its ‹ (the user's call, 2026-11-26); → takes it up again.
  if (back && now.pass && vocabPart(now.vocab) !== vocabPart(place.vocab)) setVocabPass(now.vocab.vocabRun.id, null);
  if (place.pass) setVocabPass(place.vocab.vocabRun.id, place.pass);
  const p = getPreferences();
  const otherSet = SETS.some((k) => k in place.prefs && place.prefs[k] !== p[k]);
  setPreferences(place.prefs);
  if (otherSet) delete sectionEngines[page]; // its cards start afresh, as on choosing one
  if (page !== now.page) setLessonBack({ page, to: null, open: new Map(place.lessons), left: null }); // its open section (arriveLessons)
  else if (page === 'grammar' && otherSet) {
    closeLessons();
    place.lessons.forEach(([key, id]) => lessonsOpen.set(key, id));
  }
  if (page === 'home') foldTryNext(place.shown);
  if (page === 'dictionary') {
    Object.assign(state, place.dict);
    els.dictSearch.value = state.dictQuery || '';
  }
  if (page === 'typing') state.typingRun = place.run || null;
  if (page === 'stories' && place.run) state.storyPractice = place.run;
  if (page === 'vocab') Object.assign(state, place.vocab || VOCAB_HOME);
  if (place.trySet && putTrySet(place.trySet)) state.flashScopeId = null; // that name's other words
  // The topic before leaving where it's this section's already, as Cards keeps what it has for a section left (useSection).
  const choose = () => { if (scope && state.kind === place.kind && resolveScope(scope) && (state.currentDeckId !== scope || (place.trySet && state.flashScopeId === null))) selectDeck(scope); };
  choose();
  if (page === 'classifiers' && !clfData) goClfPage(place.prefs.clfPage); // after a reload
  else setView(place.view, { section: place.section });
  choose();
  if (otherSet && state.section === page && state.view === 'flashcards') { reloadFlashcards(); fitCardText(); }
  if (page === 'vocab') state.vocabFromHome = !!place.vocab?.vocabFromHome;
  if (page === 'grammar' && state.grammarQuiz !== (place.quiz || null) && (place.quiz || state.grammarQuiz?.run)) { // after setView, which ends a section's
    state.grammarQuiz = place.quiz || null;
    if (state.view === 'grammar') renderGrammar();
  }
  if (place.view === 'wordlist' && place.wordShown > state.wordShown) {
    state.wordShown = place.wordShown;
    renderWordlist();
  }
  window.scrollTo(0, place.scroll);
  nudgeTopEdge();
}

// ---------- the buttons ----------

const ARROWS = { back: ['Back', -1, 'M19.5 12h-15M11 5.5 4.5 12l6.5 6.5'], forward: ['Forward', 1, 'M4.5 12h15M13 5.5l6.5 6.5-6.5 6.5'] };
function arrow(way) {
  const [label, by, path] = ARROWS[way];
  const b = Object.assign(document.createElement('button'), { type: 'button', className: `trail-btn trail-${way}`, title: label });
  b.setAttribute('aria-label', label);
  b.append(lineIcon('page-icon', '0 0 24 24', path));
  b.addEventListener('click', () => { if (!covered) step(by); });
  return b;
}
function build() {
  if (document.querySelector('.trail-btn')) return;
  for (const row of document.querySelectorAll('.section-bar, .dict-top, .time-top, .vocab-top, .settings-head, .page-top')) {
    row.prepend(arrow('back'));
    row.append(arrow('forward'));
  }
  document.querySelector('.topbar h1').append(arrow('back'), arrow('forward'));
}
function paint() {
  const page = pageNow();
  document.querySelectorAll('.trail-back').forEach((b) => { b.disabled = at <= base; });
  document.querySelectorAll('.trail-forward').forEach((b) => { b.disabled = at >= trail.length - 1; });
  els.pageTopName.textContent = document.querySelector(`.tab[data-view="${page}"] .tab-label`)?.textContent || '';
}

// ---------- from the screen's edges ----------

// Installed, a drag in from the left edge is ← and from the right edge →, on every page (the user, 2027-01-02: "does left / right swipe
// for page back/forward work in most places? where does it not and can it be made to"), as Safari's own are in a tab. Further in, a
// swipe is what's under it: a card's, a row's, the clock's. Only with somewhere to go that way: with none, it's theirs from the edge too.
// The page stays put, its rows being fixed: an arrow comes out of the edge, and fills once letting go will do it.
// Not from a bar (its taps close what's open, on the press), a slider, a Menu row's grip, or what's drawn on, whose margin still does.
const NOT_FROM = '.tabs, .topbar, .section-bar, .dict-top, .time-top, .vocab-top, .page-top, #write-canvas, .menu-grip, input[type=range]';
// -1 or 1 if a touch there is one's start, else 0. A dialog or Settings goes back by its own swipe, which moves it with the finger.
export function edgeWay(touch) {
  const by = atEdge(touch) ? -1 : touch.clientX > window.innerWidth - EDGE ? 1 : 0;
  if (!by || at < 0 || inBrowser() || placeThatWay(by) < 0 || over() || touch.target.closest(NOT_FROM)) return 0;
  if (document.documentElement.classList.contains('kb')) return 0; // a drag puts the keyboard away first (dragClosesKeyboard)
  return by < 0 && (wordPop || state.settingsOpen) ? 0 : by;
}

function bindEdgeSwipe() {
  const chip = popEl('div', 'edge-arrow');
  chip.setAttribute('aria-hidden', 'true');
  let g = null;
  const stop = () => { g = null; chip.remove(); };
  // Before the card or the row under it hears of it, as bindPageSwipe.
  document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && edgeWay(e)) e.stopPropagation(); }, { capture: true });
  document.addEventListener('touchstart', (e) => {
    stop(); // a second finger too
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const by = edgeWay(t);
    if (!by) return;
    e.stopPropagation();
    g = { by, x: t.clientX, y: t.clientY, across: false, d: 0 };
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    const d = (g.x - t.clientX) * g.by;
    if (!g.across) {
      if (Math.hypot(d, t.clientY - g.y) < 10) return;
      if (d <= Math.abs(t.clientY - g.y) || !e.cancelable) { g = null; return; } // it scrolls
      g.across = true;
      const back = g.by < 0;
      chip.className = `edge-arrow ${back ? 'from-left' : 'from-right'}`;
      chip.replaceChildren(lineIcon('page-icon', '0 0 24 24', ARROWS[back ? 'back' : 'forward'][2]));
      chip.style.top = `${g.y}px`;
      document.body.append(chip);
    }
    if (e.cancelable) e.preventDefault();
    g.d = d;
    chip.classList.toggle('ready', d >= DIALOG_SWIPE);
    const out = EINK() ? 1 : Math.min(1, Math.max(0, d / DIALOG_SWIPE)); // E-ink: out at once, not redrawn at every step
    chip.style.setProperty('--out', out.toFixed(3));
  }, { passive: false });
  const end = (e) => {
    if (!g) return;
    const { by, across, d } = g;
    stop();
    if (!across) return;
    swallowClicks(300); // not a tap on what was under the finger
    if (e.type === 'touchend' && d >= DIALOG_SWIPE) step(by);
  };
  document.addEventListener('touchend', end);
  document.addEventListener('touchcancel', end);
}

// Dev features on or off: as the app starts, and from Settings.
export function applyBackForward() {
  const on = getSettings().devFeatures === true;
  document.documentElement.classList.toggle('trail-on', on);
  if (on === at >= 0) return;
  clearTimeout(timer);
  timer = going = 0;
  trail = [];
  at = -1;
  if (inBrowser()) history.scrollRestoration = on ? 'manual' : 'auto'; // show() puts each place where it was
  if (!on) return;
  build();
  at = base = inBrowser() ? history.state?.trail ?? 0 : 0; // reloaded: its entry, and those before it, are still the browser's
  trail[at] = placeNow();
  if (inBrowser()) history.replaceState(entry(trail[at]), '');
  paint();
}

export function bindBackForward() {
  bindEdgeSwipe();
  window.addEventListener('popstate', onPop);
  window.addEventListener('pointerdown', () => { covered = overlaid(); }, true); // a press on the row closes the picker, and that's all
  for (const type of ['click', 'keydown']) {
    window.addEventListener(type, (e) => {
      if (at < 0 || moving) return;
      if (type === 'click' ? e.target.closest?.(backButtons()) : e.key === 'Escape') closing = true;
      placeChanging();
    }, true);
  }
}
