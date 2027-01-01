// Classifiers: Learn, Explore, your lists and Quiz.
import { phraseParts, queuePageAudio, sampleUrl, sayingNow, speak, speakAndWait, speakerPress, stopAudio } from './audio.js';
import { fitCardText, toneOfTranslit } from './cards.js';
import { bumpDay } from './day-log.js';
import { vocabIndex } from './known.js';
import {
  buildLesson, leaveLesson, lessonChip, lessonChips, lessonEl, lessonPractise, lessonRow, lessonSub, lessonText, lessonTop, setLessonBack,
} from './lessons.js';
import { folderedRows, inFolderNamed, newListButtons } from './list-folders.js';
import { askListName, listCount, listGone, listNames, listOpened, newListId, openMoveWords, recentFirst, stampList, undoableDelete } from './lists.js';
import { closeMore, sectionEngines, setView } from './nav.js';
import { ofCount, ofTargetName, openMoveItems, openRemoveItems, openSort } from './one-by-one.js';
import { closeDeckPicker, ICON_MOVE, ICON_REMOVE, listRowTools, openDeckPicker } from './picker.js';
import { openGrammar } from './progress.js';
import { deckOfId, reloadFlashcards, renderDeckButton } from './scopes.js';
import { closeSettings, mutedNotice } from './settings.js';
import { els, state } from './state.js';
import { getPreferences, getSettings, loadStore, saveStore, setPreferences } from './store.js';
import { fitPopWord } from './tone-view.js';
import {
  confirmDialog, fmtCount, lineIcon, PAGE_ICONS, plural, popEl, readAllIcon, SCROLL_BEHAVIOR, shuffled, speakerIcon, toast, wait,
} from './ui.js';
import { popEnter, popFrom, popSay, showWordModal, showWordPop } from './word-dialog.js';
import { COL_META, wordlistColumns } from './wordlist.js';

// ---------- Classifiers (2026-11-29) ----------
// The user's calls, 2026-11-29: a classifier section "of its own, not something bolted on top of
// existing sections", with flashcards ("flashcards would be a good way to learn these too"), the
// everyday set first. List | Flashcards | Quiz (prefs.clfPage), beside the topic button, which picks
// the set: Everyday (tier 1) or More classifiers (tier 2) (prefs.clfSet; the user's call, the same day:
// "a category picker… with small List | Flashcards | Quiz next to it, more like the Words/Phrases/
// Stories/Alphabet sections"; it was Explore | Cards | Quiz over Everyday | All). Its data is data/classifiers.json
// (tools/classifiers.py, from tools/specs/classifiers-*.json): each classifier, what it counts, its
// tier (1 everyday, 2 the next), and its nouns, each with a counted phrase (รถสามคัน, recorded) and any
// alternative (ช้อน: คัน, casually อัน). All three pages show the set chosen; List's search finds any noun.
// - Flashcards: the Flashcards page with the set's classifiers as cards (OWN_SECTIONS, clfFlashScope):
//   Words' Grammar → Classifiers cards, their progress shared; every mode and direction; a card's back
//   has its first three examples (cardNote). It had a page of its own for its first hours (a noun a
//   card, graded Again / Hard / Easy, store.clfCards), gone with the user's call: "the same layout and
//   features as Alphabet/Words/Phrases".
// - Quiz: "three cars", รถสาม…, four classifiers (the right one, three others from the scope, never the
//   noun's alternative); the phrase said and shown, then the next, as Time's Quiz. A miss comes back 3
//   questions later.
export let clfData = null;  // { classifiers } once fetched (loadClf)
let clfLoad = null;
export const clfPage = () => (['learn', 'flashcards', 'quiz'].includes(getPreferences().clfPage) ? getPreferences().clfPage : 'list'); // flashcards: the Flashcards page (goClfPage)
// The set: 'everyday' (tier 1), 'more' (tier 2), or one of your lists, 'list:' + its id. For an hour it
// could be one classifier ('clf:' + its Thai), each a row under its set in the picker; the user's call,
// the same day: "People should not be a subsection in the picker as teacher etc. is not a different
// classifier… When we add more classifiers later, maybe we can have subsections then".
// The sets (2026-11-29, the user's call, with the list grown to 80: "organise into categories for the
// picker"): Everyday (tier 1, the 16 most used, across the categories), then a category each ('cat:' +
// its id; data/classifiers.json's `categories`, every classifier in one). 'more' (tier 2) went with them.
export const CLF_EVERYDAY = 'everyday';
const clfCategory = (set) => clfData?.categories.find((k) => `cat:${k.id}` === set) || null;
export const clfSet = () => {
  const set = getPreferences().clfSet;
  if (set === CLF_EVERYDAY) return set;
  if (set?.startsWith('cat:') && (!clfData || clfCategory(set))) return set;
  if (set?.startsWith('list:') && clfListById(set.slice(5))) return set; // one of your lists
  return CLF_EVERYDAY;
};
export const clfSetLabel = (set) => {
  if (set === CLF_EVERYDAY) return 'Everyday';
  if (set.startsWith('cat:')) return clfCategory(set)?.label || 'Classifiers';
  return clfListById(set.slice(5))?.name || CLF_DEFAULT_LIST;
};

export function loadClf() {
  clfLoad ||= fetch('data/classifiers.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`classifiers.json: ${res.status}`))))
    .then((data) => {
      clfData = data;
      for (const c of data.classifiers) for (const n of [...c.nouns, ...(c.more || [])]) n.clf = c; // each noun's classifier; `more`: the word dialog's (2026-12-02)
      // Each counted phrase's words, for saying it from their clips (speakAndWait, 2026-12-02).
      const between = (n, head, tail) => n.phrase.slice(head.length, n.phrase.length - tail.length);
      for (const c of data.classifiers) for (const n of [...c.nouns, ...(c.more || [])]) phraseParts.set(n.phrase, [n.thai, between(n, n.thai, c.thai), c.thai]);
      for (const n of data.plain || []) phraseParts.set(n.phrase, [n.thai, between(n, n.thai, n.clf), n.clf]);
      for (const n of data.self || []) phraseParts.set(n.phrase, [between(n, '', n.thai), n.thai]);
    })
    .catch(() => { clfLoad = null; });
  return clfLoad;
}

// A set's classifiers (a list's newest added first), and their nouns, which Flashcards and Quiz go over.
const clfOfSet = (set = clfSet()) => (set.startsWith('list:') ? clfListClfs(clfListById(set.slice(5)))
  : clfData.classifiers.filter((c) => set === 'all' || (set === CLF_EVERYDAY ? c.tier === 1 : `cat:${c.category}` === set)));
const clfNouns = (set = clfSet()) => clfOfSet(set).flatMap((c) => c.nouns);

// Flashcards' scope on Classifiers (flashScope): the set's classifiers as their cards in Words' Grammar →
// Classifiers topics (each classifier's `card`, tools/classifiers.py), so progress is theirs, shared.
export function clfFlashScope(set = clfSet()) {
  const cards = clfData ? clfOfSet(set).map((c) => state.cardIndex.get(c.card)?.card).filter(Boolean) : [];
  return { id: `clf:${set}`, kind: 'clf', label: clfData ? clfSetLabel(set) : 'Classifiers', cards, deckOf: new Map() };
}

// Its switch, List | Flashcards | Quiz: Flashcards is the Flashcards page with Classifiers' cards
// (setView('flashcards', { section: 'classifiers' })), as the Alphabet's is; List and Quiz are its page.
const clfOnCards = () => state.view === 'flashcards' && state.section === 'classifiers';
export function paintClfSwitch() {
  const page = clfOnCards() ? 'flashcards' : clfPage() === 'flashcards' ? 'list' : clfPage();
  els.clfPageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.clfPage === page)));
}
export async function goClfPage(page) {
  const wasLearn = state.view === 'classifiers' && clfPage() === 'learn';
  if (page !== 'learn') leaveLesson();
  setPreferences({ clfPage: page });
  stopReadAllClf();
  if (page === 'flashcards') {
    if (!clfData) await loadClf();
    if (!clfOnCards()) setView('flashcards', { section: 'classifiers' });
  } else if (state.view !== 'classifiers') setView('classifiers');
  else {
    stopAudio();
    renderClf();
  }
  paintClfSwitch();
  if (page === 'learn') window.scrollTo(0, lessonTop()); // where it was left, as Tones'
  else if (wasLearn) window.scrollTo(0, 0); // off a long lesson: the page's top
}

// A Thai word's card, for its dialog (every classifier and noun has one: tools/classifiers.py).
const clfCard = (thai) => vocabIndex().get(thai)?.cards[0]?.card || null;

export function renderClf() {
  if (!clfData) {
    els.clfList.replaceChildren(Object.assign(document.createElement('p'), { className: 'clf-empty', textContent: 'Loading…' }));
    loadClf().then(() => {
      if (state.view !== 'classifiers' || !clfData) return;
      renderDeckButton(); // a list's name, now its classifiers can be read
      renderClf();
    });
    return;
  }
  const page = clfPage();
  if (page === 'flashcards') { // its Flashcards are the Flashcards page's (from Home or More, the page last on)
    goClfPage('flashcards');
    return;
  }
  paintClfSwitch();
  els.clfLearn.hidden = page !== 'learn';
  els.clfExplore.hidden = page !== 'list';
  els.clfQuiz.hidden = page !== 'quiz';
  els.stage.classList.toggle('clf-learning', page === 'learn'); // its set button goes: nothing to choose (styles.css)
  if (page === 'learn') renderClfLearn();
  else if (page === 'list') renderClfExplore();
  else if (!state.clfQuiz || state.clfQuiz.scope !== clfSet() || state.clfQuiz.picked !== null) nextClfQuestion();
  else renderClfQuiz();
}

// ---------- Classifiers' Learn (2026-12-20) ----------
// The user, of the topics' intros: "add Classifiers → Learn and move that across". Twelve Grammar → Classifiers
// topics each opened with a paragraph of rules of thumb; they're one lesson here (buildLesson, as Tones'), and the
// topics are plain lists (with a button to it till 2026-12-21). The text is this page's own. Every
// example is a counted phrase of data/classifiers.json, said from its words' clips as the List's are, and every Thai
// word in the text a classifier's card. A section ends on where it's practised: a set's List or Quiz.
function renderClfLearn() {
  const text = lessonText, sub = lessonSub;
  const phrases = new Map();
  for (const c of clfData.classifiers) for (const n of [...c.nouns, ...(c.more || [])]) phrases.set(n.phrase, n);
  for (const n of clfData.self || []) phrases.set(n.phrase, n);
  const chip = (n) => {
    if (!n) return null;
    const b = lessonChip({ thai: n.phrase, translit: n.phraseTranslit, english: n.phraseEnglish }, n.phraseEnglish);
    // Each syllable in its own tone's colour: a phrase has several, and lessonChip gives a word one.
    const tl = b.children[1];
    tl.className = '';
    tl.replaceChildren(...n.phraseTranslit.split(/([ -])/).map((w, i) => (i % 2 ? w : lessonEl('span', `tone-${toneOfTranslit(w)}`, w))));
    return b;
  };
  const ex = (...list) => lessonChips(list.map((p) => chip(phrases.get(p))));
  const set = (page, id) => (id === CLF_EVERYDAY || clfCategory(id) ? lessonPractise(`${page === 'quiz' ? 'Quiz' : 'List'}: ${clfSetLabel(id)}`, () => { applyClfSet(id); goClfPage(page); }) : null);
  const each = deckOfId('classifiers-patterns')?.cards.find((c) => c.thai === 'ลูกละยี่สิบบาท');
  buildLesson(els.clfLearn, [
    ['count', 'Counting takes a classifier', [
      text('To count anything, Thai says the thing, the number, and then a word for what kind of thing it is. English does this now and then, as in two sheets of paper. Thai does it every time.'),
      ex('แมวสามตัว', 'รถสามคัน', 'ครูสามคน'),
      text('The classifier stays when you point or ask: this one, which one, how many, each. Grammar has those patterns.'),
      lessonRow(lessonPractise('Grammar: Whose and which one', () => { leaveLesson(); setLessonBack({ page: 'grammar', to: null, open: new Map([['grammar-which', 'count']]), left: null }); openGrammar('which', 'learn'); }), set('list', CLF_EVERYDAY)),
    ]],
    ['everyday', 'The everyday ones', [
      text('A handful do most of the work, and each goes by what the thing is like. คน is for people.'),
      ex('ครูสามคน', 'เพื่อนห้าคน'),
      text('ตัว is for anything with a body or legs: animals, and so clothes, tables and chairs too.'),
      ex('หมาสองตัว', 'เสื้อสามตัว', 'โต๊ะสองตัว'),
      text('ใบ is for flat or hollow things: leaves, tickets, bags, hats, plates.'),
      ex('ตั๋วสี่ใบ', 'กระเป๋าสองใบ', 'จานหกใบ'),
      text('เล่ม is for books and knives. คัน is for things with a handle: cars, bicycles, umbrellas, spoons.'),
      ex('หนังสือห้าเล่ม', 'มีดสองเล่ม', 'จักรยานสองคัน', 'ร่มสองคัน'),
      text('ลูก is for round things, หลัง for houses, and ลำ for boats and planes.'),
      ex('ส้มห้าลูก', 'บ้านสามหลัง', 'เรือสามลำ'),
      text('อัน is for small things, and the one to reach for when you don’t know. People will understand.'),
      ex('ไม้บรรทัดสองอัน'),
      lessonRow(set('quiz', CLF_EVERYDAY), set('list', CLF_EVERYDAY)),
    ]],
    ['container', 'Containers and measures', [
      text('A drink or a dish is counted by what it comes in, so the container is the classifier.'),
      ex('กาแฟสองแก้ว', 'น้ำสามขวด', 'ข้าวผัดสองจาน'),
      text('Anything sold packed goes the same way: ถุง, กล่อง, กระป๋อง.'),
      ex('ขนมสองถุง', 'นมสองกล่อง', 'เบียร์หกกระป๋อง'),
      text('A unit of measure stands where the classifier does. ขีด is 100 grams.'),
      ex('ข้าวสารสองกิโล', 'หมูสองขีด'),
      ...(each ? [text('At a market the price follows the classifier, with ละ for “each”:'), lessonChips([lessonChip(each, each.english)])] : []),
      text('Land keeps its old measures: one ไร่ is four งาน, or 1,600 square metres. Rice is sold by the กระสอบ and the ถัง.'),
      ex('ที่ดินห้าไร่', 'ข้าวสารสองกระสอบ'),
      lessonRow(set('quiz', 'cat:food'), set('quiz', 'cat:packs'), set('list', 'cat:measures')),
    ]],
    ['self', 'Nouns that count themselves', [
      text('Some nouns are their own classifier: the number goes in front, and nothing follows.'),
      ex('ห้าคน', 'เจ็ดห้อง', 'แปดประเทศ', 'หกภาษา'),
      text('A longer noun is often counted by its own first word. A flower shop is a ร้าน, and a sales department a ฝ่าย.'),
      ex('ร้านดอกไม้สองร้าน', 'ฝ่ายขายสองฝ่าย', 'ห้องนอนสามห้อง', 'เพลงสามเพลง'),
      text('Much of school and office Thai counts this way.'),
      ex('ระบบนิเวศสามระบบ', 'วาระการประชุมห้าวาระ'),
    ]],
    ['kinds', 'Kinds, shapes and uses', [
      text('อย่าง counts kinds of a thing, not the things. แบบ is for styles, and ชนิด for species.'),
      ex('ผลไม้สามอย่าง', 'เสื้อสามแบบ', 'นกสิบชนิด'),
      text('Elsewhere the shape or the use picks the word. A skewer of satay is a ไม้, a vaccine dose a เข็ม, and a wall a ด้าน.'),
      ex('สะเต๊ะสิบไม้', 'วัคซีนสองเข็ม', 'กำแพงสี่ด้าน'),
      lessonRow(set('quiz', 'cat:kinds'), set('quiz', 'cat:shapes')),
    ]],
    ['respect', 'Respect and formal writing', [
      text('Respect shows in the classifier. ท่าน is for guests and elders, รูป for monks, and องค์ for kings, gods and Buddha images.'),
      ex('แขกสามท่าน', 'พระเก้ารูป', 'พระพุทธรูปสามองค์'),
      text('The royal, temple and formal ones are read and heard more than said: in ceremonies, the news, documents and bills. In everyday speech most give way to a common one, as ประการ does to ข้อ.'),
      ex('เหตุผลสามประการ', 'กฎสามข้อ'),
      lessonRow(set('list', 'cat:royal'), set('list', 'cat:formal'), set('quiz', 'cat:people')),
    ]],
  ], 'classifiers');
}

export const clfEl = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
export const clfThai = (tag, className, text) => Object.assign(clfEl(tag, className, text), { lang: 'th' });

// A word that opens its dialog (its tones, its stories…).
function clfWord(thai, className) {
  const w = clfThai('span', `${className} clf-tap`, thai);
  const card = clfCard(thai);
  if (!card) return w;
  w.tabIndex = 0;
  w.setAttribute('role', 'button');
  w.title = `Open ${thai}`;
  const open = (e) => {
    e.preventDefault();
    e.stopPropagation();
    showWordPop(w, card);
  };
  w.addEventListener('click', open);
  w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
  return w;
}

export function clfPlay(text, label) {
  const b = clfEl('button', 'row-speak reader-play clf-play');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.dataset.say = text;
  b.append(speakerIcon());
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    speakerPress(b, text);
  });
  return b;
}

// A noun's row: its Thai (opens it) and English, then the counted phrase with ▶ and its
// transliteration; an alternative or note under it.
function clfNounRow(n) {
  const row = clfEl('div', 'clf-noun');
  const head = clfEl('div', 'clf-noun-head');
  head.append(clfWord(n.thai, 'clf-noun-th'), clfEl('span', 'clf-noun-en', n.english));
  const say = clfEl('div', 'clf-noun-say');
  const ph = clfEl('div', 'clf-phrase');
  ph.append(clfThai('span', 'clf-phrase-th', n.phrase), clfEl('span', 'clf-phrase-tr', n.phraseTranslit));
  say.append(ph, clfPlay(n.phrase, `Play ${n.phrase}`)); // no bookmark: a list holds classifiers (the user's call, 2026-11-29)
  row.append(head, say);
  const extra = clfExtra(n);
  if (extra) row.append(extra);
  return row;
}

// A classifier's row on List, a table row as Words' (wordRow; 2026-11-29, the user's call: "make the
// list page a table more like the words/phrases/stories sections, rather than separate items"; it was a
// card a classifier): its Thai, translit and what it counts, in Settings' "Show first" order, each
// opening its dialog (showClfPop; the Thai a tab stop); then its bookmark (only a classifier has one,
// not its nouns: the user's call, the same day) and ▶.
function clfRow(c, cols) {
  const tr = document.createElement('tr');
  tr.dataset.thai = c.thai; // a list's: faded when taken out (clfListsChanged)
  if (state.clfReading.thai === c.thai) tr.classList.add('now-playing');
  const text = { thai: c.thai, translit: c.translit, english: c.counts };
  for (const key of cols) {
    const td = clfEl('td', COL_META[key].cls, text[key]);
    if (key === 'thai') {
      td.lang = 'th';
      td.tabIndex = 0;
      td.setAttribute('role', 'button');
      td.title = 'Show the classifier';
      td.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showClfPop(td, c); } });
    } else td.classList.add('opens-word');
    td.addEventListener('click', () => showClfPop(td, c));
    tr.append(td);
  }
  const audio = clfEl('td', 'col-audio');
  const play = clfPlay(c.thai, `Play ${c.thai}`);
  play.className = 'row-speak' + (sayingNow(c.thai) ? ' playing' : '');
  audio.append(clfSaveButton(c), play);
  tr.append(audio);
  return tr;
}

// A classifier's dialog, in the word dialog's frame (as a story's is): its translit and what it
// counts in the head; the classifier large, its bookmark, ▶ and a link to the word itself (คน, a
// person); then its examples, each noun's row (the noun opens its word, ‹ back here) with its
// counted phrase, ▶, alternative and note.
export function showClfPop(anchor, c) {
  popSay(c.thai);
  popFrom(anchor);
  els.wordModalTr.textContent = c.translit;
  els.wordModalEn.textContent = `classifier: ${c.counts}`;
  const big = popEl('div', 'pop-word', c.thai);
  big.lang = 'th';
  const box = popEl('div', 'word-box');
  box.append(big);
  const actions = popEl('div', 'pop-actions');
  const play = clfPlay(c.thai, `Play ${c.thai}`);
  play.className = 'row-speak' + (sayingNow(c.thai) ? ' playing' : '');
  actions.append(clfSaveButton(c), play);
  const card = clfCard(c.thai);
  const parts = [box, actions];
  if (card) { // the word itself (คน "person"), in its own dialog, ‹ back here
    const word = popEl('div', 'pop-topics');
    word.append(popEl('div', 'tones-head', 'The word'));
    const b = popEl('button', 'ctx-from');
    b.type = 'button';
    b.append(`${c.thai}: ${card.english}`, lineIcon('arrow-icon', '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4'));
    b.addEventListener('click', () => showWordPop(b, card));
    word.append(b);
    parts.push(word);
  }
  const ex = popEl('div', 'pop-topics clf-pop-examples');
  ex.append(popEl('div', 'tones-head', c.nouns.length === 1 ? 'Example' : 'Examples'), ...c.nouns.map((n) => clfNounRow(n)));
  parts.push(ex);
  popEnter(() => showClfPop(anchor, c), { home: true }); // a word opened from it closes back to it (2026-11-29)
  els.wordModalBody.replaceChildren(...parts);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  fitPopWord(big);
  preloadClf(c.nouns.map((n) => n.phrase));
}

// Clips fetched ahead (a page's audio, queuePageAudio): List's classifiers, a dialog's examples, a question.
export function preloadClf(texts) {
  if (getSettings().audioSource !== 'samples') return;
  const words = [...new Set(texts.flatMap((t) => phraseParts.get(t) || [t]))]; // a phrase is said from its words' clips
  queuePageAudio(words.map((t) => ({ url: sampleUrl(t, 'th'), keep: true })).filter((e) => e.url));
}

// A classifier named on a card or in the Quiz: it opens its dialog.
export function clfLink(c, className) {
  const w = clfThai('span', `${className} clf-tap`, c.thai);
  w.tabIndex = 0;
  w.setAttribute('role', 'button');
  w.title = `Open ${c.thai}`;
  const open = (e) => {
    e.preventDefault();
    e.stopPropagation();
    showClfPop(w, c);
  };
  w.addEventListener('click', open);
  w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
  return w;
}

// "Also อัน: common in casual speech." and/or a note.
function clfExtra(n) {
  if (!n.alt && !n.note) return null;
  const p = clfEl('p', 'clf-extra');
  if (n.alt) {
    p.append('Also ', clfWord(n.alt, 'clf-alt'));
    if (!n.note) p.append('.');
  }
  if (n.note) p.append(n.alt ? `: ${n.note.replace(/^./, (c) => c.toLowerCase())}` : n.note);
  return p;
}

// List: the set's (or list's) classifiers, a row each (clfRow), under its name; over it, the set's or
// list's buttons (clfActions). Its search went (2026-11-29, the user's call: "keep it in the picker only").
function renderClfExplore() {
  const set = clfSet();
  els.clfTitle.textContent = clfSetLabel(set); // "Everyday", a list's name (2026-11-29, the user's call)
  const cs = clfOfSet(set);
  els.clfActions.replaceChildren(clfActions(set, cs));
  // A table as Words' List (wordtable): its head, then a row a classifier.
  const cols = wordlistColumns();
  const table = clfEl('table', 'wordtable clf-table');
  const head = document.createElement('tr');
  for (const key of cols) head.append(clfEl('th', '', key === 'english' ? 'Counts' : COL_META[key].label));
  const audioTh = document.createElement('th');
  audioTh.setAttribute('aria-label', 'Audio');
  head.append(audioTh);
  table.createTHead().append(head);
  const body = table.createTBody();
  if (cs.length) body.append(...cs.map((c) => clfRow(c, cols)));
  else {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td class="empty" colspan="4"></td>';
    tr.firstChild.textContent = `Nothing in '${clfSetLabel(set)}' yet. Add classifiers from a set, or with a classifier's bookmark.`;
    body.append(tr);
  }
  els.clfList.replaceChildren(table);
  preloadClf(cs.map((c) => c.thai));
}

// ---- Your classifier lists (2026-11-29) ----
// The user's call: "a My Classifiers part in the classifiers picker - it should behave like Words/
// Phrases/Stories, with add all, select into functionality etc." As story lists are:
// store.clfLists, [{ id, name, clfs: [classifier Thai…] }], in the order added (shown newest first); a
// classifier's bookmark adds to the target (prefs.clfTargetId: the list last picked or made, or chosen
// with "Add new classifiers there too"), My classifiers made with none yet. A list is a set: 'list:' +
// its id. It held nouns for an hour (the user's call, the same day: "only the classifier item itself…
// should be bookmarkable, not teacher etc.").
export const CLF_DEFAULT_LIST = 'My classifiers';
const getClfLists = () => (loadStore().clfLists || []).map((l) => Object.assign(l, { clfs: l.clfs || [] })); // the noun lists of an hour before: empty
export const clfListById = (id) => getClfLists().find((l) => l.id === id) || null;
export function clfTarget() {
  const lists = getClfLists();
  return lists.find((l) => l.id === getPreferences().clfTargetId) || lists[0] || null;
}
export const setClfTarget = (id) => setPreferences({ clfTargetId: id });

export function createClfList(name, { target = true } = {}) {
  const store = loadStore();
  const list = { id: newListId(), name, clfs: [], changed: Date.now() };
  (store.clfLists ||= []).push(list);
  saveStore(store);
  if (target) setClfTarget(list.id);
  return list;
}

export function changeClfList(id, change) {
  const store = loadStore();
  const list = (store.clfLists ||= []).find((l) => l.id === id);
  if (!list) return null;
  list.clfs ||= [];
  const before = [...list.clfs];
  const name = list.name;
  change(list);
  stampList(list, 'clfs', before, name);
  saveStore(store);
  clfListsChanged();
  return list;
}

export const CLF_LISTS = {
  lists: () => recentFirst(getClfLists()), change: changeClfList, create: createClfList, setTarget: setClfTarget,
  key: 'clfs', one: 'classifier', many: 'classifiers', of: 'clfs', also: 'Add new classifiers there too',
};

// A list's classifiers, newest added first, those still in the data.
export const clfByThai = (thai) => clfData.classifiers.find((c) => c.thai === thai) || null;
export const clfListClfs = (l) => (l ? [...l.clfs].reverse().map(clfByThai).filter(Boolean) : []);

// After a change: the bookmarks repainted, the button's name; on the list shown, a classifier taken out
// stays, faded, to add again (as a story's does on Read).
function clfListsChanged() {
  document.querySelectorAll('.clf-save').forEach((b) => b.paint?.());
  if (clfSet().startsWith('list:') && state.section !== 'classifiers') delete sectionEngines.classifiers; // its cards, again
  if (state.view !== 'classifiers') return;
  renderDeckButton();
  const set = clfSet();
  if (!set.startsWith('list:')) return;
  const list = clfListById(set.slice(5));
  els.clfList.querySelectorAll('tr[data-thai]').forEach((r) => r.classList.toggle('row-removed', !!list && !list.clfs.includes(r.dataset.thai))); // as Words' (.row-removed)
}

// A classifier's bookmark, as a story's (storySaveButton): filled in the target list; a dot in another.
function clfSaveButton(c) {
  const b = document.createElement('button');
  b.type = 'button';
  b.append(lineIcon('bookmark-icon', '0 0 24 24', PAGE_ICONS.mylist));
  b.paint = () => {
    const target = clfTarget();
    const saved = !!target?.clfs.includes(c.thai);
    const others = saved ? [] : getClfLists().filter((l) => l.clfs.includes(c.thai));
    b.className = 'story-save clf-save' + (saved ? ' saved' : others.length ? ' elsewhere' : '');
    b.title = saved ? `Remove ${c.thai} from '${target.name}'`
      : `Add ${c.thai} to '${target?.name || CLF_DEFAULT_LIST}'` + (others.length ? ` (it's in ${listNames(others)})` : '');
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(saved));
  };
  b.paint();
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleClfSaved(c, !clfTarget()?.clfs.includes(c.thai));
  });
  return b;
}

export function toggleClfSaved(c, on) {
  const list = clfTarget() || createClfList(CLF_DEFAULT_LIST);
  changeClfList(list.id, (l) => {
    if (on && !l.clfs.includes(c.thai)) l.clfs.push(c.thai);
    if (!on) l.clfs = l.clfs.filter((x) => x !== c.thai);
  });
  if (on && clfSet() === `list:${list.id}`) toast(`✓ Re-added ${c.thai} to '${list.name}'`, { tone: 'good' });
  else if (on) toast(`✓ Added ${c.thai} to '${list.name}'`, { tone: 'good', action: { label: 'Change', fn: () => openMoveWords([c.thai], c.thai, list.id, CLF_LISTS) } });
  else toast(`Removed ${c.thai} from '${list.name}'`, { action: { label: 'Move', fn: () => openMoveWords([c.thai], c.thai, null, CLF_LISTS) } });
}

async function renameClfList(id) {
  const list = clfListById(id);
  if (!list) return;
  const name = await askListName('Rename list', list.name);
  if (!name || name === list.name) return;
  changeClfList(id, (l) => { l.name = name; });
  if (state.view === 'classifiers') renderClf();
}

async function deleteClfList(id, { ask = true } = {}) {
  const list = clfListById(id);
  if (!list) return;
  const n = list.clfs.length;
  const ok = !ask || await confirmDialog({
    title: `Delete '${list.name}'?`,
    message: n ? `Its ${plural(n, 'classifier')} stay in their sets, and your progress on them is kept.` : 'It has no classifiers.',
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  const deleted = undoableDelete('clfLists', id, 'clfTargetId');
  const showing = getPreferences().clfSet === `list:${id}`;
  const store = loadStore();
  store.clfLists = (store.clfLists || []).filter((l) => l.id !== id);
  listGone(store, id);
  saveStore(store);
  if (getPreferences().clfTargetId === id) setClfTarget(recentFirst(store.clfLists)[0]?.id || null);
  if (showing) applyClfSet('everyday'); // showing it: Everyday
  clfListsChanged();
  if (state.view === 'classifiers') renderClf();
  deleted(() => {
    if (showing) applyClfSet(`list:${id}`);
    clfListsChanged();
    if (state.view === 'classifiers') renderClf();
  });
}

// The picker's My Classifiers (renderDeckPicker, pane 'mine'): your lists, a row each with Rename and
// Delete; ＋ New list over them. Adding to a list (state.addTo) leaves it out, without tools.
export function renderClfListsPane() {
  const q = state.pickerFilter.trim().toLowerCase();
  const adding = !!state.addTo;
  const lists = recentFirst(getClfLists()).filter((l) => (!adding || l.id !== state.addTo)
    && (!q || l.name.toLowerCase().includes(q) || inFolderNamed(l, 'clfs', q) || clfListClfs(l).some((c) => clfMatches(c, q))));
  const set = clfSet();
  const rows = folderedRows(lists, 'clfs', (l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'deck-row list-row' + (!adding && set === `list:${l.id}` ? ' current' : '');
    b.innerHTML = '<span class="deck-row-main"><span class="deck-row-name"></span></span>';
    b.querySelector('.deck-row-name').textContent = l.name;
    b.firstElementChild.append(listCount(clfListClfs(l).length));
    b.addEventListener('click', () => pickClfSet(`list:${l.id}`));
    return adding ? b : listRowTools(b, l.name, () => renameClfList(l.id), (o) => deleteClfList(l.id, o), { l, of: 'clfs' });
  }, q);
  if (!lists.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = q ? `No list matches "${state.pickerFilter.trim()}".` : adding ? 'No other lists yet.'
      : 'No lists yet. Make one, then add classifiers to it from a set, or with a classifier\'s bookmark.';
    rows.push(empty);
  }
  if (!adding) {
    rows.unshift(newListButtons('clfs', async () => {
      const name = await askListName('New list', '', 'Make list');
      if (!name) return;
      pickClfSet(`list:${createClfList(name).id}`);
      if (clfPage() !== 'list') { // on its List, to add classifiers to it
        setPreferences({ clfPage: 'list' });
        renderClf();
      }
    }));
  }
  els.deckPickerTree.replaceChildren(...rows);
}

// A set's buttons over its List, as a Stories topic's (storyTopicActions): Select into list and Add
// all to list, or with all of them in your list "All in list", which takes them out. A list's: Add
// classifiers (the picker, to choose a set or another list, then One by one into it), then with
// classifiers in it Move items and Remove items.
function clfActions(set, nouns) {
  // A set's buttons as a topic's (Read all across under the two adds on a phone); a list's as a story
  // list's (Add classifiers, Read all, Move items, Remove items: two by two).
  const box = popEl('div', set.startsWith('list:') ? 'list-actions clf-actions' : 'list-actions topic-actions clf-actions');
  const button = (label, icon, title, fn, cls = '') => {
    const b = popEl('button', `ghost ${cls}`.trim());
    if (icon) b.append(typeof icon === 'string' ? lineIcon('page-icon list-action-icon', '0 0 24 24', icon) : icon);
    b.append(label);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  const mark = (filled = false) => lineIcon('page-icon list-action-icon' + (filled ? ' filled' : ''), '0 0 24 24', PAGE_ICONS.mylist);
  // Read all (2026-11-29, the user's request), last, as on a word list: each classifier in turn.
  const readAll = () => {
    const b = button(state.clfReading.active ? '■ Stop' : 'Read all', state.clfReading.active ? null : readAllIcon(),
      'Read every classifier here, with its examples, one after another', () => (state.clfReading.active ? stopReadAllClf() : readAllClf(nouns)), 'clf-read-all');
    b.classList.toggle('playing', state.clfReading.active);
    return b;
  };
  if (set.startsWith('list:')) {
    const id = set.slice(5);
    box.append(button('Add classifiers', mark(), 'Choose a set or list, then add its classifiers one by one', () => {
      setClfTarget(id);
      openDeckPicker({ clf: true, addTo: id });
    }));
    if (nouns.length) box.append(readAll(), button('Move items', ICON_MOVE, 'Move classifiers to another list, one by one', () => openMoveItems('clf', id)),
      button('Remove items', ICON_REMOVE, 'Take classifiers out of the list, one by one', () => openRemoveItems('clf', id)));
    else box.classList.add('only-add');
    return box;
  }
  const target = clfTarget();
  const have = new Set(target?.clfs || []);
  const out = nouns.filter((n) => !have.has(n.thai));
  if (target && !out.length) {
    box.append(button('All in list', mark(true), `Remove them all from '${target.name}'`, () => removeAllClf(nouns)), readAll());
    return box;
  }
  box.append(button('Select into list', mark(), `Go through them one by one, adding the ones you want to '${ofTargetName('clf')}'`, () => {
    const now = new Set(clfTarget()?.clfs || []);
    openSort('clf', nouns.filter((n) => !now.has(n.thai)).map((n) => ({ clf: n })), { intoTarget: true });
  }), button('Add all to list', mark(), `Add all to '${ofTargetName('clf')}'`, () => addAllClf(nouns)), readAll());
  return box;
}

// Read all, as a word list's (startReadAloud): each classifier lit and said (Settings → List's
// repeats, its English after if that's on, its pause after), then its examples' counted phrases.
// The button is ■ Stop meanwhile; leaving the page, its List or the set stops it.
async function readAllClf(clfs) {
  if (state.clfReading.active || mutedNotice() || !clfs.length) return;
  const r = state.clfReading;
  r.active = true;
  const token = ++r.token;
  const live = () => token === r.token;
  try {
    for (const c of clfs) {
      if (!live()) return;
      r.thai = c.thai;
      renderClfExplore();
      els.clfList.querySelector('tr.now-playing')?.scrollIntoView({ block: 'nearest', behavior: SCROLL_BEHAVIOR() });
      const s = getSettings();
      for (let i = 0; i < s.readRepeats; i++) {
        await speakAndWait(c.thai, 'th');
        if (!live()) return;
        if (s.readSpeakEnglish) {
          await speakAndWait(c.counts, 'en');
          if (!live()) return;
        }
        if (i < s.readRepeats - 1) await wait((s.readPauseSec * 1000) / 2);
      }
      for (const n of c.nouns) {
        if (!live()) return;
        await wait((s.readPauseSec * 1000) / 2);
        if (!live()) return;
        await speakAndWait(n.phrase, 'th');
      }
      if (!live()) return;
      await wait(s.readPauseSec * 1000);
    }
  } finally {
    if (live()) stopReadAllClf();
  }
}

export function stopReadAllClf() {
  const r = state.clfReading;
  if (!r.active) return;
  r.active = false;
  r.token += 1;
  r.thai = null;
  stopAudio();
  if (state.view === 'classifiers' && clfPage() === 'list') renderClfExplore();
}

async function addAllClf(nouns) {
  const outOf = () => { const have = new Set(clfTarget()?.clfs || []); return nouns.filter((n) => !have.has(n.thai)); };
  const ok = await confirmDialog({
    change: { kind: 'clf', text: () => {
      const to = ofTargetName('clf');
      const n = outOf().length;
      return { title: `Add all to '${to}'?`, message: n ? `Add ${n === 1 ? 'this classifier' : `these ${fmtCount(n)} classifiers`} to '${to}'?` : `They're all in '${to}' already.`, confirmLabel: n ? `Add ${fmtCount(n)}` : 'OK' };
    } },
  });
  if (!ok) return;
  const out = outOf();
  if (!out.length) return;
  const list = clfTarget() || createClfList(CLF_DEFAULT_LIST);
  changeClfList(list.id, (l) => { l.clfs.push(...out.map((c) => c.thai).filter((t) => !l.clfs.includes(t))); });
  toast(`✓ ${ofCount('clf', out.length)} added to '${list.name}'`, { tone: 'good' });
  renderClf();
}

async function removeAllClf(nouns) {
  const list = clfTarget();
  if (!list) return;
  const ok = await confirmDialog({
    title: `Remove all from '${list.name}'?`,
    message: `Remove ${nouns.length === 1 ? 'this classifier' : `these ${fmtCount(nouns.length)} classifiers`} from '${list.name}'?`,
    confirmLabel: `Remove ${fmtCount(nouns.length)}`,
  });
  if (!ok) return;
  const out = new Set(nouns.map((n) => n.thai));
  changeClfList(list.id, (l) => { l.clfs = l.clfs.filter((t) => !out.has(t)); });
  toast(`Removed ${ofCount('clf', nouns.length)} from '${list.name}'`);
  renderClf();
}

// ---- Quiz ----
function nextClfQuestion() {
  const scope = clfSet();
  const quiz = state.clfQuiz?.scope === scope ? state.clfQuiz : { scope, seq: 0, comebacks: [], right: 0, asked: 0, last: null };
  state.clfQuiz = quiz;
  quiz.seq += 1;
  quiz.comebacks.forEach((c) => { c.in -= 1; });
  const back = quiz.comebacks.findIndex((c) => c.in <= 0);
  const nouns = clfNouns(scope);
  let q;
  if (back >= 0) q = quiz.comebacks.splice(back, 1)[0].n;
  else {
    const pool = nouns.filter((n) => n.thai !== quiz.last);
    q = pool[Math.floor(Math.random() * pool.length)];
  }
  // Wrong answers that make you think: the question's category first (a drink's other containers,
  // แก้ว ถ้วย ขวด…; "three pairs of socks" once offered ชาม, จาน and แก้ว), then the everyday ones, then
  // any; never the noun's alternative, nor a classifier that counts it too elsewhere in the data
  // (กาแฟ is สองแก้ว and สองถ้วย, ไข่ สามฟอง and สองโหล).
  const right = new Set([q.clf.thai, q.alt, ...clfData.classifiers.filter((c) => c.nouns.some((n) => n.thai === q.thai)).map((c) => c.thai)]);
  // A specialist one (royal, formal, farming…: a category marked `special`) is never a wrong answer to
  // an ordinary question (2026-11-29: "user does not need to use them if he/she doesn't want to").
  const special = (c) => !!clfData.categories.find((k) => k.id === c.category)?.special;
  const any = special(q.clf) ? clfData.classifiers : clfData.classifiers.filter((c) => !special(c));
  const others = [...new Set([
    ...shuffled(clfData.classifiers.filter((c) => c.category === q.clf.category)),
    ...shuffled(clfData.classifiers.filter((c) => c.tier === 1)),
    ...shuffled(any),
  ].map((c) => c.thai))].filter((t) => !right.has(t)).slice(0, 3);
  Object.assign(quiz, { q, options: shuffled([q.clf.thai, ...others]), picked: null, last: q.thai });
  renderClfQuiz();
  preloadClf([q.phrase]);
}

function renderClfQuiz() {
  const quiz = state.clfQuiz;
  const { q, options, picked } = quiz;
  const answered = picked !== null;
  els.clfScore.textContent = quiz.asked ? `${fmtCount(quiz.right)} of ${fmtCount(quiz.asked)} right` : 'Which classifier?';
  els.clfQEn.textContent = q.phraseEnglish;
  const num = q.phrase.slice(q.thai.length, q.phrase.length - q.clf.thai.length);
  els.clfQTh.replaceChildren(q.thai, num, Object.assign(clfEl('span', 'clf-q-blank' + (answered ? ' filled' : ''), answered ? q.clf.thai : '___'), { lang: 'th' }));
  els.clfQPlay.hidden = !answered;
  els.clfQPlay.dataset.say = q.phrase;
  els.clfQReveal.textContent = answered ? q.phraseTranslit : '';
  els.clfQReveal.replaceChildren(...(answered ? [q.phraseTranslit, ...(q.alt ? [' · also ', Object.assign(clfEl('span', 'clf-alt', q.alt), { lang: 'th' })] : [])] : []));
  els.clfAnswers.classList.toggle('locked', answered);
  els.clfAnswers.replaceChildren(...options.map((t, i) => {
    const b = clfEl('button', 'learn-pill thai-pill', t);
    b.type = 'button';
    b.lang = 'th';
    b.title = `${t} (${i + 1})`;
    if (answered) b.classList.add(t === q.clf.thai ? 'correct' : i === picked ? 'wrong' : 'dimmed');
    b.addEventListener('click', () => answerClf(i));
    return b;
  }));
}

function answerClf(i) {
  const quiz = state.clfQuiz;
  if (!quiz || quiz.picked !== null) return;
  quiz.picked = i;
  const right = quiz.options[i] === quiz.q.clf.thai;
  bumpDay('qc', right); // Progress
  quiz.asked += 1;
  if (right) quiz.right += 1;
  else if (!quiz.comebacks.some((c) => c.n === quiz.q)) quiz.comebacks.push({ n: quiz.q, in: 3 });
  renderClfQuiz();
  speak(quiz.q.phrase);
  const seq = quiz.seq;
  const s = getSettings();
  setTimeout(() => {
    if (state.clfQuiz?.seq !== seq || state.view !== 'classifiers' || clfPage() !== 'quiz') return; // moved on meanwhile
    nextClfQuestion();
  }, (right ? s.learnPauseMs : s.wrongPauseMs) + 900);
}

export function handleClfKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT') return;
  const page = clfPage();
  const key = e.key.toLowerCase();
  if (page === 'quiz' && state.clfQuiz) {
    if (/^[1-4]$/.test(key)) answerClf(+key - 1);
    else if (key === 'p' && state.clfQuiz.picked !== null) speak(state.clfQuiz.q.phrase);
  }
}

// The set, chosen in the topic dialog as Words' topics are (openClfPicker, 2026-11-29): Classifiers |
// My Classifiers. Classifiers is its sets, a row each, no classifiers under them (the user's call, the
// same day: "People should not be a subsection… When we add more classifiers later, maybe we can have
// subsections then"; for an hour each set was a heading with All and a row a classifier). Its search
// keeps the sets with a classifier that matches: its Thai, translit, what it counts, or a noun.
export async function openClfPicker() {
  if (!clfData) await loadClf();
  if (!clfData) return;
  openDeckPicker({ clf: true });
}

const clfMatches = (c, q) => c.thai.includes(q) || c.translit.toLowerCase().includes(q) || c.counts.toLowerCase().includes(q)
  || c.nouns.some((n) => n.thai.includes(q) || n.english.toLowerCase().includes(q));

export function renderClfPicker() {
  const q = state.pickerFilter.trim().toLowerCase();
  const set = clfSet();
  const rows = [];
  // The specialist categories (royal, religious, formal, farming and crafts; `special` in the data)
  // last, under a heading of their own (2026-11-29, the user's call: "they can be separated out in
  // categories. user does not need to use them if he/she doesn't want to").
  const sets = [[CLF_EVERYDAY, 'Everyday'], ...clfData.categories.map((k) => [`cat:${k.id}`, k.label, k.special])];
  let headed = false;
  for (const [key, label, special] of sets) {
    const all = clfOfSet(key);
    const hits = all.filter((c) => !q || clfMatches(c, q));
    if (!hits.length) continue;
    if (special && !headed) {
      headed = true;
      const head = document.createElement('div');
      head.className = 'clf-picker-head';
      head.append(Object.assign(document.createElement('span'), { className: 'clf-picker-head-name', textContent: 'Formal & specialist' }),
        Object.assign(document.createElement('span'), { className: 'clf-picker-head-line', textContent: 'For reading, ceremonies and trades: there if you want them.' }));
      rows.push(head);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'deck-row clf-set-row' + (!state.addTo && set === key ? ' current' : '');
    b.innerHTML = '<span class="deck-row-main"><span class="deck-row-name"></span><span class="deck-row-desc"></span></span><span class="deck-row-count"></span>';
    b.querySelector('.deck-row-name').textContent = label;
    const shown = q ? hits : all;
    // A noun of each of its first classifiers ("teachers, guests, soldiers, patients…"): what a set's
    // descriptions began with read as "people, people (polite, …".
    b.querySelector('.deck-row-desc').textContent = `${shown.slice(0, 4).map((c) => c.nouns[0].english).join(', ')}${shown.length > 4 ? '…' : ''}`;
    b.querySelector('.deck-row-count').textContent = q ? `${hits.length} of ${all.length}` : `${all.length}`;
    b.addEventListener('click', () => pickClfSet(key));
    rows.push(b);
  }
  if (!rows.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = `Nothing matches "${state.pickerFilter.trim()}".`;
    rows.push(empty);
  }
  els.deckPickerTree.replaceChildren(...rows);
}

// A new set: each page shows it, Flashcards and Quiz starting afresh (renderClf sees the set change).
// applyClfSet does it without the dialog (a list deleted from it: Everyday, the dialog still open).
export function applyClfSet(set) {
  if (set.startsWith('list:')) setClfTarget(set.slice(5)); // where a classifier's bookmark adds
  if (set === clfSet()) return;
  stopReadAllClf();
  setPreferences({ clfSet: set });
  // Flashcards' cards are the set's: on them, afresh; else the next visit builds them (useSection).
  if (state.section === 'classifiers') {
    renderDeckButton();
    reloadFlashcards();
    fitCardText();
    return;
  }
  delete sectionEngines.classifiers;
  setPreferences({ clfSet: set });
  renderDeckButton();
  stopAudio();
  renderClf();
}

function pickClfSet(set) {
  listOpened(set);
  const addTo = state.pickerFor === 'clf' ? state.addTo : null;
  closeDeckPicker();
  if (addTo) { // a list's Add classifiers: One by one over the set's classifiers not in it yet
    const list = clfListById(addTo);
    const have = new Set(list?.clfs || []);
    const queue = clfOfSet(set).filter((c) => !have.has(c.thai)).map((c) => ({ clf: c }));
    if (!queue.length) toast(`All of '${clfSetLabel(set)}' is in '${list?.name}' already`);
    else openSort('clf', queue, { listId: addTo });
    return;
  }
  applyClfSet(set);
}

export function bindClf() {
  els.clfPageButtons.forEach((b) => b.addEventListener('click', () => {
    closeMore();
    if (state.settingsOpen) closeSettings();
    goClfPage(b.dataset.clfPage);
  }));
  els.clfQPlay.append(speakerIcon());
  els.clfQPlay.addEventListener('click', () => speakerPress(els.clfQPlay, els.clfQPlay.dataset.say));
}
