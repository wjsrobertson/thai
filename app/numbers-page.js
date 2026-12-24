// Numbers: the pad, Learn and Quiz (numbers.js).
import * as Numbers from '../numbers.js';
import { phraseGaps, phraseParts, queuePageAudio, sampleUrl, sayingNow, speak, stopAudio } from './audio.js';
import { allDecks } from './data.js';
import { bumpDay } from './day-log.js';
import { buildLesson, leaveLesson, lessonChip, lessonChips, lessonPractise, lessonRow, lessonSub, lessonText, lessonTop } from './lessons.js';
import { setView } from './nav.js';
import { els, state } from './state.js';
import { autoNextOn, getPreferences, getSettings, setPreferences } from './store.js';
import { fitTimeText, timeSaysOnChange } from './time-page.js';
import { fitLessonWords } from './tones-learn.js';
import { popEl, shuffled, wait } from './ui.js';

// ---------- Numbers (numbers.js, 2026-12-16) ----------
// The user: "Does anything else exist in topics that should be it's own section", then "OK add Numbers as a
// section". The topics' cards are fifty fixed numbers; the skill is catching and saying any of them. Learn: how
// they're built, as Time's lesson is. Explore: one typed on the keypad, its digits in their places with the word for
// each. Quiz: heard or read, then typed, as a price is caught in a shop; or its Thai picked from four. Said
// from the words' clips, joined (phraseParts): nothing is recorded for it.
const NUMBER_PAGES = ['learn', 'explore', 'quiz'];
const NUMBER_DIRS = ['listen', 'th', 'num', 'digits'];
const NUMBER_GAP = 0.02; // closer than a phrase's words: a number runs together
export const numberPage = () => (NUMBER_PAGES.includes(getPreferences().numberPage) ? getPreferences().numberPage : 'learn');
export const numberQuizDir = () => (NUMBER_DIRS.includes(getPreferences().numberQuizDir) ? getPreferences().numberQuizDir : 'listen');
export const numberQuizSet = () => (Numbers.SETS.includes(getPreferences().numberQuizSet) ? getPreferences().numberQuizSet : '99');
function sayNumber(p) {
  if (p.parts.length > 1) { phraseParts.set(p.th, p.parts); phraseGaps.set(p.th, NUMBER_GAP); }
  return p.th;
}
export function goNumberPage(page) {
  if (page !== 'learn') leaveLesson();
  stopNumbers();
  setPreferences({ numberPage: page });
  if (state.view !== 'numbers') setView('numbers');
  else renderNumbers();
  window.scrollTo(0, lessonTop());
}
export let numberTimer = 0; // Explore's saying once typing stops; Quiz's next question
function stopNumbers() {
  clearTimeout(numberTimer);
  stopAudio();
}
export function renderNumbers() {
  const page = numberPage();
  els.stage.dataset.numberPage = page;
  els.numberPageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.numberPage === page)));
  els.numbersLearn.hidden = page !== 'learn';
  els.numbersExplore.hidden = page !== 'explore';
  els.numbersQuiz.hidden = page !== 'quiz';
  if (page === 'learn') { renderNumbersLearn(); queuePageAudio([]); return; }
  if (page === 'explore') { state.numberFresh = true; renderNumber(); }
  else if (!state.numberQuiz || state.numberQuiz.done) nextNumberQuestion();
  else renderNumberQuiz();
  // Every word a number is said with (about 30, small), held as a date's are.
  const say = [...Numbers.DIGITS, ...Numbers.PLACES.filter(Boolean)].map((x) => x.th).concat('เอ็ด', 'ยี่สิบ', 'สามสิบ', 'สี่สิบ', 'ห้าสิบ', 'หกสิบ', 'เจ็ดสิบ', 'แปดสิบ', 'เก้าสิบ', 'บาท');
  queuePageAudio(getSettings().audioSource === 'samples' ? say.map((th) => ({ url: sampleUrl(th, 'th'), keep: true })).filter((e) => e.url) : []);
}
export function fitNumbers() {
  if (els.numbersSection.hidden) return;
  if (numberPage() === 'learn') fitLessonWords(els.numbersLearn);
  else if (numberPage() === 'explore') fitNumberSay();
  else fitNumberQuiz();
}
// A line's text smaller till it fits `room`, 12 px at the least.
function fitNumberLine(el, room = el.clientWidth) {
  el.style.fontSize = '';
  let px = parseFloat(getComputedStyle(el).fontSize);
  while (px > 12 && (el.scrollWidth > room + 1 || el.scrollHeight > el.clientHeight + 1)) { px -= 1; el.style.fontSize = `${px}px`; }
}

// The keypad, the numbers as a phone's are, its right column ⌫, 0 and one of its own. A press doesn't wait
// for the click on a touch screen's second tap (touch-action, styles.css).
function numberPad(box, last) {
  const key = (label, text, go, cls = '') => {
    const b = Object.assign(popEl('button', `nu-key ${cls}`.trim(), text), { type: 'button', title: label });
    b.setAttribute('aria-label', label);
    b.addEventListener('click', go);
    return b;
  };
  const digit = (d) => key(String(d), String(d), () => typeNumber(String(d)));
  box.replaceChildren(digit(1), digit(2), digit(3), key('Delete', '⌫', () => typeNumber('⌫'), 'nu-key-fn'), digit(4), digit(5), digit(6), digit(0), digit(7), digit(8), digit(9), last(key));
}
function typeNumber(k) {
  if (numberPage() === 'explore') {
    const now = state.numberFresh ? '' : String(state.number || '');
    const next = k === '⌫' ? String(state.number).slice(0, -1) : now + k;
    if (next.length > 7) return; // millions at the most: the places shown
    state.number = Number(next || 0);
    state.numberFresh = false;
    stopNumbers();
    renderNumber();
    numberTimer = setTimeout(() => { if (state.view === 'numbers' && numberPage() === 'explore') speak(els.nuTh.textContent); }, 700); // once you stop typing
    return;
  }
  const quiz = state.numberQuiz;
  if (!quiz || quiz.done || quiz.options) return;
  quiz.typed = (k === '⌫' ? quiz.typed.slice(0, -1) : (quiz.typed + k).slice(0, 7)).replace(/^0+/, '');
  renderNumberTyped();
}

// ---- Explore ----
function renderNumber() {
  const n = state.number;
  const groups = Numbers.numberGroups(n);
  const s = String(n).padStart(7, '0');
  if (!els.nuPad.firstChild) numberPad(els.nuPad, (key) => key('Any number', '', () => { stopNumbers(); state.number = Numbers.randomNumber(['99', '999', 'big', 'big'][Math.floor(Math.random() * 4)]); state.numberFresh = true; renderNumber(); speak(els.nuTh.textContent); }, 'nu-key-fn nu-any'));
  els.nuPlaces.replaceChildren(...[6, 5, 4, 3, 2, 1, 0].map((place) => {
    const g = groups.find((x) => x.place === place);
    const b = Object.assign(popEl('button', `nu-place${g ? '' : ' none'}`), { type: 'button' });
    const name = Numbers.PLACES[place]?.th || '';
    // The word for its digit, and its place's: สอง, แสน. Ten has no digit's word, and twenty's and a last one's
    // aren't their digit's (ยี่, เอ็ด), so they're in the accent.
    const word = !g ? '' : place === 1 ? { 1: '', 2: 'ยี่' }[g.digit] ?? Numbers.DIGITS[g.digit].th : g.parts[0].th;
    const odd = g && ((place === 1 && g.digit === 2) || word === 'เอ็ด');
    const lead = 10 ** place > n && !(n === 0 && place === 0);
    b.append(popEl('span', 'nu-digit', lead ? '' : s[6 - place]), Object.assign(popEl('span', `nu-word${odd ? ' odd' : ''}`, word), { lang: 'th' }), Object.assign(popEl('span', 'nu-word nu-name', name), { lang: 'th' }));
    b.disabled = !g;
    if (g) {
      const said = sayNumber({ th: g.th, parts: g.parts.flatMap((p) => p.th) });
      b.title = `${said} ${g.tl}`;
      b.setAttribute('aria-label', `${Numbers.commas(g.digit * 10 ** place)}: ${said}`);
      b.addEventListener('click', () => { clearTimeout(numberTimer); speak(said); });
    } else b.setAttribute('aria-hidden', 'true');
    return b;
  }));
  const p = Numbers.numberPhrase(n);
  els.nuTh.textContent = els.nuPlay.dataset.say = sayNumber(p);
  els.nuTr.textContent = p.tl;
  els.nuEn.textContent = `${Numbers.englishNumber(n)} · ${Numbers.thaiDigits(Numbers.commas(n))}`;
  els.nuPlay.classList.toggle('playing', sayingNow(p.th));
  fitNumberSay();
}
function fitNumberSay() {
  fitNumberLine(els.nuTh, els.nuTh.parentElement.clientWidth - els.nuPlay.offsetWidth - 4);
  fitNumberLine(els.nuTr);
  fitNumberLine(els.nuEn);
}
// Its three lines as a card, for the word dialog, as Explore's time is (timeCard).
export function numberCard() {
  const p = Numbers.numberPhrase(state.number);
  return { thai: p.th, translit: p.tl, english: `${Numbers.commas(state.number)} — ${Numbers.englishNumber(state.number)}`, time: true };
}

// ---- Quiz ----
// A number heard, in Thai or in Thai digits, to type; or in digits, its Thai among four (a place out, two digits
// swapped, a digit out: Numbers.decoys). Right, the next comes by itself; wrong, what it was is shown and it
// waits for Next, and it comes back three questions on.
export function nextNumberQuestion() {
  stopNumbers();
  const quiz = (state.numberQuiz ||= { comebacks: [], seq: 0 });
  const dir = numberQuizDir(), set = numberQuizSet();
  if (quiz.dir !== dir || quiz.set !== set) quiz.comebacks = [];
  quiz.comebacks.forEach((c) => { c.in -= 1; });
  const due = quiz.comebacks.findIndex((c) => c.in <= 0);
  let q = due >= 0 ? quiz.comebacks.splice(due, 1)[0].q : Numbers.randomQuestion(set);
  if (due < 0 && q.n === quiz.q?.n) q = Numbers.randomQuestion(set); // not the same twice
  if (dir === 'num' || dir === 'digits') q = { ...q, short: false }; // a number written is the whole number
  Object.assign(quiz, { q, dir, set, typed: '', picked: null, done: false, ok: null, options: dir === 'num' ? shuffled([q, ...Numbers.decoys(q)]) : null, seq: quiz.seq + 1 });
  renderNumberQuiz();
  if (dir === 'listen' || (dir === 'th' && timeSaysOnChange())) speak(sayNumber(Numbers.sayQuestion(q)));
}
const numberWritten = (q, s = q.n) => `${q.set === 'price' ? '฿' : ''}${Numbers.commas(s)}`;
function renderNumberTyped() {
  const { q, dir, typed, done, ok, options } = state.numberQuiz;
  els.nuTyped.hidden = !!options;
  els.nuTyped.className = `nu-typed${done ? (ok ? ' right' : ' wrong') : ''}${typed ? '' : ' empty'}`;
  els.nuTyped.textContent = !typed ? (dir === 'listen' ? 'What number do you hear?' : 'What number is it?') : `${numberWritten(q, typed)}${done ? (ok ? ' ✓' : ' ✗') : ''}`;
  const go = els.nuQPad.lastElementChild;
  if (go) { go.textContent = done ? '›' : '✓'; go.title = done ? 'Next (Enter)' : 'Check (Enter)'; go.setAttribute('aria-label', done ? 'Next' : 'Check'); go.disabled = !done && !typed; }
}
function renderNumberQuiz() {
  const { q, dir, set, options, picked, done, ok } = state.numberQuiz;
  els.numberDirButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.numberDir === dir)));
  els.numberSetButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.numberSet === set)));
  if (!els.nuQPad.firstChild) numberPad(els.nuQPad, (key) => key('Check', '✓', checkNumber, 'nu-key-go'));
  const p = Numbers.sayQuestion(q);
  const digits = dir === 'digits' ? Numbers.thaiDigits(Numbers.commas(q.n)) + (q.set === 'price' ? ' บาท' : '') : numberWritten(q);
  const thaiShown = dir === 'th' || (dir === 'listen' && done);
  els.nuQPrompt.textContent = thaiShown ? p.th : dir === 'listen' ? '' : digits;
  els.nuQPrompt.lang = thaiShown || dir === 'digits' ? 'th' : 'en';
  els.nuQPrompt.className = `time-q-prompt nu-q-prompt${thaiShown ? ' th' : ' figures'}`;
  els.nuQPlay.hidden = (dir === 'num' || dir === 'digits') && !done;
  els.nuQPlay.classList.toggle('big', dir === 'listen' && !done);
  els.nuQPlay.dataset.say = sayNumber(p);
  els.nuQPlay.classList.toggle('playing', sayingNow(p.th));
  const short = q.short ? `, short for ${Numbers.pricePhrase(q.n).th}` : '';
  els.nuQReveal.textContent = !done ? (options ? 'Which is it in Thai?' : '')
    : `${ok ? '' : `${numberWritten(q)}: `}${dir === 'th' || dir === 'listen' ? p.tl : `${p.th} · ${p.tl}`}${short}`;
  els.nuQReveal.classList.toggle('hint', !done);
  els.nuNext.hidden = !options;
  els.nuNext.style.visibility = done && !ok ? '' : 'hidden'; // its room kept
  els.nuQPad.hidden = !!options;
  els.nuAnswers.hidden = !options;
  els.nuAnswers.classList.toggle('locked', done);
  els.nuAnswers.replaceChildren(...(options || []).map((o, i) => {
    const b = Object.assign(popEl('button', 'learn-pill thai-pill', Numbers.sayQuestion(o).th), { type: 'button', lang: 'th' });
    if (done) b.classList.add(o.n === q.n ? 'correct' : i === picked ? 'wrong' : 'dimmed');
    b.addEventListener('click', () => pickNumber(i));
    return b;
  }));
  renderNumberTyped();
  fitNumberQuiz();
}
function fitNumberQuiz() {
  if (numberPage() !== 'quiz' || els.numbersSection.hidden) return;
  fitTimeText(els.nuQPrompt, els.nuQPlay, 18, els.numbersSection);
  [els.nuQReveal, ...els.nuAnswers.children].forEach((el) => fitNumberLine(el));
}
function checkNumber() {
  const quiz = state.numberQuiz;
  if (!quiz) return;
  if (quiz.done) nextNumberQuestion();
  else if (quiz.typed) numberAnswered(quiz.typed === String(quiz.q.n));
}
function pickNumber(i) {
  const quiz = state.numberQuiz;
  if (!quiz?.options || quiz.done || !quiz.options[i]) return;
  quiz.picked = i;
  numberAnswered(quiz.options[i].n === quiz.q.n);
}
async function numberAnswered(ok) {
  const quiz = state.numberQuiz;
  Object.assign(quiz, { done: true, ok });
  bumpDay('qn', ok); // Progress
  if (!ok) quiz.comebacks.push({ q: quiz.q, in: 4 }); // three others between
  renderNumberQuiz();
  const { seq } = quiz;
  const here = () => state.numberQuiz === quiz && quiz.seq === seq && state.view === 'numbers' && numberPage() === 'quiz';
  // Written, it's said now; heard wrong, it's said again beside its Thai.
  if (timeSaysOnChange() && (quiz.options || quiz.dir === 'digits' || !ok)) speak(sayNumber(Numbers.sayQuestion(quiz.q)));
  if (!ok || !autoNextOn()) return; // Settings' switch, the app's one since 2026-12-20: off, it waits for Next
  // On after Cards' pause, or half a second after the voice if that's later (not the clip's end: it has a second
  // and more of silence).
  const th = Numbers.sayQuestion(quiz.q).th;
  await wait(getSettings().learnPauseMs);
  while (here() && sayingNow(th)) { await wait(100); if (!sayingNow(th)) await wait(500); }
  if (here()) nextNumberQuestion();
}
export function handleNumberKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const page = numberPage();
  if (page === 'learn') return;
  const quiz = page === 'quiz' && state.numberQuiz;
  const k = Numbers.westernDigits(e.key); // a Thai keyboard's digits too
  if (e.key.toLowerCase() === 'p') speak(quiz ? (quiz.done || !['num', 'digits'].includes(quiz.dir) ? els.nuQPlay.dataset.say : '') : els.nuTh.textContent);
  else if (quiz?.options && /^[1-4]$/.test(k)) pickNumber(+k - 1);
  else if (/^\d$/.test(k)) typeNumber(k);
  else if (e.key === 'Backspace') { e.preventDefault(); typeNumber('⌫'); }
  else if (quiz && e.key === 'Enter' && (quiz.done || !quiz.options)) { e.preventDefault(); checkNumber(); }
}

// ---- Learn ----
function renderNumbersLearn() {
  const text = lessonText, sub = lessonSub, row = lessonRow;
  const numberChip = (n, label = '', p = Numbers.numberPhrase(n)) => { sayNumber(p); return lessonChip({ thai: p.th, translit: p.tl, english: Numbers.commas(n) }, label || Numbers.commas(n)); };
  const nums = (...list) => lessonChips(list.map((n) => numberChip(n)), list.some((n) => n > 999 && n % 1000000) ? 'nu-long' : ''); // a long one's row to itself
  const word = (deck, th, label) => { const c = allDecks.find((d) => d.id === deck)?.cards.find((x) => x.thai === th); return c && lessonChip(c, label || c.english); };
  const words = (...list) => lessonChips(list.map((w) => word(...w)));
  const said = (th, translit, parts, label) => { sayNumber({ th, parts }); return lessonChip({ thai: th, translit, english: label }, label); };
  const explore = (n) => lessonPractise(`Try it: Explore ${Numbers.commas(n)}`, () => { state.number = n; goNumberPage('explore'); });
  const quiz = (label, dir, set) => lessonPractise(`Practise: ${label}`, () => { setPreferences({ numberQuizDir: dir, numberQuizSet: set }); state.numberQuiz = null; goNumberPage('quiz'); });
  const BIG = 'numbers-big-numbers-counting', MONEY = 'shopping-money';
  buildLesson(els.numbersLearn, [
    ['ninety-nine', 'One to ninety-nine', [
      text('Ten words make all of these: one to nine, and สิบ, ten.'),
      nums(1, 2, 3, 4, 5, 6, 7, 8, 9, 10),
      text('The teens are ten and the number: สิบสอง is ten-two. The tens are the number and ten: สามสิบ is three-ten.'),
      nums(12, 15, 30, 45, 90),
      sub('Two to watch:'),
      text('A one at the end of a bigger number is เอ็ด, not หนึ่ง. And twenty is ยี่สิบ, not สองสิบ.'),
      nums(11, 20, 21, 22, 31),
      row(explore(21), quiz('hear 1–99', 'listen', '99')),
    ]],
    ['thousands', 'Hundreds and thousands', [
      text('ร้อย is a hundred and พัน a thousand. Say the biggest first and carry on down. There’s no “and”, and a place with a nought is just left out.'),
      nums(100, 250, 999, 1000, 2500, 3060),
      text('The final one is เอ็ด here too: 101 is หนึ่งร้อยเอ็ด.'),
      text('A hundred or a thousand on its own often drops its หนึ่ง: ร้อย, พัน.'),
      row(explore(3060), quiz('hear hundreds', 'listen', '999')),
    ]],
    ['big', 'Ten thousand to millions', [
      text('English counts big numbers in thousands: ten thousand, a hundred thousand. Thai has a word for each place, so the thousands stop at nine.'),
      lessonChips([[1000, '1,000'], [10000, '10,000'], [100000, '100,000'], [1000000, '1,000,000']].map(([n, l]) => word(BIG, Numbers.PLACES[String(n).length - 1].th, l))),
      text('So 25,000 isn’t “twenty-five thousand”: it’s two หมื่น and five พัน. And 250,000 is two แสน and five หมื่น.'),
      nums(12000, 25000, 250000, 480000),
      sub('A way to hear it:'),
      text('Count the noughts. พัน has three, หมื่น four, แสน five, ล้าน six.'),
      text('From a million up, say how many millions, then ล้าน, and start again for the rest. A billion is a thousand million.'),
      nums(10000000, 70000000, 1000000000),
      row(explore(250000), quiz('hear big numbers', 'listen', 'big')),
    ]],
    ['prices', 'Prices', [
      text('The number, then บาท. In a shop บาท is often left off.'),
      lessonChips([20, 120, 1290].map((n) => numberChip(n, `฿${Numbers.commas(n)}`, Numbers.pricePhrase(n))), 'nu-long'),
      sub('The short way:'),
      text('A round price loses its last word, and a one at the front: พันห้า is 1,500, not 1,005. The last number is always the next place down.'),
      lessonChips([1500, 12000, 25000, 350000].map((n) => numberChip(n, `฿${Numbers.commas(n)}`, Numbers.pricePhrase(n, true)))),
      sub('Asking, and each:'),
      words([MONEY, 'เท่าไหร่'], [MONEY, 'กี่บาท'], ['classifiers-patterns', 'ลูกละยี่สิบบาท']),
      text('กว่า after a number is “and something”: over three hundred, but not four.'),
      lessonChips([said('สามร้อยกว่าบาท', 'sǎam-rɔ́ɔi gwàa bàat', ['สาม', 'ร้อย', 'กว่า', 'บาท'], '300-odd baht')]),
      row(quiz('hear prices', 'listen', 'price')),
    ]],
    ['other', 'Decimals and first, second, third', [
      text('A decimal point is จุด, and the digits after it are read one at a time.'),
      lessonChips([said('สามจุดห้า', 'sǎam jùt hâa', ['สาม', 'จุด', 'ห้า'], '3.5'), said('เจ็ดเปอร์เซ็นต์', 'jèt pəə-sen', ['เจ็ด', 'เปอร์เซ็นต์'], '7%')]),
      text('ที่ before a number makes it first, second, third.'),
      words([BIG, 'ที่หนึ่ง'], [BIG, 'ที่สอง'], [BIG, 'ที่สาม']),
    ]],
    ['digits', 'Thai digits', [
      text('Most Thai writing uses the digits you know. You’ll still see these on official papers, temple signs and some prices.'),
      lessonChips(Numbers.DIGITS.map((d, i) => lessonChip({ thai: Numbers.thaiDigits(i), translit: d.tl, english: String(i), say: d.th }, String(i)))),
      text('They work as ours do: ๒๕๐ is 250. Mind ๔ and ๕: five has the extra curl.'),
      row(quiz('read Thai digits', 'digits', '99')),
    ]],
  ], 'numbers');
}
