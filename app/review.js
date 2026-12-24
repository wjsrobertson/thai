// Review items and FSRS: what's saved for a card, and when it's next due (docs/review-design.md).
import { toneOfTranslit } from './cards.js';
import { PROGRESS_SOLID } from './day-log.js';
import { DAY, HOUR, MINUTE, state } from './state.js';
import { getSettings, loadStore, saveStore } from './store.js';
import { clamp } from './ui.js';

// ---------- review items & FSRS ----------
// Progress is kept per item: one card (by cardKey) in one direction, 'th-en' (see the Thai,
// recall the meaning) or 'en-th' (see the English, produce the Thai). Items live in store.items,
// global across decks, so a word that appears in several decks is learned once.
// Item fields: s stability (days), d difficulty (1–10), due, last (ms), reps, lapses,
// mc / mcOk (multiple-choice answers / was the last one right), rc (recall answers),
// u (th-en only: the en-th item is unlocked).
// Scheduling is FSRS-5 with its default parameters (see docs/review-design.md), plus three
// changes made 2026-10-06 because the defaults felt far too long for a beginner (scheduleItem,
// gradeItem):
//  - Hard means "only just": the next gap is at most 1.2× the last one, and at least a day longer.
//  - A correct multiple-choice answer counted as Hard (recognition is weaker evidence than recall)
//    till 2026-12-02; now Good, but a new item's first wait is Settings' Recognised (scheduleItem).
//  - Answers repeated on the same study day don't lengthen the gap; only the first one each day
//    does. Misses on the same day still shorten it.

const FSRS_W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
  1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const FSRS_DECAY = -0.5;
const FSRS_FACTOR = 19 / 81;             // with DECAY, makes retrievability 90% after S days
export const DAY_ROLLOVER_HOURS = 4;            // a study day runs 4 am to 4 am, so late-night reviews count for that day

export const itemKeyOf = (key, dir) => `${key}##${dir}`;
export const splitItemKey = (itemKey) => itemKey.split('##');

function getItem(itemKey) {
  return loadStore().items?.[itemKey] || null;
}

export const fsrsR = (days, s) => Math.pow(1 + FSRS_FACTOR * days / s, FSRS_DECAY);   // retrievability
const fsrsInterval = (s, retention) => (s / FSRS_FACTOR) * (Math.pow(retention, 1 / FSRS_DECAY) - 1);
const fsrsClampD = (d) => Math.min(10, Math.max(1, d));
const fsrsInitD = (g) => fsrsClampD(FSRS_W[4] - Math.exp(FSRS_W[5] * (g - 1)) + 1);

function fsrsNextD(d, g) {
  const damped = d - FSRS_W[6] * (g - 3) * (10 - d) / 9;
  return fsrsClampD(FSRS_W[7] * fsrsInitD(4) + (1 - FSRS_W[7]) * damped);   // mean reversion
}

function fsrsRecallS(d, s, r, g) {
  const hard = g === 2 ? FSRS_W[15] : 1;
  const easy = g === 4 ? FSRS_W[16] : 1;
  return s * (Math.exp(FSRS_W[8]) * (11 - d) * Math.pow(s, -FSRS_W[9]) * (Math.exp(FSRS_W[10] * (1 - r)) - 1) * hard * easy + 1);
}

function fsrsForgetS(d, s, r) {
  return Math.min(s, FSRS_W[11] * Math.pow(d, -FSRS_W[12]) * (Math.pow(s + 1, FSRS_W[13]) - 1) * Math.exp(FSRS_W[14] * (1 - r)));
}

// The item after grading it g (1 Again, 2 Hard, 3 Good, 4 Easy) at `now`. Pure: doesn't save.
// `mc`: a multiple-choice answer (Recognition; Type's Listen). A correct one is Good, but a new item's
// first wait is Settings' Recognised (waitHardDays, 1 day), so the first check is the next day; on the
// same day it leaves the item as it was. Till 2026-12-02 it was Hard, which caps each gap at 1.2× the
// last: a letter right every time it came up took 17 reviews and 4½ months to be solid (Progress). The
// user: "4.5 months is way too long", "why does it count as hard at all? it is ridiculous". As Good:
// waits of 1 → 4 → 14 → 43 days, solid after 4 right answers on 4 days (day 19). The same-day rule kept
// (the user: "count as good, keep the same-day rule").
function scheduleItem(prev, grade, now, { mc = false } = {}) {
  const it = { ...(prev || {}) };
  const retention = getSettings().retention;
  const g = grade;
  if (it.s == null) {
    // A new item: Hard and Easy (FSRS Good) start from Settings → Review's first waits, as the
    // stability whose interval is that many days; FSRS grows it from there. Others: FSRS's own.
    // A right pick in Recognition starts from the Recognised wait (waitHardDays), as when it was Hard.
    const first = mc && g > 1 ? getSettings().waitHardDays : { 2: getSettings().waitHardDays, 3: getSettings().waitEasyDays }[g];
    it.s = first ? first / fsrsInterval(1, retention) : FSRS_W[g - 1];
    it.d = fsrsInitD(g);
  } else {
    const days = Math.max(0, (now - it.last) / DAY);
    const sameDay = dayKey(now) === dayKey(it.last);
    if (sameDay && mc && grade > 1) {
      it.reps = (it.reps || 0) + 1; // a correct multiple-choice repeat on the same day: no change
      return it;
    }
    const d = it.d;
    it.d = fsrsNextD(d, g);
    if (sameDay) {
      // Same study day: FSRS's short-term update, but never upwards, so repeating a word (another
      // Test round, a requeue) doesn't push it further out. Misses and Hard still shorten it.
      it.s *= Math.min(1, Math.exp(FSRS_W[17] * (g - 3 + FSRS_W[18])));
    } else if (g === 1) {
      it.s = fsrsForgetS(d, it.s, fsrsR(days, it.s));
      it.lapses = (it.lapses || 0) + 1;
    } else {
      it.s = fsrsRecallS(d, it.s, fsrsR(days, it.s), g);
    }
    if (g === 2) {
      // Hard: at most 1.2× the last gap, and at least a day more than it. The last gap is the one
      // the item was given, or the time since its last review if that's longer (reviewed late).
      const gap = Math.max(days, (prev.due - prev.last) / DAY || 0);
      const cap = Math.max(Math.round(gap) + 1, Math.round(gap * 1.2));
      it.s = Math.min(it.s, cap / fsrsInterval(1, retention)); // the stability whose interval is `cap`
    }
  }
  it.s = Math.max(0.01, Math.round(it.s * 1000) / 1000);
  it.d = Math.round(it.d * 1000) / 1000;
  const interval = Math.max(1, Math.round(fsrsInterval(it.s, retention)));
  it.due = g === 1 ? now + getSettings().waitAgainMin * MINUTE : now + interval * DAY; // Again: Settings → Review
  it.last = now;
  it.reps = (it.reps || 0) + 1;
  return it;
}

// Grade an item and save it. mode: 'mc' (multiple choice) or 'recall'. deckId: where the card was
// met, for the per-deck new-card count.
export function gradeItem(key, dir, g, { mode = 'recall', deckId = null, now = Date.now() } = {}) {
  const itemKey = itemKeyOf(key, dir);
  const prev = getItem(itemKey);
  const it = scheduleItem(prev, g, now, { mc: mode === 'mc' });
  if (mode === 'mc') {
    it.mc = (it.mc || 0) + 1;
    it.mcOk = g > 1;
  } else {
    it.rc = (it.rc || 0) + 1;
  }
  // A word's en-th item unlocks once its meaning has been recalled after a gap of a day or more.
  if (dir === 'th-en' && g > 1 && prev?.last && now - prev.last >= 0.9 * DAY) it.u = 1;
  // For Progress (2026-12-01): the last 8 answers, right (1) or not (0), for Words that keep slipping;
  // when it first became solid (PROGRESS_SOLID days), for Words known over time.
  it.h = ((prev?.h || '') + (g > 1 ? '1' : '0')).slice(-8);
  // Every wrong answer (2026-12-07): lapses count only a miss after a day or more away, so the Tones
  // card showed 100% for tones the user had got wrong on the day (the user: "the tones show up at
  // 100% each - although I got some wrong"). Items from before start from their best guess.
  it.miss = itemMisses(prev || {}) + (g > 1 ? 0 : 1);
  if (!it.solidAt && (it.s || 0) >= PROGRESS_SOLID) it.solidAt = now;
  const store = loadStore();
  (store.items ||= {})[itemKey] = it;
  const day = dayLog(store, now);
  day.g = (day.g || 0) + 1;
  if (g > 1) day.ok = (day.ok || 0) + 1;
  if (prev?.last && now - prev.last >= 7 * DAY) { // remembered after a week away (Progress)
    day.aw = (day.aw || 0) + 1;
    if (g > 1) day.awok = (day.awok || 0) + 1;
  }
  if (!prev) {
    day.n = (day.n || 0) + 1;
    if (deckId) (day.nd ||= {})[deckId] = (day.nd?.[deckId] || 0) + 1;
  }
  if (key.startsWith('abc:tones:')) { // each tone's answers by day (2026-12-13), for Progress's last 4 weeks
    const card = state.cardIndex.get(key)?.card;
    if (card) {
      const tone = toneOfTranslit(card.translit);
      day.tn ||= {};
      day.tn[tone] = (day.tn[tone] || 0) + 1;
      if (g > 1) day.tn[`${tone}ok`] = (day.tn[`${tone}ok`] || 0) + 1;
    }
  }
  saveStore(store);
  return it;
}

// An item's wrong answers. Items graded before `miss` was kept (2026-12-07): the more of its lapses
// and the misses among its last 8 answers, the closest guess the store allows.
export function itemMisses(it) {
  return it.miss ?? Math.max(it.lapses || 0, (it.h || '').split('0').length - 1);
}

// Study days: 4 am to 4 am local time.
export function dayKey(ts = Date.now()) {
  const d = new Date(ts - DAY_ROLLOVER_HOURS * HOUR);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function endOfStudyDay(ts = Date.now()) {
  const d = new Date(ts - DAY_ROLLOVER_HOURS * HOUR);
  d.setHours(0, 0, 0, 0);
  return d.getTime() + DAY + DAY_ROLLOVER_HOURS * HOUR;
}

// Today's counters in store.daily (g gradings, ok correct, n new items, nd new per deck; rv, due
// reviews done, until Review's daily maximum went on 2026-10-08). Keeps the last 400 days (60 till
// 2026-12-01, when Progress's streak and calendar came). Progress's own (bumpDay, noteStudyTime):
// aw/awok gradings a week or more after the last and those right, v Vocabulary answers, qt/qtok and
// qc/qcok Time's and Classifiers' quiz answers and those right, wr/wrok Write's checks (wa, w and
// one wok for the two of them till 2026-12-13: dayAway, dayWrite), sr stories read,
// t seconds by part ({ cards, vocab, stories, quiz, write, other }), tn the Tones flashcards' answers by
// tone and those right ({ low, lowok, … }, from 2026-12-13), tq and tl the same for Tones' Read and Listen quizzes
// (from 2026-12-14); qd/qdok Time's Date quiz, qn/qnok Numbers', gq/gqok Grammar's, and gc Grammar's by chapter ({ no, nook, … })
// (from 2026-12-16); sp Tones' Speak by tone, as tl (from 2026-12-17: spCount).
export function dayLog(store, now = Date.now()) {
  store.daily ||= {};
  const key = dayKey(now);
  if (!store.daily[key]) {
    store.daily[key] = {};
    const keys = Object.keys(store.daily);
    for (const old of keys.slice(0, Math.max(0, keys.length - 400))) delete store.daily[old];
  }
  return store.daily[key];
}

// One-off (2026-10-05): per-deck Leitner progress becomes th-en items. Box → rough stability; due
// dates are kept. Cards already reviewed skip multiple choice (rc: 1); box 2+ unlocks en-th.
export function migrateLeitnerToItems() {
  const store = loadStore();
  const done = new Set(store.settingsMigrations || []);
  if (done.has('fsrs-items')) return;
  const items = store.items || {};
  const stabilityForBox = [0, 1, 3, 7, 14, 30];
  const now = Date.now();
  for (const prog of Object.values(store.decks || {})) {
    for (const [key, p] of Object.entries(prog?.cards || {})) {
      if (!p || !(p.seen > 0)) continue;
      const itemKey = itemKeyOf(key, 'th-en');
      const s = stabilityForBox[clamp(p.box || 1, 1, 5)];
      if (items[itemKey] && items[itemKey].s >= s) continue; // the same card may be further on in another deck
      items[itemKey] = { s, d: 5, due: p.dueAt || now, last: p.lastSeen || now, reps: p.seen, lapses: 0, rc: 1, ...(p.box >= 2 ? { u: 1 } : {}) };
    }
  }
  store.items = items;
  delete store.decks;
  done.add('fsrs-items');
  store.settingsMigrations = [...done];
  saveStore(store);
}
