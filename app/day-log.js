// What you did each day: answers, time, stories read, streaks.
import * as Backup from '../backup.js';
import { onAlphaQuiz } from './alphabet-quiz.js';
import { clfPage } from './classifiers.js';
import { grammarPage } from './grammar-page.js';
import { isScriptPiece, isScriptSpelling, vocabIndex } from './known.js';
import { numberPage } from './numbers-page.js';
import { TONE_LABELS } from './progress.js';
import { dayKey, dayLog } from './review.js';
import { DAY, els, state } from './state.js';
import { getPreferences, loadStore, saveStore } from './store.js';
import { storyShown } from './stories.js';
import { timePage } from './time-page.js';
import { tonePage } from './tones-page.js';
import { isPhraseCard } from './word-dialog.js';

// ---------- Progress (2026-12-01) ----------
// The user's call: "A progress page in More... before Settings", then, of the mock-up (the Progress
// page mock-up artifact), "That looks insanely good. please implement as-is, as best you can". One page
// of panels from what the app keeps: how much everyday Thai your words cover (the headline), the habit
// (streak, 12 weeks of days, this week against last, where the time went), words known over time,
// flashcards by how well they're held, the words that keep slipping, the Alphabet's letters, the
// tones, stories and classifiers. What it needed and the app didn't keep (store.daily's own counters,
// an item's last answers and when it became solid, stories read) is kept from 2026-12-01.

export const PROGRESS_SOLID = 21; // days of stability: "remembered for 3 weeks or more"
const PROGRESS_YOUNG = 7;
export const PROGRESS_DAYS = 84;  // the calendar's and the chart's 12 weeks
// Where the time went: the parts of the app, by what's on screen (progressPart).
export const PROGRESS_PARTS = [
  ['cards', 'Cards', 'var(--accent)'], ['vocab', 'Vocabulary', 'var(--good)'], ['stories', 'Stories', 'var(--easy)'],
  ['quiz', 'Quizzes', 'var(--tone-high)'], ['write', 'Write and Typing', 'var(--again)'], ['other', 'Lists and browsing', 'var(--muted)'],
];

// A counter in today's log, and its right ones (store.daily: dayLog).
export function bumpDay(field, ok = null) {
  const store = loadStore();
  const day = dayLog(store);
  day[field] = (day[field] || 0) + 1;
  if (ok) day[`${field}ok`] = (day[`${field}ok`] || 0) + 1;
  saveStore(store);
}

// A story read: aloud to its last line (readStories), or open half a minute with its last line seen
// (watchStoryEnd). Each story once a day in the log; store.storiesRead keeps when each was last read.
export function markStoryRead(id) {
  const store = loadStore();
  const last = store.storiesRead?.[id];
  (store.storiesRead ||= {})[id] = Date.now();
  if (!last || dayKey(last) !== dayKey()) {
    const day = dayLog(store);
    day.sr = (day.sr || 0) + 1;
  }
  saveStore(store);
}
let storyWatch = null; // { id, at, seen, io }
export function watchStoryEnd(id) {
  storyWatch?.io.disconnect();
  const rows = els.readerLines.querySelectorAll('.reader-line');
  const lastRow = rows[rows.length - 1];
  if (!lastRow) return void (storyWatch = null);
  const w = { id, at: Date.now(), seen: false, io: null };
  w.io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) w.seen = true; });
  w.io.observe(lastRow);
  storyWatch = w;
}
function checkStoryWatch() {
  const w = storyWatch;
  if (!w || !w.seen || Date.now() - w.at < 30 * 1000) return;
  if (storyShown() && state.readingId === w.id) markStoryRead(w.id);
  w.io.disconnect();
  storyWatch = null;
}

// Time spent, by part: every 15 seconds the page is in view and was touched in the last 90 (or a story
// is being read aloud), 15 seconds to what's on screen. Kept in memory and written once a minute, and
// when the page is hidden.
const PROGRESS_TICK = 15;
let lastTouch = 0;
let studyPending = {};
export const dropStudyTime = () => { studyPending = {}; };
function progressPart() {
  if (storyShown() || state.storyReading.active) return 'stories';
  if (state.vocabRun || state.view === 'vocab') return 'vocab';
  if (state.view === 'flashcards') return 'cards';
  if (state.view === 'alphabet' && getPreferences().alphaPage === 'write') return 'write';
  if (state.view === 'typing') return 'write'; // the script by hand, as Write (2026-12-09)
  if ((state.view === 'time' && timePage() === 'quiz') || (state.view === 'classifiers' && clfPage() === 'quiz') || (state.view === 'tones' && ['read', 'listen', 'speak'].includes(tonePage())) || (state.view === 'grammar' && grammarPage() === 'quiz') || (state.view === 'numbers' && numberPage() === 'quiz') || onAlphaQuiz()) return 'quiz';
  if (state.view === 'reading') return 'stories';
  return 'other';
}
function noteStudyTime() {
  checkStoryWatch();
  if (document.visibilityState !== 'visible') return;
  if (Date.now() - lastTouch > 90 * 1000 && !state.storyReading.active) return;
  if (state.view === 'home' || state.settingsOpen) return; // looking at the numbers isn't studying
  const part = progressPart();
  studyPending[part] = (studyPending[part] || 0) + PROGRESS_TICK;
}
export function flushStudyTime() {
  if (!Object.keys(studyPending).length) return;
  const store = loadStore();
  const day = dayLog(store);
  day.t ||= {};
  for (const [part, sec] of Object.entries(studyPending)) day.t[part] = (day.t[part] || 0) + sec;
  studyPending = {};
  saveStore(store);
}
export function bindProgress() {
  const touch = () => { lastTouch = Date.now(); };
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchmove']) document.addEventListener(type, touch, { capture: true, passive: true });
  setInterval(noteStudyTime, PROGRESS_TICK * 1000);
  setInterval(flushStudyTime, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushStudyTime(); });
  window.addEventListener('pagehide', flushStudyTime);
}

// ----- the numbers -----

// The days of the log from `n - 1` days ago to today, oldest first: { key, ts, d } (d the counters, or {}).
export function progressDays(n, daily = Backup.combinedDaily(loadStore())) { // this device's days and others' merged in (backup.js)
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const ts = Date.now() - i * DAY;
    const key = dayKey(ts);
    out.push({ key, ts, d: daily[key] || {} });
  }
  return out;
}
// Stories' lines heard (sl) and built (sb) count too (2026-12-01).
// `ty`/`tyok`: words typed in Typing, and those with no slip (2026-12-09).
// Gradings a week or more after the last, and Write's checks: [how many, how many right]. Till 2026-12-13
// both kept their right ones as `wok` (wa's, and bumpDay('w')'s), so each had the other's. A day with only
// one of them is still right; one with both can't be told apart, so it's left out of the shares.
export const dayAway = (d) => [(d.aw || 0) + (d.w ? 0 : d.wa || 0), (d.awok || 0) + (d.w ? 0 : d.wa ? d.wok || 0 : 0)];
export const dayWrite = (d) => [(d.wr || 0) + (d.wa ? 0 : d.w || 0), (d.wrok || 0) + (d.wa ? 0 : d.w ? d.wok || 0 : 0)];
// `gq`/`gqok`: Grammar's Quiz (2026-12-16); `qd`/`qdok`: Time's Date Quiz, `qn`/`qnok`: Numbers' (the same day).
// Tones' Speak: [words said, those right] (the day's `sp`, by tone: 2026-12-17).
const daySpoke = (d) => ['', 'ok'].map((ok) => TONE_LABELS.reduce((a, [t]) => a + (d.sp?.[t + ok] || 0), 0));
export const dayAnswers = (d) => (d.g || 0) + (d.v || 0) + (d.qt || 0) + (d.qd || 0) + (d.qn || 0) + (d.qc || 0) + (d.gq || 0) + (d.w || 0) + (d.wr || 0) + (d.sl || 0) + (d.sb || 0) + (d.ty || 0) + daySpoke(d)[0];
export const dayRight = (d) => [(d.ok || 0) + (d.qtok || 0) + (d.qdok || 0) + (d.qnok || 0) + (d.qcok || 0) + (d.gqok || 0) + dayWrite(d)[1] + (d.slok || 0) + (d.sbok || 0) + (d.tyok || 0) + daySpoke(d)[1], (d.g || 0) + (d.qt || 0) + (d.qd || 0) + (d.qn || 0) + (d.qc || 0) + (d.gq || 0) + dayWrite(d)[0] + (d.sl || 0) + (d.sb || 0) + (d.ty || 0) + daySpoke(d)[0]];
export const daySeconds = (d, parts = null) => Object.entries(d.t || {}).reduce((a, [p, s]) => a + (!parts || parts.includes(p) ? s : 0), 0);
// A day studied: an answer, a story read, or two minutes on anything but browsing.
export const dayStudied = (d) => dayAnswers(d) > 0 || (d.sr || 0) > 0 || daySeconds(d) - (d.t?.other || 0) >= 120;
// How much: answers, with a story read worth 10 and a minute of study 3.
export const dayScore = (d) => dayAnswers(d) + 10 * (d.sr || 0) + Math.round((daySeconds(d) - (d.t?.other || 0)) / 20);

export function progressStreaks() {
  const days = progressDays(400);
  let best = 0;
  let run = 0;
  for (const { d } of days) {
    run = dayStudied(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  // Now: up to today, or up to yesterday while today has nothing yet.
  let now = 0;
  for (let i = days.length - (dayStudied(days[days.length - 1].d) ? 1 : 2); i >= 0 && dayStudied(days[i].d); i--) now += 1;
  return { now, best };
}

// The words you know: marked known in Vocabulary, or a word's card solid on Flashcards (its meaning
// remembered for PROGRESS_SOLID days or more). Thai -> when (knownSince or knownAt, or when it became solid).
export function progressKnown() {
  const store = loadStore();
  const index = vocabIndex();
  const out = new Map();
  for (const [thai, k] of Object.entries(store.known || {})) {
    if (k === 1 && !index.get(thai)?.phrase && !isScriptSpelling(thai)) out.set(thai, store.knownSince?.[thai] || store.knownAt?.[thai] || 0); // when first known, not when last asked (markKnown)
  }
  for (const [ik, it] of Object.entries(store.items || {})) {
    if (!ik.endsWith('##th-en') || (it.s || 0) < PROGRESS_SOLID || ik.startsWith('abc:')) continue;
    const key = ik.slice(0, -7);
    const card = state.cardIndex.get(key)?.card;
    if (!card || isPhraseCard(card) || out.has(card.thai) || isScriptPiece(card)) continue; // a vowel's card (อา) isn't the word's
    out.set(card.thai, it.solidAt || it.last || 0);
  }
  return out;
}

// A card's strength by its meaning's item: 0 not yet, 1 learning, 2 young, 3 solid.
export const strengthOf = (it) => (!it ? 0 : (it.s || 0) >= PROGRESS_SOLID ? 3 : (it.s || 0) >= PROGRESS_YOUNG ? 2 : 1);
