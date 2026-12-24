// Cards, Recall: the review stream, its card and its grades.
import { ownSection, showPic } from './alphabet.js';
import { listenButton, speak, spellingFor } from './audio.js';
import { autoPlayOn, fitCardText, renderAutoBadges, speakingSide, stopSpellingOnTurn } from './cards.js';
import { cardKey, cardSay } from './data.js';
import { grammarCardBack } from './grammar-page.js';
import { fsrsR, gradeItem, itemKeyOf } from './review.js';
import { flashScope, leaveReviewSession } from './scopes.js';
import { DAY, els, state } from './state.js';
import { loadStore } from './store.js';
import { cardNote, noteText } from './ui.js';
import { englishMarked } from './wordlist.js';

// ---------- Review mode: a continuous stream ----------
// Since 2026-10-08 (the user's request) Review has no start or end: a stream of cards from the
// words in Cards' scope (until 2026-10-20 the ones you'd added), in its direction, ordered to help recall. Every card is
// recall and self-grading (multiple choice is Test mode's). Every grade goes to FSRS, which decides
// what's due on later visits. Within a visit (pickReviewEntry):
// 1. A card you missed (Again) comes back REVIEW_RETURN[1] cards later, a Hard one REVIEW_RETURN[2]
//    later, until you mark it Easy. An Easy card drops out of the rotation.
// 2. Due cards, weakest (lowest recall probability) first, with a new word every NEW_EVERY cards.
// 3. New words, in the scope's order (a list's: the order you added them). They aren't labelled as new.
// 4. When nothing's due, the cards you're most likely to have forgotten, so the stream never runs
//    dry. (FSRS's same-day rule, tweaked so repeats never lengthen a gap, keeps a long sitting
//    from pushing words out.)
// A card isn't shown again within RECENT cards (fewer in a small pool). See docs/review-design.md.

const REVIEW_RETURN = { 1: [2, 4], 2: [6, 9] }; // cards later: Again, Hard
const NEW_EVERY = 4;
const RECENT = 5;

// Recall's words: every word in Cards' scope, in its order (a list's: the order you added them),
// with its progress in one direction (it: null for a word not started in it). Until the lists spike
// (2026-10-20) it was the words you'd added with 🔁, in that scope.
export function reviewPool(dir = state.direction) {
  const items = loadStore().items || {};
  // The Alphabet's Recall: every card of its set, in order.
  if (ownSection()) { // the Alphabet's and Classifiers' Recall: every card of the set, in order
    const { id, cards } = flashScope();
    return cards.map((c) => ({ key: cardKey(c), dir, deckId: id, it: items[itemKeyOf(cardKey(c), dir)] || null }));
  }
  const scope = flashScope();
  if (!scope) return [];
  return scope.cards.map((c) => {
    const key = cardKey(c);
    return { key, dir, deckId: scope.deckOf.get(key)?.id || null, it: items[itemKeyOf(key, dir)] || null };
  });
}

// The next card in the stream (see the top of this section), or null with no words to review.
function pickReviewEntry(r, now = Date.now()) {
  const pool = reviewPool();
  if (!pool.length) return null;
  const ik = (e) => itemKeyOf(e.key, e.dir);
  const gap = Math.min(RECENT, pool.length - 1);
  const recent = (e) => r.shownAt.has(ik(e)) && r.count - r.shownAt.get(ik(e)) < gap;
  const R = (e) => fsrsR(Math.max(0, (now - e.it.last) / DAY), e.it.s);
  // 1. Missed and hard cards whose turn has come, the longest waiting first.
  const back = pool.filter((e) => r.returnAt.has(ik(e)) && r.returnAt.get(ik(e)) <= r.count && ik(e) !== r.lastKey)
    .sort((x, y) => r.returnAt.get(ik(x)) - r.returnAt.get(ik(y)));
  if (back.length) return back[0];
  const free = pool.filter((e) => !recent(e) && !r.returnAt.has(ik(e)));
  const due = free.filter((e) => e.it && e.it.due <= now).sort((x, y) => R(x) - R(y));
  const news = free.filter((e) => !e.it);
  // 2 and 3. Due cards, with a new word every NEW_EVERY cards; new words when nothing's due.
  if (news.length && (!due.length || r.sinceNew >= NEW_EVERY)) return news[0];
  if (due.length) return due[0];
  // 4. Nothing due: the cards most likely forgotten.
  const ahead = free.filter((e) => e.it).sort((x, y) => R(x) - R(y));
  if (ahead.length) return ahead[0];
  // A small pool, everything recent or waiting to come back: the card shown longest ago.
  const rest = pool.filter((e) => ik(e) !== r.lastKey);
  return (rest.length ? rest : pool).sort((x, y) => (r.shownAt.get(ik(x)) ?? -1) - (r.shownAt.get(ik(y)) ?? -1))[0];
}


// Review mode (Flashcards → Review, since 2026-10-08; it was the Review tab): the card, while the
// stream runs. With none of the scope's words in Review, Flashcards' empty message shows instead
// (renderReviewOnly).
export function renderToday() {
  if (!state.cardIndex.size) return; // decks not loaded yet
  const was = els.review.hidden;
  els.review.hidden = !state.review;
  // Shown only now (a stream started on coming to Cards in Recall: enterReview's presentEntry fitted
  // it while hidden): sized now (2026-10-16, the user's report: after a reload, or once a stream had
  // ended, the card kept the stylesheet's height, its foot too low, until a mode switch).
  if (was && !els.review.hidden && state.view === 'flashcards') fitCardText();
}

// The next card in the stream. With no words left (all taken out of Review), the stream stops and
// Flashcards' empty message shows.
export function nextEntry() {
  const r = state.review;
  // After a card brought from another mode, the stream's own (bringEntry), if it's still in the list.
  const kept = r?.kept && reviewPool().find((x) => x.key === r.kept.key);
  if (r) r.kept = null;
  const e = kept || (r && pickReviewEntry(r));
  if (!e) {
    leaveReviewSession();
    renderToday();
    return;
  }
  showEntry(e);
}

export function showEntry(e) {
  const r = state.review;
  const key = itemKeyOf(e.key, e.dir);
  r.count += 1;
  r.shownAt.set(key, r.count);
  r.lastKey = key;
  r.sinceNew = e.it ? r.sinceNew + 1 : 0;
  r.current = e;
  presentEntry();
}

export function presentEntry() {
  const r = state.review;
  const e = r.current;
  const { card } = state.cardIndex.get(e.key);
  const thaiFirst = e.dir !== 'en-th'; // Thai → English, or Listen → English
  const listen = e.dir === 'listen';
  r.revealed = false;
  r.answered = false;
  // Back to the front before the new card's text goes in, without the turn (it would show the new
  // answer for half of it).
  setReviewFlipped(false, { instant: true });

  // Listen → English: the sound only, the word's waveform, as on Flashcards' card. (Until
  // 2026-10-08 Settings → Recall → Show Thai script made Thai → English audio only, with an eye
  // button to show the script; Listen replaced both.)
  // A card that asks in words (card.front: Grammar's, 2026-12-16) keeps its Thai for the back, as renderCard does.
  if (listen) els.reviewPrompt.replaceChildren(listenButton(cardSay(card)));
  else els.reviewPrompt.replaceChildren(...(card.front || thaiFirst ? [card.front || card.thai] : englishMarked(card)));
  els.reviewPrompt.className = 'review-prompt thai' + (thaiFirst && !card.front ? '' : ' front-en');
  els.reviewCard.classList.toggle('grammar-fact', state.section === 'grammar');
  // The back, as Flashcards' (renderCard): Thai → English repeats the Thai at the English's size,
  // then the transliteration, the answer, the note and the spelling.
  els.reviewBackThai.textContent = thaiFirst ? card.thai : '';
  els.reviewBackThai.hidden = !thaiFirst;
  els.reviewMain.replaceChildren(...(thaiFirst ? englishMarked(card) : [card.thai]));
  els.reviewMain.className = 'english' + (thaiFirst ? '' : ' back-th');
  els.reviewTranslit.textContent = card.translit;
  noteText(els.reviewNote, cardNote(card));
  if (state.section === 'grammar') grammarCardBack(card, els.reviewBackThai, els.reviewMain, els.reviewNote);
  showPic(els.reviewPic, card);
  // The spelling is only spoken (its written line on the back went on 2026-10-09, the user's call).
  const groups = spellingFor(card);
  // Spell it aloud: on the front only when it shows the Thai (as on Flashcards' card).
  els.reviewSpell.hidden = !thaiFirst || !!card.front || !groups;
  els.reviewSpellBack.hidden = !groups;
  els.reviewGrades.hidden = true;
  // Every item is recall, new ones too (the user's call, 2026-10-07): recognition is Flashcards' job.
  // The ⟳ is yellow until the card's turned: the next thing to do (Show's job until 2026-10-08).
  els.reviewFlip.classList.add('reveal');
  // English → Thai: no audio until the answer is shown, or it would give the answer away.
  els.reviewSpeak.hidden = !thaiFirst || !!card.front;
  renderAutoBadges();
  fitCardText(); // sizes the card too
  if (thaiFirst && !card.front && autoPlayOn()) speak(cardSay(card));
}

// Review's card turns like Flashcards' (.card.flipped). Before Show it only turns to the answer
// (revealAnswer); after, a tap turns it either way.
function setReviewFlipped(flipped, { instant = false } = {}) {
  const r = state.review;
  stopSpellingOnTurn(!!r && r.flipped !== flipped);
  if (r) r.flipped = flipped;
  if (instant) els.reviewCard.classList.add('no-anim');
  els.reviewCard.classList.toggle('flipped', flipped);
  if (instant) {
    void els.reviewCard.offsetWidth; // apply the new side before the transition comes back
    els.reviewCard.classList.remove('no-anim');
  }
}

export function revealAnswer() {
  const r = state.review;
  if (!r || r.revealed) return;
  const e = r.current;
  r.revealed = true;
  setReviewFlipped(true);
  els.reviewFlip.classList.remove('reveal');
  els.reviewSpeak.hidden = false;
  els.reviewSpell.hidden = !spellingFor(state.cardIndex.get(e.key).card);
  renderAutoBadges(); // the front's speaker (and its A) shows now
  const { card } = state.cardIndex.get(e.key);
  if (speakingSide(card.front ? 'en-th' : e.dir, true) && autoPlayOn()) speak(cardSay(card));
  els.reviewGrades.hidden = false;
}

// After the answer's been shown, ⟳ or a tap turns the card either way, saying the Thai when it
// turns to the side that speaks (speakingSide), as Flashcards' card does.
export function turnReviewCard() {
  const r = state.review;
  setReviewFlipped(!r.flipped);
  const { card } = state.cardIndex.get(r.current.key);
  if (speakingSide(card.front ? 'en-th' : r.current.dir, r.flipped) && autoPlayOn()) speak(cardSay(card));
}

// Save the grade, and set when the card comes back in this visit: Again and Hard a few cards later
// (REVIEW_RETURN), Easy not until its turn comes round again.
function recordGrade(g) {
  const r = state.review;
  const e = r.current;
  const key = itemKeyOf(e.key, e.dir);
  gradeItem(e.key, e.dir, g, { mode: 'recall', deckId: e.deckId });
  const back = REVIEW_RETURN[g];
  if (back) r.returnAt.set(key, r.count + back[0] + Math.floor(Math.random() * (back[1] - back[0] + 1)));
  else r.returnAt.delete(key);
}

export function gradeCurrent(g) {
  const r = state.review;
  if (!r || !r.revealed || r.answered) return;
  r.answered = true;
  // A swiped card (bindYesNoSwipe) back in place at once, not eased back from off the side.
  const card = els.reviewCard;
  if (card.style.transform) {
    card.classList.add('swiping');
    card.classList.remove('ps-yes', 'ps-no', 'ps-going');
    card.style.transform = '';
    void card.offsetWidth;
    card.classList.remove('swiping');
  }
  recordGrade(g);
  nextEntry();
}

export function handleReviewKey(e) {
  const r = state.review;
  const enter = e.key === 'Enter' || e.key === ' ';
  if (!r) return;
  if (!r.revealed) {
    if (enter) {
      e.preventDefault();
      revealAnswer();
    }
  } else if (e.key === '1' || e.key === 'ArrowLeft') { // Forgot (FSRS Again), as a swipe left
    gradeCurrent(1);
  } else if (e.key === '2' || e.key === 'ArrowRight') { // Remembered (FSRS Good), as a swipe right
    gradeCurrent(3);
  } else if (enter) {
    e.preventDefault();
    gradeCurrent(3); // Remembered (FSRS Good)
  }
}
