// Tones: the page, its decks, and the Read and Listen quizzes.
import { consonantClass } from '../spell.js';
import { CLASS_NAMES, MARK_NAMES, TONE_THAI, tableTone, toneBreakdown } from '../tones.js';
import { alphaCards, alphaSets, isToneMark, RARE_CONSONANTS, toneReason, tonesScope } from './alphabet.js';
import { listenButton, phraseGaps, phraseParts, sampleUrl, sayingNow, speak, speakAndWait, speakerPress, speechOver, stopAudio } from './audio.js';
import { arrivingQuiet, fitCardText, toneOfTranslit } from './cards.js';
import { clfEl, clfThai } from './classifiers.js';
import { allDecks, cardKey, cardSay } from './data.js';
import { progressDays } from './day-log.js';
import { vocabIndex } from './known.js';
import {
  CHART_CLASSES, fiveTones, leaveLesson, lessonTop, TONE_CHART, TONE_LEAD_TWO, TONE_ORDER, toneCard, toneDeck, toneMarkCards,
} from './lessons.js';
import { sectionEngines, setView } from './nav.js';
import { RATE_DAYS } from './progress.js';
import { dayLog } from './review.js';
import { reloadFlashcards } from './scopes.js';
import { isMuted } from './settings.js';
import { renderSpeaking, setSpeakSet, sp, speakSetNow, spQuiet, spSayWords, spSets } from './speaking.js';
import { els, state } from './state.js';
import { autoNextOn, getPreferences, getSettings, loadStore, saveStore, setPreferences } from './store.js';
import { toneCurve } from './tone-view.js';
import { renderTonesPage } from './tones-learn.js';
import { cap, fmtCount, lineIcon, shuffled, TOUCH_SCREEN } from './ui.js';
import { showWordPop } from './word-dialog.js';

// ---------- Tones, a page of its own (2026-12-14) ----------
// The user's call: tones weren't well served as the Alphabet's third set ("move the tone symbols into the
// Alphabet/Symbols page, remove the Tones section from Alphabet and create a dedicated tones section";
// then "More after alphabet, might as well do listen now, both": the marks on this page too). Its switch,
// Learn | Cards | Read | Listen. Learn is a lesson on one page (renderTonesPage: the Alphabet's old Tones
// page, then with the Thai Script topics' teaching on it too). Cards is the Flashcards page with the tone cards (setView('flashcards', { section:
// 'tones' })), as Classifiers' is, Browse only (sectionHasMode). Read and Listen are quizzes in one frame (below).
// Cards was called Read at first, with no quiz; the user, the same day: "I don't think copying the
// flashcards to Read is the best way to handle this. some kind of quiz, or a few different kinds of quiz
// might be better", then "quiz is a drill - also need to be able to browse/recog/recall in some way", "Or
// maybe we just call that section Card": so both, the cards named for what they are.
// Speak (2026-12-15, the user's call): Speaking's Say, here; behind Dev features till the same day (the
// user: "please make speak a non-dev feature (always on)").
const TONE_PAGES = ['learn', 'cards', 'read', 'listen', 'speak'];
export const tonePage = () => (TONE_PAGES.includes(getPreferences().tonePage) ? getPreferences().tonePage : 'learn');
export const onSpeak = () => state.view === 'tones' && tonePage() === 'speak';
const toneOnCards = () => state.view === 'flashcards' && state.section === 'tones';
export function paintToneSwitch() {
  // Cards is the Flashcards page; on Tones' own page with Cards last used, Learn.
  const page = toneOnCards() ? 'cards' : tonePage() === 'cards' ? 'learn' : tonePage();
  els.tonePageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.tonePage === page)));
}
export function goTonePage(page) {
  if (page !== 'learn') leaveLesson();
  setPreferences({ tonePage: page });
  clearTimeout(toneStepTimer);
  if (page === 'cards') {
    if (!toneOnCards()) setView('flashcards', { section: 'tones' });
  } else if (state.view !== 'tones') setView('tones');
  else {
    stopAudio();
    renderTones();
  }
  paintToneSwitch();
  window.scrollTo(0, lessonTop()); // Learn scrolls; the others fit the screen
}

export function renderTones() {
  const page = tonePage() === 'cards' ? 'learn' : tonePage(); // Cards is Flashcards': here with it last used, Learn
  els.tonesLearn.hidden = page !== 'learn';
  els.tonesQuiz.hidden = page === 'learn' || page === 'speak';
  els.speakingSection.hidden = page !== 'speak';
  if (page === 'speak') { renderSpeaking(); return; }
  spQuiet(); // off Speak: the microphone closes
  if (page === 'learn') {
    if (!els.alphaTones.childElementCount) renderTonesPage();
    return;
  }
  const mode = toneQuizMode(page);
  els.tlModes.setAttribute('aria-label', page === 'read' ? 'Read: what to work out' : 'Listen: what to pick');
  els.tlModes.replaceChildren(...TONE_QUIZ_MODES[page].map(([id, label, title]) => {
    const b = Object.assign(clfEl('button', 'seg-btn', label), { type: 'button', title });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === mode));
    b.addEventListener('click', () => setToneQuizMode(page, id));
    return b;
  }));
  const quiz = state.toneQuiz;
  if (quiz?.page !== page || quiz.mode !== mode || !quiz.q || quiz.stepPicked != null) nextToneQuestion();
  else {
    renderToneQuiz();
    if (quiz.picked === null) sayToneQuestion(); // back on a question not yet answered
  }
}

// ---- Cards: decks of facts ----
// What there is to know by heart about tones, a small deck each (2026-12-14, the user asked what "could be
// memorised in Cards", then "please go ahead"). Till then Cards held the 2,000 words whose tone follows the
// rules (addToneDrill): practice at applying the rules, which is Read's job; those words are still Read's and
// Listen's, and their old answers still count on Home (toneRates). The cards are made here from what the
// app already knows (the Alphabet's letters, the chart, the Thai Script topics), so nothing is in two places.
// A card: `fact`, what it asks, for its key (cardKey); `front`, a question in words where the Thai would give
// it away (renderCard); `answers`, Recognition's choices where they're a fixed few (buildLearnTrial);
// `curve`, a tone to draw on the back (showCardTone).
const TONE_DECKS = [
  ['class', 'Consonant classes', 'Each letter: mid, high or low'],
  ['rule', 'The chart', 'A class with a mark or an ending: which tone'],
  ['end', 'Live or dead', 'An ending: live or dead'],
  ['mark', 'Tone marks', 'The four marks and their names'],
  ['tone', 'The five tones', 'Each tone’s Thai name and its shape'],
  ['lead', 'ห and อ in front', 'Which class sets the tone: the letter’s own, or a silent one’s'],
];
const TONE_RULE_FRONT = { live: 'live, no mark', deadShort: 'dead, short vowel', deadLong: 'dead, long vowel' };
export const TONE_RULE_ID = { '่': 'ek', '้': 'tho', '๊': 'tri', '๋': 'jattawa' };
let toneFacts = null;
export function toneFactDecks() {
  if (toneFacts) return toneFacts;
  const fact = (set, id, c) => ({ pic: null, note: '', ...c, alpha: true, alphaSet: `tf-${set}`, fact: id });
  // A chart syllable's transliteration: from a card of its own, or its place in a chant's row (กา ก่า ก้า).
  const said = new Map();
  for (const d of allDecks) for (const c of d.cards) {
    const th = c.thai.split(' '), tl = (c.translit || '').split(' ');
    if (th.length === 1) said.set(c.thai, c.translit || ''); // a card of its own wins (เสียงสามัญ sǐang sǎa-man)
    else if (th.length === tl.length) th.forEach((t, i) => { if (!said.has(t)) said.set(t, tl[i]); });
  }
  const tones = TONE_ORDER.map((t) => `${cap(t)} tone`);
  const classes = CHART_CLASSES.map((k) => `${cap(CLASS_NAMES[k])} class`);
  const cards = {
    // The everyday letters first, the nine rare and obsolete after them (alphabet order till 2026-12-14: ฃ
    // was the third card). The back names the class's other letters, the mid and high being worth knowing as
    // sets: the rest are low.
    class: [...alphaCards.filter((c) => !RARE_CONSONANTS.has(c.thai)), ...alphaCards.filter((c) => RARE_CONSONANTS.has(c.thai))].map((c) => {
      const cls = consonantClass(c.thai);
      const mates = alphaCards.filter((x) => consonantClass(x.thai) === cls).map((x) => x.thai);
      return fact('class', c.thai, { thai: c.thai, translit: c.translit, english: `${cap(CLASS_NAMES[cls])} class`,
        note: `${c.english}. ${cls === 'L' ? `Low class: the ${mates.length} that aren’t mid or high` : `${cap(CLASS_NAMES[cls])} class: ${mates.join(' ')}`}`, ...(c.say ? { say: c.say } : {}), answers: classes });
    }),
    rule: TONE_CHART.flatMap(([column, , syls]) => syls.map((syl, i) => {
      if (!syl) return null;
      const cls = CHART_CLASSES[i], tone = tableTone(cls, column);
      // The back gives the class's whole row of the chart: the answer among its neighbours.
      const rowOf = TONE_CHART.filter(([, , s]) => s[i]).map(([col]) => `${TONE_RULE_FRONT[col]?.replace(', no mark', '') || `◌${col}`} ${tableTone(cls, col)}`).join(' · ');
      return fact('rule', `${cls}-${TONE_RULE_ID[column] || column}`, { thai: syl, translit: said.get(syl) || '', english: `${cap(tone)} tone`, curve: tone, answers: tones,
        front: `${cap(CLASS_NAMES[cls])} class, ${TONE_RULE_FRONT[column] || `with ◌${column}`}`, frontCls: CLASS_NAMES[cls], note: `${cap(CLASS_NAMES[cls])} class: ${rowOf}` });
    }).filter(Boolean)),
    end: toneDeck('script-live-dead').filter((c) => /^(live|dead): /.test(c.english) && !c.thai.includes(' ')).map((c) => {
      const [kind, why] = c.english.split(': ');
      return fact('end', c.thai, { thai: c.thai, translit: c.translit, english: cap(kind), curve: toneOfTranslit(c.translit), of: c, note: c.note || '', front: cap(why), answers: ['Live', 'Dead'] });
    }),
    mark: (alphaSets.symbols?.cards || []).filter((c) => isToneMark(c.thai)), // Symbols' own cards: one progress
    tone: TONE_ORDER.map((t) => fact('tone', t, { thai: TONE_THAI[t], translit: said.get(TONE_THAI[t]) || '', english: `${cap(t)} tone`, curve: t, answers: tones,
      note: toneCard(t)?.english.split(': ').slice(1).join(': ') || '' })),
    // Leading ห & อ's words, asked for the class that sets their tone: the letter's own (มา, low), or the
    // silent letter's (หมา, high; อย่า, mid; ขนม, ข's for นม). Its own cards asked for the meaning till
    // 2026-12-14, the same day (the user, of หวาน beside "leading o-ang (silent; makes yo-yak mid class)" and
    // "to be at / stay / live": "the answers are too different, it is obviously not leading o-ang"): a
    // meaning isn't a tone fact, and its three cards of terms stood out among the words. The terms are left out.
    lead: toneDeck('script-leading').filter((c) => !c.thai.includes(' ') && c.thai !== 'อย่าอยู่อย่างอยาก').map((c) => {
      const [a, b] = c.thai.replace(/^[เแโใไ]/, '');
      const cls = a === 'ห' && 'งญนมยรลว'.includes(b) ? 'H' : a === 'อ' && (b === 'ย' || TONE_LEAD_TWO.includes(c.thai)) ? 'M' : consonantClass(a);
      const one = /^[^\s-]+$/.test(c.translit || '');
      return fact('lead', c.thai, { thai: c.thai, translit: c.translit, english: `${cap(CLASS_NAMES[cls])} class`, note: [c.english, c.note].filter(Boolean).join('. '),
        answers: classes, of: c, ...(one ? { curve: toneOfTranslit(c.translit) } : {}), ...(c.say ? { say: c.say } : {}) });
    }),
  };
  toneFacts = {};
  // Every deck's cards as one (2026-12-14): the same cards and keys, so one progress; mixed, the deck's name
  // doesn't say what kind of answer is wanted.
  cards.all = TONE_DECKS.flatMap(([set]) => cards[set] || []);
  for (const [set, label, description] of [...TONE_DECKS, ['all', 'All, mixed', 'Every deck’s cards together']]) {
    const list = cards[set];
    if (!list.length) continue;
    const id = `tones:${set}`;
    const deck = { id, name: label, cards: list };
    toneFacts[set] = { id, set, mixed: set === 'all', kind: 'alphabet', name: label, label, description, decks: [deck], cards: list, deckOf: new Map(list.map((c) => [cardKey(c), deck])) };
    for (const c of list) if (!state.cardIndex.has(cardKey(c))) state.cardIndex.set(cardKey(c), { card: c, deckIds: [id] });
  }
  return toneFacts;
}
const toneDeckNow = () => { const d = toneFactDecks(); return d[getPreferences().toneDeck] ? getPreferences().toneDeck : Object.keys(d)[0]; };
export const toneCardsScope = () => toneFactDecks()[toneDeckNow()];
function setToneDeck(set) {
  toggleToneDecks(false);
  if (!toneFactDecks()[set] || set === toneDeckNow()) return;
  setPreferences({ toneDeck: set });
  delete sectionEngines.tones; // its cards start afresh, as a new set's do on the Alphabet's
  if (state.section === 'tones') { reloadFlashcards(); fitCardText(); }
  renderToneDeckButton();
}
export function renderToneDeckButton() {
  if (onSpeak()) { // Speak's set (2026-12-15), in the same button and menu
    els.toneDeckLabel.textContent = `${speakSetNow().label} · ${spSayWords().length}`;
    els.toneDeckButton.title = 'Choose what to say';
    return;
  }
  els.toneDeckButton.title = 'Choose a deck';
  if (state.section !== 'tones') return;
  const s = toneCardsScope();
  els.toneDeckLabel.textContent = s ? `${s.label} · ${s.cards.length}` : '';
}
// Speak's sets as the menu's rows: each one's name and how many words, what it is.
function spSetItems() {
  const now = speakSetNow().id;
  return spSets().map((x) => {
    const n = x.id === sp.sayFor ? sp.say.length : x.words().length;
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'alpha-set-item' });
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(x.id === now));
    const text = Object.assign(document.createElement('span'), { className: 'alpha-set-text' });
    text.append(Object.assign(document.createElement('b'), { textContent: `${x.label} · ${n}` }), Object.assign(document.createElement('span'), { textContent: x.description }));
    b.append(text, Object.assign(document.createElement('span'), { className: 'alpha-set-check', ariaHidden: 'true', textContent: '✓' }));
    b.addEventListener('click', () => setSpeakSet(x.id));
    return b;
  });
}
// The decks' menu, under their button (the Alphabet's sets' look: .alpha-set-menu); on Speak, its sets.
export function toggleToneDecks(open = els.toneDeckMenu.hidden) {
  if (!open && els.toneDeckMenu.hidden) return;
  els.toneDeckMenu.hidden = !open;
  els.toneDeckButton.setAttribute('aria-expanded', String(open));
  if (!open) return;
  if (onSpeak()) els.toneDeckMenu.replaceChildren(...spSetItems());
  else {
  const now = toneDeckNow();
  // Each deck's name, size and what it asks; the ✓ is the one in use. Its progress (answered of its cards,
  // and a bar) was here from 2026-12-14 till the user's call, 2026-12-15: "please remove these - this is the
  // wrong place for it". Progress has it (toneDeckProgress).
  els.toneDeckMenu.replaceChildren(...Object.values(toneFactDecks()).map((s) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'alpha-set-item' });
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(s.set === now));
    const text = Object.assign(document.createElement('span'), { className: 'alpha-set-text' });
    text.append(Object.assign(document.createElement('b'), { textContent: `${s.label} · ${s.cards.length}` }), Object.assign(document.createElement('span'), { textContent: s.description }));
    b.append(text, Object.assign(document.createElement('span'), { className: 'alpha-set-check', ariaHidden: 'true', textContent: '✓' }));
    b.addEventListener('click', () => setToneDeck(s.set));
    return b;
  }));
  }
  const b = els.toneDeckButton;
  const bar = document.querySelector('.tabs');
  const bottom = bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().top : window.innerHeight;
  Object.assign(els.toneDeckMenu.style, { top: `${b.offsetTop + b.offsetHeight + 6}px`, left: `${b.offsetLeft}px`, width: `${Math.max(b.offsetWidth, 340)}px`, maxHeight: `${Math.max(200, bottom - b.getBoundingClientRect().bottom - 18)}px` });
  if (!TOUCH_SCREEN) (els.toneDeckMenu.querySelector('[aria-checked="true"]') || els.toneDeckMenu.firstElementChild)?.focus();
}

// ---- Read and Listen: the quizzes ----
// One frame: what to work out (a switch), a line that asks and then says how it went, a card, the
// answers, Next. Next, not a timer: looking or listening again takes as long as it takes. A miss comes
// back three questions on. Their own score, not the cards' (no FSRS): the day's log keeps each tone's
// answers and those right, Read's in tq and Listen's in tl, for Home's Tones panel.
//
// Read, a word's tone from its spelling (the words are the ones the rules give: addToneDrill):
//   tone   the word; which of the five.
//   steps  the rule, a step at a time: the consonant's class, live or dead (not asked under a tone mark,
//          which decides on its own), then the tone. Right only if every step was.
//   word   a tone; which of a Tone Pairs set is written with it.
// Listen, by ear (the tone trainer of docs/review-design.md §5): the word is said and not shown.
//   tone   which of the five (words with a recording).
//   word   which of a Tone Pairs set was said, each with its meaning.
// Answered, the word shows in its tone's colour (a tap opens its dialog) with how it's said, what it
// means and why it has its tone, and is said. In the word kinds the answers then show each word's
// transliteration, and a tap says that word, to compare them.
const TONE_QUIZ_MODES = {
  // Step by step first (the user's order, 2026-12-14): it's the way in, the two after it the test.
  read: [['steps', 'Step by step', 'The rule a step at a time: class, live or dead, tone'], ['tone', 'Which tone', 'A word: which tone is it written with?'], ['word', 'Which word', 'A tone: which word is written with it?']],
  listen: [['same', 'Same?', 'Two words are said: the same tone, or different?'], ['tone', 'Which tone', 'A word is said: which tone?'], ['word', 'Which word', 'A word is said: which of a set that differs only by tone?']],
};
const TONE_QUIZ_EACH = 120; // each tone's most-used words in play
const toneQuizMode = (page) => {
  const saved = getPreferences().toneQuizModes?.[page];
  return TONE_QUIZ_MODES[page].some(([id]) => id === saved) ? saved : page === 'read' ? 'steps' : 'tone'; // Read's first visit: the way in (the user's call, 2026-12-16; Which tone till then)
};
function setToneQuizMode(page, mode) {
  if (mode === toneQuizMode(page)) return;
  const q = state.toneQuiz?.page === page ? state.toneQuiz.q : null;
  toneCarry = q ? { page, q } : null; // the word goes with it (nextToneQuestion)
  setPreferences({ toneQuizModes: { ...getPreferences().toneQuizModes, [page]: mode } });
  stopAudio();
  clearTimeout(toneStepTimer);
  renderTones();
  toneCarry = null; // only for the question that switch asked
}
// Read's and Listen's kinds keep the word when one is switched for another (2026-12-20, the user, on Read: "switching
// between subsections changes the word - can we make it stay the same?"; the Alphabet's Quiz's switch has since
// 2026-12-19). A word's kinds (Step by step, Which tone) take it as it is. Which word and Same? ask about a Tone
// Pairs set: the word's own set if it's in one, the word the answer (or the first of the two said); a word in no set
// can't be asked that way, and a new one is dealt. Coming back from a set, the word is the one that was its answer.
let toneCarry = null;
function carriedToneQuestion(quiz) {
  const was = toneCarry?.page === quiz.page ? toneCarry.q : null;
  if (!was) return null;
  const thai = was.card.thai;
  if (quiz.mode === 'word' || quiz.mode === 'same') {
    const set = toneSets().map((x) => (quiz.page === 'read' ? x : x.filter(toneHearable))).filter((x) => x.length > 1).find((x) => x.some((c) => c.thai === thai));
    const card = set?.find((c) => c.thai === thai);
    if (!card) return null;
    const tone = (c) => toneOfTranslit(c.translit);
    if (quiz.mode === 'word') return { card, say: cardSay(card), tone: tone(card), set };
    const others = set.filter((c) => tone(c) !== tone(card));
    if (!quiz.sameBag?.length) quiz.sameBag = shuffled([true, true, false, false]);
    const b = quiz.sameBag.pop() || !others.length ? card : others[Math.floor(Math.random() * others.length)];
    return { card: b, pair: [card, b], same: card === b, say: cardSay(b), tone: tone(b) };
  }
  if (quiz.page === 'listen') return toneHearable(was.card) ? { card: was.card, say: cardSay(was.card), tone: toneOfTranslit(was.card.translit) } : null;
  for (const [id, cards] of Object.entries(toneReadPools())) { // Read's: the drill's card, with its chart cell
    const c = cards.find((x) => x.thai === thai);
    if (c) return toneWordQ(c, id === 'other' ? null : id);
  }
  return { card: was.card, say: cardSay(was.card), tone: toneOfTranslit(was.card.translit), rule: null }; // a set's word the drill hasn't
}
// A word with a clip to play (the recorded voice), or any when the device's own voice says them.
export const toneHearable = (c) => getSettings().audioSource !== 'samples' || !!sampleUrl(cardSay(c), 'th');

// A word of a tone picked first, so the five come equally often; rarely one tone three times running.
// Listen's must have a recording.
// ---- Read: the chart's cells ----
// A word's cell of the chart, as a Tones chart card names it ("L-tho", "M-deadShort"), or null for a word
// the rules don't give or one of more than a syllable.
function toneRuleOf(card) {
  const s = toneBreakdown(card.thai, card.translit);
  return s?.length === 1 && !s[0].exception ? `${s[0].cls}-${TONE_RULE_ID[s[0].column] || s[0].column}` : null;
}
// Read's answers by cell over the last 4 weeks (dayLog's tq.r: "L-tho" and "L-thook"): { n, ok }.
export function toneRules() {
  const n = {}, ok = {};
  for (const { d } of progressDays(RATE_DAYS)) for (const [k, v] of Object.entries(d.tq?.r || {})) {
    if (k.endsWith('ok')) ok[k.slice(0, -2)] = (ok[k.slice(0, -2)] || 0) + v;
    else n[k] = (n[k] || 0) + v;
  }
  return { n, ok };
}
// Read's words by cell (each tone's most used, as before), worked out once for the words there are.
let toneReadPool = null;
function toneReadPools() {
  const cards = tonesScope().cards;
  if (toneReadPool?.size === cards.length) return toneReadPool.by;
  const seen = Object.fromEntries(TONE_ORDER.map((t) => [t, 0])), by = {};
  for (const c of cards) {
    const t = toneOfTranslit(c.translit);
    if (!(t in seen) || seen[t] >= TONE_QUIZ_EACH) continue;
    seen[t] += 1;
    (by[toneRuleOf(c) || 'other'] ||= []).push(c);
  }
  toneReadPool = { size: cards.length, by };
  return by;
}
// Read asks by cell, not by tone (2026-12-14, the user's go-ahead): what's got wrong reading is a rule (low
// class with ไม้โท), and each tone as often as the next asked the common cells over and over. A cell missed
// comes up to four times as often as a sure one; one not yet met a little more than a sure one.
function pickReadWord(quiz) {
  const by = toneReadPools();
  let ids = Object.keys(by);
  if (!ids.length) return null;
  if (ids.length > 2) ids = ids.filter((id) => id !== quiz.lastRule);
  const { n, ok } = toneRules();
  // A cell never asked in the 4 weeks comes as often as the worst (4; 1.5 till 2026-12-19, when the user's chart had low
  // class, dead, short still empty after some 60 words: with misses coming back, about one fresh word in thirty was its).
  const id = weighted(ids, (r) => (r === 'other' ? 0.5 : !n[r] ? 4 : n[r] >= 4 ? 1 + 3 * (1 - (ok[r] || 0) / n[r]) : 1.5));
  quiz.lastRule = id;
  const pool = by[id].filter((c) => c.thai !== quiz.last);
  return toneWordQ((pool.length ? pool : by[id])[Math.floor(Math.random() * (pool.length || by[id].length))], id === 'other' ? null : id);
}
// A question from a drill card: the word's own card for its meaning and dialog, what's said, its tone.
function toneWordQ(c, rule = null) {
  const english = c.english.split(' — ').slice(1).join(' — ') || c.english;
  const own = state.cardIndex.get(`${c.thai}::${english}`)?.card;
  return { card: own && !own.alpha ? own : { ...(vocabIndex().get(c.thai)?.cards[0]?.card || c), english }, say: cardSay(c), tone: toneOfTranslit(c.translit), rule };
}
function pickToneWord(quiz) {
  if (quiz.page === 'read') return pickReadWord(quiz);
  const by = Object.fromEntries(TONE_ORDER.map((t) => [t, []]));
  for (const c of tonesScope().cards) {
    const list = by[toneOfTranslit(c.translit)];
    if (list.length < TONE_QUIZ_EACH && (quiz.page === 'read' || toneHearable(c))) list.push(c);
  }
  let tones = TONE_ORDER.filter((t) => by[t].length);
  const [a, b] = quiz.heard.slice(-2);
  if (a && a === b && tones.length > 1 && Math.random() >= 0.1) tones = tones.filter((t) => t !== a);
  if (!tones.length) return null;
  // Listen: a tone you miss by ear comes more often (up to three times a sure one's share).
  const ear = quiz.page === 'listen' ? toneEar() : null;
  const tone = weighted(tones, (t) => (ear && ear.n[t] >= 5 ? 1 + 2 * (1 - ear.ok[t] / ear.n[t]) : 1));
  const pool = by[tone].filter((c) => c.thai !== quiz.last);
  const c = (pool.length ? pool : by[tone])[Math.floor(Math.random() * (pool.length || by[tone].length))];
  // The word's own card (the drill's is made from it, "mid tone — to come": addToneDrill), for its
  // meaning and its dialog; Read the Tone's 25 may have none, and show as they are without the tone.
  const english = c.english.split(' — ').slice(1).join(' — ') || c.english;
  const own = state.cardIndex.get(`${c.thai}::${english}`)?.card;
  return { card: own && !own.alpha ? own : { ...(vocabIndex().get(c.thai)?.cards[0]?.card || c), english }, say: cardSay(c), tone };
}

// ---- Listen: what's on offer, and what you mix up ----
// The user's go-ahead (2026-12-14) to what Listen lacked: nothing to compare a miss with, five tones from the
// first question, every tone as often as the next whatever you miss, no slower replay.
export const weighted = (list, w) => {
  const ws = list.map(w);
  let r = Math.random() * ws.reduce((a, b) => a + b, 0);
  return list[Math.max(0, ws.findIndex((x) => (r -= x) < 0))] ?? list[list.length - 1];
};
// Two tones, as a key whichever was said: "mid+low" (in TONE_ORDER's order). dayLog's tl.x counts each pair
// mixed up on Listen: a tone picked for another, two different ones called the same.
const tonePairKey = (a, b) => [a, b].sort((x, y) => TONE_ORDER.indexOf(x) - TONE_ORDER.indexOf(y)).join('+');
// The last 4 weeks by ear: each tone's answers and those right, and each pair's mix-ups.
export function toneEar() {
  const out = { n: {}, ok: {}, x: {} };
  for (const { d } of progressDays(RATE_DAYS)) {
    for (const t of TONE_ORDER) {
      out.n[t] = (out.n[t] || 0) + (d.tl?.[t] || 0);
      out.ok[t] = (out.ok[t] || 0) + (d.tl?.[`${t}ok`] || 0);
    }
    for (const [k, n] of Object.entries(d.tl?.x || {})) out.x[k] = (out.x[k] || 0) + n;
  }
  return out;
}
// (A Slower badge, prefs.toneSlow, for some hours on 2026-12-14; the user: "remove the 3/4 button - I don't
// think it is worthwhile". Settings' Thai speed is what slows it.)
let tonePlayRun = 0; // a newer play, or a stop, ends a pair half said
function toneSay(text) {
  tonePlayRun += 1;
  stopAudio();
  return speakAndWait(text, 'th');
}
// The question, said: its word, or Same?'s two, one after the other.
async function toneSayQuestion() {
  const quiz = state.toneQuiz;
  const q = quiz?.q;
  if (!q) return;
  if (!q.pair) { toneSay(q.say); return; }
  const seq = quiz.seq;
  const turn = (i) => { const w = els.tlWave.firstElementChild; if (w) w.dataset.url = sampleUrl(cardSay(q.pair[i]), 'th') || ''; }; // the one waveform lights for each
  els.tlPlay.dataset.say = cardSay(q.pair[0]);
  turn(0);
  const first = toneSay(cardSay(q.pair[0]));
  const run = tonePlayRun;
  const live = () => run === tonePlayRun && state.toneQuiz === quiz && quiz.seq === seq && state.view === 'tones' && tonePage() === 'listen';
  els.tlPlay.classList.add('pairing');
  // On to the second when the voice has stopped (speechOver: tickPlayback, from the clip's shape), not when
  // the clip ends: each has a second or so of silence after it, and with the pause on top the gap was far
  // too long to hold the first tone in the ear (the user, 2026-12-14: "the pause between words on Same? is
  // too long"). Then a short gap.
  let done = false;
  first.then(() => { done = true; });
  await new Promise((r) => { const t = setInterval(() => { if (done || speechOver || !live()) { clearInterval(t); r(); } }, 30); });
  if (live()) await new Promise((r) => { setTimeout(r, isMuted() ? 0 : 250); });
  if (live()) {
    els.tlPlay.dataset.say = cardSay(q.pair[1]);
    turn(1);
    toneSay(cardSay(q.pair[1]));
    tonePlayRun = run; // the same play still
    await 0;
  }
  if (run === tonePlayRun) els.tlPlay.classList.remove('pairing');
}
export function toneSpeakerPress() {
  if (tonePage() !== 'listen') return speakerPress(els.tlPlay, els.tlPlay.dataset.say);
  if (els.tlPlay.classList.contains('playing') || els.tlPlay.classList.contains('pairing')) {
    tonePlayRun += 1;
    els.tlPlay.classList.remove('pairing');
    stopAudio();
  } else toneSayQuestion();
}
// Listen's word between two mid tones (2026-12-23, the user: "It plays a mid word before and after the word being
// checked, so the listener can hear it relative to mid tone… perhaps we always use the same word before and after"),
// joined as one clip (joinedPhraseUrl). The word is ลาง, chosen by measuring the 603 one-syllable mid words' clips:
// said alone most of them fall some 6 semitones (มา 7, อา 7), no yardstick for a mid; ลาง keeps within 1.2, near the
// voice's middle, and is long enough to hold. It's a rare word ("omen"), so it makes no phrase with what's asked, as
// แดง "red" or ลอง "to try" would. แดง is for ลาง itself. Not on Same?, whose two words are compared with each other.
const TONE_MID_WORDS = ['ลาง', 'แดง'];
const TONE_MID_GAP = 0.15; // about 0.2 s with the voices' own edges: apart, but the first still in the ear
function toneMidPhrase(say) {
  const mid = TONE_MID_WORDS.find((w) => w !== say && toneHearable({ thai: w }));
  if (!mid) return null;
  const text = `${mid} ${say} ${mid}`;
  phraseParts.set(text, [mid, say, mid]);
  phraseGaps.set(text, TONE_MID_GAP);
  return text;
}
export function toneMidPress() {
  if (els.tlMid.hidden) return;
  if (els.tlMid.classList.contains('playing')) {
    tonePlayRun += 1;
    stopAudio();
  } else toneSay(els.tlMid.dataset.say);
}
// Its icon: the word, as bars of its waveform, between two level lines.
export function toneMidIcon() {
  const svg = lineIcon('speaker-icon', '0 0 24 24', 'M1.5 12H6M18 12h4.5');
  const word = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  word.setAttribute('d', 'M9 9v6M12 5.5v13M15 9v6');
  word.setAttribute('class', 'mid-word');
  svg.append(word);
  return svg;
}
// Same?: two words of a Tone Pairs set, the same one twice half the time; a different one is more often
// of a tone you mix up with the first's. Half dealt, not tossed (2026-12-16, the user: "I got 5 different in
// a row - need to have about an equal chance of different vs same"; a coin's run of five came about one
// time in sixteen): two of each in every four, shuffled (quiz.sameBag), so a run is four at the most.
function pickTonePair(quiz) {
  const sets = toneSets().map((set) => set.filter(toneHearable)).filter((set) => set.length > 1);
  if (!sets.length) return null;
  const fresh = sets.filter((set) => !set.some((c) => c.thai === quiz.last));
  const set = (fresh.length ? fresh : sets)[Math.floor(Math.random() * (fresh.length || sets.length))];
  const tone = (c) => toneOfTranslit(c.translit);
  const a = set[Math.floor(Math.random() * set.length)];
  const others = set.filter((c) => tone(c) !== tone(a));
  const { x } = toneEar();
  if (!quiz.sameBag?.length) quiz.sameBag = shuffled([true, true, false, false]);
  const b = quiz.sameBag.pop() || !others.length ? a : weighted(others, (c) => 1 + 3 * (x[tonePairKey(tone(a), tone(c))] || 0));
  return { card: b, pair: [a, b], same: a === b, say: cardSay(b), tone: tone(b) };
}
// After an answer, each tone's pill says a word with it, to compare: the word's own set's (ข่า beside ข้า)
// where the Tone Pairs have one, else The Five Tones' คา ข่า ค่า ค้า ขา. The tone asked: the word itself.
function toneAlts(q) {
  const set = toneSets().find((s) => s.some((c) => c.thai === q.card.thai)) || [];
  const row = fiveTones().find((c) => c.thai.split(' ').length === 5 && c.thai.startsWith('คา'))?.thai.split(' ') || [];
  return Object.fromEntries(TONE_ORDER.map((t, i) => {
    if (t === q.tone) return [t, { thai: q.card.thai, say: q.say }];
    const own = set.find((c) => toneOfTranslit(c.translit) === t && toneHearable(c));
    const ref = row[i] && toneHearable({ thai: row[i] }) ? { thai: row[i], say: row[i] } : null;
    return [t, own ? { thai: own.thai, say: cardSay(own) } : ref];
  }));
}

// The Tone Pairs sets, from the topics shown: a card and its partners, each set once.
export function toneSets() {
  const seen = new Set();
  const out = [];
  for (const d of state.decks) {
    if (d.group !== 'Tone Pairs') continue;
    for (const c of d.cards) {
      if (!c.partners?.length) continue;
      const cards = [c, ...c.partners.map((k) => state.cardIndex.get(k)?.card).filter(Boolean)];
      const id = cards.map(cardKey).sort().join('|');
      if (cards.length < 2 || seen.has(id)) continue;
      seen.add(id);
      out.push(cards);
    }
  }
  return out;
}
function pickToneSet(quiz) {
  const sets = toneSets().map((set) => (quiz.page === 'read' ? set : set.filter(toneHearable))).filter((set) => set.length > 1);
  if (!sets.length) return null;
  const fresh = sets.filter((set) => !set.some((c) => c.thai === quiz.last));
  const set = (fresh.length ? fresh : sets)[Math.floor(Math.random() * (fresh.length || sets.length))];
  const card = set[Math.floor(Math.random() * set.length)];
  return { card, say: cardSay(card), tone: toneOfTranslit(card.translit), set };
}

// Step by step's steps for a word, from the rules' reading of it (toneBreakdown).
// Read's tones and classes are dealt afresh for each word (2026-12-19, the user: "randomise the order of the
// tone answer buttons - the order can help users a bit too much as it matches the ton grid. same for the
// mid/high/low"): in the chart's order, a button's place was the chart's row or column. Live | Dead keeps its
// order, as Listen's tones do: there the answer is heard, not read off the chart.
const TONE_STEP_ENDS = [['live', 'Live'], ['deadShort', 'Dead, short'], ['deadLong', 'Dead, long']];
function toneSteps(q) {
  const s = toneBreakdown(q.card.thai, q.card.translit)?.[0];
  if (!s) return [{ ask: 'Which tone is it?', options: shuffled(TONE_ORDER), answer: q.tone, kind: 'tone' }];
  const cls = `${cap(CLASS_NAMES[s.cls])} class${s.clsWhy ? ` (${s.clsWhy})` : ''}`;
  return [
    { ask: 'Which class is its first consonant?', // "first": the user, 2026-12-14, of a word of three consonants, "does that mean which class is the first consonant?"
      options: shuffled(CHART_CLASSES), answer: s.cls, kind: 'cls', fact: cls },
    ...(s.mark ? [] : [{ ask: 'Live or dead?', options: TONE_STEP_ENDS.map(([id]) => id), answer: s.column, kind: 'end', fact: TONE_STEP_ENDS.find(([id]) => id === s.column)[1].toLowerCase() }]),
    { ask: s.mark ? `With ◌${s.mark} (${MARK_NAMES[s.mark]}), which tone?` : 'So which tone?', mark: s.mark, options: shuffled(TONE_ORDER), answer: s.tone, kind: 'tone' },
  ];
}

// Listen's word is said, unless the page was just arrived at from another tab (arrivingQuiet: the
// speaker is there to tap). Read's is said only once it's answered.
function sayToneQuestion() {
  const quiz = state.toneQuiz;
  if (quiz?.q && quiz.page === 'listen' && !arrivingQuiet()) toneSayQuestion();
}

export let toneStepTimer = 0; // Step by step: on to the next step
export function nextToneQuestion() {
  const page = tonePage() === 'listen' ? 'listen' : 'read';
  const mode = toneQuizMode(page);
  clearTimeout(toneStepTimer);
  const quiz = state.toneQuiz?.page === page && state.toneQuiz.mode === mode ? state.toneQuiz
    : { page, mode, seq: 0, comebacks: [], right: 0, asked: 0, heard: [], last: null };
  state.toneQuiz = quiz;
  quiz.seq += 1;
  quiz.comebacks.forEach((c) => { c.in -= 1; });
  const back = quiz.comebacks.findIndex((c) => c.in <= 0);
  tonePlayRun += 1; // a pair half said stops here
  els.tlPlay.classList.remove('pairing');
  const q = carriedToneQuestion(quiz) || (back >= 0 ? quiz.comebacks.splice(back, 1)[0].q : mode === 'word' ? pickToneSet(quiz) : mode === 'same' ? pickTonePair(quiz) : pickToneWord(quiz));
  const steps = !q ? [] : mode === 'steps' ? toneSteps(q)
    : [{ options: mode === 'word' ? shuffled(q.set) : mode === 'same' ? ['same', 'different'] : page === 'read' ? shuffled(TONE_ORDER) : TONE_ORDER, kind: mode }];
  Object.assign(quiz, { q, steps, step: 0, stepPicked: null, slipped: false, picked: null, wasRight: false, last: q?.card.thai || null });
  if (q) quiz.heard = [...quiz.heard.slice(-1), q.tone];
  renderToneQuiz();
  sayToneQuestion();
}

// A word in letters with their marks (clusters), the class's consonant coloured and, if asked, its ending
// underlined: the final consonant, or with none the vowel's own letters (เ-า, ะ, ไ).
function toneWordMarked(thai, s, ending) {
  const clusters = thai.match(/[\u0e01-\u0e2e\u0e2f-\u0e30\u0e32\u0e33\u0e40-\u0e46][\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]*|./gu) || [thai];
  const at = clusters.findIndex((c) => c[0] === s.clsLetter[0]);
  const last = s.final?.letter ? clusters.map((c) => c[0]).lastIndexOf(s.final.letter) : -1;
  const w = clfThai('span', '', '');
  clusters.forEach((c, i) => {
    const vowel = /^[\u0e30\u0e32\u0e33\u0e40-\u0e44]/.test(c);
    const end = ending && i !== at && (last > at ? i === last : vowel);
    w.append(clfEl('span', [i === at ? `cls-${CLASS_NAMES[s.cls]}` : '', end ? 'tl-end-mark' : ''].join(' ').trim(), c));
  });
  return w;
}

// Why the word has its tone, from its spelling ("Low class + ไม้โท: high."), or just the tone for one
// the rules don't give (a loanword, a spoken form).
function toneWhy(card, tone) {
  const syl = toneBreakdown(card.thai, card.translit);
  return syl?.length === 1 && !syl[0].exception ? toneReason(syl[0]) : `${cap(tone)} tone.`;
}

// Whether an answer is right at this step: a tone, a class or an ending by its id; a word by its sound
// (Listen: two said alike, ไม่ and ไหม้, are both right) or its tone (Read).
function toneOptionRight(quiz, o) {
  const step = quiz.steps[quiz.step];
  if (step.kind === 'same') return (o === 'same') === quiz.q.same;
  if (step.kind !== 'word') return o === (step.answer ?? quiz.q.tone);
  return quiz.page === 'listen' ? o.translit === quiz.q.card.translit : toneOfTranslit(o.translit) === quiz.q.tone;
}

// The card's word as large as its room allows, as a flashcard's is (fitText): the room is the card less
// the lines kept under it for the answer, and less the speaker's width each side, so it stays centred and
// clear of it (2026-12-14, the user: "the text in the main card is very small. it should be large and fit,
// like on cards"; it was 40 px whatever the card's size). Same?'s two words are one line, sized together.
const TONE_WORD_MAX = 150;
export function fitToneWord(el = els.tlTh) { // the Alphabet's Quiz's word too (els.aqTh)
  el.style.fontSize = '';
  if (!el.offsetParent || !el.textContent) return;
  const cs = getComputedStyle(el);
  const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const h = el.clientHeight;
  const base = parseFloat(cs.fontSize);
  const range = document.createRange();
  range.selectNodeContents(el);
  const wide = (px) => { el.style.fontSize = `${px}px`; return range.getBoundingClientRect().width; };
  let px = Math.min(TONE_WORD_MAX, h / 1.45); // a line and its marks, above and below
  const at = wide(px);
  if (at > w) px = Math.max(16, px * (w / at) * 0.98);
  el.style.fontSize = `${Math.floor(Math.max(px, Math.min(base, px)))}px`;
}

// An answer's Thai word, as large as its button has room for (the user, 2026-12-20, of Read's Which word with two
// answers, each 24 px in a button 140 tall: "the thai text in the buttons is too small... can we make it a bit bigger
// where there is space"). One size for the set, the tightest button's: its width with a margin each side, and its
// height over the line under the word. Two rows of buttons have room only for the stylesheet's size.
const ANSWER_WORD_MAX = 44;
export function fitAnswerWords(box = els.tlAnswers) { // the Alphabet's Quiz's too (els.aqAnswers)
  const words = [...box.querySelectorAll('.tl-opt-th')];
  for (const w of words) w.style.fontSize = '';
  if (!words.length || !box.offsetParent) return;
  const base = parseFloat(getComputedStyle(words[0]).fontSize);
  let px = ANSWER_WORD_MAX;
  let tall = Infinity; // what the height alone allows
  for (const w of words) {
    const pill = w.parentElement;
    const cs = getComputedStyle(pill);
    const gap = parseFloat(cs.rowGap) || 0;
    let h = pill.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    for (const k of pill.children) if (k !== w) h -= k.offsetHeight + gap;
    const room = pill.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 24; // 12 clear each side
    tall = Math.min(tall, h / (parseFloat(getComputedStyle(w).lineHeight) / base));
    px = Math.min(px, tall, base * (room / Math.max(1, w.offsetWidth)));
  }
  // Under the stylesheet's size only where the button is too short for it: five answers at the largest text on a 664
  // screen were 2 px taller than their buttons, a tone mark at the button's top edge (2026-12-20, the user's go-ahead).
  const to = Math.floor(px) > base ? Math.floor(px) : tall < base ? Math.max(16, Math.floor(tall)) : 0;
  if (to) for (const w of words) w.style.fontSize = `${to}px`;
}

function renderToneQuiz() {
  const quiz = state.toneQuiz;
  const { q, picked, mode, page } = quiz;
  const answered = picked !== null;
  const step = quiz.steps[quiz.step];
  const shown = answered ? picked : quiz.stepPicked; // the answer picked at this step, or null
  const tally = quiz.asked ? ` · ${fmtCount(quiz.right)} of ${fmtCount(quiz.asked)} right` : '';
  els.tlScore.className = `clf-count tl-score${answered ? (quiz.wasRight ? ' tl-good' : ' tl-bad') : ''}`;
  els.tlNext.disabled = !answered;
  els.tonesQuiz.dataset.mode = mode; // the word kinds' card: no transliteration or meaning (styles.css)
  const wordCard = mode !== 'word' || page === 'listen'; // the card holds a word; Read's Which word, a tone
  // The speaker: Listen's always; Read's once the word's been answered (its sound would give it away).
  els.tlPlay.style.visibility = q && wordCard && (page === 'listen' || answered) ? '' : 'hidden';
  const between = q && page === 'listen' && !q.pair ? toneMidPhrase(q.say) : null;
  els.tlMid.hidden = !between;
  els.tlMid.dataset.say = between || '';
  els.tlMid.classList.toggle('playing', !!between && sayingNow(between));
  if (!q) { // nothing to ask: the Tone Pairs topics hidden, or no recordings yet (offline, the first time)
    els.tlScore.textContent = '';
    els.tlTh.replaceChildren();
    els.tlTr.textContent = '';
    els.tlEn.textContent = mode !== 'tone' && mode !== 'steps' ? 'No tone pairs here.' : 'No words here.';
    els.tlWhy.textContent = mode !== 'tone' && mode !== 'steps' ? 'The Tone Pairs topics are hidden (Settings → Topics), or their recordings haven’t loaded.' : 'Their recordings haven’t loaded.';
    els.tlAnswers.replaceChildren();
    return;
  }
  const ask = step.ask || (page === 'listen' ? (mode === 'word' ? 'Which word did you hear?' : mode === 'same' ? 'The same tone, or different?' : 'Which tone did you hear?')
    : mode === 'word' ? `Which word has a ${q.tone} tone?` : 'Which tone is it?');
  const said = (o) => (step.kind === 'tone' ? o : step.kind === 'cls' ? `${CLASS_NAMES[o]} class` : TONE_STEP_ENDS.find(([id]) => id === o)[1].toLowerCase());
  els.tlScore.textContent = (answered && mode === 'same' ? `${quiz.wasRight ? '✓' : '✗'} ${q.same ? 'The same' : 'Different'}`
    : answered
    ? `${quiz.wasRight ? '✓' : '✗'} ${cap(q.tone)} tone${step.kind === 'tone' && step.options[picked] !== q.tone ? `, not ${step.options[picked]}`
      : !quiz.wasRight && quiz.steps.length > 1 ? ', after a slip' : ''}` // Step by step: the tone right, a step before it not
    : shown != null ? (toneOptionRight(quiz, step.options[shown]) ? `✓ ${cap(step.fact)}` : `✗ ${cap(step.fact)}, not ${said(step.options[shown])}`)
    : ask) + tally; // ("1 of 3:" before a step's question till the steps were on the card, 2026-12-14)
  els.tlScore.classList.toggle('tl-asking', !answered && shown == null);
  // A step that names a tone mark shows the mark with its name, a button that says the name (not the mark's
  // dialog, whose table of tones is the answer) (the user, 2026-12-14, of "With ไม้เอก, which tone?": "is that a tone marker name? I have no idea. why
  // not show the symbol or at least make the thai text clickable so I can hear it").
  const markCard = !answered && shown == null && step.mark ? toneMarkCards().find((c) => c.thai === `◌${step.mark}`) : null;
  if (markCard) {
    const b = clfEl('button', 'tl-ask-mark');
    b.type = 'button';
    b.title = `Hear ${MARK_NAMES[step.mark]}${markCard.translit ? ` (${markCard.translit})` : ''}`;
    b.append(clfThai('b', '', `◌${step.mark}`), clfThai('span', '', ` ${MARK_NAMES[step.mark]}`));
    b.addEventListener('click', () => speak(cardSay(markCard)));
    els.tlScore.replaceChildren('With ', b, `, which tone?${tally}`);
  }
  if (!els.tlPlay.classList.contains('pairing')) els.tlPlay.dataset.say = q.say;
  els.tlPlay.classList.toggle('playing', sayingNow(els.tlPlay.dataset.say));
  if (!wordCard) { // Read's Which word: the tone asked for, its curve and name
    const curve = toneCurve(q.tone);
    curve.classList.add('tl-curve', `tone-${q.tone}`);
    els.tlTh.replaceChildren(curve);
  } else if (q.pair && answered) { // Same?'s two, each in its tone's colour; a tap says it
    els.tlTh.replaceChildren(...q.pair.flatMap((c, i) => {
      const w = clfThai('span', `tl-tap tone-${toneOfTranslit(c.translit)}`, c.thai);
      w.tabIndex = 0;
      w.setAttribute('role', 'button');
      w.title = `Hear ${c.thai}`;
      w.addEventListener('click', () => toneSay(cardSay(c)));
      w.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.stopPropagation(); toneSay(cardSay(c)); } });
      return i ? [clfEl('span', 'tl-then', ' · '), w] : [w];
    }));
  } else if (page === 'read' || answered) {
    // The word: Read's from the start; in its tone's colour once answered, when a tap opens its dialog.
    const w = clfThai('span', answered ? `tl-tap tone-${q.tone}` : '', q.card.thai);
    if (answered) {
      w.tabIndex = 0;
      w.setAttribute('role', 'button');
      w.title = `Open ${q.card.thai}`;
      w.addEventListener('click', () => showWordPop(w, q.card));
      w.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.stopPropagation(); showWordPop(w, q.card); } });
    }
    els.tlTh.replaceChildren(w);
  } else els.tlTh.replaceChildren(); // Listen's word, not yet shown: its waveform instead (below)
  // Listen, till it's answered: the word as a waveform in the card, as the Listen cards elsewhere have
  // (listenButton), a tap saying it again (the user, 2026-12-14: "instead of '? tap the speaker...' remove
  // the text and put the waveform"). Same? has one for its two words, as the other kinds have one (two for a
  // few minutes; the user: "Same? has two waveforms"): plain, as neither word's shape is the question's, and
  // lit once for each word as it's said (toneSayQuestion).
  const waves = page !== 'listen' || answered ? [] : [listenButton(q.say, { play: toneSayQuestion, plain: !!q.pair })];
  if (waves.length || els.tlWave.childElementCount) { // (kept while a pair is half said and nothing's changed)
    if (!(waves.length && els.tlWave.dataset.for === `${quiz.seq}` && els.tlWave.childElementCount === waves.length)) els.tlWave.replaceChildren(...waves);
    els.tlWave.dataset.for = waves.length ? `${quiz.seq}` : '';
  }
  els.tlWave.hidden = !waves.length;
  fitToneWord();
  const both = (f) => (q.pair && !q.same ? q.pair.map(f).join(' · ') : f(q.card));
  els.tlTr.textContent = answered ? both((c) => c.translit) : '';
  els.tlEn.textContent = answered ? both((c) => c.english) : '';
  // Under it: why, once answered; till then what the steps have found, or how to hear it again.
  const found = quiz.steps.slice(0, quiz.step + (shown != null ? 1 : 0)).map((x) => x.fact).filter(Boolean);
  els.tlWhy.textContent = answered && q.pair ? (q.same ? `The same word twice: ${q.tone} tone. Tap it to hear it again.` : `${cap(toneOfTranslit(q.pair[0].translit))}, then ${q.tone}. Tap a word to hear it.`)
    : answered && page === 'listen' && mode === 'tone' ? `${toneWhy(q.card, q.tone)} Tap a tone to hear it.`
    : answered ? (wordCard ? toneWhy(q.card, q.tone) : `${cap(q.tone)} tone, ${TONE_THAI[q.tone]}.`)
    : found.length ? `${cap(found.join(', '))}.` : ''; // Listen: nothing till then; its waveform says it (tl-wave)
  // Read's word worked through, in the reason's place: its class, its mark or ending, its tone, a chip each.
  // Step by step fills them as they're found (those to come a "?"); Which tone has all three once answered
  // (2026-12-14, the user's go-ahead: the steps found were one grey line under an empty card).
  const s1 = page === 'read' && wordCard && q.rule ? toneBreakdown(q.card.thai, q.card.translit)?.[0] : null;
  if (s1 && (answered || mode === 'steps')) {
    const done = answered ? 3 : found.length;
    // A step to come is named (Class, Ending, Tone), the one being asked ringed, so the three are on the card
    // from the start (the user, 2026-12-14: "what is step by step? I don't understand what it is asking";
    // then "yes put the three steps on the card"). "?" in each till then.
    const now = answered ? -1 : found.length; // the step being asked, counted in chips (a mark's chip is never asked)
    const chip = (on, cls, name, at, ...kids) => { const c = clfEl('span', `tl-chip${on ? ` ${cls}` : ` tl-chip-todo${at === now ? ' tl-chip-now' : ''}`}`); c.append(...(on ? kids : [name])); return c; };
    const parts = [chip(done > 0, `cls-${CLASS_NAMES[s1.cls]}`, 'Class', 0, clfThai('b', '', s1.clsLetter), ` ${cap(CLASS_NAMES[s1.cls])}`)];
    if (s1.mark) parts.push(chip(true, '', '', -2, clfThai('b', '', `◌${s1.mark}`)));
    else parts.push(chip(done > 1, '', 'Ending', 1, TONE_STEP_ENDS.find(([id]) => id === s1.column)[1]));
    parts.push(chip(answered, `tone-${s1.tone}`, 'Tone', s1.mark ? 1 : 2, cap(s1.tone)));
    const trail = clfEl('span', 'tl-trail');
    trail.title = toneReason(s1);
    parts.forEach((p, i) => trail.append(...(i ? [Object.assign(clfEl('span', 'tl-trail-to', '›'), { ariaHidden: 'true' })] : []), p));
    els.tlWhy.replaceChildren(trail);
    // One line: till Next is there it may run over Next's empty room and the like room on the left; then, or
    // if that's still too little, its text shrinks to fit (the user, 2026-12-14, with a picture of three
    // chips on two lines: "there is enough space for the sequence diagram to be on one line but it wraps").
    const room = els.tlWhy.clientWidth + (answered ? 0 : 2 * (els.tlNext.offsetWidth + 8));
    for (let px = parseFloat(getComputedStyle(trail).fontSize); px > 10 && trail.scrollWidth > room; px -= 0.5) trail.style.fontSize = `${px}px`;
  }
  // The word itself, while its steps are being found: its consonant in its class's colour, and what makes it
  // live or dead underlined. By whole letters with their marks, never a mark alone (a mark in a span of its
  // own can part from its letter). Once answered the word is in its tone's colour, as before.
  if (s1 && mode === 'steps' && !answered && found.length) els.tlTh.replaceChildren(toneWordMarked(q.card.thai, s1, found.length > 1 && !s1.mark));
  const locked = shown != null;
  els.tlAnswers.className = `learn-pills tl-answers tl-${step.kind}${step.kind === 'word' && (step.options.length > 4 || step.options.length === 3) ? ' tl-many' : ''}${locked ? ' locked' : ''}`;
  els.tlAnswers.replaceChildren(...step.options.map((o, i) => {
    const b = clfEl('button', 'learn-pill');
    b.type = 'button';
    if (step.kind === 'word') {
      // Listen's answers have each word's meaning; Read's only the spelling, which is the question.
      const under = locked ? (page === 'listen' ? `${o.translit} · ${o.english}` : o.translit) : page === 'listen' ? o.english : '';
      b.append(clfThai('span', 'tl-opt-th', o.thai), clfEl('span', 'tl-opt-en', under));
      b.title = locked ? `Hear ${o.thai} (${i + 1})` : `${page === 'listen' ? o.english : o.thai} (${i + 1})`;
    } else if (step.kind === 'tone') {
      const curve = toneCurve(o, { staff: false });
      curve.classList.add(`tone-${o}`);
      b.append(curve, clfEl('b', `tone-${o}`, cap(o)));
      b.title = `${cap(o)} tone (${i + 1})`;
      // Listen: once answered each says a word with its tone (toneAlts).
      const alt = page === 'listen' && locked ? (q.alts ||= toneAlts(q))[o] : null;
      if (alt) { b.append(clfThai('span', 'tl-opt-alt', alt.thai)); b.title = `Hear ${alt.thai}, ${o} tone (${i + 1})`; b.classList.add('tl-hear'); }
    } else if (step.kind === 'same') {
      b.append(clfEl('b', '', o === 'same' ? 'Same' : 'Different'));
      b.title = `${o === 'same' ? 'The same tone' : 'Different tones'} (${i + 1})`;
    } else {
      b.append(clfEl('b', step.kind === 'cls' ? `cls-${CLASS_NAMES[o]}` : '', step.kind === 'cls' ? cap(CLASS_NAMES[o]) : TONE_STEP_ENDS.find(([id]) => id === o)[1]));
      b.title = `${cap(said(o))} (${i + 1})`;
    }
    if (locked) b.classList.add(toneOptionRight(quiz, o) ? 'correct' : i === shown ? 'wrong' : 'dimmed');
    b.addEventListener('click', () => answerTone(i));
    return b;
  }));
  fitAnswerWords();
}

function answerTone(i) {
  const quiz = state.toneQuiz;
  const step = quiz?.steps[quiz.step];
  const o = step?.options[i];
  if (!quiz?.q || o == null || quiz.stepPicked != null) return;
  if (quiz.picked !== null) { // answered: an answer's word, to compare them (Listen's tones: toneAlts)
    if (step.kind === 'word') (quiz.page === 'listen' ? toneSay : speak)(cardSay(o));
    else if (step.kind === 'tone' && quiz.page === 'listen' && quiz.q.alts?.[o]) toneSay(quiz.q.alts[o].say);
    return;
  }
  const right = toneOptionRight(quiz, o);
  if (!right) quiz.slipped = true;
  if (quiz.step < quiz.steps.length - 1) { // Step by step: what it was, then the next step (longer after a miss)
    quiz.stepPicked = i;
    renderToneQuiz();
    const seq = quiz.seq;
    toneStepTimer = setTimeout(() => {
      if (state.toneQuiz !== quiz || quiz.seq !== seq || state.view !== 'tones') return;
      Object.assign(quiz, { step: quiz.step + 1, stepPicked: null });
      renderToneQuiz();
    }, right ? 700 : 1800);
    return;
  }
  const allRight = !quiz.slipped;
  Object.assign(quiz, { picked: i, wasRight: allRight, asked: quiz.asked + 1, right: quiz.right + (allRight ? 1 : 0) });
  if (!allRight && !quiz.comebacks.some((c) => c.q.card.thai === quiz.q.card.thai)) quiz.comebacks.push({ q: quiz.q, in: 3 });
  // Each tone's answers and those right, by day (Home's Tones panel): Read's tq, Listen's tl.
  const store = loadStore();
  const log = (dayLog(store)[quiz.page === 'listen' ? 'tl' : 'tq'] ||= {});
  const tone = step.kind === 'same' ? 'sd' : quiz.q.tone; // Same?'s answers apart (sd, sdok): they aren't a tone's
  log[tone] = (log[tone] || 0) + 1;
  if (allRight) log[`${tone}ok`] = (log[`${tone}ok`] || 0) + 1;
  // Read's word, by its cell of the chart too (tq.r): what Read asks more of, and Home's chart.
  if (quiz.page === 'read' && quiz.q.rule) {
    const r = (log.r ||= {});
    r[quiz.q.rule] = (r[quiz.q.rule] || 0) + 1;
    if (allRight) r[`${quiz.q.rule}ok`] = (r[`${quiz.q.rule}ok`] || 0) + 1;
  }
  // By ear, which two were mixed up (tl.x, "mid+low"): the tone picked for the one said, a word of another
  // tone, two different ones called the same. Weights what's asked (pickTonePair), and Home says it.
  const other = step.kind === 'tone' ? o : step.kind === 'word' ? toneOfTranslit(o.translit) : step.kind === 'same' && !quiz.q.same ? toneOfTranslit(quiz.q.pair[0].translit) : null;
  if (quiz.page === 'listen' && !allRight && other && other !== quiz.q.tone) {
    const k = tonePairKey(quiz.q.tone, other);
    (log.x ||= {})[k] = (log.x[k] || 0) + 1;
  }
  saveStore(store);
  renderToneQuiz();
  // Nothing said on an answer (2026-12-16, the user, of Listen: "make it not play the sound again if you get it
  // right or wrong. user can play it themselves", then "Read doesn't need to say the answer"): ▶, P, or a tap
  // on a word says it.
  // Right, the next word after Cards' pause, as Cards and Time's Quiz do (2026-12-16, the user: "it should
  // auto-progress to the next word after a pause, like cards do… a setting… auto-progress after a pause is
  // the default"; Settings → Sections → Quizzes since 2026-12-20). Wrong, it waits for ›. A press in the card or on an answer meanwhile
  // (to hear it, to compare) holds it there (holdToneNext).
  if (allRight && autoNextOn()) {
    const seq = quiz.seq;
    toneStepTimer = setTimeout(() => {
      if (state.toneQuiz !== quiz || quiz.seq !== seq || state.view !== 'tones' || !['read', 'listen'].includes(tonePage())) return;
      nextToneQuestion();
    }, getSettings().learnPauseMs);
  }
}

// The quizzes' keys: 1–5 an answer, P the word again, M it between two mid tones (Listen), → (or Enter or Space off a
// button) the next.
export function handleToneKey(e) {
  const quiz = state.toneQuiz;
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT' || !['read', 'listen'].includes(tonePage()) || !quiz?.q) return;
  const key = e.key.toLowerCase();
  const answered = quiz.picked !== null;
  if (/^[1-5]$/.test(key)) answerTone(+key - 1);
  else if (key === 'p' && (quiz.page === 'listen' || answered)) (quiz.page === 'listen' ? toneSayQuestion() : speak(quiz.q.say));
  else if (key === 'm') toneMidPress();
  else if (answered && (key === 'arrowright' || ((key === 'enter' || key === ' ') && e.target.tagName !== 'BUTTON' && e.target.getAttribute('role') !== 'button'))) {
    e.preventDefault();
    nextToneQuestion();
  }
}
