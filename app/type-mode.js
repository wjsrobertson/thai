// Cards, Type: the answer typed, and holding the page still under a phone's keyboard.
import { KEDMANEE, clusters, firstWrong, sameThai, tidiedNote, tidy } from '../typing.js';
import { speak } from './audio.js';
import { advance, autoPlayOn, currentCard, distractorPool, fitCardText, requeueRecognition, setFlipped } from './cards.js';
import { cardSay } from './data.js';
import { renderDeckPicker } from './picker.js';
import { gradeItem } from './review.js';
import { flashScope } from './scopes.js';
import { els, state } from './state.js';
import { getSettings } from './store.js';
import { noteTypedKeys } from './typing-page.js';
import { PHONE_LAYOUT, popEl, TOUCH_SCREEN } from './ui.js';

// ---------- Type: Recognition with the answer typed (2026-10-19) ----------
// The user's idea: a fourth mode, Recognition with a box in place of its three answers, and the
// answer typed in Thai in every direction (the user's call): English → Thai from memory, Listen →
// what you hear, Thai → English by copying the Thai shown, which is practice at finding the keys.
// The checker is typing.js. Each card:
// - right as soon as the box matches, once tidied (ํ + า for ำ, spaces and the like; a note says
//   when it's worth knowing); so is a word in scope that sounds the same (Listen) or means the same
//   (English → Thai), and a vowel without the อ that holds its place;
// - Check (or the return key) marks it wrong, from the first letter that differs; Show, with the
//   box empty, is a miss; Next, once answered, moves on without the pause;
// - then on as Recognition goes: its pauses (a right answer with a note gets the longer one, to
//   read it), and a miss back a few cards later (requeueRecognition).
// Progress (the user's call): English → Thai is a recall (right is Easy, wrong Hard: FSRS 3 and 1), Listen
// as Recognition counts it (spelling what you hear isn't knowing its meaning; right was Hard, Good
// since 2026-12-02 as Recognition's),
// Thai → English nothing, since copying a word says nothing of what it means.
const TYPE_PLACEHOLDER = { 'th-en': 'Type the Thai', 'en-th': 'Type it in Thai', listen: 'Type what you hear' };

export function renderTypeBar() {
  const c = currentCard();
  const on = state.orderMode === 'type' && !!c;
  els.typeBar.hidden = !on;
  els.typeHint.hidden = true;
  if (!on) {
    if (document.activeElement === els.typeBox) els.typeBox.blur();
    return;
  }
  els.typeBox.placeholder = TYPE_PLACEHOLDER[state.direction];
  const prior = state.learnAnswers.get(c.key);
  els.typeCheck.textContent = prior ? 'Next' : 'Show';
  if (prior) {
    els.typeBox.value = prior.typed;
    showTyped(prior);
    els.card.classList.add('answered');
    setFlipped(true);
  } else {
    els.typeBox.value = '';
    els.typeField.classList.remove('answered', 'right', 'wrong');
    els.typeResult.hidden = true;
  }
}

// What a typed answer counts as: right (with a note, when there's something to say) or not, and
// then where it goes wrong.
function typedAnswer(c, typed) {
  if (sameThai(typed, c.thai)) return { right: true, note: tidiedNote(typed) };
  if (c.alpha && c.alphaSet === 'vowels' && sameThai(typed, c.thai.replace('อ', ''))) return { right: true, note: '' };
  const sound = (x) => (x.translit || '').toLowerCase().replace(/[\s-]/g, '');
  const meaning = (x) => x.english.trim().toLowerCase();
  const twin = state.direction === 'listen' ? (x) => sound(x) !== '' && sound(x) === sound(c)
    : state.direction === 'en-th' ? (x) => meaning(x) === meaning(c) : null;
  const other = twin && distractorPool(c).find((x) => x.key !== c.key && twin(x) && sameThai(typed, x.thai));
  if (other) return { right: true, note: `${state.direction === 'listen' ? 'Same sound' : `Also “${c.english}”`}: this card is ${c.thai}` };
  return { right: false, ...firstWrong(typed, c.thai) };
}

function answerTyped(typed, a = null) {
  const c = currentCard();
  if (!c || state.learnAnswers.has(c.key)) return;
  const empty = tidy(typed) === '';
  a ||= empty ? { right: false, note: '', at: 0 } : typedAnswer(c, typed);
  const answer = { typed, empty, ...a };
  // As Recognition's: a re-render (Settings opened over it, say) shows the card still answered.
  state.learnAnswers.set(c.key, answer);
  showTyped(answer);
  els.typeCheck.textContent = 'Next';
  els.typeHint.hidden = true;
  els.card.classList.add('answered');
  setFlipped(true);
  if (state.direction === 'en-th' && autoPlayOn()) speak(cardSay(c));
  saveTypedAnswer(c, a.right);
  if (!empty) noteTypedKeys(typed, c.thai, a); // Typing's keys (2026-12-09)
  requeueRecognition(c, a.right);
  if (state.pickerOpen) renderDeckPicker();
  const s = getSettings();
  const seq = ++state.answerSeq;
  setTimeout(() => {
    if (seq === state.answerSeq && state.orderMode === 'type' && state.view === 'flashcards') advance();
  }, a.right && !a.note ? s.learnPauseMs : s.wrongPauseMs);
}

function saveTypedAnswer(c, right) {
  if (state.direction === 'th-en') return;
  const deckId = flashScope()?.deckOf.get(c.key)?.id || state.currentDeckId; // the card's own topic
  const it = gradeItem(c.key, state.direction, right ? 3 : 1, { mode: state.direction === 'listen' ? 'mc' : 'recall', deckId });
  c.dueAt = it.due;
  c.seen = it.reps;
}

// The box once answered, over what was typed: ✓ and the answer, or ✗ and it with the rest in red
// from the letter (and its marks) where it went wrong; a note under it.
function showTyped(a) {
  els.typeField.classList.add('answered');
  els.typeField.classList.toggle('right', a.right);
  els.typeField.classList.toggle('wrong', !a.right);
  const said = document.createElement('span');
  said.className = 'type-said';
  if (a.empty) {
    said.classList.add('type-shown');
    said.textContent = 'Shown: it comes back in a few cards';
  } else if (a.right) {
    said.lang = 'th';
    said.textContent = `✓ ${a.typed.trim()}`;
  } else {
    said.lang = 'th';
    said.append('✗ ', ...slipParts(a.typed, a.at));
  }
  const note = document.createElement('span');
  note.className = 'type-note';
  note.textContent = a.note || '';
  els.typeResult.replaceChildren(said, ...(a.note ? [note] : []));
  els.typeResult.hidden = false;
}

// A wrong answer, tidied, the rest in red from the letter (and its marks) where it went wrong: a
// long one from a little before the slip; '…' in red when it was right as far as it went.
function slipParts(typed, at) {
  const parts = clusters(tidy(typed));
  let k = 0;
  for (let n = 0; k < parts.length && n + [...parts[k]].length <= at; k++) n += [...parts[k]].length;
  const from = Math.max(0, k - 8);
  const bad = document.createElement('span');
  bad.className = 'type-bad';
  bad.textContent = k < parts.length ? parts.slice(k).join('') : '…';
  return [`${from ? '…' : ''}${parts.slice(from, k).join('')}`, bad];
}
// Stories' box once answered wrong: what was typed, as a box, with the slip marked (2026-12-09).
export function typedSlip(typed, at, cls) {
  const box = popEl('div', `${cls} sp-type-said`);
  box.lang = 'th';
  box.append(...slipParts(typed, at));
  return box;
}

// After every change: right, it's answered; the wrong keyboard (Latin letters), said at once.
export function onTypeInput() {
  const c = currentCard();
  if (!c || state.orderMode !== 'type') return;
  const prior = state.learnAnswers.get(c.key);
  if (prior) {
    els.typeBox.value = prior.typed; // typed in the pause: the answer stands
    return;
  }
  const typed = els.typeBox.value;
  els.typeCheck.textContent = typed.trim() ? 'Check' : 'Show';
  const latin = /[A-Za-z]/.test(typed) && !/[A-Za-z]/.test(c.thai);
  els.typeHint.textContent = latin ? 'That’s not Thai: switch keyboards with 🌐' : '';
  els.typeHint.hidden = !latin;
  if (!tidy(typed)) return;
  const a = typedAnswer(c, typed);
  if (a.right) answerTyped(typed, a);
}

// Check, Show or Next: the button or the return key.
export function onTypeSubmit(e) {
  e.preventDefault();
  const c = currentCard();
  if (c && state.learnAnswers.has(c.key)) {
    state.answerSeq += 1; // the pause's move, now
    advance();
  } else {
    answerTyped(els.typeBox.value);
  }
  els.typeBox.focus({ preventScroll: true }); // a phone's keyboard stays up
}

// A computer's keys typed as Thai by where they are (Kedmanee), whatever its layout, so one without
// Thai set up types it too. A Thai layout, already typing Thai, is left alone, as are Ctrl, Alt and
// ⌘. Not on a phone, whose keyboard is its own.
export function onTypeKey(e) {
  if (typeThaiKey(e, els.typeBox)) onTypeInput();
}
// The key as Thai into `box`, if it's one to map: true when it was. Flashcards' Type and Stories'
// Listen → Type share it (2026-12-09; Stories' had its own copy).
export function typeThaiKey(e, box) {
  if (TOUCH_SCREEN || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
  const pair = KEDMANEE[e.code];
  if (!pair || e.key.length !== 1 || /[\u0E00-\u0E7F]/.test(e.key)) return false;
  e.preventDefault();
  box.setRangeText(pair[e.shiftKey ? 1 : 0], box.selectionStart, box.selectionEnd, 'end');
  return true;
}

// A phone's keyboard covers the page's foot (it left 390 × 357 of Safari's 664: the keyboard probe,
// 2026-10-19), so while it's up for the box the page is the card and the box alone, the card down
// to the keyboard (html.type-kb, sizeCards). The top row, the switches and the tab bar come back
// when it goes (Done, over the keyboard). The page is scrolled back to its top, where iOS scrolled
// it to show the box.
export const typingOnPhone = () => TOUCH_SCREEN && PHONE_LAYOUT.matches;
export function fitTypeKeyboard() {
  window.scrollTo(0, 0);
  fitCardText();
}

// With the keyboard up iOS lets the page be dragged, by as much as the keyboard covers though it
// all fits over it, and scrolls it itself, after an answer too (the user's screenshot, 2026-10-19:
// the card's top under the clock, a gap over the keyboard). So it's held at its top: a drag is
// stopped (not in the box, or on a back long enough to scroll), and a scroll put back.
// The same for a dialog's box (html.dialog-kb, fitDialogKeyboard), but held where the page behind
// it was (heldY): held at the top, a list's page scrolled down came back at its top when the dialog
// closed (2026-10-21).
let heldY = 0;
export const setHeldY = (y) => { heldY = y; };
export function holdStill(e) {
  if (e.target === els.typeBox || e.target === els.confirmInput || e.target === els.tyBox) return;
  const back = e.target.closest?.('.face-body');
  if (back && back.scrollHeight > back.clientHeight) return;
  e.preventDefault();
}
export function holdTop() {
  const html = document.documentElement.classList;
  if (!html.contains('type-kb') && !html.contains('dialog-kb')) return;
  if (Math.abs(window.scrollY - heldY) > 1 || window.visualViewport?.offsetTop) window.scrollTo(0, heldY);
}

// A dialog's text box (a list's name) with a touch screen's keyboard up: iOS let the page be dragged
// by as much as the keyboard covers, the dialog off the top, and its buttons were under the
// keyboard's bar (the user's screenshots, 2026-10-21). So the page is held still, as Type's is, and
// the dialog sits in what the keyboard leaves: --kb-h, what it covers of the page. iOS keeps the
// page's height with the keyboard up; a browser that shrinks the page instead gets 0, as it needs.
export function fitDialogKeyboard() {
  const vv = window.visualViewport;
  const kb = vv ? Math.max(0, document.documentElement.clientHeight - vv.height) : 0;
  document.documentElement.style.setProperty('--kb-h', `${Math.round(kb)}px`);
  holdTop();
}
