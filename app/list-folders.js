// Folders for your lists, in the pickers' own-lists tabs (2027-01-01, the user: "Can we add a folders feature to the lists? … We
// could drag and drop rows into / out of folders perhaps"). One level, each of one kind of list. A list says which it's in
// (`folder`, and `foldered`, when it was last put in or taken out, for merging backups); the folders are store.folders. A list whose
// folder is gone is just in none. The dialogs that ask which list show them too (folderChoices); Vocabulary's Your lists doesn't.
import { askListName, listTime, openListChooser } from './lists.js';
import { ICON_DELETE, ICON_MOVE, ICON_RENAME, renderDeckPicker, rowMenu } from './picker.js';
import { els, state } from './state.js';
import { getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { confirmDialog, lineIcon, PAGE_ICONS, plural, popEl, swallowClicks, toast } from './ui.js';

const FIELD = { words: 'lists', phrases: 'lists', stories: 'storyLists', clfs: 'clfLists', letters: 'alphaLists' };
const listsIn = (store, of) => (store[FIELD[of]] || []).filter((l) => FIELD[of] !== 'lists' || (l.kind === 'phrases') === (of === 'phrases'));
export const foldersOf = (of) => (loadStore().folders || []).filter((f) => f.of === of);
const folderOf = (l, of) => foldersOf(of).find((f) => f.id === l.folder) || null;
// A search for a folder's name finds its lists.
export const inFolderNamed = (l, of, q) => !!folderOf(l, of)?.name.toLowerCase().includes(q.toLowerCase());
// Where lists are looked after, not just picked from: not Add words', Vocabulary's or Typing's pickers.
export const canArrange = () => state.pickerFor === 'study' || (['clf', 'letters'].includes(state.pickerFor) && !state.addTo);
const redraw = () => { if (state.pickerOpen) renderDeckPicker(); };

function createFolder(name, of) {
  const store = loadStore();
  const folder = { id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, of, changed: Date.now() };
  (store.folders ||= []).push(folder);
  saveStore(store);
  return folder;
}

async function renameFolder(f) {
  const name = await askListName('Rename folder', f.name, 'Save', 'Name, e.g. Lessons');
  if (!name || name === f.name) return;
  const store = loadStore();
  const own = (store.folders || []).find((x) => x.id === f.id);
  if (!own) return;
  Object.assign(own, { name, named: Date.now(), changed: Date.now() });
  saveStore(store);
}

// The folder only: its lists are kept, in none. `ask` false: a swipe's, which its Undo stands in for.
async function deleteFolder(f, { ask = true } = {}) {
  const n = listsIn(loadStore(), f.of).filter((l) => l.folder === f.id).length;
  const ok = !ask || await confirmDialog({
    title: `Delete the folder '${f.name}'?`,
    message: n ? `Its ${plural(n, 'list')} ${n === 1 ? 'is' : 'are'} kept, out of the folder.` : 'It has no lists in it.',
    confirmLabel: 'Delete', danger: true,
  });
  if (!ok) return;
  const store = loadStore();
  const now = Date.now();
  const at = store.folders.findIndex((x) => x.id === f.id);
  if (at < 0) return;
  const [folder] = store.folders.splice(at, 1);
  const had = listsIn(store, f.of).filter((l) => l.folder === f.id).map((l) => l.id);
  for (const l of listsIn(store, f.of)) if (had.includes(l.id)) { delete l.folder; l.foldered = now; }
  (store.foldersGone ||= {})[f.id] = now;
  saveStore(store);
  toast(`Deleted the folder '${f.name}'${n ? `, not its ${n === 1 ? 'list' : 'lists'}` : ''}`, { action: { label: 'Undo', fn: () => {
    const back = loadStore();
    if ((back.folders || []).some((x) => x.id === f.id)) return;
    (back.folders ||= []).splice(at, 0, folder);
    delete back.foldersGone?.[f.id];
    for (const l of listsIn(back, f.of)) if (had.includes(l.id) && !l.folder) { l.folder = f.id; l.foldered = Date.now(); } // not one put elsewhere since
    saveStore(back);
    redraw();
  } } });
}

// Into a folder, or out of any (null), with Undo. Not a change to the list itself (`changed`), so it keeps its place among the others.
export function putInFolder(listId, of, folderId, { undo = false } = {}) {
  const store = loadStore();
  const list = listsIn(store, of).find((l) => l.id === listId);
  const folder = (store.folders || []).find((f) => f.id === folderId) || null;
  const was = (store.folders || []).find((f) => f.id === list?.folder) || null;
  if (!list || folder === was) return;
  if (folder) list.folder = folder.id;
  else delete list.folder;
  list.foldered = Date.now();
  saveStore(store);
  if (folder && !undo) {
    setShut(folder.id, false); // seen to have gone in
    setPreferences({ lastFolder: { ...getPreferences().lastFolder, [of]: folder.id } });
  }
  if (!undo) {
    toast(folder ? `✓ '${list.name}' is in '${folder.name}'` : `✓ '${list.name}' is out of '${was.name}'`,
      { tone: 'good', action: { label: 'Undo', fn: () => putInFolder(listId, of, was?.id || null, { undo: true }) } });
  }
  redraw();
}

// What a row's swipe brings out (row-swipe.js; 2027-01-01, the user: "right swipe move folder, left swipe delete. both with undo
// toast"), by its row: a list's right, the folder one was last put in by name and Other folder, as a word's Move has, or To folder…
// alone; left, Delete, which doesn't ask, as it can be undone. A folder has Delete only: folders don't go in folders.
export const rowSwipes = new WeakMap();
const gone = (run) => ({ label: 'Delete', icon: ICON_DELETE, tone: 'remove', leaves: true, run: async () => { await run({ ask: false }); redraw(); } });
export function listSwipes(l, of, del) {
  const last = foldersOf(of).find((f) => f.id === getPreferences().lastFolder?.[of] && f.id !== l.folder);
  const choose = () => chooseFolder(l, of);
  return {
    left: [gone(del)],
    right: last ? [{ label: last.name, icon: ICON_MOVE, tone: 'go', say: `Move to the folder '${last.name}'`, leaves: true, run: () => putInFolder(l.id, of, last.id) }, { label: 'Other', icon: PAGE_ICONS.group, tone: 'other', say: 'Move to another folder', run: choose }]
      : [{ label: 'To folder…', icon: PAGE_ICONS.group, tone: 'go', say: 'Move to a folder', run: choose }],
  };
}

// Which are closed is this device's, as Vocabulary's open categories are.
const shutNow = () => getPreferences().foldersShut || [];
const setShut = (id, shut) => setPreferences({ foldersShut: [...shutNow().filter((x) => x !== id), ...(shut ? [id] : [])] });

// A pane's rows: its folders, the last used first as lists are (by the latest of their lists), then the lists in none.
// `lists` are those a search leaves, in order; `q` the search, which opens every folder with something found.
export function folderedRows(lists, of, rowOf, q = '') {
  const arrange = canArrange();
  const mine = (f) => lists.filter((l) => l.folder === f.id);
  const time = (f) => Math.max(f.changed || 0, ...mine(f).map(listTime));
  const shown = foldersOf(of).filter((f) => mine(f).length || (arrange && f.name.toLowerCase().includes(q.toLowerCase())));
  const ids = new Set(shown.map((f) => f.id));
  const boxes = shown.sort((a, b) => time(b) - time(a)).map((f) => {
    const own = mine(f);
    const open = !!q || !shutNow().includes(f.id);
    const box = popEl('div', 'list-folder');
    box.dataset.folder = f.id;
    const head = popEl('button', 'list-folder-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', String(open));
    const caret = popEl('span', 'vp-caret', open ? '▾' : '▸');
    caret.setAttribute('aria-hidden', 'true');
    head.append(caret, lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.group), popEl('span', 'list-folder-name', f.name), popEl('span', 'list-row-count', `· ${own.length}`));
    head.addEventListener('click', () => {
      if (q) return; // a search's are all open
      setShut(f.id, open);
      redraw();
      els.deckPickerTree.querySelector(`[data-folder="${CSS.escape(f.id)}"] .list-folder-head`)?.focus({ preventScroll: true });
    });
    const top = popEl('div', 'list-folder-top');
    top.append(head);
    if (arrange) top.append(rowMenu(f.name, 'folder', [
      [ICON_RENAME, 'Rename', '', () => renameFolder(f)],
      [ICON_DELETE, 'Delete folder', 'Its lists are kept', () => deleteFolder(f), true],
    ]));
    box.append(top);
    if (arrange) rowSwipes.set(top, () => ({ left: [gone((o) => deleteFolder(f, o))], right: null }));
    if (open) {
      const rows = popEl('div', 'list-folder-rows');
      if (own.length) rows.append(...own.map(rowOf));
      else rows.append(popEl('p', 'list-folder-none', "Empty. Hold a list and drag it here, or tap its ⋯."));
      box.append(rows);
    }
    return box;
  });
  return [...boxes, ...lists.filter((l) => !ids.has(l.folder)).map(rowOf)];
}

// The same in the dialogs that ask which list (Put … in, Move to, Add to; 2027-01-01, the user: "it should display folders. if
// current list is in a folder, it should be open by default"): a folder is a row that opens in place, all closed but the one
// `near`, the list it's about, is in. What's opened here isn't kept, nor does the picker's go by it. `of` undefined: no lists
// (Move to folder's choice of folders).
export function folderChoices(of, lists, near, rowOf) {
  const time = (f) => Math.max(f.changed || 0, ...lists.filter((l) => l.folder === f.id).map(listTime));
  const shown = of ? foldersOf(of).filter((f) => lists.some((l) => l.folder === f.id)).sort((a, b) => time(b) - time(a)) : [];
  const ids = new Set(shown.map((f) => f.id));
  const home = of && listsIn(loadStore(), of).find((l) => l.id === near)?.folder;
  const boxes = shown.map((f) => {
    const own = lists.filter((l) => l.folder === f.id);
    const box = popEl('div', 'move-folder');
    const head = popEl('button', 'move-row move-folder-head');
    head.type = 'button';
    const caret = popEl('span', 'vp-caret');
    caret.setAttribute('aria-hidden', 'true');
    head.append(caret, lineIcon('page-icon', '0 0 24 24', PAGE_ICONS.group), popEl('span', 'list-folder-name', f.name), popEl('span', 'move-count', plural(own.length, 'list')));
    const rows = popEl('div', 'move-folder-rows');
    rows.append(...own.map(rowOf));
    const show = (open) => {
      rows.hidden = !open;
      caret.textContent = open ? '▾' : '▸';
      head.setAttribute('aria-expanded', String(open));
    };
    show(f.id === home);
    head.addEventListener('click', () => show(rows.hidden));
    box.append(head, rows);
    return box;
  });
  return [...boxes, ...lists.filter((l) => !ids.has(l.folder)).map(rowOf)];
}

// ＋ New list and ＋ New folder, side by side over them.
export function newListButtons(of, newList) {
  const box = popEl('div', 'new-list-row');
  const button = (cls, label, fn) => {
    const b = popEl('button', `ghost ${cls}`, label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  box.append(button('new-list', '＋ New list', newList), button('new-folder', '＋ New folder', async () => {
    const name = await askListName('New folder', '', 'Make folder', 'Name, e.g. Lessons');
    if (!name) return;
    createFolder(name, of);
    redraw();
    els.deckPickerTree.scrollTop = 0;
  }));
  return box;
}

// ⋯'s Move to folder: which one, or none, or a new one. What the drag does, by taps.
export function chooseFolder(l, of) {
  const all = listsIn(loadStore(), of);
  const ids = new Set(foldersOf(of).map((f) => f.id));
  openListChooser({
    title: `Put '${l.name}' in`,
    kind: {
      key: 'lists', one: 'list', many: 'lists',
      lists: () => [...foldersOf(of).map((f) => ({ id: f.id, name: f.name, lists: all.filter((x) => x.folder === f.id) })), { id: '', name: 'No folder', lists: all.filter((x) => !ids.has(x.folder)) }],
      create: (name) => createFolder(name, of),
    },
    current: ids.has(l.folder) ? l.folder : '',
    newLabel: '＋ New folder',
    newName: () => askListName('New folder', '', 'Make folder', 'Name, e.g. Lessons'),
    pick: (id) => {
      putInFolder(l.id, of, id || null);
      els.deckPickerTree.querySelector(`[data-list="${CSS.escape(l.id)}"] .list-more`)?.focus({ preventScroll: true });
    },
  });
  return false;
}

// A list dragged into a folder or out of one. A finger holds it first, as a drag straight off scrolls; a mouse just drags. A copy
// follows, and where it'd go is outlined: a folder, or, for one that's in a folder, the lists outside. Nothing moves till let go.
// Touch events for a finger, as the rows' swipes: the page scrolls, so its pointer events would be cancelled.
const HOLD_MS = 350;
const SLIP = 10; // px: a finger that has moved this far was scrolling; a mouse, dragging
const EDGE = 56; // px from the top or foot where the lists scroll under it
export function bindListDrag() {
  const tree = els.deckPickerTree;
  let g = null;
  const end = () => {
    if (!g) return;
    clearTimeout(g.timer);
    cancelAnimationFrame(g.frame);
    g.copy?.remove();
    g.wrap.classList.remove('dragged');
    tree.classList.remove('list-dragging', 'drop-out');
    tree.querySelector('.drop-in')?.classList.remove('drop-in');
    g = null;
  };
  const press = (e, x, y) => {
    end();
    const wrap = e.target.closest?.('.list-row-wrap[data-list]');
    if (!wrap || e.target.closest('.list-tool') || !canArrange() || !foldersOf(wrap.dataset.of).length) return;
    g = { wrap, x, y, px: x, py: y, copy: null, to: undefined, from: wrap.closest('.list-folder')?.dataset.folder || null };
  };
  const lift = () => {
    if (!g?.wrap.isConnected) { end(); return; }
    const r = g.wrap.getBoundingClientRect();
    g.copy = g.wrap.cloneNode(true);
    g.copy.classList.add('dragging');
    g.copy.setAttribute('aria-hidden', 'true');
    Object.assign(g.copy.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
    els.deckPicker.append(g.copy);
    g.wrap.classList.add('dragged');
    tree.classList.add('list-dragging');
    const scroll = () => {
      const box = tree.getBoundingClientRect();
      const by = g.py < box.top + EDGE ? -6 : g.py > box.bottom - EDGE ? 6 : 0;
      if (by) { tree.scrollTop += by; aim(); }
      g.frame = requestAnimationFrame(scroll);
    };
    g.frame = requestAnimationFrame(scroll);
    aim();
  };
  // Where it'd go: a folder's id, null for out of its folder, undefined for nowhere new.
  const aim = () => {
    g.copy.style.transform = `translate(${g.px - g.x}px, ${g.py - g.y}px)`;
    const box = tree.getBoundingClientRect();
    const inside = g.px >= box.left && g.px <= box.right && g.py >= box.top && g.py <= box.bottom;
    const over = inside && [...tree.querySelectorAll('.list-folder')].find((f) => { const r = f.getBoundingClientRect(); return g.py >= r.top && g.py <= r.bottom; });
    const id = over ? over.dataset.folder : null;
    g.to = !inside || id === g.from ? undefined : id;
    tree.querySelector('.drop-in')?.classList.remove('drop-in');
    if (g.to) over.classList.add('drop-in');
    tree.classList.toggle('drop-out', g.to === null);
  };
  const drop = () => {
    const was = g;
    end();
    if (!was?.copy) return;
    swallowClicks(300); // not a tap on the list, or on what's under the finger
    if (was.to !== undefined) putInFolder(was.wrap.dataset.list, was.wrap.dataset.of, was.to);
  };

  tree.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { end(); return; }
    press(e, e.touches[0].clientX, e.touches[0].clientY);
    if (g) g.timer = setTimeout(lift, HOLD_MS);
  }, { passive: true });
  tree.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    if (!g.copy) {
      if (Math.hypot(t.clientX - g.x, t.clientY - g.y) > SLIP) end(); // it scrolls, or closes the picker
      return;
    }
    e.preventDefault();
    e.stopPropagation(); // not the picker's own swipe (bindSheetSwipe)
    [g.px, g.py] = [t.clientX, t.clientY];
    aim();
  }, { passive: false });
  tree.addEventListener('touchend', (e) => { if (g?.copy && e.cancelable) e.preventDefault(); drop(); });
  tree.addEventListener('touchcancel', end);
  tree.addEventListener('contextmenu', (e) => { if (g?.copy) e.preventDefault(); });

  tree.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0) press(e, e.clientX, e.clientY); });
  document.addEventListener('pointermove', (e) => {
    if (!g || e.pointerType !== 'mouse') return;
    [g.px, g.py] = [e.clientX, e.clientY];
    if (g.copy) aim();
    else if (Math.hypot(g.px - g.x, g.py - g.y) > SLIP) lift();
  });
  document.addEventListener('pointerup', (e) => { if (g && e.pointerType === 'mouse') drop(); });
  document.addEventListener('keydown', (e) => { // Escape lets go of it, where it was
    if (e.key !== 'Escape' || !g?.copy) return;
    e.stopPropagation();
    end();
  }, true);
}
