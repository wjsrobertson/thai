// The topic picker: topics, your lists, and the search over both.
import { alphaListById, alphaListNow, renderAlphaListsPane, renderAlphaPicker } from './alphabet.js';
import { clfListById, clfSet, renderClfListsPane, renderClfPicker } from './classifiers.js';
import { cardKey, nameUnder, openSectionLink, SECTION_LINKS } from './data.js';
import { vocabSource } from './known.js';
import {
  askListName, closeMoveWords, createList, deleteList, getLists, kindNoun, listById, listCount, listKind, listOpened, listScopeId, listsOfKind, openRowMenu, recentFirst, renameList, setTarget,
} from './lists.js';
import { setView } from './nav.js';
import { sortIntoList, sortStoriesIntoList } from './one-by-one.js';
import { itemKeyOf } from './review.js';
import { catScopeId, groupScopeId, renderDeckButton, resolveScope, selectDeck, storiesScopeId } from './scopes.js';
import { canArrange, chooseFolder, folderedRows, foldersOf, inFolderNamed, listSwipes, newListButtons, rowSwipes } from './list-folders.js';
import { wordHitsSection, wordSearch } from './search.js';
import { els, state } from './state.js';
import { getPreferences, loadStore } from './store.js';
import { renderReading, showStoryPop } from './stories.js';
import { createStoryList, deleteStoryList, getStoryLists, renameStoryList, savedStories, setStoryTarget } from './story-lists.js';
import { onSoloStory } from './story-practice.js';
import { renderTypingPickerPane, startTypingScope } from './typing-page.js';
import { addToName, fmtCount, lineIcon, PAGE_ICONS, pEl, popEl, setModalOpen, textWithArrows, TOUCH_SCREEN } from './ui.js';
import { startVocabRun } from './vocab.js';
import { isPhraseCard, placeUnderRow } from './word-dialog.js';
import { freshListCards, renderWordlist, wordMatches } from './wordlist.js';

// ---------- deck picker modal ----------

// "Known" = the meaning (th-en) is held for 10 days or more.
function deckProgress(deckId, deck) {
  const items = loadStore().items || {};
  let known = 0;
  for (const c of deck.cards) {
    if ((items[itemKeyOf(cardKey(c), 'th-en')]?.s || 0) >= 10) known += 1;
  }
  return { known, total: deck.cards.length };
}

// The picker tree: category -> items, where an item is a deck or a group of decks (a deck's
// optional `group` field). Order follows decks.json. With a search query, only matching decks
// are kept and everything is open; otherwise what's open is state.expandedCategories / Groups.
// openDeckPicker resets those to the current deck's category and group.
function pickerModel(q) {
  const cats = new Map();
  for (const d of state.decks) {
    if (d.passage) continue; // Reading's passages have their own page
    if (state.pickerFor !== 'typing' && !!d.phrases !== (pickerKind() === 'phrases')) continue; // the picker's kind: words or phrases (Stories' and Vocabulary's: words; Typing's: both)
    const cat = d.category || 'Uncategorized';
    // Names only: descriptions matched too until word search (2026-10-08), whose results they
    // pushed off a phone screen ("like" found nine topics).
    if (q && ![d.name, cat, d.group || ''].some((s) => s.toLowerCase().includes(q))) continue;
    // One a section took over: a link to it in its place, in the Words picker, for a search ("mid class" still leads
    // somewhere). With no search there's none (2026-12-21): every Thai Script topic is a section's now, and the
    // category's two rows, Alphabet › and Tones ›, went with it (the user's call).
    if (d.section && (!q || state.pickerFor !== 'study' || state.pickerOf === 'stories')) continue;
    if (!cats.has(cat)) {
      cats.set(cat, {
        name: cat,
        open: !!q || state.expandedCategories.has(cat),
        deckCount: 0,
        items: [],
        groups: new Map(),
        links: new Set(),
      });
    }
    const c = cats.get(cat);
    if (d.section) {
      c.links.add(d.section);
      continue;
    }
    c.deckCount += 1;
    if (!d.group) {
      c.items.push({ deck: d });
      continue;
    }
    if (!c.groups.has(d.group)) {
      const key = `${cat}::${d.group}`;
      const g = {
        name: d.group,
        key,
        open: !!q || state.expandedGroups.has(key),
        decks: [],
      };
      c.groups.set(d.group, g);
      c.items.push({ group: g });
    }
    c.groups.get(d.group).decks.push(d);
  }
  return [...cats.values()];
}

// The picker picks the topic or list that List, Cards and Reading share.
function pickerSelectedId() {
  if (state.pickerFor === 'typing') return getPreferences().typingChoice?.startsWith('scope:') ? getPreferences().typingChoice.slice(6) : null; // Typing's choice
  return state.pickerFor === 'vocab' || onSoloStory() ? null : state.currentDeckId; // Vocabulary's, and a suggested story's: nothing is "current"
}

function pickScope(id) {
  listOpened(id);
  if (state.pickerFor === 'vocab') { // Vocabulary's "Go through a topic or list": a run, not the topic
    closeDeckPicker();
    startVocabRun(id);
    return;
  }
  if (state.pickerFor === 'typing') { // Typing's "From a topic or list": a round of its words, not the topic
    closeDeckPicker();
    startTypingScope(id);
    return;
  }
  if (state.pickerFor === 'add') { // a list's Add words: One by one over the list (sortIntoList)
    const [to, stories] = [state.addTo, state.addToStories];
    closeDeckPicker();
    if (stories) sortStoriesIntoList(to, id);
    else sortIntoList(to, id);
    return;
  }
  // Add words (pickerFor 'add') showed where they came from on the List page, its 🔁 adding to the
  // list (state.addingTo), till 2026-11-27 (sortIntoList). Picked plainly, a list becomes where 🔁 adds.
  state.addingTo = state.pickerFor === 'add' ? state.addTo : null;
  if (state.pickerFor !== 'add' && id.startsWith('list:')) setTarget(id.slice(5));
  if (state.pickerFor !== 'add' && id.startsWith('stories:')) setStoryTarget(id.slice(8)); // where a story's bookmark saves
  if (id === state.currentDeckId) { // the same choice again: carry on
    closeDeckPicker();
    if (onSoloStory()) { // from a suggested story, back to the choice's own stories (2026-12-23)
      state.storyPractice = null;
      renderReading();
      window.scrollTo(0, 0);
      return;
    }
    freshListCards();
    renderWordlist();
    return;
  }
  selectDeck(id); // rebuilds Flashcards (and a Review session) if its scope changed
  renderDeckButton();
  closeDeckPicker();
  // A new topic or list starts at its top, not where the last one was scrolled to; the same one
  // again stays put (above). After the close: the page is locked while the picker is open (the
  // user's call, 2026-10-25).
  window.scrollTo(0, 0);
}

// What the picker shows (state.pickerOf): the section's kind, Words, Phrases or Stories (2026-11-22;
// Vocabulary's is words, Add words' (or phrases') the kind of the list being added to). It has two
// tabs (state.pickerPane), Topics and your lists of that kind: Topics | My Words, Topics | My Phrases,
// Topics | My Stories (the user's call, 2026-11-22: "change the topic picker back to the way it used
// to be"; for a few hours it was your lists over the topics in one pane, with no tabs, and before that
// Words | Phrases | Stories, then Topics | My Words | My Stories; Topics | My lists from the lists
// spike, 2026-10-20). Topics is the topics of the kind (pickerModel; Stories' are the word topics, for
// the stories that use their words), then, searching, the cards of the kind it finds.
const MY_TAB = { words: 'My Words', phrases: 'My Phrases', stories: 'My Stories' };
function renderPickerHead() {
  const typing = state.pickerFor === 'typing';
  els.pickerTabs.forEach((b) => { if (b.dataset.pickerTab === 'typing') b.hidden = !typing; });
  if (typing) { // Typing | Topics | My Lists (2026-12-10)
    els.pickerTabs.forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.pickerTab === state.pickerPane));
      if (b.dataset.pickerTab === 'topics') b.textContent = 'Topics';
      if (b.dataset.pickerTab === 'mine') b.textContent = 'My Lists';
    });
    els.reviewByHelp.hidden = true;
    els.deckPickerSearch.placeholder = state.pickerPane === 'typing' ? 'Search stages and sets' : state.pickerPane === 'mine' ? 'Search your lists' : 'Search topics';
    return;
  }
  // Classifiers' (2026-11-29): Classifiers | My Classifiers, as Topics | My Words.
  const clf = state.pickerFor === 'clf';
  els.pickerTabs.forEach((b) => { if (b.dataset.pickerTab === 'topics') b.textContent = clf ? 'Classifiers' : 'Topics'; });
  if (clf) {
    const mine = state.pickerPane === 'mine';
    els.pickerTabs.forEach((b) => {
      b.setAttribute('aria-checked', String((b.dataset.pickerTab === 'mine') === mine));
      if (b.dataset.pickerTab === 'mine') b.textContent = 'My Classifiers';
    });
    els.reviewByHelp.hidden = !state.addTo;
    els.reviewByHelp.textContent = state.addTo ? `Pick a ${mine ? 'list' : 'set'}, then add its classifiers to '${clfListById(state.addTo)?.name || ''}'` : '';
    els.deckPickerSearch.placeholder = mine ? 'Search your lists' : 'Search classifiers and nouns';
    return;
  }
  if (state.pickerFor === 'letters') { // the Alphabet's (2026-12-16): Alphabet | My Letters
    const mine = state.pickerPane === 'mine';
    els.pickerTabs.forEach((b) => {
      b.setAttribute('aria-checked', String((b.dataset.pickerTab === 'mine') === mine));
      if (b.dataset.pickerTab === 'topics') b.textContent = 'Alphabet';
      if (b.dataset.pickerTab === 'mine') b.textContent = 'My Letters';
    });
    els.reviewByHelp.hidden = !state.addTo;
    els.reviewByHelp.textContent = state.addTo ? `Pick a ${mine ? 'list' : 'set'}, then add its letters to '${alphaListById(state.addTo)?.name || ''}'` : '';
    els.deckPickerSearch.placeholder = mine ? 'Search your lists' : 'Search letters';
    return;
  }
  const of = state.pickerOf;
  const mine = state.pickerPane === 'mine';
  els.pickerTabs.forEach((b) => {
    b.setAttribute('aria-checked', String((b.dataset.pickerTab === 'mine') === mine));
    if (b.dataset.pickerTab === 'mine') b.textContent = MY_TAB[of];
  });
  // A line under the tabs only when adding words (the tabs' own taglines went: the user's call, 2026-10-20).
  const adding = state.pickerFor === 'add';
  const into = adding ? `'${addToName()}'` : '';
  els.reviewByHelp.hidden = !adding;
  els.reviewByHelp.textContent = !adding ? '' : `Pick a ${mine ? 'list' : 'topic'}, then add its ${of === 'stories' ? 'stories' : kindNoun(pickerKind())} to ${into}`;
  els.deckPickerSearch.placeholder = mine ? `Search your ${of}` : of === 'stories' ? 'Search topics and stories' : `Search topics and ${of}`;
}

// Every picker's tabs. What's in the search stays and is applied to the new tab's list (2026-12-24, the user's call; a new
// tab cleared it till then). Opening a picker starts with none (openDeckPicker).
export function pickPickerTab(pane) {
  state.pickerPane = pane;
  renderPickerHead();
  renderDeckPicker();
  els.deckPickerTree.scrollTop = 0;
}

// The kind of topics the picker lists: Stories' are the word topics.
const pickerKind = () => (state.pickerOf === 'phrases' ? 'phrases' : 'words');

// My Words or My Phrases: New list, then your lists of the kind, a row each (its count, not its progress), the last used first.
// New list was under them till 2026-12-24, off the screen with many lists (the user's call; the other panes' too).
// Add words leaves out the list being added to. A search finds a list by its name or by a word in it
// (wordMatches). Typing's My Lists has both kinds ('all'), word lists then phrase lists, each
// under a heading as its Typing tab's are (2026-12-23, the user's request: "so that we know which is
// which", as names can be alike or the same); a kind with no list to show has no heading.
function renderListsPane(kind) {
  const q = state.pickerFilter.trim();
  const lists = recentFirst(kind === 'all' ? getLists() : listsOfKind(kind)).filter((l) => (state.pickerFor !== 'add' || l.id !== state.addTo)
    && (!q || l.name.toLowerCase().includes(q.toLowerCase()) || inFolderNamed(l, listKind(l), q) || resolveScope(listScopeId(l.id)).cards.some((c) => wordMatches(c, q))));
  const listRow = (l) => {
    const id = listScopeId(l.id);
    const scope = resolveScope(id);
    // No "11 words" under the name (2026-11-27, the user's call, with the row's Rename and Delete icons).
    const row = pickerDeckRow({ id, name: l.name, description: '', cards: scope.cards }, { progress: false });
    row.classList.add('list-row');
    row.firstElementChild.append(listCount(scope.cards.length));
    return listRowTools(row, l.name, () => renameList(l.id), (o) => deleteList(l.id, o), { l, of: listKind(l) });
  };
  const under = (title, of) => {
    const own = lists.filter((l) => listKind(l) === of);
    return own.length ? [pEl('h3', 'ty-pick-head', title), ...folderedRows(own, of, listRow, q)] : [];
  };
  const rows = kind === 'all' ? [...under('Words', 'words'), ...under('Phrases', 'phrases')] : folderedRows(lists, kind, listRow, q);
  if (!lists.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = q ? `No list matches "${q}".` : state.pickerFor === 'add' ? 'No other lists yet.'
      : kind === 'all' ? 'No lists yet. Make one on Words or Phrases, from any topic, or with a bookmark.'
      : `No lists yet. Make one, then add ${kindNoun(kind)} to it from any topic, or with a ${kindNoun(kind, 1)}'s bookmark.`;
    rows.push(empty);
  }
  if (state.pickerFor === 'study') {
    rows.unshift(newListButtons(kind, async () => {
      const name = await askListName('New list', '', 'Make list');
      if (!name) return;
      const list = createList(name, { kind });
      pickScope(listScopeId(list.id));
      // On its List page, to add words to it, from Cards, Read or Home too (the user's call, 2026-10-22).
      if (state.view !== 'wordlist') setView('wordlist');
    }));
  }
  els.deckPickerTree.replaceChildren(...rows);
}

// A list's Rename and Delete, as icons on its row in the picker's My Words, My Phrases and My Stories
// (2026-11-27, the user's call: "Rename and Delete should be removed from inside the list. The buttons
// can be made into icons and displayed inline in the list under 'My Words/Stories/Phrases' tab in the
// topic picker"): a pencil and a bin, 44 square, right of the row (a button can't hold buttons, so the
// row and they share a .list-row-wrap). Only when choosing what to study: Add words' and Vocabulary's
// pickers are for picking. The picker stays open, drawn again after (askListName and confirmDialog
// sit over it, as ＋ New list's does).
export const ICON_RENAME = 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4';
// Move items' and Remove items' icons (2026-11-27, the user's call), as in index.html's #list-move and
// #list-remove: an arrow to a line, and a minus in a circle.
export const ICON_MOVE = 'M3 12h13M11 7l5 5-5 5M20 5v14';
export const ICON_REMOVE = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12h8';
export const ICON_DELETE = 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6';
// Behind one ⋯ since 2027-01-01, named (the user: "the icons take up too much space now. they can be given names/descriptions
// too"; with folders there were three to a row). `name` heads its dialog; `actions`: [icon, name, what to say under it, what it
// does, danger]. The picker's drawn again after, unless it returns false, having opened something that does so itself.
const ICON_MORE = 'M5 12h.01M12 12h.01M19 12h.01';
export function rowMenu(name, what, actions) {
  const b = popEl('button', 'ghost list-tool list-more');
  b.type = 'button';
  b.title = `Rename, delete… '${name}'`;
  b.setAttribute('aria-label', `More for the ${what} '${name}'`);
  b.setAttribute('aria-haspopup', 'dialog');
  b.append(lineIcon('page-icon', '0 0 24 24', ICON_MORE));
  b.addEventListener('click', () => {
    b.focus({ preventScroll: true }); // to come back to: Safari gives a tapped button none
    openRowMenu(name, actions.map(([icon, label, sub, fn, danger]) => {
      const row = popEl('button', `move-row row-menu-item${danger ? ' danger' : ''}`);
      row.type = 'button';
      const text = popEl('span', 'row-menu-text');
      text.append(popEl('span', 'row-menu-name', label), ...(sub ? [popEl('span', 'row-menu-sub', sub)] : []));
      row.append(lineIcon('page-icon', '0 0 24 24', icon), text);
      row.addEventListener('click', async () => {
        closeMoveWords();
        if (await fn() === false || !state.pickerOpen) return;
        const at = b.closest('[data-list], [data-folder]')?.dataset;
        renderDeckPicker();
        if (at) els.deckPickerTree.querySelector(`${at.list ? `[data-list="${CSS.escape(at.list)}"]` : `[data-folder="${CSS.escape(at.folder)}"] .list-folder-top`} .list-more`)?.focus({ preventScroll: true });
      });
      return row;
    }));
  });
  return b;
}
// `l` and `of`, the list and its kind.
const KIND_NOUN = { words: 'words', phrases: 'phrases', stories: 'stories', letters: 'letters', clfs: 'classifiers' };
export function listRowTools(row, name, rename, del, { l, of }) {
  if (!canArrange()) return row; // Classifiers' lists and the Alphabet's have them too
  const wrap = popEl('div', 'list-row-wrap');
  Object.assign(wrap.dataset, { list: l.id, of }); // for a drag (bindListDrag)
  const folder = foldersOf(of).find((f) => f.id === l.folder);
  wrap.append(row, rowMenu(name, 'list', [
    [PAGE_ICONS.group, 'Move to folder', folder ? `Now in '${folder.name}'` : 'Not in a folder', () => chooseFolder(l, of)],
    [ICON_RENAME, 'Rename', '', rename],
    [ICON_DELETE, 'Delete list', `Its ${KIND_NOUN[of]} stay in the app`, () => del(), true],
  ]));
  rowSwipes.set(wrap, () => listSwipes(l, of, del));
  return wrap;
}

// My Stories (2026-11-22): New list, then a row for each of your story lists (how many stories), the last used first.
// A search finds one by its name or a story's title in it.
function renderStoryListsPane() {
  const q = state.pickerFilter.trim().toLowerCase();
  const lists = recentFirst(getStoryLists()).filter((l) => (state.pickerFor !== 'add' || l.id !== state.addTo) && (!q || l.name.toLowerCase().includes(q) || inFolderNamed(l, 'stories', q) || savedStories(l).some((d) => d.name.toLowerCase().includes(q))));
  const rows = folderedRows(lists, 'stories', (l) => {
    const id = storiesScopeId(l.id);
    const scope = resolveScope(id);
    // No "11 words" under the name (2026-11-27, the user's call, with the row's Rename and Delete icons).
    const row = pickerDeckRow({ id, name: l.name, description: '', cards: scope.cards }, { progress: false });
    row.classList.add('list-row');
    row.firstElementChild.append(listCount(savedStories(l).length));
    return listRowTools(row, l.name, () => renameStoryList(l.id), (o) => deleteStoryList(l.id, o), { l, of: 'stories' });
  }, q);
  if (!lists.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = q ? `No story list matches "${state.pickerFilter.trim()}".` : state.pickerFor === 'add' ? 'No other story lists yet.' : 'No story lists yet. Save a story on Read with its bookmark, or make a list here.';
    rows.push(empty);
  }
  if (state.pickerFor === 'study') {
    rows.unshift(newListButtons('stories', async () => {
      const name = await askListName('New list', '', 'Make list');
      if (!name) return;
      pickScope(storiesScopeId(createStoryList(name).id));
      if (state.view !== 'reading') setView('reading'); // where its stories are saved
    }));
  }
  els.deckPickerTree.replaceChildren(...rows);
}

// A category or group heading: the collapsible header, its counts small under its name, and on its right All, to pick all of it.
// (2027-01-01, the user: "this is a bit cramped. Perhaps we can put the '25 topics · 7/500' and '27 topics' type summaries in small
// text underneath each row"; they were beside the name, and the pill said "All 563".)
function pickerHead(prefix, name, countText, container, q, openSet, key, scopeId) {
  const row = document.createElement('div');
  row.className = `${prefix}-head`;
  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'scope-all' + (scopeId === pickerSelectedId() ? ' current' : '');
  const words = (state.pickerFor === 'vocab' ? vocabSource(scopeId)?.words : resolveScope(scopeId)?.cards)?.length || 0; // Vocabulary's: no phrase topics
  // Stories' (2026-11-22): the stories that use all of its words, not a count of words.
  const stories = state.pickerOf === 'stories';
  all.textContent = 'All';
  all.title = stories ? `The stories for all of ${name}` : `All of ${name}: ${words} words`;
  all.setAttribute('aria-label', all.title);
  all.addEventListener('click', () => pickScope(scopeId));
  if (prefix === 'cat' && !stories) countText += ` · ${fmtCount(words)} ${kindNoun(pickerKind(), words)}`; // a group's says how many are known
  row.append(pickerHeader(prefix, name, countText, container, q, openSet, key), all);
  return row;
}

// Collapsible header for a category ('cat') or group ('sub'); toggling records the choice in openSet.
// It's an accordion: opening one closes its open siblings (other categories, or other groups in
// the same category).
function pickerHeader(prefix, name, countText, container, q, openSet, key) {
  container.dataset.key = key;
  const header = document.createElement('button');
  header.type = 'button';
  header.className = `${prefix}-header`;
  header.innerHTML = `<span class="${prefix}-caret" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 5.5l5 5 5-5"/></svg></span><span class="pick-head-text"><span class="${prefix}-name"></span><span class="${prefix}-count"></span></span>`;
  header.querySelector(`.${prefix}-name`).textContent = name;
  header.querySelector(`.${prefix}-count`).textContent = countText;
  header.addEventListener('click', () => {
    if (q) return; // collapsing while searching would be confusing
    const nowOpen = container.classList.toggle('collapsed') === false;
    if (!nowOpen) {
      openSet.delete(key);
      return;
    }
    openSet.add(key);
    for (const sib of container.parentElement.querySelectorAll(`:scope > .${prefix}-group`)) {
      if (sib === container || sib.classList.contains('collapsed')) continue;
      sib.classList.add('collapsed');
      openSet.delete(sib.dataset.key);
    }
    // A section closing above can move this one off screen.
    header.scrollIntoView({ block: 'nearest' });
  });
  return header;
}

// A topic's row: its name and description, and how many of its words are known (deckProgress) as a
// bar and "known/total"; on a phone, under the name instead, before the description (2027-01-01). A list's leaves those out (`progress` false; the user's call, 2026-10-20):
// its description already says "N words", and the count read as a puzzle.
function pickerDeckRow(d, { progress = true } = {}) {
  const { known, total: cards } = deckProgress(d.id, d);
  const pct = cards === 0 ? 0 : Math.round((known / cards) * 100);
  const row = document.createElement('button');
  row.type = 'button';
  row.className = `deck-row${progress ? ' pick-topic' : ''}${d.description ? '' : ' no-desc'}${d.id === pickerSelectedId() ? ' current' : ''}`;
  row.innerHTML = `
    <span class="deck-row-main">
      <span class="deck-row-name"></span>
      <span class="deck-row-desc"></span>
    </span>` + (progress ? `
    <span class="deck-row-bar"><span class="deck-row-bar-fill" style="width:${pct}%"></span></span>
    <span class="deck-row-count">${known}/${cards}</span>` : '');
  const name = nameUnder(d); // without what the heading over it says
  row.querySelector('.deck-row-name').textContent = name;
  if (name !== d.name) row.title = d.name;
  const desc = row.querySelector('.deck-row-desc');
  textWithArrows(desc, d.description || '');
  if (progress) desc.prepend(popEl('span', 'deck-row-known', `${known}/${cards} known${d.description ? ' · ' : ''}`));
  row.addEventListener('click', () => pickScope(d.id));
  return row;
}

// A section's row, in place of the topics it took over (listedTopic).
function pickerLinkRow(to) {
  const [name, desc] = SECTION_LINKS[to];
  const row = popEl('button', 'deck-row section-row');
  row.type = 'button';
  const main = popEl('span', 'deck-row-main');
  main.append(popEl('span', 'deck-row-name', name), popEl('span', 'deck-row-desc', desc));
  row.append(main, Object.assign(popEl('span', 'section-row-go', '›'), { ariaHidden: 'true' }));
  row.addEventListener('click', () => { closeDeckPicker(); openSectionLink(to); });
  return row;
}

function pickerGroup(g, q, cat) {
  const wrap = document.createElement('div');
  wrap.className = 'sub-group' + (g.open ? '' : ' collapsed');
  let known = 0;
  let cards = 0;
  for (const d of g.decks) {
    const p = deckProgress(d.id, d);
    known += p.known;
    cards += p.total;
  }
  // Stories' rows leave out how many words you know (2026-11-22): the choice is of stories there.
  const stories = state.pickerOf === 'stories';
  const count = `${g.decks.length} topic${g.decks.length === 1 ? '' : 's'}${stories ? '' : ` · ${fmtCount(known)}/${fmtCount(cards)} known`}`;
  wrap.appendChild(pickerHead('sub', g.name, count, wrap, q, state.expandedGroups, g.key, groupScopeId(cat, g.name, pickerKind() === 'phrases')));
  const list = document.createElement('div');
  list.className = 'sub-decks';
  for (const d of g.decks) list.appendChild(pickerDeckRow(d, { progress: !stories }));
  wrap.appendChild(list);
  return wrap;
}

export function renderDeckPicker() {
  if (state.pickerFor === 'clf') {
    if (state.pickerPane === 'mine') renderClfListsPane();
    else renderClfPicker();
    return;
  }
  if (state.pickerFor === 'letters') return state.pickerPane === 'mine' ? renderAlphaListsPane() : renderAlphaPicker();
  const kind = pickerKind();
  const stories = state.pickerOf === 'stories';
  if (state.pickerFor === 'typing' && state.pickerPane !== 'topics') {
    if (state.pickerPane === 'typing') renderTypingPickerPane();
    else renderListsPane('all'); // your word lists and phrase lists
    return;
  }
  if (state.pickerPane === 'mine') {
    if (stories) renderStoryListsPane();
    else renderListsPane(kind);
    return;
  }
  const q = state.pickerFilter.trim().toLowerCase();
  const cats = pickerModel(q);
  els.deckPickerTree.replaceChildren();

  for (const c of cats) {
    const group = document.createElement('div');
    group.className = 'cat-group' + (c.open ? '' : ' collapsed');
    const count = `${c.deckCount} topic${c.deckCount === 1 ? '' : 's'}`;
    if (c.deckCount) group.appendChild(pickerHead('cat', c.name, count, group, q, state.expandedCategories, c.name, catScopeId(c.name, kind === 'phrases')));
    const list = document.createElement('div');
    list.className = 'cat-decks';
    for (const to of c.links) list.appendChild(pickerLinkRow(to));
    for (const item of c.items) {
      list.appendChild(item.deck ? pickerDeckRow(item.deck, { progress: !stories }) : pickerGroup(item.group, q, c.name));
    }
    group.appendChild(list);
    els.deckPickerTree.appendChild(group);
  }

  // A word's row opens its topic: not for Vocabulary, nor Stories. The picker's kind only.
  const words = q && state.pickerFor !== 'vocab' && state.pickerFor !== 'typing' && !stories ? wordSearch(q, { keep: (w) => (isPhraseCard(w.card) ? 'phrases' : 'words') === kind }) : null;
  if (words?.total) els.deckPickerTree.appendChild(wordHitsSection(words, kind));
  // Above the topics: a topic matching on its description ("cat" in "certificates") put them out of sight.
  const storyHits = q && stories ? storyTitleHits(q) : [];
  if (storyHits.length) els.deckPickerTree.prepend(storyHitsSection(storyHits));
  if (cats.length === 0 && !words?.total && !storyHits.length) {
    const empty = document.createElement('div');
    empty.className = 'modal-empty';
    empty.textContent = `Nothing matches "${state.pickerFilter.trim()}".`;
    els.deckPickerTree.appendChild(empty);
  }
}

// Stories by title, in Stories' picker (2026-12-02, the user: "When I search for a story by title in
// Stories / Topics picker it does not show up. I think it should"; it found topics only). A title
// starting with the query first, then one with a word starting with it, then containing it; a tap opens
// the story's dialog (Read, Listen, Build), which closes back to the Stories page.
const STORY_HITS_SHOWN = 40;
function storyTitleHits(q) {
  const rank = (name) => {
    const n = name.toLowerCase();
    return n.startsWith(q) ? 0 : new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(n) ? 1 : n.includes(q) ? 2 : -1;
  };
  return state.decks.filter((d) => d.passage).map((d) => ({ d, r: rank(d.name) })).filter((h) => h.r >= 0)
    .sort((a, b) => a.r - b.r || a.d.name.localeCompare(b.d.name));
}
function storyHitsSection(hits) {
  const section = popEl('div', 'word-hits story-hits');
  section.append(popEl('div', 'word-hits-head', `${fmtCount(hits.length)} ${hits.length === 1 ? 'story' : 'stories'}`));
  for (const { d } of hits.slice(0, STORY_HITS_SHOWN)) {
    const row = popEl('div', 'word-hit');
    const main = popEl('button', 'word-hit-main');
    main.type = 'button';
    main.title = `Open "${d.name}"`;
    main.append(popEl('span', 'word-hit-english story-hit-name', d.name), popEl('span', 'word-hit-topic', [d.group, d.description].filter(Boolean).join(' · ')));
    main.addEventListener('click', () => {
      closeDeckPicker();
      showStoryPop(null, d);
    });
    row.append(main);
    section.append(row);
  }
  if (hits.length > STORY_HITS_SHOWN) section.append(popEl('p', 'word-hits-more', `Showing the first ${STORY_HITS_SHOWN}. Type more to narrow it down.`));
  return section;
}
export function openDeckPicker({ addTo = null, vocab = false, stories = false, clf = false, typing = false, letters = false } = {}) {
  state.pickerOpen = true;
  state.lastFocus = document.activeElement;
  placeUnderRow(els.deckPicker);
  els.deckPicker.hidden = false;
  setModalOpen(true);
  els.deckButton.setAttribute('aria-expanded', 'true');
  state.pickerFilter = '';
  els.deckPickerSearch.value = '';
  state.addTo = addTo;
  state.addToStories = !!addTo && stories;
  state.pickerFor = clf ? 'clf' : letters ? 'letters' : addTo ? 'add' : vocab ? 'vocab' : typing ? 'typing' : 'study';
  if (clf) { // Classifiers' sets (renderClfPicker), or My Classifiers (renderClfListsPane); the set chosen open
    const set = clfSet();
    els.deckPickerTitle.textContent = addTo ? `Add classifiers to '${clfListById(addTo)?.name || ''}'` : 'Choose classifiers';
    state.pickerPane = set.startsWith('list:') && !addTo ? 'mine' : 'topics';
    renderPickerHead();
    renderDeckPicker();
    els.deckPickerTree.querySelector('.deck-row.current, .scope-all.current')?.scrollIntoView({ block: 'center' });
    if (!TOUCH_SCREEN) setTimeout(() => els.deckPickerSearch.focus(), 0);
    return;
  }
  if (letters) { // the Alphabet's sets, or your lists of letters, on the tab of the one shown
    els.deckPickerTitle.textContent = addTo ? `Add letters to '${alphaListById(addTo)?.name || ''}'` : 'Choose letters';
    state.pickerPane = alphaListNow() && !addTo ? 'mine' : 'topics';
    renderPickerHead();
    renderDeckPicker();
    els.deckPickerTree.querySelector('.deck-row.current')?.scrollIntoView({ block: 'center' });
    if (!TOUCH_SCREEN) setTimeout(() => els.deckPickerSearch.focus(), 0);
    return;
  }
  // The section's kind; Add words', the list's; Vocabulary's, words. The tab of the current choice
  // (one of your lists: My Words; a topic: Topics); Add words' and Vocabulary's, Topics.
  state.pickerOf = addTo ? (stories ? 'stories' : listKind(listById(addTo))) : vocab || typing ? 'words' : state.kind; // Typing's: words and phrases both (pickerModel)
  // On a set of Try next's, the tab of the choice it took the place of (prefs.tryFrom), to go back to: a set is in
  // neither, so it opened on Topics, your own list out of sight (2026-12-23, as a suggested story's).
  const nowId = state.currentDeckId?.startsWith('try:') ? getPreferences().tryFrom?.[state.kind] : state.currentDeckId;
  const nowScope = state.pickerFor === 'study' ? resolveScope(nowId) : null;
  state.pickerPane = nowScope?.kind === 'list' || nowScope?.kind === 'stories' ? 'mine' : 'topics';
  if (typing) { // Typing's (2026-12-10): Typing | Topics | My Lists, on the tab of the choice
    const id = getPreferences().typingChoice || '';
    state.pickerPane = id.startsWith('scope:list:') ? 'mine' : id.startsWith('scope:') ? 'topics' : 'typing';
  }
  els.deckPickerTitle.textContent = addTo ? `Add ${stories ? 'stories' : kindNoun(state.pickerOf)} to '${addToName()}'` : vocab ? 'Go through a topic or list' : typing ? 'Choose what to type' : 'Choose a topic or list';
  renderPickerHead();
  // Every open starts from the current choice: its category and group open, the rest closed.
  const current = nowScope || resolveScope(pickerSelectedId());
  state.expandedCategories.clear();
  state.expandedGroups.clear();
  if (current?.decks[0] && current.kind !== 'stories') {
    const d = current.decks[0];
    state.expandedCategories.add(d.category || 'Uncategorized');
    if (d.group && current.kind !== 'category') state.expandedGroups.add(`${d.category || 'Uncategorized'}::${d.group}`);
  }
  renderDeckPicker();
  els.deckPickerTree.querySelector('.deck-row.current, .scope-all.current')?.scrollIntoView({ block: 'center' });
  // Focus search after the modal becomes visible.
  if (!TOUCH_SCREEN) setTimeout(() => els.deckPickerSearch.focus(), 0);
}

export function closeDeckPicker() {
  state.pickerOpen = false;
  els.deckPicker.hidden = true;
  setModalOpen(false);
  els.deckButton.setAttribute('aria-expanded', 'false');
  // Without preventScroll, focusing the topic button scrolled the page to it: picking the same
  // topic again jumped a scrolled-down list (the probe, 2026-10-25: 1500 to 1104).
  if (state.lastFocus && typeof state.lastFocus.focus === 'function') {
    state.lastFocus.focus({ preventScroll: true });
  }
}
