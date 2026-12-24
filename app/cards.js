// Cards: the queue, the card, Browse and Recognition, and moving a card between modes.
import { alphaPageNow } from './alphabet-learn.js';
import { onAlphaQuiz } from './alphabet-quiz.js';
import { SECTION_PREFS, sectionHasDirection, sectionHasMode, showCardTone, showPic, spreadTones } from './alphabet.js';
import { listenButton, renderSpelling, speak, spelling, stopAudio } from './audio.js';
import { clfFlashScope } from './classifiers.js';
import { cardKey, cardSay, mergeProgressIntoCards } from './data.js';
import { fitDateQuiz } from './date-page.js';
import { grammarCardBack } from './grammar-page.js';
import { TONE_ORDER } from './lessons.js';
import { kindNoun } from './lists.js';
import { fitNumbers } from './numbers-page.js';
import { fitSortCard } from './one-by-one.js';
import { renderDeckPicker } from './picker.js';
import { renderToday, reviewPool, showEntry } from './recall.js';
import { gradeItem, itemKeyOf } from './review.js';
import { enterReview, fitToneTitle, fitTopicName, flashScope, loadCards, resolveScope, scopeKind } from './scopes.js';
import { fitSettingSelects } from './settings.js';
import { DAY, els, HOUR, MINUTE, state } from './state.js';
import { getPreferences, getSettings, setPreferences } from './store.js';
import { fitTimeQuiz, fitTimeSay } from './time-page.js';
import { toneCurve } from './tone-view.js';
import { fitLessonWords } from './tones-learn.js';
import { fitAnswerWords, fitToneWord } from './tones-page.js';
import { renderTypeBar } from './type-mode.js';
import { cap, cardNote, hashStr, makeRng, noteText, PHONE_LAYOUT, shuffled } from './ui.js';
import { englishMarked, sizeLetterTiles } from './wordlist.js';
import { lookalikesOf } from './write.js';

// ---------- queue building ----------

function buildQueue(cards) {
  const all = cards.map((_, i) => i);
  // Learn: list order.
  if (state.orderMode === 'practice') return all;
  // Test: every card once per round, in Settings → Flashcards → Card order: list order, or random
  // with new words (never answered in this direction, e.g. just added to Review) first, shuffled
  // among themselves (the user's request, 2026-10-07). Smart order, which put due cards first and
  // weighted the rest by stability, went on 2026-10-08: spacing is Review mode's job.
  if (getSettings().testOrder === 'deck') return all;
  const isNew = (i) => cards[i].dueAt === 0;
  const queue = shuffled(all);
  const order = [...queue.filter(isNew), ...queue.filter((i) => !isNew(i))];
  return cards[0]?.alphaSet === 'tones' ? spreadTones(order, { tone: (i) => toneOfTranslit(cards[i].translit) }) : order;
}

// ---------- what Cards goes through: every word in its scope ----------
// Since 2026-10-20 (the lists spike), every word of the topic, list or Everything. From 2026-10-07
// it was only the words you'd added with 🔁, with a message to add some when there were none.

// Which words those are, as a string, to tell when they've changed: only a list's can.
export function reviewOnlySignature() {
  const scope = flashScope();
  return scope?.kind === 'list' || scope?.kind === 'stories' ? `${scope.id}\n${scope.cards.map(cardKey).join('\n')}` : scope?.id || '';
}

// The Cards queue: indices into state.cards, the scope's words (Recognition's answer choices come
// from them too).
export function buildFlashcardQueue() {
  state.reviewOnlySig = reviewOnlySignature();
  return buildQueue(state.cards);
}

// An empty list: a message in place of the card (the stage's .review-only-none hides it), with Add
// words. Called from renderCard, so it follows every queue change.
export function renderReviewOnly() {
  const empty = !!state.flashScopeId && state.queue.length === 0;
  els.reviewOnlyEmpty.hidden = !empty;
  els.stage.classList.toggle('review-only-none', empty);
  const letters = state.section === 'alphabet'; // one of your own lists of letters, empty (2026-12-16)
  const noun = letters ? 'letters' : kindNoun(scopeKind(flashScope())); // a phrase list's: phrases (2026-11-22)
  els.reviewOnlyAdd.parentElement.hidden = false;
  if (empty) els.reviewOnlyEmptyTitle.textContent = `'${flashScope()?.name || 'This list'}' has no ${noun} yet`;
  if (empty) {
    els.reviewOnlyAdd.textContent = `Add ${noun}`;
    els.reviewOnlyAdd.nextElementSibling.textContent = letters ? 'Choose letters from a set or another of your lists' : `Choose ${noun} from a topic or another of your lists`;
  }
}

// After a list changes. Away from Cards there's nothing to do: coming back rebuilds the queue if the
// list it shows changed (setView). On Cards (the word dialog opened over it) the queue is rebuilt at
// once, around the card on screen if it's still in.
export function syncReviewOnly() {
  if (!state.flashScopeId || state.view !== 'flashcards' || reviewOnlySignature() === state.reviewOnlySig) {
    renderReviewOnly();
    return;
  }
  const c = currentCard();
  loadCards();
  const queue = buildFlashcardQueue();
  let at = c ? queue.findIndex((i) => state.cards[i].key === c.key) : -1;
  if (at > 0 && answeringMode()) {
    queue.unshift(...queue.splice(at, 1)); // a shuffled round: start it with this card
    at = 0;
  }
  state.queue = queue;
  state.pos = Math.max(at, 0);
  if (at >= 0) {
    updateStats(); // same card: just the "n / total"
    renderReviewOnly();
  } else {
    renderCard();
  }
}

// ---------- rendering ----------

export function currentCard() {
  if (state.queue.length === 0) return null;
  const idx = state.queue[state.pos];
  return state.cards[idx];
}

// The card's front text on a fixed-size card: a long Thai phrase on a small screen (or a large Text
// size) can overflow it, so shrink it a step at a time, down to 70%, until it fits. Ordinary words
// keep the full size. Runs after renderCard, on coming to Flashcards, on resize and on a Text size
// change. (Review's card grows, so it doesn't need it.)
// The front's big text on Flashcards' card and Review's, and Flashcards' back.
export function fitCardText() {
  fitPills();
  sizeCards();
  fitText(els.thai);
  if (els.reviewPrompt) fitText(els.reviewPrompt);
  fitBack(els.english);
  fitBack(els.reviewMain);
}
const CARD_MIN_H = 240; // the 72px corner buttons, top and bottom, and a line of text between
const CARD_MIN_H_TYPING = 200; // Type, a phone's keyboard up: the corners close in on the word
let typingFrom = 0; // the visible height when Type's box took the focus, before the keyboard came
export const setTypingFrom = (h) => { typingFrom = h; };
function sizeCards() {
  // Type with a phone's keyboard up (html.type-kb): down to the keyboard, the tab bar hidden.
  const keyboard = document.documentElement.classList.contains('type-kb');
  // Another field's keyboard (html.kb, syncKeyboardUp), the tab bar hidden: as it was till then.
  const otherKeyboard = !keyboard && document.documentElement.classList.contains('kb');
  const room = window.visualViewport?.height ?? window.innerHeight;
  for (const card of [els.card, els.reviewCard]) {
    if (otherKeyboard) continue;
    if (keyboard && room > 0.8 * typingFrom) continue; // the keyboard's still coming: as it was till then
    card.style.height = '';
    if (!PHONE_LAYOUT.matches || state.view !== 'flashcards' || !card.offsetParent) continue;
    const floor = keyboard ? room : document.querySelector('.tabs').getBoundingClientRect().top;
    // The lowest of the stage's parts, and the stage's padding under it, in page coordinates: from
    // the page's own top, which holds however iOS has scrolled it with the keyboard up.
    const bottom = Math.max(...[...els.stage.children].filter((e) => e.getClientRects().length)
      .map((e) => e.getBoundingClientRect().bottom)) - document.documentElement.getBoundingClientRect().top;
    const spare = floor - parseFloat(getComputedStyle(els.stage).paddingBottom) - bottom;
    card.style.height = `${Math.max(keyboard ? CARD_MIN_H_TYPING : CARD_MIN_H, Math.floor(card.offsetHeight + spare))}px`;
  }
}

// Recognition's answers and Recall's grades keep to the band a phone gives them, ‹ ›'s 56 px (two
// lines of an answer; mobile.css): a longer one shrinks, down to 12 px, the style guide's least for
// reading (2026-10-16; it was 70% of three lines' room), so the card (sizeCards) keeps Browse's height
// for it. The few longer still (27 of the 16,800 answers) make the row taller, the card shorter.
function fitPills() {
  const rows = [els.learnPills, els.reviewGrades];
  const pills = rows.flatMap((row) => [...row.children]);
  pills.forEach((pill) => { pill.style.fontSize = ''; });
  if (!PHONE_LAYOUT.matches) return;
  // Each its own height while measured: a row stretches its buttons to the tallest, so an answer
  // shrank, to the floor, until the longest one beside it fitted (2026-10-16).
  rows.forEach((row) => { row.style.alignItems = 'flex-start'; });
  for (const pill of pills) {
    if (!pill.offsetParent) continue;
    const room = parseFloat(getComputedStyle(pill).minHeight);
    const base = parseFloat(getComputedStyle(pill).fontSize);
    for (let k = 0.96; base * k >= 12 && pill.getBoundingClientRect().height > room + 0.5; k -= 0.04) pill.style.fontSize = `${base * k}px`;
  }
  rows.forEach((row) => { row.style.alignItems = ''; });
}

// The back scrolls when there's too much on it, but on a phone the longest idioms went just over
// (6 px, 2026-10-10, once the corner buttons grew): shrink the back the same way, down to 70%, until
// it fits. Backs that fit are untouched. All its lines shrink together (the Thai again, the
// transliteration, the answer, the note) since 2026-10-12: the card sized to fit the screen
// (sizeCards) is shorter at Largest text, and shrinking the answer alone left them over.
// A letter's back (the Alphabet's cards, with its picture: 2026-10-16, the user's report: a large
// picture and a tiny letter, the words cut off): the letter 2.5 times the English's size; when the letter,
// the picture and the words don't fit one above another (an iPhone in Safari: 135 px of room), the
// picture beside the words (.pic-beside), then without the note (.no-note); then, as for any back,
// the words smaller until they fit.
function fitBack(el) {
  const body = el.closest('.face-body');
  const lines = [...body.children];
  for (const line of lines) line.style.fontSize = '';
  body.classList.remove('pic-beside', 'no-note');
  if (!body.offsetParent || !el.textContent) return;
  const pic = body.querySelector('.card-pic:not([hidden])');
  const letter = pic && body.querySelector('.back-script:not([hidden])');
  if (letter) letter.style.fontSize = `${parseFloat(getComputedStyle(letter).fontSize) * 2.5}px`;
  if (pic && body.scrollHeight > body.clientHeight + 1) body.classList.add('pic-beside');
  // Still too tall beside it: the letter's note goes (its class and sound are in its dialog), rather
  // than everything shrinking.
  if (pic && body.scrollHeight > body.clientHeight + 1) body.classList.add('no-note');
  const bases = lines.map((line) => parseFloat(getComputedStyle(line).fontSize));
  for (let k = 0.94; k > 0.69 && body.scrollHeight > body.clientHeight + 1; k -= 0.06) {
    lines.forEach((line, i) => { line.style.fontSize = `${bases[i] * k}px`; });
  }
}

// The card's front, sized to the card: a letter or a short word grows to fill it (2026-10-16, the
// user's call: a single letter looked lost on the card), as large as fits between the corner
// buttons' bands (the face's padding) on one line, up to CARD_TEXT_MAX; long text shrinks, as before.
const CARD_TEXT_MAX = 150;
function fitText(el) {
  el.style.fontSize = '';
  const face = el.closest('.face');
  if (!face?.offsetParent || !el.textContent) return;
  const cs = getComputedStyle(face);
  const room = face.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const base = parseFloat(getComputedStyle(el).fontSize);
  const width = face.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const lineAt = (px) => (parseFloat(getComputedStyle(el).lineHeight) || px * 1.15);
  // Against the face's room: a word with nowhere to break (ขอบคุณ) widens its own box past the card.
  // Its lines' height, without the padding that holds the marks (.card .face > .thai).
  const tall = () => { const t = getComputedStyle(el); return el.offsetHeight - parseFloat(t.paddingTop) - parseFloat(t.paddingBottom); };
  const fits = () => el.scrollWidth <= width + 1 && el.offsetWidth <= width + 1 && tall() <= room + 1;
  const oneLine = (px) => tall() <= lineAt(px) * 1.5;
  if (fits() && oneLine(base)) {
    let lo = base, hi = Math.min(CARD_TEXT_MAX, room / 1.15);
    for (let i = 0; i < 9 && hi - lo > 1; i++) {
      const mid = (lo + hi) / 2;
      el.style.fontSize = `${mid}px`;
      if (fits() && oneLine(mid)) lo = mid;
      else hi = mid;
    }
    el.style.fontSize = lo > base + 1 ? `${Math.floor(lo)}px` : '';
    return;
  }
  for (let k = 0.94; k > 0.69 && !fits(); k -= 0.06) {
    el.style.fontSize = `${base * k}px`;
  }
}
let fitTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(() => { fitCardText(); sizeLetterTiles(); fitTimeSay(); fitTimeQuiz(); fitSortCard(); if (state.view === 'tones') { fitToneWord(); fitAnswerWords(); fitLessonWords(); } if (state.view === 'alphabet' && alphaPageNow() === 'learn') fitLessonWords(els.alphaLearn); if (onAlphaQuiz()) { fitToneWord(els.aqTh); fitAnswerWords(els.aqAnswers); } if (state.view === 'time') { fitLessonWords(els.timeLearn); fitDateQuiz(); } if (state.view === 'numbers') fitNumbers(); fitToneTitle(); fitTopicName(); }, 150);
});
// The embedded Thai font can arrive after the first fit (font-display: swap), and it's wider than
// the fallback: fit again once it's in.
document.fonts?.addEventListener?.('loadingdone', () => { fitCardText(); fitSettingSelects(); sizeLetterTiles(); fitTimeSay(); fitSortCard(); if (state.view === 'tones') { fitToneWord(); fitAnswerWords(); fitLessonWords(); } if (state.view === 'alphabet' && alphaPageNow() === 'learn') fitLessonWords(els.alphaLearn); if (onAlphaQuiz()) { fitToneWord(els.aqTh); fitAnswerWords(els.aqAnswers); } if (state.view === 'time') fitLessonWords(els.timeLearn); if (state.view === 'numbers') fitNumbers(); });

export function renderCard() {
  renderReviewOnly();
  // Showing the back? Jump to the front before the new card's text goes in. Flipping back with
  // the animation would show the new card's answer for the first half of the turn.
  if (state.showingBack) setFlipped(false, { instant: true });
  const c = currentCard();
  if (!c) {
    els.learnPills.hidden = true;
    els.thai.textContent = '✓';
    els.backThai.hidden = true;
    els.translit.textContent = '';
    const dueLater = state.cards.find((card) => card.dueAt > Date.now());
    if (state.cards.length === 0) {
      els.english.textContent = 'No cards in this topic.';
      els.note.textContent = '';
    } else if (dueLater) {
      els.english.textContent = 'All caught up for now!';
      els.note.textContent = `Next card due ${formatRelative(dueLater.dueAt)}.`;
    } else {
      els.english.textContent = 'No cards available.';
      els.note.textContent = '';
    }
    els.cardSpell.hidden = true;
    els.cardSpellFront.hidden = true;
    showPic(els.cardPic, null);
    showCardTone(null);
    setFlipped(false);
    updateStats();
    renderTypeBar();
    return;
  }
  // The .thai element acts as the front face; .english/.translit/.note are the back.
  // Direction decides which language sits where.
  // Thai → English's back also repeats the Thai, styled as the English (the user's request,
  // 2026-10-08). English → Thai's back already leads with it.
  // Listen → English (2026-10-08) is Thai → English with the front's Thai replaced by its sound: a
  // big 🔊 that plays it again (listenButton).
  const thaiSide = state.direction !== 'en-th';
  els.backThai.textContent = thaiSide ? c.thai : '';
  els.backThai.hidden = !thaiSide;
  if (thaiSide) {
    if (state.direction === 'listen') els.thai.replaceChildren(listenButton(cardSay(c)));
    else els.thai.textContent = c.front || c.thai; // a Tones rule card asks in words (c.front); its Thai is the back's example
    if (c.frontCls && state.direction !== 'listen') { // its class in the class's colour, so the three look apart at a glance
      const [head, ...rest] = c.front.split(', ');
      els.thai.replaceChildren(Object.assign(document.createElement('span'), { className: `cls-${c.frontCls}`, textContent: head }), `, ${rest.join(', ')}`);
    }
    els.thai.classList.toggle('front-en', !!c.front);
    els.translit.textContent = c.translit;
    els.english.replaceChildren(...englishMarked(c));
    els.english.classList.remove('back-th');
  } else {
    els.thai.replaceChildren(...englishMarked(c));
    els.thai.classList.add('front-en');
    els.translit.textContent = c.translit;
    els.english.textContent = c.thai;
    els.english.classList.add('back-th');
  }
  els.card.classList.toggle('front-ask', !!c.front);
  // A Tones fact card's back: its letter or example word large, as a front's is (2026-12-14: it was the
  // answer's size, a 20 px word on a 500 px card). By its length; fitBack shrinks the back if it's then too tall.
  const factCard = state.section === 'tones' && thaiSide;
  els.card.classList.toggle('tone-fact', factCard);
  els.card.classList.toggle('grammar-fact', state.section === 'grammar'); // its back: the pattern first, then the example (styles.css)
  els.backThai.style.setProperty('--bt', factCard ? `${Math.min(84, Math.floor(420 / Math.max(1, c.thai.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, '').length)))}px` : '');
  noteText(els.note, cardNote(c));
  if (state.section === 'grammar') grammarCardBack(c, els.backThai, els.english, els.note);
  showPic(els.cardPic, c);
  showCardTone(c);
  renderSpelling();
  setFlipped(false);
  updateStats();
  renderLearnPills();
  renderTypeBar();
  // Auto-play Thai audio on navigation, only while the card is on screen (picking a deck or
  // changing a setting from the wordlist re-renders the hidden card too), and only if the Thai is
  // showing: English → Thai keeps quiet until the card is flipped (flipCard, handleLearnPick), or the
  // sound would give the answer away. An answered Test card opens on its Thai back.
  fitCardText();
  renderAutoBadges();
  if (state.view === 'flashcards' && state.orderMode !== 'review' && !state.reading.active) { // Review mode hides this card
    if (((state.direction !== 'en-th' && !c.front) || state.showingBack) && autoPlayOn()) speak(cardSay(c)); // c.front: its example would give the answer away
    else stopAudio(); // nothing to say yet, but don't carry on with the last card's word or spelling
  }
}

function formatRelative(ts) {
  const diff = ts - Date.now();
  if (diff <= 0) return 'now';
  const min = Math.round(diff / MINUTE);
  if (min < 60) return `in ${min} min${min === 1 ? '' : 's'}`;
  const hr = Math.round(diff / HOUR);
  if (hr < 24) return `in ${hr} hour${hr === 1 ? '' : 's'}`;
  const days = Math.round(diff / DAY);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

// Browse's "3 / 24" and ‹ 🔀 ›. Recognition hides them: it's a stream, and you move on by answering.
// A random card's place is "? / 24" (goRandom). With ‹ › going round, only a single card stops them.
function updateStats() {
  const random = state.randomAt?.queue === state.queue && state.randomAt.pos === state.pos;
  const posText = state.queue.length
    ? `${random ? '?' : state.pos + 1} / ${state.queue.length}`
    : '—';
  els.posBadges.forEach((p) => { p.textContent = posText; });
  els.prevBtn.disabled = els.nextBtn.disabled = els.randomBtn.disabled = state.queue.length < 2;
}

// `instant` skips the flip animation (.no-anim).
// Turning a card stops a spelling being read out (2026-10-09, the user's request): it's lighting the
// side being turned away. (While one is read, any sound playing is the spelling's own.)
export function stopSpellingOnTurn(turning) {
  if (turning && spelling) stopAudio();
}

export function setFlipped(flipped, { instant = false } = {}) {
  stopSpellingOnTurn(state.showingBack !== flipped);
  state.showingBack = flipped;
  if (instant) els.card.classList.add('no-anim');
  els.card.classList.toggle('flipped', flipped);
  if (instant) {
    void els.card.offsetWidth; // apply the new side before the transition comes back
    els.card.classList.remove('no-anim');
  }
}

// ---------- actions ----------

export function flipCard() {
  const c = currentCard();
  if (!c) return;
  // In Recognition and Type the card only flips by answering — unless the user has already
  // answered it, in which case they can freely flip to review.
  if (answeringMode() && !state.learnAnswers.has(c.key)) return;
  setFlipped(!state.showingBack);
  // Turning to the side that speaks says the word (speakingSide).
  if (speakingSide(c.front ? 'en-th' : state.direction, state.showingBack) && autoPlayOn()) speak(cardSay(c));
}

// The side of a card that says its Thai when turned to (or shown): Thai → English's front (the
// script) and English → Thai's back (the answer), since 2026-10-08 (the user's request). Listen →
// English's front, the sound side, since 2026-10-09: it was the script-bearing back until then, so
// the sound played on turning to the answer and not on turning back to the question (the user's
// bug report). Each side's speaker plays on demand.
export function speakingSide(dir, back) {
  return dir === 'en-th' ? back : !back;
}

// Auto-play (2026-10-09, the user's request): the card says its Thai by itself when it shows it,
// unless turned off with the A on the speaker (pref autoPlay). Off, it keeps quiet until the
// speaker is pressed: learning to recognise letters, the sound would give the answer away. Listen
// always plays, as there the sound is the question (and its A is hidden).
export function autoPlayOn() {
  if (arrivingQuiet()) return false;
  return state.direction === 'listen' || getPreferences().autoPlay !== false;
}

// Nothing plays by itself on arriving at a page from another (2026-12-08, the user: from Phrases, Stories'
// Listen said หิว and Words' list said the hidden card's สีน้ำเงิน; "we should not trigger any playing when
// navigating in from other sections"). setView opens a quiet spell when the tab changes (Words, Phrases,
// Stories, Vocab, More; a page within one, Words' list to Cards, still plays as before); the page's own auto-play (a card's,
// Listen's line, Time's quiz) waits for the next tap or key, which ends it. A safety limit of 4 s, as an
// arrival's late drawing (a story loading) comes well inside it.
let arriveQuietUntil = 0;
let arriveQuietAt = 0;
export const arrivingQuiet = () => performance.now() < arriveQuietUntil;
// Starts it; what it returns puts it back as it was (setView, when the tab hasn't changed).
export function startQuiet() {
  const before = [arriveQuietUntil, arriveQuietAt];
  arriveQuietAt = performance.now();
  arriveQuietUntil = arriveQuietAt + 4000;
  return () => { [arriveQuietUntil, arriveQuietAt] = before; };
}
for (const type of ['pointerdown', 'keydown']) {
  // After the tab's own press (setView runs on its click, which follows): the next one ends the spell.
  document.addEventListener(type, () => { if (arrivingQuiet() && performance.now() - arriveQuietAt > 50) arriveQuietUntil = 0; }, true);
}

export function renderAutoBadges() {
  const on = getPreferences().autoPlay !== false;
  els.autoBadges.forEach((b) => {
    b.hidden = state.direction === 'listen' || !!b.previousElementSibling?.hidden; // with its speaker
    b.setAttribute('aria-pressed', String(on));
    b.title = on ? 'Auto-play is on: tap to turn it off' : 'Auto-play is off: tap to turn it on';
  });
}

// Recognition answers ('good' or 'again') update the same items as Recall: right counts as FSRS
// Good (gradeItem's mode 'mc': Hard till 2026-12-02; a new card's first wait is still Recognised's),
// wrong as FSRS Again (1: Recall's Hard since 2026-11-28).
function saveDeckRating(c, rating) {
  const deckId = flashScope()?.deckOf.get(c.key)?.id || state.currentDeckId; // the card's own topic
  const it = gradeItem(c.key, state.direction, rating === 'again' ? 1 : 3, { mode: 'mc', deckId });
  c.dueAt = it.due;
  c.seen = it.reps;
}

// Flashcards' modes (prefs.orderMode, alphaOrderMode). Recognition and Type are streams you move
// through by answering, with no ‹ ›: Type is Recognition with the answer typed in Thai (2026-10-19).
export const ORDER_MODES = ['practice', 'test', 'review', 'type'];
export function answeringMode() {
  return state.orderMode === 'test' || state.orderMode === 'type';
}

// ---------- Recognition: a continuous stream ----------
// Since 2026-10-08 (the user's request) Recognition (was Test) isn't a round with a score: it's a
// stream with no ‹ ›, where answering moves you on. Words come round in passes, in Settings →
// Card order (each pass rebuilt, reshuffled if Random, never starting with the card just seen).
// A miss is relearnt, expanding retrieval practice (Landauer & Bjork) as in Recall:
// - wrong: back RELEARN_GAPS[1] cards later (step 1);
// - right at step 1: once more RELEARN_GAPS[2] cards later (step 2), to make sure it's stuck;
// - right at step 2, or first time: back to the normal rotation.
// A wrong answer at any step starts again from step 1.
const RELEARN_GAPS = { 1: [2, 4], 2: [6, 9] };

// A fresh stream: no words being relearnt, and no pending move to the next card.
export function resetRecognition() {
  state.relearn = new Map();
  state.carry = [];
  state.trail = [];
  state.ahead = [];
  state.brought = null;
  state.answerSeq += 1;
}

export function requeueRecognition(c, isCorrect) {
  // A card brought from another mode, now answered, has had its turn: its own later in the pass goes, or a
  // comeback it was waiting for. (Not with cards gone back past, whose places in the queue would shift.)
  if (onBrought() && !state.ahead.length) {
    const idx = state.queue[state.pos];
    for (let i = state.queue.length - 1; i > state.pos; i--) if (state.queue[i] === idx) state.queue.splice(i, 1);
    state.carry = state.carry.filter((x) => x.idx !== idx);
  }
  const step = isCorrect ? (state.relearn.get(c.key) === 1 ? 2 : 0) : 1;
  if (!step) {
    state.relearn.delete(c.key);
    return;
  }
  state.relearn.set(c.key, step);
  const [lo, hi] = RELEARN_GAPS[step];
  const at = state.pos + 1 + lo + Math.floor(Math.random() * (hi - lo + 1));
  // Past the end of this pass: into the next one, the same distance on (appending it here could
  // bring it straight back).
  if (at > state.queue.length) state.carry.push({ idx: state.queue[state.pos], at: at - state.queue.length });
  else state.queue.splice(at, 0, state.queue[state.pos]);
}

// Recognition's next card: on through the pass, then straight into the next one.
// Recognition's and Type's way back (2026-11-28, the user's call: swipe right to go back as left goes
// on): each card left is kept with its answer, if any (state.trail); a swipe right shows it again as
// it was, an answered one still answered, so it can't be graded twice; going on from there retraces
// the cards come back past (state.ahead) before the stream moves on. Each entry holds the queue it was
// in, since a new pass makes a new one. A fresh stream (resetRecognition) starts both empty.
const TRAIL_MAX = 50;
function streamPlace() {
  const key = state.queue[state.pos] != null ? state.cards[state.queue[state.pos]]?.key : null;
  return { queue: state.queue, pos: state.pos, answer: key != null ? state.learnAnswers.get(key) || null : null, key };
}
function toStreamPlace(p) {
  state.queue = p.queue;
  state.pos = p.pos;
  state.learnAnswers = p.answer ? new Map([[p.key, p.answer]]) : new Map();
  renderCard();
}
export function streamBack() {
  if (!state.trail.length) return false;
  state.ahead.push(streamPlace());
  toStreamPlace(state.trail.pop());
  return true;
}

// `draw: false` moves on without showing the card, for restoreMode, which may put another in front of it.
export function advance({ draw = true } = {}) {
  state.trail.push(streamPlace());
  if (state.trail.length > TRAIL_MAX) state.trail.shift();
  if (state.ahead.length) {
    toStreamPlace(state.ahead.pop());
    return;
  }
  state.learnAnswers = new Map(); // a card that comes round again starts unanswered
  state.pos += 1;
  if (state.pos >= state.queue.length) {
    const last = state.queue[state.queue.length - 1];
    // Comebacks carried over take the place of that card's turn in the new pass: take those cards
    // out first, then put each in at its distance (in order, so one can't shift another).
    const carried = new Map(state.carry.map((c) => [c.idx, c.at])); // a card's latest comeback wins
    const queue = buildFlashcardQueue().filter((i) => !carried.has(i));
    if (queue.length > 1 && queue[0] === last) [queue[0], queue[1]] = [queue[1], queue[0]];
    for (const [idx, at] of [...carried].sort((x, y) => x[1] - y[1])) queue.splice(Math.min(queue.length, at), 0, idx);
    state.carry = [];
    state.queue = queue;
    state.pos = 0;
  }
  if (draw) renderCard();
}

// Browse's ‹ ›, going round: past the last card is the first again, and back from the first the
// last (2026-10-21, the user's request; they stopped at the ends).
// Moving on from a random card forgets it was one: come round to it again and it has its number
// (2026-10-21, the user's report: the "?" came back).
export function goPrev() {
  if (answeringMode() || state.queue.length < 2) return;
  state.pos = (state.pos - 1 + state.queue.length) % state.queue.length;
  state.randomAt = null;
  renderCard();
}

export function goNext() {
  if (answeringMode() || state.queue.length < 2) return;
  state.pos = (state.pos + 1) % state.queue.length;
  state.randomAt = null;
  renderCard();
}

// Browse's 🔀 (2026-10-21, the user's request): a card from anywhere in the topic, its place shown
// as "? / 24", since in a topic's own order the number gives the word away. The draws go through
// every card before one comes again (a shuffled bag, kept with the queue it's drawn from, so a new
// queue starts a new one), and ‹ › go on from the card drawn.
export function goRandom() {
  if (answeringMode() || state.queue.length < 2) return;
  let bag = state.randomBag;
  if (bag?.queue !== state.queue || !bag.left.some((p) => p !== state.pos)) {
    let left = shuffled(state.queue.map((_, p) => p).filter((p) => p !== state.pos));
    const at = (p) => state.cards[state.queue[p]];
    if (at(state.pos)?.alphaSet === 'tones') { // few of one tone running, as ‹ › (drawn from the end)
      const tone = (p) => toneOfTranslit(at(p).translit);
      left = spreadTones(left, { tone, before: [tone(state.pos)] }).reverse();
    }
    bag = state.randomBag = { queue: state.queue, left };
  }
  let pos = bag.left.pop();
  if (pos === state.pos) pos = bag.left.pop(); // reached with ‹ › since: the next one instead
  state.pos = pos;
  state.randomAt = { queue: state.queue, pos };
  renderCard();
}

export function rebuildCurrentQueue({ draw = true } = {}) {
  if (!state.flashScopeId) return;
  if (reviewOnlySignature() !== state.reviewOnlySig) loadCards(); // the list shown changed meanwhile
  // A rebuilt queue is a new round, and a fresh Recognition stream (answers are saved as given).
  resetRecognition();
  state.learnAnswers = new Map();
  state.queue = buildFlashcardQueue();
  state.pos = 0;
  if (draw) renderCard();
}

export function setOrderMode(mode) {
  if (!ORDER_MODES.includes(mode) || mode === state.orderMode || !sectionHasMode(state.section, mode)) return;
  const leaving = state.orderMode;
  const shown = (leaving === 'review' ? state.review?.current : currentCard())?.key ?? null; // it comes too (bringCard)
  if (leaving === 'review') putBackEntry();
  else state.modeSnap[leaving] = snapMode();
  state.orderMode = mode;
  els.stage.dataset.order = mode;
  els.orderButtons.forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.order === mode ? 'true' : 'false');
  });
  state.answerSeq += 1; // cancels a pending move to the next card
  setPreferences({ [SECTION_PREFS[state.section]?.[0] || 'orderMode']: mode });
  if (leaving === 'review') stopAudio(); // Recall's stream itself stays in state.review
  if (mode === 'review') {
    enterReview(shown);
  } else {
    if (leaving === 'review') loadCards(); // Recall's grades, for the cards' progress
    restoreMode(mode, shown);
  }
  fitCardText(); // the card's height: each mode has its own buttons under it
  if (mode === 'type') els.typeBox.focus({ preventScroll: true }); // in the tap, so a phone's keyboard opens
}

// Each mode keeps its own place (the user's call, 2026-10-08, after trying one shared word): Browse
// its position, Recognition its stream (words waiting to come back included), Recall its stream
// (state.review). Changing direction or topic starts them all afresh (discardModes).
// Since 2026-12-23 (the user's call: "keep their separate sources, but if you click over, it should share
// between the 4 options. For all deck types") the card on screen comes with you, shown first in the mode you
// go to. In Recognition, Type and Recall it's a visitor: their own stream carries on after it, from where it
// was, and is as it was if you leave again without answering it. Browse goes to the card in its list.
function snapMode() {
  const c = currentCard();
  const answered = !!(c && state.learnAnswers.has(c.key)); // Recognition or Type left mid-pause
  return {
    queue: state.queue, pos: state.pos, relearn: state.relearn, carry: state.carry, sig: state.reviewOnlySig, answered,
    ...(!answered && onBrought() ? state.brought.own : null),
  };
}

function restoreMode(mode, shown = null) {
  if (!state.flashScopeId) return;
  const snap = state.modeSnap[mode];
  state.modeSnap[mode] = null;
  // Never been here, or words have gone into or out of Flashcards since: start afresh.
  if (!snap || snap.sig !== reviewOnlySignature()) {
    rebuildCurrentQueue({ draw: false });
  } else {
    state.learnAnswers = new Map();
    Object.assign(state, { queue: snap.queue, pos: snap.pos, relearn: snap.relearn, carry: snap.carry, reviewOnlySig: snap.sig, trail: [], ahead: [], brought: null });
    // An answered Recognition card was saved when answered: carry on to the next one.
    if ((mode === 'test' || mode === 'type') && snap.answered) advance({ draw: false });
  }
  bringCard(shown);
  renderCard();
}

// The card brought from another mode is the one showing.
const onBrought = () => !!state.brought && state.brought.queue === state.queue && state.brought.pos === state.pos;

// The card (its key) that was on screen in the mode left, put first in this one. Nothing to do if this mode is
// on it already, or it's gone from the list meanwhile. The queue is copied, so `own`, the stream without it, is
// there to go back to (snapMode); its own turn later in the pass goes only once it's answered (requeueRecognition).
function bringCard(key) {
  if (key == null || currentCard()?.key === key) return;
  const idx = state.cards.findIndex((c) => c.key === key);
  if (idx < 0) return;
  if (!answeringMode()) {
    state.pos = Math.max(0, state.queue.indexOf(idx));
    state.randomAt = null;
    return;
  }
  const own = { queue: state.queue, pos: state.pos };
  state.queue = [...state.queue.slice(0, state.pos), idx, ...state.queue.slice(state.pos)];
  state.brought = { queue: state.queue, pos: state.pos, own };
}

// The same for Recall, whose stream has no queue: its own card waits in `kept` and comes next (nextEntry).
// True if it showed the card.
export function bringEntry(key) {
  const r = state.review;
  if (key == null || r.current?.key === key) return false;
  const e = reviewPool().find((x) => x.key === key);
  if (!e) return false;
  r.kept = r.current;
  showEntry(e);
  return true;
}

// Leaving Recall on a card brought there and not graded: its own card is the current one again.
function putBackEntry() {
  const r = state.review;
  if (!r?.kept) return;
  r.current = r.kept;
  r.kept = null;
  r.lastKey = itemKeyOf(r.current.key, r.current.dir);
}

export function discardModes() {
  state.modeSnap = { practice: null, test: null, type: null };
  if (state.review) {
    state.review = null;
    renderToday();
  }
}

export function setDirection(direction) {
  if (!['en-th', 'th-en', 'listen'].includes(direction) || !sectionHasDirection(state.section, direction)) return;
  state.direction = direction;
  els.directionButtons.forEach((b) => {
    b.setAttribute('aria-checked', b.dataset.direction === direction ? 'true' : 'false');
  });
  setPreferences({ [SECTION_PREFS[state.section]?.[1] || 'direction']: direction });
  // Each direction has its own progress, so re-read it; every mode starts afresh.
  loadCards();
  if (state.review) stopAudio();
  discardModes();
  rebuildCurrentQueue();
  enterReview();
  if (state.orderMode === 'type') els.typeBox.focus({ preventScroll: true }); // in the tap, so a phone's keyboard opens
}

// For card c in the current deck, deterministically pick:
//  - which side to test ('en' = English shown on pills, 'th' = Thai shown on pills)
//  - two distractors from the same deck (different from c)
//  - the order of the three pills
// Result is stable per (card.key, deck.id, seen-count).
// On odd `seen` counts, flip the side so each card is shown both ways.
// Where Recognition's wrong answers come from: the scope's words; a list of fewer than 3 words,
// every topic's.
export function distractorPool(card) {
  if (state.section === 'alphabet' || state.section === 'tones' || state.section === 'grammar') return state.cards;
  if (state.section === 'classifiers') return state.cards.length >= 4 ? state.cards : mergeProgressIntoCards(clfFlashScope('all').cards); // a short list: every classifier's
  return state.cards.length >= 3 ? state.cards : mergeProgressIntoCards(resolveScope('all').cards);
}

// Tone and Sound Pairs words list their partners (decks.json `partners`: card keys of the same set,
// in that topic), and the colours (2026-12-02). Recognition offers them as the wrong answers (the
// user's request, 2026-10-08). The card's own topic in scope comes first; on Everything or a category,
// where the card may come from another topic, every topic's partners for it.
let partnerIndex = null;
function allPartners() {
  if (!partnerIndex) {
    partnerIndex = new Map();
    for (const d of state.decks) {
      for (const c of d.cards) {
        if (!c.partners) continue;
        const k = cardKey(c);
        partnerIndex.set(k, [...new Set([...(partnerIndex.get(k) || []), ...c.partners])]);
      }
    }
  }
  return partnerIndex;
}
function partnersOf(card) {
  const deck = flashScope()?.deckOf.get(card.key);
  const own = deck?.cards.find((c) => c.partners && cardKey(c) === card.key)?.partners;
  return own || allPartners().get(card.key) || [];
}

// What a Recognition answer says: the Thai, or the English; a Read the Tone syllable's, its tone.
const TONE_ANSWERS = { mid: 'mid tone', low: 'low tone', falling: 'falling tone', high: 'high tone', rising: 'rising tone' };
const TONE_MARKS_TL = { '\u0300': 'low', '\u0302': 'falling', '\u0301': 'high', '\u030c': 'rising' };
export const toneOfTranslit = (tl) => TONE_MARKS_TL[(tl || '').normalize('NFD').match(/[\u0300\u0302\u0301\u030c]/)?.[0]] || 'mid';
const answerText = (c, side) => (side === 'th' ? c.thai : c.alphaSet === 'tones' ? TONE_ANSWERS[toneOfTranslit(c.translit)] : c.english);

// What sort of thing a card is, when it's a piece of the script rather than a word (2026-12-06, the
// user: "when displaying a vowel in multiple choice, only other vowels should be options. likewise when a
// Thai numeral is displayed, only numbers": อื beside "fingernail" and "uppercut" in Fading words was too
// easy). A Thai digit (๓, ๒๕), a vowel (the Alphabet's, the vowel topics', เ◌), a consonant, a tone mark;
// null for a word. Recognition's wrong answers are of the card's sort, and a word's aren't any of these.
const GLYPH_TOPICS = {
  vowel: ['script-vowels', 'script-diphthongs', 'script-closed-vowels', 'script-vowel-names'],
  letter: ['script-consonants-all', 'script-mid', 'script-high', 'script-low-paired', 'script-low-sonorant', 'script-lookalikes'],
  mark: ['script-marks'],
};
let glyphKinds = null; // card key -> sort
function glyphKind(card) {
  if (/^[๐-๙][๐-๙\s,.]*$/.test(card.thai || '')) return 'digit';
  if (card.alpha) return { vowels: 'vowel', consonants: 'letter', symbols: 'mark' }[card.alphaSet] || null;
  if (!glyphKinds) {
    glyphKinds = new Map();
    for (const [kind, ids] of Object.entries(GLYPH_TOPICS)) {
      for (const d of state.decks) if (ids.includes(d.id)) for (const c of d.cards) glyphKinds.set(cardKey(c), kind);
    }
  }
  return glyphKinds.get(card.key || cardKey(card)) || null;
}
// Every card of a sort, for when the cards in play have too few (one vowel among words): the topics'.
function glyphPool(kind) {
  const seen = new Set(), out = [];
  for (const d of state.decks) {
    if (d.passage) continue;
    for (const c of d.cards) {
      const key = cardKey(c);
      if (seen.has(key) || glyphKind({ ...c, key }) !== kind) continue;
      seen.add(key); out.push({ ...c, key });
    }
  }
  return out;
}

function buildLearnTrial(card, deckCards, seenOverride) {
  const seen = seenOverride != null ? seenOverride : (card.seen || 0);
  const seed = hashStr(`${state.flashScopeId}::${card.key}::${seen}::${state.direction}`);
  const rng = makeRng(seed);

  // Side = which language appears on the answer pills.
  // en-th: question is English (front), pills are Thai answers.
  // th-en: question is Thai (front), pills are English answers.
  const side = state.direction === 'en-th' ? 'th' : 'en';

  // Pick 2 distinct distractors deterministically: a Tone or Sound Pairs word's partners first (the
  // near-identical words are the point), or a consonant's look-alikes, then any others from the pool.
  const pick = (from, count) => {
    const pool = from.slice();
    // Fisher-Yates with seeded rng, take the last `count`.
    for (let i = pool.length - 1; i > 0 && i > pool.length - 1 - count; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(-count);
  };
  // Listening: never a word that sounds the same (ย่า and หญ้า, ไม่ and ไหม้), which no ear could tell
  // apart. The same transliteration means the same sound.
  const sound = (c) => (c.translit || '').toLowerCase().replace(/[\s-]/g, '');
  const audible = (c) => state.direction !== 'listen' || sound(c) !== sound(card);
  // The Alphabet's consonants (keyed abc:ด, not in the topics' partners): its look-alikes, from the
  // cards in play, so Common doesn't bring back the rare ones.
  const partners = (card.alphaSet === 'consonants'
    ? deckCards.filter((d) => lookalikesOf(card.thai).includes(d.thai))
    : partnersOf(card).map((key) => state.cardIndex.get(key)?.card).filter(Boolean).map((c) => ({ ...c, key: cardKey(c) })))
    .filter(audible);
  const kind = glyphKind(card);
  const sameKind = (d) => glyphKind(d) === kind;
  const distractors = partners.length ? pick(partners.filter(sameKind), Math.min(2, partners.filter(sameKind).length)) : [];
  if (distractors.length < 2) {
    const fresh = (d) => d.key !== card.key && audible(d) && !distractors.some((x) => x.key === d.key)
      && answerText(d, side) !== answerText(card, side);
    let others = deckCards.filter((d) => fresh(d) && sameKind(d));
    // Too few of its sort in play: a vowel or digit gets others from the topics; a word, any card.
    if (others.length < 2 - distractors.length) {
      others = kind ? [...others, ...glyphPool(kind).filter((d) => fresh(d) && !others.some((x) => x.key === d.key))]
        : deckCards.filter(fresh);
    }
    // Not a stray from a set whose cards always show two of each other (a colour's options are three
    // colours): one beside other words couldn't be the answer (2026-12-02, found with the colours:
    // "slippery" with "white" and "yellow"). Unless that leaves too few. Not the Alphabet's letters,
    // whose look-alike groups take in most of them.
    const loose = card.alpha ? others : others.filter((d) => (allPartners().get(d.key) || []).length < 2);
    const need = 2 - distractors.length;
    distractors.push(...pick(loose.length >= need ? loose : others, need));
  }

  // Compose 3 options and shuffle deterministically. Tones' Read (Read the Tone's
  // syllables) answer with a tone: the right one and two others.
  // A Tones fact card with a fixed set of answers (a class, a tone, live or dead): the right one and up to two more.
  // Every one of them, in their own order (2026-12-14; the right one and two more, shuffled, till then: three
  // of the five tones made a guess right one time in three, and the answers moved about card to card).
  if (side === 'en' && card.answers) return { side, fixed: true, options: card.answers.map((text) => ({ text, isCorrect: text === card.english })) };
  const opts = side === 'en' && card.alphaSet === 'tones'
    ? [answerText(card, side), ...pick(Object.values(TONE_ANSWERS).filter((t) => t !== answerText(card, side)), 2)]
      .map((text, i) => ({ text, isCorrect: i === 0 }))
    : [card, ...distractors].map((c) => ({
      text: answerText(c, side),
      isCorrect: c.key === card.key,
    }));
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }

  return { side, options: opts };
}

function renderLearnPills() {
  els.learnPills.innerHTML = '';
  els.learnPills.classList.remove('locked');
  els.card.classList.remove('answered');
  const c = currentCard();
  if (state.orderMode !== 'test' || !c) {
    els.learnPills.hidden = true;
    return;
  }
  els.learnPills.hidden = false;
  els.learnPills.classList.toggle('fact-pills', state.section === 'tones' || state.section === 'grammar'); // one height in every Tones deck

  // If we've already answered this card in this session, reproduce that exact trial.
  const prior = state.learnAnswers.get(c.key);
  const trial = buildLearnTrial(c, distractorPool(c), prior?.seedSeen);

  // renderCard already set the front face based on state.direction.
  for (const opt of trial.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'learn-pill' + (trial.side === 'th' ? ' thai-pill' : '');
    btn.textContent = opt.text;
    // A tone, drawn over its name as Read's answers are; a class in its colour.
    const tone = trial.fixed && opt.text.match(/^(\w+) tone$/)?.[1].toLowerCase();
    if (tone && TONE_ORDER.includes(tone)) { btn.replaceChildren(toneCurve(tone, { staff: false }), Object.assign(document.createElement('span'), { textContent: cap(tone) })); btn.classList.add('tone-pill', `tone-${tone}`); btn.dataset.answer = opt.text; }
    btn.addEventListener('click', () => handleLearnPick(btn, opt.isCorrect));
    els.learnPills.appendChild(btn);
  }

  if (prior) {
    // Card was answered earlier — lock pills into the answered state.
    els.learnPills.classList.add('locked');
    els.card.classList.add('answered');
    setFlipped(true); // show the back face (English/translit/note)
    const correctText = answerText(c, trial.side);
    for (const p of els.learnPills.querySelectorAll('.learn-pill')) {
      if ((p.dataset.answer || p.textContent) === correctText) {
        p.classList.add('correct');
      } else if ((p.dataset.answer || p.textContent) === prior.pickedText && !prior.isCorrect) {
        p.classList.add('wrong');
      } else if (!prior.isCorrect) {
        p.classList.add('dimmed');
      }
    }
  }
}

function handleLearnPick(btn, isCorrect) {
  if (els.learnPills.classList.contains('locked')) return;
  els.learnPills.classList.add('locked');

  const c = currentCard();

  // Highlight pills: clicked one as correct/wrong; if wrong, also reveal which was right.
  if (isCorrect) {
    btn.classList.add('correct');
  } else {
    btn.classList.add('wrong');
    for (const p of els.learnPills.querySelectorAll('.learn-pill')) {
      if (p !== btn) p.classList.add('dimmed');
    }
    // Mark the correct pill green.
    const trial = buildLearnTrial(c, distractorPool(c));
    const correctText = answerText(c, trial.side);
    for (const p of els.learnPills.querySelectorAll('.learn-pill')) {
      if ((p.dataset.answer || p.textContent) === correctText) {
        p.classList.remove('dimmed');
        p.classList.add('correct');
      }
    }
  }

  // The answer, so a re-render (Settings opened over it, say) shows the card still answered.
  state.learnAnswers.set(c.key, {
    pickedText: btn.dataset.answer || btn.textContent,
    isCorrect,
    seedSeen: c.seen || 0, // remember the seen-count used to build this trial
  });
  els.card.classList.add('answered');

  // Flip the card to reveal the back face; in English → Thai that's the Thai, so say it now.
  setFlipped(true);
  if ((state.direction === 'en-th' || c.front) && autoPlayOn()) speak(cardSay(c));

  // Saved now, so leaving during the pause loses nothing; then on to the next card, after Settings →
  // Flashcards' pause for a right answer, or the longer one for a wrong answer (to take in the right
  // one). Changing mode, direction or topic cancels it.
  saveDeckRating(c, isCorrect ? 'good' : 'again');
  requeueRecognition(c, isCorrect);
  if (state.pickerOpen) renderDeckPicker();
  const s = getSettings();
  const seq = ++state.answerSeq;
  setTimeout(() => {
    if (seq === state.answerSeq && state.orderMode === 'test' && state.view === 'flashcards') advance();
  }, isCorrect ? s.learnPauseMs : s.wrongPauseMs);
}
