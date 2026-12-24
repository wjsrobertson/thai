// Learn pages' parts: numbered sections, chips, and the tone chart.
import { consonantClass } from '../spell.js';
import { CLASS_NAMES, tableTone } from '../tones.js';
import { alphaCards, RARE_CONSONANTS } from './alphabet.js';
import { sayingNow, speak, speakerPress, stopAudio } from './audio.js';
import { toneOfTranslit } from './cards.js';
import { allDecks, cardSay } from './data.js';
import { showLetterPop } from './letter-dialogs.js';
import { state } from './state.js';
import { toneCurve } from './tone-view.js';
import { fitLessonWords } from './tones-learn.js';
import { cap, noteText } from './ui.js';

// ---------- the tones: Learn's tiles and chart (the Tones page; the Alphabet's Tones set till 2026-12-14) ----------

export const TONE_ORDER = ['mid', 'low', 'falling', 'high', 'rising'];
// The tone chart's syllables, by column (none, a mark, dead) and class (tableTone gives the tone).
// They're Tone Chants'; ๊ and ๋ go on mid class only. Drawn a row a class (renderTonesPage).
export const TONE_CHART = [
  ['live', 'No mark', ['กา', 'ขา', 'คา']],
  ['่', 'ไม้เอก', ['ก่า', 'ข่า', 'ค่า']],
  ['้', 'ไม้โท', ['ก้า', 'ข้า', 'ค้า']],
  ['๊', 'ไม้ตรี', ['ก๊า', null, null]],
  ['๋', 'ไม้จัตวา', ['ก๋า', null, null]],
  ['deadShort', 'Dead, short', ['กัด', 'ขัด', 'คัด']],
  ['deadLong', 'Dead, long', ['ตาก', 'ถาก', 'ทาก']],
];
export const CHART_CLASSES = ['M', 'H', 'L'];
// The Thai Script topics Learn teaches from, hidden or not (allDecks: Settings → Topics can hide a topic
// from Words; this page doesn't depend on that).
export const toneDeckOf = (id) => allDecks.find((d) => d.id === id) || null;
export const toneDeck = (id) => toneDeckOf(id)?.cards || [];
// Leading ห & อ's examples, by their Thai: a low letter alone and with ห in front; อ's four; two syllables.
export const TONE_LEAD_PAIRS = [['มา', 'หมา'], ['นา', 'หนา'], ['มี', 'หมี'], ['ลาย', 'หลาย'], ['เงา', 'เหงา'], ['วาน', 'หวาน'], ['ไม้', 'ไหม้']];
export const TONE_LEAD_FOUR = ['อย่า', 'อยู่', 'อย่าง', 'อยาก'];
export const TONE_LEAD_TWO = ['ขนม', 'สนุก', 'อร่อย', 'ขยัน'];
export const fiveTones = () => toneDeck('script-five-tones');
export const toneMarkCards = () => toneDeck('script-marks').filter((c) => '่้๊๋'.includes(c.thai.replace('◌', '')) && c.thai.length === 2);
// The Five Tones' card for a tone: its example word and description.
export const toneCard = (tone) => fiveTones().find((c) => c.english.startsWith(`${tone} tone`));

export function chartCell(syl, cls, column) {
  if (!syl) return Object.assign(document.createElement('td'), { className: 'tone-none', textContent: '—' });
  const tone = tableTone(cls, column);
  const td = document.createElement('td');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tone-cell' + (sayingNow(syl) ? ' playing' : '');
  b.dataset.say = syl;
  b.title = `${syl}: ${tone} tone`;
  b.setAttribute('aria-label', `${syl}, ${tone} tone`);
  const curve = toneCurve(tone, { staff: false });
  curve.classList.add(`tone-${tone}`);
  b.append(Object.assign(document.createElement('span'), { className: 'cell-th', lang: 'th', textContent: syl }), curve);
  b.addEventListener('click', () => speakerPress(b, syl));
  td.append(b);
  return td;
}

// ---------- A lesson: numbered sections, one open at a time (Tones' Learn, Time's Learn) ----------
// Shared since 2026-12-16 (Time's Learn, the user: "Tones has a Learn section - perhaps this would be useful
// for Time as well"); Tones' Learn had them as its own till then.
export const lessonEl = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
// A word to hear: its Thai, how it's said in its tone's colour, and (in its title, or beside it) what it is.
export function lessonChip(c, label = '') {
  const b = lessonEl('button', 'mark-chip lesson-word');
  b.type = 'button';
  b.title = `${c.thai} ${c.translit}: ${c.english}`;
  b.append(Object.assign(lessonEl('span', 'mark-glyph', c.thai), { lang: 'th' }), lessonEl('span', `tone-${toneOfTranslit(c.translit)}`, c.translit), ...(label ? [lessonEl('span', 'lesson-word-what', label)] : []));
  b.addEventListener('click', () => speak(cardSay(c)));
  return b;
}
export const lessonChips = (list, className = '') => { const row = lessonEl('div', `letter-chips lesson-words ${className}`.trim()); row.append(...list.filter(Boolean)); return row; };
export const lessonText = (t) => noteText(lessonEl('p', 'tones-text'), t); // its Thai plays on a tap
export const lessonSub = (t) => lessonEl('p', 'tones-sub', t);
// "Practise this": on to where the section is drilled.
export function lessonPractise(label, go) {
  const b = lessonEl('button', 'ghost lesson-practise', `${label} ›`);
  b.type = 'button';
  b.addEventListener('click', go);
  return b;
}
export const lessonRow = (...buttons) => { const r = lessonEl('div', 'lesson-practise-row'); r.append(...buttons); return r; };
// The sections into `box`, [id, title, body], all closed on arriving (2026-12-16, the user: "make it so that all
// secitons are closed by default"; the first was open, and the last one open remembered, till then). The one you
// open stays open while you're in the section (Learn, its Quiz and back); setView and a Grammar chapter's choosing
// close them (closeLessons).
export const lessonsOpen = new Map(); // a lesson's key -> the id of its open section
const lessons = new Map(); // its box -> { key, shut }: shut closes them all, for one that's drawn once
export let lessonLeft = null; // { key, y }: where a lesson was left for another page, to come back to
let lessonBack = null; // a link out of a lesson, or in to one: { page, to, open, left }, the way back (no lesson opens a topic's cards since 2026-12-21: the user's call)
export const setLessonBack = (back) => { lessonBack = back; };
const lessonShown = () => [...lessons].find(([box]) => box.offsetParent)?.[1].key;
export function leaveLesson() {
  const key = lessonShown();
  if (key) lessonLeft = { key, y: window.scrollY };
}
// Where a page starts: its top, or a lesson come back to, where it was left (once).
export function lessonTop() {
  const key = lessonShown();
  if (!key) return 0;
  const y = lessonLeft?.key === key ? lessonLeft.y : 0;
  lessonLeft = null;
  return y;
}
export function closeLessons() {
  lessonsOpen.clear();
  lessons.forEach(({ shut }) => shut());
  lessonLeft = null;
}
// Into another section (setView): its Learn starts closed, unless it's straight back from the topic's cards its
// Practise link opened (2026-12-16, the user's yes: those links lost your place).
export function arriveLessons(page) {
  if (state.grammarQuiz?.run) state.grammarQuiz = null; // a Grammar section's quiz
  const back = lessonBack;
  closeLessons();
  if (back?.page === page) {
    back.open.forEach((id, key) => lessonsOpen.set(key, id));
    lessonLeft = back.left;
    // A lesson drawn once (Tones') isn't built again on arriving, so its section is opened here (2026-12-20: a
    // topic's Learn button opened nothing on a second visit, nor did coming back from a deck's cards). Its words
    // are measured once the page shows.
    lessons.forEach(({ key, show }) => show(lessonsOpen.get(key) || ''));
    requestAnimationFrame(() => lessons.forEach((_, box) => { if (box.offsetParent) fitLessonWords(box); }));
  }
  if (back?.to !== page) lessonBack = null;
}
export function buildLesson(box, sections, key) {
  const open = lessonsOpen.get(key);
  const parts = sections.map(([id, title, body], i) => {
    const sec = lessonEl('section', 'lesson-sec');
    const h = lessonEl('button', 'lesson-head');
    h.type = 'button';
    h.id = `${box.id}-${id}`;
    h.append(lessonEl('span', 'lesson-head-n', `${i + 1}`), lessonEl('span', 'lesson-head-title', title), Object.assign(lessonEl('span', 'lesson-head-go', '›'), { ariaHidden: 'true' }));
    const inner = lessonEl('div', 'lesson-body');
    inner.append(...body.filter(Boolean));
    const set = (on) => { inner.hidden = !on; h.setAttribute('aria-expanded', String(on)); };
    set(id === open);
    h.addEventListener('click', () => {
      const on = inner.hidden;
      parts.forEach((p) => p.set(false));
      set(on);
      fitLessonWords(box);
      lessonsOpen.set(key, on ? id : '');
      stopAudio();
      if (on) h.scrollIntoView({ block: 'start' }); // its heading to the top (under the bar: scroll-margin)
    });
    sec.append(h, inner);
    return { sec, set, id };
  });
  box.replaceChildren(...parts.map((p) => p.sec));
  lessons.set(box, { key, shut: () => parts.forEach((p) => p.set(false)), show: (id) => parts.forEach((p) => p.set(p.id === id)) });
  fitLessonWords(box);
}

// The classes' letters, in the alphabet's order: each a button to its dialog, the rare and obsolete
// ones (the Alphabet's Common leaves them out) dimmed. Tones' Learn and the Alphabet's.
export function classGrid() {
  const classes = lessonEl('div', 'tone-classes');
  for (const cls of CHART_CLASSES) {
    const letters = alphaCards.filter((c) => consonantClass(c.thai) === cls);
    const row = lessonEl('div', 'tone-class');
    const grid = lessonEl('div', 'tone-class-letters');
    grid.append(...letters.map((c) => {
      const b = Object.assign(lessonEl('button', `tone-letter cls-${CLASS_NAMES[cls]}${RARE_CONSONANTS.has(c.thai) ? ' rare' : ''}`, c.thai), { lang: 'th' });
      b.type = 'button';
      b.title = `${c.thai} ${c.translit}: ${CLASS_NAMES[cls]} class${RARE_CONSONANTS.has(c.thai) ? ', rare' : ''}`;
      b.addEventListener('click', () => showLetterPop(b, c));
      return b;
    }));
    row.append(lessonEl('b', `cls-${CLASS_NAMES[cls]}`, `${cap(CLASS_NAMES[cls])} · ${letters.length}`), grid);
    classes.append(row);
  }
  return classes;
}
