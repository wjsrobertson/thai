// Shared pieces with no page of their own: buttons' icons, the toast, the confirm dialog, notes' tappable
// Thai, swipes' and long presses' clicks, the touch keyboard, small helpers.
import { speakAndWait, stopAudio } from './audio.js';
import { fitCardText } from './cards.js';
import { clfData } from './classifiers.js';
import { cardKey } from './data.js';
import { askListName, kindNoun, listById, openListChooser } from './lists.js';
import { listKindsOf, ofSetTarget, ofTarget } from './one-by-one.js';
import { els, state } from './state.js';
import { renderReadingList } from './stories.js';
import { storyListById } from './story-lists.js';
import { renderVocab } from './vocab.js';
import { renderWordlist } from './wordlist.js';

// Smooth scrolling, unless the device asks for reduced motion (2026-10-13), or the E-ink theme's on
// (2026-12-03: on e-ink each frame of a move is a refresh that leaves a ghost; docs/eink-theme.md).
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
export const EINK = () => document.documentElement.dataset.theme === 'eink';
export const STILL = () => REDUCED_MOTION.matches || EINK();
export const SCROLL_BEHAVIOR = () => (STILL() ? 'auto' : 'smooth');

// iOS Safari applies :active (the pressed tint, styles.css) only on pages with a touchstart listener.
document.addEventListener('touchstart', () => {}, { passive: true });

// ---------- Settings' buttons: an icon each (2026-12-03, the user: "all buttons of that sort in
// settings should have an icon and be tidy") ----------
// A button names its icon in data-icon; decorateButtons puts the icon in front and its words in a
// span, which buttonLabel changes later (so a new label keeps the icon, or swaps it).
const BUTTON_ICONS = {
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  trash: 'M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6',
  stop: 'M6 6h12v12H6z',
  refresh: 'M23 4v6h-6M20.49 15a9 9 0 1 1-2.12-9.36L23 10',
  restart: 'M18.36 6.64a9 9 0 1 1-12.73 0M12 2v10',
  reset: 'M1 4v6h6M3.51 15a9 9 0 1 0 2.13-9.36L1 10',
  install: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 6v8M9 11l3 3 3-3M11 18h2',
  undo: 'M3 7v6h6M21 17a9 9 0 0 0-15-6.7L3 13',
  sync: 'M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
};
function buttonIcon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'page-icon btn-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', BUTTON_ICONS[name] || '');
  svg.append(path);
  return svg;
}
export function decorateButtons(root = document) {
  for (const b of root.querySelectorAll('button[data-icon]')) {
    if (b.querySelector('.btn-label')) continue;
    const label = Object.assign(document.createElement('span'), { className: 'btn-label', textContent: b.textContent.trim() });
    b.replaceChildren(buttonIcon(b.dataset.icon), label);
  }
}
export function buttonLabel(b, text, icon = null) {
  if (!b.querySelector('.btn-label')) decorateButtons(b.parentElement || document);
  const label = b.querySelector('.btn-label');
  if (label) label.textContent = text;
  else b.textContent = text;
  if (icon && icon !== b.dataset.icon) {
    b.dataset.icon = icon;
    b.querySelector('.btn-icon')?.replaceWith(buttonIcon(icon));
  }
}

export function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// On a phone the card takes the height the page leaves it: from under the controls down to the tab
// bar, less what's under the card (Recognition's answers, the ‹ › buttons, Recall's grades), so the
// whole page fits the screen at any text size (2026-10-12, the user's choice). It was a share of
// the screen's height, growing with the text size: at Larger and Largest the buttons went under the
// tab bar, and on an iPhone SE in Safari even at Default. The text then fits the card (fitText,
// fitBack). Below CARD_MIN_H the page scrolls instead.
// Whether the phone's layout is showing: Settings → Display → Layout (2026-12-05, the user's request),
// Auto being the width, as mobile.css's <link media>. A 'change' when either moves (applyLayout).
const PHONE_WIDTH = matchMedia('(max-width: 600px)');
let layoutPref = 'auto';
export const setLayoutPref = (mode) => { layoutPref = mode; };
export const PHONE_LAYOUT = new (class extends EventTarget {
  get matches() { return layoutPref === 'auto' ? PHONE_WIDTH.matches : layoutPref === 'mobile'; }
})();
PHONE_WIDTH.addEventListener('change', () => { if (layoutPref === 'auto') PHONE_LAYOUT.dispatchEvent(new Event('change')); });

export function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

// On touch screens, don't auto-focus a modal's search box: on iOS, focusing an input inside a
// fixed-position sheet shifts the page underneath, after which the sheet can stop scrolling.
export const TOUCH_SCREEN = window.matchMedia('(pointer: coarse)').matches;

// While a field has a touch screen's keyboard up, the phone's tab bar goes, as an app's does under its keyboard (html.kb, mobile.css). iOS keeps the bar
// at the foot of the page's full height, which the keyboard doesn't shrink, so the Dictionary's
// results scrolled with the keyboard up showed it halfway up the screen (the user's screenshot,
// 2026-10-19). What's sized to the bar (sizeCards, sizeWritePad) keeps its size meanwhile, and
// the cards fit again when it's back.
// Up is the keyboard taking its room, not just the focus (2026-12-16; the focus alone till then): Firefox's phone-sized
// window has a touch screen and no keyboard, so a search there hid the bar and its ✕, which keeps the focus, left it
// hidden (the user's report). So would a phone with a keyboard attached, or Android's put away by Back.
const KEYBOARD_FIELDS = 'input[type=text], input[type=search], input[type=number], textarea';
const KEYBOARD_MIN_H = 150; // less than any phone's, more than a browser's own bars coming and going
export let keyboardField = null; // the field with the focus, on a touch screen
let keyboardFrom = 0;     // the page's height when it came, for a browser that shrinks the page itself
function keyboardShows() {
  const vv = window.visualViewport;
  if (!vv) return true; // no telling: by the focus
  return Math.max(keyboardFrom, document.documentElement.clientHeight) - vv.height * vv.scale > KEYBOARD_MIN_H; // × scale: a pinch zoom isn't one
}
// On the focus coming or going, and on the visible part changing size (the keyboard, a moment after the focus).
export function syncKeyboardUp(to) {
  const field = TOUCH_SCREEN && to?.matches?.(KEYBOARD_FIELDS) ? to : null;
  if (field && !keyboardField) keyboardFrom = document.documentElement.clientHeight;
  keyboardField = field;
  // Type's box and a dialog's are held still instead (holdStill), laid out for the keyboard from the focus.
  const held = field === els.typeBox || field === els.confirmInput || field === els.tyBox;
  const up = !!field && (held || keyboardShows());
  const closes = up && !held;
  document[closes ? 'addEventListener' : 'removeEventListener']('touchstart', dragStart, { passive: true });
  document[closes ? 'addEventListener' : 'removeEventListener']('touchmove', dragClosesKeyboard, { passive: false });
  if (up === document.documentElement.classList.contains('kb')) return;
  document.documentElement.classList.toggle('kb', up);
  if (!up) fitCardText();
}

// With any other field's keyboard up (the Dictionary's search, Settings' and the picker's, Read's
// and a list's, Settings' numbers), iOS let the page, or the sheet over it, be dragged about under
// the keyboard (the user's report, 2026-10-21). So a drag moves nothing, and once it's more than a
// tap's wobble it closes the keyboard, as an app's search does; the next drag scrolls. One on the
// field itself is left alone (it moves the caret). The listeners are there only while it's up
// (syncKeyboardUp), so they don't slow scrolling otherwise.
let dragFrom = null;
function dragStart(e) {
  const t = e.touches[0];
  dragFrom = t ? { x: t.clientX, y: t.clientY } : null;
}
function dragClosesKeyboard(e) {
  const field = document.activeElement;
  const t = e.touches[0];
  if (!t || e.target === field) return;
  if (e.cancelable) e.preventDefault();
  if (!dragFrom || Math.hypot(t.clientX - dragFrom.x, t.clientY - dragFrom.y) < 8) return;
  // The rest of this drag moves nothing either (these listeners go with the focus; without that it
  // scrolled the rest of the way, the probe).
  document.addEventListener('touchmove', holdTillLifted, { passive: false });
  document.addEventListener('touchend', lifted);
  document.addEventListener('touchcancel', lifted);
  field.blur();
}
function holdTillLifted(e) {
  if (e.cancelable) e.preventDefault();
}
function lifted(e) {
  if (e.touches.length) return;
  document.removeEventListener('touchmove', holdTillLifted, { passive: false });
  document.removeEventListener('touchend', lifted);
  document.removeEventListener('touchcancel', lifted);
}

// While a modal is open the page behind it is locked (html.modal-open), so scrolls stay in the sheet.
export function setModalOpen(open) {
  document.documentElement.classList.toggle('modal-open', open);
}

// `addTo`: a list's id, for its Add words (openAddWords); with `stories`, a story list's (Add stories,
// 2026-11-27).
export const addToName = () => ((state.addToStories ? storyListById(state.addTo) : listById(state.addTo))?.name || '');
export const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---------- Learn mode ----------

// Deterministic 32-bit hash (FNV-1a variant).
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Mulberry32 — seeded PRNG.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sets el's text, drawing each → as the SVG arrow (.arrow-icon), since the → glyph sits low in
// some fonts. `caps` centres the arrow on capitals (EN→TH) rather than lowercase letters.
export function textWithArrows(el, text, { caps = false } = {}) {
  el.replaceChildren();
  appendWithArrows(el, text, caps);
  return el;
}

function appendWithArrows(el, text, caps = false) {
  text.split(/\s*→\s*/).forEach((part, i) => {
    if (i) el.append(lineIcon('arrow-icon' + (caps ? ' caps' : ''), '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4', 'to'));
    el.append(part);
  });
}

// Thai in notes and topic paragraphs is tap-to-play (2026-10-08): the 576 notes with an example
// like ยิ่งเร็วยิ่งดี = the sooner the better could be read but not heard. A run of Thai words is
// playable if it has a consonant, doesn't start with a vowel or tone mark (a spelling note's –ือ),
// and isn't a list of letters (ด ต ถ ท ธ …). tools/gen_audio.py records the same runs, keyed
// under 'th' like a card's Thai; keep playableThai() and its playable_thai() in step.
const THAI_RUN = /([\u0E01-\u0E5B]+(?:[ \u00A0]+[\u0E01-\u0E5B]+)*)/;

function playableThai(run) {
  if (!/[\u0E01-\u0E2E]/.test(run) || /^[\u0E30-\u0E3A\u0E45-\u0E4E]/.test(run)) return false;
  const words = run.split(/[ \u00A0]+/);
  return !(words.length >= 3 && words.every((w) => w.length <= 2));
}

// Fills el with text whose playable Thai runs are tap targets (.say); → is drawn as the arrow.
// A card's note on its back; a classifier's on Classifiers' Flashcards is its first three examples
// (ครูสามคน three teachers · …), as the Alphabet's letter has its picture.
export function cardNote(c) {
  if (state.section === 'classifiers' && clfData) {
    const k = clfData.classifiers.find((x) => x.card === cardKey(c));
    if (k) return k.nouns.slice(0, 3).map((n) => `${n.phrase} ${n.phraseEnglish}`).join(' · ');
  }
  // A Thai Script deck's note is for its lesson, in Tones or the Alphabet. Elsewhere, a list say, whose card is the
  // first topic's with the word, it's the note of an ordinary topic, or none (2026-12-24, the user's call, of เข้า: "Is
  // there a reason for the compare note?"). It hid 24 useful ones: ไม่'s "Goes before the verb or adjective".
  // Nor one about the sounds its topic is on (`noteHere`), but in that topic: การ's "Doesn't rhyme with กัน" was in every list
  // with it, over "การ + verb = noun" (2027-01-02, the user: "why is there a note about rhyme?").
  if (c.note && !['tones', 'alphabet'].includes(state.section)) {
    const e = state.cardIndex.get(cardKey(c));
    if (e?.lessonNotes?.has(c.note) && e.lessonNotes.get(c.note) !== state.currentDeckId) return e.note || '';
  }
  return c.note || '';
}

export function noteText(el, text) {
  el.replaceChildren();
  appendNoteText(el, text);
  return el;
}

export function appendNoteText(el, text) {
  text.split(THAI_RUN).forEach((part, i) => {
    if (!part) return;
    if (i % 2 === 0 || !playableThai(part)) {
      appendWithArrows(el, part);
      return;
    }
    el.append(sayWord(part));
  });
}

// A word in a line of text that plays at a tap: Thai, or an origin's in another language (`name`).
export function sayWord(part, lang = 'th', name = '') {
  const say = document.createElement('span');
  say.className = 'say';
  say.textContent = part;
  say.tabIndex = 0;
  say.setAttribute('role', 'button');
  say.title = `Play ${part}${name && ` in ${name}`}`;
  if (lang !== 'th') say.lang = lang === 'zh' ? 'zh-Hant' : lang;
  const play = (e) => {
    e.stopPropagation(); // not a card flip
    e.preventDefault();
    stopAudio();
    say.classList.add('playing');
    speakAndWait(part, lang).finally(() => say.classList.remove('playing'));
  };
  say.addEventListener('click', play);
  say.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') play(e); });
  return say;
}

// A line icon: an SVG path stroked in the text colour (styled by `cls`). With a `label` screen
// readers read it; without, they skip it.
export function lineIcon(cls, viewBox, d, label = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('viewBox', viewBox);
  if (label) {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
  } else {
    svg.setAttribute('aria-hidden', 'true');
  }
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

// The "spell it aloud" icon: ก with sound waves (the card back has the same markup in index.html).
export function spellIcon() {
  const icon = document.createElement('span');
  icon.className = 'spell-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.append('ก', lineIcon('spell-waves', '0 0 10 24', 'M2 9.5a3.5 3.5 0 0 1 0 5M5 6.5a7.5 7.5 0 0 1 0 11'));
  return icon;
}

// The "add to Review" icon: Home's 🔁 as a line icon, so it matches the muted controls around it.
// The play-sound icon: a speaker in the text colour, like the app's other line icons (the 🔊 emoji
// it replaced, 2026-10-08, came in each device's own colours: blue on some). Its two sound waves
// are separate paths, so they can pulse while the word plays (markSpeakers); a cross takes their
// place when muted (applyMute). index.html has the same SVG inline.
const SPEAKER_PATHS = ['M11 5 6 9H3v6h3l5 4z', 'M15.5 8.5a5 5 0 0 1 0 7', 'M18.5 5.5a9.5 9.5 0 0 1 0 13', 'M16 9l6 6M22 9l-6 6'];

// Read all's icon in a list's or a Stories topic's buttons: the speaker the bar's Read all has (two
// waves; it had one, drawn apart, till the user spotted it, 2026-11-27), sized as its neighbours'.
export function readAllIcon() {
  const svg = speakerIcon();
  svg.classList.add('list-action-icon');
  return svg;
}

export function speakerIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'speaker-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  SPEAKER_PATHS.forEach((d, i) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    if (i) path.setAttribute('class', i < 3 ? `wave wave${i}` : 'mute-x');
    svg.append(path);
  });
  return svg;
}
// The pages' line icons: the phone's tab bar, the home cards and the topic button (a topic: Topics'
// list; a category or Everything: a folder; one of your lists: a bookmark). index.html has the same paths inline.
export const PAGE_ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  topics: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  flashcards: 'M5 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM7 3h12a2 2 0 0 1 2 2v12',
  reading: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  dictionary: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
  group: 'M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z',
  alphabet: 'M7 20V10a5 5 0 0 1 10 0v10M7 11.5c-1.4-.2-2.3-1.2-2-2.6',
  tones: 'M3 20h18M4 15c4 2.5 7 1.5 9-2s4-7 7-8', // a rising pitch curve on a line: More's Tones row (2026-12-14)
  grammar: 'M3 8.5h6v7H3zM15 8.5h6v7h-6zM9 12h6', // two blocks joined: Grammar (2026-12-16)
  mylist: 'M6 3h12v18l-6-4.5L6 21z', // a bookmark: one of your lists (2026-10-20)
  phrases: 'M20.5 11.5a8.5 8.5 0 0 1-12.75 7.36L3.5 20.5l.5-6.1A8.5 8.5 0 1 1 20.5 11.5zM8.5 10h7M8.5 13.5h4.5', // a speech bubble: Phrases (2026-11-22)
  classifiers: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6M14 17h6',
  typing: 'M4.5 6h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6 14h.01M18 14h.01M9 14h6', // More's Typing row (2026-12-10) // three boxes and a +, as More's row (2026-11-29)
};
// Adding to a list: a bookmark (2026-11-22, the user's call: the story bookmark "for letter/words/
// phrases too, everything instead of the (=) icon which looks more like reload"; it was Home's 🔁 as
// two arrows). `filled` when the word's in the list (it was a ✓), as a saved story's is.
// The vocabulary panel's buttons each have an icon (2026-11-28, the user's call: "all buttons should have
// icons here too"): go through again (an arrow round, with a cross for the ones you didn't know),
// Select into list and Add all to list the bookmark, as those buttons have elsewhere in the app (the
// user's call, the same day: a card stack and a bookmark-plus at first), take off the page (a circled
// minus), stop (a square), and the row's Start / Continue (play) or See (an eye).
const VOCAB_ICONS = {
  unknown: 'M3 12a9 9 0 1 0 2.64-6.36L3 8.3M3 3v5.3h5.3M9.8 9.8l4.4 4.4M14.2 9.8l-4.4 4.4',
  all: 'M3 12a9 9 0 1 0 2.64-6.36L3 8.3M3 3v5.3h5.3',
  sort: PAGE_ICONS.mylist,
  addAll: PAGE_ICONS.mylist,
  remove: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12h8',
  stop: 'M7 7h10v10H7z',
  play: 'M8 5v14l11-7z',
  see: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
};
export const vocabIcon = (name) => lineIcon(`review-icon vocab-icon${name === 'play' ? ' filled' : ''}`, '0 0 24 24', VOCAB_ICONS[name]); // play solid, as a media control's
export const reviewIcon = (filled = false) => lineIcon('review-icon' + (filled ? ' filled' : ''), '0 0 24 24', PAGE_ICONS.mylist);

// A toast: a short message at the bottom of the screen that fades out after `ms`. A new one
// replaces any still showing.
let toastTimer = null;
// With `action` ({ label, fn }), a button at its end (Change, 2026-10-20): it then stays at least
// TOAST_ACTION_MS, and while a finger, the mouse or focus is on it.
const TOAST_ACTION_MS = 5000;
let toastMs = 0;
export function toast(message, { ms = 2000, tone = '', action = null } = {}) {
  const el = els.toast;
  // A leading ✓ stands apart, centred beside the message, which can wrap to two lines (the user's
  // call, 2026-10-20: it sat at the start of the first line).
  const [, tick, text] = message.match(/^(✓\s+)?([\s\S]*)$/);
  const parts = [Object.assign(document.createElement('span'), { className: 'toast-msg', textContent: text })];
  if (tick) parts.unshift(Object.assign(document.createElement('span'), { className: 'toast-tick', textContent: '✓' }));
  if (action) {
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'toast-action', textContent: action.label });
    btn.addEventListener('click', () => {
      hideToast();
      action.fn();
    });
    parts.push(btn);
  }
  el.replaceChildren(...parts);
  el.className = 'toast' + (tone ? ` ${tone}` : '') + (action ? ' has-action' : '');
  el.hidden = false;
  void el.offsetWidth; // restart the fade-in
  el.classList.add('show');
  toastMs = action ? Math.max(ms, TOAST_ACTION_MS) : ms;
  timeToast();
}

function timeToast() {
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, toastMs);
}

export function hideToast() {
  clearTimeout(toastTimer);
  els.toast.classList.remove('show');
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 250); // after the fade-out
}

// Held: a toast with a button waits while it's touched, hovered or focused, then has its time again.
export function holdToast(held) {
  if (!els.toast.classList.contains('has-action') || !els.toast.classList.contains('show')) return;
  if (held) clearTimeout(toastTimer);
  else timeToast();
}

// A confirm dialog. Resolves true for the confirm button, false for Cancel, the backdrop or
// Escape. `message` can hold \n line breaks. `danger` (for what can't be undone) makes the
// confirm button red and starts focus on Cancel, so Enter doesn't confirm. With `setting` (a boolean setting, true = ask; listed under Settings →
// Wordlists, beside the buttons they confirm), it offers "Don't ask again", which turns the setting off when confirming; while
// it's off, it resolves true straight away without showing anything.
// With `input` ({ value, placeholder }), a text box under the message (a list's name, 2026-10-20),
// focused, Enter confirming; the caller reads els.confirmInput.
// With `change` ({ kind, text }), an add to your word or phrase list: Change beside the title opens the
// lists dialog (openListChooser) to pick another, which becomes your list of that kind (setTarget), and
// the dialog's title, message and button are made again by text() (the user's call, 2026-11-26: Add
// all's "Add to 'xxx'?" "should have the 'change' button to allow selecting a different list"). The
// caller works out what to add once confirmed, from the list then chosen. With ＋ New list too (the
// user's call, 2026-11-28: "I should have the option in the list selecter to create a new list"; it
// was left out till then): its name is asked in this same dialog (askListName), so this one steps
// aside (its promise kept, Don't ask again's tick too), then comes back with the new list chosen.
// alt: { label }, a second way on, beside OK (it resolves 'alt'); check: { label, checked }, a tick
// box of the dialog's own. With either, it resolves { choice: true | 'alt' | false, checked } (Load a
// backup, 2026-12-03); without, true or false as ever.
export function confirmDialog({ title, message = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false, input = null, change = null, alt = null, check = null }) {
  if (state.confirm) closeConfirm(false);
  const paint = (t) => {
    els.confirmTitle.textContent = t.title;
    els.confirmMessage.textContent = t.message || '';
    els.confirmMessage.hidden = !t.message;
    els.confirmOk.textContent = t.confirmLabel || 'OK';
  };
  const show = () => {
    els.confirmInput.hidden = !input;
    els.confirmInput.value = input?.value || '';
    els.confirmInput.placeholder = input?.placeholder || '';
    paint(change ? change.text() : { title, message, confirmLabel });
    els.confirmChange.hidden = !change;
    els.confirmChange.onclick = change && openChange;
    els.confirmOk.classList.toggle('danger', danger);
    els.confirmCancel.textContent = cancelLabel;
    els.confirmAlt.hidden = !alt;
    els.confirmAlt.textContent = alt?.label || '';
    els.confirmCheckRow.hidden = !check;
    els.confirmCheckLabel.textContent = check?.label || '';
    els.confirmModal.hidden = false;
    setModalOpen(true);
  };
  const newName = async () => { // this dialog aside while askListName has it
    const held = state.confirm;
    state.confirm = null;
    const name = await askListName('New list', '', 'Make list');
    state.confirm = held;
    show();
    if (!name) els.confirmChange.focus({ preventScroll: true });
    return name;
  };
  const openChange = () => openListChooser({
    title: `Add ${['stories', 'clf', 'letters'].includes(change.kind) ? listKindsOf(change.kind).many : kindNoun(change.kind)} to`, kind: listKindsOf(change.kind), current: ofTarget(change.kind)?.id, newName,
    pick: (id) => {
      ofSetTarget(change.kind, id);
      paint(change.text());
      if (state.view === 'wordlist') renderWordlist(); // the buttons under it name the list (Add all to …)
      else if (state.view === 'vocab') renderVocab();
      else if (state.view === 'reading') renderReadingList(); // Stories' Add all (2026-11-27)
      els.confirmChange.focus({ preventScroll: true });
    },
  });
  show();
  els.confirmCheck.checked = !!check?.checked;
  return new Promise((resolve) => {
    state.confirm = { resolve, rich: !!(alt || check), lastFocus: document.activeElement };
    (input ? els.confirmInput : danger ? els.confirmCancel : els.confirmOk).focus();
    if (input) els.confirmInput.select();
  });
}

export function closeConfirm(ok) {
  const c = state.confirm;
  if (!c) return;
  state.confirm = null;
  els.confirmModal.hidden = true;
  setModalOpen(!!document.querySelector('.modal:not([hidden])')); // another dialog may be under it
  c.lastFocus?.focus?.();
  c.resolve(c.rich ? { choice: ok, checked: els.confirmCheck.checked } : ok);
}

export const popEl = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });

// A press held LONG_PRESS_MS without moving calls fn, and the click its release would make is
// swallowed wherever it lands (the dialog fn opens may be under the finger by then). Right-click,
// and Android's long-press menu, call it too.
const LONG_PRESS_MS = 450;
let longPressHeld = false;   // fired, the finger not yet up
let swallowClickUntil = 0;
document.addEventListener('click', (e) => {
  if (longPressHeld || performance.now() < swallowClickUntil) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);
let pointerIsDown = false; // a finger (or button) down anywhere: practiceAnswered's guard
// Clicks in the next `ms` do nothing; `held`: nor do any until a finger that's down lifts.
export function swallowClicks(ms, { held = false } = {}) {
  swallowClickUntil = performance.now() + ms;
  if (held && pointerIsDown) longPressHeld = true;
}
document.addEventListener('pointerdown', () => { pointerIsDown = true; }, true);
for (const type of ['pointerup', 'pointercancel']) {
  document.addEventListener(type, () => {
    pointerIsDown = false;
    if (!longPressHeld) return;
    longPressHeld = false;
    swallowClickUntil = performance.now() + 400;
  }, true);
}
export function onLongPress(el, fn) {
  let timer = null;
  let start = null;
  const stop = () => { clearTimeout(timer); timer = null; };
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    start = [e.clientX, e.clientY];
    timer = setTimeout(() => { timer = null; longPressHeld = true; fn(); }, LONG_PRESS_MS);
  });
  el.addEventListener('pointermove', (e) => {
    if (timer && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) stop();
  });
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!longPressHeld && !timer) fn();
  });
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------- Time (time.js; a spike, 2026-10-21: branch 2026-10-21-spike-time) ----------
// Explore: a clock, set by ‹ › (5 minutes) or by the band (on the hour), and the Thai for its time
// under it, the everyday way (an Everyday | Official switch went 2026-10-23, the user's call). The
// clock only shows the time: dragging its hands went 2026-10-25 (the user's call: only the band and
// ‹ › set it); a drag across it steps the time since 2026-11-28 (bindTimeSwipe, the user's pick). The band is the day's 24 hours in the six-hour clock's four quarters, the day's hours
// grey and the night's blue, with the count its Thai uses (บ่าย 1–3, เย็น 4–6, ทุ่ม 1–5); the
// clock's rim shows day and night for the half of the day it's in. A change says the time, whatever
// Cards' auto-play (its A): the user set it, so wants to hear it (the user's call, 2026-10-22; a tap
// on an hour was silent with auto-play off). Mute still silences it. It opens on the time now, to the
// 5 minutes.
const SVG_NS = 'http://www.w3.org/2000/svg';
export const svgEl = (tag, attrs = {}) => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const wrapIndex = (i, n) => ((i % n) + n) % n;
export const fmtCount = (n) => n.toLocaleString('en');
export const plural = (n, word) => `${fmtCount(n)} ${word}${n === 1 ? '' : 's'}`;

// ----- the page -----

export const pEl = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
