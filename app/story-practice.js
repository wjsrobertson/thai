// Stories, Listen and Build.
import { firstWrong, sameThai, tidiedNote } from '../typing.js';
import { queuePageAudio, sampleUrl, speakAndWait, stopAudio } from './audio.js';
import { arrivingQuiet } from './cards.js';
import { bumpDay } from './day-log.js';
import { goTo } from './nav.js';
import { currentScope, resolveScope } from './scopes.js';
import { looseTranslit, soundTranslit } from './search.js';
import { els, state } from './state.js';
import { autoNextOn, getPreferences, getSettings, loadStore, saveStore, setPreferences } from './store.js';
import { lineCard, listedStories, READING_COMMON, renderReading, sentenceText, showStoryPop, stopReadStories, storyRunOn } from './stories.js';
import { storyById } from './story-lists.js';
import { typedSlip, typeThaiKey } from './type-mode.js';
import { noteTypedKeys } from './typing-page.js';
import { movedTile } from './tile-drag.js';
import { fmtCount, lineIcon, popEl, SCROLL_BEHAVIOR, shuffled, speakerIcon, swallowClicks, toast } from './ui.js';
import { hideWordPop, popEnter, popFrom, showWordModal, showWordPop, wordPop } from './word-dialog.js';

// ---------- Stories: Listen and Build (2026-12-01) ----------
// The user's call: "Listening to sentences and building sentences would be good to do next. It could be
// separate areas in the Stories section, with icons in the same place as 'List | Flashcards' in
// Words/Phrases. It could be 'Read | Listen | Build'", then of the mock-up: "love it, please implement".
// Read is the stories' list, as before. Listen and Build go through the same stories (the picker's topic
// or story list), a story at a time and its lines in order, so each line has the ones before it:
// - Listen: a line plays with no text; you pick its meaning from three (Meaning), the word missing from
//   it from four (Gap), or type it (Type). Then it shows in full, its words tappable.
// - Build: the line's words as shuffled tiles, put back in order from its English, with ▶ to hear it
//   (From English | From sound till 2026-12-02, the user's call: one way, a speaker in place of Hear it).
// The end of a story lists its lines, ✓ or ↻, then Next story. Each line's first try is kept
// (store.storyPractice), and a story with a miss comes first next time. No timers, scores out of ten or
// hearts: a wrong answer shows the right one and you move on (the mock-up, signed off).
const STORY_PAGES = ['read', 'listen', 'build'];
export const storyPage = () => (STORY_PAGES.includes(getPreferences().storyPage) ? getPreferences().storyPage : 'read');
const BUILD_MIN = 3;  // a line of fewer words is no puzzle: skipped
const BUILD_MAX = 12; // nor one of more, which fills a phone with tiles (6% of lines)
const SLOWER = 0.75;  // Listen's Slower: this much of the Thai speed (Settings), at least 0.5
// The switch's icons (index.html has them too): headphones, and three blocks.
const STORY_ICONS = {
  listen: 'M3 15v-3a9 9 0 0 1 18 0v3M3 15h3v6H4a1 1 0 0 1-1-1zM21 15h-3v6h2a1 1 0 0 0 1-1z',
  build: 'M3 14h8v7H3zM13 14h8v7h-8zM8 3h8v7H8z',
};

export function paintStorySwitch() {
  const page = storyPage();
  els.storyPageButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.storyPage === page)));
  els.stage.dataset.storyPage = page;
}

export function goStoryPage(page) {
  if (storyRunOn()) stopReadStories();
  stopAudio();
  setPreferences({ storyPage: page });
  if (state.view !== 'reading') goTo('stories');
  else renderReading();
  window.scrollTo(0, 0);
}

// A line's words: { w, label } in order; a speaker's label ("ลุง:") is one, marked.
function lineTokens(th) {
  const out = [];
  for (const chunk of th.split(' ')) {
    chunk.split('|').forEach((tok, j) => {
      if (!tok) return;
      const label = tok.endsWith(':');
      out.push({ w: (label ? tok.slice(0, -1) : tok).replace(/_/g, ' '), label, space: j === 0 && out.length > 0 });
    });
  }
  return out;
}

// The lines a kind uses: Listen every line, Build those of BUILD_MIN–BUILD_MAX words.
export function practiceLines(kind, d) {
  const idx = d.passage.map((_, i) => i).filter((i) => sentenceText(d.passage[i].th).trim());
  if (kind !== 'build') return idx;
  return idx.filter((i) => {
    const n = lineTokens(d.passage[i].th).filter((t) => !t.label).length;
    return n >= BUILD_MIN && n <= BUILD_MAX;
  });
}

// A line's Thai, its words tappable for their dialog as in Read; `gap` (a word's index) shown as a blank,
// or filled with `fill`.
function practiceThai(d, line, { gap = -1, fill = null } = {}) {
  const own = new Map(d.cards.map((c) => [c.thai, c]));
  const p = popEl('p', 'sp-th');
  p.lang = 'th';
  lineTokens(line.th).forEach((t, i) => {
    if (t.space) p.append(' ');
    if (i === gap) {
      p.append(popEl('span', 'sp-gap' + (fill ? ' filled' : ''), fill || '?'));
      return;
    }
    const card = lineCard(line, t.w, own);
    if (card && !t.label) {
      const s = popEl('span', 'rw', t.w);
      s.tabIndex = 0;
      s.setAttribute('role', 'button');
      const pick = (e) => { e.stopPropagation(); e.preventDefault(); showWordPop(s, card); };
      s.addEventListener('click', pick);
      s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') pick(e); });
      p.append(s);
    } else p.append(t.w);
    if (t.label) p.append(':');
  });
  return p;
}

// A line's transliteration from its words' cards (as Read's).
export function practiceTranslit(d, line) {
  const own = new Map(d.cards.map((c) => [c.thai, c]));
  const tr = [];
  for (const t of lineTokens(line.th)) {
    const card = lineCard(line, t.w, own);
    tr.push((t.w === 'ๆ' && tr.length ? tr[tr.length - 1] : card?.translit || t.w) + (t.label ? ':' : ''));
  }
  return tr.join(' ');
}

const practiceRecord = (kind) => loadStore().storyPractice?.[kind] || {};

// The run for the page showing: kept while its scope and kind stay (so a word's dialog, or another
// page and back, finds it where it was), else started afresh: the first story with a missed line, else
// the first not yet done, else the first.
// From the other of Listen and Build, with the same choice of stories, it starts on the story that one was on
// (2026-12-21, the user: "When jumping between Listen and Build - let's keep the story we were viewing on the
// other section"), from its first line; a story with no line Build can use starts afresh as above.
function practiceRun(kind) {
  const scope = currentScope();
  const run = state.storyPractice;
  if (run && run.kind === kind && run.scopeId === (scope?.id || null)) return run;
  const ids = listedStories(scope).map((d) => d.id).filter((id) => practiceLines(kind, storyById(id)).length);
  const rec = practiceRecord(kind);
  const other = run && run.scopeId === (scope?.id || null) ? run.ids[run.idx] : null;
  // One opened on its own that isn't among the page's stories (practiseStory) stays on its own.
  const solo = !!other && !ids.includes(other) && practiceLines(kind, storyById(other)).length > 0;
  if (solo) ids.splice(0, ids.length, other);
  const start = (ids.includes(other) ? other : null) ?? ids.find((id) => rec[id]?.r?.includes(0)) ?? ids.find((id) => !rec[id]) ?? ids[0];
  state.storyPractice = { kind, scopeId: scope?.id || null, ids, idx: Math.max(0, ids.indexOf(start)), solo };
  beginStory(state.storyPractice);
  return state.storyPractice;
}

function beginStory(run) {
  const d = storyById(run.ids[run.idx]);
  Object.assign(run, { lines: d ? practiceLines(run.kind, d) : [], pos: 0, results: [], saved: [], ended: false });
  if (d) beginLine(run);
}

// One story's Listen or Build (Home's Try next; till 2026-12-21 the story dialog's buttons too): the run is the
// page's stories with it current, or just it when it isn't one of them.
export function practiseStory(kind, d) {
  hideWordPop();
  setPreferences({ storyPage: kind });
  const scope = state.kindScopes.stories ? resolveScope(state.kindScopes.stories) : null;
  const listed = listedStories(scope).map((x) => x.id).filter((id) => practiceLines(kind, storyById(id)).length);
  const ids = listed.includes(d.id) ? listed : [d.id];
  state.storyPractice = { kind, scopeId: scope?.id || null, ids, idx: ids.indexOf(d.id), solo: !listed.includes(d.id) };
  beginStory(state.storyPractice);
  if (state.view === 'reading' && state.kind === 'stories') renderReading();
  else goTo('stories');
  window.scrollTo(0, 0);
}

// Listen or Build on a story opened on its own (`solo`) that isn't one of the stories of the page's list or
// topic. The topic button says "Suggested story" then, not the list's name (2026-12-23, the user, on a story from
// Home under "My stories": it "should probably display something other than 'My Stories' as we are not in My
// Stories"), and the picker marks no choice as current, so picking that list goes to its stories. Read shows the
// list, so its name is right there.
export const onSoloStory = () => state.view === 'reading' && storyPage() !== 'read'
  && !!state.storyPractice?.solo && state.storyPractice.scopeId === (currentScope()?.id || null);

// A line's question, made once (so a redraw doesn't change it).
function beginLine(run) {
  const d = storyById(run.ids[run.idx]);
  const line = d.passage[run.lines[run.pos]];
  Object.assign(run, { picked: null, done: false, ok: null, typed: '', typedA: null, placed: [], marks: null, msg: '', tries: 0, hold: false });
  if (run.kind === 'listen') {
    run.q = { meaning: meaningOptions(run, d, line), gap: gapQuestion(run, d, line) };
  } else {
    const words = lineTokens(line.th).filter((t) => !t.label).map((t) => t.w);
    let order = shuffled(words.map((_, i) => i));
    for (let n = 0; n < 5 && order.every((x, i) => words[x] === words[i]); n++) order = shuffled(order);
    run.q = { words, tiles: order.map((i) => words[i]) };
  }
  run.autoPlay = true;
}

// Meaning: the line's English and two others, from the run's other stories (else any), about as long,
// a speaker's line against speakers' lines, so its shape doesn't give it away. Too few of those in the
// run's stories, any story's; still too few (a speaker's line, the rest narration), others' lines with
// this line's speaker put in front. Till 2026-12-06 it stopped at the run's stories: in My stories, The
// Nosy Auntie's "Auntie: What's your name?" had no others to show (the user's screenshot).
// A story word's sound with no tone or vowel length (soundTranslit of its card's transliteration), so
// หมา maa and ม้า máa meet; words with no card, their Thai with no tone mark.
let storyWordSounds = null;
function storyWordSound(w) {
  if (!storyWordSounds) {
    storyWordSounds = new Map();
    for (const x of state.decks) if (x.passage) for (const c of x.cards) {
      if (c.translit && !storyWordSounds.has(c.thai)) storyWordSounds.set(c.thai, soundTranslit(looseTranslit(c.translit)));
    }
  }
  return storyWordSounds.get(w) || w.replace(/[\u0E48-\u0E4B]/g, '');
}
const storyLineWords = new WeakMap(); // a passage line → its words (no speakers' labels)
const passageWords = (l) => {
  if (!storyLineWords.has(l)) storyLineWords.set(l, lineTokens(l.th).filter((t) => !t.label && t.w !== 'ๆ').map((t) => t.w));
  return storyLineWords.get(l);
};
const EN_SMALL = new Set(['the', 'and', 'are', 'was', 'you', 'not', 'for', 'with', 'this', 'that', 'his', 'her', 'its']);
// A line's English with no speaker or quotes: "Auntie: What's your name?" and Him: "What's your name?"
// are the one answer to the ear, so never each other's wrong answer.
const bareEn = (en) => en.replace(/^[^":]{1,24}: /, '').replace(/[^A-Za-z' ]/g, '').trim().toLowerCase();
const enWords = (en) => new Set(en.toLowerCase().replace(/^[^":]{1,24}: /, '').match(/[a-z']{3,}/g)?.filter((w) => !EN_SMALL.has(w)) || []);
// Other lines, by how alike they sound to `line`: a word in both 1, a soundalike (same sound, another
// word) 2, as it's the harder to tell apart; an English word in both ½; less ½ for each other word, so
// ม้า|มา comes before หมา|กับ|ม้า|มา|หา|ฉัน for หมา|มา. [{ en, score }], best first.
function soundalikeLines(d, line, stories) {
  const words = passageWords(line);
  const own = new Set(words);
  const sounds = new Set(words.map(storyWordSound));
  const en = enWords(line.en);
  const text = sentenceText(line.th).replace(/\s/g, '');
  const bare = bareEn(line.en);
  const out = [];
  const met = new Set();
  for (const x of stories) {
    if (met.has(x)) continue;
    met.add(x);
    for (const l of x.passage) {
      if (l === line || !l.en || bareEn(l.en) === bare) continue;
      let score = 0;
      const ws = new Set(passageWords(l));
      for (const w of ws) score += own.has(w) ? 1 : sounds.has(storyWordSound(w)) ? 2 : 0;
      if (!score) continue;
      score -= 0.5 * [...ws].filter((w) => !own.has(w) && !sounds.has(storyWordSound(w))).length; // words it has besides
      for (const w of enWords(l.en)) if (en.has(w)) score += 0.5;
      if (sentenceText(l.th).replace(/\s/g, '') === text) continue; // the same Thai: as right as the answer
      out.push({ en: l.en, score: score - Math.abs(l.en.length - line.en.length) / 100 + (x === d ? 0.75 : 0) + Math.random() / 10 });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

function meaningOptions(run, d, line) {
  const speaker = (en) => /^[^":]{1,24}: /.test(en);
  const same = (en) => en.toLowerCase() === line.en.toLowerCase();
  const others = run.ids.filter((id) => id !== d.id).map(storyById);
  const everyStory = state.decks.filter((x) => x.passage && x.id !== d.id);
  const near = (pool) => shuffled([...new Set(pool)]).slice(0, 60)
    .sort((a, b) => Math.abs(a.length - line.en.length) - Math.abs(b.length - line.en.length));
  const linesOf = (srcs) => srcs.flatMap((src) => src.passage.map((l) => l.en).filter((en) => en && !same(en)));
  // The closest-sounding lines first (2026-12-07, the user on The Dog and the Horse: "'The dog comes' is
  // the obvious answer since there is nothing about a horse or other ma soundalike… story answers should
  // be more related so they are harder"). Lines sharing the line's words, or words that differ only in
  // tone or vowel length (หมา and ม้า), from this story, the run's and every story: the best of them
  // and one more of the next few. Only short of two such lines, the old way: lines of about its length.
  const close = soundalikeLines(d, line, [d, ...others, ...everyStory])
    .filter((c) => !same(c.en) && speaker(c.en) === speaker(line.en));
  let wrong = [];
  const seen = new Set();
  const top = close.filter((c) => !seen.has(bareEn(c.en)) && seen.add(bareEn(c.en)));
  if (top.length >= 2) return shuffled([line.en, top[0].en, shuffled(top.slice(1, 4))[0].en]);
  if (top.length) wrong.push(top[0].en);
  for (const srcs of [others.length >= 2 ? others : everyStory, everyStory]) {
    wrong = [...wrong.slice(0, top.length ? 1 : 0), ...near(linesOf(srcs).filter((en) => speaker(en) === speaker(line.en) && !wrong.includes(en)))].slice(0, 2);
    if (wrong.length === 2) break;
  }
  if (wrong.length < 2) {
    const who = line.en.match(/^[^":]{1,24}: /)?.[0] || '';
    const rest = linesOf(everyStory).map((en) => who + en.replace(/^[^":]{1,24}: /, '')).filter((en) => !same(en) && !wrong.includes(en));
    wrong.push(...near(rest).slice(0, 2 - wrong.length));
  }
  return shuffled([line.en, ...wrong]);
}

// Gap: a word of the line (not a label; a less common one if there is one), and three others to pick
// from, of about its length, those starting with its letter first.
function gapQuestion(run, d, line) {
  const toks = lineTokens(line.th);
  const own = new Set(d.cards.map((c) => c.thai));
  const can = toks.map((t, i) => ({ t, i })).filter(({ t }) => !t.label && own.has(t.w) && t.w.length > 1);
  const pick = shuffled(can.filter(({ t }) => !READING_COMMON.has(t.w)))[0] || shuffled(can)[0] || toks.map((t, i) => ({ t, i })).find(({ t }) => !t.label);
  if (!pick) return null;
  const answer = pick.t.w;
  const inLine = new Set(toks.map((t) => t.w));
  const words = new Set();
  for (const id of [d.id, ...run.ids.filter((x) => x !== d.id).slice(0, 12)]) for (const c of storyById(id).cards) words.add(c.thai);
  const others = shuffled([...words].filter((w) => !inLine.has(w) && !w.includes(' ')))
    .sort((a, b) => (Math.abs(a.length - answer.length) - (a[0] === answer[0])) - (Math.abs(b.length - answer.length) - (b[0] === answer[0])))
    .slice(0, 3);
  return { at: pick.i, answer, options: shuffled([answer, ...others]) };
}

function playPracticeLine(btn = null) {
  const run = state.storyPractice;
  if (!run || run.ended) return;
  const d = storyById(run.ids[run.idx]);
  const text = sentenceText(d.passage[run.lines[run.pos]].th);
  const slow = run.kind === 'listen' && getPreferences().listenSlow;
  stopAudio();
  btn?.classList.add('playing');
  return speakAndWait(text, 'th', slow ? Math.max(0.5, getSettings().thaiSpeed * SLOWER) / getSettings().thaiSpeed : 1)
    .finally(() => btn?.classList.remove('playing'));
}

// Answered right, the next line after Cards' pause, as Cards, Tones and Time's Quiz go on (2026-12-19, the
// user, of Listen's Meaning: "can we auto-forward here on correct answer? same for build. like cards").
// Listen says nothing on a right answer, so the pause starts at once; Build says the line built, so it
// starts when that's been said (`after`). A typed answer that needed tidying has a note to read: the
// longer pause, as Flashcards' Type gives it. A miss waits for Next line, its line being said again.
// A press in the card meanwhile (a word of the line, the speaker, Slower), or P, holds it there
// (holdPracticeNext), as Tones' does; so does anything that moves the run (practiceLine, practiceStory)
// and a dialog or another page in front of it. Settings → Sections → Quizzes → Move on after a right answer turns it off.
let practiceNextTimer = 0;
function practiceAutoNext(run, { after = null, ms = getSettings().learnPauseMs } = {}) {
  clearTimeout(practiceNextTimer);
  if (!autoNextOn()) return; // Settings' switch (2026-12-19, the user's call; one for the app since 2026-12-20), on by default
  const [idx, pos] = [run.idx, run.pos];
  const here = () => state.storyPractice === run && run.idx === idx && run.pos === pos && run.done && !run.ended && !run.hold;
  Promise.resolve(after).catch(() => {}).then(() => {
    if (!here()) return;
    clearTimeout(practiceNextTimer);
    practiceNextTimer = setTimeout(() => {
      if (!here() || state.view !== 'reading' || state.kind !== 'stories' || storyPage() !== run.kind || wordPop || document.querySelector('dialog[open]')) return;
      practiceNext();
    }, ms);
  });
}

export function holdPracticeNext() {
  const run = state.storyPractice;
  if (!run?.done) return;
  run.hold = true;
  clearTimeout(practiceNextTimer);
}

// A line answered: its first try kept, and the day's count (Progress).
function practiceAnswered(run, ok) {
  run.done = true;
  // A tap's stray click on what the answer puts under the finger is swallowed for a moment (2026-12-02,
  // the user: picking the right answer on an iPhone opened a word of the line shown in its place, the
  // finger not yet up). The same guard as a long press's (onLongPress).
  swallowClicks(500, { held: true }); // still down: until it lifts, then 400 ms more
  if (run.ok === null) run.ok = ok;
  run.results[run.pos] = run.ok ? 1 : 0;
  bumpDay(run.kind === 'listen' ? 'sl' : 'sb', run.ok);
}

// The clips you're likely to hear next, fetched and held ahead (2026-12-02, the user: "when I navigate
// right on stories, there is a pause - is this audio loading holding up the page?"; drawing took 2–3 ms,
// the first line's clip was fetched only once it was asked to play): the line on show and the rest of
// this story's, then the first line of the next story and the one before.
function practicePreload(run) {
  if (getSettings().audioSource !== 'samples' || !run.ids.length) return;
  const said = (id, from, upTo) => {
    const d = storyById(id);
    return d ? practiceLines(run.kind, d).slice(from, upTo).map((i) => sentenceText(d.passage[i].th)) : [];
  };
  const n = run.ids.length;
  const texts = [
    ...said(run.ids[run.idx], run.ended ? 0 : run.pos),
    ...(n > 1 ? said(run.ids[(run.idx + 1) % n], 0, 2) : []),
    ...(n > 2 ? said(run.ids[(run.idx - 1 + n) % n], 0, 1) : []),
  ];
  queuePageAudio(texts.map((t) => ({ url: sampleUrl(t, 'th'), keep: true })).filter((e) => e.url));
}

// Lines by their place in the bar (2026-12-02, the user: the bar under the story's ‹ › "is a bit
// confusing - I feel like I want to navigate the sentences with it"): each line keeps what was done on it
// (its question, your pick or tiles, whether it's answered) when you leave it, so going back shows it as
// it was, answered or not, and only a first answer counts (results, bumpDay). A line not yet seen is
// asked afresh. Taps on the bar, a swipe on the card, ← →.
const LINE_STATE = ['q', 'picked', 'done', 'ok', 'typed', 'placed', 'marks', 'msg', 'tries'];
function practiceLine(i) {
  const run = state.storyPractice;
  if (!run || i < 0 || i >= run.lines.length || (i === run.pos && !run.ended)) return;
  clearTimeout(practiceNextTimer);
  stopAudio();
  if (!run.ended) run.saved[run.pos] = Object.fromEntries(LINE_STATE.map((k) => [k, run[k]]));
  run.ended = false;
  run.pos = i;
  if (run.saved[i]) Object.assign(run, structuredClone(run.saved[i]), { autoPlay: !run.saved[i].done && run.kind === 'listen' });
  else beginLine(run);
  renderStoryPractice();
}

function practiceNext() {
  const run = state.storyPractice;
  if (!run) return;
  clearTimeout(practiceNextTimer);
  stopAudio();
  if (run.pos + 1 < run.lines.length) {
    practiceLine(run.pos + 1);
    window.scrollTo(0, 0);
    return;
  } else {
    run.ended = true;
    const store = loadStore();
    ((store.storyPractice ||= {})[run.kind] ||= {})[run.ids[run.idx]] = { at: Date.now(), r: run.results.slice() };
    saveStore(store);
  }
  renderStoryPractice();
  window.scrollTo(0, 0);
}

function practiceStory(step) {
  const run = state.storyPractice;
  if (!run?.ids.length) return;
  clearTimeout(practiceNextTimer);
  stopAudio();
  // A story opened on its own (practiseStory) goes back to the page's stories after it.
  if (run.ids.length === 1 && step > 0) {
    const scope = currentScope();
    const ids = listedStories(scope).map((d) => d.id).filter((id) => practiceLines(run.kind, storyById(id)).length);
    const at = ids.indexOf(run.ids[0]);
    if (ids.length > 1) Object.assign(run, { ids, idx: at, solo: false });
  }
  run.idx = (run.idx + step + run.ids.length) % run.ids.length;
  beginStory(run);
  renderStoryPractice();
  window.scrollTo(0, 0);
}

export function renderStoryPractice() {
  const kind = storyPage();
  const run = practiceRun(kind);
  const box = els.storyPractice;
  const scope = currentScope();
  if (!run.ids.length) {
    const empty = popEl('div', 'reading-empty', !scope ? 'Choose a topic or a story list to start.'
      : kind === 'build' ? `No stories with lines to build for ${scope.name} yet.` : `No stories for ${scope.name} yet.`);
    box.replaceChildren(empty);
    return;
  }
  const d = storyById(run.ids[run.idx]);
  const head = popEl('div', 'sp-head');
  const arrow = (label, path, go, off) => {
    const b = popEl('button', 'sp-nav');
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(lineIcon('page-icon sp-nav-icon', '0 0 24 24', path));
    b.addEventListener('click', go);
    b.disabled = off;
    return b;
  };
  // ‹ is hidden at the first story (2026-12-20, the user: back from story 1 to 20 "looks weird"); › still goes
  // round from the last to the first, as Next story does.
  const nav = (label, step, path) => arrow(label, path, () => practiceStory(step), run.ids.length < 2 || (step < 0 && run.idx === 0));
  // The title row is the stories' (‹ › and "Story 3 of 10"; the title opens their list), the bar under it
  // the lines' (a segment a line, "Line 3 of 6" under it): each control by what it moves (2026-12-02).
  const title = popEl('button', 'sp-title', d.name);
  title.type = 'button';
  title.title = 'Choose a story';
  title.setAttribute('aria-haspopup', 'dialog');
  title.addEventListener('click', () => showPracticeStories(title));
  const where = popEl('span', 'sp-where', run.ids.length > 1 ? `Story ${fmtCount(run.idx + 1)} of ${fmtCount(run.ids.length)}` : 'Story');
  head.append(nav('Previous story', -1, 'M15 5l-7 7 7 7'), popEl('div', 'sp-head-main'), nav('Next story', 1, 'M9 5l7 7-7 7'));
  head.children[1].append(title, where);
  const dots = popEl('div', 'sp-dots');
  dots.setAttribute('role', 'group');
  dots.setAttribute('aria-label', 'Lines');
  run.lines.forEach((_, i) => {
    const seen = run.results[i] !== undefined || (i === run.pos && run.done);
    const b = popEl('button', 'sp-dot' + (seen ? ' done' : '') + (run.results[i] === 0 ? ' missed' : '') + (i === run.pos && !run.ended ? ' now' : ''));
    b.type = 'button';
    b.title = `Line ${i + 1}`;
    b.setAttribute('aria-label', `Line ${i + 1}${seen ? ', answered' : ''}`);
    if (i === run.pos && !run.ended) b.setAttribute('aria-current', 'step');
    b.addEventListener('click', () => practiceLine(i));
    dots.append(b);
  });
  const lineWhere = popEl('div', 'sp-line-where', run.ended ? 'How it went' : `Line ${fmtCount(run.pos + 1)} of ${fmtCount(run.lines.length)}`);
  // ‹ › for the lines too, each side of their bar, as the stories' are of the title (2026-12-20, the user: "add
  // arrows for the line navigation, to each side of the existing lines bars, similar to the story back forward
  // buttons just above it"). They stop at the ends (hidden there, their room kept, so the bar doesn't move);
  // from "How it went", ‹ is the last line.
  const lineRow = popEl('div', 'sp-lines');
  const last = run.lines.length - 1;
  lineRow.append(arrow('Previous line', 'M15 5l-7 7 7 7', () => practiceLine(run.ended ? last : run.pos - 1), !run.ended && run.pos === 0),
    dots, arrow('Next line', 'M9 5l7 7-7 7', () => practiceLine(run.pos + 1), run.ended || run.pos >= last));
  const parts = [head, lineRow, lineWhere];
  if (run.ended) parts.push(...practiceEnd(run, d));
  else {
    if (kind === 'listen') parts.push(practiceModes(kind), ...listenCard(run, d)); // Build has one way (2026-12-02)
    else parts.push(buildCard(run, d));
  }
  // The middle (.sp-mid: Gap's line, Type's box, Build's line; Meaning's play row is at the top) stays at one
  // height, its offset into the card kept from the last time it was drawn, for as long as you're on
  // Listen or Build asked the same way (2026-12-02, the user: on an iPhone 12 the question, speaker and
  // Slower "should not jump"; then "Build was the same"; then, as lines and stories change, answers on
  // two lines or one "jump around vertically"). A phone centres it in the room over the foot (mobile.css),
  // which moved with the foot's height; a top margin puts it back, as far as the card has room.
  const key = `${kind}:${kind === 'listen' ? getPreferences().listenMode || '' : ''}`;
  box.replaceChildren(...parts);
  if (!box.dataset.swipe) { // a swipe across the card: the next line, or the one before (2026-12-02)
    box.dataset.swipe = '1';
    let from = null;
    box.addEventListener('touchstart', (e) => { from = e.target.closest('.sp-card') && !e.target.closest('.sp-tile[data-tile]:not(:disabled)') && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    box.addEventListener('touchend', (e) => {
      if (!from) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - from[0];
      const dy = t.clientY - from[1];
      from = null;
      const run = state.storyPractice;
      if (!run || run.ended || Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
      practiceLine(run.pos + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }
  const card = box.querySelector('.sp-card');
  const mid = card?.querySelector(':scope > .sp-mid');
  if (mid) {
    const kept = state.storyPracticeMid?.key === key ? state.storyPracticeMid.off : null;
    if (kept !== null) {
      const room = card.getBoundingClientRect().bottom; // centred, the card fills the screen
      const margin = parseFloat(getComputedStyle(mid).marginTop) + card.getBoundingClientRect().top + kept - mid.getBoundingClientRect().top;
      mid.style.marginBottom = 'auto';
      mid.style.marginTop = `${Math.max(0, margin)}px`;
      const over = card.getBoundingClientRect().bottom - room; // more than the room: the card grew
      if (over > 0) mid.style.marginTop = `${Math.max(0, margin - over)}px`;
    }
    state.storyPracticeMid = { key, off: mid.getBoundingClientRect().top - card.getBoundingClientRect().top };
  }
  // Answered, Next line in view if the card runs under the tab bar (a long line, a large text size).
  // Worked out here, as iOS's scrollIntoView left it under the tab bar (scroll-padding not counted).
  const next = run.done && !run.ended ? box.querySelector('.sp-card .sp-next') : null;
  if (next) requestAnimationFrame(() => {
    const bar = document.querySelector('.tabs');
    const floor = (bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().top : window.innerHeight) - 12;
    const over = next.getBoundingClientRect().bottom - floor;
    if (over > 0) window.scrollBy({ top: over, behavior: SCROLL_BEHAVIOR() });
  });
  practicePreload(run);
  if (!run.ended && run.autoPlay && kind === 'listen' && !arrivingQuiet()) { // Build starts from the English: its ▶ when you want it
    run.autoPlay = false;
    playPracticeLine(box.querySelector('.sp-play'));
  }
  run.autoPlay = false;
}

// The run's stories, a row each, from the title (2026-12-02): ✓ once listened to (or built) to the end,
// the one on show marked; a row goes to that story, its Read opens it. A dialog of its own (home), so
// the story opened from it closes back to the list.
function showPracticeStories(anchor) {
  const run = state.storyPractice;
  if (!run) return;
  const rec = practiceRecord(run.kind);
  popFrom(anchor, { light: false });
  els.wordModalTr.textContent = '';
  els.wordModalEn.textContent = run.kind === 'listen' ? 'Stories to listen to' : 'Stories to build';
  const list = popEl('div', 'sp-list');
  run.ids.forEach((id, i) => {
    const d = storyById(id);
    if (!d) return;
    const row = popEl('div', 'sp-list-row' + (i === run.idx ? ' on' : ''));
    const go = popEl('button', 'sp-list-go');
    go.type = 'button';
    go.append(popEl('span', 'sp-list-mark', rec[id] ? '✓' : ''), popEl('span', 'sp-list-name', d.name), popEl('span', 'sp-list-desc', [d.group, d.description].filter(Boolean).join(' · ')));
    go.title = `${run.kind === 'listen' ? 'Listen to' : 'Build'} "${d.name}"`;
    if (i === run.idx) go.setAttribute('aria-current', 'true');
    go.addEventListener('click', () => {
      hideWordPop();
      if (i !== run.idx) practiceStory(i - run.idx);
    });
    const read = popEl('button', 'ghost sp-list-read', 'Read');
    read.type = 'button';
    read.title = `Read "${d.name}"`;
    read.addEventListener('click', () => showStoryPop(read, d));
    row.append(go, read);
    list.append(row);
  });
  popEnter(() => showPracticeStories(anchor), { home: true });
  els.wordModalBody.replaceChildren(list);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  list.querySelector('.sp-list-row.on')?.scrollIntoView({ block: 'center' });
  els.wordModalClose.focus({ preventScroll: true });
}

// Listen's Meaning | Gap | Type (prefs, as Flashcards' modes). Build's From English | From sound went
// (2026-12-02, the user: "Build does not need separate From sound and English - just put a speaker
// button instead of 'hear it'").
function practiceModes(kind) {
  const [key, modes] = ['listenMode', [['meaning', 'Meaning'], ['gap', 'Gap'], ['type', 'Type']]];
  const now = getPreferences()[key] || modes[0][0];
  const seg = popEl('div', 'segmented sp-modes');
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', kind === 'listen' ? 'How to answer' : 'Build from');
  for (const [k, label] of modes) {
    const b = popEl('button', 'seg-btn', label);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(k === now));
    b.addEventListener('click', () => {
      if (k === now) return;
      setPreferences({ [key]: k });
      const run = state.storyPractice;
      if (run && !run.done) { // the line asked again the new way
        beginLine(run);
        run.autoPlay = true;
      }
      renderStoryPractice();
    });
    seg.append(b);
  }
  return seg;
}

function practicePlayButton() {
  // The app's speaker, as everywhere a line or word plays (2026-12-01, the user: "usually we have a speaker
  // icon rather than (>)"), large as Time's Quiz's; it was a ▶ in an accent circle.
  const b = popEl('button', 'row-speak reader-play sp-play');
  b.type = 'button';
  b.title = 'Play the line (P)';
  b.setAttribute('aria-label', 'Play the line');
  b.append(speakerIcon());
  b.addEventListener('click', () => playPracticeLine(b));
  return b;
}

// The line in full once answered: its Thai (words tappable), transliteration and English, and Next.
// `thai` off where the line's Thai is on the card already (Gap's, filled in); `english` off where it is
// (Meaning's right answer, Build's prompt): once on a phone's screen is enough (2026-12-01).
// A › in the button that goes on (2026-12-02, the user: "'how it went' or 'next line' aren't the obvious
// next step... add a > icon of some sort to the inside"; then Build's Check too), as the app's other ways
// on (Try next's, the lists' rows).
export function nextChev() {
  const chev = popEl('span', 'sp-next-chev', '›');
  chev.setAttribute('aria-hidden', 'true');
  return chev;
}

function practiceReveal(run, d, line, { english = true, thai = true } = {}) {
  const box = popEl('div', 'sp-reveal');
  if (thai) box.append(practiceThai(d, line));
  box.append(popEl('p', 'sp-tr', practiceTranslit(d, line)));
  if (english) box.append(popEl('p', 'sp-en', line.en));
  const next = popEl('button', 'sp-next', run.pos + 1 < run.lines.length ? 'Next line' : 'How it went');
  next.append(nextChev());
  next.type = 'button';
  next.addEventListener('click', practiceNext);
  return [box, next];
}

function listenCard(run, d) {
  const line = d.passage[run.lines[run.pos]];
  const mode = getPreferences().listenMode || 'meaning';
  // No line before it (2026-12-02, the user: "we do not need to have the previous line displayed"; it
  // was one, as said, for the conversation's thread, two till 2026-12-01).
  const card = popEl('div', 'sp-card sp-listen');
  const top = popEl('div', 'sp-play-row');
  const slow = popEl('button', 'sp-chip', 'Slower');
  slow.type = 'button';
  slow.setAttribute('aria-pressed', String(!!getPreferences().listenSlow));
  slow.addEventListener('click', () => {
    setPreferences({ listenSlow: !getPreferences().listenSlow });
    slow.setAttribute('aria-pressed', String(!!getPreferences().listenSlow));
    playPracticeLine(card.querySelector('.sp-play'));
  });
  // Play, the question and Slower on one row (2026-12-01, the user: "the what did they say and slower
  // button are poorly aligned"; the question was under the two, centred, it at the left), which saves
  // the question's row too.
  const gap = run.q.gap;
  const asked = mode === 'meaning' || (mode === 'gap' && !gap) ? 'What did they say?' : mode === 'gap' ? 'Which word did you hear?' : 'Type what you hear';
  top.append(practicePlayButton(), popEl('p', 'sp-q', asked), slow);
  card.append(top);
  // On a phone the card fills the screen (mobile.css): .sp-mid takes the middle of it, the answers below
  // at its foot. Gap's middle is the line; Type's the box (2026-12-01). Meaning's play row stays at the
  // card's top, its answers at the foot (.sp-foot), so nothing moves as answers wrap or don't (2026-12-02,
  // the user's pick: "pin to top of card sounds good"; it was the middle, kept at one height).
  if (mode === 'meaning' || (mode === 'gap' && !gap)) {
    const opts = popEl('div', 'learn-pills sp-options sp-foot' + (run.done ? ' locked' : ''));
    run.q.meaning.forEach((en, i) => {
      if (run.done && en !== line.en && i !== run.picked) return; // answered: only yours and the right one
      const b = popEl('button', 'learn-pill', en);
      b.type = 'button';
      b.title = `${en} (${i + 1})`;
      if (run.done) b.classList.add(en === line.en ? 'correct' : i === run.picked ? 'wrong' : 'dimmed');
      b.addEventListener('click', () => listenPick(i));
      opts.append(b);
    });
    card.append(opts);
  } else if (mode === 'gap') {
    card.append(practiceThai(d, line, { gap: gap.at, fill: run.done ? gap.answer : null }));
    card.lastChild.classList.add('sp-mid');
    const opts = popEl('div', 'learn-pills sp-options sp-gap-options' + (run.done ? ' locked' : ''));
    gap.options.forEach((w, i) => {
      if (run.done && w !== gap.answer && i !== run.picked) return;
      const b = popEl('button', 'learn-pill thai-pill', w);
      b.type = 'button';
      b.lang = 'th';
      if (run.done) b.classList.add(w === gap.answer ? 'correct' : i === run.picked ? 'wrong' : 'dimmed');
      b.addEventListener('click', () => listenPick(i));
      opts.append(b);
    });
    card.append(opts);
  } else {
    const row = popEl('div', 'sp-type sp-mid');
    const input = popEl('input', 'sp-type-box' + (run.done ? (run.ok ? ' right' : ' wrong') : ''));
    Object.assign(input, { type: 'text', lang: 'th', value: run.typed, autocomplete: 'off', spellcheck: false, readOnly: run.done });
    // As Flashcards' box, which kept the iPhone's suggestions and corrections away (2026-12-09: this
    // one had only autocapitalize).
    for (const [k, v] of [['autocapitalize', 'off'], ['autocorrect', 'off'], ['writingsuggestions', 'false'], ['enterkeyhint', 'go']]) input.setAttribute(k, v);
    input.setAttribute('aria-label', 'What you heard, in Thai');
    input.placeholder = 'พิมพ์ที่นี่';
    const go = popEl('button', 'sp-type-go', 'Check');
    go.type = 'button';
    const check = () => {
      if (run.done) return;
      run.typed = input.value;
      if (/[A-Za-z]/.test(run.typed)) { // as Flashcards' Type: a phone's keyboard not on Thai
        toast('That’s not Thai: switch keyboards with 🌐');
        return;
      }
      if (!run.typed.trim()) { // empty: shows the answer, as a miss
        practiceAnswered(run, false);
      } else {
        // Where it went wrong, or why a right one needed tidying, as Flashcards' Type says (2026-12-09).
        const thai = sentenceText(line.th);
        const right = sameThai(run.typed, thai);
        run.typedA = right ? { right, note: tidiedNote(run.typed) } : { right, ...firstWrong(run.typed, thai) };
        noteTypedKeys(run.typed, thai, run.typedA); // Typing's keys (2026-12-09)
        practiceAnswered(run, right);
      }
      renderStoryPractice();
      if (!run.ok) playPracticeLine(); // as a picked answer: again only after a miss (2026-12-02)
      else practiceAutoNext(run, run.typedA?.note ? { ms: getSettings().wrongPauseMs } : {});
    };
    go.addEventListener('click', check);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
        return;
      }
      // A computer's keys as Thai by where they are (Kedmanee), as Flashcards' Type.
      if (typeThaiKey(e, input)) run.typed = input.value;
    });
    input.addEventListener('input', () => { run.typed = input.value; });
    if (!run.done) row.append(input, go);
    else row.append(run.typedA && !run.typedA.right ? typedSlip(run.typed, run.typedA.at, input.className) : input,
      popEl('span', 'sp-type-mark ' + (run.ok ? 'right' : 'wrong'), run.ok ? '✓' : '✗'));
    if (run.done && run.typedA?.note) row.append(popEl('p', 'sp-type-note', run.typedA.note)); // under the box
    card.append(row);
  }
  if (run.done) card.append(...practiceReveal(run, d, line, { english: !(mode === 'meaning' || (mode === 'gap' && !gap)), thai: !(mode === 'gap' && gap) }));
  return [card];
}

function listenPick(i) {
  const run = state.storyPractice;
  if (!run || run.done || run.ended) return;
  const d = storyById(run.ids[run.idx]);
  const line = d.passage[run.lines[run.pos]];
  const mode = getPreferences().listenMode || 'meaning';
  const options = mode === 'gap' && run.q.gap ? run.q.gap.options : run.q.meaning;
  if (i >= options.length) return;
  run.picked = i;
  const ok = mode === 'gap' && run.q.gap ? options[i] === run.q.gap.answer : options[i] === line.en;
  practiceAnswered(run, ok);
  renderStoryPractice();
  // Again, now with its words in front of you: only after a miss (2026-12-02, the user: "when I select
  // the right answer it should not play the sound again").
  if (!ok) playPracticeLine();
  else practiceAutoNext(run);
}

function buildCard(run, d) {
  const line = d.passage[run.lines[run.pos]];
  const card = popEl('div', 'sp-card');
  card.append(popEl('p', 'sp-q sp-prompt', line.en)); // the English to build, and ▶ by Check to hear the Thai
  const slots = popEl('div', 'sp-slots sp-mid'); // the line in the middle, the tiles at the foot (mobile.css)
  const label = lineTokens(line.th).find((t) => t.label);
  if (label) slots.append(Object.assign(popEl('span', 'sp-tile fixed', `${label.w}:`), { lang: 'th' }));
  run.placed.forEach((t, k) => {
    const b = popEl('button', 'sp-tile' + (run.marks ? (run.marks[k] ? ' ok' : ' bad') : run.done ? ' ok' : ''), run.q.tiles[t]);
    b.type = 'button';
    b.lang = 'th';
    b.dataset.tile = t;
    b.disabled = run.done;
    b.addEventListener('click', () => buildTap('placed', k));
    slots.append(b);
  });
  card.append(slots);
  if (run.done) {
    const [reveal, next] = practiceReveal(run, d, line, { english: false });
    const row = popEl('div', 'sp-btns sp-btns-play');
    row.append(practicePlayButton(), next);
    card.append(reveal, row);
    return card;
  }
  const pool = popEl('div', 'sp-pool');
  run.q.tiles.forEach((w, t) => {
    if (run.placed.includes(t)) return;
    const b = popEl('button', 'sp-tile', w);
    b.type = 'button';
    b.lang = 'th';
    b.dataset.tile = t;
    b.addEventListener('click', () => buildTap('pool', t));
    pool.append(b);
  });
  const msg = popEl('p', 'sp-msg', run.msg);
  msg.setAttribute('role', 'status');
  const btns = popEl('div', 'sp-btns sp-btns-play'); // the app's speaker, where "Hear it" was (2026-12-02)
  btns.append(practicePlayButton());
  const check = popEl('button', 'sp-next sp-check', run.marks ? 'Try again' : 'Check');
  if (!run.marks) check.append(nextChev());
  check.type = 'button';
  check.disabled = run.placed.length < run.q.tiles.length;
  check.addEventListener('click', buildCheck);
  btns.append(check);
  card.append(pool, msg, btns);
  return card;
}

// A tile tapped: from the pool onto the end of the line, or from the line back. After a Check, the next
// tap first sends the wrong ones back, so you fix the order rather than start again.
function buildTap(from, i) {
  const run = state.storyPractice;
  if (!run || run.done) return;
  if (run.marks) {
    const moving = from === 'placed' ? run.placed[i] : null;
    takeBackWrong(run);
    if (from === 'placed') {
      if (run.placed.includes(moving)) run.placed.splice(run.placed.indexOf(moving), 1);
      renderStoryPractice();
      return;
    }
  }
  if (from === 'pool') run.placed.push(i);
  else run.placed.splice(i, 1);
  run.msg = '';
  renderStoryPractice();
}

function takeBackWrong(run) {
  run.placed = run.placed.filter((_, k) => run.marks[k]);
  run.marks = null;
  run.msg = '';
}

// A tile dragged (tile-drag.js): only it moves, after a Check too, so one wrong word early on is one drag.
export function buildDrag(tile, at) {
  const run = state.storyPractice;
  const placed = run && !run.done && run.kind === 'build' && movedTile(run.placed, tile, at);
  if (!placed) return;
  Object.assign(run, { placed, marks: null, msg: '' });
  renderStoryPractice();
}

// After a miss the button is Try again, and sends the wrong ones back. It stayed Check, and checked the same order again
// with nothing to see for it (2027-01-01, the user's report: "I could not press the check button").
function buildCheck() {
  const run = state.storyPractice;
  if (!run || run.done || run.placed.length < run.q.tiles.length) return;
  if (run.marks) {
    takeBackWrong(run);
    renderStoryPractice();
    return;
  }
  // By the word, so two the same can go either way round.
  const marks = run.placed.map((t, k) => run.q.tiles[t] === run.q.words[k]);
  const wrong = marks.filter((m) => !m).length;
  if (!wrong) {
    run.marks = null;
    practiceAnswered(run, run.ok ?? true);
    renderStoryPractice();
    // On after it's said, first time or fixed: by then what was out of place has been put right.
    practiceAutoNext(run, { after: playPracticeLine() });
    return;
  }
  run.ok = false;
  run.marks = marks;
  run.msg = `${wrong === 1 ? 'One word is' : `${fmtCount(wrong)} words are`} out of place. Drag or tap to fix it.`;
  renderStoryPractice();
}

// The end of a story: how each line went, then Next story and Read it.
function practiceEnd(run, d) {
  const n = run.results.filter(Boolean).length;
  const card = popEl('div', 'sp-card sp-end');
  card.append(popEl('div', 'sp-end-n', `${fmtCount(n)} of ${fmtCount(run.lines.length)}`),
    popEl('div', 'sp-end-what', run.kind === 'listen' ? 'lines understood first time' : 'lines built first time'));
  const list = popEl('div', 'sp-end-lines');
  run.lines.forEach((li, k) => {
    const ok = run.results[k] === 1;
    const skipped = run.results[k] === undefined; // jumped past (practiceLine): blank, not a miss
    const row = popEl('div', 'sp-end-line');
    const mark = popEl('span', 'sp-mark ' + (skipped ? 'skipped' : ok ? 'ok' : 'again'), skipped ? '–' : ok ? '✓' : '↻');
    mark.setAttribute('aria-label', skipped ? 'not answered' : ok ? 'first time' : 'missed');
    const text = popEl('span', 'sp-end-text');
    const th = popEl('span', 'sp-end-th', sentenceText(d.passage[li].th));
    th.lang = 'th';
    text.append(th, ' ', popEl('span', 'sp-end-en', d.passage[li].en));
    row.append(mark, text);
    list.append(row);
  });
  const missed = run.results.filter((r) => r === 0).length;
  const nextD = run.ids.length > 1 ? storyById(run.ids[(run.idx + 1) % run.ids.length]) : null;
  const next = popEl('button', 'sp-next', nextD ? `Next story: ${nextD.name}` : 'Again');
  next.type = 'button';
  next.addEventListener('click', () => (nextD ? practiceStory(1) : (beginStory(run), renderStoryPractice())));
  const read = popEl('button', 'ghost sp-read', 'Read it');
  read.type = 'button';
  read.addEventListener('click', () => showStoryPop(read, d));
  // Next story and Read it under the score, the lines under them, so a long story's list never puts
  // them out of reach (2026-12-02, the user: "so scrolling is never required to press them"; they were
  // under the card).
  const btns = popEl('div', 'sp-end-btns');
  btns.append(next, read);
  card.append(btns, list, popEl('p', 'sp-end-note', missed ? `The ${missed === 1 ? 'line' : 'lines'} with ↻ ${missed === 1 ? 'comes' : 'come'} back: this story is first next time.` : 'Every line first time.'));
  return [card];
}

// Keys on Listen and Build: 1–4 pick an answer, P plays the line, Enter goes on (Next line, Check).
export function handleStoryPracticeKey(e) {
  const run = state.storyPractice;
  if (storyPage() === 'read' || !run || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.tagName === 'INPUT') return;
  const key = e.key.toLowerCase();
  if (key === 'p') {
    holdPracticeNext();
    playPracticeLine(els.storyPractice.querySelector('.sp-play'));
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') practiceLine(run.ended ? (e.key === 'ArrowLeft' ? run.lines.length - 1 : -1) : run.pos + (e.key === 'ArrowLeft' ? -1 : 1));
  else if (/^[1-4]$/.test(key) && run.kind === 'listen' && !run.done && getPreferences().listenMode !== 'type') listenPick(+key - 1);
  else if (key === 'enter') {
    e.preventDefault();
    if (run.ended) els.storyPractice.querySelector('.sp-next')?.click();
    else if (run.done) practiceNext();
    else if (run.kind === 'build') buildCheck();
  }
}
