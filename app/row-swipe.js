// A list row swiped sideways, for what its bookmark, Move items and Remove items do.
import { ALPHA_LISTS, alphaListNow, alphaTarget, toggleAlphaSaved } from './alphabet.js';
import { CLF_LISTS, clfByThai, clfSet, clfTarget, toggleClfSaved } from './classifiers.js';
import { rowSwipes } from './list-folders.js';
import { addingFrom, DEFAULT_LIST, keyKind, lastMovedTo, LIST_KINDS, openListChooser, putInList, targetList, toggleInTarget } from './lists.js';
import { isInstalled } from './offline.js';
import { SORT_CHOICES } from './one-by-one.js';
import { ICON_MOVE, ICON_REMOVE } from './picker.js';
import { currentScope } from './scopes.js';
import { els, state } from './state.js';
import { loadStore, saveStore } from './store.js';
import { STORY_LISTS, storyById, storyTarget, toggleStorySaved } from './story-lists.js';
import { lineIcon, PAGE_ICONS, STILL, swallowClicks, toast } from './ui.js';
import { renderVocab, takeOffVocab } from './vocab.js';

// ---------- swiping a row (2026-12-28) ----------
// The user's request: "in the list views (words, letters, etc.) I would like to be able to swipe left or right on the
// item and have an option appear full height of the item, coloured… a remove or move button (red or green, say)". As
// Mail's: the row follows the finger and a flat block comes out beside it.
//   - One of your own lists: left, Remove (red); right, the list last moved to by name (green) and Other list (the list
//     chooser), or Move… alone with none yet. Taken out already (faded): right puts it back.
//   - A topic, a set of letters, the Dictionary: right, Add to your list; or left, Remove, when it's in it.
//   - Vocabulary's Phrases, Compound words and Stories from your words, which are suggestions: right, the list an Add goes to
//     by name, and Other list (the user, 2026-12-29: as a word list's Move); left, Don't suggest ("No" till then: "very ambiguous"). Select into list's two answers (sortOne). Its page's topics and lists: left, Remove.
//   - The picker's rows of your lists and folders: listSwipes (list-folders.js, 2027-01-01).
// A short swipe leaves the blocks open to tap; a long one (past half the row) does the main one on letting go, which
// fills the space from then on, so it's seen first. A tap elsewhere, a scroll or a swipe back closes it. A shortcut
// only: the bookmark and the list's buttons do all of it (style guide §2), so the blocks aren't tab stops.
// Touch events, not pointer ones, as bindDialogSwipe: the page scrolls, so a pointer's drag would be cancelled.
const BLOCK_W = 88; // a block of two, held open
const ONE_W = 104; // one alone
const EASE_MS = 200;
const ICON_NO = 'M6 6l12 12M18 6 6 18';
let closing = null; // the row sliding home
let open = null; // the row moved: { row, mover, clip, box, blocks, side, d }

// What a row is: its list kind, its key there, what a toast calls it, the list the page shows (null: not one of
// yours), the list a bookmark saves to, and that bookmark's toggle.
// A suggestion of Vocabulary's has `of` instead of a list (SORT_CHOICES' kind); a row of its page, `source`.
function rowItem(row) {
  if (rowSwipes.has(row)) return { acts: rowSwipes.get(row)() }; // one of your lists, or a folder, in the picker
  if (row.classList.contains('vocab-row')) return { source: row.dataset.id };
  if (row.classList.contains('vs-entry')) {
    const d = storyById(row.dataset.id);
    return d && { of: 'stories', kind: STORY_LISTS, key: d.id, what: `"${d.name}"`, target: storyTarget() };
  }
  if (row.classList.contains('reading-entry')) {
    const d = storyById(row.dataset.id);
    const scope = currentScope();
    return d && { kind: STORY_LISTS, key: d.id, what: `"${d.name}"`, listId: scope?.kind === 'stories' ? scope.id.slice(8) : null, target: storyTarget(), toggle: (on) => toggleStorySaved(d, on) };
  }
  if (row.dataset.thai) {
    const c = clfByThai(row.dataset.thai);
    return c && { kind: CLF_LISTS, key: c.thai, what: c.thai, listId: clfSet().startsWith('list:') ? clfSet().slice(5) : null, target: clfTarget(), toggle: (on) => toggleClfSaved(c, on) };
  }
  const { key } = row.dataset;
  if (row.closest('#alpha-rows')) {
    const what = row.querySelector('.col-thai').textContent;
    return { kind: ALPHA_LISTS, key, what, listId: alphaListNow()?.id || null, target: alphaTarget(), toggle: (on) => toggleAlphaSaved(key, what, on) };
  }
  const card = state.cardIndex.get(key)?.card;
  if (!card) return null;
  if (row.closest('#vocab-phrase-rows')) {
    const of = state.vocabPhraseOf;
    return { of, kind: LIST_KINDS[of], key, what: card.thai, target: targetList(of) };
  }
  const scope = state.view === 'wordlist' && !addingFrom() ? currentScope() : null; // adding words from another list: that one's as a topic
  const of = keyKind(key);
  return { kind: LIST_KINDS[of], key, what: card.thai, listId: scope?.kind === 'list' ? scope.id.slice(5) : null, target: targetList(of), toggle: (on) => toggleInTarget(key, card.thai, on) };
}

// The blocks a swipe to each side brings out, the main one first: { left, right }, null for none.
function rowActions(item) {
  if (item.acts) return item.acts;
  if (item.source) return { left: [{ label: 'Remove', icon: ICON_REMOVE, tone: 'remove', leaves: true, run: () => takeOffVocab(item.source) }], right: null };
  if (item.of) {
    const has = item.target?.[item.kind.key].includes(item.key);
    const choice = loadStore()[SORT_CHOICES[item.of]]?.[item.key];
    // One already sorted (Show … already sorted) can still change its answer.
    const no = { label: has ? 'Remove' : 'Don\'t suggest', icon: has ? ICON_REMOVE : ICON_NO, tone: 'remove', say: has ? '' : `Don't suggest ${item.what} again`, leaves: !has, run: () => sortOne(item, false) };
    const { kind, what, target } = item;
    const name = target?.name || DEFAULT_LIST[item.of] || 'My stories';
    const other = () => openListChooser({ title: `Add ${what} to`, kind, current: null, exclude: target?.id, pick: (id) => sortOne(item, true, id) });
    return {
      left: has || choice === undefined ? [no] : null,
      right: has ? null : [
        { label: name, icon: PAGE_ICONS.mylist, tone: 'go', say: `Add to '${name}'`, leaves: true, run: () => sortOne(item, true) },
        { label: 'Other list', icon: PAGE_ICONS.topics, tone: 'other', say: 'Add to another list', run: other },
      ],
    };
  }
  const { kind, key, what, listId, target } = item;
  const own = listId && kind.lists().find((l) => l.id === listId);
  const list = own || target;
  const isIn = !!list?.[kind.key].includes(key);
  const remove = { label: 'Remove', icon: ICON_REMOVE, tone: 'remove', run: () => (addingFrom() ? item.toggle(false) : takeOut(kind, list.id, key, what)) };
  if (!isIn) {
    const add = own ? () => { putBack(kind, own.id, key); toast(`✓ Re-added ${what} to '${own.name}'`, { tone: 'good' }); } : () => item.toggle(true);
    return { left: null, right: [{ label: 'Add', icon: PAGE_ICONS.mylist, tone: 'go', run: add }] };
  }
  if (!own) return { left: [remove], right: null };
  const last = lastMovedTo(kind, own.id);
  const choose = () => openListChooser({ title: `Move ${what} to`, kind, current: null, exclude: own.id, pick: (id) => putInList([key], what, own.id, id, kind) });
  return {
    left: [remove],
    right: last ? [{ label: last.name, icon: ICON_MOVE, tone: 'go', say: `Move to '${last.name}'`, run: () => putInList([key], what, own.id, last.id, kind) }, { label: 'Other list', icon: PAGE_ICONS.topics, tone: 'other', say: 'Move to another list', run: choose }]
      : [{ label: 'Move…', icon: ICON_MOVE, tone: 'go', say: 'Move to another list', run: choose }],
  };
}

// Out of a list, with Undo, which puts it back where it was.
function takeOut(kind, id, key, what) {
  let at = -1;
  const list = kind.change(id, (l) => {
    at = l[kind.key].indexOf(key);
    l[kind.key] = l[kind.key].filter((k) => k !== key);
  });
  if (list) toast(`Removed ${what} from '${list.name}'`, { action: { label: 'Undo', fn: () => putBack(kind, id, key, at) } });
}
const putBack = (kind, id, key, at = -1) => kind.change(id, (l) => {
  if (!l[kind.key].includes(key)) l[kind.key].splice(at < 0 ? l[kind.key].length : at, 0, key);
});

// A suggestion answered, as Select into list does (answerPhraseSort): the answer kept, so it isn't suggested again, and
// an Add put in your list, made if there's none. `into`: another list instead, where adds go from then on, as Select into
// list's Change. Undo takes back all of it.
function sortOne({ of, kind, key, what, target }, yes, into = null) {
  const choose = (v) => {
    const store = loadStore();
    const choices = (store[SORT_CHOICES[of]] ||= {});
    const was = choices[key];
    if (v === undefined) delete choices[key];
    else choices[key] = v;
    saveStore(store);
    return was;
  };
  const was = choose(yes ? 1 : 0);
  const redraw = () => { if (state.view === 'vocab') renderVocab(); };
  let message = `${what} won't be suggested again`;
  let back = () => {};
  if (yes) {
    const list = kind.lists().find((l) => l.id === into) || target || kind.create(DEFAULT_LIST[of] || 'My stories');
    const had = list[kind.key].includes(key); // in the other list already: Undo leaves it there
    if (into) kind.setTarget(list.id);
    putBack(kind, list.id, key);
    message = `✓ Added ${what} to '${list.name}'`;
    back = () => {
      if (into && target) kind.setTarget(target.id);
      if (!had) kind.change(list.id, (l) => { l[kind.key] = l[kind.key].filter((k) => k !== key); });
    };
  } else if (target?.[kind.key].includes(key)) { // sorted already, and in your list: out of it
    const at = target[kind.key].indexOf(key);
    kind.change(target.id, (l) => { l[kind.key] = l[kind.key].filter((k) => k !== key); });
    message = `Removed ${what} from '${target.name}'`;
    back = () => putBack(kind, target.id, key, at);
  }
  redraw();
  toast(message, { tone: yes ? 'good' : '', action: { label: 'Undo', fn: () => {
    choose(was);
    back();
    redraw();
  } } });
}

// `d`: how far the row has gone, right above 0.
function moveTo(o, d) {
  o.d = d;
  o.mover.style.transform = d ? `translateX(${d}px)` : '';
  o.box.style.width = `${Math.abs(d)}px`;
}

function start(row, side, acts) {
  const mover = row.querySelector('.vs-body, .reading-head') || row;
  const clip = row.closest('table, .vocab-cat, #deck-picker-tree') || row;
  const box = document.createElement('div');
  box.className = `swipe-acts ${side}`;
  const o = { row, mover, clip, box, side, acts, d: 0, openW: acts.length > 1 ? BLOCK_W * acts.length : ONE_W };
  for (const a of acts) {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.className = `swipe-act ${a.tone}`;
    b.setAttribute('aria-label', a.say || a.label);
    if (a.icon) b.append(lineIcon('page-icon', '0 0 24 24', a.icon));
    b.append(Object.assign(document.createElement('span'), { className: 'swipe-label', textContent: a.label }));
    b.addEventListener('click', () => finish(o, a));
    box.append(b);
  }
  box.style.setProperty('--open-w', `${o.openW / acts.length}px`);
  mover.prepend(box); // first, not last: a row's last cell is its buttons' column (td:last-child)
  mover.classList.add('swipe-row');
  clip.classList.add('swipe-clip');
  return o;
}

function clear(o) {
  if (closing === o.row) closing = null;
  o.box.remove();
  o.mover.classList.remove('swipe-row', 'easing');
  o.mover.style.transform = '';
  if (!o.clip.querySelector('.swipe-row')) o.clip.classList.remove('swipe-clip');
}

// Back in place, then `then`: the list redraws after the row's slid home, not under it. `to`: or on out of sight,
// for one that leaves the list.
function close(o = open, then = null, to = 0) {
  if (!o) return;
  if (o === open) open = null;
  closing = o.row;
  o.mover.classList.add('easing');
  moveTo(o, to);
  setTimeout(() => {
    if (to) then?.(); // redrawn without it, before it could show again
    clear(o);
    if (!to) then?.();
  }, STILL() || !o.row.isConnected ? 0 : EASE_MS);
}
function finish(o, act) {
  if (o !== open) return; // closing already: a second tap
  if (act.leaves) o.box.classList.add('far');
  close(o, act.run, act.leaves ? o.row.offsetWidth * Math.sign(o.d) : 0);
}

// How far does the main one on letting go: past half the row, and clear of where it rests open.
const farOf = (o) => Math.max(o.row.offsetWidth / 2, o.openW + 40);

function bindRows(container, selector) {
  container.classList.add('swipe-rows');
  let g = null;
  container.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return; // a second finger: the first one's swipe goes on
    g = null;
    const row = e.target.closest(selector);
    if (!row || row === closing) return; // still sliding home
    const t = e.touches[0];
    if (t.clientX < 24 && !isInstalled()) return; // Safari's own back swipe
    g = { row, x: t.clientX, y: t.clientY, o: open?.row === row ? open : null, from: open?.row === row ? open.d : 0, moved: false };
  }, { passive: true });
  container.addEventListener('touchmove', (e) => {
    if (container.classList.contains('list-dragging')) g = null; // held first: it's being dragged (bindListDrag)
    if (g?.kept) e.stopPropagation(); // in the picker, which a swipe right closes: not one that started as a row's
    if (!g || g.off || (g.moved && g.o !== open)) return; // closed under the finger, by a scroll
    const t = e.touches[0];
    const dx = t.clientX - g.x;
    const dy = t.clientY - g.y;
    if (!g.moved) {
      if (Math.hypot(dx, dy) < 10) return;
      const side = dx > 0 ? 'right' : 'left';
      if (Math.abs(dy) >= Math.abs(dx) || !g.row.isConnected) g.off = true; // it scrolls
      else if (!g.o) {
        const item = rowItem(g.row);
        const acts = item && rowActions(item)[side];
        g.kept = !!item?.acts;
        if (!acts) g.off = true;
        else {
          close(); // another row's
          open = g.o = start(g.row, side, acts);
        }
      }
      else g.kept = rowSwipes.has(g.row); // open already
      if (g.kept) e.stopPropagation();
      if (g.off) return;
      g.moved = true;
      g.x = t.clientX; // from here, so it doesn't jump the 10 px
      g.o.mover.classList.remove('easing');
    }
    e.preventDefault();
    const o = g.o;
    const d = g.from + t.clientX - g.x;
    const max = o.row.offsetWidth;
    moveTo(o, o.side === 'right' ? Math.min(max, Math.max(0, d)) : Math.max(-max, Math.min(0, d)));
    o.box.classList.toggle('far', Math.abs(o.d) >= farOf(o));
  }, { passive: false });
  const end = (e) => {
    const was = g;
    g = null;
    if (!was?.o || was.o !== open) return;
    swallowClicks(was.moved ? 300 : 0); // not a tap on the word under the finger
    const o = was.o;
    if (!was.moved) return; // a tap on an open row: the block's own click, or the pointerdown below
    const far = Math.abs(o.d);
    if (e.type === 'touchend' && far >= farOf(o)) finish(o, o.acts[0]);
    else if (far < o.openW / 2) close(o);
    else {
      o.mover.classList.add('easing');
      moveTo(o, o.openW * Math.sign(o.d));
      o.box.classList.remove('far');
    }
  };
  container.addEventListener('touchend', end);
  container.addEventListener('touchcancel', end);
}

export function bindRowSwipes() {
  bindRows(els.wordtableBody, 'tr[data-key]');
  bindRows(els.dictTableBody, 'tr[data-key]');
  bindRows(els.alphaRows.tBodies[0], 'tr[data-key]');
  bindRows(els.clfList, 'tr[data-thai]');
  bindRows(els.readingList, '.reading-entry');
  bindRows(els.vocabPhraseRows, 'tr[data-key]');
  bindRows(els.vocabStoryRows, '.vs-entry');
  bindRows(els.vocabSources, '.vocab-cat .vocab-row'); // not Most used, which stays
  bindRows(els.deckPickerTree, '.list-row-wrap[data-list], .list-folder-top');
  els.deckPickerTree.addEventListener('scroll', () => close(), { passive: true });
  // A tap anywhere but its blocks only closes it, as in Mail; the message's own button still works.
  document.addEventListener('click', (e) => {
    if (!open || open.box.contains(e.target) || e.target.closest?.('.toast')) return;
    const there = open.row.isConnected && open.row.getClientRects().length > 0; // not redrawn or left since
    close();
    if (!there) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  window.addEventListener('scroll', () => close(), { passive: true });
}
