// Date: the calendar, and its quiz (date.js).
import { MONTHS, RELATIVE, WEEKDAYS, buddhistYear, datePhrase, daysIn } from '../date.js';
import { thaiNumber } from '../time.js';
import { phraseParts, queuePageAudio, sampleUrl, sayingNow, speak } from './audio.js';
import { bumpDay } from './day-log.js';
import { els, state } from './state.js';
import { getPreferences, getSettings } from './store.js';
import { fitTimeText, timeKind, timePage, timeSaysOnChange } from './time-page.js';
import { appendNoteText, pick, shuffled, swallowClicks, wrapIndex } from './ui.js';

// ---------- Date (2026-12-16) ----------
// The user: "plese gop ahead, but I think Time | Date should be top level choices and Expore | Quiz the
// sub level". Explore: a month's calendar, a tap on a day says its date (date.js), with the day from today
// it is, if it's one with a word (พรุ่งนี้), and its Buddhist year. Quiz: a weekday, a month, a whole date or
// a day from today, four answers, as Time's Quiz is.
// A date is said from its parts' clips, one after another (phraseParts; date.js says why).
function sayDateText(p) {
  phraseParts.set(p.th, p.parts.map((x) => x.th));
  return p.th;
}
export const todayParts = () => { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() }; };
const dayNumberOf = ({ y, m, d }) => Math.round(Date.UTC(y, m, d) / 86400000);
export function setDate(y, m, d, { say = false } = {}) {
  const at = new Date(y, m, d); // rolls over: the 32nd is the 1st of the next month
  state.date = { y: at.getFullYear(), m: at.getMonth(), d: at.getDate() };
  renderDate();
  if (say) speak(sayDateText(datePhrase(state.date.y, state.date.m, state.date.d)));
}
// A month on: the same day, or the month's last if it's shorter (31 January → 28 February).
export function stepMonth(n) {
  const { y, m, d } = state.date;
  const to = new Date(y, m + n, 1);
  setDate(to.getFullYear(), to.getMonth(), Math.min(d, daysIn(to.getFullYear(), to.getMonth())), { say: true });
}
export function dateCard() {
  const { y, m, d } = state.date;
  const p = datePhrase(y, m, d);
  return { thai: sayDateText(p), translit: p.tl, english: p.en, time: true };
}
export function renderDate() {
  state.date ||= todayParts();
  const { y, m, d } = state.date;
  const today = todayParts();
  // The year as Thai writes it, พ.ศ. and the Western year plus 543 (it was a line under the date: room, at 664 tall).
  els.dateCalTh.textContent = `${MONTHS[m].th} พ.ศ. ${buddhistYear(y)}`;
  els.dateCalEn.textContent = `${MONTHS[m].en} ${y}`;
  const cells = WEEKDAYS.map((w) => Object.assign(document.createElement('span'), { className: 'date-wd', textContent: w.short, title: w.en, lang: 'th' }));
  const first = new Date(y, m, 1).getDay();
  for (let i = 0; i < first; i++) cells.push(Object.assign(document.createElement('span'), { className: 'date-blank' }));
  for (let n = 1; n <= daysIn(y, m); n++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'date-day' + (n === d ? ' on' : '') + (y === today.y && m === today.m && n === today.d ? ' today' : '');
    b.textContent = n;
    b.setAttribute('aria-label', datePhrase(y, m, n).en);
    b.addEventListener('click', () => setDate(y, m, n, { say: true }));
    cells.push(b);
  }
  els.dateGrid.replaceChildren(...cells);
  const said = dateCard();
  els.dateTh.textContent = said.thai;
  els.dateTr.textContent = said.translit;
  els.dateEn.textContent = said.english;
  fitTimeText(els.dateTh, els.datePlay);
  fitTimeText(els.dateTr, null, 13);
  els.datePlay.dataset.say = said.thai;
  els.datePlay.classList.toggle('playing', sayingNow(said.thai));
  // The day from today, if it has a word (พรุ่งนี้, tomorrow). Today, the way back, in the calendar's head
  // (a line of its own under the date didn't fit a six-week month at 664 tall).
  const off = dayNumberOf(state.date) - dayNumberOf(today);
  const rel = RELATIVE[off];
  els.dateMore.replaceChildren();
  if (rel) appendNoteText(els.dateMore, `${rel.th}, ${rel.en}`);
  els.dateToday.hidden = off === 0;
}

// The calendar swipes as the clock does: a drag across, a month (left the next, as Cards' left is next).
export function bindDateSwipe() {
  const cal = els.dateGrid;
  let from = null;
  cal.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  const end = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    from = null;
    if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx)) return;
    swallowClicks(300); // not a tap on the day it ended on
    stepMonth(dx < 0 ? 1 : -1);
  };
  cal.addEventListener('pointerup', end);
  cal.addEventListener('pointercancel', () => { from = null; });
}

// Date's Quiz. Directions: Thai → English, English → Thai, Listen → English (prefs.dateQuizDir).
const DATE_DIRS = ['th', 'en', 'listen'];
export const dateQuizDir = () => (DATE_DIRS.includes(getPreferences().dateQuizDir) ? getPreferences().dateQuizDir : 'th');
// The months that look or sound alike: the same ending, then the neighbours (มีนาคม and มิถุนายน too).
const MONTH_LIKE = { 2: [5], 5: [2], 4: [10], 10: [4] };
function monthDecoys(m) {
  const ending = MONTHS[m].th.slice(-2);
  const same = shuffled(MONTHS.map((x, i) => i).filter((i) => i !== m && MONTHS[i].th.slice(-2) === ending));
  // Then any (กุมภาพันธ์ has no other -พันธ์: it had two to offer, 2026-12-16's probe).
  return [...(MONTH_LIKE[m] || []), wrapIndex(m - 1, 12), wrapIndex(m + 1, 12), ...same, ...shuffled(MONTHS.map((x, i) => i).filter((i) => i !== m))];
}
// A day number that's easily mixed up with n: the same last digit (6, 16, 26), the digits swapped (12, 21), one either side.
function dayDecoys(n, max) {
  const out = [n + 10, n - 10, n + 20, n - 20, Number(String(n).split('').reverse().join('')), n + 1, n - 1];
  return shuffled(out.slice(0, 5)).concat(out.slice(5)).filter((x) => x >= 1 && x <= max && x !== n);
}
// One question: { kind, th (the Thai, said), en, context, answers: [{ text, lang }], right (its index before shuffling: 0) }.
function makeDateQuestion(dir) {
  const r = Math.random();
  const kind = r < 0.2 ? 'weekday' : r < 0.4 ? 'month' : r < 0.6 ? 'relative' : 'date';
  const thaiAnswers = dir === 'en';
  const one = (th, en) => ({ th, en });
  let q;
  let options;
  if (kind === 'weekday') {
    const w = Math.floor(Math.random() * 7);
    // The days either side (round the week: Sunday's are Saturday and Monday), and one other.
    const near = [wrapIndex(w - 1, 7), wrapIndex(w + 1, 7)];
    const decoys = shuffled([...near, pick([0, 1, 2, 3, 4, 5, 6].filter((x) => x !== w && !near.includes(x)))]);
    q = { kind, ...one(WEEKDAYS[w].th, WEEKDAYS[w].en) };
    options = [w, ...decoys].map((i) => one(WEEKDAYS[i].th, WEEKDAYS[i].en));
  } else if (kind === 'month') {
    const m = Math.floor(Math.random() * 12);
    const decoys = [...new Set(monthDecoys(m))].slice(0, 3);
    q = { kind, ...one(MONTHS[m].th, MONTHS[m].en) };
    options = [m, ...decoys].map((i) => one(MONTHS[i].th, MONTHS[i].en));
  } else if (kind === 'relative') {
    // Today's weekday, and a day around it: what day is มะรืนนี้? (English → Thai: which word is Friday?)
    const t = new Date().getDay();
    const k = pick([-2, -1, 1, 2]);
    const day = (o) => WEEKDAYS[wrapIndex(t + o, 7)];
    q = { kind, th: RELATIVE[k].th, en: RELATIVE[k].en, context: `Today is ${WEEKDAYS[t].en}.`, ask: day(k).en };
    if (thaiAnswers) options = [k, ...[-2, -1, 1, 2].filter((o) => o !== k)].map((o) => one(RELATIVE[o].th, day(o).en));
    else options = [k, -k, ...shuffled([k + (k > 0 ? 1 : -1), 0, k > 0 ? -1 : 1].filter((o) => o !== -k && o !== k))].slice(0, 4).map((o) => one(RELATIVE[o]?.th || day(o).th, day(o).en));
  } else {
    // A date this year or next, and three each wrong in one part: the weekday, the day, the month.
    const now = new Date();
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Math.floor(Math.random() * 365));
    const [y, m, d] = [at.getFullYear(), at.getMonth(), at.getDate()];
    const p = datePhrase(y, m, d);
    const w = at.getDay();
    // A wrong one keeps the real date's other parts (its weekday needn't be right for it: it's the part asked about).
    const made = (wi, dd, mm) => one(`${WEEKDAYS[wi].th}ที่${thaiNumber(dd).th}${MONTHS[mm].th}`, `${WEEKDAYS[wi].en} ${dd} ${MONTHS[mm].en}`);
    const dd = dayDecoys(d, 28)[0] ?? wrapIndex(d + 1, 28) + 1;
    const mm = monthDecoys(m).find((x) => d <= daysIn(y, x));
    q = { kind, th: sayDateText(p), en: p.en };
    options = [one(p.th, p.en), made(wrapIndex(w + pick([-1, 1]), 7), d, m), made(w, dd, m), made(w, d, mm)];
  }
  // As asked: the question's side and the answers' side.
  q.answers = options.map((o) => ({ text: thaiAnswers ? o.th : o.en, lang: thaiAnswers ? 'th' : 'en', th: o.th }));
  if (kind === 'relative' && thaiAnswers) q.prompt = q.ask; // "Friday": which word is it, today being Wednesday?
  return q;
}

export function nextDateQuestion() {
  const quiz = (state.dateQuiz ||= { comebacks: [], seq: 0 });
  quiz.seq += 1;
  quiz.comebacks.forEach((c) => { c.in -= 1; });
  const dir = dateQuizDir();
  const due = quiz.comebacks.findIndex((c) => c.in <= 0 && c.dir === dir);
  const q = due >= 0 ? quiz.comebacks.splice(due, 1)[0].q : makeDateQuestion(dir);
  const order = shuffled(q.answers.map((_, i) => i));
  Object.assign(quiz, { q, order, picked: null, dir });
  renderDateQuiz();
  if (dir === 'listen' || (dir === 'th' && timeSaysOnChange())) speak(q.th);
}

export function renderDateQuiz() {
  const quiz = state.dateQuiz;
  const { q, order, picked, dir } = quiz;
  els.dateDirButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.dateDir === dateQuizDir())));
  const answered = picked !== null;
  const thaiPrompt = dir === 'th' || (answered && dir === 'listen');
  els.dateQContext.textContent = q.context || '';
  els.dateQPrompt.lang = thaiPrompt ? 'th' : 'en';
  els.dateQPrompt.className = 'time-q-prompt' + (thaiPrompt ? ' th' : '');
  els.dateQPrompt.textContent = dir === 'en' ? (q.prompt || q.en) : thaiPrompt ? q.th : '';
  els.dateQPlay.hidden = dir === 'en' && !answered;
  els.dateQPlay.dataset.say = q.th;
  els.dateQPlay.classList.toggle('big', dir === 'listen');
  els.dateQReveal.textContent = !answered
    ? (dir === 'listen' ? (q.kind === 'relative' ? 'Which day do you hear?' : 'What do you hear?') : q.kind === 'relative' && dir === 'th' ? 'Which day is it?' : q.kind === 'relative' ? 'Which word is it?' : '')
    : dir === 'en' ? `${q.th}${q.kind === 'relative' ? ` · ${q.en}` : ''}` : q.kind === 'relative' ? `${q.en}: ${q.answers[0].text}` : q.en;
  els.dateQReveal.lang = answered && dir === 'en' ? 'th' : 'en';
  els.dateQReveal.classList.toggle('hint', !answered);
  els.dateAnswers.classList.toggle('locked', answered);
  els.dateAnswers.replaceChildren(...order.map((i, at) => {
    const a = q.answers[i];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'learn-pill' + (a.lang === 'th' ? ' thai-pill' : '');
    b.lang = a.lang;
    b.textContent = a.text;
    if (answered) b.classList.add(i === 0 ? 'correct' : at === picked ? 'wrong' : 'dimmed');
    b.addEventListener('click', () => answerDate(at));
    return b;
  }));
  fitDateQuiz();
}

export function fitDateQuiz() {
  if (els.dateQuiz.hidden || els.timeSection.hidden) return;
  fitTimeText(els.dateQPrompt, els.dateQPlay);
  for (const el of [els.dateQReveal, ...els.dateAnswers.children]) {
    el.style.fontSize = '';
    let px = parseFloat(getComputedStyle(el).fontSize);
    while (px > 12 && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
      px -= 1;
      el.style.fontSize = `${px}px`;
    }
  }
}

export function answerDate(at) {
  const quiz = state.dateQuiz;
  if (!quiz || quiz.picked !== null || at >= quiz.order.length) return;
  quiz.picked = at;
  const right = quiz.order[at] === 0;
  bumpDay('qd', right); // Progress: Date's own since 2026-12-16 (Time's qt for its first hours)
  if (!right && !quiz.comebacks.some((c) => c.q === quiz.q)) quiz.comebacks.push({ q: quiz.q, dir: quiz.dir, in: 3 });
  renderDateQuiz();
  if (quiz.dir !== 'listen' && timeSaysOnChange()) speak(quiz.q.th);
  const seq = quiz.seq;
  const s = getSettings();
  setTimeout(() => {
    if (state.dateQuiz?.seq !== seq || state.view !== 'time' || timePage() !== 'quiz' || timeKind() !== 'date') return;
    nextDateQuestion();
  }, (right ? s.learnPauseMs : s.wrongPauseMs) + (quiz.dir === 'listen' || timeSaysOnChange() ? 600 : 0));
}

// Every clip a date is said with (about 60, small), held as a topic's are.
export function preloadDateAudio() {
  if (getSettings().audioSource !== 'samples') {
    queuePageAudio([]);
    return;
  }
  const say = [...WEEKDAYS, ...MONTHS, ...Object.values(RELATIVE)].map((x) => x.th);
  say.push('ที่');
  for (let n = 1; n <= 31; n++) say.push(thaiNumber(n).th);
  queuePageAudio([...new Set(say)].map((th) => ({ url: sampleUrl(th, 'th'), keep: true })).filter((e) => e.url));
}
