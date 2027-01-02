// Home: progress's panels.
import { CHAPTERS as GRAMMAR_CHAPTERS } from '../grammar.js';
import { CLASS_NAMES, TABLE_COLUMNS } from '../tones.js';
import { alphaPageNow, goAlphaPage } from './alphabet-learn.js';
import { ALPHA_QUIZZES, alphaQuizRates, aqKeyName, aqText } from './alphabet-quiz.js';
import { addToneDrill, alphaSets, setAlphaSet, VOWEL_GROUPS, VOWEL_SECTIONS } from './alphabet.js';
import { toneOfTranslit } from './cards.js';
import { clfData, loadClf, showClfPop } from './classifiers.js';
import { cardKey } from './data.js';
import {
  dayAnswers, dayAway, dayRight, dayScore, daySeconds, dayStudied, dayWrite, flushStudyTime, PROGRESS_DAYS, PROGRESS_PARTS, progressDays,
  progressKnown, progressStreaks, strengthOf,
} from './day-log.js';
import { isScriptPiece, knownLook, loadVocabFreq, vocabFreq, vocabIndex, vocabLeftOut, vocabWordCard } from './known.js';
import { CHART_CLASSES, TONE_CHART } from './lessons.js';
import { showLetterPop, showVowelPop } from './letter-dialogs.js';
import { goTo, nudgeTopEdge, sectionEngines, setView } from './nav.js';
import { DAY_ROLLOVER_HOURS, endOfStudyDay, itemKeyOf, itemMisses } from './review.js';
import { setupPending } from './setup.js';
import { DAY, els, HOUR, state } from './state.js';
import { getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { showStoryPop } from './stories.js';
import { storyById } from './story-lists.js';
import { goStoryPage } from './story-practice.js';
import { TONE_RULE_ID, toneEar, toneRules } from './tones-page.js';
import { commonConsonants, letterStrength, openToneDeck, openTonePage, openTrySet, toneDeckProgress, trySuggestions } from './try-next.js';
import { progressTyping } from './typing-page.js';
import { cap, EINK, fmtCount, pEl, plural, TOUCH_SCREEN } from './ui.js';
import { openVocabMarking } from './vocab-lists.js';
import { openVocabStories, vocabStorySets } from './vocab-stories.js';
import { isPhraseCard, showWordPop } from './word-dialog.js';
import { familiesReady, familyName, familyOfDay, loadFamilies, openFamilyOfDay } from './word-family.js';

const TRY_ROWS = 2; // the suggestions under the main one, before Show more
const TRY_MORE = 3; // and how many each Show more adds
let tryShown = TRY_ROWS; // kept while on Home (a redraw doesn't fold it); setView starts it again
export const foldTryNext = (rows = TRY_ROWS) => { tryShown = rows; };
export const tryNextShown = () => tryShown;
function progressTryNext(known) {
  const list = trySuggestions(known);
  if (!list.length) return null;
  const p = pEl('section', 'pg-panel pg-wide pg-try');
  const start = (s) => () => {
    const store = loadStore();
    (store.tryDone ||= {})[s.kind] = Date.now();
    saveStore(store);
    s.go();
  };
  const [main, ...rest] = list;
  const go = pEl('button', 'pg-btn pg-fill', main.label);
  go.type = 'button';
  go.addEventListener('click', start(main));
  p.append(pEl('span', 'pg-try-head', 'Try next'), pEl('h2', 'pg-try-title', main.title), pEl('p', 'pg-try-why', main.why), go);
  if (rest.length) {
    const or = pEl('div', 'pg-try-or');
    // No "Or" over them (2026-12-02, the user: "we don't need it"); the rule over each says enough.
    const row = (s) => {
      const b = pEl('button', 'pg-try-alt');
      b.type = 'button';
      b.append(pEl('span', 'pg-try-alt-title', s.title), pEl('span', 'pg-try-alt-why', s.why), pgOpen());
      b.addEventListener('click', start(s));
      return b;
    };
    or.append(...rest.slice(0, tryShown).map(row));
    // Show more (2026-12-13, the user's idea): the next ones under those there, till there are no more.
    if (rest.length > tryShown) {
      const more = pgShow('Show more', 'pg-try-more');
      more.addEventListener('click', () => {
        const rows = rest.slice(tryShown, tryShown + TRY_MORE).map(row);
        tryShown += TRY_MORE;
        more.before(...rows);
        if (!TOUCH_SCREEN) rows[0].focus({ preventScroll: true }); // a keyboard goes on from the first new one
        if (tryShown >= rest.length) more.remove();
      });
      or.append(more);
    }
    p.append(or);
  }
  return p;
}
export const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const svgEsc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const progressObservers = [];
// A chart drawn at its box's size, again when that changes.
function progressFig(cls, label, draw) {
  const fig = pEl('div', `pg-fig ${cls}`);
  fig.setAttribute('role', 'img');
  fig.setAttribute('aria-label', label);
  const ro = new ResizeObserver(() => { if (fig.clientWidth) fig.innerHTML = draw(fig.clientWidth, fig.clientHeight); });
  ro.observe(fig);
  progressObservers.push(ro);
  return fig;
}
// The way into the app's pages, one look all over Home (2026-12-13, the user: "sometimes there is a button,
// sometimes an arrow. the arrow looks like the expand arrow, so I never know what is going to happen"):
// an outlined Open at the right, on a heading (pgLink) or a row (pgOpen, the whole row tappable). What
// unfolds in place is amber words and a ▾ (pgShow). It was a › on both, from 2026-12-02.
export const RATE_DAYS = 28; // how often you're right, all over Home and Typing: the last 4 weeks
const pgOpen = () => pEl('span', 'pg-open', 'Open');
export function pgLink(h, go, what = h.querySelector('b')?.textContent || h.textContent) {
  const row = pEl('div', `pg-head${h.matches('.pg-sub') ? ' pg-head-sub' : ''}`);
  h.parentNode?.replaceChild(row, h);
  const b = pEl('button', 'pg-open', 'Open');
  b.type = 'button';
  b.setAttribute('aria-label', `Open ${what}`);
  b.addEventListener('click', () => pgGo(go)); // from the top of that page
  row.append(h, b);
  return row;
}
// More of the page, here: "Show more ▾".
function pgShow(text, cls = '') {
  const b = pEl('button', `pg-show ${cls}`.trim());
  b.type = 'button';
  const caret = pEl('span', 'pg-show-caret', '▾');
  caret.setAttribute('aria-hidden', 'true');
  b.append(pEl('span', '', text), caret);
  return b;
}
function pgGo(go) {
  Promise.resolve(go()).then(() => {
    window.scrollTo(0, 0);
    nudgeTopEdge();
  });
}
export function progressPanel(title, cls = '') {
  const p = pEl('section', `pg-panel ${cls}`.trim());
  p.append(pEl('h2', 'pg-title', title));
  return p;
}
export const pgFact = (big, small, extra = null) => {
  const f = pEl('div', 'pg-fact');
  f.append(pEl('b', '', big), pEl('span', '', small));
  if (extra) f.append(extra);
  return f;
};
// Home's periods (2026-12-13, the user: "the times are inconsistent - sometimes 3 weeks, sometimes 30 days"),
// all in weeks: what you did, this week; how often you're right, the last 4 weeks; the calendar and the
// chart, 12 weeks. Solid's 3 weeks is how long a word's held, not a period: said once, under Cards' key.
// A change against last week: ↑ 38 in green, ↓ 5 in the muted grey.
const pgChange = (n, unit = '') => (n ? pEl('span', n > 0 ? 'pg-up' : 'pg-down', `${n > 0 ? '↑' : '↓'} ${fmtCount(Math.abs(n))}${unit}`) : null);

export async function renderProgress() {
  progressObservers.splice(0).forEach((ro) => ro.disconnect());
  flushStudyTime();
  const box = els.progressBody;
  if (!vocabFreq || !familiesReady()) await Promise.all([loadVocabFreq(), loadFamilies()]);
  if (!clfData) await loadClf();
  if (state.view !== 'home' || setupPending()) return; // moved on while the files came
  const known = progressKnown();
  // Paired by height for a wide screen's two columns: the habit with the chart (which grows to fit),
  // the flashcards with the tones, the slipping words with the Alphabet; the classifiers full width.
  // A panel with nothing to show yet is left out (2026-12-13: a new learner had a page of noughts), one
  // line at the foot saying there's more to come.
  const habit = progressHabit();
  const panels = [progressTryNext(known), progressHeadline(known), habit, progressGrowth(known), progressCards(), progressTones(), progressPractice(), progressSlips(), progressAlphabet(), progressClassifiers(), progressGrammar(), progressTyping(), progressMore(known)].filter(Boolean);
  if (!habit) panels.push(pEl('p', 'pg-wide pg-to-come', 'Your weeks, words, cards, letters and stories show here as you go.'));
  // Half-width panels go in twos on a wide screen: one left without its pair takes the row.
  let half = null;
  for (const el of panels) {
    if (!el.classList.contains('pg-wide')) half = half ? null : el;
    else if (half) { half.classList.add('pg-wide'); half = null; }
  }
  if (half) half.classList.add('pg-wide');
  box.replaceChildren(...panels);
}

// A long panel that folds on a phone (2026-12-13, offered to the user, who wasn't sure: "I'd like to see
// how it looks"): its name and Open, a line of how it's going and a thin bar, then "Show letters ▾" for the
// rest. Open ones are kept (prefs.homeOpen). A wide screen has the room, so there it's whole, under its
// longer heading (mobile.css does the folding). `n`: how many at each strength, for the bar; `what`: what it shows.
export function pgFold(p, id, { name, line, n, what }) {
  const body = pEl('div', 'pg-fold-body');
  body.id = `pg-fold-${id}`;
  const [head, ...rest] = p.children;
  body.append(...rest);
  const h = head.querySelector('h2');
  const full = pEl('span', 'pg-fold-full');
  full.append(...h.childNodes);
  h.append(full, pEl('span', 'pg-fold-only', name));
  const bar = pEl('div', 'pg-fold-bar pg-fold-only');
  const all = n.reduce((a, x) => a + x, 0) || 1;
  [3, 2, 1].forEach((s) => { const i = pEl('i', `pg-s${s}`); i.style.width = `${(n[s] / all) * 100}%`; bar.append(i); });
  const b = pgShow('', 'pg-fold-btn pg-fold-only');
  b.setAttribute('aria-controls', body.id);
  const paint = (open) => {
    p.classList.toggle('open', open);
    b.firstChild.textContent = `${open ? 'Hide' : 'Show'} ${what}`;
    b.setAttribute('aria-expanded', String(open));
  };
  b.addEventListener('click', () => {
    const open = !p.classList.contains('open');
    setPreferences({ homeOpen: { ...getPreferences().homeOpen, [id]: open } });
    paint(open);
  });
  p.classList.add('pg-fold');
  p.append(pEl('p', 'pg-fold-line pg-fold-only', line), bar, b, body);
  paint(!!getPreferences().homeOpen?.[id]);
  return p;
}
// How many of the cards at each strength: [not yet, learning, young, solid].
export const strengthCounts = (cards, of) => cards.reduce((n, c) => { n[of(c)] += 1; return n; }, [0, 0, 0, 0]);

// The most used words you don't know yet, the most used first: { w, count }, until `enough(n, count)` says so. Those the
// headline counts as next, and opens as a list, so the two are the same words. As Vocabulary's Most used asks them:
// without the words only Slang & Swearing has (it counted ออกไป and พวกมัน till 2026-12-24, which Vocabulary never
// asks), nor phrases, which don't count as words known.
export function nextMostUsed(known, enough) {
  const index = vocabIndex();
  const out = [];
  let count = 0;
  for (let i = 0; i < vocabFreq.words.length && !enough(out.length, count); i++) {
    const w = vocabFreq.words[i];
    const e = !known.has(w) && index.get(w);
    if (!e || e.phrase || vocabLeftOut(e) || isPhraseCard(vocabWordCard(w).card)) continue;
    count += vocabFreq.counts[i];
    out.push({ w, count: vocabFreq.counts[i] });
  }
  return out;
}
export const countOf = (next) => next.reduce((n, x) => n + x.count, 0);
// Them on Words' List, as a set of their own, not a list of yours (2026-12-24, the user's request: "view both of these
// as a temporary list to do with what I like, as per a usual word list"). The words as they were when opened: they stay
// when you learn one, and Home's Open makes the set again.
const openNextWords = (name, label, next) => pgGo(() => openTrySet(name, label, next.map((x) => cardKey(vocabWordCard(x.w).card)), 'words', 'wordlist'));

// The words you came to know last (2026-12-30, the user's request: "Refresh 20 recently known words"), the newest first:
// marked known, or solid on Cards, as the count beside it has them. Each by a card you know it by, so หลัง marked known
// as "back" isn't asked as the classifier. One with no date (known before dates were kept) isn't recent. The cards' keys.
const NEWEST_MAX = 20;
const NEWEST_MIN = 5; // as Fading words: fewer isn't worth a line
export function newestKnown(known) {
  const look = knownLook();
  const items = loadStore().items || {};
  const knows = (c) => look.card(c) === 1 || strengthOf(items[itemKeyOf(cardKey(c), 'th-en')]) === 3;
  const out = [];
  for (const [thai] of [...known].filter(([, at]) => at).sort((a, b) => b[1] - a[1])) {
    const e = vocabIndex().get(thai);
    if (!e) continue; // its cards have gone
    const card = [vocabWordCard(thai).card, ...e.cards.map((x) => x.card)].find((c) => knows(c) && !isPhraseCard(c));
    if (card && out.push(cardKey(card)) === NEWEST_MAX) break;
  }
  return out;
}
// Its line on Home, always there (Try next's take turns): the words on Cards, a set of their own like Fading words.
function progressNewest(known) {
  const keys = newestKnown(known);
  if (keys.length < NEWEST_MIN) return null;
  const b = pEl('button', 'pg-next pg-milestone pg-newest');
  b.type = 'button';
  b.append(pEl('span', '', `Refresh your ${keys.length} newest words.`), pgOpen());
  b.addEventListener('click', () => pgGo(() => openTrySet('newest', 'Newest words', keys)));
  return b;
}

// Under it, where one of them leads: its word family (familyOfDay, word-family.js; 2026-12-31, the user's request). Over
// Home, so a close is back here, where you were.
function progressFamily(known) {
  const f = familyOfDay(newestKnown(known));
  if (!f) return null;
  const { thai, english } = familyName(f.key);
  const b = pEl('button', 'pg-next pg-milestone pg-family');
  b.type = 'button';
  const text = pEl('span', '');
  const th = pEl('span', '', thai);
  th.lang = 'th';
  text.append(th, ` “${english}” makes ${f.total} more words, ${f.fresh === f.total ? 'all' : f.fresh} new to you.`);
  b.append(text, pgOpen());
  b.addEventListener('click', () => openFamilyOfDay(f.key));
  return b;
}

// How much everyday Thai your words make up: each word's share of the words in the subtitles
// (frequency.json's counts), summed over those you know.
function progressHeadline(known) {
  const p = pEl('section', 'pg-panel pg-wide pg-hero');
  const f = vocabFreq;
  const text = pEl('div', 'pg-hero-text');
  const n = known.size;
  const weekAgo = Date.now() - 7 * DAY;
  const thisWeek = [...known.values()].filter((t) => t >= weekAgo).length;
  if (!f?.counts) { // no counts (an old copy of the file): the count alone
    text.append(pEl('div', 'pg-big', fmtCount(n)), pEl('p', 'pg-lead', `${n === 1 ? 'word' : 'words'} you know`));
    p.append(text);
    return p;
  }
  let mine = 0;
  f.words.forEach((w, i) => { if (known.has(w)) mine += f.counts[i]; });
  const cover = mine / f.total;
  if (!n) { // none yet: what it's for, not a big 0% (2026-12-13)
    const next = nextMostUsed(known, (m) => m === 25);
    const first = countOf(next);
    const b = pEl('button', 'pg-btn pg-fill', 'Mark words you know');
    b.type = 'button';
    b.addEventListener('click', openVocabMarking);
    text.append(pEl('h2', 'pg-title', 'How much everyday Thai do you know?'),
      pEl('p', 'pg-lead', `Just 25 words make up ${Math.round(first / f.total * 100)} of every 100 said in Thai films and TV. Mark the ones you know, and your share shows here.`), b);
    p.append(text, progressHundred(0, next));
    return p;
  }
  const big = pEl('div', 'pg-big', `${Math.round(cover * 100)}%`);
  big.append(pEl('small', '', 'of everyday Thai'));
  const lead = `Your ${plural(n, 'word')} make up ${Math.round(cover * 100)} of every 100 words said in Thai films and TV.`;
  // The third fact is what this week added (2026-12-02); it was "77% at 500 words", the most used words'
  // share, and the chart under it their curve with you on it, which the user found confusing: "who
  // cares what 499 of the best words to know would mean". Words known over time is the Words known panel.
  let before = 0;
  f.words.forEach((w, i) => { if (known.has(w) && known.get(w) < weekAgo) before += f.counts[i]; });
  const gained = Math.round(cover * 100) - Math.round(before / f.total * 100);
  const facts = pEl('div', 'pg-facts');
  facts.append(pgFact(fmtCount(n), n === 1 ? 'word you know' : 'words you know'), pgFact(`+${fmtCount(thisWeek)}`, 'this week'),
    pgFact(`+${gained}%`, 'of Thai this week'));
  const go = pEl('button', 'pg-btn pg-fill', 'Mark more in Vocabulary');
  go.type = 'button';
  go.addEventListener('click', openVocabMarking);
  // The next 25 of the most used you don't know yet: what they'd add.
  const next = progressMilestone(known, mine);
  const newest = progressNewest(known);
  const family = progressFamily(known);
  text.append(big, pEl('p', 'pg-lead', lead), facts, ...(newest ? [newest] : []), ...(family ? [family] : []), ...(next ? [next] : []), go);
  p.append(text, progressHundred(cover, nextMostUsed(known, (m) => m === 25)));
  return p;
}

// What's next (2026-12-13): how many more of the most used words take you to the next 5%, or the next 1%
// where that's over 100 words away. Where it is, with no date on it: no pressure (the user's call on Try next).
// A tap opens the words (openNextWords).
function progressMilestone(known, mine) {
  const f = vocabFreq;
  const now = Math.round(mine / f.total * 100);
  for (const pct of [Math.floor(now / 5) * 5 + 5, now + 1]) {
    const there = (sum) => (mine + sum) / f.total * 100 >= pct;
    const next = nextMostUsed(known, (n, sum) => there(sum));
    const n = next.length;
    if (!n || !there(countOf(next)) || (n > 100 && pct !== now + 1)) continue;
    const b = pEl('button', 'pg-next pg-milestone');
    b.type = 'button';
    b.append(pEl('span', '', `The next ${n === 1 ? 'common word takes' : `${fmtCount(n)} common words take`} you to ${pct}%.`), pgOpen());
    b.addEventListener('click', () => openNextWords('next-step', `Next ${plural(n, 'word')} to ${pct}%`, next));
    return b;
  }
  return null;
}

// Every 100 words said in Thai films and TV as 100 squares (2026-12-02, in place of the most used words'
// curve, the user: "the chart itself is confusing... it needs to show it differently"): yours filled,
// what the next 25 most used you don't know would add lighter, the rest empty. 20 a row on a phone,
// 10 beside the words on a wider screen (styles.css). `next`: those 25 (nextMostUsed), which a tap on their line opens.
function progressHundred(cover, next) {
  const add = countOf(next) / vocabFreq.total;
  const nextName = `next ${next.length === 1 ? '' : `${next.length} `}most used word${next.length === 1 ? '' : 's'}`;
  const mine = Math.min(100, Math.round(cover * 100));
  const more = Math.min(100 - mine, Math.round((cover + add) * 100) - mine);
  const box = pEl('div', 'pg-hundred-box');
  const grid = pEl('div', 'pg-hundred');
  grid.setAttribute('role', 'img');
  grid.setAttribute('aria-label', `Of every 100 words said: ${mine} you know; the ${nextName} would add ${more}; ${100 - mine - more} are other words.`);
  for (let i = 0; i < 100; i++) grid.append(pEl('i', i < mine ? 'mine' : i < mine + more ? 'more' : ''));
  const key = pEl('div', 'pg-hundred-key');
  const item = (cls, n, what, tag = 'span') => {
    const k = pEl(tag, 'pg-key');
    const words = pEl('span', 'pg-key-text');
    words.append(pEl('b', '', fmtCount(n)), ` ${what}`);
    k.append(pEl('i', cls), words);
    return k;
  };
  const rows = [item('mine', mine, 'you know'), item('', 100 - mine - more, 'other words')];
  if (next.length) { // none left to learn: no line for them
    const b = item('more', more, `more with the ${nextName}`, 'button');
    b.type = 'button';
    b.classList.add('pg-next');
    b.append(pgOpen());
    b.addEventListener('click', () => openNextWords('next-most-used', `Next ${plural(next.length, 'most used word')}`, next));
    rows.splice(1, 0, b);
  }
  key.append(...rows);
  box.append(pEl('p', 'pg-hundred-head', 'Of every 100 words said'), grid, key);
  return box;
}

// The habit: the streak, 12 weeks of days, this week against last, where the time went.
function progressHabit() {
  if (!progressDays(400).some(({ d }) => dayScore(d) > 0)) return null; // nothing studied yet
  // The week first, the streak a quiet line under it (2026-12-01, the user's call with Try next: no
  // pressure to keep a run going; it was the heading, "18 days in a row", and a big 18).
  const { now, best } = progressStreaks();
  const p = progressPanel('This week');
  const streak = pEl('p', 'pg-note pg-streak-line', now > 1 ? `${plural(now, 'day')} in a row \u00b7 your best is ${fmtCount(best)}` : best > 1 ? `Your best run: ${plural(best, 'day')}` : '');
  // The calendar: 12 weeks, Monday at the top, a column a week, today outlined.
  const days = progressDays(PROGRESS_DAYS + 6);
  const todayDow = (new Date(Date.now() - DAY_ROLLOVER_HOURS * HOUR).getDay() + 6) % 7; // Monday 0
  const cells = days.slice(days.length - (PROGRESS_DAYS - 7 + todayDow + 1)); // whole weeks up to today's
  const scores = cells.map(({ d }) => dayScore(d)).filter((v) => v > 0).sort((a, b) => a - b);
  const q = (f) => scores[Math.floor(f * (scores.length - 1))] || 1;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const level = (v) => (v <= 0 ? 0 : v <= cuts[0] ? 1 : v <= cuts[1] ? 2 : v <= cuts[2] ? 3 : 4);
  const cal = pEl('div', 'pg-cal');
  const dows = pEl('div', 'pg-cal-days');
  for (const t of ['M', '', 'W', '', 'F', '', 'S']) dows.append(pEl('span', '', t));
  const grid = pEl('div', 'pg-cal-grid');
  // A day's own figures on a line under the calendar, today's till another is tapped (2026-12-13: they
  // were only each square's title, which a phone never shows). ← → ↑ ↓ move through them too.
  const dayLine = pEl('p', 'pg-cal-day');
  dayLine.setAttribute('aria-live', 'polite');
  const dayText = (i) => {
    const { ts, d } = cells[i];
    const a = dayAnswers(d);
    const mins = Math.round(daySeconds(d) / 60);
    const when = new Date(ts - DAY_ROLLOVER_HOURS * HOUR).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    const what = [a && plural(a, 'answer'), mins && `${fmtCount(mins)} min`, d.sr && plural(d.sr, 'story')].filter(Boolean).join(', ') || (i === cells.length - 1 ? 'nothing yet' : 'nothing');
    return [i === cells.length - 1 ? 'Today' : when, what];
  };
  let picked = cells.length - 1;
  const pickDay = (i) => {
    grid.children[picked]?.classList.remove('picked');
    picked = Math.min(Math.max(i, 0), cells.length - 1);
    if (picked !== cells.length - 1) grid.children[picked].classList.add('picked'); // today has its outline
    const [when, what] = dayText(picked);
    dayLine.replaceChildren(pEl('b', '', when), ` ${what}`);
  };
  cells.forEach(({ d }, i) => {
    const c = pEl('i', `pg-l${level(dayScore(d))}${i === cells.length - 1 ? ' today' : ''}`);
    c.title = dayText(i).join(': ');
    grid.append(c);
  });
  grid.tabIndex = 0;
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'The last 12 weeks, a square a day. Arrow keys show each day.');
  grid.addEventListener('click', (e) => { const c = e.target.closest('i'); if (c) pickDay([...grid.children].indexOf(c)); });
  grid.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    pickDay(picked + by);
  });
  pickDay(picked);
  cal.append(dows, grid);
  const legend = pEl('div', 'pg-legend');
  legend.append(dayLine, 'Less', ...[0, 1, 2, 3, 4].map((l) => pEl('i', `pg-l${l}`)), 'More');
  // This week (the last 7 days) against the 7 before.
  const two = progressDays(14);
  const sum = (arr, fn) => arr.reduce((a, { d }) => a + fn(d), 0);
  const [prev, cur] = [two.slice(0, 7), two.slice(7)];
  const answers = sum(cur, dayAnswers);
  const rightOf = (arr) => { const r = arr.map(({ d }) => dayRight(d)).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]); return r[1] ? pctOf(r[0], r[1]) : null; };
  const [rNow, rPrev] = [rightOf(cur), rightOf(prev)];
  const daysNow = cur.filter(({ d }) => dayStudied(d)).length;
  p.querySelector('h2').textContent = daysNow ? `This week: ${plural(daysNow, 'day')}, ${plural(answers, 'answer')}` : 'This week';
  const mins = Math.round(sum(cur, daySeconds) / 60);
  const week = pEl('div', 'pg-week');
  week.append(pgFact(fmtCount(answers), 'answers', pgChange(answers - sum(prev, dayAnswers))),
    pgFact(rNow == null ? '–' : `${rNow}%`, 'right', rNow != null && rPrev != null ? pgChange(rNow - rPrev, '%') : null),
    pgFact(mins ? `${fmtCount(mins)} min` : '–', 'studied'));
  // Where the time went this week.
  const secs = PROGRESS_PARTS.map(([k]) => sum(cur, (d) => d.t?.[k] || 0));
  const all = secs.reduce((a, b) => a + b, 0);
  const mixNodes = [];
  if (all >= 60) {
    const mix = pEl('div', 'pg-mix');
    const keys = pEl('div', 'pg-keys');
    PROGRESS_PARTS.forEach(([, label, colour], i) => {
      if (!secs[i]) return;
      const seg = pEl('i');
      seg.style.width = `${(secs[i] / all) * 100}%`;
      seg.style.background = colour;
      mix.append(seg);
      const k = pEl('span', '', `${label} ${Math.max(1, Math.round(secs[i] / 60))} min`);
      const dot = pEl('i');
      dot.style.background = colour;
      k.prepend(dot);
      keys.append(k);
    });
    mixNodes.push(mix, keys);
  } else mixNodes.push(pEl('p', 'pg-note', 'Where your time goes is counted from 1 December 2026: it shows here once there are a few minutes.'));
  p.append(...(streak.textContent ? [streak] : []), cal, legend, week, ...mixNodes);
  return p;
}

// Words known over time: the last 12 weeks (or since the first), each word on the day it became known.
function progressGrowth(known) {
  const times = [...known.values()].filter(Boolean).sort((a, b) => a - b);
  if (!known.size) return null;
  const p = progressPanel('Words known');
  const start = Math.max(Date.now() - (PROGRESS_DAYS - 1) * DAY, Math.min(times[0] || Date.now(), Date.now() - 13 * DAY));
  const days = Math.round((Date.now() - start) / DAY) + 1;
  const counts = [];
  let at = 0;
  const undated = known.size - times.length;
  for (let i = 0; i < days; i++) {
    const end = endOfStudyDay(start + i * DAY);
    while (at < times.length && times[at] < end) at += 1;
    counts.push(undated + at);
  }
  const gain = counts[counts.length - 1] - counts[0];
  p.querySelector('h2').textContent = gain > 0 ? `Words known: up ${fmtCount(gain)} in ${days >= PROGRESS_DAYS ? '12 weeks' : plural(Math.ceil(days / 7), 'week')}` : 'Words known';
  let jump = 0;
  for (let i = 1; i < counts.length; i++) if (counts[i] - counts[i - 1] > counts[jump] - (counts[jump - 1] ?? counts[jump])) jump = i;
  const jumpBy = jump ? counts[jump] - counts[jump - 1] : 0;
  const dayName = (i) => new Date(start + i * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const top = Math.max(10, counts[counts.length - 1]);
  const step = [10, 25, 50, 100, 250, 500, 1000, 2500].find((s) => top / s <= 5) || 5000;
  p.append(progressFig('pg-growth', `Words known, from ${fmtCount(counts[0])} on ${dayName(0)} to ${fmtCount(counts[counts.length - 1])} today.`, (W, H) => {
    const m = { l: 42, r: 46, t: 22, b: 26 };
    const x = (i) => m.l + (i / Math.max(1, days - 1)) * (W - m.l - m.r);
    const y = (v) => H - m.b - (v / (top * 1.1)) * (H - m.t - m.b);
    const line = counts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const grid = [];
    for (let v = step; v <= top * 1.1; v += step) grid.push(`<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" class="pg-gl"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${fmtCount(v)}</text>`);
    const mid = Math.round((days - 1) / 2);
    const xs = [[0, dayName(0), 'start'], [mid, dayName(mid), 'middle'], [days - 1, 'Today', 'end']].map(([i, t, a]) => `<text x="${x(i)}" y="${H - 6}" text-anchor="${a}">${t}</text>`).join('');
    const last = counts[counts.length - 1];
    // The biggest day's, left of the line over it; with no room there (a jump in the first days: the user's screenshot,
    // 2026-12-16, "45 on 29 Nov" off the screen's edge), right of it and under the line, which only goes up.
    const said = `+${fmtCount(jumpBy)} on ${dayName(jump)}`;
    const leftFits = x(jump) - 6 - said.length * 7.5 >= m.l; // 7.5: a 13px character, generously
    const [nx, ny, na] = leftFits ? [x(jump) - 6, y(counts[jump]) - 10, 'end'] : [x(jump) + 8, Math.min(y(counts[jump]) + 18, y(0) - 6), 'start'];
    const note = jumpBy >= 15 && jump < days - 2 ? `<text x="${nx}" y="${ny}" text-anchor="${na}" class="pg-ink${leftFits ? '' : ' on-area'}">${said}</text>` : '';
    return `<svg aria-hidden="true">${grid.join('')}<path d="${line}L${x(days - 1)},${y(0)}L${x(0)},${y(0)}Z" class="pg-area pg-good"/><path d="${line}" class="pg-line pg-good"/>
      <circle cx="${x(days - 1)}" cy="${y(last)}" r="5" class="pg-dot-good"/><text x="${x(days - 1) + 8}" y="${y(last) + 4}" class="pg-strong">${fmtCount(last)}</text>
      ${note}<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" class="pg-axis"/>${xs}</svg>`;
  }), pEl('p', 'pg-note', 'Words you’ve marked known in Vocabulary, and flashcards that are solid.'));
  return p;
}

// Flashcards by how well they're held (the meaning's item): new (in your lists, not started), learning
// (under a week), young (1–3 weeks), solid (3 weeks or more); and how they've gone. Words and phrases a
// bar each, and not the Alphabet's cards, which the total had in it (its letters and tone syllables have
// panels of their own); then both directions: those you understand (Thai → English solid) and those you
// could say (English → Thai solid), which nothing here showed (all 2026-12-13, the user: "love all of it").
function progressCards() {
  const store = loadStore();
  const items = store.items || {};
  const phrase = (key) => isPhraseCard(state.cardIndex.get(key).card);
  const n = { words: [0, 0, 0, 0], phrases: [0, 0, 0, 0] };
  const both = { 'th-en': 0, 'en-th': 0 };
  const seen = new Set();
  for (const [ik, it] of Object.entries(items)) {
    const [key, dir] = ik.split('##');
    if (key.startsWith('abc:') || !state.cardIndex.has(key)) continue;
    if (strengthOf(it) === 3 && dir in both) both[dir] += 1;
    if (dir !== 'th-en') continue;
    seen.add(key);
    n[phrase(key) ? 'phrases' : 'words'][strengthOf(it)] += 1;
  }
  const listed = new Set((store.lists || []).flatMap((l) => l.words || []));
  for (const k of listed) if (!seen.has(k) && state.cardIndex.has(k)) n[phrase(k) ? 'phrases' : 'words'][0] += 1;
  const sumOf = (arr) => arr.reduce((a, b) => a + b, 0);
  const total = sumOf(n.words) + sumOf(n.phrases);
  if (!total && !both['en-th']) return null;
  const p = progressPanel(`Cards: ${fmtCount(n.words[3] + n.phrases[3])} solid of ${fmtCount(total)}`);
  const names = [['New', 'pg-s0'], ['Learning', 'pg-s1'], ['Young', 'pg-s2'], ['Solid', 'pg-s3']];
  for (const [kind, label] of [['words', 'Words'], ['phrases', 'Phrases']]) {
    const of = sumOf(n[kind]);
    if (!of) continue;
    const h = pEl('h3', 'pg-sub');
    h.append(pEl('b', '', label), ` \u00b7 ${fmtCount(n[kind][3])} of ${fmtCount(of)} solid`);
    const head = pgLink(h, () => setView('flashcards', { section: kind }), `${label}’ cards`); // on the list or topic last on
    const bar = pEl('div', 'pg-stack');
    names.forEach(([name, cls], i) => {
      if (!n[kind][i]) return;
      const seg = pEl('div', cls, n[kind][i] / of > 0.07 ? fmtCount(n[kind][i]) : '');
      seg.style.width = `${(n[kind][i] / of) * 100}%`;
      seg.title = `${name}: ${fmtCount(n[kind][i])}`;
      bar.append(seg);
    });
    p.append(head, bar);
  }
  const keys = pEl('div', 'pg-keys');
  names.forEach(([label, cls], i) => {
    if (!n.words[i] && !n.phrases[i]) return;
    const k = pEl('span', '', label);
    k.prepend(pEl('i', cls));
    keys.append(k);
  });
  // Both ways, on one scale.
  const ways = pEl('div', 'pg-ways');
  ways.append(pEl('h3', 'pg-sub', ''));
  ways.firstChild.append(pEl('b', '', 'Both ways'), ' \u00b7 how many are solid');
  const most = Math.max(both['th-en'], both['en-th'], 1);
  for (const [dir, name, way] of [['th-en', 'Understand', 'Thai → English'], ['en-th', 'Say', 'English → Thai']]) {
    const row = pEl('div', 'pg-way');
    const label = pEl('span', 'pg-way-name', name);
    label.append(pEl('small', '', way));
    const track = pEl('span', 'pg-bar');
    const fill = pEl('i', 'pg-s3');
    fill.style.width = `${(both[dir] / most) * 100}%`;
    track.append(fill);
    row.append(label, track, pEl('b', '', fmtCount(both[dir])));
    ways.append(row);
  }
  const month = progressDays(RATE_DAYS);
  const s = (f) => month.reduce((a, { d }) => a + (d[f] || 0), 0);
  const away = month.map(({ d }) => dayAway(d)).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
  const studied = month.filter(({ d }) => daySeconds(d)).length;
  const mins = studied ? Math.round(month.reduce((a, { d }) => a + daySeconds(d), 0) / 60 / studied) : null;
  const weeksHead = pEl('h3', 'pg-sub pg-sub-gap'); // the three figures' period, once
  weeksHead.append(pEl('b', '', 'Last 4 weeks'));
  const week = pEl('div', 'pg-week');
  week.append(pgFact(s('g') ? `${pctOf(s('ok'), s('g'))}%` : '–', 'right'),
    pgFact(away[0] >= 5 ? `${pctOf(away[1], away[0])}%` : '–', 'remembered after a week away'),
    pgFact(mins == null ? '–' : `${mins} min`, 'a day, on average'));
  p.append(keys, pEl('p', 'pg-note', 'Solid: you’ll most likely still know it in 3 weeks.'), ways, weeksHead, week);
  return p;
}

// The words you've missed most (both directions' lapses), those still slipping first; their last 8
// answers as dots. Practise these: them in a list of their own, on Flashcards.
const SLIP_LIST = 'Slipping words';
// The words you've missed most: { key, card, lapses, h, last }, 6 at most (Progress's panel, Try next).
export function slipList() {
  const items = loadStore().items || {};
  const byKey = new Map();
  for (const [ik, it] of Object.entries(items)) {
    const [key, dir] = ik.split('##');
    if (key.startsWith('abc:') || !(it.lapses > 0)) continue;
    const card = state.cardIndex.get(key)?.card;
    if (!card || isPhraseCard(card) || isScriptPiece(card)) continue;
    const e = byKey.get(key) || { key, card, lapses: 0, h: '', last: 0 };
    e.lapses += it.lapses;
    if ((it.last || 0) > e.last || dir === 'th-en') { e.h = it.h || e.h; e.last = Math.max(e.last, it.last || 0); }
    byKey.set(key, e);
  }
  const slipping = (e) => (e.h ? (e.h.slice(-4).match(/0/g) || []).length : 1);
  // One got right in all its last 4 answers isn't slipping any more (2026-12-13).
  return [...byKey.values()].filter((e) => e.lapses >= 2 && slipping(e))
    .sort((a, b) => slipping(b) - slipping(a) || b.lapses - a.lapses || b.last - a.last).slice(0, 6);
}
function progressSlips() {
  const list = slipList();
  if (!list.length) return null;
  const p = progressPanel('Words that keep slipping');
  for (const e of list) {
    const row = pEl('button', 'pg-slip');
    row.type = 'button';
    const th = pEl('span', 'pg-slip-th', e.card.thai);
    th.lang = 'th';
    const en = pEl('span', 'pg-slip-en'); // its transliteration over its meaning
    en.append(pEl('em', '', e.card.translit || ''), pEl('span', '', e.card.english));
    const dots = pEl('span', 'pg-dots');
    if (e.h) for (const ch of e.h) dots.append(pEl('i', ch === '1' ? '' : 'x'));
    else dots.append(pEl('span', 'pg-missed', `missed ${e.lapses}×`));
    row.append(th, en, dots);
    row.title = `${e.card.thai}: missed ${plural(e.lapses, 'time')}`;
    row.addEventListener('click', () => showWordPop(row, e.card));
    p.append(row);
  }
  const go = pEl('button', 'pg-btn', `Practise these ${list.length}`);
  go.type = 'button';
  go.addEventListener('click', () => practiseSlips(list.map((e) => e.key)));
  p.append(pEl('p', 'pg-note', list.some((e) => e.h) ? (EINK() ? 'The last answers for each, oldest first: filled right, hollow missed.' : 'The last answers for each, oldest first: green right, red missed.') : 'How often each was missed on Cards.'), go);
  return p;
}
// Them on Flashcards, as a set of their own (try:slipping), as Try next's are.
export function practiseSlips(keys) {
  openTrySet('slipping', SLIP_LIST, keys);
}

// The Alphabet's letters, each tinted by how well it's held (its meaning's item).
function progressAlphabet() {
  const items = loadStore().items || {};
  const tint = (c) => letterStrength(c, items);
  const cons = alphaSets.consonants?.cards || [];
  const vowels = alphaSets.vowels?.cards || [];
  // Its Quiz (2026-12-19, the user, told Progress showed nothing of it: "ok add"): a tile a drill, how often it was
  // right in the last 4 weeks and what it's weakest at, a tap opening that drill. No tint: the key above is the cards'.
  const drills = ALPHA_QUIZZES.map(([id, name]) => {
    const { n, ok } = alphaQuizRates(id);
    const asked = Object.values(n).reduce((a, v) => a + v, 0), right = Object.values(ok).reduce((a, v) => a + v, 0);
    const weak = Object.keys(n).filter((k) => n[k] >= 4 && (ok[k] || 0) < n[k]).sort((a, b) => (ok[a] || 0) / n[a] - (ok[b] || 0) / n[b] || n[b] - n[a])[0];
    return { id, name, asked, right, weak: weak && Object.keys(n).length > 1 ? `${aqKeyName(id, weak)}, ${pctOf(ok[weak] || 0, n[weak])}%` : '' };
  });
  const quizzed = drills.reduce((a, d) => a + d.asked, 0);
  if (![...cons, ...vowels].some(tint) && !quizzed) return null;
  const common = commonConsonants(); // counted without the 9 rare and obsolete, as Try next does (2026-12-13)
  const solidOf = (cards) => cards.filter((c) => tint(c) === 3).length;
  // One card, a line over each grid with its count (2026-12-01, the user: the vowels had "no summary
  // text"; one card still, so it keeps its place beside the slipping words on a wide screen).
  const p = progressPanel('Alphabet');
  pgLink(p.firstChild, () => goTo('alphabet')); // folded on a phone too
  const sub = (name, cards, what = '') => {
    const h = pEl('h3', 'pg-sub');
    h.append(pEl('b', '', name), ` \u00b7 ${fmtCount(solidOf(cards))} of ${cards.length}${what} solid`);
    // The Alphabet on that set, on whichever of its pages you were last on; Letters if that was Learn or Quiz, which
    // have no set to show (2026-12-20: "Consonants · Open" landed on a lesson or a drill).
    return pgLink(h, () => { setAlphaSet(name.toLowerCase()); if (['learn', 'quiz'].includes(alphaPageNow())) setPreferences({ alphaPage: 'letters' }); goTo('alphabet'); });
  };
  const tile = (c, cls) => {
    const t = pEl('button', `pg-s${tint(c)}`, c.thai);
    t.type = 'button';
    t.lang = 'th';
    t.title = `${c.thai}: ${['not started', 'learning', 'young', 'solid'][tint(c)]}`;
    t.addEventListener('click', () => (cls === 'pg-vowels' ? showVowelPop(t, c) : showLetterPop(t, c)));
    return t;
  };
  const grid = (cards, cls) => {
    const g = pEl('div', `pg-tiles ${cls}`);
    g.append(...cards.map((c) => tile(c, cls)));
    return g;
  };
  // The vowels in the Alphabet's shape (the user's call, 2026-12-15: it was as many as fit a row, 6 on
  // a phone, 18 on a laptop): its sections in order, a short/long pair to a group, the groups packed six
  // tiles to a row (three pairs; the extras' 4 + 2; Before a final's two fours), a gap between sections.
  const vowelGrid = () => {
    const byThai = new Map(vowels.map((c) => [c.thai, c]));
    const placed = new Set(VOWEL_GROUPS.flat());
    const rest = vowels.filter((c) => !placed.has(c.thai)).map((c) => c.thai);
    const g = pEl('div', 'pg-tiles pg-vowels');
    for (const groups of [...VOWEL_SECTIONS.map((x) => x.groups), ...(rest.length ? [[rest]] : [])]) {
      const section = pEl('div', 'pg-vsection');
      let row = null, n = 0;
      for (const group of groups) {
        const cards = group.map((v) => byThai.get(v)).filter(Boolean);
        if (!cards.length) continue;
        if (!row || n + cards.length > 6) { row = pEl('div', 'pg-vrow'); section.append(row); n = 0; }
        const gr = pEl('div', 'pg-vgroup');
        gr.append(...cards.map((c) => tile(c, 'pg-vowels')));
        row.append(gr);
        n += cards.length;
      }
      if (section.childElementCount) g.append(section);
    }
    return g;
  };
  const keys = pEl('div', 'pg-keys');
  ['Not yet', 'Learning', 'Young', 'Solid'].forEach((label, i) => { const k = pEl('span', '', label); k.prepend(pEl('i', `pg-s${i}`)); keys.append(k); });
  const qh = pEl('h3', 'pg-sub');
  qh.append(pEl('b', '', 'Quiz'), quizzed ? ` \u00b7 ${pctOf(drills.reduce((a, d) => a + d.right, 0), quizzed)}% right of ${fmtCount(quizzed)}, last 4 weeks` : ' \u00b7 not tried yet');
  const openQuiz = (id) => { if (id) setPreferences({ alphaQuiz: id }); goAlphaPage('quiz'); };
  const qg = pEl('div', 'pg-tiles pg-chapters pg-quizzes');
  for (const d of drills) {
    const t = pEl('button', 'pg-s0');
    t.type = 'button';
    t.append(pEl('b', '', d.name), pEl('span', '', d.asked ? `${pctOf(d.right, d.asked)}% right of ${fmtCount(d.asked)}` : 'Not tried yet'));
    if (d.weak) t.append(aqText(pEl('span', ''), `Weakest: ${d.weak}`));
    t.title = `Open ${d.name}`;
    t.addEventListener('click', () => pgGo(() => openQuiz(d.id)));
    qg.append(t);
  }
  p.append(sub('Consonants', common, ' common'), grid(cons, 'pg-cons'), sub('Vowels', vowels), vowelGrid(), keys, pgLink(qh, () => openQuiz(), 'the Alphabet’s Quiz'), qg);
  return pgFold(p, 'alphabet', { name: 'Alphabet', what: 'letters', line: `${fmtCount(solidOf(common))} of ${common.length} consonants and ${fmtCount(solidOf(vowels))} of ${vowels.length} vowels solid`,
    n: strengthCounts([...common, ...vowels], tint) });
}

// Each tone: how often it was named right on the Tones flashcards (its cards' answers, both ways;
// every wrong answer, not just lapses, since 2026-12-07).
// Each tone's answers on Tones' Cards and its Read quiz: [{ tone, label, reps, miss, rate, ever, recent }] (rates null
// with none). `rate` is the last 4 weeks' once there's enough of them (kept by day from 2026-12-13: dayLog's
// tn), so getting better shows; till then, and always in `ever`, every answer's. `recent`: which it is, the
// same for all five, so they can be compared.
export const TONE_LABELS = [['mid', 'Mid'], ['low', 'Low'], ['falling', 'Falling'], ['high', 'High'], ['rising', 'Rising']];
const TONE_RECENT = 8; // a tone's answers in those weeks, for its share to mean something
export function toneRates(items = loadStore().items || {}) {
  addToneDrill();
  const by = Object.fromEntries(TONE_LABELS.map(([t]) => [t, { reps: 0, miss: 0 }]));
  for (const c of alphaSets.tones?.cards || []) {
    const t = by[toneOfTranslit(c.translit)];
    if (!t) continue;
    for (const dir of ['th-en', 'en-th']) {
      const it = items[itemKeyOf(cardKey(c), dir)];
      if (!it) continue;
      t.reps += it.reps || 0;
      t.miss += itemMisses(it);
    }
  }
  // Tones' Read quiz too (2026-12-14: dayLog's tq, beside the cards' tn): every day kept, into reps and miss.
  for (const { d } of progressDays(400)) {
    for (const [tone] of TONE_LABELS) {
      by[tone].reps += d.tq?.[tone] || 0;
      by[tone].miss += (d.tq?.[tone] || 0) - (d.tq?.[`${tone}ok`] || 0);
    }
  }
  const month = progressDays(RATE_DAYS);
  const sum = (f) => month.reduce((a, { d }) => a + (d.tn?.[f] || 0) + (d.tq?.[f] || 0), 0);
  const recent = TONE_LABELS.every(([t]) => sum(t) >= TONE_RECENT);
  return TONE_LABELS.map(([tone, label]) => {
    const ever = by[tone].reps ? Math.max(0, 1 - by[tone].miss / by[tone].reps) : null;
    return { tone, label, ...by[tone], ever, recent, rate: recent ? sum(`${tone}ok`) / sum(tone) : ever };
  });
}
function progressTones() {
  const TONES = TONE_LABELS;
  const rates = toneRates();
  const by = Object.fromEntries(rates.map((r) => [r.tone, r]));
  const rate = (t) => t.rate;
  const rated = TONES.filter(([t]) => by[t].reps >= 10);
  const weakest = rated.sort((a, b) => rate(by[a[0]]) - rate(by[b[0]]))[0];
  const gap = weakest && rated.length > 1 ? rate(by[rated[1][0]]) - rate(by[weakest[0]]) : 0;
  // By ear (Tones' Listen, 2026-12-14): each tone's answers there in the last 4 weeks (dayLog's tl).
  const month = progressDays(RATE_DAYS);
  const heard = (f) => month.reduce((a, { d }) => a + (d.tl?.[f] || 0), 0);
  const ear = Object.fromEntries(TONES.map(([t]) => [t, heard(t) ? heard(`${t}ok`) / heard(t) : null]));
  const read = TONES.some(([t]) => by[t].reps);
  const listened = TONES.some(([t]) => ear[t] != null) || heard('sd') > 0;
  // Said aloud (Tones' Speak, 2026-12-17): each tone's words there, the same 4 weeks (dayLog's sp).
  const spoken = (f) => month.reduce((a, { d }) => a + (d.sp?.[f] || 0), 0);
  const spoke = TONES.some(([t]) => spoken(t));
  const decks = toneDeckProgress();
  const carded = decks.some((d) => d.begun);
  if (!read && !listened && !spoke && !carded) return null;
  const recent = rates[0].recent;
  // The title says how much there's been; each part's heading its share right, so no sentences under the
  // bars, and the rows close together (2026-12-14, the user: the panel "looks bulky and the Tones title is
  // very bare - most cards have useful info here", "lots of dead space between elements").
  const p = progressPanel('Tones');
  const readSum = (f) => month.reduce((a, { d }) => a + (d.tn?.[f] || 0) + (d.tq?.[f] || 0), 0);
  const all = (f) => TONES.reduce((a, [t]) => a + f(t), 0);
  const lately = all(readSum) + all(heard) + heard('sd') + all(spoken);
  if (lately) p.firstChild.append(pEl('span', 'ty-h-note', `${fmtCount(lately)} answers in 4 weeks`));
  const share = (ok, n) => (n ? `${Math.round(ok / n * 100)}% right` : '');
  // No Open on the title: each part under it has its own (2026-12-14, the user: "get rid of the Open next to
  // Tones - just keep Read Open and Listen Open").
  const bars = (rateOf, everOf) => {
    const rows = pEl('div', 'pg-tones');
    for (const [t, label] of TONES) {
      const r = rateOf(t);
      const row = pEl('div', 'pg-tone');
      const name = pEl('span', 'pg-tone-name', label);
      name.style.color = `var(--tone-${t})`;
      const bar = pEl('span', 'pg-bar');
      const fill = pEl('i');
      fill.style.width = `${r == null ? 0 : Math.round(r * 100)}%`;
      fill.style.background = `var(--tone-${t})`;
      bar.append(fill);
      if (everOf?.(t) != null) { // a line where it stands over every answer
        const mark = pEl('i', 'pg-bar-mark');
        mark.style.left = `${Math.round(everOf(t) * 100)}%`;
        bar.append(mark);
      }
      row.append(name, bar, pEl('b', '', r == null ? '–' : `${Math.round(r * 100)}%`));
      rows.append(row);
    }
    return rows;
  };
  // Reading a word's tone, hearing it, and the facts by heart: a heading each, which opens that page of
  // Tones (2026-12-14: Home had nothing of Cards' decks or Same?, and only the panel's title was a link).
  const sub = (name, go, gap, what = '') => { const h = pEl('h3', 'pg-sub'); h.append(pEl('b', '', name), what ? ` \u00b7 ${what}` : ''); p.append(h); pgLink(h, go, `Tones’ ${name}`); if (gap) h.parentNode.classList.add('pg-sub-gap'); };
  if (read) {
    const got = recent ? share(all((t) => readSum(`${t}ok`)), all(readSum)) : share(all((t) => by[t].reps - by[t].miss), all((t) => by[t].reps));
    sub('Read', () => openTonePage('read'), false, [got, weakest && gap >= 0.05 ? `${weakest[1].toLowerCase()} weakest` : ''].filter(Boolean).join(', '));
    // By the chart's cells, once Read has logged some (tq.r, from 2026-12-14): the chart itself, each cell
    // its share right, as what's missed reading is a rule. The five tones' bars till then.
    const rules = toneRules();
    if (Object.keys(rules.n).length) {
      const grid = pEl('div', 'pg-rules');
      // Columns in the tone table's order (live, dead short, dead long, then the marks), as the rest of
      // the app has them (the user's report, 2026-12-15: this grid alone went live, the marks, dead).
      const chart = TABLE_COLUMNS.map((col) => TONE_CHART.find(([c]) => c === col));
      grid.append(pEl('span', ''), ...chart.map(([col, label]) => Object.assign(pEl('span', 'pg-rules-head', TONE_RULE_ID[col] ? `◌${col}` : label.replace('Dead, ', '').replace('No mark', 'live')), { lang: TONE_RULE_ID[col] ? 'th' : '', title: label })));
      const cells = [];
      CHART_CLASSES.forEach((cls, i) => {
        grid.append(pEl('span', `pg-rules-cls cls-${CLASS_NAMES[cls]}`, cap(CLASS_NAMES[cls])));
        for (const [col, label, syls] of chart) {
          const id = `${cls}-${TONE_RULE_ID[col] || col}`, n = rules.n[id] || 0, r = n ? (rules.ok[id] || 0) / n : null;
          const cell = pEl('span', `pg-rule${!syls[i] ? ' pg-rule-none' : n < 3 ? '' : r < 0.6 ? ' pg-s1' : r < 0.85 ? ' pg-s2' : ' pg-s3'}`, !syls[i] ? '' : n ? `${Math.round(r * 100)}` : '·');
          if (syls[i]) cell.title = `${cap(CLASS_NAMES[cls])} class, ${label}: ${n ? `${Math.round(r * 100)}% of ${n} right` : 'not asked yet'}`;
          if (syls[i] && n >= 5) cells.push({ r, n, name: `${CLASS_NAMES[cls]} class, ${TONE_RULE_ID[col] ? label : label.toLowerCase()}`, th: !!TONE_RULE_ID[col] });
          grid.append(cell);
        }
      });
      p.append(grid);
      const worst = cells.sort((a, b) => a.r - b.r)[0];
      p.append(pEl('p', 'pg-note', worst && worst.r < 0.85 ? `Each rule’s % right in 4 weeks. Weakest: ${worst.name} (${Math.round(worst.r * 100)}% of ${worst.n}).` : 'Each rule’s % right on Read in the last 4 weeks.'));
    } else {
      p.append(bars((t) => rate(by[t]), recent ? (t) => by[t].ever : null));
      if (recent) p.append(pEl('p', 'pg-note', 'The last 4 weeks; the line marks all time.'));
    }
  }
  if (listened) {
    sub('Listen', () => openTonePage('listen'), read, [share(all((t) => heard(`${t}ok`)), all(heard)), heard('sd') ? `Same? ${Math.round(heard('sdok') / heard('sd') * 100)}%` : ''].filter(Boolean).join(', '));
    // What's mixed up most by ear (tl.x), once it's happened a few times.
    const [mix, times] = Object.entries(toneEar().x).sort((a, b) => b[1] - a[1])[0] || [];
    p.append(bars((t) => ear[t]));
    if (times >= 3) p.append(pEl('p', 'pg-note', `Mixed up most: ${mix.replace('+', ' and ')} (${fmtCount(times)} times).`));
  }
  if (spoke) {
    sub('Speak', () => openTonePage('speak'), read || listened, share(all((t) => spoken(`${t}ok`)), all(spoken)));
    p.append(bars((t) => (spoken(t) ? spoken(`${t}ok`) / spoken(t) : null)));
  }
  if (carded) { // Cards' decks, two to a row: how far through each (the darker part solid); one opens its deck
    const sum = (f) => decks.reduce((a, d) => a + d[f], 0);
    sub('Cards', () => openTonePage('cards'), read || listened || spoke, `${fmtCount(sum('begun'))} of ${sum('n')} answered${sum('solid') ? `, ${fmtCount(sum('solid'))} solid` : ''}`);
    const rows = pEl('div', 'pg-decks');
    for (const d of decks) {
      const row = pEl('button', 'pg-deck');
      row.type = 'button';
      row.title = `${d.label}: ${d.begun} of ${d.n} answered, ${d.solid} solid`;
      const bar = pEl('span', 'pg-bar');
      const begun = pEl('i', 'pg-bar-begun');
      begun.style.width = `${Math.round(d.begun / d.n * 100)}%`;
      const solid = pEl('i', 'pg-bar-solid');
      solid.style.width = `${Math.round(d.solid / d.n * 100)}%`;
      bar.append(begun, solid);
      const name = pEl('span', 'pg-deck-name', d.label.replace(/^Consonant c/, 'C')); // "Consonant classes" was cut short in half a phone's width
      name.lang = /[\u0e00-\u0e7f]/.test(d.label) ? 'th' : '';
      row.append(name, pEl('b', '', `${d.begun}/${d.n}`), bar);
      row.addEventListener('click', () => pgGo(() => openToneDeck(d.set)));
      rows.append(row);
    }
    p.append(rows);
  }
  return p;
}

// Stories you could read now (every word known, or all but one: Vocabulary's Ready), stories read, and
// classifiers solid on Flashcards.

// Listening to and building stories' lines, the time, and writing: how often each went right in the last 4
// weeks, and the change from the 4 before (2026-12-13: the answers were kept but shown nowhere; Classifiers'
// Quiz, Grammar's and Typing have it on their own panels). Only those practised; a row opens its page.
const PRACTICE_MIN = 5; // answers for a share, and 20 each side for a change
function progressPractice() {
  const days = progressDays(RATE_DAYS * 2);
  const write1 = { wr: 0, wrok: 1 };
  const sum = (arr, f) => arr.reduce((a, { d }) => a + (f in write1 ? dayWrite(d)[write1[f]] : d[f] || 0), 0);
  const [prev, cur] = [days.slice(0, RATE_DAYS), days.slice(RATE_DAYS)];
  const quizTime = (timeKind) => () => { setPreferences({ timePage: 'quiz', timeKind }); goTo('time'); };
  const write = () => { setPreferences({ alphaPage: 'write' }); goTo('alphabet'); };
  const rows = [['sl', 'Listen', 'line', () => goStoryPage('listen')], ['sb', 'Build', 'line', () => goStoryPage('build')],
    ['qt', 'Time', 'answer', quizTime('time')], ['qd', 'Date', 'answer', quizTime('date')], ['qn', 'Numbers', 'answer', () => { setPreferences({ numberPage: 'quiz' }); goTo('numbers'); }], ['wr', 'Write', 'letter', write]]
    .map(([f, name, unit, go]) => ({ f, name, unit, go, n: sum(cur, f), ok: sum(cur, `${f}ok`), n0: sum(prev, f), ok0: sum(prev, `${f}ok`) })).filter((r) => r.n);
  if (!rows.length) return null;
  const p = progressPanel('Practice, last 4 weeks', 'pg-wide');
  const list = pEl('div', 'pg-prac-rows');
  for (const r of rows) {
    const b = pEl('button', 'pg-prac');
    b.type = 'button';
    const name = pEl('span', 'pg-way-name', r.name);
    name.append(pEl('small', '', plural(r.n, r.unit)));
    const enough = r.n >= PRACTICE_MIN;
    const bar = pEl('span', 'pg-bar');
    const fill = pEl('i', 'pg-s3');
    fill.style.width = enough ? `${pctOf(r.ok, r.n)}%` : '0';
    bar.append(fill);
    const val = pEl('span', 'pg-prac-val');
    val.append(pEl('b', '', enough ? `${pctOf(r.ok, r.n)}%` : '–'));
    const change = r.n >= 20 && r.n0 >= 20 && pgChange(pctOf(r.ok, r.n) - pctOf(r.ok0, r.n0), '%');
    if (change) val.append(change);
    b.append(name, bar, val, pgOpen());
    b.addEventListener('click', () => pgGo(r.go));
    list.append(b);
  }
  p.append(list, pEl('p', 'pg-note', rows.some((r) => r.n >= 20 && r.n0 >= 20) ? 'How often you got each right, and the change from the 4 weeks before.' : 'How often you got each right.'));
  return p;
}

// Classifiers, a card of their own (2026-12-07, the user: "the classifiers section is important enough
// to warrant its own card"; it was a column of the stories' card). The everyday 16 as tiles tinted by
// how well each is known, as the Alphabet's letters are; the rest as a bar by strength; Quiz's rate.
function progressClassifiers() {
  const clfs = clfData?.classifiers || [];
  if (!clfs.length) return null;
  const items = loadStore().items || {};
  const tint = (c) => strengthOf(items[itemKeyOf(c.card, 'th-en')]);
  const solid = (cs) => cs.filter((c) => tint(c) === 3).length;
  if (!clfs.some(tint) && !progressDays(400).some(({ d }) => d.qc)) return null;
  const everyday = clfs.filter((c) => c.tier === 1);
  const rest = clfs.filter((c) => c.tier !== 1);
  const p = progressPanel(`Classifiers: ${fmtCount(solid(clfs))} solid of ${fmtCount(clfs.length)}`, 'pg-wide');
  pgLink(p.firstChild, () => goTo('classifiers'), 'Classifiers');
  const sub = (name, cs) => { // no Open of their own: both were the list, the panel's own
    const h = pEl('h3', 'pg-sub');
    h.append(pEl('b', '', name), ` \u00b7 ${fmtCount(solid(cs))} of ${fmtCount(cs.length)} solid`);
    return h;
  };
  const g = pEl('div', 'pg-tiles pg-clfs');
  for (const c of everyday) {
    const t = pEl('button', `pg-s${tint(c)}`, c.thai);
    t.type = 'button';
    t.lang = 'th';
    t.title = `${c.thai} (${c.counts}): ${['not started', 'learning', 'young', 'solid'][tint(c)]}`;
    t.addEventListener('click', () => showClfPop(t, c));
    g.append(t);
  }
  const n = [0, 0, 0, 0];
  for (const c of rest) n[tint(c)] += 1;
  const bar = pEl('div', 'pg-stack');
  ['Not yet', 'Learning', 'Young', 'Solid'].forEach((label, i) => {
    if (!n[i]) return;
    const seg = pEl('div', `pg-s${i}`, n[i] / rest.length > 0.07 ? fmtCount(n[i]) : '');
    seg.style.width = `${(n[i] / rest.length) * 100}%`;
    seg.title = `${label}: ${fmtCount(n[i])}`;
    bar.append(seg);
  });
  const keys = pEl('div', 'pg-keys');
  ['Not yet', 'Learning', 'Young', 'Solid'].forEach((label, i) => { const k = pEl('span', '', label); k.prepend(pEl('i', `pg-s${i}`)); keys.append(k); });
  const month = progressDays(RATE_DAYS);
  const qc = month.reduce((a, { d }) => a + (d.qc || 0), 0);
  const qcok = month.reduce((a, { d }) => a + (d.qcok || 0), 0);
  const started = clfs.filter((c) => items[itemKeyOf(c.card, 'th-en')]).length;
  const facts = pEl('div', 'pg-week');
  facts.append(pgFact(fmtCount(started), 'started on Cards'),
    pgFact(qc ? `${pctOf(qcok, qc)}%` : '–', qc ? 'right on Quiz, last 4 weeks' : 'Quiz: not tried yet'));
  p.append(sub('Everyday', everyday), g, sub('The rest', rest), bar, keys, facts);
  return pgFold(p, 'classifiers', { name: 'Classifiers', what: 'classifiers', line: `${fmtCount(solid(everyday))} of the ${everyday.length} everyday ones solid, ${fmtCount(solid(clfs))} of all ${fmtCount(clfs.length)}`, n: strengthCounts(everyday, tint) });
}

// Grammar, a card of its own (2026-12-16, the user's go-ahead: till then Home had only its Quiz, a row under
// Practice): a tile a chapter, tinted by how well its cards are known, as the classifiers are, opening the
// chapter; its Quiz's rate. A chapter's tint is its cards' average strength, rounded down, so it's green only
// with every card solid, and off grey from its first answer.
// [{ ch, n, begun, solid, tint, asked, right }], the Quiz's in the last 4 weeks.
export function grammarProgress(items = loadStore().items || {}) {
  const month = progressDays(RATE_DAYS);
  const quiz = (f) => month.reduce((a, { d }) => a + (d.gc?.[f] || 0), 0);
  return GRAMMAR_CHAPTERS.map((ch) => {
    const s = ch.frames.map((f) => strengthOf(items[itemKeyOf(cardKey({ alpha: true, alphaSet: `gr-${ch.id}`, fact: f.id }), 'th-en')]));
    const begun = s.filter(Boolean).length;
    return { ch, n: s.length, begun, solid: s.filter((x) => x === 3).length, tint: begun && Math.max(1, Math.floor(s.reduce((a, x) => a + x, 0) / s.length)), asked: quiz(ch.id), right: quiz(`${ch.id}ok`) };
  });
}
// Grammar on a chapter and page (Home's links and suggestions).
export function openGrammar(chapter, page = 'learn') {
  if (state.view === 'home') delete sectionEngines.grammar; // its cards start afresh, as setGrammarChapter's do
  setPreferences({ grammarPage: page, ...(chapter ? { grammarChapter: chapter } : {}) });
  goTo('grammar');
}
function progressGrammar() {
  const chapters = grammarProgress();
  const sum = (f) => chapters.reduce((a, c) => a + c[f], 0);
  const month = progressDays(RATE_DAYS);
  const gq = month.reduce((a, { d }) => a + (d.gq || 0), 0);
  const gqok = month.reduce((a, { d }) => a + (d.gqok || 0), 0);
  if (!sum('begun') && !progressDays(400).some(({ d }) => d.gq)) return null;
  const p = progressPanel(`Grammar: ${fmtCount(sum('solid'))} solid of ${plural(sum('n'), 'pattern')}`, 'pg-wide');
  pgLink(p.firstChild, () => goTo('grammar'), 'Grammar');
  const g = pEl('div', 'pg-tiles pg-chapters');
  for (const c of chapters) {
    const t = pEl('button', `pg-s${c.tint}`);
    t.type = 'button';
    t.append(pEl('b', '', c.ch.name), pEl('span', '', c.begun ? `${c.solid} of ${c.n} solid` : 'Not started'));
    t.title = `${c.ch.name}: ${c.begun} of ${c.n} started on Cards${c.asked ? `, Quiz ${pctOf(c.right, c.asked)}% right in the last 4 weeks` : ''}`;
    t.addEventListener('click', () => pgGo(() => openGrammar(c.ch.id)));
    g.append(t);
  }
  const keys = pEl('div', 'pg-keys');
  ['Not yet', 'Learning', 'Young', 'Solid'].forEach((label, i) => { const k = pEl('span', '', label); k.prepend(pEl('i', `pg-s${i}`)); keys.append(k); });
  const facts = pEl('div', 'pg-week');
  facts.append(pgFact(fmtCount(sum('begun')), 'started on Cards'), pgFact(gq ? `${pctOf(gqok, gq)}%` : '–', gq ? 'right on Quiz, last 4 weeks' : 'Quiz: not tried yet'));
  p.append(g, keys, facts);
  return pgFold(p, 'grammar', { name: 'Grammar', what: 'chapters', line: `${fmtCount(chapters.filter((c) => c.begun || c.asked).length)} of ${chapters.length} chapters begun, ${fmtCount(sum('solid'))} of ${fmtCount(sum('n'))} patterns solid`, n: chapters.reduce((n, c) => { n[c.tint] += 1; return n; }, [0, 0, 0, 0]) });
}

function progressMore(known) {
  const p = pEl('section', 'pg-panel pg-wide pg-three');
  const col = (title, big, sub, rows, go) => {
    const c = pEl('div', 'pg-mini');
    const b = pEl('b', '', big);
    const h = pEl('h2', 'pg-title', title);
    c.append(go ? pgLink(h, go) : h, b, pEl('span', 'pg-note', sub));
    if (rows.length) {
      const ul = pEl('ul');
      for (const [a, z, onClick] of rows) {
        const li = pEl('li');
        const btn = pEl('button', '', a);
        btn.type = 'button';
        if (onClick) btn.addEventListener('click', () => onClick(btn));
        li.append(btn, pEl('span', '', z));
        ul.append(li);
      }
      c.append(ul);
    }
    return c;
  };
  const knownMapNow = Object.fromEntries([...known.keys()].map((t) => [t, 1]));
  // Not those read already, nor turned down in Vocabulary (2026-12-13), as Try next's.
  const { storiesRead = {}, storyChoices: choices = {} } = loadStore();
  const ready = vocabStorySets(knownMapNow, { solid: true }).ready.filter((x) => !storiesRead[x.story.id] && choices[x.story.id] !== 0);
  const openStory = (d) => (btn) => showStoryPop(btn, d);
  const read = Object.entries(loadStore().storiesRead || {}).map(([id, ts]) => ({ d: storyById(id), ts })).filter((r) => r.d).sort((a, b) => b.ts - a.ts);
  if (!ready.length && !read.length) return null;
  const weekAgo = Date.now() - 7 * DAY;
  const when = (ts) => {
    const days = Math.round((endOfStudyDay() - endOfStudyDay(ts)) / DAY);
    return days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? new Date(ts).toLocaleDateString('en-GB', { weekday: 'short' }) : new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };
  p.append(
    col('Stories you can read next', fmtCount(ready.length), 'not read yet; every word known, or all but one',
      ready.slice(0, 3).map((s) => [s.story.name, s.story.group || '', openStory(s.story)]),
      () => { goTo('vocab'); openVocabStories('ready', { fromHome: true }); }), // Vocabulary's list of them
    col('Stories read', fmtCount(read.length), read.length ? `to the end, ${fmtCount(read.filter((r) => r.ts >= weekAgo).length)} this week` : 'read one to its end, aloud or by eye',
      read.slice(0, 3).map((r) => [r.d.name, when(r.ts), openStory(r.d)]), () => goStoryPage('read')),
  );
  return p;
}
