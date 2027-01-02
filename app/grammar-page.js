// Grammar: Learn, Explore and Quiz (its content is grammar.js).
import {
  ACTS as GRAMMAR_ACTS, CARD as GRAMMAR_CARD, CHAPTERS as GRAMMAR_CHAPTERS, WORD_GAP as GRAMMAR_GAP, MOODS as GRAMMAR_MOODS,
  SAY as GRAMMAR_SAY, SLOT_GAP as GRAMMAR_SLOT_GAP, SWEARS as GRAMMAR_SWEARS, WAYS as GRAMMAR_WAYS, WHO as GRAMMAR_WHO,
  sentence as grammarSentence,
} from '../grammar.js';
import { phraseGaps, phraseParts, queuePageAudio, sampleUrl, sayingNow, speak, speakerPress, stopAudio } from './audio.js';
import { placeChanging } from './back-forward.js';
import { fitCardText } from './cards.js';
import { allDecks, cardKey, cardSay } from './data.js';
import { bumpDay } from './day-log.js';
import { buildLesson, closeLessons, leaveLesson, lessonPractise, lessonRow, lessonText, lessonTop } from './lessons.js';
import { sectionEngines, setView } from './nav.js';
import { dayLog } from './review.js';
import { reloadFlashcards, renderDeckButton } from './scopes.js';
import { els, state } from './state.js';
import { autoNextOn, getPreferences, getSettings, loadStore, saveStore, setPreferences } from './store.js';
import { sentenceText } from './stories.js';
import { nextChev, practiceTranslit } from './story-practice.js';
import { movedTile } from './tile-drag.js';
import { cap, fmtCount, noteText, popEl, shuffled, speakerIcon, TOUCH_SCREEN } from './ui.js';

// ---------- Grammar (grammar.js, 2026-12-16) ----------
// The user: "I think next we should add a grammar section. It should cover all aspects of Thai grammar. It
// should have learning info copied from topics… It should also have learning / memory aids / quizes", from a
// mock-up they then settled: sentences said from their words' clips, with room between them; cards ("Let's
// see how cards feels once built"); the old Grammar topics kept for now.
//
// Learn | Explore | Cards | Quiz (prefs.grammarPage), and a chapter (prefs.grammarChapter) on the topic
// button, for all but Explore, which is one sentence for the whole section. The content, and what can be
// asked, is grammar.js; tools/grammar_check.mjs checks it. Only the accent picks out grammar words: green,
// red and the tones' colours already mean something.
const GRAMMAR_PAGES = ['learn', 'explore', 'cards', 'quiz'];
export const grammarPage = () => (GRAMMAR_PAGES.includes(getPreferences().grammarPage) ? getPreferences().grammarPage : 'learn');
export const grammarChapter = () => GRAMMAR_CHAPTERS.find((c) => c.id === getPreferences().grammarChapter) || GRAMMAR_CHAPTERS[0];
export const onGrammar = () => state.view === 'grammar' || state.section === 'grammar';
const grammarOnCards = () => state.view === 'flashcards' && state.section === 'grammar';
const grammarPageShown = () => (grammarOnCards() ? 'cards' : grammarPage() === 'cards' ? 'learn' : grammarPage()); // as paintToneSwitch
export function paintGrammarSwitch() {
  const page = grammarPageShown();
  els.stage.dataset.grammarPage = page; // Explore has no chapter: its button goes (styles.css)
  els.grammarPageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.grammarPage === page)));
}
export function goGrammarPage(page, run = null) {
  placeChanging(); // a section's quiz is a place of its own (app/back-forward.js)
  toggleGrammarMenu(false);
  if (run || state.grammarQuiz?.run) state.grammarQuiz = run; // a section's quiz ends on leaving it
  if (page !== 'learn') leaveLesson();
  setPreferences({ grammarPage: page });
  clearTimeout(grammarTimer);
  if (page === 'cards') {
    if (!grammarOnCards()) setView('flashcards', { section: 'grammar' });
  } else if (state.view !== 'grammar') setView('grammar');
  else {
    stopAudio();
    renderGrammar();
  }
  paintGrammarSwitch();
  window.scrollTo(0, lessonTop());
}
function setGrammarChapter(id) {
  toggleGrammarMenu(false);
  if (id === grammarChapter().id) return;
  setPreferences({ grammarChapter: id });
  closeLessons();
  clearTimeout(grammarTimer);
  stopAudio();
  delete sectionEngines.grammar; // its cards start afresh, as a new set's do on the Alphabet's
  if (state.section === 'grammar') { reloadFlashcards(); fitCardText(); }
  else renderGrammar();
  renderDeckButton();
  window.scrollTo(0, 0);
}
// The chapters, under the topic button (the look and place the Alphabet's sets had till 2026-12-16).
export function toggleGrammarMenu(open = els.grammarMenu.hidden) {
  const now = open ? grammarChapter().id : '';
  topicMenu(open, 'Grammar chapters', open ? GRAMMAR_CHAPTERS.map((c) => ({ name: c.name, about: c.about, on: c.id === now, pick: () => setGrammarChapter(c.id) })) : []);
}
// The menu under the topic button: Grammar's chapters, and the Alphabet's Quiz's drills (2026-12-19), in the one
// element (#grammar-menu), so whatever closes it (Escape, a tap elsewhere: toggleGrammarMenu(false)) closes either.
// `rows`: { name, about, on, pick }.
export function topicMenu(open, label, rows) {
  const menu = els.grammarMenu;
  if (!open && menu.hidden) return;
  menu.hidden = !open;
  els.deckButton.setAttribute('aria-expanded', String(open));
  if (!open) return;
  menu.setAttribute('aria-label', label);
  menu.replaceChildren(...rows.map((r) => {
    const b = Object.assign(popEl('button', 'alpha-set-item'), { type: 'button' });
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', String(r.on));
    const text = popEl('span', 'alpha-set-text');
    text.append(popEl('b', '', r.name), popEl('span', '', r.about));
    b.append(text, Object.assign(popEl('span', 'alpha-set-check', '✓'), { ariaHidden: 'true' }));
    b.addEventListener('click', r.pick);
    return b;
  }));
  const b = els.deckButton;
  const bar = document.querySelector('.tabs');
  const bottom = bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().top : window.innerHeight;
  const across = Math.min(menu.offsetParent.clientWidth - 2 * b.offsetLeft, 420);
  Object.assign(menu.style, { top: `${b.offsetTop + b.offsetHeight + 6}px`, left: `${b.offsetLeft}px`, width: `${Math.max(b.offsetWidth, 300, across)}px`, maxHeight: `${Math.max(200, bottom - b.getBoundingClientRect().bottom - 18)}px` });
  menu.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' }); // eight drills scroll at a larger text size (2026-12-19)
  if (!TOUCH_SCREEN) menu.querySelector('[aria-checked="true"]')?.focus();
}

export function renderGrammar() {
  const page = grammarPageShown();
  els.grammarLearn.hidden = page !== 'learn';
  els.grammarExplore.hidden = page !== 'explore';
  els.grammarQuiz.hidden = page !== 'quiz';
  for (const [th, parts] of Object.entries(GRAMMAR_SAY)) grammarSayable(th, parts);
  if (page === 'learn') renderGrammarLearn();
  else if (page === 'explore') renderGrammarExplore();
  else {
    const quiz = state.grammarQuiz;
    if (quiz?.chapter !== grammarChapter().id || (!quiz.run && quiz.kind !== grammarQuizKind()) || !quiz.q || quiz.done) nextGrammarQuestion(); // an answered one left behind: the next
    else renderGrammarQuiz();
  }
}

// A sentence with no recording, said from its words' clips with Grammar's wider gap.
function grammarSayable(th, parts) {
  phraseParts.set(th, parts);
  phraseGaps.set(th, GRAMMAR_GAP);
}

// An example by its Thai, spaces and word breaks aside: a card, or a story's line (with its words' cards'
// transliterations): { thai, say, translit, english, card or story }.
let grammarSources = null;
const bareThai = (th) => th.replace(/[\s|_]/g, '');
function grammarExample(th) {
  if (!grammarSources) {
    grammarSources = new Map();
    const add = (k, make) => { if (!grammarSources.has(k)) grammarSources.set(k, make); };
    for (const d of allDecks) for (const c of d.cards) if (!GRAMMAR_CARD[c.thai] || GRAMMAR_CARD[c.thai] === c.english) add(bareThai(c.thai), () => ({ thai: c.thai, say: cardSay(c), translit: c.translit, english: c.english, card: c }));
    for (const d of state.decks) for (const l of d.passage || []) {
      if (/^[^ ]+: /.test(l.th)) continue; // a speaker's label: not a sentence of its own
      add(bareThai(l.th), () => { const thai = sentenceText(l.th); return { thai, say: thai, translit: practiceTranslit(d, l), english: l.en, story: d }; });
    }
  }
  const src = grammarSources.get(bareThai(th));
  return src ? src() : { thai: th.replace(/\|/g, ''), say: th.replace(/\|/g, ''), translit: '', english: '' };
}
// An example's English as a sentence: a card's begins small and ends with nothing, and a story's line can end in
// a comma.
const grammarEnglish = (en) => cap(en.replace(/'/g, '’').replace(/,$/, '').replace(/([^.?!…”"])$/, '$1.'));

// A pattern ("ยังไม่ได้ + verb"): its Thai, the grammar, in the accent, the rest a slot to fill.
function grammarPattern(pat, tag = 'p') {
  const p = popEl(tag, 'gr-pat');
  for (const t of pat.split(' + ')) p.append(/[฀-๿]/.test(t) ? Object.assign(popEl('span', 'gr-word', t), { lang: 'th' }) : popEl('span', 'gr-slot', t));
  return p;
}
// Thai with its grammar words picked out (`marks`, the longest first).
function grammarThai(tag, className, th, marks = []) {
  const el = Object.assign(popEl(tag, className), { lang: 'th' });
  if (!marks.length) { el.textContent = th; return el; }
  th.split(new RegExp(`(${marks.join('|')})`)).forEach((part, i) => part && el.append(i % 2 ? popEl('b', '', part) : part));
  return el;
}
const grammarSpeaker = (say, title = 'Hear it') => { const b = popEl('button', 'row-speak reader-play gr-play'); b.type = 'button'; b.dataset.say = say; b.title = title; b.setAttribute('aria-label', title); b.append(speakerIcon()); b.classList.toggle('playing', sayingNow(say)); b.addEventListener('click', () => speakerPress(b, say)); return b; };
// An example, a row: a tap anywhere on it says it. (Its words opened the card's dialog, or the story it's from, for
// a few hours: a jump away from the section, see renderGrammarLearn.)
function grammarRow({ thai, say, translit, english }, marks) {
  const row = popEl('div', 'gr-ex');
  const text = Object.assign(popEl('button', 'gr-ex-text'), { type: 'button', title: 'Hear it' });
  text.append(grammarThai('span', 'gr-ex-th', thai, marks), popEl('span', 'gr-ex-tr', translit), popEl('span', 'gr-ex-en', grammarEnglish(english)));
  text.addEventListener('click', () => speakerPress(row.lastChild, say));
  row.append(text, grammarSpeaker(say));
  return row;
}

// ---- Learn ----
// The chapter as numbered sections, one open at a time (buildLesson, as Tones' and Time's Learn). Each is complete
// where it is (2026-12-16, the user: "I dont' like all the jumping around… each section should be self contained,
// with links at the end maybe into learing aids"): nothing in one moves the page or opens another; the ways on to
// its own practice are its last row, and the chapter's Cards and Quiz are under them all. The first section's patterns were links to their sections till then.
const grammarAids = (buttons) => { const row = lessonRow(...buttons); row.classList.add('gr-aids'); return row; };
function renderGrammarLearn() {
  const ch = grammarChapter();
  const box = els.grammarLearn;
  if (box.dataset.chapter === ch.id) return; // as it was left
  box.dataset.chapter = ch.id;
  const frameOf = (id) => ch.frames.find((f) => f.id === id);
  const sections = ch.sections.map((s) => {
    const body = (s.text || []).map(lessonText);
    if (s.map) { // every pattern of the chapter: a row opens its example under it, in place, and says it
      const map = popEl('div', 'gr-map');
      map.append(...ch.frames.map((f, i) => {
        const row = popEl('div', 'gr-map-row');
        const ex = grammarRow(grammarExample(f.ex), f.pat.split(' + ').filter((t) => /[\u0E00-\u0E7F]/.test(t)));
        const b = Object.assign(popEl('button', 'gr-map-head'), { type: 'button' });
        b.append(popEl('span', 'gr-map-en', f.ask), grammarPattern(f.pat, 'span'), Object.assign(popEl('span', 'gr-map-go', '›'), { ariaHidden: 'true' }));
        const set = (on) => { ex.hidden = !on; b.setAttribute('aria-expanded', String(on)); };
        set(!i); // the first open, to show what a row does
        b.addEventListener('click', () => { // the others stay as they are, so nothing above it moves
          set(ex.hidden);
          stopAudio();
          if (!ex.hidden) speak(ex.lastChild.dataset.say);
        });
        row.append(b, ex);
        return row;
      }));
      body.push(map);
    }
    for (const id of s.frames || []) {
      const f = frameOf(id);
      const b = popEl('div', 'gr-frame');
      b.append(grammarPattern(f.pat), popEl('span', 'gr-frame-en', f.ask));
      body.push(b);
    }
    if (s.ex || s.pair) {
      const list = popEl('div', 'gr-exs');
      list.append(...(s.ex || []).map((th) => grammarRow(grammarExample(th), s.mark)),
        ...(s.pair || []).map(([thai, translit, english]) => grammarRow({ thai, say: thai, translit, english }, s.mark)));
      body.push(list);
    }
    for (const [head, text, kind] of s.tips || []) {
      const tip = popEl('div', `gr-tip${kind ? ` ${kind}` : ''}`);
      tip.append(popEl('b', '', head), noteText(popEl('p'), text));
      body.push(tip);
    }
    // Its own practice, if there's any: Explore on its sentence, and a short quiz of its own questions.
    const aids = [s.explore && lessonPractise('Explore', () => { Object.assign(state.grammarSay, { way: s.explore[0], mood: s.explore[1] }); goGrammarPage('explore'); }),
      grammarRun(ch, s).length >= 3 && lessonPractise('Quiz', () => startGrammarRun(ch, s))].filter(Boolean);
    if (aids.length) body.push(popEl('p', 'tones-sub gr-aids-head', 'Practise this section'), grammarAids(aids));
    return [s.id, s.title, body];
  });
  buildLesson(box, sections, `grammar-${ch.id}`);
  box.append(popEl('p', 'tones-sub gr-aids-head', 'Practise the whole chapter'), grammarAids([lessonPractise('Cards', () => goGrammarPage('cards')), lessonPractise('Quiz', () => goGrammarPage('quiz'))]));
}

// ---- Explore: one sentence, changed a tap at a time ----
// The same verb throughout, so what moves is the grammar. The sentence is said on a change, whatever Cards'
// auto-play, as Time's Explore is: you set it, so you want to hear it. Nobody asks whether they eat
// durian themselves, so Ask's "I" is "you".
function grammarSaid() {
  const { way, mood, who, act } = state.grammarSay;
  const s = grammarSentence(way, mood, mood === 'ask' && !who ? 1 : who, act);
  grammarSayable(s.th, s.parts.map((p) => p.th));
  return s;
}
function setGrammarSay(change) {
  Object.assign(state.grammarSay, change);
  renderGrammarExplore();
  speak(grammarSaid().th);
}
function nextGrammarWho() {
  const { who, mood } = state.grammarSay;
  const at = mood === 'ask' && !who ? 1 : who;
  const next = (at + 1) % GRAMMAR_WHO.length;
  setGrammarSay({ who: mood === 'ask' && !next ? 1 : next });
}
function renderGrammarExplore() {
  const { way, mood, act } = state.grammarSay;
  const s = grammarSaid();
  const card = popEl('div', 'gr-say');
  const tiles = popEl('div', 'gr-tiles');
  for (const p of s.parts) {
    const tap = p.role === 'who' ? nextGrammarWho : p.role === 'verb' ? () => setGrammarSay({ act: (act + 1) % GRAMMAR_ACTS.length }) : null;
    const tile = popEl(tap ? 'button' : 'span', `gr-tile gr-tile-${p.role}`);
    const th = Object.assign(popEl('span', 'gr-tile-th', p.th), { lang: 'th' });
    const gloss = popEl('span', 'gr-tile-en', p.gloss);
    if (tap) {
      tile.type = 'button';
      tile.title = p.role === 'who' ? 'Change who' : 'Change the verb';
      gloss.append(Object.assign(popEl('i', '', '▾'), { ariaHidden: 'true' }));
      tile.addEventListener('click', tap);
    }
    tile.append(th, gloss);
    tiles.append(tile);
  }
  const said = popEl('div', 'gr-said');
  const words = popEl('div', 'gr-said-text');
  words.setAttribute('role', 'status');
  words.append(popEl('span', 'gr-said-tr', s.tl), popEl('b', 'gr-said-en', s.en));
  said.append(words, grammarSpeaker(s.th, 'Hear it (P)'));
  card.append(tiles, said, noteText(popEl('p', 'gr-why'), s.why));
  const choice = (className, label, list, on, pick) => {
    const g = popEl('div', className);
    g.setAttribute('role', 'radiogroup');
    g.setAttribute('aria-label', label);
    g.append(...list.map(([id, name]) => {
      const b = Object.assign(popEl('button', className.includes('segmented') ? 'seg-btn' : 'gr-way', name), { type: 'button' });
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(id === on));
      b.dataset.pick = id;
      b.addEventListener('click', () => pick(id));
      return b;
    }));
    return g;
  };
  // Redrawn whole: the button pressed keeps the focus.
  const had = document.activeElement?.closest?.('#grammar-explore') && (document.activeElement.dataset.pick || document.activeElement.className);
  els.grammarExplore.replaceChildren(card,
    choice('segmented gr-moods', 'Say it, deny it or ask', GRAMMAR_MOODS, mood, (id) => setGrammarSay({ mood: id })),
    choice('gr-ways', 'When or how', Object.entries(GRAMMAR_WAYS).map(([id, [name]]) => [id, name]), way, (id) => setGrammarSay({ way: id })));
  if (had) [...els.grammarExplore.querySelectorAll('button')].find((b) => b.dataset.pick === had || b.className === had)?.focus({ preventScroll: true });
}

// ---- Cards: the chapter's patterns ----
// A card a pattern: what you want to say on the front, in English; on the back the pattern, how its word is
// said, and an example under its own heading. The voice says the grammar word itself (ไม่), and a tap on the
// example says that. Till later the same day the example was the card: said, and its Thai, transliteration and
// English most of the back (the user: "too strong a mix of pattern/rule and example… The audio should play the
// actual thing - 'mai' - and the example should be clearly labelled as such").
// Recognition's wrong answers are the ones it's mistaken for (grammar.js `mix`), in the chapter's order. Keyed
// by the frame (abc:gr-no:yet: cardKey), so its wording can change.
let grammarDecks = null;
export function grammarCardsScope() {
  if (!grammarDecks) {
    grammarDecks = {};
    for (const ch of GRAMMAR_CHAPTERS) {
      const cards = ch.frames.map((f) => {
        const words = f.pat.split(' + ').filter((t) => /[\u0E00-\u0E7F]/.test(t));
        const thai = words.join(' … ');
        if (words.length > 1) { phraseParts.set(thai, words); phraseGaps.set(thai, GRAMMAR_SLOT_GAP); }
        return { alpha: true, alphaSet: `gr-${ch.id}`, fact: f.id, pic: null, note: '', front: f.ask, english: f.pat, thai, translit: f.tl,
          ex: grammarExample(f.ex), of: grammarExample(thai).card,
          answers: ch.frames.filter((x) => x === f || f.mix.includes(x.id)).map((x) => x.pat) };
      });
      const id = `grammar:${ch.id}`;
      const deck = { id, name: ch.name, cards };
      grammarDecks[ch.id] = { id, kind: 'alphabet', name: ch.name, label: ch.name, description: ch.about, decks: [deck], cards, deckOf: new Map(cards.map((c) => [cardKey(c), deck])) };
      for (const c of cards) state.cardIndex.set(cardKey(c), { card: c, deckIds: [id] });
    }
  }
  return grammarDecks[grammarChapter().id];
}
// Its back (renderCard, presentEntry): the pattern as Learn draws it, in place of the Thai on its own.
export function grammarCardBack(card, thai, main, note) {
  const { ex } = card;
  thai.hidden = true;
  main.replaceChildren(grammarPattern(card.english, 'span'));
  const b = Object.assign(popEl('button', 'gr-card-ex row-speak'), { type: 'button', title: 'Hear the example' });
  b.dataset.say = ex.say;
  const text = popEl('span', 'gr-card-ex-text');
  text.append(popEl('span', 'gr-card-ex-head', 'Example'), Object.assign(popEl('span', 'gr-card-ex-th', ex.thai), { lang: 'th' }), popEl('span', 'gr-card-ex-tr', ex.translit), popEl('span', 'gr-card-ex-en', grammarEnglish(ex.english)));
  b.append(text, speakerIcon());
  b.addEventListener('click', (e) => { e.stopPropagation(); speakerPress(b, ex.say); }); // not a turn of the card
  note.replaceChildren(b);
}

// ---- Quiz ----
// Which word: a line with its grammar word out, four to choose from. Put in order: a line's words to put
// back (as Stories' Build). Meaning: a short sentence, and what it means beside what it's mistaken for.
// Who's talking?: a situation, and the pronoun that suits it. Every question says why. A miss comes back three questions on. Right, the next comes after Cards' pause,
// and a press in the card holds it, as Tones' quizzes do; wrong, it waits for ›. Put in order says its line once
// it's right, as Build does, and waits. Its score is its own (the day's gq), not the cards'.
const GRAMMAR_QUIZ_KINDS = [['word', 'Which word', 'A line with a word out: which fits?'], ['order', 'Put in order', 'Put the words back in their places'], ['mean', 'Meaning', 'What does it say?'],
  ['talk', 'Who’s talking?', 'Who you are and who you’re with: which pronoun?']];
// Who's talking? (2026-12-17, the user's yes to "you're talking to your boss, or your best friend: which 'you'?") is
// only a chapter's that has such questions (I, you and they): the others fall back to Which word, the choice kept.
const grammarKinds = (ch = grammarChapter()) => GRAMMAR_QUIZ_KINDS.filter(([id]) => id !== 'talk' || ch.talk);
const grammarQuizKind = () => (grammarKinds().some(([id]) => id === getPreferences().grammarQuizKind) ? getPreferences().grammarQuizKind : 'word');
let grammarTimer = 0;
function setGrammarQuizKind(kind) {
  if (kind === grammarQuizKind()) return;
  setPreferences({ grammarQuizKind: kind });
  clearTimeout(grammarTimer);
  stopAudio();
  renderGrammar();
}
function grammarQuestions(ch, kind) {
  if (kind === 'talk') { // none with swearing in it for someone who's hidden Swearing (Settings → Topics)
    const clean = (getSettings().hiddenTopics || []).includes('swearing');
    return (ch.talk || []).map(([who, th, gap, tl, en, why, wrong]) => {
      const { thai, say } = grammarExample(th);
      return { kind, point: 'which', id: `talk ${who}`, who, words: th.split('|'), thai, say, tl, en, gap, options: [gap, ...wrong.map(([w]) => w)], how: Object.fromEntries([[gap, why], ...wrong]) };
    }).filter((q) => !clean || !q.options.some((o) => GRAMMAR_SWEARS.includes(o)) && !q.words.some((w) => GRAMMAR_SWEARS.includes(w)));
  }
  if (kind === 'mean') return ch.means.map(([th, tl, right, wrong, point, why]) => ({ kind, point, id: th, thai: th, say: th, tl, options: [right, ...wrong], why }));
  return ch.lines.filter(([, , gap, , , o = {}]) => (kind === 'word' ? gap !== null : o.order !== false)).map(([th, point, gap, wrong, why, o = {}]) => {
    const ex = grammarExample(th);
    return { kind, point, id: th, words: th.split('|'), thai: ex.thai, say: ex.say, tl: ex.translit, en: grammarEnglish(ex.english), gap, options: [gap, ...wrong], why, orders: [th, ...(o.alts || [])].map((x) => x.split('|')) };
  });
}
// A section's own questions (2026-12-16, the user's "go ahead and improve": a section's Quiz asked the whole
// chapter): its meanings, and its lines, each as Which word or Put in order by turns. With few of them, the lines
// come round again the other way. Eight at most.
function grammarRun(ch, s) {
  const points = new Set([s.id, ...(s.frames || []), ...(s.asks || [])]);
  const of = (kind) => grammarQuestions(ch, kind).filter((q) => points.has(q.point));
  const word = new Map(of('word').map((q) => [q.id, q])), order = new Map(of('order').map((q) => [q.id, q]));
  const first = [], other = [];
  [...new Set([...word.keys(), ...order.keys()])].forEach((id, i) => {
    const both = [word.get(id), order.get(id)];
    if (i % 2) both.reverse();
    const [a, b] = both.filter(Boolean);
    first.push(a);
    if (b) other.push(b);
  });
  const list = shuffled([...of('mean'), ...of('talk'), ...first]); // Who's talking? is the first section's, “Who’s speaking to whom?”
  return [...list, ...(list.length < 4 ? other : [])].slice(0, 8);
}
function startGrammarRun(ch, s) {
  const list = grammarRun(ch, s);
  goGrammarPage('quiz', { chapter: ch.id, run: { section: s, list, total: list.length }, n: 0, right: 0, back: [], q: null });
}
function nextGrammarQuestion() {
  clearTimeout(grammarTimer);
  stopAudio();
  const chapter = grammarChapter().id, kind = grammarQuizKind();
  let quiz = state.grammarQuiz;
  if (quiz?.chapter !== chapter || (!quiz.run && quiz.kind !== kind)) quiz = state.grammarQuiz = { chapter, kind, n: 0, right: 0, bag: [], back: [], q: null };
  if (quiz.run) {
    const next = quiz.run.list.shift();
    if (next) askGrammar(next);
    else { quiz.over = true; renderGrammarQuiz(); }
    return;
  }
  const all = grammarQuestions(grammarChapter(), kind);
  quiz.back.forEach((b) => { b.in -= 1; });
  const due = quiz.back.findIndex((b) => b.in <= 0);
  let q;
  if (due >= 0) {
    const [{ id }] = quiz.back.splice(due, 1);
    q = all.find((x) => x.id === id);
  } else {
    // Each once before any comes round again, and not the one just asked first.
    if (!quiz.bag.length) {
      quiz.bag = shuffled(all.map((x) => x.id));
      if (quiz.bag.length > 1 && quiz.bag[quiz.bag.length - 1] === quiz.q?.id) quiz.bag.unshift(quiz.bag.pop());
    }
    const id = quiz.bag.pop();
    q = all.find((x) => x.id === id);
  }
  askGrammar(q);
}
function askGrammar(q) {
  const quiz = state.grammarQuiz, { kind } = q;
  const tiles = kind === 'order' ? shuffled(q.words.map((_, i) => i)) : null;
  if (tiles && q.orders.some((o) => o.join() === tiles.map((i) => q.words[i]).join())) tiles.push(tiles.shift()); // never already in order
  Object.assign(quiz, { q, done: false, picked: null, ok: null, options: kind === 'order' ? null : shuffled(q.options), tiles, placed: [], marks: null, msg: '', seq: (quiz.seq || 0) + 1 });
  renderGrammarQuiz();
  const url = sampleUrl(q.say, 'th');
  queuePageAudio(url ? [{ url, keep: true }] : []);
}
// Answered, first time right or not: the score, the day's log, and a miss to come back.
function grammarAnswered(ok) {
  const quiz = state.grammarQuiz;
  quiz.ok = ok;
  if (!quiz.q.again) {
    quiz.n += 1;
    if (ok) quiz.right += 1;
  }
  if (!ok && quiz.run) quiz.run.list.push({ ...quiz.q, again: true }); // a section's: again at its end, not counted
  else if (!ok) quiz.back.push({ id: quiz.q.id, in: 4 }); // three others between
  quiz.back = quiz.back.filter((b, i, l) => l.findIndex((x) => x.id === b.id) === i);
  bumpDay('gq', ok); // Progress
  const store = loadStore(); // and by chapter, for Home's panel and Try next (2026-12-16)
  const log = (dayLog(store).gc ||= {});
  log[quiz.chapter] = (log[quiz.chapter] || 0) + 1;
  if (ok) log[`${quiz.chapter}ok`] = (log[`${quiz.chapter}ok`] || 0) + 1;
  saveStore(store);
}
function answerGrammar(i) {
  const quiz = state.grammarQuiz;
  if (!quiz?.options || quiz.done || !quiz.options[i]) return;
  quiz.picked = i;
  quiz.done = true;
  grammarAnswered(quiz.options[i] === quiz.q.options[0]);
  renderGrammarQuiz();
  if (!quiz.ok || !autoNextOn()) return; // Settings' switch, the app's one since 2026-12-20: off, it waits for ›
  const { seq } = quiz;
  grammarTimer = setTimeout(() => {
    if (state.grammarQuiz !== quiz || quiz.seq !== seq || state.view !== 'grammar' || grammarPage() !== 'quiz') return;
    nextGrammarQuestion();
  }, getSettings().learnPauseMs);
}
// Put in order: a tile tapped, from the pool onto the end or back off the line. After a Check, the next tap
// first sends the wrong ones back (as buildTap).
function tapGrammarTile(from, i) {
  const quiz = state.grammarQuiz;
  if (!quiz || quiz.done) return;
  const tile = from === 'placed' ? quiz.placed[i] : i;
  if (quiz.marks) takeBackWrong(quiz);
  if (from === 'placed') quiz.placed = quiz.placed.filter((t) => t !== tile);
  else quiz.placed.push(tile);
  quiz.msg = '';
  renderGrammarQuiz();
}
function takeBackWrong(quiz) {
  quiz.placed = quiz.placed.filter((_, k) => quiz.marks[k]);
  quiz.marks = null;
}
export function dragGrammarTile(tile, at) { // as buildDrag
  const quiz = state.grammarQuiz;
  const placed = quiz?.tiles && !quiz.done && movedTile(quiz.placed, tile, at);
  if (!placed) return;
  Object.assign(quiz, { placed, marks: null, msg: '' });
  renderGrammarQuiz();
}
// After a miss, Try again: the wrong ones back (as buildCheck, 2027-01-01).
function checkGrammarOrder() {
  const quiz = state.grammarQuiz;
  if (!quiz?.tiles || quiz.done || quiz.placed.length < quiz.tiles.length) return;
  if (quiz.marks) {
    takeBackWrong(quiz);
    quiz.msg = '';
    renderGrammarQuiz();
    return;
  }
  const said = quiz.placed.map((t) => quiz.q.words[t]);
  // Against the right order it's nearest to: a time word can go first or last.
  const marks = quiz.q.orders.map((o) => o.map((w, k) => w === said[k])).reduce((a, b) => (b.filter(Boolean).length > a.filter(Boolean).length ? b : a));
  const wrong = marks.filter((m) => !m).length;
  if (wrong) {
    if (quiz.ok === null) quiz.ok = false;
    quiz.marks = marks;
    quiz.msg = `${fmtCount(wrong)} words are out of place. Drag or tap to fix it.`;
    renderGrammarQuiz();
    return;
  }
  quiz.done = true;
  quiz.marks = null;
  grammarAnswered(quiz.ok !== false);
  renderGrammarQuiz();
  speak(quiz.q.say);
}
// A section's quiz has, in place of the three kinds, the way back to it and on to the whole chapter; and an end.
function grammarRunBar(quiz) {
  const bar = popEl('div', 'gr-run');
  const back = Object.assign(popEl('button', 'ghost gr-run-back'), { type: 'button', title: 'Back to the section' });
  back.append(Object.assign(popEl('span', '', '‹'), { ariaHidden: 'true' }), popEl('span', 'gr-run-title', quiz.run.section.title));
  back.addEventListener('click', () => goGrammarPage('learn'));
  const all = Object.assign(popEl('button', 'ghost', 'Whole chapter'), { type: 'button' });
  all.addEventListener('click', () => goGrammarPage('quiz'));
  bar.append(back, popEl('span', 'gr-run-title gr-run-name', quiz.run.section.title), all); // its name alone with ← at the top (html.trail-on)
  return bar;
}
function renderGrammarRunEnd(quiz) {
  const { total, section } = quiz.run;
  const card = popEl('div', 'clf-q gr-q gr-run-end');
  card.append(popEl('p', 'gr-run-score', `${fmtCount(quiz.right)} of ${fmtCount(total)}`),
    popEl('p', 'gr-run-said', quiz.right === total ? 'All right first time.' : 'Right first time, and you’ve been over the rest.'));
  els.grammarQuiz.dataset.kind = 'end';
  const toSection = lessonPractise('Back to the section', () => goGrammarPage('learn'));
  toSection.classList.add('goes-back'); // (app/back-forward.js)
  els.grammarQuiz.replaceChildren(grammarRunBar(quiz), card,
    grammarAids([toSection, lessonPractise('Again', () => startGrammarRun(grammarChapter(), section))]));
}
function renderGrammarQuiz() {
  const quiz = state.grammarQuiz;
  if (quiz.over) { renderGrammarRunEnd(quiz); return; }
  const { q, done } = quiz, { kind } = q;
  const modes = popEl('div', 'segmented tl-modes');
  modes.setAttribute('role', 'radiogroup');
  modes.setAttribute('aria-label', 'What to work out');
  modes.append(...grammarKinds().map(([id, label, title]) => {
    const b = Object.assign(popEl('button', 'seg-btn', label), { type: 'button', title });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === kind));
    b.addEventListener('click', () => setGrammarQuizKind(id));
    return b;
  }));
  const ask = { word: 'Which word fits?', order: 'Put it in order', mean: 'What does it mean?', talk: 'Which one do you say?' }[kind];
  const score = popEl('p', `clf-count gr-score${done ? (quiz.ok ? ' good' : ' bad') : ''}`,
    done ? `${quiz.ok ? '✓ Right' : kind === 'order' ? '✓ There, not first time' : '✗ Not quite'} · ${fmtCount(quiz.right)} of ${fmtCount(quiz.n)}` : `${ask}${quiz.run ? (q.again ? ' · Once more' : ` · ${fmtCount(quiz.n + 1)} of ${fmtCount(quiz.run.total)}`) : ''}`);
  score.setAttribute('role', 'status');

  const card = popEl('div', 'clf-q gr-q');
  card.addEventListener('pointerdown', () => clearTimeout(grammarTimer)); // reading or hearing it: it waits for ›
  const thai = Object.assign(popEl('p', 'gr-q-th'), { lang: 'th' });
  const gapped = kind === 'word' || kind === 'talk';
  if (gapped) {
    // The line as it's written, its spaces too, with the word out; once answered, the word in the accent.
    const at = [];
    for (const w of q.words) { const from = q.thai.indexOf(w, at.length ? at[at.length - 1][1] : 0); at.push([from, from + w.length]); }
    const [a, z] = at[q.words.indexOf(q.gap)];
    thai.append(q.thai.slice(0, a), popEl('span', `sp-gap${done ? ' filled' : ''}`, done ? q.gap : '?'), q.thai.slice(z));
  } else if (kind === 'mean') thai.textContent = q.thai;
  const mid = popEl('div', 'gr-q-mid');
  const slots = kind === 'order' ? popEl('div', 'sp-slots gr-slots') : null;
  const tileOf = (t, className, tap) => {
    const b = Object.assign(popEl('button', `sp-tile${className}`, q.words[t]), { type: 'button', lang: 'th' });
    b.dataset.tile = t;
    b.addEventListener('click', tap);
    return b;
  };
  if (slots) slots.append(...quiz.placed.map((t, k) => Object.assign(tileOf(t, quiz.marks ? (quiz.marks[k] ? ' ok' : ' bad') : done ? ' ok' : '', () => tapGrammarTile('placed', k)), { disabled: done })));
  const en = popEl('p', 'gr-q-en', kind === 'mean' ? (done ? q.options[0] : '') : q.en);
  if (kind === 'order') mid.append(en, slots, Object.assign(popEl('p', 'gr-q-why gr-q-msg', quiz.msg), { role: 'status' }));
  else mid.append(thai, ...(gapped ? [en] : []));
  if (kind === 'talk') mid.prepend(popEl('p', 'gr-q-who', q.who));
  card.append(mid);
  // Put in order's is where its tiles were, over Next, so the card keeps its room for the line.
  const reveal = popEl('div', 'gr-q-reveal');
  const text = popEl('div', 'gr-q-text');
  // Who's talking? says how the one picked would come across, then why the right one is.
  const said = kind === 'talk' ? [...new Set([quiz.options[quiz.picked] || q.gap, q.gap])].map((o) => `${o}: ${q.how[o]}.`) : [q.why];
  text.append(popEl('p', 'gr-q-tr', done || kind === 'mean' ? q.tl : ''), ...said.map((w) => noteText(popEl('p', 'gr-q-why'), done ? w : '')));
  // ▶ once it gives nothing away; › once answered. Their room is kept, so nothing moves.
  const play = grammarSpeaker(q.say, 'Hear it (P)');
  play.disabled = !(done || kind === 'mean');
  const next = Object.assign(popEl('button', 'tl-next'), { type: 'button', disabled: !done, title: 'Next (→)' });
  next.setAttribute('aria-label', 'Next');
  next.append(nextChev());
  next.addEventListener('click', nextGrammarQuestion);
  reveal.append(play, text, ...(kind === 'order' ? [] : [next]));
  if (kind !== 'order') card.append(reveal);

  const foot = popEl('div', kind === 'order' ? 'gr-order' : `learn-pills gr-answers${done ? ' locked' : ''}`);
  if (kind === 'order') {
    const pool = popEl('div', 'sp-pool');
    pool.append(...quiz.tiles.filter((t) => !quiz.placed.includes(t)).map((t) => tileOf(t, '', () => tapGrammarTile('pool', t))));
    const go = Object.assign(popEl('button', 'sp-next', done ? 'Next' : quiz.marks ? 'Try again' : 'Check'), { type: 'button', disabled: !done && quiz.placed.length < quiz.tiles.length });
    go.append(nextChev());
    go.addEventListener('click', done ? nextGrammarQuestion : checkGrammarOrder);
    foot.append(done ? reveal : pool, go);
  } else {
    foot.append(...quiz.options.map((o, i) => {
      const right = o === q.options[0];
      const b = Object.assign(popEl('button', `learn-pill${gapped ? ' thai-pill' : ''}${done ? (right ? ' correct' : i === quiz.picked ? ' wrong' : ' dimmed') : ''}`, o), { type: 'button', title: `${i + 1}` });
      if (gapped) b.lang = 'th';
      b.addEventListener('click', () => answerGrammar(i));
      return b;
    }));
  }
  els.grammarQuiz.dataset.kind = kind;
  els.grammarQuiz.replaceChildren(quiz.run ? grammarRunBar(quiz) : modes, score, card, foot);
}

// The keys: 1–4 an answer, P says it, → (or Enter off a button) the next; Explore, ← → another way.
export function handleGrammarKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT') return;
  const page = grammarPageShown();
  const key = e.key.toLowerCase();
  if (page === 'explore') {
    if (key === 'p') speak(grammarSaid().th);
    else if (key === 'arrowleft' || key === 'arrowright') {
      e.preventDefault();
      const ways = Object.keys(GRAMMAR_WAYS);
      setGrammarSay({ way: ways[(ways.indexOf(state.grammarSay.way) + (key === 'arrowright' ? 1 : -1) + ways.length) % ways.length] });
    }
    return;
  }
  const quiz = state.grammarQuiz;
  if (page !== 'quiz' || !quiz?.q || quiz.over) return;
  if (/^[1-4]$/.test(key)) answerGrammar(+key - 1);
  else if (key === 'p' && (quiz.done || quiz.q.kind === 'mean')) { clearTimeout(grammarTimer); speak(quiz.q.say); }
  else if (key === 'arrowright' || (key === 'enter' && e.target.tagName !== 'BUTTON' && e.target.getAttribute('role') !== 'button')) {
    e.preventDefault();
    if (quiz.done) nextGrammarQuestion();
    else checkGrammarOrder();
  }
}
