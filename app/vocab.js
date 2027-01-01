// Vocabulary: its page, a list's dialog, and going through one.
import { queuePageAudio, sampleUrl, sayingNow, speak, speakerPress, speakSpelling, spellingFor, stopAudio } from './audio.js';
import { cardKey, cardSay, nameUnder } from './data.js';
import {
  knownLook, knownMap, knownSenses, knownView, loadVocabFreq, markCards, VOCAB_BANDS, VOCAB_MOST_USED, VOCAB_PRELOAD, vocabFreq,
  vocabIndex, vocabProgress, vocabSource, vocabTotals, vocabWordCard,
} from './known.js';
import { getLists, keyKind, listOpened, listScopeId, recentFirst, reviewButton, setInTarget, targetName, targetWords, toastAdded } from './lists.js';
import { goTo, setView } from './nav.js';
import { bindCardSwipe, bindPhraseSortSwipe, bindYesNoSwipe, openPhraseSort, openSort, wordSortQueue } from './one-by-one.js';
import { openDeckPicker } from './picker.js';
import { renderProgress } from './progress.js';
import { dayLog, endOfStudyDay, itemKeyOf } from './review.js';
import { setupPending } from './setup.js';
import { DAY, els, state } from './state.js';
import { getPreferences, getSettings, loadStore, saveStore, setPreferences } from './store.js';
import { fitPopWord } from './tone-view.js';
import { confirmDialog, fmtCount, plural, speakerIcon, spellIcon, toast, vocabIcon } from './ui.js';
import {
  compoundParts, leaveVocabPhrases, loadCompounds, renderCompoundPanel, renderPhrasePanel, renderVocabPhrases, VOCAB_PHRASE_PAGE,
} from './vocab-lists.js';
import {
  closeVocabCheck, leaveVocabStories, openVocabCheck, renderStoryPanel, renderVocabStories, VOCAB_STORY_PAGE, VOCAB_STORY_WORDS,
} from './vocab-stories.js';
import { hideWordPop, popEnter, popFrom, setVocabPopId, showWordModal, showWordPop, vocabPopId, wordPop } from './word-dialog.js';
import { bindVocabFamilies, leaveVocabFamilies, renderFamilyPanel, renderVocabFamilies } from './word-family.js';

export function renderVocab() {
  const run = state.vocabRun;
  const page = run && !run.dialog; // Check new words' run is in its dialog, over the stories' list
  const phrases = !page && !!state.vocabPhrases;
  const stories = !page && !phrases && !!state.vocabStories;
  const families = !page && !phrases && !stories && !!state.vocabFamilies;
  els.vocabHome.hidden = !!page || phrases || stories || families;
  els.vocabRun.hidden = !run;
  els.vocabPhrases.hidden = !phrases;
  els.vocabStories.hidden = !stories;
  els.vocabFamilies.hidden = !families;
  if (run) renderVocabRun({ say: false }); // coming back to a run: the word, not its sound again
  if (page) return;
  if (phrases) {
    renderVocabPhrases();
    return;
  }
  if (stories) {
    renderVocabStories();
    return;
  }
  if (families) {
    renderVocabFamilies();
    return;
  }
  renderVocabHome();
  if (!vocabFreq) loadVocabFreq().then(() => { if (state.view === 'vocab' && !state.vocabRun) renderVocabHome(); });
  if (!compoundParts) loadCompounds().then(() => { if (compoundParts && state.view === 'vocab') renderCompoundPanel(); });
}

// The page (tidied 2026-11-22, the user's call: "it is unwieldy"; each list was a card with its bars,
// Start or Continue and an Again row, the phrases' panel and a paragraph of help at the foot): the
// count; Phrases from your words, a row; then one panel of rows, Most used and the topics and lists
// gone through lately (vocabSourceRow), with ＋ Another topic or list at its foot. Slang & Swearing had
// a row of its own after Most used till 2026-11-26 (the user's call; vocabLeftOut).
const vocabRecent = () => (getPreferences().vocabRecent || []).filter((id) => id !== VOCAB_MOST_USED);
function renderVocabHome() {
  const known = knownMap();
  const t = vocabTotals();
  // One line (the user's call, 2026-11-26: "this massive title is not needed… 'you know 18 words'").
  els.vocabTotal.textContent = `You know ${plural(t.words, 'word')}`; // words only, not phrases (the user's call, the same day)
  els.vocabIntro.hidden = t.words >= VOCAB_INTRO_WORDS;
  const look = knownLook();
  const now = vocabNowId(look);
  els.vocabNow.replaceChildren(...[vocabSourceRow(now, look, { now: true })].filter(Boolean));
  els.vocabSources.replaceChildren(...[now === VOCAB_MOST_USED ? null : vocabSourceRow(VOCAB_MOST_USED, look), ...vocabTree(look)].filter(Boolean));
  if (!els.vocabSources.childElementCount) els.vocabSources.append(Object.assign(document.createElement('p'), { className: 'vocab-phrase-help', textContent: 'Go through any topic, or a list of yours, too.' }));
  renderPhrasePanel(known);
  renderStoryPanel(known);
  renderCompoundPanel();
  renderFamilyPanel();
  if (vocabPopId && wordPop) showVocabPop(vocabPopId, vocabRowButton(vocabPopId), { refresh: true });
}
const VOCAB_INTRO_WORDS = 50; // known: what the page is for has been seen by then
// The list at the top, to carry on with (2027-01-01): the last gone through; once that's all answered, Most used. It's in its
// place among the topics below too, so nothing there comes and goes, but for Most used, which is in one or the other.
function vocabNowId(look) {
  const id = getPreferences().vocabLast;
  const info = vocabRecent().includes(id) && vocabRowInfo(id, look); // not one taken off the page since
  return info && info.goText !== 'See' ? id : VOCAB_MOST_USED;
}
export const vocabRowButton = (id) => els.vocabHome.querySelector(`.vocab-row[data-id="${CSS.escape(id)}"] .vocab-row-main`);

// The rest of the page in a tree (2026-11-30, the user's call: "the vocabulary page gets unwieldy when
// you have lots of topics added… keep the 'Top xxx words' row but make the rest some kind of expanding
// tree"): a header a category (▸ or ▾, its name, a bar of their words together), its
// topics' rows (vocabSourceRow) under it when open; your word lists under "Your lists", last. A whole
// category or group gone through is a row in its category, first. Categories and topics in the app's
// order, not by when, so each stays where it was (your lists: the last used first, as everywhere); which are open is kept (vocabOpen), and going
// through a topic opens its category.
const VOCAB_LISTS_CAT = 'Your lists';
function vocabTreeCat(id) {
  if (id.startsWith('list:')) return VOCAB_LISTS_CAT;
  const m = /^p?(cat|group):(.*)$/.exec(id);
  if (m) return m[1] === 'cat' ? m[2] : m[2].split('::')[0];
  return state.decks.find((d) => d.id === id)?.category || 'Uncategorized';
}

function vocabTree(look) {
  const order = new Map(); // category -> its place; a topic -> its place
  state.decks.forEach((d, i) => {
    const cat = d.category || 'Uncategorized';
    if (!order.has(`c:${cat}`)) order.set(`c:${cat}`, order.size);
    order.set(d.id, i);
  });
  const place = (id) => (/^p?(cat|group):/.test(id) ? -1 : order.get(id) ?? Infinity); // a whole category or group first
  const cats = new Map();
  for (const id of vocabRecent()) {
    const cat = vocabTreeCat(id);
    if (!cats.has(cat)) cats.set(cat, []);
    cats.get(cat).push(id);
  }
  const catPlace = (cat) => (cat === VOCAB_LISTS_CAT ? Infinity : order.get(`c:${cat}`) ?? Infinity - 1);
  const open = new Set(getPreferences().vocabOpen || []);
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  return [...cats].sort((a, b) => catPlace(a[0]) - catPlace(b[0])).map(([cat, ids]) => {
    if (cat === VOCAB_LISTS_CAT) ids = recentFirst(getLists()).map((l) => listScopeId(l.id)).filter((id) => ids.includes(id)); // as the pickers' (2026-12-25)
    else ids.sort((a, b) => place(a) - place(b) || a.localeCompare(b));
    const srcs = ids.map((id) => vocabSource(id)).filter((src) => src?.words.length);
    if (!srcs.length) return null; // a list since deleted or emptied
    const isOpen = open.has(cat);
    const box = el('div', 'vocab-cat' + (isOpen ? ' open' : ''));
    const head = el('button', 'vocab-cat-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', String(isOpen));
    const top = el('span', 'vocab-row-top');
    // No count of its topics (2026-11-30, the user's call: "not needed").
    top.append(el('span', 'vp-caret', isOpen ? '▾' : '▸'), el('span', 'vocab-row-name', cat));
    top.firstChild.setAttribute('aria-hidden', 'true');
    const known = Object.assign({}, ...srcs.map((src) => knownView(src, look).known).reverse()); // a word in two of them: the first's
    head.append(top, vocabBar(vocabProgress([...new Set(srcs.flatMap((src) => src.words))], known)));
    head.addEventListener('click', () => {
      const now = new Set(getPreferences().vocabOpen || []);
      if (now.has(cat)) now.delete(cat);
      else now.add(cat);
      setPreferences({ vocabOpen: [...now] });
      renderVocabHome();
    });
    box.append(head);
    if (isOpen) box.append(el('div', 'vocab-cat-rows'));
    if (isOpen) box.lastChild.append(...ids.map((id) => vocabSourceRow(id, look)).filter(Boolean));
    return box;
  }).filter(Boolean);
}

// "I know this word" (2026-11-22, the user's request, "ideally not too cumbersome"): Vocabulary's
// answer for a word, from its dialog, one tap either way; a phrase one word short moves over when its
// word is known. It's the same answer a run gives (store.known, with its time).
// A phrase's too (2026-12-14): its dialog had none, so a phrase could hardly be marked known.
// By card since 2026-12-21 (Known by meaning): หลัง's classifier isn't known because its "back" is.
export function knowButton(card, noun = 'word') {
  const { thai } = card;
  const b = document.createElement('button');
  b.type = 'button';
  const isKnown = () => knownLook().card(card) === 1;
  const paint = () => {
    const known = isKnown();
    b.className = 'know-btn' + (known ? ' known' : '');
    b.textContent = `${known ? '✓ ' : ''}I know this ${noun}`;
    b.setAttribute('aria-pressed', String(known));
    b.title = known ? `Counted as a ${noun} you know (Vocabulary). Tap if you don't.` : `Count ${thai} as a ${noun} you know (Vocabulary)`;
  };
  paint();
  b.addEventListener('click', () => {
    setKnown(card, !isKnown());
    paint();
  });
  return b;
}

function setKnown(card, yes) {
  const store = loadStore();
  markCards(store, card.thai, [card], yes);
  saveStore(store);
  if (state.view === 'vocab') renderVocab(); // a run's word, the counts, a phrase list
  if (state.view === 'home' && !setupPending()) renderProgress(); // Home is Progress: its counts
}

// Going through a list again (2026-11-14, the user's request): the words you said No to, or every one
// you've answered, without clearing anything. Each answer has a time (store.knownAt, ms). A pass
// (prefs.vocabPasses[id]: { mode, since, total }) is due the words answered before it began: mode
// 'unknown' those you said No to, 'all' every one. An answer anywhere counts, so a word met in another
// list meanwhile is done. A pass pauses as a run does, and is over when nothing's left (or Stop).

// An answer kept: known or not, and when. knownAt is the last time of asking, which a pass goes by; a word
// still known keeps when it was first known in knownSince (2026-12-14: going through a list again gave every
// Yes today's date, so old words counted as this week's and jumped up the Words known chart).
export function markKnown(store, thai, yes, now = Date.now()) {
  const at = store.knownAt?.[thai];
  const still = yes && store.known?.[thai] === 1;
  if (!still) delete store.knownSince?.[thai];
  else if (at && !store.knownSince?.[thai]) (store.knownSince ||= {})[thai] = at;
  (store.known ||= {})[thai] = yes ? 1 : 0;
  (store.knownAt ||= {})[thai] = now;
}

// Check words you know, and phrases (Try next, 2026-12-14): the 20 to ask about again. Marked known at least
// 4 weeks ago, and each Yes since doubles the wait (as long again as it's been known); not one with a card
// answered either way, which Fading words sees to. The longest ago first, and of one day's the least
// common first: the commonest are marked first, and ไป needs no checking.
export const VOCAB_CHECK_KNOWN = 'check-known';
const KNOWN_CHECK_AFTER = 28 * DAY;
const KNOWN_CHECK_MAX = 20;
export const KNOWN_CHECK_MIN = 5;
export let knownCheckSrc = null;
export function knownToCheck(kind, store = loadStore()) {
  const index = vocabIndex();
  const items = store.items || {};
  const now = Date.now();
  const onCards = (e) => e.cards.some(({ card }) => ['th-en', 'en-th'].some((dir) => items[itemKeyOf(cardKey(card), dir)]));
  const due = [];
  const look = knownLook(store);
  for (const [thai, k] of Object.entries(store.known || {})) {
    const e = k === 1 && index.get(thai);
    if (!e || !!e.phrase !== (kind === 'phrases')) continue;
    if (look.split(thai) && look.card(vocabWordCard(thai).card) !== 1) continue; // known in a meaning the run wouldn't ask by
    const at = store.knownAt?.[thai] || 0;
    const since = store.knownSince?.[thai] || at;
    if (now - at < Math.max(KNOWN_CHECK_AFTER, at - since) || onCards(e)) continue;
    due.push({ thai, day: at ? endOfStudyDay(at) : 0 });
  }
  const rank = new Map((vocabFreq?.words || []).map((w, i) => [w, i]));
  const place = (x) => rank.get(x.thai) ?? rank.size;
  return due.sort((a, b) => a.day - b.day || place(b) - place(a)).slice(0, KNOWN_CHECK_MAX).map((x) => x.thai);
}
// A run of its own over them, "Do you still know it?", not a list to come back to.
export function checkKnown(kind, words) {
  knownCheckSrc = { id: VOCAB_CHECK_KNOWN, name: kind === 'phrases' ? 'Phrases you know' : 'Words you know', words, shown: vocabWordCard };
  return startVocabRun(VOCAB_CHECK_KNOWN, 'all', { fromHome: true });
}
const vocabPasses = () => getPreferences().vocabPasses || {};

function vocabPassDue(pass, w, known, at) {
  const k = known[w];
  if (k === undefined || (at[w] || 0) >= pass.since) return false;
  return pass.mode === 'all' || k === 0;
}

function vocabPassLeft(words, pass, known, at) {
  let n = 0;
  for (const w of words) if (vocabPassDue(pass, w, known, at)) n += 1;
  return n;
}

export function setVocabPass(id, pass) {
  const passes = { ...vocabPasses() };
  if (pass) passes[id] = pass;
  else delete passes[id];
  setPreferences({ vocabPasses: passes });
}

// A list's row, a card of its own as a story's is (2026-11-28, the user's call: "more like the stories
// section… each item in a separated list. when we click on one it pops up a dialog box with the full
// thing"; it was a row of one panel opening the rest under it, state.vocabOpen): its name (Most used's
// the band you're in, the first not all answered), known/total and a ›, a bar of it (known, not known,
// the rest to go), and Start, Continue or See, plain; going through it again, how many are left. A tap
// on the rest opens its dialog (showVocabPop).
function vocabRowInfo(id, look = knownLook()) {
  const src = vocabSource(id);
  if (!src || !src.words.length) return null; // Most used before its list has come, or a list since deleted or emptied
  const { known, at } = knownView(src, look); // its words as it shows them (Known by meaning, 2026-12-21)
  const p = vocabProgress(src.words, known);
  let pass = vocabPasses()[id] || null;
  const left = pass ? vocabPassLeft(src.words, pass, known, at) : 0;
  if (pass && !left) { // gone through to its end: over
    setVocabPass(id, null);
    pass = null;
  }
  const sizes = id === VOCAB_MOST_USED ? [...VOCAB_BANDS.filter((n) => n < src.words.length), src.words.length] : [src.words.length];
  const n = sizes.find((m) => vocabProgress(src.words.slice(0, m), known).answered < m) ?? sizes[sizes.length - 1];
  const band = n === src.words.length ? p : vocabProgress(src.words.slice(0, n), known);
  // Most used by its band, "Top 500 words" ("Most used words · Top 500" wrapped on a phone).
  const title = sizes.length > 1 && n < src.words.length ? `Top ${fmtCount(n)} words` : src.name;
  const goText = pass ? 'Continue' : p.answered === p.total ? 'See' : p.answered ? 'Continue' : 'Start';
  return { src, p, pass, left, sizes, n, band, title, goText, known };
}

function vocabGoButton(id, { src, goText }) {
  const go = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost vocab-go' });
  go.append(vocabIcon(goText === 'See' ? 'see' : 'play'), goText);
  go.setAttribute('aria-label', `${goText}: ${src.name}`);
  go.addEventListener('click', () => startVocabRun(id));
  return go;
}

const vocabPassLine = ({ pass, left }) => Object.assign(document.createElement('span'), { className: 'vocab-row-sub', textContent: `Again: ${fmtCount(left)} of ${fmtCount(pass.total)} to go` }); // which (Didn't know or All) wrapped on a phone

function vocabSourceRow(id, look, { now = false } = {}) {
  const info = vocabRowInfo(id, look);
  if (!info) return null;
  const { band } = info;
  const topic = state.decks.find((d) => d.id === id);
  const title = topic && !now ? nameUnder(topic, 'category') : info.title; // under its category's heading, without what that says
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const row = el('div', 'vocab-row' + (now ? ' now' : ''));
  row.dataset.id = id;
  const main = el('button', 'vocab-row-main');
  main.type = 'button';
  main.setAttribute('aria-haspopup', 'dialog');
  const top = el('span', 'vocab-row-top');
  // No "21/100" beside the name (the user's call, 2026-11-28): the bar shows how far, and the name
  // gets the room. The dialog still has the counts.
  top.append(el('span', 'vocab-row-name', title), el('span', 'vocab-row-chevron', '›'));
  top.lastChild.setAttribute('aria-hidden', 'true');
  main.append(top, vocabBar(band));
  if (info.pass) main.append(vocabPassLine(info));
  main.addEventListener('click', () => showVocabPop(id, main));
  row.append(main, vocabGoButton(id, info));
  return row;
}

// A list's dialog (the story dialog's, popEnter): its name, every band (Most used's five, the one the
// row's named by lit; a topic's one, "All 44"), the pass's line, Start / Continue / See across it in
// the accent, then Again, the words you didn't know and Remove (vocabActions). Drawn again after each
// change while it's open (renderVocabHome); Start and the Again buttons close it (startVocabRun).
export function showVocabPop(id, anchor, { refresh = false } = {}) {
  const info = vocabRowInfo(id);
  if (!info) {
    hideWordPop();
    return;
  }
  const { src, p, pass, sizes, n, known } = info;
  if (!refresh) popEnter(() => showVocabPop(id, anchor), { home: true }); // a dialog of its own: anything opened over it closes back to it
  setVocabPopId(id);
  popFrom(anchor);
  els.wordModalTr.textContent = '';
  els.wordModalEn.textContent = info.title;
  const box = Object.assign(document.createElement('div'), { className: 'vocab-pop' });
  const bandName = (m) => (m === src.words.length ? `All ${fmtCount(m)}` : `Top ${fmtCount(m)}`);
  // The band the row is named by stands out (ink, semibold), the rest muted (2026-11-28, the user's
  // call: "most words the same faded gray" looked untidy).
  box.append(...sizes.map((m) => vocabBand(bandName(m), vocabProgress(src.words.slice(0, m), known), m === n)));
  if (pass) box.append(vocabPassLine(info));
  box.append(vocabGoButton(id, info));
  const actions = vocabActions(id, src, p, known, { pass, removable: id !== VOCAB_MOST_USED });
  if (actions) box.append(actions);
  els.wordModalBody.replaceChildren(box);
  if (refresh) return;
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  els.wordModalClose.focus({ preventScroll: true });
}

// Off the page (it comes back when gone through again): its answers stay, as they're the words'. It
// asks first (the user's call, 2026-11-26), every time: no setting, as it's seldom used.
async function removeVocabSource(id, name) {
  const ok = await confirmDialog({
    title: `Remove '${name}' from vocabulary?`,
    message: 'Your answers are kept, and it comes back if you go through it again (＋ Add list).',
    confirmLabel: 'Remove',
  });
  if (!ok) return;
  takeOffVocab(id, name);
}

// Off it, with Undo: back in its place, and going through it again where it was. A row's swipe comes straight here,
// without asking (app/row-swipe.js; the user's OK, 2026-12-28).
export function takeOffVocab(id, name = vocabSource(id)?.name) {
  const at = (getPreferences().vocabRecent || []).indexOf(id);
  const pass = vocabPasses()[id];
  setPreferences({ vocabRecent: (getPreferences().vocabRecent || []).filter((x) => x !== id) });
  setVocabPass(id, null);
  if (vocabPopId === id) hideWordPop();
  renderVocabHome();
  toast(`Removed '${name}' from vocabulary. Your answers are kept.`, { action: { label: 'Undo', fn: () => {
    const now = getPreferences().vocabRecent || [];
    if (now.includes(id)) return; // gone through again since
    setPreferences({ vocabRecent: [...now.slice(0, Math.max(at, 0)), id, ...now.slice(Math.max(at, 0))] });
    if (pass) setVocabPass(id, pass);
    if (state.view === 'vocab') renderVocab();
  } } });
}

function vocabButton(text, label, onClick, icon = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ghost vocab-again';
  if (icon) b.append(vocabIcon(icon), text);
  else b.textContent = text;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}


// The words you didn't know into My words (2026-11-26, the user's request: "an option to add the words
// the user didn't know into 'My words'"): under Again, on a list's panel and at its end, "Add the 4
// you didn't know to My words" (your word list, the target, as a bookmark's), asking first as Add all
// does. Each word's card is the one the list shows (src.shown: Most used's main card,
// a topic's own). Those in the list already are left out; with all of them in, a line says so. A
// phrase among them isn't added (a word list holds words).
// What's under a list's bars, and at the end of a run: a grid of equal buttons, two to a row, each
// pair under a small heading (the user's call, 2026-11-26: the buttons "look messy"; they were rows
// of different widths, "Again:" pushing the first in, the list's name twice):
//   Go through again              [Didn't know · 4] [All · 23]   (Stop going through again, for a pass saved before)
//   Words you didn't know → My words  [Sort one by one] [Add all (4)]   (or "All 4 are in My words")
//   [Remove from vocabulary]        across both, a little apart (a topic or list you chose)
// The words' pair: Sort one by one goes through those not in your word list nor sorted (openSort);
// Add all asks first, with Change (confirmDialog's `change`). Each word's card is the one the list
// shows (src.shown); a phrase among them isn't added.
function vocabActions(id, src, p, known = knownView(src).known, { pass = null, removable = false } = {}) {
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const grid = el('div', 'vocab-actions');
  const head = (text) => grid.append(el('p', 'vocab-actions-head', text));
  if (pass) {
    head('Going through again');
    grid.append(vocabButton('Stop going through again', `Stop going through ${src.name} again`, () => {
      setVocabPass(id, null);
      renderVocab();
    }, 'stop'));
  } else if (p.answered) {
    head('Go through again');
    const no = p.answered - p.yes;
    if (no) grid.append(vocabButton(`Didn't know\u00a0·\u00a0${fmtCount(no)}`, `Go through the ${plural(no, 'word')} in ${src.name} you didn't know again`, () => startVocabRun(id, 'unknown'), 'unknown'));
    grid.append(vocabButton(`All\u00a0·\u00a0${fmtCount(p.answered)}`, `Go through all ${plural(p.answered, 'word')} you've answered in ${src.name} again`, () => startVocabRun(id, 'all'), 'all'));
  }
  const keys = [...new Set(src.words.filter((w) => known[w] === 0).map((w) => src.shown(w)?.card).filter(Boolean)
    .map(cardKey).filter((k) => keyKind(k) === 'words'))];
  if (keys.length && !pass) {
    const name = targetName('words');
    const have = targetWords('words');
    const n = keys.filter((k) => !have.has(k)).length;
    head(`${plural(n || keys.length, 'word')} you didn't know`); // the count Add all's label lost; the list's name dropped (2026-11-28, the user's call: the buttons say "list", the confirm names it)
    if (!n) {
      grid.append(el('p', 'vocab-actions-note', keys.length === 1 ? `It's in ${name}` : `All ${fmtCount(keys.length)} are in ${name}`));
    } else {
      if (wordSortQueue(src, known).length) {
        // "Sort one by one" till 2026-11-27 (the user's call), as a topic's
        const sort = vocabButton('Select into list', `Go through the words in ${src.name} you didn't know one at a time, adding the ones you want to ${name}`, () => openSort('words', wordSortQueue(src)), 'sort');
        grid.append(sort);
      }
      // "Add all (4)" till 2026-11-27; the count's in the heading, the tooltip and the confirm
      const add = vocabButton('Add all to list', `Add the ${plural(n, 'word')} you didn't know to ${name}`, () => addUnknownWords(src, keys), 'addAll');
      grid.append(add);
    }
  }
  if (removable) {
    const b = vocabButton('Remove from vocabulary', `Remove ${src.name} from vocabulary`, () => removeVocabSource(id, src.name), 'remove');
    b.classList.add('vocab-actions-wide');
    grid.append(b);
  }
  return grid.children.length ? grid : null;
}

async function addUnknownWords(src, keys) {
  const outOf = () => { const have = targetWords('words'); return keys.filter((k) => !have.has(k)); };
  const ok = await confirmDialog({
    change: { kind: 'words', text: () => { // again after Change: another list
      const to = targetName('words');
      const m = outOf().length;
      return !m ? { title: `Add to '${to}'?`, message: `The ${plural(keys.length, 'word')} in ${src.name} you didn't know ${keys.length === 1 ? 'is' : 'are'} in '${to}' already.`, confirmLabel: 'OK' }
        : { title: `Add to '${to}'?`, confirmLabel: `Add ${fmtCount(m)}`,
          message: `Add ${m === keys.length ? `the ${plural(m, 'word')}` : `the ${plural(m, 'word')} of ${fmtCount(keys.length)}`} in ${src.name} you didn't know to '${to}'${m === keys.length ? '' : ' (the others are in it already)'}?` };
    } },
  });
  if (!ok) return;
  const add = outOf(); // into the list chosen
  if (add.length) {
    setInTarget(add, true, 'words');
    toastAdded(add, plural(add.length, 'word'));
  }
  if (state.vocabRun) renderVocabRun({ say: false });
  else renderVocab();
}

// A row: its name, a bar (known green, not known red, the rest unanswered) and "known/total".
// A bar: known, then not known, then the rest to go.
export function vocabBar({ yes, answered, total }) {
  const bar = document.createElement('span');
  bar.className = 'vocab-bar';
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', `${fmtCount(yes)} known, ${fmtCount(answered - yes)} not, ${fmtCount(total - answered)} to go`);
  const fill = (cls, n) => {
    const f = document.createElement('span');
    f.className = cls;
    f.style.width = `${(100 * n) / total}%`;
    return f;
  };
  bar.append(fill('vocab-bar-yes', yes), fill('vocab-bar-no', answered - yes));
  return bar;
}

function vocabBand(label, { yes, answered, total }, current = false) {
  const row = document.createElement('div');
  row.className = `vocab-band${current ? ' current' : ''}`;
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${label}: ${fmtCount(yes)} known, ${fmtCount(answered - yes)} not, ${fmtCount(total - answered)} to go`);
  const name = document.createElement('span');
  name.className = 'vocab-band-name';
  name.textContent = label;
  const bar = vocabBar({ yes, answered, total });
  bar.removeAttribute('role');
  bar.removeAttribute('aria-label');
  const count = document.createElement('span');
  count.className = 'vocab-band-count';
  count.textContent = `${fmtCount(yes)}/${fmtCount(total)}`;
  row.append(name, bar, count);
  return row;
}

// mode: null carries on (a pass if one is under way, else new words); 'new' ends a pass for new words;
// 'unknown' or 'all' begins a pass. `fromHome`: opened by a link on Home, so Done goes back there; its own Again keeps that.
export async function startVocabRun(id, mode = null, { dialog = id === VOCAB_STORY_WORDS, fromHome = false } = {}) { // Check new words' Again too
  if (vocabPopId) hideWordPop(); // from its dialog (showVocabPop)
  if (id === VOCAB_MOST_USED && !vocabFreq) await loadVocabFreq();
  const src = vocabSource(id);
  if (!src) {
    toast("Couldn't load that list");
    return;
  }
  if (mode === 'new') setVocabPass(id, null);
  else if (mode) {
    const pass = { mode, since: Date.now(), total: 0 };
    const view = knownView(src);
    pass.total = vocabPassLeft(src.words, pass, view.known, view.at);
    setVocabPass(id, pass);
  }
  listOpened(id);
  if (!dialog) closeVocabCheck();
  state.vocabRun = { id, src, history: [], thai: null, card: null, dialog };
  if (![VOCAB_STORY_WORDS, VOCAB_CHECK_KNOWN].includes(id)) setPreferences({ vocabLast: id }); // the page's top one (vocabNowId)
  if (![VOCAB_MOST_USED, VOCAB_STORY_WORDS, VOCAB_CHECK_KNOWN].includes(id)) { // Check new words isn't a list to come back to
    const recent = (getPreferences().vocabRecent || []).filter((x) => x !== id);
    setPreferences({ vocabRecent: [id, ...recent], vocabOpen: [...new Set([...(getPreferences().vocabOpen || []), vocabTreeCat(id)])] }); // its category open, to come back to
  }
  if (state.view !== 'vocab') setView('vocab'); // renders the run without its sound: say it here
  if (fromHome) state.vocabFromHome = true;
  if (dialog) {
    openVocabCheck();
    els.vocabRun.hidden = false;
    renderVocabRun();
    els.vocabYes.focus({ preventScroll: true });
    return;
  }
  // The page's other parts hidden too: a run started over the phrases' or stories' list showed under it.
  els.vocabHome.hidden = els.vocabPhrases.hidden = els.vocabStories.hidden = els.vocabFamilies.hidden = true;
  els.vocabRun.hidden = false;
  window.scrollTo(0, 0);
  renderVocabRun();
}

// Done. Going through again (Didn't know · 4, All · 22) ends there too, its answers kept: the list's
// row then has Again's buttons, not a paused pass with Stop going through again (the user's call,
// 2026-11-26: "they have already stopped"). A plain run still carries on where it was (Continue).
export function leaveVocabRun() {
  if (!state.vocabRun) return;
  if (vocabPasses()[state.vocabRun.id]) setVocabPass(state.vocabRun.id, null);
  const { dialog } = state.vocabRun;
  state.vocabRun = null;
  stopAudio();
  closeVocabCheck();
  // Opened from Home: back to it, redrawn (2026-12-28, the user: after Check words you know "I got dumped in vocab
  // section"). Check new words' dialog closes to the stories' list under it, wherever that was opened from.
  if (state.vocabFromHome && !dialog) {
    goTo('home');
    return;
  }
  renderVocab();
  if (dialog) (els.vocabStoryCheck.hidden ? els.vocabStoriesDone : els.vocabStoryCheck).focus({ preventScroll: true }); // the list where it was; Check new words gone once none are left
  else window.scrollTo(0, 0);
}

// The run's word: the first in its list not answered yet (anywhere), or in a pass the first due, so
// leaving and coming back, or an Undo, picks up in the right place.
function renderVocabRun({ say = true } = {}) {
  const run = state.vocabRun;
  const { known, at } = knownView(run.src); // its words as it shows them (Known by meaning, 2026-12-21)
  const { words } = run.src;
  const pass = vocabPasses()[run.id] || null;
  const due = pass ? (w) => vocabPassDue(pass, w, known, at) : (w) => known[w] === undefined;
  const i = words.findIndex(due);
  const p = vocabProgress(words, known);
  run.thai = i < 0 ? null : words[i];
  const shown = run.thai ? run.src.shown(run.thai) : null;
  run.card = shown?.card || null;
  els.vocabRunName.textContent = run.src.name;
  const [done, total] = pass ? [pass.total - vocabPassLeft(words, pass, known, at), pass.total] : [p.answered, p.total];
  els.vocabRunCount.textContent = `${fmtCount(Math.min(done + 1, total))} / ${fmtCount(total)}`;
  els.vocabCheckCount.textContent = run.dialog ? `${fmtCount(Math.min(done + 1, total))} of ${fmtCount(total)}` : ''; // as One by one's "4 of 20"
  // The last answer, with Undo: the meaning was on screen, so this is for a slip of the thumb.
  const last = run.history[run.history.length - 1];
  els.vocabLastText.replaceChildren();
  if (last) {
    const th = document.createElement('span');
    th.lang = 'th';
    th.textContent = last.thai;
    els.vocabLastText.append(th, known[last.thai] === 1 ? ' ✓ Yes' : ' ✗ No');
  }
  els.vocabUndo.classList.toggle('off', !last);
  els.vocabUndo.disabled = !last;
  els.vocabAnswers.classList.toggle('off', !run.card);
  els.vocabNo.disabled = els.vocabYes.disabled = !run.card;
  els.vocabEnd.hidden = !!run.card;
  els.vocabCard.classList.toggle('done', !run.card);
  els.vocabCard.classList.remove('ps-yes', 'ps-no', 'ps-going'); // a swiped card back in place for the next (bindYesNoSwipe)
  els.vocabCard.style.transform = '';
  els.vocabActs.hidden = !run.card;
  if (!run.card) { // the end of the list, or of a pass
    if (pass) {
      const yesSince = words.filter((w) => known[w] === 1 && (at[w] || 0) >= pass.since).length;
      els.vocabQ.textContent = pass.mode === 'all' ? `Done: all ${fmtCount(pass.total)} again` : `Done: the ${fmtCount(pass.total)} you didn't know`;
      els.vocabTr.textContent = pass.mode === 'all' ? `You know ${fmtCount(p.yes)} of the ${fmtCount(p.answered)}.` : `You know ${fmtCount(yesSince)} of them now.`;
    } else {
      els.vocabQ.textContent = `All ${fmtCount(p.total)} answered`;
      els.vocabTr.textContent = `You know ${fmtCount(p.yes)} of them.`;
    }
    els.vocabTh.textContent = '';
    els.vocabTh.style.fontSize = '';
    els.vocabEn.replaceChildren();
    const fresh = p.total - p.answered;
    // Done, filled, under the rest (2026-12-01, the user's call: "‹ Done" up top was out of the way when
    // none of the actions was wanted): the way out where the eye is at the end.
    const done = Object.assign(document.createElement('button'), { type: 'button', className: 'vocab-finish', textContent: 'Done' });
    done.addEventListener('click', leaveVocabRun);
    els.vocabEnd.replaceChildren(
      ...(fresh ? [vocabButton(`New words · ${fmtCount(fresh)}`, `Carry on with the ${plural(fresh, 'word')} not answered yet`, () => startVocabRun(run.id, 'new'), 'play')] : []),
      ...[vocabActions(run.id, run.src, p, known)].filter(Boolean),
      done,
    );
    return;
  }
  els.vocabQ.textContent = pass ? (pass.mode === 'all' ? 'Do you still know it?' : 'Do you know it now?')
    : vocabIndex().get(run.thai)?.phrase ? 'Do you know this phrase?' : 'Do you know this word?';
  els.vocabTh.textContent = run.card.thai;
  els.vocabTr.textContent = run.card.translit || '';
  els.vocabEn.replaceChildren(...shown.meanings.map((m, j) => {
    const line = document.createElement('p');
    line.textContent = m;
    if (j) line.className = 'also'; // a second meaning (ผม's "hair"), under the main one and quieter
    return line;
  }));
  // The word dialog's bookmark and spell before ▶ (2026-11-30, the user's call), as its pop-actions;
  // a phrase's bookmark is for your phrase list, as its row's is. Spell where the word has a spelling.
  const extra = [reviewButton(cardKey(run.card), run.card.thai)];
  if (spellingFor(run.card)) {
    const sp = document.createElement('button');
    sp.type = 'button';
    sp.className = 'pop-spell';
    sp.append(spellIcon());
    sp.title = `Spell ${run.card.thai} aloud`;
    sp.setAttribute('aria-label', sp.title);
    sp.addEventListener('click', () => speakSpelling(run.card, [sp]));
    extra.push(sp);
  }
  els.vocabActs.replaceChildren(...extra, els.vocabPlay);
  els.vocabPlay.dataset.say = cardSay(run.card);
  els.vocabPlay.title = `Play ${run.card.thai} (P)`;
  els.vocabPlay.setAttribute('aria-label', `Play ${run.card.thai}`);
  fitPopWord(els.vocabTh);
  if (say) speak(cardSay(run.card));
  els.vocabPlay.classList.toggle('playing', sayingNow(cardSay(run.card)));
  preloadVocabAudio(run, words, i + 1, due);
}

function preloadVocabAudio(run, words, from, due) {
  if (setupPending() || getSettings().audioSource !== 'samples') return;
  const entries = [];
  for (let i = from; i < words.length && entries.length < VOCAB_PRELOAD; i++) {
    if (!due(words[i])) continue;
    const url = sampleUrl(cardSay(run.src.shown(words[i]).card), 'th');
    if (url) entries.push({ url, keep: true });
  }
  queuePageAudio(entries);
}

function answerVocab(yes) {
  const run = state.vocabRun;
  if (!run?.thai) return;
  const store = loadStore();
  // For the card it's asked by (Known by meaning, 2026-12-21); Undo puts the spelling's cards back as they were.
  const keys = knownSenses(run.thai)?.keys || [];
  run.history.push({ thai: run.thai, prev: store.known?.[run.thai], prevAt: store.knownAt?.[run.thai], prevSince: store.knownSince?.[run.thai],
    prevCards: keys.map((k) => [k, store.knownCards?.[k]]) });
  markCards(store, run.thai, [run.card], yes);
  const day = dayLog(store); // for Progress
  day.v = (day.v || 0) + 1;
  saveStore(store);
  renderVocabRun();
}

// The last answer taken back, to what it was before (in a pass, the earlier answer): that word is the
// first left again, so it shows next.
function undoVocab() {
  const run = state.vocabRun;
  const last = run?.history.pop();
  if (!last) return;
  const store = loadStore();
  const put = (map, v) => {
    if (v === undefined) delete map[last.thai];
    else map[last.thai] = v;
  };
  put((store.known ||= {}), last.prev);
  put((store.knownAt ||= {}), last.prevAt);
  put((store.knownSince ||= {}), last.prevSince);
  for (const [k, e] of last.prevCards || []) {
    if (e === undefined) delete store.knownCards?.[k];
    else (store.knownCards ||= {})[k] = e;
  }
  saveStore(store);
  renderVocabRun();
}

export function handleVocabKey(e) {
  if (state.vocabPhrases && !state.vocabRun && e.key === 'Escape') {
    e.preventDefault();
    leaveVocabPhrases();
    return;
  }
  if (state.vocabStories && !state.vocabRun && e.key === 'Escape') {
    e.preventDefault();
    leaveVocabStories();
    return;
  }
  if (state.vocabFamilies && !state.vocabRun && e.key === 'Escape') {
    e.preventDefault();
    leaveVocabFamilies();
    return;
  }
  if (!state.vocabRun || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  const act = { arrowright: () => answerVocab(true), y: () => answerVocab(true), arrowleft: () => answerVocab(false), n: () => answerVocab(false),
    backspace: undoVocab, u: undoVocab, p: () => state.vocabRun.card && speak(cardSay(state.vocabRun.card)), escape: leaveVocabRun }[key];
  if (!act) return;
  e.preventDefault();
  act();
}

export async function resetVocab() {
  const n = Object.keys(knownMap()).length;
  const ok = await confirmDialog({
    title: 'Clear vocabulary?',
    message: `This forgets your ${plural(n, 'answer')} on the Vocabulary page.\nThis can't be undone.`,
    confirmLabel: 'Clear vocabulary',
    danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  delete store.known;
  delete store.knownAt;
  delete store.knownSince;
  delete store.knownCards;
  saveStore(store);
  setPreferences({ vocabPasses: {} });
  if (state.vocabRun) state.vocabRun.history = [];
  if (state.view === 'vocab') renderVocab();
  if (state.view === 'home' && !setupPending()) renderProgress(); // Home's words you know
  toast('Vocabulary cleared');
}

export function bindVocab() {
  els.vocabChoose.addEventListener('click', () => openDeckPicker({ vocab: true }));
  els.vocabDone.addEventListener('click', leaveVocabRun);
  els.vocabCheck.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', leaveVocabRun));
  els.vocabPhrasesDone.addEventListener('click', leaveVocabPhrases);
  els.vocabPhraseKinds.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.phraseKind === state.vocabPhrases) return;
    state.vocabPhrases = b.dataset.phraseKind;
    state.vocabPhraseShown = VOCAB_PHRASE_PAGE;
    renderVocabPhrases();
  }));
  els.vocabPhraseSort.addEventListener('click', openPhraseSort);
  els.vocabPhraseDoneToggle.addEventListener('click', () => {
    state.vocabPhraseShowDone[state.vocabPhraseOf] = !state.vocabPhraseShowDone[state.vocabPhraseOf];
    renderVocabPhrases();
  });
  bindPhraseSortSwipe();
  bindCardSwipe();
  els.vocabPhraseMore.addEventListener('click', () => {
    state.vocabPhraseShown += VOCAB_PHRASE_PAGE;
    renderVocabPhrases();
  });
  bindVocabFamilies();
  els.vocabStoriesDone.addEventListener('click', leaveVocabStories);
  els.vocabStoryKinds.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.storyKind === state.vocabStories) return;
    state.vocabStories = b.dataset.storyKind;
    state.vocabStoryShown = VOCAB_STORY_PAGE;
    renderVocabStories();
  }));
  els.vocabStoryDoneToggle.addEventListener('click', () => {
    state.vocabStoryShowDone = !state.vocabStoryShowDone;
    renderVocabStories();
  });
  els.vocabStoryMore.addEventListener('click', () => {
    state.vocabStoryShown += VOCAB_STORY_PAGE;
    renderVocabStories();
  });
  bindYesNoSwipe(els.vocabCard, { can: () => !!state.vocabRun?.card, answer: answerVocab });
  els.vocabNo.addEventListener('click', () => answerVocab(false));
  els.vocabYes.addEventListener('click', () => answerVocab(true));
  els.vocabUndo.addEventListener('click', undoVocab);
  els.vocabPlay.append(speakerIcon());
  els.vocabPlay.addEventListener('click', () => speakerPress(els.vocabPlay, els.vocabPlay.dataset.say));
  els.vocabTh.addEventListener('click', () => { if (state.vocabRun?.card) showWordPop(null, state.vocabRun.card); }); // its tones, stories…
}
