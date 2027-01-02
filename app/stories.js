// Stories: the list, a story's dialog, and reading it aloud.
import { loadWordTimings, speakAndWait, speakerPress, stopAudio } from './audio.js';
import { cardKey } from './data.js';
import { markStoryRead, watchStoryEnd } from './day-log.js';
import { knownLook, knownMap } from './known.js';
import { ofCount, ofTargetName, openMoveItems, openRemoveItems, openSort } from './one-by-one.js';
import { ICON_MOVE, ICON_REMOVE, openDeckPicker } from './picker.js';
import { catScopeId, currentScope, renderDeckButton, selectDeck } from './scopes.js';
import { mutedNotice } from './settings.js';
import { els, state } from './state.js';
import { getPreferences, getSettings } from './store.js';
import { changeStoryList, createStoryList, setStoryTarget, storyById, storySaveButton, storyTarget } from './story-lists.js';
import { paintStorySwitch, renderStoryPractice, storyPage } from './story-practice.js';
import { openTrySet } from './try-next.js';
import { confirmDialog, fmtCount, lineIcon, PAGE_ICONS, PHONE_LAYOUT, plural, popEl, readAllIcon, SCROLL_BEHAVIOR, speakerIcon, toast, wait } from './ui.js';
import { storyKnows, storyNewCard, storyWordsOf } from './vocab-stories.js';
import { hideWordPop, popEnter, popFrom, popInPlace, popReturning, showWordModal, showWordPop, wordPop } from './word-dialog.js';

// ---------- reading practice ----------
// Added 2026-10-08 (kept; to be reshaped and tidied): passages as topics in a Reading
// category. A topic's `passage` is lines of { th, en }. In th, | marks a word break, a space is a
// real space, _ is a space inside a word (จริง_ๆ), and "ลูกค้า: " is a speaker's label. Every Thai word is a card in the topic (the audit
// checks), which gives the tap look-up its transliteration and meaning, and the word list under the
// passage its words. Each sentence is recorded whole too (gen_audio's sentence_text).

// A passage line as it's said: the word breaks joined up, a speaker's label left off. Keep in step
// with sentence_text() in tools/gen_audio.py.
// A word's card in a line: the line's own `senses` where its meaning differs there from the rest of the story (2026-12-31).
export const lineCard = (line, w, own) => state.cardIndex.get(`${w}::${line.senses?.[w]}`)?.card || own.get(w);

export function sentenceText(th) {
  return th.replace(/^[^ ]+: /, '').replace(/\|/g, '').replace(/_/g, ' ');
}

// The Reading page: the current topic's stories (renderReadingList). A story opens in its own dialog
// (showStoryPop, 2026-11-22, the user's call), as a word does. From 2026-10-12 it opened in place
// under its title, an accordion; before that on a page of its own, with a Back to Stories button.
// Adding its words to Flashcards is left to the Topics page (the user's call, 2026-10-08). A row is
// the story's title and description: its level and a ✓ once read went on 2026-10-12 (the user's
// call). state.readingId is the story the dialog shows, or null.
export const isPassage = (id) => !!state.decks.find((d) => d.id === id)?.passage;

export function renderReading() {
  hideWordPop();
  loadWordTimings();
  // Read | Listen | Build (2026-12-01): Read is the list; Listen and Build their run (renderStoryPractice).
  paintStorySwitch();
  const read = storyPage() === 'read';
  els.readingLibrary.hidden = !read;
  els.storyPractice.hidden = read;
  if (read) renderReadingList();
  else {
    els.readingBarRight.replaceChildren();
    renderStoryPractice();
  }
  renderDeckButton(); // after the run is made: a story on its own has its own name there (onSoloStory)
}

// The list: the stories that use the words of the topic (Stories' choice: a topic, a group or a
// category), best matches first; a story list's own stories, newest saved first. There's no
// list of every story, as there'd be too many (the user's call, 2026-10-08; Everything had one, a level
// at a time, for a day in the lists spike), but a search covers them all.
export function renderReadingList() {
  if (storyPage() !== 'read') { // on Listen or Build, a list change redraws their run (a new topic, a new one)
    if (state.view === 'reading') renderStoryPractice();
    return;
  }
  const scope = currentScope();
  readingFor(scope?.id);
  const stories = listedStories(scope);
  const mine = scope?.kind === 'stories';
  if (!stories.length) {
    const empty = document.createElement('div');
    empty.className = 'reading-empty';
    empty.append(!scope ? '' : mine ? `Nothing in '${scope.name}' yet. Add stories from a topic, or save one with its bookmark.`
      : `No stories for ${scope.name} yet.`);
    // A narrower choice can try its whole category, whose words are pooled.
    const cat = scope && scope.kind !== 'category' && !mine ? scope.decks[0]?.category : null;
    if (cat) {
      const wider = document.createElement('button');
      wider.type = 'button';
      wider.className = 'ghost';
      wider.textContent = `Try all of ${cat}`;
      wider.addEventListener('click', () => {
        selectDeck(catScopeId(cat));
        window.scrollTo(0, 0); // the category's stories from the top (2026-10-26)
      });
      empty.append(wider);
    }
    els.readingList.replaceChildren(...(mine ? storyListHead(scope, []) : []), empty);
    els.readingBarRight.replaceChildren();
    return;
  }
  // A topic's buttons: in the bar, right of the topic button, as Words' are, on a wider screen; at
  // the head of the list on a phone (2026-11-28).
  const actions = mine ? [] : [storyTopicActions(stories)];
  const inBar = !PHONE_LAYOUT.matches;
  els.readingBarRight.replaceChildren(...(inBar ? actions : []));
  // The topic's name under its buttons, as Words' topics (2026-11-28, the user's call: "stories does
  // not list the topic title - I think it should, although it doesn't need the tagline").
  els.readingList.replaceChildren(...(mine ? storyListHead(scope, stories) : [...(inBar ? [] : actions), storyTitle(scope)]), ...pagedStories(stories));
}

// A topic's stories (2026-11-27, the user's call: "Stories section should have the Add all to list,
// Select into list and Read all buttons when browsing a topic"), as Words' and Phrases' topics have:
// Add all to list (your story list: storyTarget; asks first, with Change), or with all of them in it
// "All in list", which takes them out (asks first); Select into list (One by one, openSort's
// intoTarget, while some aren't in); Read all (each in turn, as a story list's). On a phone the two
// adds share a row and Read all goes across under them (mobile.css), as on Words.
function storyTopicActions(stories) {
  const box = popEl('div', 'list-actions topic-actions');
  const ids = stories.map((d) => d.id);
  const target = storyTarget();
  const have = new Set(target?.stories || []);
  const out = ids.filter((id) => !have.has(id));
  const button = (label, icon, title, fn, cls = '') => {
    const b = popEl('button', `ghost ${cls}`.trim());
    b.append(icon, label);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  const mark = (filled = false) => lineIcon('page-icon list-action-icon' + (filled ? ' filled' : ''), '0 0 24 24', PAGE_ICONS.mylist);
  if (!out.length) {
    box.append(button('All in list', mark(true), `Remove them all from '${target.name}'`, () => removeTopicStories(ids), 'story-add-all'));
  } else {
    // Select into first, then Add all (2026-11-28, the user's call), as everywhere in the app.
    box.append(button('Select into list', mark(), `Go through them one by one, adding the ones you want to '${ofTargetName('stories')}'`, () => {
      const now = new Set(storyTarget()?.stories || []);
      openSort('stories', stories.filter((d) => !now.has(d.id)).map((story) => ({ story })), { intoTarget: true });
    }, 'story-select'), button('Add all to list', mark(), `Add all to '${ofTargetName('stories')}'`, () => addTopicStories(ids), 'story-add-all'));
  }
  const all = button('Read all', readAllIcon(), 'Read every story here, one after another', () => {
    if (storyRunOn() && state.storyReading.all) stopReadStories();
    else readStories(all, { ids, idx: 0, line: -1, all: true });
  }, 'story-read-all');
  box.append(all);
  paintStoryReadAll(box);
  return box;
}

async function addTopicStories(ids) {
  const outOf = () => { const have = new Set(storyTarget()?.stories || []); return ids.filter((id) => !have.has(id)); };
  const ok = await confirmDialog({
    change: { kind: 'stories', text: () => {
      const to = ofTargetName('stories');
      const n = outOf().length;
      return n ? { title: `Add all to '${to}'?`, message: `Add ${n === 1 ? 'this story' : `these ${fmtCount(n)} stories`} to '${to}'?`, confirmLabel: `Add ${fmtCount(n)}` }
        : { title: `Add all to '${to}'?`, message: `They're all in '${to}' already.`, confirmLabel: 'OK' };
    } },
  });
  if (!ok) return;
  const out = outOf();
  if (!out.length) return;
  const list = storyTarget() || createStoryList('My stories');
  changeStoryList(list.id, (l) => { l.stories.push(...out.filter((id) => !l.stories.includes(id))); });
  toast(`✓ ${ofCount('stories', out.length)} added to '${list.name}'`, { tone: 'good' });
  renderReadingList();
}

async function removeTopicStories(ids) {
  const list = storyTarget();
  if (!list) return;
  const ok = await confirmDialog({
    title: `Remove all from '${list.name}'?`,
    message: `Remove ${ids.length === 1 ? 'this story' : `these ${fmtCount(ids.length)} stories`} from '${list.name}'?`,
    confirmLabel: `Remove ${fmtCount(ids.length)}`,
  });
  if (!ok) return;
  const out = new Set(ids);
  changeStoryList(list.id, (l) => { l.stories = l.stories.filter((id) => !out.has(id)); });
  toast(`Removed ${ofCount('stories', ids.length)} from '${list.name}'`);
  renderReadingList();
}

// A story list's top, laid out as a word list's List page (2026-11-27, the user's call: "the same on
// Stories as Words and Phrases"): Add stories and Read all, the list's name, then Rename and Delete
// list (which till then sat under its stories).
// The name first, then its buttons in one grid, as a word list's (the user's call, the same evening:
// "the buttons are messy and the title should come first").
// The buttons first, then the name, since 2026-11-28 (the user's call: "the list title should come after
// the add/move/remove/read all buttons - this is more similar to how topics are displayed").
function storyListHead(scope, stories) {
  return [storyListActions(scope, stories), storyTitle(scope)];
}
function storyTitle(scope) {
  const name = popEl('div', 'wordlist-deck-name');
  name.append(popEl('span', 'wordlist-title', scope.name));
  return name;
}

function paintStoryReadAll(root = document) {
  const on = storyRunOn() && state.storyReading.all;
  root.querySelectorAll('.story-read-all').forEach((b) => {
    b.classList.toggle('playing', on);
    if (on) b.textContent = '■ Stop';
    else b.replaceChildren(readAllIcon(), 'Read all');
  });
}


// A story list's buttons under its name (storyListHead), as a word list's (.list-actions): Add stories,
// then with stories in it Read all, Move items and Remove items. Its Rename and Delete went into the
// picker's My Stories rows (listRowTools, 2026-11-27).
function storyListActions(scope, stories) {
  const id = scope.id.slice(8);
  const box = popEl('div', 'list-actions');
  const button = (label, icon, fn, cls = '') => {
    const b = popEl('button', `ghost ${cls}`.trim());
    b.append(typeof icon === 'string' ? lineIcon('page-icon list-action-icon', '0 0 24 24', icon) : icon, label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  box.append(button('Add stories', PAGE_ICONS.mylist, () => { // the bookmark (2026-11-27, the user's call)
    setStoryTarget(id);
    openDeckPicker({ addTo: id, stories: true });
  }, 'story-add'));
  if (stories.length) {
    const all = button('Read all', readAllIcon(), () => {
      if (storyRunOn() && state.storyReading.all) stopReadStories();
      else readStories(all, { ids: stories.map((d) => d.id), idx: 0, line: -1, all: true });
    }, 'story-read-all');
    all.title = 'Read every story in the list, one after another';
    box.append(all, button('Move items', ICON_MOVE, () => openMoveItems('stories', id)), button('Remove items', ICON_REMOVE, () => openRemoveItems('stories', id)));
  } else box.classList.add('only-add');
  paintStoryReadAll(box);
  return box;
}

// The list's stories in order, past the page shown: a topic's, or a story list's. A search went with
// Read all on 2026-11-22 (the user's call: "remove the search and read all from the Stories section";
// from the same day it covered every story, the choice's first).
export function listedStories(scope) {
  return !scope ? [] : scope.kind === 'stories' ? scope.decks : storiesFor(scope).map(({ d }) => d);
}

// A long list in pages (the user's call, 2026-10-20: a list's or Everything's stories ran to hundreds):
// the first READING_PAGE, then Show more for the next (showing them all looked worse: the user, the
// same day).
const READING_PAGE = 10;
function pagedStories(stories) {
  const shown = stories.slice(0, state.readingShown).map(storyEntry);
  const left = stories.length - state.readingShown;
  if (left > 0) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'ghost reading-more';
    more.textContent = `Show ${Math.min(left, READING_PAGE)} more · ${left} left`;
    more.addEventListener('click', () => {
      state.readingShown += READING_PAGE;
      renderReadingList();
    });
    shown.push(more);
  }
  return shown;
}

// A new topic or list starts at the top: the first page.
function readingFor(key) {
  if (key === state.readingFor) return;
  state.readingFor = key;
  state.readingShown = READING_PAGE;
}

// A story's row: its title button opens the story's dialog (showStoryPop); beside it, its bookmark
// (storySaveButton).
function storyEntry(d) {
  const entry = document.createElement('div');
  entry.className = 'reading-entry';
  entry.dataset.id = d.id;
  const head = document.createElement('div');
  head.className = 'reading-head';
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'reading-item';
  item.setAttribute('aria-haspopup', 'dialog');
  item.innerHTML = '<span class="reading-item-main"><span class="reading-item-name"><span class="reading-item-title"></span></span><span class="reading-item-desc"></span></span><span class="reading-item-chevron" aria-hidden="true">›</span>';
  item.querySelector('.reading-item-title').textContent = d.name;
  item.querySelector('.reading-item-desc').textContent = d.description;
  item.addEventListener('click', () => showStoryPop(item, d));
  head.append(item, storySaveButton(d)); // its bookmark (2026-11-22), left of the › as Read is
  entry.append(head);
  return entry;
}

// Which stories go with a topic (or a group or category, their words pooled): those using at least
// READING_MIN_MATCH of its words, not counting very common ones, which would tie every story to
// every topic (READING_COMMON). Most matched words first, then by title (the user's call, 2026-10-08;
// it was the easier level). Automatic for now;
// stories could be tagged by hand later if this picks oddly.
const READING_MIN_MATCH = 2;
export const READING_COMMON = new Set(('ไป มา มี เป็น อยู่ ได้ ให้ ทำ ของ ที่ ไม่ ใน กับ และ แต่ แล้ว จะ ก็ นะ ครับ ค่ะ คะ จ้ะ '
  + 'ฉัน ผม เรา เขา คุณ นี่ นี้ คือ ว่า มาก ดี ไหม เลย ยัง ด้วย กัน ตอน').split(' '));

// Only Stories' choices come here (2026-11-22): a word topic, group or category, or a story list (whose
// stories are its own). One of your word lists had a stricter rule (READING_LIST_SHARE, 2026-10-20: a
// quarter of a story's words in the list) and a phrase list its own (a story with any of its phrases),
// while Words' and Phrases' Read showed them; they went with it.
function storiesFor(scope) {
  const words = new Set(scope.cards.map((c) => c.thai).filter((w) => !READING_COMMON.has(w)));
  const found = [];
  for (const d of state.decks) {
    if (!d.passage) continue;
    const own = [...new Set(d.cards.map((c) => c.thai))].filter((w) => !READING_COMMON.has(w));
    const hits = own.filter((w) => words.has(w));
    if (hits.length >= READING_MIN_MATCH) found.push({ d, hits });
  }
  return found.sort((a, b) => b.hits.length - a.hits.length || a.d.name.localeCompare(b.d.name));
}

// A story opened from elsewhere: a word's In stories (its name), or a word search's hit only in a
// story; `word` is lit in it. Over the page you're on, in the dialog (‹ back to the word).
export function openReading(id, word = null) {
  const d = storyById(id);
  if (d) showStoryPop(null, d, { word });
}

// A story's own dialog (2026-11-22, the user's call: "stories should have a popup modal / page, like
// words, phrases - rather than expanding in-place. it should have a back icon"): in the word dialog's
// frame, so a word tapped in it opens over it, with ‹ back to the story (scrolled where it was; a
// Read paused by the word lit where it stopped). Its title in the head; then its description, Read
// and its bookmark, the Show toggles, and its lines (renderReader). Closing it ends a Read, as closing
// a story in the list did; opening another by hand ends one too. (Read all, till 2026-11-22, opened
// each story in turn in it, in place of the last.)
// markNew (2026-11-29, from Stories from your words): its words you haven't said you know are lit, worked
// out each time it's drawn, so after a word's "I know this word" and ‹ back, that word isn't.
export function showStoryPop(anchor, d, { word = null, markNew = false } = {}) {
  if (!popReturning && storyRunOn() && runStoryId() !== d.id) stopReadStories();
  popFrom(anchor);
  els.wordModalTr.textContent = '';
  els.wordModalEn.textContent = d.name;
  popEnter(() => showStoryPop(anchor, d, { markNew }), { home: true, id: `story ${d.id}` });
  state.readingId = d.id;
  loadWordTimings();
  renderReader(d);
  watchStoryEnd(d.id);
  els.readingRead.hidden = false;
  const fresh = storyNewButton(d);
  els.storyActions.replaceChildren(els.readingRead, ...(fresh ? [fresh] : []), storySaveButton(d));
  // No Listen and Build buttons here (2026-12-21, the user's call: "user can navigate fine with submenu"; they were
  // under Read from 2026-12-01). Read | Listen | Build over the page does it; Home's Try next still opens one story's.
  els.reader.hidden = false;
  // Its lines alone: no description since 2027-01-02 (the user's call; the lists of stories still have it), and the
  // buttons are over what scrolls (.story-top).
  els.wordModalBody.replaceChildren(els.reader);
  els.wordModal.classList.add('story');
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  markStoryButtons();
  const run = state.storyReading;
  if (run.paused && runStoryId() === d.id) {
    if (run.paused.line >= 0) els.readerLines.querySelectorAll('.reader-line')[run.paused.line]?.classList.add('now-playing');
    else els.wordModalEn.classList.add('now-playing');
  }
  if (markNew) {
    const known = knownMap();
    const look = knownLook();
    storyWordsOf(d); // its own cards (storyKnows)
    els.readerLines.querySelectorAll('.rw').forEach((w) => w.classList.toggle('rw-new', !storyKnows(d, w.textContent, known, look)));
  }
  if (word) {
    const spans = [...els.readerLines.querySelectorAll('.rw')].filter((w) => w.textContent === word);
    spans[0]?.scrollIntoView({ block: 'center' });
    spans.forEach((w) => w.classList.add('found'));
    setTimeout(() => spans.forEach((w) => w.classList.remove('found')), 2500);
  }
  els.wordModalClose.focus({ preventScroll: true });
}

// Beside Read: the story's words you haven't marked known, as a list for now on Words' List, in the story's order, to put into
// a list, hear or learn (2027-01-01, the user's request: "in a temporary list, a bit like some of those that open from the home
// page"). Counted each time the story's drawn, so a word marked known from it has gone. None when you know them all.
function storyNewButton(d) {
  const [known, look] = [knownMap(), knownLook()];
  const fresh = storyWordsOf(d).filter((w) => !storyKnows(d, w, known, look));
  if (!fresh.length) return null;
  const b = popEl('button', 'ghost story-new');
  b.type = 'button';
  b.title = 'The words in it you haven’t marked known, as a list';
  b.append(lineIcon('page-icon list-action-icon', '0 0 24 24', PAGE_ICONS.topics), popEl('span', '', plural(fresh.length, 'new word')));
  b.addEventListener('click', () => {
    const down = els.wordModalBody.scrollTop;
    const again = () => { showStoryPop(null, d); els.wordModalBody.scrollTop = down; }; // the list's ‹
    hideWordPop();
    openTrySet('story-new', `New in “${d.name}”`, [...new Set(fresh.map((w) => cardKey(storyNewCard(d, w))))], 'words', 'wordlist', again);
  });
  return b;
}

// Whether the dialog shows a story (its reader), and the story a Read is on.
export const storyShown = () => !!wordPop && els.wordModalBody.contains(els.reader);
export function runStoryId() {
  const run = state.storyReading;
  const at = run.active ? run.at : run.paused;
  return at ? at.ids[at.idx] : null;
}

function renderReader(topic) {
  const own = new Map(topic.cards.map((c) => [c.thai, c]));
  els.readerLines.replaceChildren(...topic.passage.map((line) => {
    const row = document.createElement('div');
    row.className = 'reader-line';
    // ▶ the whole sentence: a speaker like the rows' (lit while it plays; pressed again, it stops).
    const sentence = sentenceText(line.th);
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'row-speak reader-play';
    play.dataset.say = sentence;
    play.title = 'Play the sentence';
    play.setAttribute('aria-label', play.title);
    play.append(speakerIcon());
    play.addEventListener('click', () => {
      if (state.storyReading.active) { // a line's speaker during Read stops it
        stopReadStories();
        return;
      }
      speakerPress(play, sentence);
    });
    const th = document.createElement('p');
    th.className = 'reader-th';
    row.dataset.say = sentence;
    const tr = [];
    let at = 0; // how far through the sentence as said: each word's place in it (c0–c1, lightSpokenWord)
    line.th.split(' ').forEach((chunk, i) => {
      if (i) th.append(' ');
      chunk.split('|').forEach((tok, j) => {
        // Between the words of a run (Thai writes none): a space that "Spaces between words" shows.
        if (j) th.append(Object.assign(document.createElement('span'), { className: 'rw-gap', textContent: ' ' }));
        const label = tok.endsWith(':');
        const w = (label ? tok.slice(0, -1) : tok).replace(/_/g, ' '); // _ is a space inside a word (จริง_ๆ)
        const card = lineCard(line, w, own);
        const c = label ? -1 : sentence.indexOf(w, at);
        if (c >= 0) at = c + w.length;
        if (card) {
          const span = document.createElement('span');
          span.className = 'rw' + (label ? ' rw-label' : '');
          span.textContent = w;
          if (c >= 0) Object.assign(span.dataset, { c0: c, c1: c + w.length });
          span.tabIndex = 0;
          span.setAttribute('role', 'button');
          const pick = (e) => {
            e.stopPropagation();
            e.preventDefault();
            showWordPop(span, card);
          };
          span.addEventListener('click', pick);
          span.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') pick(e); });
          th.append(span);
          // A ๆ on its own (มาก ๆ, in 15 lines; most write มาก_ๆ, one word) says the word before it
          // again, not its own name (mái yá-mók) (2026-10-21).
          tr.push((w === 'ๆ' && tr.length ? tr[tr.length - 1] : card.translit) + (label ? ':' : ''));
        } else {
          th.append(w);
          if (w) tr.push(w + (label ? ':' : ''));
        }
        if (label) th.append(':');
      });
    });
    const body = document.createElement('div');
    body.className = 'reader-body';
    const trEl = Object.assign(document.createElement('p'), { className: 'reader-tr', textContent: tr.join(' ') });
    const enEl = Object.assign(document.createElement('p'), { className: 'reader-en', textContent: line.en });
    body.append(th, trEl, enEl);
    row.append(play, body);
    return row;
  }));
  applyReaderToggles();
}

// A story's Read (2026-10-12, the user's request), in its dialog: its English title said, then read
// line by line, the line being read lit and kept in view. It shows ❚❚ Pause; pressed again, or when a
// word's dialog opens, it pauses (the user's requests, same day): it shows ▶ Paused, the line stays
// lit, and pressing it carries on from that line (or the title). Leaving the page, changing topic,
// opening or closing a story by hand, or pressing a line's speaker stops it. Read all (the same day,
// on the bar: each story in the list in turn) went on 2026-11-22 (the user's call, with the search),
// so a run is one story (`ids` keeps its shape).
const STORY_LINE_PAUSE = 600;  // ms between lines
const STORY_PAUSE = 1500;      // and before it starts again (Loop)

export const storyRunOn = () => state.storyReading.active || !!state.storyReading.paused;

// Starts a run from `btn`, or carries on a paused one (`from`: { ids, idx, line }; line -1 is the title).
export async function readStories(btn, from = null) {
  if (mutedNotice()) return;
  const ids = from?.ids ?? (state.readingId ? [state.readingId] : []);
  if (!ids.length) return;
  const run = state.storyReading;
  run.all = from ? (from.all ?? run.all) : false; // a story list's Read all (storyListActions)
  run.paused = null;
  run.active = true;
  run.btn = btn;
  run.at = { ids, idx: from ? from.idx : Math.max(0, ids.indexOf(state.readingId)), line: from ? from.line : -1 };
  const token = ++run.token;
  markStoryButtons();
  try {
    let idx = from ? from.idx : Math.max(0, ids.indexOf(state.readingId));
    let line = from ? from.line : -1;
    for (;;) {
      for (; idx < ids.length; idx++, line = -1) {
        if (token !== run.token) return;
        const id = ids[idx];
        run.at = { ids, idx, line };
        // The story in the dialog, in place of the one before (no ‹ to it), or the dialog opened on it.
        if (state.readingId !== id || !storyShown()) {
          popInPlace(() => showStoryPop(null, storyById(id)));
        }
        // Its title first, in English (the user's request, 2026-10-12), the title lit meanwhile.
        // Settings → Stories → Say the title turns it off.
        if (line < 0 && getSettings().readStoryTitles !== false) {
          run.at = { ids, idx, line: -1 };
          els.wordModalEn.classList.add('now-playing');
          await speakAndWait(storyById(id).name, 'en');
          if (token !== run.token) return; // paused, it stays lit
          els.wordModalEn.classList.remove('now-playing');
          await wait(STORY_LINE_PAUSE);
        }
        const rows = [...els.readerLines.querySelectorAll('.reader-line')];
        for (let i = Math.max(0, line); i < rows.length; i++) {
          if (token !== run.token) return;
          run.at = { ids, idx, line: i };
          els.readerLines.querySelectorAll('.now-playing').forEach((r) => r.classList.remove('now-playing'));
          rows[i].classList.add('now-playing');
          rows[i].scrollIntoView({ block: 'nearest', behavior: SCROLL_BEHAVIOR() });
          await speakAndWait(rows[i].querySelector('.reader-play').dataset.say, 'th');
          if (token !== run.token) return;
          if (i === rows.length - 1) markStoryRead(id); // read to its end (Progress)
          await wait(STORY_LINE_PAUSE);
        }
      }
      // Settings → Stories → Loop (the user's request, 2026-10-12): the story from the start again.
      if (token !== run.token || getSettings().readStoriesLoop === false) break;
      await wait(STORY_PAUSE);
      idx = 0;
      line = -1;
    }
  } finally {
    if (token === run.token) stopReadStories();
  }
}

// Pausing (its button, or a word's dialog): the run stops where it is, its line (or title) stays lit,
// and its button carries on from there.
export function pauseReadStories() {
  const run = state.storyReading;
  if (!run.active) return;
  run.paused = { btn: run.btn, all: run.all, ...run.at };
  run.active = false;
  run.token++; // the run waiting on the sentence bails out
  stopAudio();
  markStoryButtons();
}

export function stopReadStories() {
  const run = state.storyReading;
  run.active = false;
  run.paused = null;
  run.token++; // a run still waiting bails out
  stopAudio();
  els.readerLines.querySelectorAll('.now-playing').forEach((r) => r.classList.remove('now-playing'));
  els.wordModalEn.classList.remove('now-playing');
  run.btn = null;
  run.at = null;
  run.all = false;
  markStoryButtons();
}

// Read: ❚❚ Pause while it runs on the story shown, ▶ Paused while paused there, else Read.
function markStoryButtons() {
  const run = state.storyReading;
  const here = !!state.readingId && runStoryId() === state.readingId;
  const [b, playing, paused] = [els.readingRead, run.active && here, !!run.paused && here];
  b.classList.toggle('playing', playing);
  b.classList.toggle('paused', paused);
  if (playing) b.textContent = '❚❚ Pause';
  else if (paused) b.textContent = '▶ Paused';
  else b.replaceChildren(speakerIcon(), 'Read');
  b.title = paused ? 'Paused: press to carry on' : playing ? 'Pause' : 'Play the story, line by line';
  paintStoryReadAll();
}

// A toggle pressed part-way down a story, as they can be since they stay put (2027-01-02): every line above grows or
// shrinks, so the first whole line in view is held where it is. By hand, not left to the browser's scroll anchoring
// (off here, styles.css), which Safari hasn't always had.
export function keepStoryPlace(change) {
  const body = els.wordModalBody;
  const top = body.getBoundingClientRect().top;
  const at = (row) => row.getBoundingClientRect().top;
  const line = [...els.readerLines.children].find((row) => at(row) >= top - 1) || els.readerLines.lastElementChild;
  const was = line && at(line);
  change();
  if (line) body.scrollTop += at(line) - was;
}

// Transliteration and English under each line, and spaces between the Thai words: off to start (the
// point is to read the script as written), and remembered (prefs).
export function applyReaderToggles() {
  const prefs = getPreferences();
  const tr = !!prefs.readerTranslit;
  const en = !!prefs.readerEnglish;
  const sp = !!prefs.readerSpaces;
  els.reader.classList.toggle('show-tr', tr);
  els.reader.classList.toggle('show-en', en);
  els.reader.classList.toggle('show-spaces', sp);
  els.readerTranslit.setAttribute('aria-pressed', String(tr));
  els.readerEnglish.setAttribute('aria-pressed', String(en));
  els.readerSpaces.setAttribute('aria-pressed', String(sp));
}
