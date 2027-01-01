// Your lists of words and phrases.
import { syncReviewOnly } from './cards.js';
import { renderDictionary } from './dictionary.js';
import { folderChoices } from './list-folders.js';
import { setView } from './nav.js';
import { openDeckPicker, renderDeckPicker } from './picker.js';
import { currentScope, renderDeckButton, scopeCache, selectDeck } from './scopes.js';
import { els, state } from './state.js';
import { cachedListsOf, getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { STORY_LISTS } from './story-lists.js';
import { confirmDialog, fmtCount, reviewIcon, setModalOpen, toast } from './ui.js';
import { renderVocab } from './vocab.js';
import { isPhraseCard } from './word-dialog.js';
import { freshListCards, renderWordlist } from './wordlist.js';

// ---------- your lists (2026-10-20, a spike: branch 2026-10-20-spike-custom-topics) ----------
// The user's idea: List, Cards and Reading show a topic, Everything (Cards and Reading only), or a
// list of your own, picked in the topic picker's My lists tab. Until then Cards held only the words
// you'd added with 🔁 (store.reviewWords) and Reading the topic's stories, which they found "a bit
// weird". A list is words you choose, in the order added: store.lists, [{ id, name, words: [cardKey…] }].
// The old 🔁 words became the list "My words" (migrateLists). store.reviewWords is left as it was,
// so master still has it if the spike is dropped.
// 🔁 (a topic's rows, the Dictionary, word search, the word dialog) adds to one list, the target
// (prefs.targetListId): the list last picked, made, or opened with Add words.

export const listScopeId = (id) => `list:${id}`;
export const getLists = () => loadStore().lists || [];
export const listById = (id) => getLists().find((l) => l.id === id) || null;

// Your lists, of every kind, most recently used first wherever they're shown (2026-12-25, the user's request: "sort… by the
// time they were most recently accessed/created/edited"): the pickers, Change's and Move's dialogs, Vocabulary's Your lists.
// Made or edited is the list's own `changed`. Opened (picked, its page come to, a Vocabulary or Typing round of it) is
// prefs.listOpened, a time by list id: this device's, so not in a backup, as the other prefs. The store keeps the order made.
const listUsed = (l, opened) => Math.max(opened[l.id] || 0, l.changed || 0, ...Object.values(l.at || {}), ...Object.values(l.gone || {}));
export function recentFirst(lists) {
  const opened = getPreferences().listOpened || {};
  return lists.map((l, i) => ({ l, i, t: listUsed(l, opened) })).sort((a, b) => b.t - a.t || b.i - a.i).map((x) => x.l); // no times: the newest made first
}
// `id`: a scope's or set's ('list:…', 'stories:…'); anything else, a topic's or a set's, is no list of yours.
export function listOpened(id) {
  const own = /^(?:list|stories):(.+)$/.exec(id || '')?.[1];
  if (own) setPreferences({ listOpened: { ...(getPreferences().listOpened || {}), [own]: Date.now() } });
}
// How many are in it, after its name on a picker's row: "Weather · 2" (2026-12-25, the user's request; the "11 words" line
// under it went on 2026-11-27). Its own element, so a long name is cut short and the count isn't.
export const listTime = (l) => listUsed(l, getPreferences().listOpened || {}); // a folder's place goes by its lists' (list-folders.js)
export const listCount = (n) => Object.assign(document.createElement('span'), { className: 'list-row-count', textContent: ` · ${fmtCount(n)}` });
export const newListId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function migrateLists() {
  const store = loadStore();
  if (store.lists) return;
  const old = store.reviewWords || {};
  const words = Object.keys(old).sort((a, b) => old[a] - old[b]);
  store.lists = words.length ? [{ id: newListId(), name: 'My words', words }] : [];
  saveStore(store);
}

// Word lists and phrase lists (2026-11-22, the user's call: the picker's Words | Phrases | Stories,
// "so that phrases and word lists get separated out"): one store, a phrase list marked kind
// 'phrases'. A card's kind is a phrase's (isPhraseCard) or a word's; its bookmark adds to its own
// kind's target, so each kind has one (prefs.targetListId, prefs.phraseTargetId).
export const listKind = (l) => (l?.kind === 'phrases' ? 'phrases' : 'words');
export const listsOfKind = (kind) => getLists().filter((l) => listKind(l) === kind);
export function keyKind(key) {
  const card = state.cardIndex.get(key)?.card;
  return card && isPhraseCard(card) ? 'phrases' : 'words';
}
const TARGET_PREF = { words: 'targetListId', phrases: 'phraseTargetId' };
export const DEFAULT_LIST = { words: 'My words', phrases: 'My phrases' };
export const kindNoun = (kind, n = 2) => (kind === 'phrases' ? (n === 1 ? 'phrase' : 'phrases') : (n === 1 ? 'word' : 'words'));

// Where a bookmark adds: its kind's target list, or the first of that kind; null with none yet (the
// first bookmark makes My words, or My phrases).
export function targetList(kind = 'words') {
  const lists = listsOfKind(kind);
  return lists.find((l) => l.id === getPreferences()[TARGET_PREF[kind]]) || lists[0] || null;
}
export const targetName = (kind = 'words') => targetList(kind)?.name || DEFAULT_LIST[kind];
export const targetWords = (kind = 'words') => new Set(targetList(kind)?.words || []);
export const setTarget = (id) => setPreferences({ [TARGET_PREF[listKind(listById(id))]]: id });

// Phrases out of word lists, into My phrases (the user's call, the same day), once, when phrase lists
// began; their order kept, progress untouched (it's per card).
export function migratePhraseLists() {
  const store = loadStore();
  if (store.phraseListsMoved) return;
  store.phraseListsMoved = 1;
  const moved = [];
  for (const l of store.lists || []) {
    if (listKind(l) === 'phrases') continue;
    const keep = [];
    for (const k of l.words) (keyKind(k) === 'phrases' ? moved : keep).push(k);
    l.words = keep;
  }
  if (moved.length) {
    let list = store.lists.find((l) => listKind(l) === 'phrases' && l.name === DEFAULT_LIST.phrases);
    if (!list) store.lists.push(list = { id: newListId(), name: DEFAULT_LIST.phrases, words: [], kind: 'phrases' });
    for (const k of moved) if (!list.words.includes(k)) list.words.push(k);
  }
  saveStore(store);
}

// After a list changes: its scope is rebuilt, and whatever shows it is redrawn. The List page keeps
// its rows (state.listCards) until it's opened afresh, so a word taken out of the list it shows stays
// on screen with 🔁, to put back with a tap.
// Vocabulary's Phrases or Stories from your words redrawn: one put in your list there (its bookmark)
// counts as dealt with (phraseDone), so it leaves the list and its count (2026-11-30, the user's call).
export function vocabListsChanged() {
  if (state.view === 'vocab' && (!state.vocabRun || state.vocabRun.dialog) && (state.vocabPhrases || state.vocabStories)) renderVocab();
}

function listsChanged(id) {
  scopeCache.delete(listScopeId(id));
  if (state.view === 'wordlist') renderWordlist();
  if (state.view === 'dictionary') renderDictionary();
  vocabListsChanged();
  renderDeckButton();
  syncReviewOnly();
  document.querySelectorAll('.row-review').forEach((b) => b.paint?.()); // the word dialog's, word search's
}

// Settings' order for your lists: every list's words again, and the page and Cards in the new order
// (syncReviewOnly rebuilds Cards' queue around the card shown; away from Cards, coming back does).
export function listOrderChanged() {
  for (const id of scopeCache.keys()) if (id.startsWith('list:')) scopeCache.delete(id);
  if (currentScope()?.kind !== 'list') return;
  freshListCards();
  if (state.view === 'wordlist') renderWordlist();
  syncReviewOnly();
}

// When each entry went in or out of a list, and when it was renamed (2026-12-03, docs/backup.md): so
// merging two devices' copies keeps a word taken out on one, and the later name. `at` and `gone` are
// times by entry; `named` the last rename; `changed` the last change of any kind, against which a
// deletion elsewhere (store.listsGone) is weighed. Every change goes through changeList,
// changeStoryList or changeClfList, which call this.
export function stampList(list, field, before, name) {
  const now = Date.now();
  const was = new Set(before);
  const is = new Set(list[field] || []);
  let changed = list.name !== name;
  for (const k of is) {
    if (was.has(k)) continue;
    (list.at ||= {})[k] = now;
    if (list.gone) delete list.gone[k];
    changed = true;
  }
  for (const k of was) {
    if (is.has(k)) continue;
    (list.gone ||= {})[k] = now;
    changed = true;
  }
  if (list.name !== name) list.named = now;
  if (changed) list.changed = now;
}
export const listGone = (store, id) => { // a deleted list, for merging
  (store.listsGone ||= {})[id] = Date.now();
  delete store.prefs?.listOpened?.[id];
};

// Undo for a deleted list (2027-01-01, the user's request), of any kind: called before it goes, with store's name for its kind and
// the pref that says where adds go. What it returns shows the toast; `back` redraws what showed it. The list goes back where it
// was, no longer recorded as deleted.
export function undoableDelete(field, id, targetPref) {
  const store = loadStore();
  const at = store[field].findIndex((l) => l.id === id);
  const list = structuredClone(store[field][at]);
  const opened = getPreferences().listOpened?.[id];
  const target = getPreferences()[targetPref];
  return (back) => toast(`Deleted '${list.name}'`, { action: { label: 'Undo', fn: () => {
    const now = loadStore();
    if ((now[field] || []).some((l) => l.id === id)) return;
    (now[field] ||= []).splice(at, 0, list);
    delete now.listsGone?.[id];
    saveStore(now);
    setPreferences({ [targetPref]: target, ...(opened ? { listOpened: { ...(getPreferences().listOpened || {}), [id]: opened } } : {}) });
    back();
    if (state.pickerOpen) renderDeckPicker();
  } } });
}

export function changeList(id, change) {
  const store = loadStore();
  const list = (store.lists ||= []).find((l) => l.id === id);
  if (!list) return null;
  const before = [...(list.words || [])];
  const name = list.name;
  change(list);
  stampList(list, 'words', before, name);
  saveStore(store);
  listsChanged(id);
  return list;
}

export function createList(name, { target = true, kind = 'words' } = {}) {
  const store = loadStore();
  const list = { id: newListId(), name, words: [], ...(kind === 'phrases' ? { kind } : {}), changed: Date.now() };
  (store.lists ||= []).push(list);
  saveStore(store);
  if (target) setTarget(list.id);
  return list;
}

// Adds words to (on) or takes them out of their kind's target list, making My words (or My phrases)
// if there's no list yet. A list holds one kind: keys of the other are left out. Taking out keeps
// their progress. Returns the list's name, for the toast.
export function setInTarget(keys, on, kind = keys.length ? keyKind(keys[0]) : 'words') {
  keys = keys.filter((k) => keyKind(k) === kind);
  const list = targetList(kind) || createList(DEFAULT_LIST[kind], { kind });
  // Adding words from a topic, a word taken out of the list is faded (renderWordlist), but not one
  // put in on this visit: in and out again, it's as it was (the user's call, 2026-10-21).
  if (addingFrom()) {
    const have = new Set(list.words);
    keys.forEach((k) => {
      if (on && !have.has(k) && !state.takenOut.has(k)) state.addedHere.add(k);
      if (!on && have.has(k) && !state.addedHere.has(k)) state.takenOut.add(k);
    });
  }
  changeList(list.id, (l) => {
    const have = new Set(l.words);
    if (on) l.words.push(...keys.filter((k) => !have.has(k)));
    else {
      const out = new Set(keys);
      l.words = l.words.filter((k) => !out.has(k));
    }
  });
  return list.name;
}

// 🔁 pressed: in or out of the target list, and the toast saying so.
// A word put back on its own list's page (its faded row, or its dialog over the page) says
// "Re-added", without Change (the user's call, 2026-10-20): it's going back where it was.
export function toggleInTarget(key, thai, on) {
  const back = on && state.view === 'wordlist' && ((currentScope()?.id === listScopeId(targetList(keyKind(key))?.id)
    && state.listCards.some((c) => c.key === key)) || (addingFrom() && state.takenOut.has(key)));
  const name = setInTarget([key], on);
  if (back) toast(`✓ Re-added ${thai} to '${name}'`, { tone: 'good' });
  else if (on) toastAdded([key], thai);
  else toastRemoved([key], thai, name);
}

// A word's 🔁 (its rows, word search, the word dialog), in three states (the user's pick, 2026-10-20):
// ✓ in the target list; 🔁 with a dot in another of your lists; 🔁 in none. Its look comes from the
// lists each time it's painted, and listsChanged repaints those their page doesn't redraw (b.paint),
// so it's right after Change moves the word.
export function reviewButton(key, thai, words = null) {
  const rv = document.createElement('button');
  rv.type = 'button';
  const kind = keyKind(key); // a phrase's goes to your phrase list (2026-11-22)
  rv.paint = (inList = targetWords(kind)) => {
    const added = inList.has(key);
    const others = added ? [] : listsOf(key);
    rv.className = 'row-review' + (added ? ' added' : others.length ? ' elsewhere' : '');
    rv.replaceChildren(reviewIcon(added));
    rv.title = added ? `Remove ${thai} from '${targetName(kind)}'`
      : `Add ${thai} to '${targetName(kind)}'` + (others.length ? ` (it's in ${listNames(others)})` : '');
    rv.setAttribute('aria-label', rv.title);
  };
  rv.paint(words || undefined);
  rv.addEventListener('click', () => toggleInTarget(key, thai, !targetWords(kind).has(key)));
  return rv;
}

// The toast after an add (🔁 or Add all), with Change (the user's request, 2026-10-20): it stays
// longer, and Change puts the words in another list instead (openMoveWords).
// While adding words to a list (Add words: its bar over a topic), they're going where you chose, so
// no Change (the user's call, 2026-10-20).
export function toastAdded(keys, what) {
  const kind = keys.length ? keyKind(keys[0]) : 'words';
  const list = targetList(kind);
  // A word already in other lists says so (the same day), as its 🔁's dot did.
  const also = keys.length === 1 ? listsOf(keys[0]).filter((l) => l.id !== list.id) : [];
  toast(`✓ Added ${what} to '${list.name}'` + (also.length ? ` · also in ${listNames(also)}` : ''), { tone: 'good', action: addingFrom() ? null : { label: 'Change', fn: () => openMoveWords(keys, what, list.id, LIST_KINDS[kind]) } });
}

// The toast after taking words out (🔁's ✓, or Remove all), with Move (the user's request, 2026-11-01:
// a word meant for another list). Move opens Change's dialog with no list ticked (they're in none of
// them now), and a tap puts them in that one. While adding words to a list, no Move, as toastAdded.
export function toastRemoved(keys, what, name) {
  const kind = keys.length ? keyKind(keys[0]) : 'words';
  toast(`Removed ${what} from '${name}'`, { action: addingFrom() ? null : { label: 'Move', fn: () => openMoveWords(keys, what, null, LIST_KINDS[kind]) } });
}

// Whether the List page shows a topic (or list) that words are being added from (Add words).
export const addingFrom = () => !!state.addingTo && state.view === 'wordlist' && state.currentDeckId !== listScopeId(state.addingTo);

// The lists a word is in, in the order made.
function listsOf(key) {
  const lists = cachedListsOf(() => {
    const of = new Map();
    for (const l of getLists()) {
      for (const k of l.words) {
        if (!of.has(k)) of.set(k, []);
        of.get(k).push(l);
      }
    }
    return of;
  });
  return lists.get(key) || [];
}

// 'Food words', 'Food words' and 'Verbs', or "3 other lists".
export function listNames(lists) {
  const q = lists.map((l) => `'${l.name}'`);
  return q.length <= 2 ? q.join(' and ') : `${q.length} other lists`;
}

// Change's dialog, "Put กิน in": your lists, the one they're in ticked, then ＋ New list. A tap on a
// list moves them and closes it (the user's pick, 2026-10-20: one tap for the usual one-off, rather
// than choosing then Done). "Add new words there too", above, makes that list the target too.
// fromId is null for words just taken out (toastRemoved's Move): nothing to take them out of.
// `kind`: word lists, or story lists (STORY_LISTS, 2026-11-22: a saved story's Change and Move).
const WORD_LISTS = {
  lists: () => recentFirst(listsOfKind('words')), change: (id, fn) => changeList(id, fn), create: (name, o) => createList(name, o),
  setTarget: (id) => setTarget(id), key: 'words', one: 'word', many: 'words', of: 'words', also: 'Add new words there too',
};
const PHRASE_LISTS = {
  lists: () => recentFirst(listsOfKind('phrases')), change: (id, fn) => changeList(id, fn), create: (name, o) => createList(name, { ...o, kind: 'phrases' }),
  setTarget: (id) => setTarget(id), key: 'words', one: 'phrase', many: 'phrases', of: 'phrases', also: 'Add new phrases there too',
};
export const LIST_KINDS = { words: WORD_LISTS, phrases: PHRASE_LISTS };
export function openMoveWords(keys, what, fromId, kind = WORD_LISTS) {
  state.moving = { lastFocus: document.activeElement };
  els.moveTitle.textContent = `Put ${what} in`;
  els.moveDefault.checked = false;
  els.moveDefault.closest('label').hidden = false; // openListChooser hides it
  els.moveDefaultLabel.textContent = kind.also;
  const rows = folderChoices(kind.of, kind.lists(), fromId, (l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'move-row';
    b.innerHTML = '<span class="move-name"></span><span class="move-tick" aria-hidden="true"></span><span class="move-count"></span>';
    b.querySelector('.move-name').textContent = l.name;
    if (l.id === fromId) {
      b.querySelector('.move-tick').textContent = '✓';
      b.setAttribute('aria-current', 'true');
    }
    const n = l[kind.key].length;
    b.querySelector('.move-count').textContent = `${n} ${n === 1 ? kind.one : kind.many}`;
    b.addEventListener('click', () => moveWordsTo(keys, what, fromId, l.id, kind));
    return b;
  });
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'move-row move-new';
  add.textContent = '＋ New list';
  add.addEventListener('click', async () => {
    const always = els.moveDefault.checked;
    closeMoveWords();
    const name = await askListName('New list', '', 'Make list');
    if (!name) return;
    els.moveDefault.checked = always;
    moveWordsTo(keys, what, fromId, kind.create(name, { target: false }).id, kind);
  });
  els.moveLists.replaceChildren(...rows, add);
  els.moveModal.hidden = false;
  setModalOpen(true);
  (els.moveLists.querySelector('[aria-current]') || els.moveLists.firstChild).focus();
}

// The same dialog to choose a list, not move anything (2026-11-26, One by one's Change): `title`
// ("Add phrases to"), your lists of `kind` with `current` ticked, ＋ New list; a tap closes it and
// calls `pick(id)`. Without "Add new … there too": choosing is the point. `newName`, if given, asks a
// new list's name in its place (the confirm dialog's Change, whose own dialog askListName reuses).
export function openListChooser({ title, kind, current, pick, newName = null, exclude = null, newLabel = '＋ New list' }) {
  state.moving = { lastFocus: document.activeElement };
  els.moveTitle.textContent = title;
  els.moveDefault.checked = false;
  els.moveDefault.closest('label').hidden = true;
  const choose = (id) => {
    closeMoveWords();
    pick(id);
  };
  const rows = folderChoices(kind.of, kind.lists().filter((l) => l.id !== exclude), current ?? exclude, (l) => { // exclude: Move items' own list
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'move-row';
    b.innerHTML = '<span class="move-name"></span><span class="move-tick" aria-hidden="true"></span><span class="move-count"></span>';
    b.querySelector('.move-name').textContent = l.name;
    if (l.id === current) {
      b.querySelector('.move-tick').textContent = '✓';
      b.setAttribute('aria-current', 'true');
    }
    const n = l[kind.key].length;
    b.querySelector('.move-count').textContent = `${n} ${n === 1 ? kind.one : kind.many}`;
    b.addEventListener('click', () => choose(l.id));
    return b;
  });
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'move-row move-new';
  add.textContent = newLabel;
  add.addEventListener('click', async () => {
    closeMoveWords();
    const name = await (newName || (() => askListName('New list', '', 'Make list')))();
    if (name) pick(kind.create(name, { target: false }).id);
  });
  els.moveLists.replaceChildren(...rows, add);
  els.moveModal.hidden = false;
  setModalOpen(true);
  (els.moveLists.querySelector('[aria-current]') || els.moveLists.firstChild).focus();
}

// The same dialog with a list's own actions, from its ⋯ in the picker (rowMenu).
export function openRowMenu(title, rows) {
  state.moving = { lastFocus: document.activeElement };
  els.moveTitle.textContent = title;
  els.moveDefault.closest('label').hidden = true;
  els.moveLists.replaceChildren(...rows);
  els.moveModal.hidden = false;
  setModalOpen(true);
  rows[0].focus();
}

export function closeMoveWords() {
  const m = state.moving;
  if (!m) return;
  state.moving = null;
  els.moveModal.hidden = true;
  setModalOpen(!!document.querySelector('.modal:not([hidden])')); // the word dialog or picker may be under it
  m.lastFocus?.focus?.();
}

function moveWordsTo(keys, what, fromId, toId, kind = WORD_LISTS) {
  const always = els.moveDefault.checked;
  closeMoveWords();
  if (always) {
    kind.setTarget(toId);
    if (kind !== STORY_LISTS && state.addingTo) state.addingTo = toId; // adding from a topic: its bar names the new list
  }
  if (toId === fromId) {
    if (always) kind.change(toId, () => {}); // repainted for the new target
    return;
  }
  putInList(keys, what, fromId, toId, kind);
}

// The list of a kind something was last moved to (2026-12-28, the user's request: a swipe's Move goes "directly to the
// last moved to list"): by Change, Move, Move items or a swipe. Not when it's `except` (the list it'd be moved out of) or
// it's gone. prefs.lastMoved, a list id by kind: this device's, as the targets are.
export const lastMovedTo = (kind, except) => kind.lists().find((l) => l.id === getPreferences().lastMoved?.[kind.many] && l.id !== except) || null;
export const movedTo = (kind, id) => setPreferences({ lastMoved: { ...getPreferences().lastMoved, [kind.many]: id } });

export function putInList(keys, what, fromId, toId, kind) {
  movedTo(kind, toId);
  const out = new Set(keys);
  if (fromId) kind.change(fromId, (l) => { l[kind.key] = l[kind.key].filter((k) => !out.has(k)); });
  const to = kind.change(toId, (l) => {
    const have = new Set(l[kind.key]);
    l[kind.key].push(...keys.filter((k) => !have.has(k)));
  });
  toast(`✓ Moved ${what} to '${to.name}'`, { tone: 'good', action: { label: 'Change', fn: () => openMoveWords(keys, what, toId, kind) } });
}

// A list's name, asked in the confirm dialog's text box. Resolves the trimmed name, or null.
export async function askListName(title, value = '', confirmLabel = 'Save', placeholder = 'Name, e.g. Food words') {
  const ok = await confirmDialog({ title, confirmLabel, input: { value, placeholder } });
  const name = els.confirmInput.value.trim();
  return ok && name ? name.slice(0, 60) : null;
}

export async function renameList(id) {
  const list = listById(id);
  if (!list) return;
  const name = await askListName('Rename list', list.name);
  if (!name || name === list.name) return;
  changeList(id, (l) => { l.name = name; });
}

// `ask` false: a swipe's, which its Undo stands in for. So with the other kinds'.
export async function deleteList(id, { ask = true } = {}) {
  const list = listById(id);
  if (!list) return;
  const kind = listKind(list);
  const n = list.words.length;
  const ok = !ask || await confirmDialog({
    title: `Delete '${list.name}'?`,
    message: `${n ? `Its ${n} ${kindNoun(kind, n)} stay in their topics, and your progress on them is kept.` : `It has no ${kindNoun(kind)}.`}`,
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  const deleted = undoableDelete('lists', id, TARGET_PREF[kind]);
  const showing = state.currentDeckId === listScopeId(id);
  const store = loadStore();
  store.lists = (store.lists || []).filter((l) => l.id !== id);
  listGone(store, id);
  saveStore(store);
  scopeCache.delete(listScopeId(id));
  const next = recentFirst(listsOfKind(kind))[0] || null; // the next of its kind
  if (getPreferences()[TARGET_PREF[kind]] === id) setPreferences({ [TARGET_PREF[kind]]: next?.id || null });
  if (state.addingTo === id) state.addingTo = null;
  // Showing it: the next list of its kind, or the first topic of its kind.
  if (showing) {
    selectDeck(next ? listScopeId(next.id) : state.decks.find((d) => !d.passage && !!d.phrases === (kind === 'phrases')).id);
    window.scrollTo(0, 0); // the new choice at its top, as the picker's (pickScope; the user's call, 2026-10-26)
  }
  deleted(() => {
    if (showing) selectDeck(listScopeId(id));
    listsChanged(id);
  });
}

// The List page's Add words: the picker, to choose a topic or another list to add from, then One by
// one over this list (sortIntoList). Till 2026-11-27 the choice showed on the List page, its words'
// 🔁 adding to this list, with a bar over the page saying so and Done to come back (renderWordlist;
// doneAdding and the bar stay for a word search's hit, showWordInTopic).
export function openAddWords(id) {
  setTarget(id);
  if (state.view !== 'wordlist') setView('wordlist');
  openDeckPicker({ addTo: id });
}

export function doneAdding() {
  const id = state.addingTo;
  state.addingTo = null;
  if (id && listById(id)) {
    selectDeck(listScopeId(id));
    window.scrollTo(0, 0); // back to the list at its top, not where the topic was scrolled to (2026-10-26)
  } else renderWordlist();
}
