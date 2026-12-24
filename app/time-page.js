// Time: the clock, Learn and Quiz (time.js).
import { periodOf, timeEnglish, timePhrase } from '../time.js';
import { queuePageAudio, sampleUrl, sayingNow, speak } from './audio.js';
import { arrivingQuiet } from './cards.js';
import { allDecks } from './data.js';
import { nextDateQuestion, preloadDateAudio, renderDate, renderDateQuiz } from './date-page.js';
import { bumpDay } from './day-log.js';
import {
  buildLesson, leaveLesson, lessonChip, lessonChips, lessonEl, lessonPractise, lessonRow, lessonSub, lessonText, lessonTop,
} from './lessons.js';
import { setView } from './nav.js';
import { els, state } from './state.js';
import { getPreferences, getSettings, setPreferences } from './store.js';
import { shuffled, svgEl, swallowClicks } from './ui.js';

export const timeSaysOnChange = () => getPreferences().autoPlay !== false && !arrivingQuiet(); // Quiz's questions; Explore always says its time
let clockParts = null; // Explore's clock's hands and rim, once drawn (drawClock)

// A point on the clock: `deg` clockwise from 12, `r` from the middle (the face is 0 0 200 200).
const clockPoint = (deg, r) => [100 + r * Math.sin((deg * Math.PI) / 180), 100 - r * Math.cos((deg * Math.PI) / 180)];

// A clock in `svg` (Explore's, or a Quiz question's): its hands and rim, to set (setClock).
function drawClock(svg) {
  svg.replaceChildren(svgEl('circle', { class: 'clock-face', cx: 100, cy: 100, r: 91 }));
  // The rim: an hour's arc each, coloured as day or night, the time's hour lit (setClock).
  const rim = [];
  for (let k = 0; k < 12; k++) {
    const [x0, y0] = clockPoint(k * 30 + 1, 96);
    const [x1, y1] = clockPoint(k * 30 + 29, 96);
    const arc = svgEl('path', { class: 'clock-rim', d: `M${x0.toFixed(2)} ${y0.toFixed(2)}A96 96 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}` });
    rim.push(arc);
    svg.append(arc);
  }
  for (let i = 0; i < 60; i++) {
    const five = i % 5 === 0;
    const [x0, y0] = clockPoint(i * 6, five ? 80 : 84);
    const [x1, y1] = clockPoint(i * 6, 88);
    svg.append(svgEl('line', { class: five ? 'clock-tick five' : 'clock-tick', x1: x0, y1: y0, x2: x1, y2: y1 }));
  }
  for (let n = 1; n <= 12; n++) {
    const [x, y] = clockPoint(n * 30, 67);
    const t = svgEl('text', { class: 'clock-num', x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
    t.textContent = n;
    svg.append(t);
  }
  const hour = svgEl('line', { class: 'clock-hand hour', x1: 100, y1: 100, x2: 100, y2: 52 });
  const minute = svgEl('line', { class: 'clock-hand minute', x1: 100, y1: 100, x2: 100, y2: 26 });
  svg.append(hour, minute, svgEl('circle', { class: 'clock-pin', cx: 100, cy: 100, r: 5 }));
  return { hour, minute, rim };
}

// The hands at h:m, and the rim the half of the day it's in, the hour's arc lit.
function setClock(parts, h, m) {
  parts.hour.setAttribute('transform', `rotate(${(h % 12) * 30 + m / 2} 100 100)`);
  parts.minute.setAttribute('transform', `rotate(${m * 6} 100 100)`);
  const half = h < 12 ? 0 : 12;
  parts.rim.forEach((arc, k) => arc.setAttribute('class', `clock-rim period-${periodOf(half + k).id}` + (half + k === h ? ' on' : '')));
}

function setTime(h, m, { say = false } = {}) {
  state.time = { h: ((h % 24) + 24) % 24, m: ((m % 60) + 60) % 60 };
  renderTime();
  if (say) speak(timePhrase(state.time.h, state.time.m).th);
}

export function stepTime(minutes) {
  const at = (state.time.h * 60 + state.time.m + minutes + 1440) % 1440;
  setTime(Math.floor(at / 60), at % 60, { say: true });
}

// Explore's clock swipes (2026-11-28, the user's pick): a drag across moves the time 5 minutes for
// each TIME_SWIPE px, left later and right earlier (as Cards' left is next), the hands following as it
// goes; the time's said once, on letting go. A drag up or down scrolls, as on the cards.
const TIME_SWIPE = 30;
export function bindTimeSwipe() {
  const clock = els.timeClock;
  let from = null;
  clock.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId, across: false, steps: 0 };
  });
  clock.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.x;
    if (!from.across) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(e.clientY - from.y) > Math.abs(dx)) { from = null; return; } // a scroll
      from.across = true;
      clock.setPointerCapture(e.pointerId);
    }
    const steps = Math.trunc(-dx / TIME_SWIPE);
    if (steps === from.steps) return;
    const at = (state.time.h * 60 + state.time.m + (steps - from.steps) * 5 + 1440) % 1440;
    from.steps = steps;
    setTime(Math.floor(at / 60), at % 60);
  });
  const end = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const { across, steps } = from;
    from = null;
    if (!across) return;
    swallowClicks(300);
    if (steps) speak(timePhrase(state.time.h, state.time.m).th);
  };
  clock.addEventListener('pointerup', end);
  clock.addEventListener('pointercancel', end);
}

function renderTime() {
  if (!clockParts) clockParts = drawClock(els.timeClock);
  const { h, m } = state.time;
  setClock(clockParts, h, m);
  renderTimeBand();
  const said = timeCard();
  els.timeTh.textContent = said.thai;
  els.timeTr.textContent = said.translit;
  fitTimeSay();
  els.timeEn.textContent = said.english;
  els.timeClock.setAttribute('aria-label', `Clock at ${timeEnglish(h, m)}`);
  els.timePlay.dataset.say = said.thai;
  els.timePlay.classList.toggle('playing', sayingNow(said.thai));
  // The time's words as buttons, and a caption with what one meant or a note on the time ("could be
  // 6 am or 6 pm…"), went 2026-10-21 (the user's call: too busy). time.js still has them (parts, note).
  preloadTimeAudio(); // the times around this one
}

// What Explore's three lines say, as a card: the time's phrase. A tap on any of them
// opens it in the word dialog (showWordPop), the whole phrase with each syllable's tone, as a Topics
// phrase row's transliteration and English do (the user's call, 2026-10-22). `time`: not a topic's
// card, so no adding it to a list.
export function timeCard() {
  const p = timePhrase(state.time.h, state.time.m);
  return { thai: p.th, translit: p.tl, english: p.en, time: true };
}

// The time's Thai on one line beside its ▶, smaller for a long one (บ่ายสองโมงสามสิบห้านาที wrapped
// mid-phrase on a phone), as Cards' text fits its card; at the least 18 px, past that it wraps.
// Quiz's question too (fitTimeText(els.timeQPrompt, els.timeQPlay)), so its card keeps its height.
export function fitTimeText(el = els.timeTh, play = els.timePlay, min = 18, section = els.timeSection) {
  el.style.fontSize = '';
  el.classList.remove('wraps');
  if (section.hidden || !el.offsetParent) return;
  const room = el.parentElement.clientWidth - (play && !play.hidden ? play.offsetWidth : 0) - 4;
  if (el.scrollWidth <= room) return;
  const px = Math.floor((parseFloat(getComputedStyle(el).fontSize) * room) / el.scrollWidth);
  el.style.fontSize = `${Math.max(min, px)}px`;
  if (px < min) el.classList.add('wraps');
}

// Explore's Thai and its transliteration, each on one line: the time's lines keep one height, so with
// the page's room shared out around them (mobile.css) the clock and band don't move as it changes
// (a long transliteration wrapped at text size 2, 2026-10-21).
export function fitTimeSay() {
  fitTimeText();
  fitTimeText(els.timeTr, null, 13);
}

// The band: the six-hour clock's four quarters, a row each (2026-10-21, the user's call; am and pm
// rows of twelve before), each counting one to six and ending on the day's markers: 1–6 am (ตี, then
// six in the morning), 7 am–noon, 1–6 pm (บ่าย, เย็น), 7 pm–midnight (ทุ่ม one to five, then
// midnight, once หกทุ่ม). The parts' names under their hours, each said and picked when tapped,
// went 2026-10-25 (the user's call: "redundant"; the hour's Thai says them).
const TIME_QUARTERS = [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12], [13, 14, 15, 16, 17, 18], [19, 20, 21, 22, 23, 0]];
function renderTimeBand() {
  const rows = TIME_QUARTERS.map((hours) => {
    const row = document.createElement('div');
    row.className = 'time-band-row';
    for (const h of hours) {
      const period = periodOf(h);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `time-cell period-${period.id}` + (h === state.time.h ? ' on' : '');
      cell.textContent = period.count(h);
      cell.setAttribute('aria-label', `${timeEnglish(h, 0)}: ${timePhrase(h, 0).th}`);
      cell.addEventListener('click', () => setTime(h, 0, { say: true })); // on the hour (the user's call, 2026-10-21; it kept the minutes)
      row.append(cell);
    }
    return row;
  });
  els.timeBand.replaceChildren(...rows);
}

// ---------- Time's Quiz (2026-10-21, the same spike) ----------
// Recognition for times: a time in Thai (or heard) and four in English to pick from, or a clock and
// four in Thai. The wrong answers are the mistakes learners make: the same number in the day's other
// parts (บ่ายสองโมง's are ตีสอง and สองทุ่ม, 2 am and 8 pm), and the hour twelve away (2 am).
// The minutes are the question's in all four. Half are on the hour, a quarter half past, the rest
// any 5 minutes. As in Recognition: right is green, wrong red and the right one green, then the
// next after Settings' pauses (Cards → Pause after a right / wrong answer), and a time got wrong
// comes back three questions later.
const TIME_DIRS = ['th', 'time', 'listen'];
// Learn first (2026-12-16), and where Time opens till another page is picked, as Tones' Learn is.
const TIME_PAGES = ['learn', 'explore', 'quiz'];
// Time or Date, a choice within the three pages (2026-12-16; over them for a day, till the user's "Learn |
// Explore | Quiz as main submenu and 'Time | Date' as second level"). The page is one for both: Date → Quiz,
// then Time, is Time's Quiz.
export const timeKind = () => (getPreferences().timeKind === 'date' ? 'date' : 'time');
export const timePage = () => (TIME_PAGES.includes(getPreferences().timePage) ? getPreferences().timePage : 'learn');
export const timeQuizDir = () => (TIME_DIRS.includes(getPreferences().timeQuizDir) ? getPreferences().timeQuizDir : 'th');
let qClockParts = null; // the question's clock, once drawn

// Time or Date, then Learn, Explore or Quiz, by the two switches.
const TIME_PAGE_TITLES = {
  time: { learn: 'How Thai tells the time', explore: 'Set a time and hear it said', quiz: 'Tell the time' },
  date: { learn: 'The days of the week, the months and the date', explore: 'Pick a date and hear it said', quiz: 'Days, months and dates' },
};
export function renderTimeSection() {
  const page = timePage();
  const kind = timeKind();
  els.timeKindButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.timeKind === kind)));
  els.timePageButtons.forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.timePage === page));
    b.title = TIME_PAGE_TITLES[kind][b.dataset.timePage];
  });
  els.timeLearn.hidden = page !== 'learn';
  els.timeExplore.hidden = page !== 'explore' || kind !== 'time';
  els.timeQuiz.hidden = page !== 'quiz' || kind !== 'time';
  els.dateExplore.hidden = page !== 'explore' || kind !== 'date';
  els.dateQuiz.hidden = page !== 'quiz' || kind !== 'date';
  if (page === 'learn') { renderTimeLearn(kind); queuePageAudio([]); }
  else if (kind === 'date') {
    if (page === 'explore') renderDate();
    else if (!state.dateQuiz?.q || state.dateQuiz.picked !== null) nextDateQuestion();
    else renderDateQuiz();
    preloadDateAudio();
  } else if (page === 'explore') renderTime();
  else if (!state.timeQuiz?.q || state.timeQuiz.picked !== null) nextTimeQuestion(); // an answered one left behind: the next
  else {
    renderTimeQuiz();
    preloadTimeAudio();
  }
}

// ---------- Time's Learn (2026-12-16) ----------
// The user: "Tones has a Learn section - perhaps this would be useful for Time as well. We might have something
// in topics we could move over", then "build Learn with those six sections. duplicate data for now - we can
// cleanup topics later". A lesson as Tones' is (buildLesson): how Thai tells the time, the days and the
// date, every example a Time & Date topic's card (its recording plays), the text this page's own. Each
// section ends on where it's practised: Explore, Quiz, or the topic's cards in Words or Phrases.
export function goTimePage(page) {
  if (page !== 'learn') leaveLesson();
  setPreferences({ timePage: page });
  if (state.view !== 'time') setView('time');
  else renderTimeSection();
  window.scrollTo(0, lessonTop());
}
function renderTimeLearn(kind = timeKind()) {
  const el = lessonEl, text = lessonText, sub = lessonSub, row = lessonRow;
  const card = (deck, th) => allDecks.find((d) => d.id === deck)?.cards.find((c) => c.thai === th) || null;
  // A topic's words as chips, each with its English beside it (or `label`).
  const words = (deck, list, label = (c) => c.english) => lessonChips(list.map((th) => card(deck, th)).filter(Boolean).map((c) => lessonChip(c, label(c))));
  const go = (label, page) => lessonPractise(`Practise: ${label}`, () => goTimePage(page));
  const DAY = 'time-telling-day', NIGHT = 'time-telling-night', MIN = 'time-telling-minutes', TOD = 'time-of-day';
  // The months by their endings: -คม 31 days, -ยน 30, and February.
  const months = (allDecks.find((d) => d.id === 'months-calendar')?.cards || []).filter((c) => /(คม|ยน|พันธ์)$/.test(c.thai));
  // Each with its English and how it's written short (its card's note: ม.ค.).
  const monthsEnding = (end) => lessonChips(months.filter((c) => c.thai.endsWith(end)).map((c) => lessonChip(c, `${c.english}${c.note ? ` · ${c.note.replace(/^Often abbreviated /, '')}` : ''}`)));
  const DAY_OF = { 'วันจันทร์': 'the moon · yellow', 'วันอังคาร': 'Mars · pink', 'วันพุธ': 'Mercury · green', 'วันพฤหัสบดี': 'Jupiter · orange', 'วันศุกร์': 'Venus · blue', 'วันเสาร์': 'Saturn · purple', 'วันอาทิตย์': 'the sun · red' };
  const year = new Date().getFullYear();
  const sections = [
    ['hours', 'The hours of the day', [
      // What the blocks are, before them (the user's call, 2026-12-16: "should explain briefly what the hour blocks are").
      text('Thai doesn’t count the day as twice twelve. It cuts it into blocks of a few hours, morning, afternoon, evening, night, and each block has its own word that goes with the hour: แปดโมงเช้า is “eight o’clock, morning”, and ทุ่ม counts the evening’s hours from 6 pm. Noon and midnight have a word of their own.'),
      // The blocks as a line, not a row each with an hour to hear (rows from 2026-12-16 till the same day, the
      // user's call: "I don't think the boxes examples in section 1 are useful. We have explore for that").
      text('The blocks: ตี 1–5 am, …โมงเช้า 6–11 am, เที่ยง noon, บ่าย…โมง 1–3 pm, …โมงเย็น 4–6 pm, …ทุ่ม 7–11 pm, เที่ยงคืน midnight.'),
      text('So the same number is a different time in each block: สอง is 2 am as ตีสอง, 2 pm as บ่ายสองโมง, 8 pm as สองทุ่ม.'),
      text('Each block counts on from its start: บ่าย and เย็น from noon, ทุ่ม from 6 pm, ตี from midnight. In speech the block’s word is often left off when it’s clear: แปดโมง for 8 am, บ่ายสอง for 2 pm.'),
      text('The words were sounds once: โมง the gong struck for the daytime hours, ทุ่ม the drum beaten in the evening, and ตี is “to strike”.'),
      sub('Asking the time:'),
      words(TOD, ['กี่โมง']),
      row(go('Explore', 'explore'), go('Quiz', 'quiz')),
    ]],
    ['minutes', 'Minutes, half past and the 24-hour clock', [
      // No examples of these: Explore says any time (the user's call, 2026-12-16: "Some of them in section 2 too").
      text('Minutes go after the hour, then นาที, which can be left off: สิบโมงสิบห้านาที. Half past is ครึ่ง, after the hour: แปดโมงครึ่ง. Explore says any time this way.'),
      text('There’s no “quarter to”: say how many more minutes, then the hour. ตรง is on the dot, ประมาณ about.'),
      words(MIN, ['อีกสิบห้านาทีหกโมง', 'สองทุ่มตรง', 'ประมาณบ่ายสอง']),
      text('Tickets, timetables and the news use the 24-hour clock: the hour, then นาฬิกา, written 14.00 น. Said aloud day to day, it’s still the blocks.'),
      words(MIN, ['แปดนาฬิกา', 'สิบสี่นาฬิกา', 'สิบเก้านาฬิกาสามสิบนาที', 'ศูนย์นาฬิกา']),
      sub('Asking:'),
      words(MIN, ['ตอนนี้กี่โมงแล้ว', 'เจอกันกี่โมง']),
      row(go('Explore', 'explore'), go('Quiz', 'quiz')),
    ]],
    ['parts', 'Parts of the day', [
      text('To say when without a clock, there’s a word for each stretch of the day.'),
      words(TOD, ['เช้า', 'สาย', 'เที่ยง', 'บ่าย', 'เย็น', 'ค่ำ', 'กลางคืน', 'เที่ยงคืน', 'กลางวัน']),
      words('time-words', ['ดึก']),
      sub('Now, soon and later:'),
      words(TOD, ['ตอนนี้', 'เมื่อกี้', 'เดี๋ยว', 'ทีหลัง', 'เร็ว ๆ นี้', 'เมื่อคืน']),
      text('เดี๋ยว stretches: a second, or the whole afternoon.'),
    ]],
    ['long', 'How long, and how long ago', [
      text('ชั่วโมง is how long, โมง what time: สองชั่วโมง is two hours, บ่ายสองโมง 2 pm.'),
      words('time-how-long', ['สองชั่วโมง', 'ครึ่งชั่วโมง', 'ชั่วโมงครึ่ง', 'สิบห้านาที']),
      text('อีก before a time is from now. ก่อน or ที่แล้ว after it is ago.'),
      words('time-how-long', ['อีกสิบนาที', 'สามวันก่อน', 'สองปีที่แล้ว']),
      text('มา … แล้ว round a time is for that long, up to now and still going.'),
      words('time-how-long', ['อยู่ที่นี่มาสองปีแล้ว']),
      sub('Asking:'),
      words('time-how-long', ['นานเท่าไหร่', 'ใช้เวลาประมาณสองชั่วโมง', 'รอนานไหม', 'ไม่นานเลย']),
    ]],
    ['days', 'Days of the week', [
      text('Each day is วัน and a planet, the same planets as in French and Spanish: จันทร์ is the moon, as in Monday and lundi. Each has a colour too, and many Thais wear their birthday’s.'),
      words('days-of-week', Object.keys(DAY_OF), (c) => `${c.english} · ${DAY_OF[c.thai]}`),
      text('อาทิตย์ is both Sunday and a week.'),
      sub('Around today:'),
      words('days-of-week', ['เมื่อวานซืน', 'เมื่อวาน', 'วันนี้', 'พรุ่งนี้', 'มะรืนนี้']),
      words('days-of-week', ['อาทิตย์ที่แล้ว', 'อาทิตย์หน้า', 'สุดสัปดาห์', 'วันหยุด']),
      row(go('Explore', 'explore'), go('Quiz', 'quiz')),
    ]],
    ['dates', 'Months and the date', [
      text('A month’s ending gives its length. -คม has 31 days:'),
      monthsEnding('คม'),
      text('-ยน has 30:'),
      monthsEnding('ยน'),
      text('And กุมภาพันธ์ is February:'),
      monthsEnding('พันธ์'),
      text('A date goes from the day to the year: the weekday, then ที่ and the date, then the month.'),
      words('time-saying-the-date', ['วันที่ยี่สิบเอ็ด', 'วันที่ยี่สิบเอ็ดตุลาคม', 'วันอังคารที่ยี่สิบเอ็ดตุลาคม']),
      text(`Years are the Buddhist Era’s, พ.ศ.: the Western year plus 543, so ${year} is ${year + 543}.`),
      words('months-calendar', ['พ.ศ.', 'ค.ศ.']),
      words('time-saying-the-date', ['ปีสองพันห้าร้อยหกสิบเก้า']),
      sub('Asking:'),
      words('time-saying-the-date', ['วันนี้วันที่เท่าไหร่', 'วันนี้วันอะไร', 'วันเกิดวันที่เท่าไหร่']),
      row(go('Explore', 'explore'), go('Quiz', 'quiz')),
    ]],
  ];
  // Date's Learn the last two, Time's the rest (2026-12-16, the user's pick: "Split it").
  const DATE_SECTIONS = ['days', 'dates'];
  const mine = sections.filter(([id]) => DATE_SECTIONS.includes(id) === (kind === 'date'));
  buildLesson(els.timeLearn, mine, kind);
}

// Time's clips, fetched ahead of playback as a topic's are (preloadDeckAudio; the user's call,
// 2026-10-21: each was fetched the first time it played, unless Download all audio had them).
// Explore: the clock's time and those within half an hour of it, nearest first, then the 24 hours
// on the hour (about 40 clips, ~400 KB), again as the clock moves (those loaded are skipped). Quiz: the question's and the next one's (nextTimeQuestion
// picks it a question ahead). Held in memory, as a topic's Thai is, so they play at once.
function preloadTimeAudio() {
  if (getSettings().audioSource !== 'samples') {
    queuePageAudio([]);
    return;
  }
  const say = new Set();
  const at = (h, m) => say.add(timePhrase(h, m).th);
  if (timePage() === 'quiz') {
    const { q, ahead } = state.timeQuiz || {};
    if (q) at(q.h, q.m);
    if (ahead) at(ahead.h, ahead.m);
  } else {
    const now = state.time.h * 60 + state.time.m;
    for (let d = 0; d <= 30; d += 5) {
      for (const t of [now + d, now - d]) {
        const x = (t + 1440) % 1440;
        at(Math.floor(x / 60), x % 60);
      }
    }
    for (let h = 0; h < 24; h++) at(h, 0);
  }
  queuePageAudio([...say].map((th) => ({ url: sampleUrl(th, 'th'), keep: true })).filter((e) => e.url));
}

function quizTime() {
  const r = Math.random();
  const others = [5, 10, 15, 20, 25, 35, 40, 45, 50, 55];
  return { h: Math.floor(Math.random() * 24), m: r < 0.5 ? 0 : r < 0.75 ? 30 : others[Math.floor(Math.random() * others.length)] };
}

// The hours to offer beside h, likeliest mistakes first.
function timeDecoys(h) {
  const hours = [...Array(24).keys()].filter((x) => x !== h);
  const count = periodOf(h).count(h);
  const same = shuffled(hours.filter((x) => periodOf(x).count(x) === count));
  return [...same, (h + 12) % 24, ...shuffled(same.map((x) => (x + 12) % 24)), ...shuffled(hours)];
}

// What an answer says: the time in English, or (asked from a clock) its Thai.
const timeAnswerText = (t, dir) => (dir === 'time' ? timePhrase(t.h, t.m).th : timeEnglish(t.h, t.m));

export function nextTimeQuestion() {
  const quiz = (state.timeQuiz ||= { comebacks: [], seq: 0 });
  quiz.seq += 1;
  quiz.comebacks.forEach((c) => { c.in -= 1; });
  const due = quiz.comebacks.findIndex((c) => c.in <= 0);
  // A new time is the one picked a question ago (quiz.ahead), its clip loading since (preloadTimeAudio).
  const q = due >= 0 ? quiz.comebacks.splice(due, 1)[0] : quiz.ahead || quizTime();
  if (due < 0) quiz.ahead = null;
  const dir = timeQuizDir();
  const options = [{ h: q.h, m: q.m }];
  const seen = new Set([timeAnswerText(q, dir)]);
  for (const h of timeDecoys(q.h)) {
    const t = { h, m: q.m };
    const text = timeAnswerText(t, dir);
    if (seen.has(text) || h === q.h) continue;
    seen.add(text);
    options.push(t);
    if (options.length === 4) break;
  }
  Object.assign(quiz, { q: { h: q.h, m: q.m }, options: shuffled(options), picked: null, dir });
  quiz.ahead ||= quizTime();
  renderTimeQuiz();
  const th = timePhrase(q.h, q.m).th;
  if (dir === 'listen' || (dir === 'th' && timeSaysOnChange())) speak(th);
  preloadTimeAudio();
}

function renderTimeQuiz() {
  const quiz = state.timeQuiz;
  const { q, options, picked, dir } = quiz;
  els.timeDirButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.timeDir === timeQuizDir())));
  const answered = picked !== null;
  const p = timePhrase(q.h, q.m);
  if (!qClockParts) qClockParts = drawClock(els.timeQClock);
  setClock(qClockParts, q.h, q.m);
  // The clock is the question asked from a clock; for the others it's blank, no hands, till answered
  // (so nothing moves when they come: the card keeps its height).
  els.timeQClock.classList.toggle('blank', dir !== 'time' && !answered);
  els.timeQPrompt.lang = dir === 'th' || (answered && dir === 'listen') ? 'th' : 'en';
  els.timeQPrompt.className = 'time-q-prompt' + (els.timeQPrompt.lang === 'th' ? ' th' : '');
  els.timeQPrompt.textContent = dir === 'time' ? timeEnglish(q.h, q.m) : dir === 'th' || answered ? p.th : '';
  // The speaker: Thai and Listen have it from the start; from a clock, once answered (it'd say it).
  els.timeQPlay.hidden = dir === 'time' && !answered;
  els.timeQPlay.dataset.say = p.th;
  els.timeQPlay.classList.toggle('big', dir === 'listen'); // Listen's question, and still once answered
  els.timeQReveal.textContent = !answered ? (dir === 'listen' ? 'What time do you hear?' : '')
    : dir === 'time' ? `${p.th} · ${p.tl}` : `${p.tl} · ${p.en}`;
  els.timeQReveal.classList.toggle('hint', !answered);
  els.timeAnswers.classList.toggle('locked', answered);
  els.timeAnswers.replaceChildren(...options.map((t, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'learn-pill' + (dir === 'time' ? ' thai-pill' : '');
    if (dir === 'time') b.lang = 'th';
    b.textContent = timeAnswerText(t, dir);
    const right = t.h === q.h;
    if (answered) b.classList.add(right ? 'correct' : i === picked ? 'wrong' : 'dimmed');
    b.addEventListener('click', () => answerTime(i));
    return b;
  }));
  fitTimeQuiz();
}

// Quiz's parts keep their heights (styles.css, .time-q-say): the question's Thai shrinks to its line,
// and the answer line and the answers to their boxes, down to 12 px, the style guide's least.
export function fitTimeQuiz() {
  if (els.timeQuiz.hidden || els.timeSection.hidden) return;
  fitTimeText(els.timeQPrompt, els.timeQPlay);
  for (const el of [els.timeQReveal, ...els.timeAnswers.children]) {
    el.style.fontSize = '';
    let px = parseFloat(getComputedStyle(el).fontSize);
    while (px > 12 && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
      px -= 1;
      el.style.fontSize = `${px}px`;
    }
  }
}

export function answerTime(i) {
  const quiz = state.timeQuiz;
  if (!quiz || quiz.picked !== null) return;
  quiz.picked = i;
  const right = quiz.options[i].h === quiz.q.h;
  bumpDay('qt', right); // Progress
  if (!right && !quiz.comebacks.some((c) => c.h === quiz.q.h && c.m === quiz.q.m)) quiz.comebacks.push({ ...quiz.q, in: 3 });
  renderTimeQuiz();
  if (quiz.dir !== 'listen' && timeSaysOnChange()) speak(timePhrase(quiz.q.h, quiz.q.m).th);
  const seq = quiz.seq;
  const s = getSettings();
  setTimeout(() => {
    if (state.timeQuiz?.seq !== seq || state.view !== 'time' || timePage() !== 'quiz' || timeKind() !== 'time') return; // moved on meanwhile
    nextTimeQuestion();
  }, (right ? s.learnPauseMs : s.wrongPauseMs) + (quiz.dir === 'listen' || timeSaysOnChange() ? 600 : 0));
}
