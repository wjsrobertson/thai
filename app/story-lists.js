// Your lists of stories.
import { askListName, listGone, listNames, newListId, openMoveWords, recentFirst, stampList, undoableDelete, vocabListsChanged } from './lists.js';
import { currentScope, renderDeckButton, scopeCache, selectDeck, storiesScopeId } from './scopes.js';
import { els, state } from './state.js';
import { getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { renderReadingList, stopReadStories, storyRunOn } from './stories.js';
import { confirmDialog, lineIcon, PAGE_ICONS, toast } from './ui.js';

// ---------- your story lists (2026-11-22) ----------
// The user's request: stories saved to lists of your own ("several, like word lists"). At first on
// Read only, with a Topic | My Stories switch; the same day, the user's call, in the topic picker
// instead (Topics | My Words | My Stories), a choice for List, Cards and Read as a word list is
// (resolveStoriesScope). As word lists are: store.storyLists, [{ id, name, stories: [story id…] }] in
// the order saved (shown newest first); a story's bookmark (storySaveButton) saves to one, the target
// (prefs.storyTargetId: the list last picked, made, or chosen with Change's "Save new stories there
// too"), its toast offering Change or Move (openMoveWords with STORY_LISTS). A story gone from the
// data is left out quietly.

export const getStoryLists = () => loadStore().storyLists || [];
export const storyListById = (id) => getStoryLists().find((l) => l.id === id) || null;
export function storyTarget() {
  const lists = getStoryLists();
  return lists.find((l) => l.id === getPreferences().storyTargetId) || lists[0] || null;
}
export const setStoryTarget = (id) => setPreferences({ storyTargetId: id });
export const storyById = (id) => state.decks.find((d) => d.id === id && d.passage) || null;

export function createStoryList(name, { target = true } = {}) {
  const store = loadStore();
  const list = { id: newListId(), name, stories: [], changed: Date.now() };
  (store.storyLists ||= []).push(list);
  saveStore(store);
  if (target) setStoryTarget(list.id);
  return list;
}

export function changeStoryList(id, change) {
  const store = loadStore();
  const list = (store.storyLists ||= []).find((l) => l.id === id);
  if (!list) return null;
  const before = [...(list.stories || [])];
  const name = list.name;
  change(list);
  stampList(list, 'stories', before, name);
  saveStore(store);
  storyListsChanged();
  return list;
}

export const STORY_LISTS = {
  lists: () => recentFirst(getStoryLists()), change: changeStoryList, create: createStoryList, setTarget: setStoryTarget,
  key: 'stories', one: 'story', many: 'stories', of: 'stories', also: 'Save new stories there too',
};

// After a change: the lists' scopes rebuilt, the bookmarks repainted, the topic button. Read isn't redrawn, so a story read aloud carries on, and one taken out
// of the list shown stays there, faded, to save again with a tap (as a word taken out of its list's
// page does); it's gone the next time the list is drawn.
function storyListsChanged() {
  for (const id of scopeCache.keys()) if (id.startsWith('stories:')) scopeCache.delete(id);
  document.querySelectorAll('.story-save').forEach((b) => b.paint?.());
  vocabListsChanged();
  const scope = currentScope();
  renderDeckButton();
  if (scope?.kind !== 'stories') return;
  const list = storyListById(scope.id.slice(8));
  const shown = [...els.readingList.querySelectorAll('.reading-entry')];
  // One saved to the list on show (from the picker's search, or a story opened from elsewhere) is drawn
  // in at once (2026-12-02, the user: bookmarked into My Stories, "when I closed the story dialog it was
  // not in my stories"); a redraw drops the faded ones too, which is fine then.
  if (list && state.view === 'reading' && list.stories.some((id) => !shown.some((e) => e.dataset.id === id))) {
    renderReadingList();
    return;
  }
  shown.forEach((e) => e.classList.toggle('unsaved', !!list && !list.stories.includes(e.dataset.id)));
}

// A list's stories, newest saved first, those still in the data.
export const savedStories = (l) => [...l.stories].reverse().map(storyById).filter(Boolean);

// The story lists a story is in.
const storyListsOf = (id) => getStoryLists().filter((l) => l.stories.includes(id));

// A story's bookmark, in three states as a word's 🔁 is: filled in the target list; an outline with a
// dot in another of your lists; an outline in none.
export function storySaveButton(d) {
  const b = document.createElement('button');
  b.type = 'button';
  b.append(lineIcon('bookmark-icon', '0 0 24 24', PAGE_ICONS.mylist));
  b.paint = () => {
    const target = storyTarget();
    const saved = !!target?.stories.includes(d.id);
    const others = saved ? [] : storyListsOf(d.id);
    b.className = 'story-save' + (saved ? ' saved' : others.length ? ' elsewhere' : '');
    b.title = saved ? `Remove "${d.name}" from '${target.name}'`
      : `Save "${d.name}" to '${target?.name || 'My stories'}'` + (others.length ? ` (it's in ${listNames(others)})` : '');
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(saved));
  };
  b.paint();
  b.addEventListener('click', () => toggleStorySaved(d, !storyTarget()?.stories.includes(d.id)));
  return b;
}

// Saved to the target list (making My stories with none yet), or taken out of it, and a toast saying
// so: Change to put it in another list instead, Move to put it back in one. One put back in the list
// on show (its faded row) says "Re-added", without Change, as a word's does.
export function toggleStorySaved(d, on) {
  const list = storyTarget() || createStoryList('My stories');
  changeStoryList(list.id, (l) => {
    if (on && !l.stories.includes(d.id)) l.stories.push(d.id);
    if (!on) l.stories = l.stories.filter((x) => x !== d.id);
  });
  const what = `"${d.name}"`;
  if (on && state.view === 'reading' && state.currentDeckId === storiesScopeId(list.id)) toast(`✓ Re-added ${what} to '${list.name}'`, { tone: 'good' });
  else if (on) toast(`✓ Saved ${what} to '${list.name}'`, { tone: 'good', action: { label: 'Change', fn: () => openMoveWords([d.id], what, list.id, STORY_LISTS) } });
  else toast(`Removed ${what} from '${list.name}'`, { action: { label: 'Move', fn: () => openMoveWords([d.id], what, null, STORY_LISTS) } });
}

export async function renameStoryList(id) {
  const list = storyListById(id);
  if (!list) return;
  const name = await askListName('Rename list', list.name);
  if (!name || name === list.name) return;
  changeStoryList(id, (l) => { l.name = name; });
  if (state.view === 'reading') renderReadingList(); // its name on Read's actions and empty line
}

export async function deleteStoryList(id, { ask = true } = {}) {
  const list = storyListById(id);
  if (!list) return;
  const n = savedStories(list).length;
  const ok = !ask || await confirmDialog({
    title: `Delete '${list.name}'?`,
    message: n ? `Its ${n} ${n === 1 ? 'story stays' : 'stories stay'} on Read, under their topics, and your progress on the words is kept.` : 'It has no stories.',
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  const deleted = undoableDelete('storyLists', id, 'storyTargetId');
  const showing = state.currentDeckId === storiesScopeId(id);
  const store = loadStore();
  store.storyLists = (store.storyLists || []).filter((l) => l.id !== id);
  listGone(store, id);
  saveStore(store);
  const next = recentFirst(store.storyLists)[0];
  if (getPreferences().storyTargetId === id) setStoryTarget(next?.id || null);
  for (const k of [...scopeCache.keys()]) if (k.startsWith('stories:')) scopeCache.delete(k);
  // Showing it: the next story list, or the first topic, as a word list's Delete does.
  if (showing) {
    if (storyRunOn()) stopReadStories();
    selectDeck(next ? storiesScopeId(next.id) : state.kindScopes.words || state.decks.find((d) => !d.passage && !d.phrases).id);
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.story-save').forEach((b) => b.paint?.());
  deleted(() => {
    for (const k of [...scopeCache.keys()]) if (k.startsWith('stories:')) scopeCache.delete(k);
    if (showing) selectDeck(storiesScopeId(id));
    document.querySelectorAll('.story-save').forEach((b) => b.paint?.());
  });
}
