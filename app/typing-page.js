// Typing: the Thai keyboard, its lessons and rounds.
import {
  COMPUTER_ROWS, KEDMANEE, MESSAGING_SETS, PHONE_ROWS, TYPING_ALL, TYPING_STAGES, keyHint, keyPlace, keyStrength, onCircle, rowKeys,
  stageFits, stageKeys, tidy, typeable,
} from '../typing.js';
import { speak } from './audio.js';
import { bumpDay } from './day-log.js';
import { loadVocabFreq, vocabFreq, vocabIndex, vocabSlangOnly, vocabWordCard } from './known.js';
import { listOpened } from './lists.js';
import { goTo } from './nav.js';
import { closeDeckPicker } from './picker.js';
import { pgFact, pgFold, pgLink, progressPanel, RATE_DAYS, strengthCounts } from './progress.js';
import { renderDeckButton, resolveScope } from './scopes.js';
import { DAY, els, state } from './state.js';
import { getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { typeThaiKey, typingOnPhone } from './type-mode.js';
import { fmtCount, pEl, plural, shuffled, toast, TOUCH_SCREEN } from './ui.js';
import { isPhraseCard, showWordPop } from './word-dialog.js';

// ---------- Typing (2026-12-09) ----------
// The user's call, of the mock-up "Typing section mock-up": "looks cool, please implement. add a card to
// the progress/home page too". More → Typing: a path of stages in the user's order (typing.js
// TYPING_STAGES): the 10 most used words, the number row with each other row, the whole base layer, then
// the shifted layer's rows by the words they add. A round is ten words from the stage's, the most used
// first and those with weak keys more often. Each letter is checked as it's typed: a wrong one is taken
// back out, so the box only ever holds what's right, and counted against the key that was wanted
// (once a letter); ํ + า, and เ + เ, are let through on their way to ำ and แ. A stage is done with a round
// of TYPING_PASS right first time. Every key's answers are kept (store.typing.keys, backup.js's `typing`
// section), from Flashcards' Type and Stories' too (noteTypedKeys), and tint the keys here and on Home.
const TYPING_ROUND = 10;
const TYPING_PASS = 0.9;
const TYPING_ROUNDS_KEPT = 100; // as backup.js
const TY_STRENGTH = ['Not yet', 'Learning', 'Young', 'Solid'];

// The keys' answers, [[letter, right]], into store.typing.keys: { n, ok, r (the recent share right,
// each answer a fifth of it), at }.
function saveKeyAnswers(list) {
  const these = list.filter(([ch]) => keyPlace(ch));
  if (!these.length) return;
  const store = loadStore();
  const t = (store.typing ||= {});
  const keys = (t.keys ||= {});
  const now = Date.now();
  for (const [ch, ok] of these) {
    const k = (keys[ch] ||= { n: 0, ok: 0 });
    k.n += 1;
    if (ok) k.ok += 1;
    k.r = Math.round((k.r == null ? +ok : k.r + 0.2 * (+ok - k.r)) * 1000) / 1000;
    k.at = now;
  }
  saveStore(store);
}
// A typed answer elsewhere (Flashcards' Type, Stories' Listen → Type): right, its letters; wrong, those
// before the slip, and the one wanted there missed.
export function noteTypedKeys(typed, thai, a) {
  if (a.right) return saveKeyAnswers([...tidy(typed)].map((ch) => [ch, true]));
  const want = [...tidy(thai)];
  saveKeyAnswers([...want.slice(0, a.at).map((ch) => [ch, true]), ...(want[a.at] ? [[want[a.at], false]] : [])]);
}

// A stage's words, the most used first (frequency.json's, with a card, not slang alone).
let tyPools = {};
function typingPool(stage) {
  if (stage.words) return stage.words;
  if (tyPools[stage.id]) return tyPools[stage.id];
  const keys = stageKeys(stage);
  const idx = vocabIndex();
  const words = (vocabFreq?.words || []).filter((w) => {
    const e = idx.get(w);
    return e && !e.cards.every(vocabSlangOnly) && stageFits(stage, w, keys);
  });
  if (vocabFreq) tyPools[stage.id] = words;
  return words;
}
// The stage to do next: the first not done.
export function typingNextStage(t = loadStore().typing) {
  return TYPING_STAGES.find((s) => !t?.stages?.[s.id]?.done) || TYPING_STAGES.at(-1);
}

// A round's words: a stage of words, each (twice, for the top 5) shuffled; else ten of its 60 most used,
// a word with a weak or new key more likely. `focus`: the keys to practise, words with one of them.
function typingRoundWords(stage, focus = null) {
  const has = (w) => !focus || [...w].some((ch) => focus.has(ch));
  const keys = loadStore().typing?.keys || {};
  const weak = (w) => Math.max(...[...w].filter((ch) => ch !== ' ').map((ch) => (keys[ch]?.n ? 1 - keys[ch].r : 0.5)));
  // A topic's or list's (typingScopeStage): its words in any order, those with weak keys more likely;
  // ten, or fewer once they come to about 90 letters, so a round of long phrases doesn't drag.
  if (stage.cardOf) {
    let pool = [...stage.cardOf.keys()].filter(has);
    if (!pool.length) pool = [...stage.cardOf.keys()];
    const bag = shuffled(pool).map((w) => ({ w, wt: 1 + 3 * weak(w) }));
    const out = [];
    let letters = 0;
    while (out.length < TYPING_ROUND && bag.length && (out.length < 3 || letters < 90)) {
      let x = Math.random() * bag.reduce((a, b) => a + b.wt, 0);
      let j = 0;
      while (j < bag.length - 1 && (x -= bag[j].wt) > 0) j++;
      const { w } = bag.splice(j, 1)[0];
      out.push(w);
      letters += [...w].length;
    }
    return out;
  }
  if (stage.words) {
    let ws = stage.words.filter(has);
    if (!ws.length) ws = stage.words;
    const out = [];
    while (out.length < TYPING_ROUND) out.push(...shuffled(ws));
    return out.slice(0, TYPING_ROUND);
  }
  const bag = typingPool(stage).filter(has).slice(0, 60).map((w, i) => ({ w, wt: (1 + 3 * weak(w)) / Math.sqrt(1 + i / 10) }));
  const out = [];
  while (out.length < TYPING_ROUND && bag.length) {
    let x = Math.random() * bag.reduce((a, b) => a + b.wt, 0);
    let j = 0;
    while (j < bag.length - 1 && (x -= bag[j].wt) > 0) j++;
    out.push(bag.splice(j, 1)[0].w);
  }
  return out;
}

// A topic or list as a stage of its own (Typing's "From a topic or list", the picker's typing mode): the
// cards that can be typed here (typeable), one a Thai spelling. Its rounds count toward the keys, not
// the path.
function typingScopeStage(id) {
  const scope = resolveScope(id);
  if (!scope) return null;
  const cardOf = new Map();
  for (const c of scope.cards) if (!cardOf.has(c.thai) && typeable(c.thai)) cardOf.set(c.thai, c);
  return { id: 'own', own: true, scope: id, name: scope.name, cardOf, skipped: scope.cards.length - cardOf.size };
}
export function startTypingScope(id) {
  const stage = typingScopeStage(id);
  if (!stage?.cardOf.size) return toast('Nothing there can be typed here');
  chooseTyping(stage);
}
// A round. `tap`: started in a tap (or on a computer), so the box can take the focus: a phone's
// keyboard opens only in one, and focused outside one the page went to its keyboard-up layout
// (html.type-kb) with no keyboard.
// `fromKeys`: a key's practice from the Keys page (keysPractice, below). `fromHome`: one Home's Try next started, which ends back at Home.
export function startTyping(stage, focus = null, { tap = true, fromKeys = false, fromHome = false } = {}) {
  const words = typingRoundWords(stage, focus);
  if (!words.length) return toast('No words for that yet');
  if (stage.own) listOpened(stage.scope);
  state.typingRun = { stage, focus, fromKeys, fromHome, words, i: 0, letters: 0, ms: 0, hits: 0, misses: 0, slipped: new Map(), wordSlip: new Set(), done: false, seq: 0 };
  tyNewWord();
  renderTyping();
  if (tap || !TOUCH_SCREEN) els.tyBox.focus({ preventScroll: true });
}
function tyNewWord() {
  const run = state.typingRun;
  run.w = { start: 0, best: 0, missed: new Set(), finished: false };
  els.tyBox.value = '';
}

// What's typed (prefs.typingChoice, the bar's button; 2026-12-10, the user's call: Typing as a section
// like the others): a stage of the path or of Messaging by its id, or a topic or list ("scope:" + its
// scope id). None yet: the path's next stage.
const TY_SETS = () => [...TYPING_STAGES, ...MESSAGING_SETS];
export function typingChoice() {
  const id = getPreferences().typingChoice;
  if (id?.startsWith('scope:')) {
    const st = typingScopeStage(id.slice(6));
    if (st?.cardOf.size) return st;
  }
  return TY_SETS().find((s) => s.id === id) || typingNextStage();
}
const typingChoiceId = (stage) => (stage.own ? `scope:${stage.scope}` : stage.id);
// A new choice: a round of it at once.
export function chooseTyping(stage, opts) {
  setPreferences({ typingChoice: typingChoiceId(stage), typingPage: 'type' });
  renderDeckButton();
  paintTypingSwitch();
  startTyping(stage, null, opts);
}
// A key's practice from Keys is Keys' own (2026-12-21, the user: after it "the page remains on Type and has
// whatever category was previously selected... a bit weird"): it shows where Type is, but the page stays
// Keys (prefs.typingPage isn't changed), nothing of the choice is on it, it ends back at Keys, and leaving it
// part-way (the switch's Keys, or another section) drops it. Closing the keyboard doesn't.
export const keysPractice = () => !!state.typingRun?.fromKeys;
const typingPageNow = () => (keysPractice() ? 'type' : getPreferences().typingPage === 'keys' ? 'keys' : 'type');
function backToTypingKeys() {
  state.typingRun = null;
  setPreferences({ typingPage: 'keys' });
  if (document.activeElement === els.tyBox) els.tyBox.blur();
  renderTyping();
  window.scrollTo(0, 0);
}
function paintTypingSwitch() {
  const page = typingPageNow();
  // Keys is of every key, and so is its practice: the choice's button goes (styles.css; 2026-12-21, the user's call)
  els.stage.dataset.typingPage = keysPractice() ? 'practice' : page;
  els.typingPageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.typingPage === page)));
}
export function setTypingPage(page) {
  if (keysPractice()) { // Keys: back to it, the practice dropped; Type: it's showing
    if (page === 'keys') backToTypingKeys();
    else if (!state.typingRun.done) els.tyBox.focus({ preventScroll: true });
    return;
  }
  setPreferences({ typingPage: page });
  paintTypingSwitch();
  if (page === 'keys' && document.activeElement === els.tyBox) els.tyBox.blur();
  renderTyping();
  if (page === 'type' && state.typingRun && !state.typingRun.done) els.tyBox.focus({ preventScroll: true }); // in the tap
  window.scrollTo(0, 0);
}

export async function renderTyping() {
  if (!vocabFreq) await loadVocabFreq();
  if (state.view !== 'typing') return;
  renderDeckButton();
  paintTypingSwitch();
  const keys = typingPageNow() === 'keys';
  // Type opens on a round of the choice: there's no menu before it (the path is in the picker).
  if (!keys && !state.typingRun) {
    const stage = typingChoice();
    // The choice kept from the first round: otherwise the button, following "the next stage", moved on
    // to Top 10 words at Top 5's end, over Top 5's results.
    if (!getPreferences().typingChoice) setPreferences({ typingChoice: typingChoiceId(stage) });
    const words = typingRoundWords(stage);
    if (words.length) {
      state.typingRun = { stage, focus: null, words, i: 0, letters: 0, ms: 0, hits: 0, misses: 0, slipped: new Map(), wordSlip: new Set(), done: false, seq: 0 };
      tyNewWord();
      if (!TOUCH_SCREEN) setTimeout(() => state.view === 'typing' && els.tyBox.focus({ preventScroll: true }), 0);
    }
  }
  const run = keys ? null : state.typingRun;
  els.tyKeysPage.hidden = !keys;
  els.tyLesson.hidden = !run || run.done;
  els.tyDone.hidden = !run?.done;
  if (keys) renderTypingKeys();
  else if (run?.done) renderTypingDone();
  else if (run) renderTypingLesson();
}

// The keys of one layer as the iPhone has them, tinted by strength. `pick`: Keys' (tiles you tap, the
// `chosen` marked); Home's card has plain tiles.
function tyKeyTiles(shift, { pick = null, chosen = null } = {}) {
  const keys = loadStore().typing?.keys || {};
  const box = pEl('div', `ty-keys${pick ? ' ty-keys-big' : ''}`);
  box.lang = 'th';
  for (const row of PHONE_ROWS) {
    const r = pEl('div', 'ty-krow');
    for (const code of row) {
      const ch = KEDMANEE[code][shift ? 1 : 0];
      const k = keys[ch];
      const s = keyStrength(k);
      const t = pEl(pick ? 'button' : 'span', `pg-s${s}${ch === chosen ? ' ty-chosen' : ''}`, onCircle(ch));
      t.title = `${onCircle(ch)}: ${TY_STRENGTH[s].toLowerCase()}${k?.n ? `, ${plural(k.n, 'time')} typed` : ''}`;
      if (pick) {
        t.type = 'button';
        t.setAttribute('aria-label', t.title);
        t.setAttribute('aria-pressed', String(ch === chosen));
        t.addEventListener('click', () => pick(ch));
      }
      r.append(t);
    }
    box.append(r);
  }
  return box;
}
function tyKeyLegend() {
  const keys = pEl('div', 'pg-keys');
  TY_STRENGTH.forEach((label, i) => { const k = pEl('span', '', label); k.prepend(pEl('i', `pg-s${i}`)); keys.append(k); });
  return keys;
}
// The last round's speed and the rounds' share right in the last 4 weeks.
function typingFacts(t) {
  const rounds = t?.rounds || [];
  const last = rounds.at(-1);
  const month = rounds.filter((r) => r.at >= Date.now() - RATE_DAYS * DAY);
  const acc = month.length ? month.reduce((a, r) => a + r.acc * (r.words || 1), 0) / month.reduce((a, r) => a + (r.words || 1), 0) : null;
  return { last, prev: rounds.at(-2), acc };
}

// Keys (2026-12-10, the user's call): the keyboard itself, as the Alphabet's letters are a grid, each
// key tinted by how well it's known; a key tapped says where it is and how it's going, with a round of
// words that use it. Nothing of what's chosen to type is here (2026-12-21, the user's call: its button,
// its keys' outline and its name in the legend went).
// Both layers, the shifted under the base, each under its title (2026-12-20, the user's call: a
// Base layer | Shifted layer switch wasn't worth having). A tapped key's detail sits under its own
// layer, so it's by the key and not below the other keyboard.
function renderTypingKeys() {
  const t = loadStore().typing;
  const chosen = state.typingKey && keyPlace(state.typingKey) ? state.typingKey : null;
  const layer = (shift) => {
    const box = pEl('section', 'ty-layer-box');
    const mine = chosen && keyPlace(chosen).shift === shift ? chosen : null;
    box.append(pEl('h2', 'ty-layer-title', shift ? 'Shifted layer' : 'Base layer'), tyKeyTiles(shift, { pick: (ch) => { state.typingKey = ch; renderTypingKeys(); els.tyKeysPage.querySelector('.ty-key-detail')?.scrollIntoView({ block: 'nearest' }); }, chosen: mine }));
    return box;
  };
  const layers = [layer(false), layer(true)];
  const parts = [...layers, tyKeyLegend()];
  if (chosen) {
    const k = t?.keys?.[chosen];
    const s = keyStrength(k);
    const d = pEl('section', 'ty-key-detail');
    const big = pEl('span', 'ty-key-big', onCircle(chosen));
    big.lang = 'th';
    const txt = pEl('div', 'ty-key-text');
    txt.append(pEl('b', '', keyHint(chosen)), pEl('span', '', k?.n ? `${TY_STRENGTH[s]}: typed ${plural(k.n, 'time')}, ${Math.round(k.r * 100)}% right lately` : 'Not typed yet'));
    const go = pEl('button', 'ty-go', `Practise ${onCircle(chosen)}`);
    go.type = 'button';
    go.addEventListener('click', () => {
      startTyping(TYPING_ALL, new Set([chosen]), { fromKeys: true }); // Keys' own: the page stays Keys (keysPractice)
      window.scrollTo(0, 0);
    });
    d.append(big, txt, go);
    layers[keyPlace(chosen).shift ? 1 : 0].append(d);
  } else {
    const f = typingFacts(t);
    parts.push(pEl('p', 'pg-note', `Tap a key for where it is and how it's going.${f.acc == null ? '' : ` ${Math.round(f.acc * 100)}% right first time in the last 4 weeks.`} Every word typed counts: here, on Cards' Type and in Stories.`));
  }
  els.tyKeysPage.replaceChildren(...parts);
}

// The picker's Typing tab: the path, then Messaging; a row each, its words or a few of them, its best.
export function renderTypingPickerPane() {
  const t = loadStore().typing;
  const next = typingNextStage(t);
  const nowId = getPreferences().typingChoice || next.id;
  const q = state.pickerFilter.trim().toLowerCase();
  const row = (s, label = s.name) => {
    const st = t?.stages?.[s.id];
    const b = pEl('button', `deck-row ty-pick${s.id === nowId ? ' current' : ''}`);
    b.type = 'button';
    const main = pEl('span', 'deck-row-main');
    const desc = pEl('span', 'deck-row-desc ty-pick-words');
    desc.lang = 'th';
    (s.words || typingPool(s).slice(0, 6)).forEach((w, i) => desc.append(...(i ? [' '] : []), pEl('span', 'ty-nowrap', w)));
    main.append(pEl('span', 'deck-row-name', label), desc);
    const end = pEl('span', `deck-row-count ty-pick-end${st?.done ? ' done' : s === next && !st?.rounds ? ' now' : ''}`, st?.done ? `✓ ${Math.round(st.best * 100)}%` : st?.rounds ? `${Math.round(st.best * 100)}%` : s === next ? 'Next' : '');
    b.append(main, end);
    b.addEventListener('click', () => { closeDeckPicker(); chooseTyping(s); });
    return b;
  };
  const group = (title, sets, label) => {
    const shown = sets.filter((s) => !q || [s.name, title, ...(s.words || [])].some((x) => x.toLowerCase().includes(q)));
    if (!shown.length) return [];
    return [pEl('h3', 'ty-pick-head', title), ...shown.map((s) => row(s, label(s)))];
  };
  const rows = [...group('The path', TYPING_STAGES, (s) => s.name), ...group('Messaging', MESSAGING_SETS, (s) => s.short)];
  if (!rows.length) rows.push(Object.assign(pEl('div', 'modal-empty'), { textContent: `Nothing matches "${state.pickerFilter.trim()}".` }));
  else rows.push(pEl('p', 'ty-pick-note', `A stage is done with a round of ${Math.round(TYPING_PASS * 100)}% right first time; any can be tried. Topics and My Lists: a round of their words, for the keys only.`));
  els.deckPickerTree.replaceChildren(...rows);
}

function renderTypingLesson() {
  const run = state.typingRun;
  const word = run.words[run.i];
  const shown = tyShown(run, word);
  els.tyLname.textContent = run.focus ? `Practise: ${[...run.focus].map(onCircle).join(' ')}` : ''; // the stage is on the bar's button
  els.tyLcount.textContent = `${run.i + 1} of ${run.words.length}`;
  els.tyBarfill.style.width = `${(run.i / run.words.length) * 100}%`;
  els.tyWord.textContent = word;
  const len = [...word].length; // a phrase smaller, a saying smaller still, so it fits
  els.tyWord.classList.toggle('ty-long', len > 12 && len <= 22);
  els.tyWord.classList.toggle('ty-longer', len > 22);
  els.tyWord.setAttribute('aria-label', `${word}: ${shown ? 'open it' : 'say it'}`);
  els.tyWord.title = shown ? 'Open it' : 'Say it';
  els.tyTr.textContent = shown?.card.translit || '';
  els.tyEn.textContent = shown?.meanings[0] || ''; // the first meaning: two ran long (ที่)
  els.tyCard.classList.remove('ty-right', 'ty-slip');
  // The keys: a computer's drawn whole, its next key lit; a phone's own keyboard can't be lit, so its row
  // is drawn as a strip over it, the key lit there (the mock-up's).
  els.tyKbd.hidden = TOUCH_SCREEN;
  els.tyStrip.hidden = !TOUCH_SCREEN;
  if (!TOUCH_SCREEN && !els.tyKbd.childElementCount) drawTypingKeyboard();
  tyShowNext();
}
// What a round shows for a word: a topic's or list's own card, else the word's (vocabWordCard).
function tyShown(run, word) {
  const own = run.stage.cardOf?.get(word);
  return own ? { card: own, meanings: [own.english] } : vocabWordCard(word);
}
// The round's word tapped: its dialog (a phrase's its own), which says it (2026-12-12, the user's call;
// until then a tap only said it). The round waits: the time in the dialog isn't counted in the speed. A
// computer's box gets the focus back on the close; a phone's keyboard goes first, so the dialog has the
// whole page and sits under the bar (showWordModal), and the box waits for a tap, as when Type opens.
export function openTypingWord() {
  const run = state.typingRun;
  if (!run || run.done) return;
  const word = run.words[run.i];
  const shown = tyShown(run, word);
  if (!shown || run.w.finished) return speak(word); // no card, or just typed: the next is about to show
  if (run.w.start) {
    run.ms += performance.now() - run.w.start;
    run.w.start = 0; // from the next letter (onTyInput)
  }
  if (typingOnPhone()) els.tyBox.blur();
  showWordPop(null, shown.card);
}
function drawTypingKeyboard() {
  const side = (label, cls, code = '') => { const k = pEl('span', `ty-k ty-k-side ${cls}`, label); if (code) k.dataset.code = code; return k; };
  const lead = [side('tab', 'w15'), side('caps', 'w18'), side('⇧ shift', 'w23', 'ShiftLeft')];
  const tail = [side('⌫', 'w15'), null, side('return', 'w18'), side('⇧ shift', 'w23', 'ShiftRight')];
  els.tyKbd.replaceChildren(...COMPUTER_ROWS.map((row, i) => {
    const r = pEl('div', 'ty-krow');
    if (i > 0) r.append(lead[i - 1]);
    for (const code of row) {
      const k = pEl('span', `ty-k${code === 'KeyF' || code === 'KeyJ' ? ' ty-bump' : ''}`);
      k.dataset.code = code;
      k.append(pEl('sup', '', onCircle(KEDMANEE[code][1])), onCircle(KEDMANEE[code][0]));
      r.append(k);
    }
    if (tail[i]) r.append(tail[i]);
    return r;
  }), Object.assign(pEl('div', 'ty-krow'), { innerHTML: '<span class="ty-k ty-k-side ty-space" data-code="Space">space</span>' }));
}
// Where the next letter is: in words (keyHint), lit on the drawn keys or the phone's strip.
function tyShowNext() {
  const run = state.typingRun;
  const want = [...run.words[run.i]][run.w.best];
  const p = want === ' ' ? { code: 'Space', row: 0, shift: false } : want && keyPlace(want);
  els.tyHint.textContent = want === ' ' ? 'a space: the space bar' : p ? `${onCircle(want)}: ${keyHint(want)}` : '';
  if (!TOUCH_SCREEN) {
    els.tyKbd.querySelectorAll('.ty-lit, .ty-shift').forEach((k) => k.classList.remove('ty-lit', 'ty-shift'));
    if (p) {
      els.tyKbd.querySelector(`[data-code="${p.code}"]`)?.classList.add('ty-lit');
      if (p.shift) els.tyKbd.querySelectorAll('[data-code^="Shift"]').forEach((k) => k.classList.add('ty-shift'));
    }
    return;
  }
  if (!p) return els.tyStrip.replaceChildren();
  if (p.code === 'Space') return els.tyStrip.replaceChildren(pEl('span', 'ty-lit ty-strip-space', 'space'));
  els.tyStrip.replaceChildren(...PHONE_ROWS[p.row - 1].map((code) => {
    const k = pEl('span', code === p.code ? 'ty-lit' : '', onCircle(KEDMANEE[code][p.shift ? 1 : 0]));
    return k;
  }));
  if (p.shift) els.tyStrip.prepend(pEl('span', 'ty-lit ty-strip-shift', '⇧'));
}

// Each change in the box: what's right stays; a wrong letter is taken out and counted against the key
// wanted (once a letter); a word typed is done.
export function onTyInput() {
  const run = state.typingRun;
  if (!run || run.done) return;
  const box = els.tyBox;
  const target = [...run.words[run.i]];
  if (run.w.finished) { // typed in the pause after a word: kept for nothing
    box.value = run.words[run.i];
    return;
  }
  const v = [...box.value.replace(/ํา/g, 'ำ').replace(/เเ/g, 'แ')];
  let p = 0;
  while (p < v.length && p < target.length && v[p] === target[p]) p++;
  const rest = v.slice(p).join('');
  const want = target[p];
  const onItsWay = (rest === 'ํ' && want === 'ำ') || (rest === 'เ' && want === 'แ'); // half of ำ or แ
  if (!run.w.start && v.length) run.w.start = performance.now();
  const answers = [];
  for (let q = run.w.best; q < p; q++) {
    run.letters += 1;
    if (!run.w.missed.has(q)) {
      run.hits += 1;
      answers.push([target[q], true]);
    }
  }
  run.w.best = Math.max(run.w.best, p);
  let value = v.join('');
  if (rest && !onItsWay) {
    if (want && !run.w.missed.has(p)) {
      run.w.missed.add(p);
      run.misses += 1;
      answers.push([want, false]);
      run.slipped.set(want, (run.slipped.get(want) || 0) + 1);
      run.wordSlip.add(run.i);
    }
    value = target.slice(0, p).join('');
    tyFlash();
  }
  if (box.value !== value) box.value = value;
  saveKeyAnswers(answers);
  if (p === target.length && !rest) tyWordDone();
  else tyShowNext();
}
function tyFlash() {
  const c = els.tyCard;
  c.classList.remove('ty-slip');
  void c.offsetWidth; // so it plays again
  c.classList.add('ty-slip');
}
function tyWordDone() {
  const run = state.typingRun;
  run.w.finished = true;
  run.ms += performance.now() - (run.w.start || performance.now());
  bumpDay('ty', !run.w.missed.size);
  els.tyCard.classList.add('ty-right');
  els.tyHint.textContent = '✓';
  const seq = ++run.seq;
  setTimeout(() => {
    if (state.typingRun !== run || run.seq !== seq) return;
    run.i += 1;
    if (run.i >= run.words.length) return finishTyping();
    tyNewWord();
    renderTypingLesson();
  }, 350);
}

// The round's end: its speed and share right saved; the stage's best, and done at TYPING_PASS.
function finishTyping() {
  const run = state.typingRun;
  run.done = true;
  run.cpm = run.ms > 0 ? Math.round(run.letters / (run.ms / 60000)) : 0;
  run.acc = run.hits + run.misses ? run.hits / (run.hits + run.misses) : 1;
  const store = loadStore();
  const t = (store.typing ||= {});
  run.prev = t.rounds?.at(-1)?.cpm ?? null;
  const now = Date.now();
  t.rounds = [...(t.rounds || []), { at: now, stage: run.focus ? 'keys' : run.stage.id, cpm: run.cpm, acc: Math.round(run.acc * 1000) / 1000, words: run.words.length }].slice(-TYPING_ROUNDS_KEPT);
  if (!run.focus && !run.stage.own) {
    const st = ((t.stages ||= {})[run.stage.id] ||= {});
    st.rounds = (st.rounds || 0) + 1;
    st.best = Math.max(st.best || 0, Math.round(run.acc * 1000) / 1000);
    st.at = now;
    run.passed = run.acc >= TYPING_PASS;
    if (run.passed && !st.done) st.done = now;
  }
  saveStore(store);
  if (document.activeElement === els.tyBox) els.tyBox.blur(); // the phone's keyboard goes, so the end shows
  renderTyping();
  window.scrollTo(0, 0);
}

function renderTypingDone() {
  const run = state.typingRun;
  const box = els.tyDone;
  const head = pEl('div', 'ty-lhead'); // the stage is on the bar's button; a key's practice says so
  if (run.focus) head.append(pEl('span', 'ty-lname', `Practised: ${[...run.focus].map(onCircle).join(' ')}`));
  const facts = pEl('div', 'ty-facts');
  const up = run.prev != null && run.prev !== run.cpm ? `, ${run.cpm > run.prev ? 'up' : 'down'} from ${run.prev}` : '';
  facts.append(pgFact(String(run.cpm), `letters a minute${up}`), pgFact(`${Math.round(run.acc * 100)}%`, 'keys right first time'));
  // The words, those that slipped marked.
  const wp = pEl('section', 'pg-panel');
  const phrases = run.stage.cardOf && [...run.stage.cardOf.values()].some(isPhraseCard); // a topic's or list's
  wp.append(pEl('h2', 'pg-title', `The ${run.words.length} ${phrases ? 'phrases' : 'words'}`));
  if (run.wordSlip.size) wp.firstChild.append(pEl('span', 'ty-h-note', `${run.wordSlip.size} slipped`));
  const grid = pEl('div', 'ty-words');
  run.words.forEach((w, i) => {
    const b = pEl('button', run.wordSlip.has(i) ? 'ty-wslip' : '', w);
    b.type = 'button';
    b.lang = 'th';
    if (run.wordSlip.has(i)) b.setAttribute('aria-label', `${w}, slipped`);
    const shown = tyShown(run, w);
    if (shown) b.addEventListener('click', () => showWordPop(b, shown.card));
    grid.append(b);
  });
  wp.append(grid);
  // The keys behind the slips, and where they are.
  let kp = null;
  const slipped = [...run.slipped.keys()];
  if (slipped.length) {
    kp = pEl('section', 'pg-panel');
    kp.append(pEl('h2', 'pg-title', 'Keys that slipped'));
    const chips = pEl('div', 'ty-chips');
    for (const ch of slipped) {
      const c = pEl('span', 'ty-chip', onCircle(ch));
      c.lang = 'th';
      c.append(pEl('small', '', keyHint(ch)));
      chips.append(c);
    }
    kp.append(chips);
  }
  // What next. A slip's button names its keys: they're listed below it, maybe out of sight.
  const acts = pEl('div', 'ty-acts');
  const btn = (label, cls, go) => { const b = pEl('button', cls, label); b.type = 'button'; b.addEventListener('click', go); acts.append(b); return b; };
  // The stage after: the path's next, or Messaging's; none after a topic or list.
  const seq = TYPING_STAGES.includes(run.stage) ? TYPING_STAGES : MESSAGING_SETS.includes(run.stage) ? MESSAGING_SETS : [];
  const after = seq[seq.indexOf(run.stage) + 1];
  if (slipped.length) btn(`Practise ${slipped.length <= 4 ? slipped.map(onCircle).join(' ') : `${slipped.length} slipped keys`}`, 'ty-go', () => startTyping(run.stage, new Set(slipped), { fromKeys: run.fromKeys, fromHome: run.fromHome }));
  if (run.passed && after) btn(`Next: ${after.name}`, slipped.length ? 'ty-btn2' : 'ty-go', () => chooseTyping(after));
  // Again, or after a key's practice the choice again (Keys' is of every key). Typing (to the menu) went
  // with the menu (2026-12-10): another stage is the bar's button.
  // Keys' practice (keysPractice): back to Keys, or the same keys again; the choice isn't its business.
  if (run.fromKeys) {
    btn(run.fromHome ? 'Back to Home' : 'Back to Keys', slipped.length ? 'ty-btn2' : 'ty-go', run.fromHome ? () => goTo('home') : backToTypingKeys);
    btn('Again', 'ty-btn2', () => startTyping(run.stage, run.focus, { fromKeys: true, fromHome: run.fromHome }));
  }
  const back = run.focus ? typingChoice() : run.stage;
  if (!run.fromKeys) btn(run.focus ? `Back to ${back.name}` : run.stage.own ? 'Another round' : 'Again', slipped.length || (run.passed && after) ? 'ty-btn2' : 'ty-go', () => startTyping(back));
  const note = run.focus || run.stage.own ? '' : run.passed ? '✓ Stage done' : `${Math.round(TYPING_PASS * 100)}% right first time finishes the stage`;
  // The summary, what next, then the details to scroll to (2026-12-12, the user's call: the buttons came
  // last, under the fold). What slipped first, then every word.
  box.replaceChildren(...(run.focus ? [head] : []), facts, ...(note ? [pEl('p', `ty-verdict${run.passed ? ' done' : ''}`, note)] : []), acts, ...(kp ? [kp] : []), wp);
  // A computer's Enter goes on; on a phone the focus only drew a ring round the button.
  if (!TOUCH_SCREEN) acts.querySelector('button')?.focus({ preventScroll: true });
}

// Home's card: the speed, the share right, the stage, the weakest keys, the base layer's keys tinted.
export function progressTyping() {
  const t = loadStore().typing;
  const f = typingFacts(t);
  if (!f.last) return null;
  const p = progressPanel(f.last ? `Typing: ${f.last.cpm} letters a minute` : 'Typing', 'pg-wide');
  pgLink(p.firstChild, () => goTo('typing'), 'Typing');
  const next = typingNextStage(t);
  const done = TYPING_STAGES.filter((s) => t?.stages?.[s.id]?.done).length;
  const facts = pEl('div', 'pg-week');
  facts.append(
    pgFact(f.last ? String(f.last.cpm) : '–', f.prev ? `letters a minute, ${f.last.cpm >= f.prev.cpm ? 'up' : 'down'} from ${f.prev.cpm}` : 'letters a minute'),
    pgFact(f.acc == null ? '–' : `${Math.round(f.acc * 100)}%`, 'right first time, last 4 weeks'),
    pgFact(`${done} of ${TYPING_STAGES.length}`, `stages; next: ${next.name}`),
  );
  const keys = t?.keys || {};
  const weakest = Object.entries(keys).filter(([, k]) => k.n >= 5 && keyStrength(k) < 3).sort((a, b) => a[1].r - b[1].r).slice(0, 4);
  // Both layers, each under a line as the Alphabet's sets are, its count solid and Open for Typing's
  // Keys (2026-12-15, the user's call: in place of a Base layer | Shifted layer switch; briefly a
  // "Show shifted layer ▾" too, but opening the panel is choosing to see it, so both show). The Keys
  // page shows both too (2026-12-20); prefs.typingLayer, its old switch's, is no longer read.
  const layerKeys = (shift) => [1, 2, 3, 4].flatMap((r) => rowKeys(r, shift));
  const layer = (shift) => {
    const name = shift ? 'Shifted layer' : 'Base layer';
    const all = layerKeys(shift);
    const h = pEl('h3', 'pg-sub');
    h.append(pEl('b', '', name), ` \u00b7 ${fmtCount(all.filter((ch) => keyStrength(keys[ch]) === 3).length)} of ${all.length} solid`);
    const box = pEl('div', 'ty-layer-box');
    box.append(h, tyKeyTiles(shift));
    pgLink(h, () => { setPreferences({ typingPage: 'keys' }); goTo('typing'); }, `Typing’s keys, ${name.toLowerCase()}`);
    return box;
  };
  p.append(facts, layer(false), layer(true), tyKeyLegend());
  if (weakest.length) {
    const w = pEl('p', 'pg-note');
    w.append('Weakest: ');
    const th = pEl('span', '', weakest.map(([ch]) => onCircle(ch)).join(' '));
    th.lang = 'th';
    w.append(th);
    p.append(w);
  }
  const base = [1, 2, 3, 4].flatMap((r) => rowKeys(r));
  return pgFold(p, 'typing', { name: 'Typing', what: 'keys', line: `${f.last.cpm} letters a minute, ${done} of ${TYPING_STAGES.length} stages done`, n: strengthCounts(base, (ch) => keyStrength(keys[ch])) });
}

// Typing's keys away from its box: Escape ends a round (at its end, Enter presses the first button, which has the focus).
export function handleTypingKey(e) {
  // Away from the box, in a round: a letter key goes back to it (on a computer), so typing carries on.
  const run = state.typingRun;
  if (!run || run.done || TOUCH_SCREEN || typingPageNow() === 'keys') return;
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement !== els.tyBox && !(e.key === ' ' && e.target.closest?.('button'))) {
    els.tyBox.focus({ preventScroll: true });
    if (typeThaiKey(e, els.tyBox)) onTyInput();
  }
}
