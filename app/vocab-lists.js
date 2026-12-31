// Vocabulary: phrases and compound words made of words you know.
import { cardKey, mergeProgressIntoCards, nameUnder } from './data.js';
import { glossParts, knownLook, knownMap, VOCAB_ASIDE, vocabIndex } from './known.js';
import { kindNoun, setInTarget, targetName, targetWords, toastAdded } from './lists.js';
import { goTo } from './nav.js';
import { ofCount, phraseSortQueue, SORT_CHOICES, sortChoices } from './one-by-one.js';
import { els, state } from './state.js';
import { getSettings, loadStore, saveStore } from './store.js';
import { appendPhraseParts, phraseWords } from './tone-view.js';
import { confirmDialog, fmtCount, lineIcon, plural, popEl, reviewIcon, toast } from './ui.js';
import { renderVocab } from './vocab.js';
import { showWordPop } from './word-dialog.js';
import { wordlistColumns, wordRow } from './wordlist.js';

// ---------- Phrases from your words (2026-11-22) ----------
// The user's request: "a way to find phrases composed solely of words we know… see them in a list and
// add them to My Words". A phrase (a card in a topic of phrases) whose words (its `words`) are all ones
// you've said you know, in any run or with the word dialog's "I know this word" (knowButton); and,
// the user's pick, those one word short, the word to learn lit. A phrase with no word list (59: the
// Tone Chants, a template with a gap, an idiom not yet given one) can't be told, so isn't listed. A
// word you haven't answered counts as one you don't know. The lists open in place of the page, a
// table of List's rows (bookmark, spell, play), by topic or shortest first (Settings → Vocabulary).
// Its page is Compound words' too (2026-12-23, vocabCompoundSets): FROM_WORDS has what differs, by what's in the
// list, as its Add all and Select into go by (targetWords, SORT_CHOICES).
export const VOCAB_PHRASE_PAGE = 50;
const FROM_WORDS = {
  phrases: {
    name: 'Phrases from your words',
    sets: () => vocabPhraseSets(),
    // Two words short's (2026-11-29) is a third half: the full wording kept, wrapping on a phone.
    kinds: { known: 'All words known', short: 'One word short', short2: 'Two words short' },
    help: {
      known: 'Phrases made only of words you know. Tap one for its words, tones and stories.',
      short: "Phrases you're one word from: the word you don't know yet is highlighted. Tap it, and if you know it, say so there.",
      short2: "Phrases you're two words from: the words you don't know yet are highlighted. Tap one, and if you know it, say so there.",
    },
    empty: {
      known: 'None yet: say which words you know, and the phrases made of them come here.',
      short: 'None one word short.',
      short2: 'None two words short.',
    },
  },
  words: {
    name: 'Compound words from your words',
    sets: () => vocabCompoundSets(),
    kinds: { known: 'All parts known', short: 'One part short' },
    help: {
      known: "Words you haven't marked as known, made only of ones you have. Tap a word, or a part of it, to see it.",
      short: "Words you're one part from: the part you don't know yet is highlighted. Tap it, and if you know it, say so there.",
    },
    empty: {
      known: 'None yet: say which words you know, and the compound words made of them come here.',
      short: 'None one part short.',
    },
  },
};
let phraseCandidates = null; // [{ card, deck, words, thai: its words' Thai, each once }], built once
// Not suggested (2026-11-28, the user's call: "1 o'clock, 2 o'clock… not really useful in the same way
// as 'happy new year' or an idiom"): a drill's fill-ins, a pattern with one slot filled (6 am, the
// 21st, two hours, this book), marked in decks.json `suggest: false` on the card, or on the topic with
// `suggest: true` on its cards that are phrases in their own right (at what time?). Still in their
// topics everywhere else. A card in another topic too is suggested from there.
export const phraseSuggested = (d, c) => (c.suggest ?? d.suggest) !== false;

export function vocabPhraseSets(known = knownMap()) {
  if (!phraseCandidates) {
    phraseCandidates = [];
    const seen = new Set();
    for (const d of state.decks) {
      if (!d.phrases) continue;
      for (const c of d.cards) {
        if (!phraseSuggested(d, c)) continue;
        const key = cardKey(c);
        const words = !seen.has(key) && phraseWords(c);
        seen.add(key);
        if (words) phraseCandidates.push({ card: c, deck: d, words, thai: [...new Set(words.map((w) => w.thai))] });
      }
    }
  }
  // Two words short too (2026-11-29, the user's call, at about 250 words known: yesterday's 69 idioms
  // gave 1 ready and 1 one short, but 21 two short). `missing`: the words not known, lit in the row.
  const all = [];
  const short = [];
  const short2 = [];
  for (const p of phraseCandidates) {
    const missing = p.thai.filter((t) => known[t] !== 1);
    if (!missing.length) all.push(p);
    else if (missing.length === 1) short.push({ ...p, missing });
    else if (missing.length === 2) short2.push({ ...p, missing });
  }
  return { known: all, short, short2 };
}

// The page's row, under the count (2026-11-22; a panel at the foot, a See for each, till then): how
// many of each, opening the list with phrases in it. Not shown until there's a phrase in one.
export function renderPhrasePanel(known) {
  const sets = vocabPhraseSets(known);
  els.vocabPhrasePanel.hidden = !sets.known.length && !sets.short.length; // gone through or not: the page can show them
  if (els.vocabPhrasePanel.hidden) return;
  const n = (k) => vocabPhraseList(k, { of: 'phrases', sets }).length; // not gone through one by one
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const text = el('span', 'vocab-phrase-text');
  // "Phrases from your words", "16 ready · 107 one word short" (the user's pick, 2026-11-28: two lines
  // on a phone, not four). "Phrases from your known vocabulary", "16 with all words known · 107 with
  // one word short" from 2026-11-26 (the user's wording; "Phrases from your words", "all known" before).
  text.append(el('span', 'vocab-phrase-title', 'Phrases from your words'),
    // "129 ready · 379 almost", almost being one or two words short, as Stories' row (2026-11-29, the user's
    // pick: with Two words short, "…220 one word short · 159 two words short" wrapped on a phone).
    el('span', 'vocab-phrase-sub', `${fmtCount(n('known'))} ready · ${fmtCount(n('short') + n('short2'))} almost`));
  // With none in either (all sorted), it says so but doesn't open: no ›, disabled (the user's call,
  // 2026-11-26: "if there are 0 then this should not even be clickable").
  const none = !n('known') && !n('short') && !n('short2');
  els.vocabPhrasePanel.disabled = none;
  els.vocabPhrasePanel.replaceChildren(text, ...(none ? [] : [el('span', 'vocab-phrase-chevron', '›')]));
  els.vocabPhrasePanel.onclick = () => openVocabPhrases('phrases', 'known'); // always All words known, even empty (the user's call, 2026-11-26)
}

// ---------- Compound words from your words (2026-12-23) ----------
// The user's request: "if the user knows the word for tiger (sua) and star (dao), then they can be suggested
// the word 'suadao' - leopard". What's made of what is data/compounds.json's, a compound's card key -> its
// parts', each split checked by hand (tools/compounds.py says why there and not on the cards). A part counts
// when it's known in the meaning it has there (Known by meaning, 2026-12-21): "power" for กำลังใจ, not the
// "-ing" กำลัง. One you know already, or whose parts you're two short of, isn't suggested. A part that's a
// compound itself is one part (ห้องน้ำสาธารณะ is ห้องน้ำ + สาธารณะ), so learning one opens the next.
export let compoundParts = null; // data/compounds.json
let compoundLoad = null;
let compoundCandidates = null; // as phraseCandidates: [{ card, deck, words: its parts' cards }]

export function loadCompounds() {
  compoundLoad ||= fetch('data/compounds.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`compounds.json: ${res.status}`))))
    .then((data) => { compoundParts = data; })
    .catch(() => { compoundLoad = null; }); // tried again on the next visit
  return compoundLoad;
}

// Is a part known, in its meaning? A classifier that counts the thing itself has the thing's meaning: กล่อง's
// "(classifier) boxes, cartons" and its "box". Most used asks by the classifier's card for some 40 of those, and
// that Yes left กล่องข้าว "lunchbox" a part short; so either card's does, unless the part's own was a No.
export const isClfCard = (c) => c.english.startsWith('(classifier)');
export const countedThings = (c) => glossParts(c.english.replace(/\([^)]*\)/g, ''))
  .map((m) => m.replace(/^(an?|to) /, '').replace(/ies$/, 'y').replace(/(ch|sh|x|ss)es$/, '$1').replace(/([^s])s$/, '$1'));
export function partKnown(c, look) {
  const own = look.card(c);
  if (own !== undefined || !look.split(c.thai)) return own === 1;
  const things = countedThings(c);
  return vocabIndex().get(c.thai).cards.some(({ card }) => isClfCard(card) !== isClfCard(c) && look.card(card) === 1 && countedThings(card).some((m) => things.includes(m)));
}

function vocabCompoundSets() {
  if (!compoundCandidates && compoundParts) {
    compoundCandidates = [];
    const seen = new Set();
    for (const d of state.decks) { // under its first topic of words, as a phrase is under its first of phrases
      if (d.passage || d.phrases || VOCAB_ASIDE.has(d.category) || d.category === 'Slang & Swearing') continue;
      for (const card of d.cards) {
        const key = cardKey(card);
        const words = !seen.has(key) && compoundParts[key]?.map((k) => state.cardIndex.get(k)?.card);
        seen.add(key);
        if (words && words.every(Boolean)) compoundCandidates.push({ card, deck: d, words });
      }
    }
  }
  const look = knownLook();
  const all = [];
  const short = [];
  for (const p of compoundCandidates || []) {
    if (look.card(p.card) === 1) continue;
    const missing = [...new Set(p.words.filter((w) => !partKnown(w, look)).map((w) => w.thai))];
    if (!missing.length) all.push(p);
    else if (missing.length === 1) short.push({ ...p, missing });
  }
  return { known: all, short };
}

// Its row, under Stories': always there, as theirs. Its count is blank till the file's in, so nothing under it moves.
export function renderCompoundPanel() {
  const sets = vocabCompoundSets();
  const n = (k) => vocabPhraseList(k, { of: 'words', sets }).length;
  const empty = !sets.known.length && !sets.short.length;
  const none = !n('known') && !n('short');
  const text = popEl('span', 'vocab-phrase-text');
  text.append(popEl('span', 'vocab-phrase-title', FROM_WORDS.words.name),
    popEl('span', 'vocab-phrase-sub', !compoundParts ? '\u00a0' : empty ? 'None yet: mark more words you know' : `${fmtCount(n('known'))} ready · ${fmtCount(n('short'))} almost`));
  els.vocabCompoundPanel.disabled = none;
  els.vocabCompoundPanel.replaceChildren(text, ...(none ? [] : [popEl('span', 'vocab-phrase-chevron', '›')]));
  els.vocabCompoundPanel.onclick = () => openVocabPhrases('words', 'known');
}

// What it's made of, under it in its row and on Select into's card: "เสือ tiger + ดาว star", each part opening
// its word (`tap(card, text, class)` makes it), one not known yet lit.
export const madeOf = (p, tap) => p.words.flatMap((w, i) => [...(i ? [' + '] : []), tap(w, w.thai, p.missing?.includes(w.thai) ? 'ps-word vp-missing' : 'ps-word'), ` ${w.english}`]);

// ---------- the list of either ----------

// Vocabulary to mark words (Home's buttons): its page, or the run left part-way, not a list of phrases or stories
// it was left on (2026-12-23).
export function openVocabMarking() {
  state.vocabPhrases = null;
  state.vocabStories = null;
  state.vocabFamilies = 0;
  goTo('vocab');
}
function openVocabPhrases(of, kind) {
  state.vocabPhraseOf = of;
  state.vocabPhrases = kind;
  state.vocabPhraseShown = VOCAB_PHRASE_PAGE;
  renderVocab();
  window.scrollTo(0, 0);
}

export function leaveVocabPhrases() {
  state.vocabPhrases = null;
  renderVocab();
  window.scrollTo(0, 0);
}

// A list: Every word known | One word short (with their counts), what it is, Add all to your list, and
// the phrases as List's rows, in a tree of topics (vocabPhraseTree) or shortest first; a one-word-short phrase's Thai has
// its missing word lit, a tap on it opening that word (its "I know this word" then moves the phrase
// over). A page at a time.
// Gone through one by one (2026-11-26; openPhraseSort): store.phraseChoices, card key -> 1 added, 0 not (sortChoices;
// a compound's in wordChoices).

// A list as the page shows it: by default without the phrases gone through one by one (`done` keeps
// them); shortest first, or by topic in the tree's order (vocabPhraseTree: a category's topics
// together, as decks.json's order can come back to a category), which One by one goes in too.
// Dealt with: sorted (Added or Not added), or already in your phrase list, which there's nothing to
// add or sort (2026-11-30, the user's call: "it shouldn't be in the count if I can't add it or sort
// it"; a phrase already bookmarked was counted, with Add all shown but no Select into).
export function phraseDone(of = state.vocabPhraseOf, choices = sortChoices(of), target = targetWords(of)) {
  return (p) => cardKey(p.card) in choices || target.has(cardKey(p.card));
}

export function vocabPhraseList(kind, { of = state.vocabPhraseOf, sets = FROM_WORDS[of].sets(), done = false } = {}) {
  const isDone = phraseDone(of);
  const list = sets[kind].filter((p) => done || !isDone(p));
  if (getSettings().vocabPhraseOrder === 'shortest') return list.sort((a, b) => a.words.length - b.words.length || a.card.thai.length - b.card.thai.length);
  const catAt = new Map();
  for (const p of list) if (!catAt.has(p.deck.category)) catAt.set(p.deck.category, catAt.size);
  return list.sort((a, b) => catAt.get(a.deck.category) - catAt.get(b.deck.category)); // stable: topics keep their order
}

export function renderVocabPhrases() {
  const kind = state.vocabPhrases;
  const of = state.vocabPhraseOf;
  const from = FROM_WORDS[of];
  const sets = from.sets();
  const open = state.vocabPhraseOpen[of];
  const showDone = state.vocabPhraseShowDone[of];
  els.vocabPhrasesName.textContent = from.name;
  els.vocabPhraseKinds.forEach((b) => {
    const k = b.dataset.phraseKind;
    b.hidden = !from.kinds[k];
    if (b.hidden) return;
    b.setAttribute('aria-checked', String(k === kind));
    // (The user's call, 2026-11-29: "if the text wraps on the buttons, fine".)
    // The count on a line of its own (2026-12-04, the user: "make the 'All words known' text bigger"):
    // "All words known · 281" broke over three lines anywhere at Largest.
    b.replaceChildren(popEl('span', 'seg-kind-name', from.kinds[k]), popEl('span', 'seg-kind-count', fmtCount(vocabPhraseList(k, { sets }).length)));
  });
  els.vocabPhraseHelp.textContent = from.help[kind];
  const list = vocabPhraseList(kind, { sets, done: showDone });
  const byTopic = getSettings().vocabPhraseOrder !== 'shortest';
  const choices = sortChoices(of);
  // Add all (2026-11-26, the user's calls: "needs a confirmation dialog"; "after they have all been
  // added they should no longer appear… They should count as sorted… no need for a green button that
  // says 'All in My phrases'"): asks first (as List's Add all), then adds those not in
  // your phrase list and counts every one not sorted yet as sorted (Added), so they leave the list,
  // which then says "None left: you've sorted all 16." Those already in the list (a bookmark) are
  // counted too. Till then it added them and stayed, turning into a green "All in My phrases".
  const cards = mergeProgressIntoCards(list.map((p) => p.card));
  const isDone = phraseDone(of, choices);
  const unsorted = list.filter((p) => !isDone(p)); // not those shown as sorted or in your list
  els.vocabPhraseAdd.hidden = !unsorted.length;
  els.vocabPhraseAdd.replaceChildren(reviewIcon(), 'Add all to list'); // the list's name in the tooltip (2026-11-27, as the words')
  els.vocabPhraseAdd.title = `Add them all to ${targetName(of)}`;
  els.vocabPhraseAdd.onclick = () => addAllVocabPhrases(unsorted.map((p) => cardKey(p.card)));
  // One by one: those not in your list, nor gone through (openPhraseSort).
  const toSort = phraseSortQueue(list).length;
  els.vocabPhraseSort.hidden = !toSort;
  // "Sort into My phrases · 64", with the bookmark, as Add all's (the user's calls, 2026-11-26; it was "One by one").
  els.vocabPhraseSort.replaceChildren(reviewIcon(), 'Select into list'); // "Sort into My phrases" till 2026-11-27 (the user's call)
  els.vocabPhraseSort.title = `Go through the ${ofCount(of, toSort)} not in ${targetName(of)} one at a time, adding the ones you want`;
  // The ones gone through: hidden, unless shown (they're then marked Added or Not added).
  const done = sets[kind].filter(isDone).length; // sorted, or in your list already
  els.vocabPhraseDoneToggle.hidden = !done;
  els.vocabPhraseDoneToggle.textContent = `${showDone ? 'Hide' : 'Show'} ${fmtCount(done)} already sorted`; // the user's pick, 2026-11-26 (was "Show the 3 gone through")
  const cols = wordlistColumns();
  const words = targetWords(of);
  const rows = [];
  // A word in a row that opens its own dialog, not the row's: a phrase's one not known yet, a compound's parts.
  const tapWord = (w, text, cls) => {
    const span = Object.assign(document.createElement('span'), { className: cls, textContent: text, tabIndex: 0 });
    span.lang = 'th';
    span.setAttribute('role', 'button');
    span.title = `${w.thai}: ${w.english}`;
    const open = (e) => {
      e.preventDefault();
      e.stopPropagation(); // not the phrase's
      showWordPop(span, w);
    };
    span.addEventListener('click', open);
    span.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
    return span;
  };
  const phraseRow = (p, i) => {
    const tr = wordRow(cards[i], cols, words, { whole: of === 'words' });
    if (of === 'words') { // its parts, over the tag of one gone through
      const td = popEl('td', 'vp-made');
      td.append(...madeOf(p, tapWord));
      tr.lastChild.before(td);
    }
    const choice = choices[cardKey(p.card)];
    if (isDone(p)) { // shown with the ones gone through; one in your list without being sorted: In list
      tr.classList.add('vp-chosen');
      tr.cells[tr.cells.length - 2]?.append(Object.assign(document.createElement('span'), { className: 'vp-chosen-tag', textContent: choice === undefined ? 'In list' : choice ? 'Added' : 'Not added' }));
    }
    if (of !== 'words' && p.missing?.length) {
      // Its Thai word by word, the ones not known yet lit; each opens its own dialog.
      const td = tr.querySelector('td.col-thai');
      td.textContent = '';
      appendPhraseParts(td, p.card.thai, p.words, (w, text) => (p.missing.includes(w.thai) ? tapWord(w, text, 'vp-missing') : text));
    }
    return tr;
  };
  let left = 0; // phrases not shown yet: Show 50 more
  if (byTopic) {
    const tree = vocabPhraseTree(list, phraseRow, state.vocabPhraseShown);
    rows.push(...tree.rows);
    left = tree.left;
  } else list.slice(0, state.vocabPhraseShown).forEach((p, i) => rows.push(phraseRow(p, i)));
  // Expand all / Collapse all (2026-11-28, the user's call): every category and topic in the tree
  // open, or none; Collapse all once they all are. Only by topic, with something to open.
  const treeKeys = byTopic ? vocabPhraseTreeKeys(list) : [];
  const allOpen = treeKeys.length > 0 && treeKeys.every((k) => open.has(k));
  els.vocabPhraseExpand.hidden = !treeKeys.length;
  els.vocabPhraseExpand.replaceChildren(lineIcon('review-icon vocab-icon', '0 0 24 24', allOpen ? 'M7 11l5-5 5 5M7 18l5-5 5 5' : 'M7 6l5 5 5-5M7 13l5 5 5-5'), allOpen ? 'Collapse all' : 'Expand all');
  els.vocabPhraseExpand.setAttribute('aria-label', `${allOpen ? 'Collapse' : 'Expand'} all topics`);
  els.vocabPhraseExpand.onclick = () => {
    for (const k of treeKeys) open[allOpen ? 'delete' : 'add'](k);
    state.vocabPhraseShown = VOCAB_PHRASE_PAGE; // the first 50 again
    renderVocabPhrases();
  };
  // Empty: a line, unless what's left is sorted (the user's call, 2026-11-26: "None left: you've
  // sorted all 3" was a box not needed); Show 3 already sorted is then all there is.
  if (!list.length && !done) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td class="empty" colspan="4"></td>';
    tr.firstChild.textContent = from.empty[kind];
    rows.push(tr);
  }
  els.vocabPhraseRows.replaceChildren(...rows);
  els.vocabPhraseRows.closest('table').hidden = !rows.length; // no empty box
  els.vocabPhraseRows.closest('table').classList.toggle('show-spaces', !!getSettings().topicWordGaps); // Word gaps, as on List
  if (!byTopic) left = list.length - state.vocabPhraseShown;
  els.vocabPhraseMore.hidden = left <= 0;
  els.vocabPhraseMore.textContent = `Show ${Math.min(left, VOCAB_PHRASE_PAGE)} more · ${fmtCount(left)} left`;
}

// By topic, a tree (2026-11-26, the user's call: the list "can get very long… probably needs to be
// tree menu by topics"; till then every phrase, under its topic's heading, 50 at a time): the
// categories, each opening to its topics, each opening to its phrases, as the topic picker's are
// (without its groups: a category here has five topics at most). All closed at first; what's open
// stays so while Vocabulary's open (state.vocabPhraseOpen), across All known | One word short, so a
// phrase moving over on I know this word doesn't close anything. `row(p, i)` is a phrase's row.
// At most `limit` phrases (2026-11-28, the user's call: "only load the first 50 then have a button that
// loads 50 more at the bottom", as Stories' has; an open topic showed whole till then): past it nothing
// more, heads included, so Show 50 more follows on where the tree stops. `left`: the open phrases not shown.
function vocabPhraseTree(list, row, limit = Infinity) {
  const cats = new Map(); // category -> Map(deck -> [[p, i]])
  list.forEach((p, i) => {
    const cat = p.deck.category || 'Uncategorized';
    if (!cats.has(cat)) cats.set(cat, new Map());
    const decks = cats.get(cat);
    if (!decks.has(p.deck)) decks.set(p.deck, []);
    decks.get(p.deck).push([p, i]);
  });
  const open = state.vocabPhraseOpen[state.vocabPhraseOf];
  const head = (key, name, n, level) => {
    const tr = document.createElement('tr');
    tr.className = `vp-head vp-${level}`;
    const td = document.createElement('td');
    td.colSpan = 4;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'vp-head-btn';
    b.setAttribute('aria-expanded', String(open.has(key)));
    b.append(Object.assign(document.createElement('span'), { className: 'vp-caret', textContent: open.has(key) ? '▾' : '▸', ariaHidden: 'true' }),
      Object.assign(document.createElement('span'), { className: 'vp-head-name', textContent: name }),
      Object.assign(document.createElement('span'), { className: 'vp-head-count', textContent: fmtCount(n) }));
    b.addEventListener('click', () => {
      if (open.has(key)) open.delete(key);
      else open.add(key);
      renderVocabPhrases();
    });
    td.append(b);
    tr.append(td);
    return tr;
  };
  const out = [];
  let shown = 0;
  let left = 0;
  let cut = -1; // where the first phrase not shown would have gone
  for (const [cat, decks] of cats) {
    const n = [...decks.values()].reduce((sum, ps) => sum + ps.length, 0);
    const catAt = out.length;
    out.push(head(`c:${cat}`, cat, n, 'cat'));
    if (!open.has(`c:${cat}`)) continue;
    let catShown = 0;
    for (const [deck, ps] of decks) {
      const topicAt = out.length;
      out.push(head(`t:${deck.id}`, nameUnder(deck, 'category'), ps.length, 'topic'));
      if (!open.has(`t:${deck.id}`)) continue;
      let topicShown = 0;
      for (const [p, i] of ps) {
        if (shown < limit) {
          out.push(row(p, i));
          shown += 1;
          topicShown += 1;
          catShown += 1;
        } else {
          if (cut < 0) cut = catShown ? (topicShown ? out.length : topicAt) : catAt; // no head left with nothing under it
          left += 1;
        }
      }
    }
  }
  // With phrases past the limit, the tree stops there (the heads after it too); with none, every
  // closed head after the last phrase stays.
  return { rows: left ? out.slice(0, cut) : out, left };
}

// The tree's keys, as vocabPhraseTree makes them: each category's and each topic's.
function vocabPhraseTreeKeys(list) {
  const keys = new Set();
  for (const p of list) keys.add(`c:${p.deck.category || 'Uncategorized'}`).add(`t:${p.deck.id}`);
  return [...keys];
}

async function addAllVocabPhrases(keys) {
  const of = state.vocabPhraseOf;
  const [one, many] = [kindNoun(of, 1), kindNoun(of)];
  const n = keys.length;
  const outOf = () => { const target = targetWords(of); return keys.filter((k) => !target.has(k)); };
  const ok = await confirmDialog({
    change: { kind: of, text: () => { // again after Change: another list
      const name = targetName(of);
      const out = outOf();
      return {
        title: `Add all to '${name}'?`,
        message: !out.length ? `They're all in '${name}' already. Count the ${plural(n, one)} as sorted, so they leave this list?`
          : out.length === n ? `Add ${n === 1 ? `this ${one}` : `these ${fmtCount(n)} ${many}`} to '${name}'? They then count as sorted, so they leave this list.`
          : `Add the ${plural(out.length, one)} not in '${name}' yet? All ${fmtCount(n)} then count as sorted, so they leave this list.`,
        confirmLabel: out.length ? `Add ${fmtCount(out.length)}` : 'Count as sorted',
      };
    } },
  });
  if (!ok) return;
  const out = outOf(); // into the list chosen
  const store = loadStore();
  const choices = (store[SORT_CHOICES[of]] ||= {});
  for (const k of keys) choices[k] = 1;
  saveStore(store);
  if (out.length) {
    setInTarget(out, true, of);
    toastAdded(out, plural(out.length, one));
  } else {
    toast(`✓ ${plural(n, one)} counted as sorted`, { tone: 'good' });
  }
  if (state.view === 'vocab') renderVocab(); // the list, its counts, Vocabulary's row
}
