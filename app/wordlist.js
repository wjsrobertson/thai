// The List page: a topic's or list's words, and Read all.
import { isSpellable } from '../spell.js';
import { fitListTiles, sizeVowelTiles } from './alphabet.js';
import { sayingNow, speakAndWait, speakerPress, speakSpelling, stopAudio } from './audio.js';
import { allDecks, cardKey, cardSay, mergeProgressIntoCards, nameUnder } from './data.js';
import { kindNoun, listById, listKind, listScopeId, reviewButton, targetList, targetName, targetWords } from './lists.js';
import { currentScope, scopeKind } from './scopes.js';
import { looseThai, looseTranslit, soundTranslit, startDistance, translitKeys } from './search.js';
import { mutedNotice } from './settings.js';
import { els, state } from './state.js';
import { getSettings } from './store.js';
import { appendPhraseParts, phraseWords } from './tone-view.js';
import { cardNote, lineIcon, noteText, PAGE_ICONS, readAllIcon, reviewIcon, SCROLL_BEHAVIOR, speakerIcon, spellIcon, textWithArrows, wait } from './ui.js';
import { DIALECT_CATEGORIES, isPhraseCard, showWordPop } from './word-dialog.js';

// ---------- wordlist ----------

// Grouped tiles all take the widest one's width (เออะ is wider than อะ), so the columns line up
// when the rows are centred (2026-10-13, the user's call). Measured with the tiles at their own
// width, again when the fonts arrive, the window resizes or the text size changes.
export function sizeLetterTiles() { // the Alphabet's now: a topic's board, which this was written for, went on 2026-12-20
  if (els.alphaVowels) sizeVowelTiles();
  fitListTiles();
}

function sizeTiles(grid) {
  if (!grid.classList.contains('letter-groups') || grid.classList.contains('letters') || !grid.offsetParent) return;
  grid.style.removeProperty('--tile-w');
  grid.classList.remove('tight');
  const widest = Math.ceil(Math.max(...[...grid.querySelectorAll('.letter-tile')].map((t) => t.getBoundingClientRect().width)));
  if (!(widest > 0)) return;
  // No wider than lets the biggest group fit the width (Final Sound Families' five, with เกอว, on a
  // phone); then the tiles' side padding shrinks (.tight) so the widest word still fits.
  const most = Math.max(...[...grid.children].map((g) => g.childElementCount));
  const gap = parseFloat(getComputedStyle(grid.firstElementChild).columnGap) || 0;
  const room = Math.floor((grid.clientWidth - (most - 1) * gap) / most);
  grid.style.setProperty('--tile-w', `${Math.min(widest, room)}px`);
  grid.classList.toggle('tight', room < widest);
}

// The word tables' columns (the Topics page, the Dictionary): the chosen first (Settings → List →
// Show first), then the other two in fixed order.
export const COL_META = {
  thai:     { label: 'Thai',           cls: 'col-thai' },
  translit: { label: 'Transliteration', cls: 'col-translit' },
  english:  { label: 'English',        cls: 'col-english' },
};
export function wordlistColumns() {
  const first = getSettings().wordlistFirst === 'english' ? 'english' : 'thai';
  return [first, ...['thai', 'translit', 'english'].filter((k) => k !== first)];
}

export function renderWordlist() {
  if (!state.currentDeckId) return;
  const deck = currentScope();
  if (!deck) return;
  // A phrase's words get gaps if Settings → Topics → "Word gaps in phrases" is on (off by default,
  // since Thai is written without them; the user's call, 2026-10-10). The reader has its own button.
  els.wordtable.classList.toggle('show-spaces', !!getSettings().topicWordGaps);
  // Several topics, in list order: a heading row before each topic's words (a story list's: before each
  // story's, groupOf).
  const topicHeadings = deck.decks.length > 1;
  const headingOf = deck.groupOf || deck.deckOf;
  let lastTopic = null;

  // The name in bold, the description under it in normal weight (until 2026-10-08 both were one
  // bold line, "Name — description", five bold lines for some topics on a phone).
  const title = Object.assign(document.createElement('span'), { className: 'wordlist-title', textContent: deck.name });
  // A list's "N words" isn't shown here (the user's call, 2026-10-20); the picker's row has it.
  const desc = deck.description && deck.kind !== 'list' ? [textWithArrows(Object.assign(document.createElement('span'), { className: 'wordlist-desc' }), deck.description)] : [];
  els.wordlistDeckName.replaceChildren(title, ...desc);
  // No intro or tiles under the name since 2026-12-20 (the user: "get rid of all the special intros and just have
  // the topics as word/phrase lists"): a topic's `about` and `board` drew here till then. What they said is on the
  // Learn pages. A topic had a button to its place there (decks.json `learn`) till 2026-12-21: the user, "topics
  // become just a list of words, phrases and stories".
  const kind = scopeKind(deck); // a choice of phrases adds to your phrase list (2026-11-22)
  const words = targetWords(kind);
  const target = targetList(kind);
  const isList = deck.kind === 'list';
  const own = isList && deck.id === listScopeId(target?.id); // the list 🔁 adds to
  // Adding words to a list from another topic or list (Add words): a bar over the page says where
  // they go, with Done to go back to it.
  const adding = state.addingTo && deck.id !== listScopeId(state.addingTo) ? listById(state.addingTo) : null;
  els.addingBar.hidden = !adding;
  if (adding) {
    els.addingName.textContent = adding.name;
    document.getElementById('adding-noun').textContent = kindNoun(listKind(adding)); // "Adding phrases to" (2026-11-22)
  }
  // One of your lists: its buttons under its name (2026-11-27): Add words always; Read all, Move items
  // and Remove items with something in it. The bar's Add all and Read all are a topic's.
  els.listActions.hidden = !isList;
  const has = isList && deck.cards.length > 0;
  for (const b of [els.listReadAll, els.listMove, els.listRemove]) b.hidden = !has;
  els.listActions.classList.toggle('only-add', !has);
  if (isList) els.listAdd.querySelector('.list-add-label').textContent = `Add ${kindNoun(scopeKind(deck))}`;

  // In list order (the headings sorted the table until 2026-10-12), a search's matches, a page at a time.
  wordsFor(deck.id);
  const q = state.wordQuery.trim();
  const paged = deck.kind !== 'topic'; // a topic shows whole (the 44 consonants are one)
  els.wordlistSearch.hidden = !paged || (state.listCards.length <= WORD_PAGE && !q);
  const rows = paged ? pagedWords(listedWords()) : state.listCards;
  if (!paged) els.wordlistMore.hidden = true;

  const cols = wordlistColumns();

  // Render header
  els.wordtableHead.innerHTML = '';
  const headRow = document.createElement('tr');
  for (const key of cols) {
    const th = document.createElement('th');
    th.textContent = COL_META[key].label;
    headRow.appendChild(th);
  }
  const audioTh = document.createElement('th');
  audioTh.setAttribute('aria-label', 'Audio');
  headRow.appendChild(audioTh);
  els.wordtableHead.appendChild(headRow);

  // Render rows
  els.wordtableBody.innerHTML = '';
  if (rows.length === 0) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td class="empty" colspan="4"></td>';
    tr.firstChild.textContent = q ? `No ${kindNoun(kind)} match "${q}".` : isList ? `No ${kindNoun(kind)} yet. Add ${kindNoun(kind)} chooses some from a topic or another list.`
      : 'No matches.';
    els.wordtableBody.appendChild(tr);
  } else {
    // A list's words taken out of it since the page opened: faded, but still usable, 🔁 putting one
    // back (the user's call, 2026-10-20: a sign it won't be there next time).
    // So is a word taken out of the list being added to, from Add words' topic (the same day).
    const inList = isList ? new Set(listById(deck.id.slice(5))?.words || []) : null;
    const frag = document.createDocumentFragment();
    for (const c of rows) {
      const topic = topicHeadings && headingOf.get(c.key);
      if (topic && topic !== lastTopic) {
        lastTopic = topic;
        const th = document.createElement('tr');
        th.className = 'wl-topic';
        th.innerHTML = '<td colspan="4"></td>';
        th.firstChild.textContent = deck.kind === 'group' || deck.kind === 'category' ? nameUnder(topic, deck.kind) : topic.name; // the page's title is its heading
        frag.appendChild(th);
      }
      const tr = wordRow(c, cols, words, { said: !isList && (deck.kind === 'topic' || topicHeadings) ? topicUsage(deck.deckOf.get(c.key) || {}) : null });
      if ((inList && !inList.has(c.key)) || (adding && state.takenOut.has(c.key) && !words.has(c.key))) tr.classList.add('row-removed');
      frag.appendChild(tr);
    }
    els.wordtableBody.appendChild(frag);
  }

  // The list 🔁 adds to: Add words. Anything else: Add all to it, or with the whole lot in, "✓ All
  // in …", which takes them all out.
  const allIn = !own && state.listCards.length > 0 && state.listCards.every((c) => words.has(c.key));
  els.wordlistAddAll.classList.toggle('all-in', allIn);
  els.wordlistAddAll.hidden = isList || state.listCards.length === 0; // a list's is under its name (els.listAdd)
  els.readAloud.hidden = isList;
  if (own) {
    els.wordlistAddAll.replaceChildren(`＋ Add ${kindNoun(kind)}`);
  } else if (allIn) {
    // Both labels share one grid cell, so hovering ("− Remove all") doesn't change the width.
    const idle = Object.assign(document.createElement('span'), { className: 'label-idle' });
    idle.append(reviewIcon(true), 'All in list'); // the list's name in the tooltip (2026-11-27, as Add all's)
    const hover = Object.assign(document.createElement('span'), { className: 'label-hover', textContent: '− Remove all' });
    els.wordlistAddAll.replaceChildren(idle, hover);
  } else {
    // "Add all to list", the name in its tooltip (2026-11-27, the user's call, so Select into fits beside
    // it); "Add all to Food words" till then, "…to Cards" until 2026-10-20.
    els.wordlistAddAll.replaceChildren(reviewIcon(), 'Add all to list');
  }
  els.wordlistAddAll.title = own ? `Add ${kindNoun(kind)} to '${targetName(kind)}'` : allIn ? `Remove all from '${targetName(kind)}'` : `Add all to '${targetName(kind)}'`;
  // A topic's Select into (2026-11-27): while some of its words aren't in your list.
  els.wordlistSelect.hidden = isList || allIn || state.listCards.length === 0;
  if (!els.wordlistSelect.hidden) {
    els.wordlistSelect.replaceChildren(lineIcon('page-icon list-action-icon', '0 0 24 24', PAGE_ICONS.mylist), 'Select into list'); // the bookmark, as Add all's (2026-11-27)
    els.wordlistSelect.title = `Go through them one by one, adding the ones you want to '${targetName(kind)}'`;
  }
}

// A long list in pages (the user's call, 2026-10-20: your lists can grow without end), as Reading's
// stories are, 25 at a time rather than 10, with a search when there's more than a page. Groups and
// categories too; a topic shows whole. Read all reads every match, showing the next page as it
// reaches it.
export const WORD_PAGE = 25;
function listedWords() {
  const q = state.wordQuery.trim();
  if (!q) return state.listCards;
  const found = state.listCards.filter((c) => wordMatches(c, q));
  return found.length ? found : state.listCards.filter((c) => wordMatches(c, q, true));
}

function pagedWords(rows) {
  const at = state.reading.currentKey ? rows.findIndex((c) => c.key === state.reading.currentKey) : -1;
  if (at >= state.wordShown) state.wordShown = (Math.floor(at / WORD_PAGE) + 1) * WORD_PAGE;
  const left = rows.length - state.wordShown;
  els.wordlistMore.hidden = left <= 0;
  if (left > 0) els.wordlistMore.textContent = `Show ${Math.min(left, WORD_PAGE)} more · ${left} left`;
  return rows.slice(0, state.wordShown);
}

// A new topic or list starts at the top: the first page, and no search.
function wordsFor(key) {
  if (key === state.wordFor) return;
  state.wordFor = key;
  state.takenOut.clear();
  state.addedHere.clear();
  state.wordShown = WORD_PAGE;
  state.wordQuery = '';
  els.wordlistSearch.value = '';
}

// The List page's search, kept in list order: a Thai query finds the Thai, anything else the
// English, or the transliteration; both by sound (looseThai, soundTranslit), as wordSearch's, and the
// transliteration as popular romanisation reads it too. `near`: near misses only (startDistance),
// which listedWords tries when nothing matches, since here they'd be mixed in, not ranked last.
export function wordMatches(c, q, near = false) {
  if (/[\u0E00-\u0E7F]/.test(q)) return !near && looseThai(c.thai).includes(looseThai(q));
  const { keys, edits } = translitKeys(q);
  const sound = soundTranslit(looseTranslit(c.translit || ''));
  if (near) return !!edits && keys.some((k) => startDistance(k, sound, edits) <= edits);
  if (c.english.toLowerCase().includes(q.toLowerCase())) return true;
  return keys[0].length >= 2 && keys.some((k) => sound.includes(k));
}

// The List page's rows for a list, afresh (they're kept while it's open: listsChanged).
export function freshListCards() {
  const scope = currentScope();
  if (scope?.kind === 'list' || scope?.kind === 'stories') state.listCards = mergeProgressIntoCards(scope.cards);
}

// A word's row, as on the Topics page and in the Dictionary: its Thai (opening the word dialog; a
// phrase's words each open their own), transliteration and English (opening it too), the note under
// the English, and the add to a list (🔁), spell and play buttons. `cols` is the column order
// (wordlistColumns); `words`, the target list's (a Set).
// Words not everyone will understand, or that could offend, marked as such (2026-12-16, the user: "slang or regional
// words need to be marked as such in dictionary. Don't want users adding words that people may not understand").
// From the topics: a meaning that's only in slang, swearing or regional ones takes their tag; in an ordinary topic
// too, it's ordinary, unless its English or note says otherwise ("to eat (rude)"). By card, so ไข่ is marked as
// "balls", not as "egg". decks.json `tag` on a topic or card overrides it (false: an ordinary word in such a topic).
const USAGE_TAGS = {
  Slang: 'Slang: not everyone will know it, and it’s for friends, not formal talk',
  Rude: 'Rude: could offend, so know it rather than say it',
  Offensive: 'Offensive: a slur or an insult to a group of people',
  Southern: 'Southern Thai: people elsewhere may not understand it',
  Isan: 'Isan, the north-east: people elsewhere may not understand it',
  Northern: 'Northern Thai: people elsewhere may not understand it',
};
function topicUsage(d) {
  if (d.tag !== undefined) return d.tag || null;
  if (d.category === 'Slang & Swearing') return d.group !== 'Swearing & Insults' ? 'Slang' : d.name.startsWith('Slurs') ? 'Offensive' : 'Rude';
  if (DIALECT_CATEGORIES.has(d.category)) return d.category.replace(' Thai', '');
  return d.name?.startsWith('Crime Slang') ? 'Slang' : null;
}
let usageTags = null; // cardKey -> its tags
export function usageOf(key) {
  if (!allDecks.length) return [];
  if (!usageTags) {
    const found = new Map();
    for (const d of allDecks) {
      if (d.passage || d.category === 'Thai Script') continue;
      const topic = topicUsage(d);
      for (const c of d.cards) {
        const k = cardKey(c);
        if (!found.has(k)) found.set(k, { card: c, own: undefined, topics: new Set() });
        const f = found.get(k);
        f.topics.add(topic);
        if (c.tag !== undefined) f.own = c.tag;
      }
    }
    usageTags = new Map();
    for (const [k, { card, own, topics }] of found) {
      const said = /^\((?:mildly |very )?rude\b|\brude\)$/.test(card.english) ? 'Rude' : /\(slang\)$/.test(card.english) || /^Slang\b/.test(card.note || '') ? 'Slang'
        : /\((Southern|Isan|Northern)\)$/.exec(card.english)?.[1];
      const tags = own !== undefined ? [own] : topics.has(null) ? [said] : [...topics];
      if (tags.some(Boolean)) usageTags.set(k, tags.filter(Boolean));
    }
  }
  return usageTags.get(key) || [];
}
// A card's English and its tags, for wherever there's room to show them. Its own "(Southern)" or "(rude)" at the end goes,
// the tag saying it (2026-12-16, the user: "we can get rid of all the '(Southern)' and so on in the words now"). Only
// from what's shown: a quiz's question or a story's gloss is words alone, where แดก as plain "to eat" would mislead.
// `said`: a tag the page says already (a Southern topic's rows).
const LABEL_TAGS = { southern: ['Southern'], isan: ['Isan'], northern: ['Northern'], slang: ['Slang'] }; // any other is Rude or Offensive
const USAGE_LABEL = /\s*\(((?:southern|isan|northern|slang|rude|vulgar|crude|offensive|derogatory)(?:, (?:southern|isan|northern))*)\)$/i;
export function englishMarked(card, said = null) {
  const tags = usageOf(cardKey(card));
  const label = USAGE_LABEL.exec(card.english);
  const told = label && label[1].toLowerCase().split(', ').every((l) => (LABEL_TAGS[l] || ['Rude', 'Offensive']).some((t) => tags.includes(t)));
  return [told ? card.english.slice(0, label.index) : card.english, ...tags.filter((t) => t !== said).flatMap((t) => [' ', Object.assign(document.createElement('span'), {
    className: `usage-tag${t === 'Rude' || t === 'Offensive' ? ' strong' : ''}`, textContent: t, title: USAGE_TAGS[t] })])];
}

// `said`: the usage tag the page's topic gives all its words, so its rows don't each repeat it (englishMarked).
// `whole`: the Thai opens the card's own dialog though the card lists its words (a compound's row has them under it).
export function wordRow(c, cols, words, { said = null, whole = false } = {}) {
  const tr = document.createElement('tr');
  tr.dataset.key = c.key;
  if (state.reading.active && state.reading.currentKey === c.key) {
    tr.classList.add('now-playing');
  }
  for (const key of cols) {
    const td = document.createElement('td');
    td.className = COL_META[key].cls;
    if (key === 'english') td.append(...englishMarked(c, said));
    else td.textContent = c[key];
    // The Thai opens the word pop-up, as a word in the reader does (2026-10-09, the user's request).
    // A card of several words is split into its words, each opening its own pop-up (2026-10-10, the
    // user's request; phraseWords); the row's buttons still add, spell and play the whole of it.
    // A phrase's Thai opens the phrase dialog instead, as its transliteration and English do
    // (2026-11-22, the user's call); its words are a tap away in there. Word gaps still show.
    const parts = key === 'thai' && !whole && phraseWords(c);
    const phrase = key === 'thai' && isPhraseCard(c);
    if (parts && phrase) {
      td.textContent = '';
      appendPhraseParts(td, c.thai, parts, (w, text) => text);
    }
    if (parts && !phrase) {
      td.textContent = '';
      td.classList.add('col-phrase');
      // Between words (Thai writes none): a space that Settings → Topics → Word gaps shows.
      appendPhraseParts(td, c.thai, parts, (w, text) => {
        const span = Object.assign(document.createElement('span'), { className: 'tw', textContent: text });
        span.tabIndex = 0;
        span.setAttribute('role', 'button');
        span.title = `Show ${w.thai}`;
        const open = (e) => {
          e.preventDefault();
          showWordPop(span, w);
        };
        span.addEventListener('click', open);
        span.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
        return span;
      });
    } else if (key === 'thai') {
      td.tabIndex = 0;
      td.setAttribute('role', 'button');
      td.title = phrase ? 'Show the phrase' : 'Show the word';
      const open = (e) => {
        e.preventDefault();
        showWordPop(td, c);
      };
      td.addEventListener('click', open);
      td.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
    }
    // The transliteration and English open the word dialog too, for the whole card (a phrase's
    // too; 2026-10-11, the user's request). Not tab stops: the Thai is the row's.
    if (key === 'translit' || key === 'english') {
      td.classList.add('opens-word');
      td.addEventListener('click', () => showWordPop(td, c));
    }
    // English column gets the note appended below.
    if (key === 'english' && cardNote(c)) {
      const span = document.createElement('span');
      span.className = 'col-note';
      td.appendChild(noteText(span, cardNote(c)));
    }
    tr.appendChild(td);
  }
  const audioTd = document.createElement('td');
  audioTd.className = 'col-audio';
  // Add to / remove from the target list, left of the speaker (reviewButton).
  const rv = reviewButton(c.key, c.thai, words);
  audioTd.append(rv);
  if (isSpellable(c.thai)) {
    const sp = document.createElement('button');
    sp.type = 'button';
    sp.className = 'row-spell';
    sp.append(spellIcon());
    sp.title = `Spell ${c.thai} aloud`;
    sp.setAttribute('aria-label', sp.title);
    sp.addEventListener('click', () => speakSpelling(c, [sp]));
    audioTd.append(sp);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'row-speak' + (sayingNow(cardSay(c)) ? ' playing' : '');
  btn.dataset.say = cardSay(c);
  btn.setAttribute('aria-label', 'Play audio');
  btn.append(speakerIcon());
  btn.addEventListener('click', () => speakerPress(btn, cardSay(c)));
  audioTd.appendChild(btn);
  tr.appendChild(audioTd);
  return tr;
}

// ---------- wordlist read-aloud ----------

async function startReadAloud() {
  if (state.reading.active || mutedNotice()) return;
  const rows = listedWords(); // a search's matches, every page (pagedWords shows the next as it gets there)
  if (rows.length === 0) return;

  state.reading.active = true;
  const token = ++state.reading.token; // invalidates earlier runs
  paintReadAloud(true);

  try {
    for (const card of rows) {
      if (token !== state.reading.token) return;
      state.reading.currentKey = card.key;
      renderWordlist();
      // Scroll the row into view if needed.
      const rowEl = els.wordtableBody.querySelector('tr.now-playing');
      if (rowEl) rowEl.scrollIntoView({ block: 'nearest', behavior: SCROLL_BEHAVIOR() });

      const s = getSettings();
      for (let i = 0; i < s.readRepeats; i++) {
        if (token !== state.reading.token) return;
        await speakAndWait(cardSay(card), 'th');
        if (token !== state.reading.token) return;
        if (s.readSpeakEnglish) {
          await speakAndWait(card.english, 'en');
          if (token !== state.reading.token) return;
        }
        // Short gap between repeats of the same word (half of inter-word pause).
        if (i < s.readRepeats - 1) {
          await wait((s.readPauseSec * 1000) / 2);
        }
      }

      // Inter-word pause.
      if (token !== state.reading.token) return;
      await wait(s.readPauseSec * 1000);
    }
  } finally {
    stopReadAloud();
  }
}

export function stopReadAloud() {
  state.reading.active = false;
  state.reading.token++; // any awaiting iteration will bail
  state.reading.currentKey = null;
  stopAudio();
  paintReadAloud(false);
  renderWordlist();
}

// The bar's Read all (a topic's) and a list's (under its name, 2026-11-27): ■ Stop while it reads.
function paintReadAloud(on) {
  for (const btn of [els.readAloud, els.listReadAll]) {
    btn.classList.toggle('playing', on);
    if (on) btn.textContent = '■ Stop';
    else btn.replaceChildren(btn === els.listReadAll ? readAllIcon() : speakerIcon(), 'Read all');
  }
}

export function toggleReadAloud() {
  if (state.reading.active) stopReadAloud();
  else startReadAloud();
}
