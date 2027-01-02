// The word and phrase dialog: ‹ and every way out of it, and the word in the stories.
import { alphaSaveButton, alphaSets, playButton } from './alphabet.js';
import { loadWordTimings, sampleFiles, sayingNow, speak, speakerPress, speakSpelling, spellingFor } from './audio.js';
import { edgeWay, placeChanging, stepBack } from './back-forward.js';
import { clfData, clfLink, clfPlay, clfThai, loadClf, preloadClf, showClfPop } from './classifiers.js';
import { cardKey, cardSay, listedTopic } from './data.js';
import { progressKnown } from './day-log.js';
import { glyphMatchers, glyphWordsSection } from './letter-dialogs.js';
import { isScriptSpelling, knownLook } from './known.js';
import { reviewButton } from './lists.js';
import { isInstalled } from './offline.js';
import { deckOfId } from './scopes.js';
import { showWordInTopic } from './search.js';
import { closeSettingsCat } from './settings.js';
import { els, state } from './state.js';
import { lineCard, openReading, pauseReadStories, sentenceText, stopReadStories, storyRunOn } from './stories.js';
import { fitPopWord, flashPart, lightParts, partAt, phraseSpans, phraseWords, tappedPart, toneSection } from './tone-view.js';
import { appendNoteText, cardNote, EINK, lineIcon, noteText, PHONE_LAYOUT, popEl, sayWord, setModalOpen, speakerIcon, spellIcon, STILL, swallowClicks } from './ui.js';
import { knowButton } from './vocab.js';
import { compoundParts, loadCompounds } from './vocab-lists.js';
import { wordKnown } from './vocab-stories.js';
import { familySection, loadFamilies } from './word-family.js';
import { englishMarked } from './wordlist.js';

// A tapped word (a story's, a Topics row's Thai, or a card back's Thai): say it, light it (`anchor`:
// the story's word or the row's cell; none for a card), and show it in a dialog
// (#word-modal): its transliteration and meaning, the word large, the Topics rows' buttons, and its
// tones. Until 2026-10-11 it was a pop-up under the word; the user wanted more room, for the tones
// above all. Tapping outside it, ✕ or Escape closes it.
let popAnchor = null; // the word or cell it's for (lit: .on)
export function popFrom(anchor, { light = true } = {}) {
  popAnchor?.classList.remove('on');
  popAnchor = anchor;
  if (light) anchor?.classList.add('on');
}
export let vocabPopId = null; // the list a Vocabulary dialog shows (showVocabPop)
export const setVocabPopId = (id) => { vocabPopId = id; };
export let wordPop = null;   // while it's open: { lastFocus, here, back } (popEnter)

// The dialog's ‹ (2026-11-22, the user's call: a phrase opens its words, a word its letters, and each
// took the last one's place with no way back; "the back button will come in handy in other places").
// Each view that fills the frame says how to show itself again (`open`). Going on to another keeps
// the one left, with how far down it was, and ‹ (or Backspace) goes back to it; closing forgets them.
export let popReturning = false; // while ‹ shows the one before again: it isn't said again (popSay)
export function popInPlace(show) {
  popReturning = true;
  try {
    show();
  } finally {
    popReturning = false;
  }
}

// `home`: a page a close comes back to (closeWordPop): a story, a phrase, a letter, a vowel, a tone
// mark, the tone table; a word isn't one.
// `id`: what the page is, where the same one can be opened afresh by something else (a story); else a number of its own.
let popCount = 0;
export function popEnter(open, { home = false, id = null } = {}) {
  placeChanging(); // (app/back-forward.js)
  window.CSS?.highlights?.delete(HOVER_HIGHLIGHT); // a phrase's lit word (showPhrasePop)
  const scroll = els.wordModalBody.scrollTop; // before .story goes: its buttons' room makes the body taller, and a story near its end would scroll up
  els.wordModal.classList.remove('story'); // a story's dialog (showStoryPop) sets it again
  vocabPopId = null; // a list's (showVocabPop) sets it again
  els.wordModalEn.classList.remove('now-playing'); // its title, while Read says it
  if (!wordPop) wordPop = { lastFocus: document.activeElement, here: null, hereHome: false, back: [] };
  else if (!popReturning && wordPop.here) wordPop.back.push({ open: wordPop.here, scroll, home: wordPop.hereHome, id: wordPop.hereId });
  wordPop.here = open;
  wordPop.hereHome = home;
  if (!popReturning) wordPop.hereId = id ?? `${popCount += 1}`; // shown again (‹): popBack has it
  els.wordModalBack.hidden = !wordPop.back.length;
}

export function popBack() {
  const prev = wordPop?.back.pop();
  if (!prev) return;
  popInPlace(prev.open);
  wordPop.hereId = prev.id;
  els.wordModalBody.scrollTop = prev.scroll;
  (els.wordModalBack.hidden ? els.wordModalClose : els.wordModalBack).focus({ preventScroll: true });
}

// The dialog's pages, the one showing last, for back and forward (app/back-forward.js) to keep and to show again.
export const popPlace = () => wordPop && [...wordPop.back, { open: wordPop.here, scroll: els.wordModalBody.scrollTop, home: wordPop.hereHome, id: wordPop.hereId }];
export function popRestore(pages) {
  wordPop = { lastFocus: document.activeElement, here: null, hereHome: false, back: [...pages] };
  popBack();
}

// The word dialog (a word's, a phrase's, a story's, a Vocabulary list's) swipes on a touch screen
// (2026-11-28, the user's pick): down to close, when it's scrolled to its top (else it scrolls); right
// to go back while ‹ shows, and with nothing to go back to, to close (2026-12-31, the user's request).
// It follows the finger, then closes or goes back past DIALOG_SWIPE px, or
// springs back short of it. Not from the screen's left edge in a Safari tab, whose own back swipe starts there.
// Touch events, not pointer ones: the body scrolls (pan-y), so a pointer's drag down is cancelled.
export const DIALOG_SWIPE = 80;
// A drag across it is its own: a slider, or a box being typed in (its cursor).
const dragsAcross = (el) => !!el.closest('input[type=range]') || (el === document.activeElement && el.matches('input, textarea'));
export const EDGE = 24;
export const atEdge = (t) => t.clientX < EDGE; // the left edge of the screen
export function bindDialogSwipe() {
  const panel = els.wordModal.querySelector('.modal-panel');
  let g = null;
  panel.addEventListener('touchstart', (e) => {
    if (g?.mode && g.mode !== 'none') { // a second finger, part way through a swipe (a pinch on a word's web): back in place
      panel.classList.remove('dragging');
      panel.style.transform = '';
    }
    g = null;
    if (e.touches.length !== 1 || !wordPop) return;
    const t = e.touches[0];
    if (atEdge(t) && !isInstalled()) return;
    g = { x: t.clientX, y: t.clientY, mode: null, d: 0, top: els.wordModalBody.scrollTop <= 0, own: dragsAcross(e.target) };
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;
    if (!g.mode) {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dy) > Math.abs(dx)) g.mode = dy > 0 && g.top ? 'down' : 'none';
      else g.mode = dx > 0 && wordPop && !g.own ? 'back' : 'none';
      if (g.mode !== 'none') panel.classList.add('dragging');
    }
    if (g.mode === 'none') return;
    e.preventDefault();
    g.d = Math.max(0, g.mode === 'down' ? dy : dx);
    panel.style.transform = g.mode === 'down' ? `translateY(${g.d}px)` : `translateX(${g.d}px)`;
  }, { passive: false });
  const end = (e) => {
    if (!g) return;
    const { mode, d } = g;
    g = null;
    if (!mode || mode === 'none') return;
    swallowClicks(300); // not a tap on what was under the finger
    const go = e.type === 'touchend' && d >= DIALOG_SWIPE;
    if (go) panel.style.transform = ''; // closed or the one before shown, in place
    panel.classList.remove('dragging');
    if (!go) {
      panel.style.transform = ''; // eases back (.modal-panel's transition)
      return;
    }
    if (mode === 'back' && wordPop?.back.length) popBack();
    else closeWordPop();
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
}

// Settings' section pages swipe back on a touch screen (2026-12-03, the user: "add the left swipe to go
// back"), as an iPhone's Settings do and as the word dialog's ‹ swipe (bindDialogSwipe): a drag to the
// right on a section's page moves it with the finger, goes back to the list past DIALOG_SWIPE px and
// springs back short of it. From anywhere on the page. From the screen's left edge too when installed;
// in a Safari tab Safari's own back swipe starts there, so not from there.
export function bindSettingsSwipe() {
  const panel = els.settingsModal.querySelector('.modal-panel');
  const moving = [els.settingsSection, els.settingsModal.querySelector('.settings-head')];
  const move = (d) => { for (const el of moving) el.style.transform = d ? `translateX(${d}px)` : ''; };
  let g = null;
  panel.addEventListener('touchstart', (e) => {
    g = null;
    if (e.touches.length !== 1 || !els.settingsModal.classList.contains('in-cat')) return;
    const t = e.touches[0];
    if (atEdge(t) && !isInstalled()) return;
    g = { x: t.clientX, y: t.clientY, mode: null, d: 0 };
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;
    if (!g.mode) {
      if (Math.hypot(dx, dy) < 10) return;
      g.mode = dx > 0 && Math.abs(dx) > Math.abs(dy) ? 'back' : 'none'; // up or down scrolls the page
      if (g.mode === 'back') els.settingsModal.classList.add('swiping');
    }
    if (g.mode !== 'back') return;
    e.preventDefault();
    g.d = Math.max(0, dx);
    move(g.d);
  }, { passive: false });
  const end = () => {
    if (!g) return;
    const { mode, d } = g;
    g = null;
    if (mode !== 'back') return;
    swallowClicks(300); // not a tap on what was under the finger
    const go = d >= DIALOG_SWIPE;
    if (go) move(0); // the list shown, in place
    els.settingsModal.classList.remove('swiping');
    if (go) closeSettingsCat();
    else move(0); // eases back
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
}

// A page with a ‹ swipes right to go back too (2026-12-31, the user's request: "if there is a back arrow on the page I
// think swipe … should go back"): what the ‹ goes back from moves with the finger. From the screen's left edge it's always
// back, over a row or a card with a swipe of its own (app/row-swipe.js, bindYesNoSwipe); from further in, those keep theirs.
// In a Safari tab the edge is Safari's; installed with Dev features on, it's every page's (bindEdgeSwipe, app/back-forward.js). Each ‹, and what moves; not the ‹ › of Cards, the clock and the calendar, which is "previous".
const PAGE_BACKS = [
  ['#vocab-phrases-done', '#vocab-phrases'], ['#vocab-stories-done', '#vocab-stories'], ['#vocab-families-done', '#vocab-families'], ['#vocab-done', '#vocab-run'],
  ['#dict-back', '#dict-head, #dict-table'], ['.gr-run-back', '#grammar-quiz'],
  ['#list-back', '.topic-row, .bar-rest, #wordlist-section, .card-wrap'], // a list for now
];
// These, and a button at an end that goes back (Done, Back to the section): what app/back-forward.js takes for a step back.
export const backButtons = () => [...PAGE_BACKS.map(([sel]) => sel), '#settings-back', '.goes-back'].join();
const OWN_SWIPES = '#wordtable-body, .card-wrap, #vocab-phrase-rows, #vocab-story-rows, #vocab-card, #dict-table tbody, .sp-tile[data-tile]:not(:disabled), input, textarea, select';
export function bindPageSwipe() {
  const root = document.documentElement;
  const pageBack = () => {
    if (root.classList.contains('modal-open') || root.classList.contains('kb')) return null;
    for (const [sel, moves] of PAGE_BACKS) {
      // By what it goes back from, as the ‹ itself isn't drawn with ← at the top (html.trail-on).
      const button = document.querySelector(sel);
      const parts = [...document.querySelectorAll(moves)];
      if (button && !button.hidden && parts.some((el) => el.getClientRects().length)) return { button, moves: parts };
    }
    return null;
  };
  const scrollsAcross = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
    return false;
  };
  const edgeBack = (t) => (atEdge(t) && isInstalled() ? pageBack() : null);
  let g = null;
  const move = (d, ease = false) => {
    for (const el of g.moves) {
      el.style.transition = ease && !STILL() ? 'transform .2s' : 'none';
      el.style.transform = d ? `translateX(${d}px)` : '';
    }
  };
  // Before the row or the card under it hears of it: Vocabulary's card goes by pointers, rows by touches.
  document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && edgeBack(e)) e.stopPropagation(); }, { capture: true });
  document.addEventListener('touchstart', (e) => {
    if (g?.back) { move(0); root.classList.remove('page-swiping'); } // a second finger
    g = null;
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (edgeWay(t)) return; // back or forward, whatever the page
    const edge = edgeBack(t);
    if (edge) e.stopPropagation();
    else if (atEdge(t) || e.target.closest(OWN_SWIPES) || scrollsAcross(e.target)) return;
    const page = edge || pageBack();
    if (page) g = { ...page, x: t.clientX, y: t.clientY, back: false, d: 0 };
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!g) return;
    const dx = e.touches[0].clientX - g.x;
    const dy = e.touches[0].clientY - g.y;
    if (!g.back) {
      if (Math.hypot(dx, dy) < 10) return;
      if (dx <= Math.abs(dy)) { g = null; return; } // it scrolls
      g.back = true;
      root.classList.add('page-swiping');
    }
    if (e.cancelable) e.preventDefault();
    g.d = Math.max(0, dx);
    if (!EINK()) move(g.d);
  }, { passive: false });
  const end = (e) => {
    if (!g?.back) { g = null; return; }
    const go = e.type === 'touchend' && g.d >= DIALOG_SWIPE;
    move(0, !go);
    if (go && !stepBack()) g.button.click();
    root.classList.remove('page-swiping');
    g = null;
    swallowClicks(300); // not a tap on what was under the finger
  };
  document.addEventListener('touchend', end);
  document.addEventListener('touchcancel', end);
}

// The topic picker, Settings and the list chooser close by a swipe down too (2026-12-28, the user's pick), as the word
// dialog does: `close` is their ✕'s. From anywhere on them with nothing scrolled under the finger, so a long list scrolls to
// its top first, and from the title or the search box at any time. Settings closes whole, from a section's page as well: ‹
// and the swipe right are the way back to its list. By a swipe right too (2026-12-31, the user's request), scrolled or not,
// but on a section's page of Settings, where that's back. With the keyboard up a drag only puts that away (dragClosesKeyboard).
export function bindSheetSwipe(modal, close) {
  const panel = modal.querySelector('.modal-panel');
  panel.classList.add('sheet');
  const atTop = (el) => {
    for (let e = el; e && e !== panel; e = e.parentElement) if (e.scrollTop > 0) return false;
    return true;
  };
  let g = null;
  panel.addEventListener('touchstart', (e) => {
    g = null;
    if (e.touches.length !== 1 || document.documentElement.classList.contains('kb') || e.target.closest('input[type=range]')) return;
    const t = e.touches[0];
    const across = !modal.classList.contains('in-cat') && !dragsAcross(e.target) && (!atEdge(t) || isInstalled());
    g = { x: t.clientX, y: t.clientY, mode: null, d: 0, top: atTop(e.target), across };
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    if (!g) return;
    const dx = e.touches[0].clientX - g.x;
    const dy = e.touches[0].clientY - g.y;
    if (!g.mode) {
      if (Math.hypot(dx, dy) < 10) return;
      if (g.top && dy > Math.abs(dx)) g.mode = 'down';
      else if (g.across && dx > Math.abs(dy)) g.mode = 'right';
      else { g = null; return; } // it scrolls, or it's bindSettingsSwipe's
      panel.classList.add('dragging');
    }
    e.preventDefault();
    g.d = Math.max(0, g.mode === 'down' ? dy : dx);
    panel.style.transform = g.mode === 'down' ? `translateY(${g.d}px)` : `translateX(${g.d}px)`;
  }, { passive: false });
  const end = (e) => {
    const was = g;
    g = null;
    if (!was?.mode) return;
    swallowClicks(300); // not a tap on what was under the finger
    panel.classList.remove('dragging');
    panel.style.transform = ''; // eases back, or in place for the next time it opens
    if (e.type === 'touchend' && was.d >= DIALOG_SWIPE) close();
  };
  panel.addEventListener('touchend', end);
  panel.addEventListener('touchcancel', end);
}

// A dialog says what it opens on, but not when ‹ comes back to it.
export function popSay(say) {
  if (!popReturning) speak(say);
}

export function showWordPop(anchor, card) {
  if (isPhraseCard(card)) return showPhrasePop(anchor, card); // a phrase has its own (2026-11-22)
  if (state.storyReading.active) pauseReadStories(); // its word takes over the sound, until Read carries on
  popSay(cardSay(card));
  popFrom(anchor);
  els.wordModalTr.textContent = card.translit;
  els.wordModalEn.replaceChildren(...englishMarked(card)); // slang, rude or regional, beside its Add
  // The word again, large: tapping a part of it (a letter, a vowel, a tone mark) says that part's
  // name, as in the spelling (ค → คอ ควาย), and lights it briefly (partAt, 2026-10-09). Spelling it
  // aloud lights up each part as it's read (lightParts).
  const wordBox = document.createElement('div');
  wordBox.className = 'word-box'; // holds the highlights (lightParts, flashPart)
  const big = document.createElement('div');
  big.className = 'pop-word';
  big.lang = 'th';
  big.textContent = card.thai;
  wordBox.append(big);
  big.addEventListener('click', (e) => {
    const hit = tappedPart(big, card, e.clientX, e.clientY);
    if (!hit) return;
    wordBox.querySelectorAll('.pop-reading').forEach((x) => x.remove()); // speaking stops any spelling
    speak(hit.say, 'sp');
    flashPart(wordBox, hit.boxes);
  });
  // Under the big word, the Topics rows' three buttons (2026-10-09, the user's request): add to or
  // remove from Flashcards, spell it aloud (lighting each part as it's read), and play it.
  const actions = document.createElement('div');
  actions.className = 'pop-actions';
  const key = cardKey(card);
  const rv = reviewButton(key, card.thai);
  if (alphaSets[card.alphaSet] && card.alphaSet !== 'tones') actions.append(alphaSaveButton(card)); // a symbol or digit: your lists of letters
  if (!card.alpha && !card.time) actions.append(rv); // the Alphabet's Cards hold every letter, and a time (Time's) isn't a card: nothing to add
  if (spellingFor(card)) {
    const sp = document.createElement('button');
    sp.type = 'button';
    sp.className = 'pop-spell';
    sp.append(spellIcon());
    sp.title = `Spell ${card.thai} aloud`;
    sp.setAttribute('aria-label', sp.title);
    sp.addEventListener('click', () => speakSpelling(card, [sp], { onStep: (step) => lightParts(big, step?.at) }));
    actions.append(sp);
  }
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'row-speak' + (sayingNow(cardSay(card)) ? ' playing' : ''); // lit while it plays (markSpeakers)
  play.dataset.say = cardSay(card);
  play.title = `Play ${card.thai}`;
  play.setAttribute('aria-label', play.title);
  play.append(speakerIcon());
  play.addEventListener('click', () => speakerPress(play, cardSay(card)));
  actions.append(play);
  // Vocabulary's answer (2026-11-22), on a row of its own under the round buttons (2026-12-01, the
  // user's call: at 390 it sat beside them, and jumped under them once known, "✓" making it wider).
  if (!card.alpha && !card.time && !isScriptSpelling(card.thai)) actions.append(Object.assign(document.createElement('div'), { className: 'know-row' }).appendChild(knowButton(card)).parentNode);
  // Under them, the word's tones (tones.js), closed to a row until tapped; then the word in the
  // stories (contextSection); its family (word-family.js; 2026-12-31, the user's call: "underneath stories", it was over
  // them); then its topics (topicsSection, 2026-11-22).
  const tones = toneSection(card, big);
  const context = contextSection(card);
  const topics = topicsSection(card, key);
  // A Symbols card (◌็ ◌ั ◌์ ๆ ฯ ฯลฯ): the words with it, as a letter's dialog has (2026-12-07); it's a
  // dialog in its own right then, so a word opened from it closes back to it.
  const symbol = card.alphaSet === 'symbols' ? card.thai.replace('◌', '') : null;
  const symbolWords = symbol && glyphWordsSection(`symbol:${symbol}`, `Words with ${card.thai}`, glyphMatchers.text(symbol));
  popEnter(() => showWordPop(anchor, card), { home: !!symbol });
  const clf = clfData && clfSection(card);
  const made = madeOfSection(card);
  const family = familySection(card);
  const origin = originSection(card);
  els.wordModalBody.replaceChildren(wordBox, actions, ...[clf, tones?.el, made, context, family, topics, symbolWords, origin].filter(Boolean));
  if (!compoundParts && !made && !card.alpha && !card.time) loadCompounds().then(() => { // as the classifiers, below
    const sec = big.isConnected && madeOfSection(card);
    if (sec) (tones?.el || els.wordModalBody.querySelector('.pop-clf') || actions).after(sec);
  });
  if (!family && !card.alpha && !card.time) loadFamilies().then(() => { // its family (word-family.js)
    const sec = big.isConnected && !els.wordModalBody.querySelector('.pop-family') && familySection(card);
    if (sec) (context || els.wordModalBody.querySelector('.pop-words') || tones?.el || els.wordModalBody.querySelector('.pop-clf') || actions).after(sec);
  });
  if (!origins && !card.alpha && !card.time) loadOrigins().then(() => { // as the compounds, above
    const sec = big.isConnected && originSection(card);
    if (sec) els.wordModalBody.append(sec);
  });
  if (!clfData && !card.alpha && !card.time) loadClf().then(() => { // fetched the first time a word opens
    const sec = clfData && wordModalShows(card) && clfSection(card);
    if (sec) actions.after(sec);
  });
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  fitPopWord(big);
  tones?.shown();
  els.wordModalClose.focus({ preventScroll: true });
}

// A compound's words, as a phrase's dialog lists its own (2026-12-29, the user's request): its parts by
// data/compounds.json, เสือ and ดาว for เสือดาว; or those its card lists (ไม่ดี, in a topic of words). A part that's
// a compound itself has its own, in its dialog. Under the tones and their table (2026-12-29, the user's call; it was over them).
function madeOfSection(card) {
  if (card.alpha || card.time) return null;
  const parts = compoundParts?.[cardKey(card)]?.map((k) => state.cardIndex.get(k)?.card);
  const words = parts?.every(Boolean) ? parts : phraseWords(card);
  return words && phraseWordList(words);
}

// Where the word comes from, a line at the foot of its dialog (2026-12-29, the user's request): data/etymology.json,
// a card's key -> its line (tools/etymology.py, which has the longer notes and the sources; the user's call: "in the
// app we will only have the summary line"). A word whose origin isn't known has none.
let origins = null;
let originLoad = null;
function loadOrigins() {
  originLoad ||= fetch('data/etymology.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`etymology.json: ${res.status}`))))
    .then((data) => { origins = data; })
    .catch(() => { originLoad = null; }); // tried again with the next word
  return originLoad;
}
// The Chinese in a line that a voice can say truly, tapped to hear as its Thai is (2026-12-31, the user's request): what the
// line calls "Chinese" or Mandarin, and Cantonese. Teochew, Hokkien and Old Chinese have no voice, so they stay text; nor has
// Old Khmer, so a line has today's Khmer word too, in its script, and that plays (the user's pick). Keep in
// step with tools/gen_audio.py's origin_chinese() and KHMER_RUN, which record them and leave a few out.
// The rest (2026-12-31, the user's pick) are the words after a language's name, those the manifest has a recording of
// (tools/specs/origin-words.json; English "in quotes", in the app's English voice). Not after "Old", which is another language.
const ORIGIN_LANGS = {
  English: 'en', Malay: 'ms', Javanese: 'jv', French: 'fr', Portuguese: 'pt', Italian: 'it', Dutch: 'nl', Vietnamese: 'vi', Korean: 'ko', Japanese: 'ja',
  Persian: 'fa', Arabic: 'ar', Hindi: 'hi', Bengali: 'bn', Tamil: 'ta', Burmese: 'my',
};
const ORIGIN_NAMED = new RegExp(`(?<!Old )\\b(${Object.keys(ORIGIN_LANGS).join('|')}) ((?:today: |brand name |note name |initials |name of the letter |letter |name,? )?)`, 'g');
const ORIGIN_NAMES = /\b(Sanskrit|Pali|Old Khmer|Middle Khmer|Khmer|Tamil|Malay|Hindi|Persian|Arabic|Chinese|Mon|Portuguese|French|English|Javanese|Lao)\b/g;
function originSpoken(line) {
  const found = [...line.matchAll(/[\u3400-\u9fff\u{20000}-\u{3ffff}]+|[\u1780-\u17ff]+/gu)].map((m) => {
    if (/[\u1780-\u17ff]/.test(m[0])) return { at: m.index, word: m[0], lang: 'km', name: 'Khmer' };
    const name = line.slice(0, m.index).match(/Old Chinese|Middle Chinese|Teochew|Hokkien|Cantonese|Taishanese|Hakka|Hainanese|Mandarin|Chinese|Japanese/g)?.at(-1);
    const lang = { Chinese: 'zh', Mandarin: 'zh', Cantonese: 'yue' }[name];
    return { at: m.index, word: m[0], lang, name: name === 'Chinese' ? 'Mandarin' : name };
  }).filter((x) => x.lang);
  for (const m of line.matchAll(ORIGIN_NAMED)) {
    const lang = ORIGIN_LANGS[m[1]];
    const has = sampleFiles[lang] || {};
    const at = m.index + m[0].length;
    const rest = line.slice(at);
    const quoted = rest.match(/^"([^"]+)"/)?.[1];
    // Bare, the longest of the next words that has one: Conseiller d'État, not its full stop. A bare English word is only a name's.
    const next = quoted || (lang === 'en' && !m[2]) ? '' : rest.match(/^\S+(?: \S+)?/)?.[0] || '';
    const word = quoted ?? [next, next.split(' ')[0]].flatMap((w) => [w, w.slice(0, -1)]).find((w) => w && Object.hasOwn(has, w));
    if (word) found.push({ at: at + (quoted ? 1 : 0), word, lang, name: m[1] });
  }
  // Sanskrit and Pali, and the parts of a word of theirs after its + or colon, up to the next language's name (tools/indic.py's words()).
  const bare = line.replace(/"[^"]*"/g, (q) => ' '.repeat(q.length));
  const marks = [...bare.matchAll(ORIGIN_NAMES)];
  marks.forEach((m, i) => {
    const lang = { Sanskrit: 'sa', Pali: 'pi' }[m[1]];
    const from = m.index + m[0].length;
    if (!lang || !/^:? /.test(bare.slice(from))) return;
    for (const w of bare.slice(from, marks[i + 1]?.index).matchAll(/(?<=(?:^:?|\+|:|\bor|\band)\s+)[^\s,.;:"()+]+/g)) {
      if (Object.hasOwn(sampleFiles[lang] || {}, w[0])) found.push({ at: from + w.index, word: w[0], lang, name: m[1] });
    }
  });
  return found.sort((a, b) => a.at - b.at);
}
function originSection(card) {
  const line = !card.alpha && !card.time && origins?.[cardKey(card)];
  if (!line) return null;
  const box = popEl('div', 'pop-origin');
  const text = popEl('p');
  let done = 0;
  for (const { at, word, lang, name } of originSpoken(line)) {
    if (!sampleFiles[lang]?.[word]) continue;
    appendNoteText(text, line.slice(done, at));
    text.append(sayWord(word, lang, name));
    done = at + word.length;
  }
  appendNoteText(text, line.slice(done));
  box.append(popEl('div', 'tones-head', 'Origin'), text);
  // No line saying whose voice it is (today's Mandarin, a south Indian one): the user's call, 2026-12-31.
  return box;
}

// A noun's classifier, under its buttons, a line each (2026-12-02, the user: "add classifiers to the word
// page for nouns", then "make it a one liner with a link and speaker"; it was a block as the classifier
// dialog's examples, what it counts, the phrase's transliteration and English, any note): "Classifier",
// the classifier, which opens its dialog (‹ back here), what it counts in English ("trees, posts"; the
// user: "I don't care about the long thai text like ต้นไม้สามต้น"; it was the counted phrase), and ▶,
// which says the counted phrase. A few nouns have two (ต้นไม้: ต้น and กระถาง), a line each. By the noun's
// `cards` (tools/classifiers.py), not its Thai alone: หนัง "leather" isn't counted in films (เรื่อง),
// nor a classifier's own card by itself; 203 word cards.
function clfSection(card) {
  const key = cardKey(card);
  // A classifier once, though the noun is among its examples and its `more` both (ร้านดอกไม้).
  const hits = clfData.classifiers.map((c) => [...c.nouns, ...(c.more || [])].find((n) => n.cards?.includes(key))).filter(Boolean);
  // A noun counted by itself (สามประเทศ; the data's `self`): "itself", a link when it's a classifier too.
  const self = (clfData.self || []).find((n) => n.cards.includes(key));
  // A classifier the section doesn't have (ร้าน, แอป; งาน for events): its Thai, plain, and what it counts.
  const plain = (clfData.plain || []).filter((n) => n.cards.includes(key));
  if (!hits.length && !self && !plain.length) return null;
  const label = hits.length + plain.length + (self ? 1 : 0) > 1 ? 'Classifiers' : 'Classifier';
  const box = popEl('div', 'pop-clf');
  hits.forEach((n, i) => {
    // What it counts opens the classifier too (the user: "that part should be clickable too"); the
    // classifier is the one tab stop.
    const link = clfLink(n.clf, 'pop-clf-link');
    const counts = popEl('span', 'pop-clf-counts', n.clf.counts.replace(/; /g, ', '));
    counts.title = `Open ${n.clf.thai}`;
    counts.addEventListener('click', () => showClfPop(link, n.clf));
    box.append(popEl('span', 'pop-clf-label', i ? '' : label), link, counts, clfPlay(n.phrase, `Play ${n.phrase}: ${n.phraseEnglish}`));
  });
  for (const n of plain) {
    box.append(popEl('span', 'pop-clf-label', box.childElementCount ? '' : label), clfThai('span', 'pop-clf-link pop-clf-self', n.clf),
      popEl('span', 'pop-clf-counts plain', n.counts), clfPlay(n.phrase, `Play ${n.phrase}: ${n.phraseEnglish}`));
  }
  if (self) {
    const as = self.link ? clfData.classifiers.find((c) => c.thai === self.thai) : null;
    // The word in the classifier's place: a link in the accent when it's a classifier too (คน).
    const it = as ? clfLink(as, 'pop-clf-link') : clfThai('span', 'pop-clf-link pop-clf-self', self.thai);
    const said = popEl('span', 'pop-clf-counts', `itself: ${self.phraseEnglish}`);
    if (as) {
      said.title = `Open ${as.thai}`;
      said.addEventListener('click', () => showClfPop(it, as));
    } else said.classList.add('plain');
    box.append(popEl('span', 'pop-clf-label', box.childElementCount ? '' : label), it, said, clfPlay(self.phrase, `Play ${self.phrase}: ${self.phraseEnglish}`));
  }
  preloadClf([...hits, ...plain, ...(self ? [self] : [])].map((n) => n.phrase));
  return box;
}
// The word dialog still on this card (an async addition's check).
const wordModalShows = (card) => !els.wordModal.hidden && els.wordModalBody.querySelector('.pop-word')?.textContent === card.thai && !els.wordModalBody.querySelector('.pop-clf');

// On a phone One by one, Check new words and the picker sit between the pinned top row and the tab bar (mobile.css), leaving
// both in sight and in reach: they start where the row ends (the picker since 2026-12-24, the user's call: it covered both).
// The word dialog did from 2026-10-14; since 2027-01-01 it covers the top row, wherever it's opened (the user's call).
// The Dictionary's row is its Thai | English (.dict-pin), not its search. Vocabulary's pages' (.vocab-top) is no menu, only a
// title and ‹, so it's covered: its ‹ sat right over the dialog's own way out (2027-01-01, the user's report).
export function placeUnderRow(modal) {
  const rows = PHONE_LAYOUT.matches ? [...document.querySelectorAll('.section-bar, .dict-pin, .time-top, .page-top')].map((e) => e.getBoundingClientRect()).filter((r) => r.height) : [];
  modal.style.setProperty('--modal-top', `${Math.round(Math.max(0, ...rows.map((r) => r.bottom)))}px`);
}
export function showWordModal() {
  els.wordModal.hidden = false;
  setModalOpen(true);
}

// The user closing the dialog (✕, the backdrop, Escape, a swipe down): a word or phrase opened from
// a story goes back to the story, not out to the stories list under it (2026-11-28, the user's call:
// "When you close the word dialog, the app should drop you back in the story"); then a close shuts it.
// The same day (the user's call) a phrase's, a letter's, a vowel's, a mark's and the tone table's too:
// the latest such page in the stack (popEnter's `home`), however deep.
export function closeWordPop() {
  const at = wordPop ? wordPop.back.findLastIndex((b) => b.home) : -1;
  if (at < 0) {
    hideWordPop();
    return;
  }
  wordPop.back.length = at + 1;
  popBack();
}

export function hideWordPop() {
  placeChanging();
  window.CSS?.highlights?.delete(HOVER_HIGHLIGHT);
  popAnchor?.classList.remove('on');
  popAnchor = null;
  if (!wordPop) return;
  if (storyRunOn()) stopReadStories(); // a story's Read ends with its dialog (2026-11-22)
  state.readingId = null;
  els.wordModal.classList.remove('story');
  vocabPopId = null;
  const { lastFocus } = wordPop;
  wordPop = null;
  els.wordModal.hidden = true;
  setModalOpen(!!document.querySelector('.modal:not([hidden])'));
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
}

// ---------- the phrase dialog (showPhrasePop) ----------
// A phrase's own dialog (2026-11-22, the user's call: phrases a part of the app as words and letters
// are, starting with this). Phrases had the word dialog, which left out what a phrase needs: its note
// (an idiom's literal meaning, a pattern's rule) wasn't shown, its words weren't told apart, and the
// Tones gave every syllable's rule and the whole table. Top to bottom: the phrase large, a tap on a
// word opening that word, which says it ("open sounds cool, let's try it and see how it feels");
// Add to Cards and Play (no Spell: a sentence spelt aloud isn't something you'd use); the note; its
// words one by one, each opening its own; the Tones as just the strip of syllables ("strip only. user
// can get the details from the word pages"); the stories' lines with it; and its topics.
// A phrase is a card in a topic of phrases (`phrases: true`; since 2026-11-14 a topic is all words or
// all phrases), not isPhrase's guess, which takes สีแดง for one.
export function isPhraseCard(card) {
  if (card.alpha || card.time) return false;
  return !!state.cardIndex.get(cardKey(card))?.deckIds.some((id) => deckOfId(id)?.phrases);
}
const HOVER_HIGHLIGHT = 'pop-word-hover';

function showPhrasePop(anchor, card) {
  if (state.storyReading.active) pauseReadStories();
  popSay(cardSay(card));
  popFrom(anchor);
  els.wordModalTr.textContent = card.translit;
  els.wordModalEn.replaceChildren(...englishMarked(card));
  const key = cardKey(card);
  // Where each word is in the Thai (phraseSpans), so a tapped letter (partAt) finds its word. The Thai
  // stays one piece of text, as the word dialog's, for the Tones to light a syllable's letters
  // (lightParts).
  const words = phraseWords(card) || [];
  const spans = (words.length && phraseSpans(card.thai, words)) || [];
  const wordBox = popEl('div', 'word-box');
  const big = popEl('div', 'pop-word pop-phrase', card.thai);
  big.lang = 'th';
  big.title = spans.length ? 'Tap a word to open it' : `Play ${card.thai}`;
  big.addEventListener('click', (e) => {
    if (!spans.length) return speak(cardSay(card)); // a saying with no words listed (ช้าๆ ได้พร้าเล่มงาม)
    const n = wordAt(e.clientX, e.clientY);
    if (n >= 0) showWordPop(null, words[n]);
  });
  // A mouse over a word lights it, as a word on a Topics row does (2026-11-22, the user's call). In
  // the accent by the CSS Custom Highlight API (::highlight(pop-word-hover)), so the phrase stays one
  // piece of text; a browser without it just doesn't light. Not on touch, which has no hover.
  const wordAt = (x, y, reach) => {
    const hit = partAt(big, x, y, reach);
    return hit ? spans.findIndex(([a, b]) => hit.i >= a && hit.i < b) : -1;
  };
  if (spans.length && window.CSS?.highlights) {
    let lit = -1;
    let frame = 0;
    const light = (n) => {
      if (n === lit) return;
      lit = n;
      big.style.cursor = n < 0 ? 'default' : '';
      if (n < 0) return CSS.highlights.delete(HOVER_HIGHLIGHT);
      const range = document.createRange();
      range.setStart(big.firstChild, spans[n][0]);
      range.setEnd(big.firstChild, spans[n][1]);
      CSS.highlights.set(HOVER_HIGHLIGHT, new Highlight(range));
    };
    big.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (big.isConnected) light(wordAt(e.clientX, e.clientY, 6));
      });
    });
    big.addEventListener('pointerleave', () => light(-1));
  }
  wordBox.append(big);
  const actions = playButton(cardSay(card), `Play ${card.thai}`);
  actions.prepend(reviewButton(key, card.thai));
  const know = popEl('div', 'know-row');
  know.append(knowButton(card, 'phrase'));
  actions.append(know);
  const parts = [wordBox, actions];
  if (cardNote(card)) parts.push(noteText(popEl('p', 'letter-note'), cardNote(card)));
  if (spans.length) parts.push(phraseWordList(words));
  const tones = toneSection(card, big, { stripOnly: true });
  if (tones) parts.push(tones.el);
  const context = contextSection(card);
  if (context) parts.push(context);
  const topics = topicsSection(card, key);
  if (topics) parts.push(topics);
  popEnter(() => showPhrasePop(anchor, card), { home: true });
  els.wordModalBody.replaceChildren(...parts);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  fitPopPhrase(big);
  els.wordModalClose.focus({ preventScroll: true });
}

// The phrase large: it wraps, and shrinks only past two lines (to 28 px at the least, when a long
// saying takes more).
function fitPopPhrase(el) {
  el.style.fontSize = '';
  let size = parseFloat(getComputedStyle(el).fontSize);
  const lines = () => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
  while (lines() > 2 && size > 28) {
    size = Math.max(28, size - 2);
    el.style.fontSize = `${size}px`;
  }
}

// Its words in order, a repeated one again (read down, they're the saying's literal sense), each
// with its transliteration and meaning, which open the word's dialog (‹ comes back); then Add to Cards,
// Play and › (the same), as a Topics row has them (2026-11-22, the user's request).
export function phraseWordList(words, title = 'Word by word') {
  const box = popEl('div', 'pop-words');
  const list = popEl('div', 'pw-list');
  for (const w of words) {
    const row = popEl('div', 'pw-row');
    const open = popEl('button', 'pw-open');
    open.type = 'button';
    open.title = `Open ${w.thai}`;
    const head = popEl('span', 'pw-head');
    const th = popEl('span', 'pw-th', w.thai);
    th.lang = 'th';
    head.append(th, popEl('span', 'pw-tr', w.translit));
    open.append(head, popEl('span', 'pw-en', w.english));
    open.addEventListener('click', () => showWordPop(null, w));
    const say = cardSay(w);
    const play = popEl('button', 'row-speak' + (sayingNow(say) ? ' playing' : '')); // lit while it plays (markSpeakers)
    play.type = 'button';
    play.dataset.say = say;
    play.title = `Play ${w.thai}`;
    play.setAttribute('aria-label', play.title);
    play.append(speakerIcon());
    play.addEventListener('click', () => speakerPress(play, say));
    const go = popEl('button', 'pw-go');
    go.type = 'button';
    go.title = `Open ${w.thai}`;
    go.setAttribute('aria-label', go.title);
    go.append(lineIcon('go-icon', '0 0 24 24', 'M9 5l7 7-7 7'));
    go.addEventListener('click', () => showWordPop(null, w));
    const actions = popEl('span', 'pw-actions');
    actions.append(reviewButton(cardKey(w), w.thai), play, go);
    row.append(open, actions);
    list.append(row);
  }
  box.append(popEl('div', 'tones-head', title), list);
  return box;
}

// The topics it's in (a word's, 2026-11-22, the user's request, "similar to phrases": at most six, มา's),
// each opening on the Words page's List with it lit (showWordInTopic). Not the stories, which In stories
// has; none for a letter or a time (in no topic).
function topicsSection(card, key = cardKey(card)) {
  const ids = (state.cardIndex.get(key)?.deckIds || []).filter((id) => listedTopic(deckOfId(id)));
  if (!ids.length) return null;
  const box = popEl('div', 'pop-topics');
  box.append(popEl('div', 'tones-head', ids.length > 1 ? 'Topics' : 'Topic'));
  for (const id of ids) {
    const name = deckOfId(id).name;
    const b = popEl('button', 'ctx-from');
    b.type = 'button';
    b.title = `Open "${name}" at ${card.thai}`;
    b.append(name, lineIcon('arrow-icon', '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4'));
    b.addEventListener('click', () => {
      hideWordPop();
      showWordInTopic(key, id);
    });
    box.append(b);
  }
  return box;
}

// ---------- the word in the stories (contextSection) ----------
// At the foot of the word dialog, the lines of the stories that use it (2026-10-21, the user's pick
// from a list of ideas: a word sticks better in a sentence). Each is the story's line as Read shows
// it, the word picked out, with its ▶ (the words lit as it plays, as on Read) and the story's name,
// which opens it there with the word lit (openReading). Three to start, five more a press.
// Which lines: whole sentences (not the end of one carried over from the line before, whose English
// starts in lower case or the line's ends in a comma), fewest new words first (lineNewWords; 2027-01-01, the user: "ones you
// are more likely to know the other words in first"); of those with as many, one a story before a second from any, then
// easiest stories first, then shortest. Not a speaker's label ("คนขับ:"). The Southern, Isan and Northern
// stories only for their own words, so a standard word isn't shown among dialect ones.
// A phrase (พูดช้า ๆ ได้ไหม) is a run of a line's words; a word is a whole one (ไป, not in ไปรษณีย์).
// And only in the card's own meaning (2026-12-31, the user: "the 'in stories' examples were all for a different meaning of
// the word"; it was by spelling, so เขา "hill" had lines of เขา "he"). A story's cards say which meaning each word has, a
// line's `senses` where that one line's differs. None in that meaning: no In stories. A classifier's card also has the
// lines where a number comes before it (สามร้าน), as their story mostly holds the noun's.
const CONTEXT_FIRST = 3;
const CONTEXT_MORE = 5;
export const DIALECT_CATEGORIES = new Set(['Southern Thai', 'Isan Thai', 'Northern Thai']);
const STORY_GROUP_RANK = { Easy: 0, 'Little Stories': 1, Medium: 2, Harder: 3 };

// A line's words in order: `space` before one a real space, `label` a speaker's.
function lineWords(th) {
  const words = [];
  th.split(' ').forEach((chunk, i) => chunk.split('|').forEach((tok, j) => {
    const label = tok.endsWith(':');
    words.push({ w: (label ? tok.slice(0, -1) : tok).replace(/_/g, ' '), label, space: i > 0 && j === 0 });
  }));
  return words;
}

// A word only in the Southern, Isan or Northern topics.
function dialectOnly(card) {
  const topics = (state.cardIndex.get(cardKey(card))?.deckIds || []).map(deckOfId).filter((d) => d && !d.passage);
  return topics.length > 0 && topics.every((d) => DIALECT_CATEGORIES.has(d.category));
}

// Every whole-sentence line of the stories, once, when first wanted.
let storyLines = null;
function allStoryLines() {
  if (storyLines) return storyLines;
  storyLines = [];
  for (const d of state.decks) {
    if (!d.passage) continue;
    const dialect = d.cards.some(dialectOnly);
    const rank = STORY_GROUP_RANK[d.group] ?? 4;
    for (const line of d.passage) {
      const en = line.en.trim();
      if (/^[a-z]/.test(en) || /[,;]$/.test(en)) continue;
      const say = sentenceText(line.th);
      storyLines.push({ d, line, say, dialect, rank, words: lineWords(line.th) });
    }
  }
  return storyLines;
}

const COUNTS = /^(หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|.*สิบ.*|.*(ร้อย|พัน|หมื่น|แสน|ล้าน)|กี่|หลาย|ทุก|แต่ละ|บาง|ครึ่ง|[\d,.]+)$/;
// After a number these are mostly something else: สองต่อหนึ่ง, สามจุดห้า, ยกที่สามจบ, สามคำ (words), สองขีด (lines), ทุ่มครึ่งที่ร้าน.
const NOT_COUNTED = new Set(['ต่อ', 'จุด', 'จบ', 'คำ', 'ขีด', 'ที่']);
export function lineHasSense(l, hits, card) {
  const now = l.line.senses?.[card.thai] ?? l.d.cards.find((c) => c.thai === card.thai)?.english;
  if (now === undefined || now === card.english) return true; // or a phrase the line only happens to have
  if (!(state.cardIndex.get(cardKey(card))?.deckIds || []).some((id) => listedTopic(deckOfId(id)))) return true; // a Thai Script example
  if (!card.english.startsWith('(classifier)') || NOT_COUNTED.has(card.thai)) return false;
  return [...hits].some((i) => i && !l.words[i].space && COUNTS.test(l.words[i - 1].w));
}

// How many of a line's other words you don't know: each once, in its meaning there, known as Home's stories count it (a Yes
// in Vocabulary, or solid on Flashcards). A name or label isn't counted. With nothing known yet, all 0: no line is a better fit.
function lineNewWords() {
  const known = Object.fromEntries([...progressKnown().keys()].map((t) => [t, 1]));
  if (!Object.keys(known).length) return () => 0;
  const look = knownLook();
  const cards = new Map(); // story -> Thai -> its card
  return (l, hits) => {
    if (!cards.has(l.d)) cards.set(l.d, new Map(l.d.cards.map((c) => [c.thai, c])));
    const own = cards.get(l.d);
    const target = new Set([...hits].map((i) => l.words[i].w));
    const others = new Set(l.words.filter((x) => !x.label && !target.has(x.w) && own.has(x.w)).map((x) => x.w));
    return [...others].filter((w) => !wordKnown(w, lineCard(l.line, w, own), known, look, true)).length;
  };
}

// The lines with the word (or phrase), in the order to show them, each with where it is in the line.
function storyExamples(card) {
  const target = card.thai.replace(/ /g, '');
  const dialectOk = dialectOnly(card);
  const found = [];
  const seen = new Set();
  const newWords = lineNewWords();
  for (const l of allStoryLines()) {
    if ((l.dialect && !dialectOk) || seen.has(l.say) || !l.say.replace(/ /g, '').includes(target)) continue;
    const hits = new Set();
    l.words.forEach((x, i) => {
      if (x.label) return;
      let run = '';
      for (let j = i; j < l.words.length && !l.words[j].label && run.length < target.length; j++) {
        run += l.words[j].w.replace(/ /g, '');
        if (run === target) for (let k = i; k <= j; k++) hits.add(k);
      }
    });
    if (!hits.size || !lineHasSense(l, hits, card)) continue;
    seen.add(l.say);
    found.push({ ...l, hits, fresh: newWords(l, hits) });
  }
  found.sort((a, b) => a.fresh - b.fresh || a.rank - b.rank || a.say.length - b.say.length);
  const first = new Set(); // a story's best line of each count
  for (const x of found) {
    const k = `${x.fresh} ${x.d.id}`;
    x.again = first.has(k);
    first.add(k);
  }
  return found.sort((a, b) => a.fresh - b.fresh || a.again - b.again); // the rest as sorted
}

function contextSection(card) {
  if (card.alpha) return null; // a letter (the Alphabet's)
  const found = storyExamples(card);
  if (!found.length) return null;
  loadWordTimings();
  const box = document.createElement('div');
  box.className = 'pop-context';
  const lines = document.createElement('div');
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'ghost ctx-more';
  let shown = 0;
  const show = (n) => {
    lines.append(...found.slice(shown, shown + n).map((x) => contextLine(x, card)));
    shown = Math.min(found.length, shown + n);
    more.hidden = shown >= found.length;
    more.textContent = `Show ${Math.min(CONTEXT_MORE, found.length - shown)} more`;
  };
  more.addEventListener('click', () => show(CONTEXT_MORE));
  show(CONTEXT_FIRST);
  box.append(Object.assign(document.createElement('div'), { className: 'tones-head', textContent: 'In stories' }), lines, more);
  return box;
}

function contextLine(x, card) {
  const row = document.createElement('div');
  row.className = 'ctx-line';
  row.dataset.say = x.say; // lightSpokenWord finds the line by it
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'row-speak reader-play';
  play.dataset.say = x.say;
  play.title = 'Play the sentence';
  play.setAttribute('aria-label', play.title);
  play.append(speakerIcon());
  play.addEventListener('click', () => speakerPress(play, x.say));
  // The Thai, the transliteration from the story's own cards, as Read builds them (renderReader).
  const own = new Map(x.d.cards.map((c) => [c.thai, c]));
  const th = Object.assign(document.createElement('p'), { className: 'ctx-th', lang: 'th' });
  const tr = [];
  let at = 0;
  x.words.forEach((word, i) => {
    if (word.space) th.append(' ');
    const c = word.label ? -1 : x.say.indexOf(word.w, at);
    if (c >= 0) at = c + word.w.length;
    const span = Object.assign(document.createElement('span'), { className: 'ctx-w' + (x.hits.has(i) ? ' hit' : ''), textContent: word.w });
    if (c >= 0) Object.assign(span.dataset, { c0: c, c1: c + word.w.length });
    th.append(span);
    if (word.label) th.append(':');
    const tl = word.w === 'ๆ' && tr.length ? tr[tr.length - 1] : own.get(word.w)?.translit; // as Read's (renderReader)
    if (tl || word.w) tr.push((tl || word.w) + (word.label ? ':' : ''));
  });
  const from = document.createElement('button');
  from.type = 'button';
  from.className = 'ctx-from';
  from.append(x.d.name, lineIcon('arrow-icon', '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4'));
  from.title = `Open "${x.d.name}" on Read`;
  from.addEventListener('click', () => openReading(x.d.id, card.thai));
  const body = document.createElement('div');
  body.className = 'ctx-body';
  body.append(th,
    Object.assign(document.createElement('p'), { className: 'ctx-tr', textContent: tr.join(' ') }),
    Object.assign(document.createElement('p'), { className: 'ctx-en', textContent: x.line.en }),
    from);
  row.append(play, body);
  return row;
}
