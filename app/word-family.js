// The word family web (2026-12-30, the user's request, from docs/feature-ideas.md and mockups/word-web.html; behind
// Settings → Update → Dev features): a page of the word dialog. The word in the middle, what it makes (or is made of)
// round it, a tap moving one to the middle; under it the whole family as a list, so nothing is only in the web.
import { cardKey, cardSay } from './data.js';
import { knownLook, loadVocabFreq, vocabFreq, VOCAB_ASIDE } from './known.js';
import { deckOfId } from './scopes.js';
import { els, state } from './state.js';
import { getSettings } from './store.js';
import { playButton } from './alphabet.js';
import { reviewButton } from './lists.js';
import { lineIcon, plural, popEl } from './ui.js';
import { compoundParts, loadCompounds } from './vocab-lists.js';
import { isPhraseCard, phraseWordList, popEnter, popFrom, popSay, showWordModal, showWordPop, wordPop } from './word-dialog.js';

// ---------- who's related ----------
let kids = null;   // card key -> the keys of the compounds it's in, the most used first
let ranks = null;  // Thai -> its place in Most used

const cardOf = (key) => state.cardIndex.get(key)?.card;
const byUse = (a, b) => (ranks.get(a.split('::')[0]) ?? 1e6) - (ranks.get(b.split('::')[0]) ?? 1e6) || a.length - b.length;
const partsOf = (key) => [...new Set(compoundParts[key] || [])].filter(cardOf);
const kidsOf = (key) => kids.get(key) || [];

function buildFamilies() {
  if (kids && ranks) return;
  ranks = new Map((vocabFreq?.words || []).map((w, i) => [w, i]));
  kids = new Map();
  for (const key of Object.keys(compoundParts)) {
    if (!cardOf(key)) continue;
    for (const p of partsOf(key)) (kids.get(p) || kids.set(p, []).get(p)).push(key);
  }
  for (const list of kids.values()) list.sort(byUse);
}
export const loadFamilies = () => Promise.all([loadCompounds(), loadVocabFreq()]).then(() => { if (compoundParts) buildFamilies(); });

// Its families' families: น่าสนใจ, from ใจ by way of สนใจ.
function furtherOf(key) {
  const seen = new Set([key, ...kidsOf(key)]);
  const todo = [...kidsOf(key)];
  const out = [];
  while (todo.length) {
    for (const k of kidsOf(todo.pop())) {
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(k);
      todo.push(k);
    }
  }
  return out.sort(byUse);
}

// Spelt with it, at one end, and not linked: compounds.json has a word only when every part has a card in the right
// sense, so รถเมล์ isn't under รถ. By spelling alone, so some are chance (สามารถ): listed as unchecked, never in the web.
const LEANS = /^[ะ-ฺ็-๎ๆ]/; // a vowel or mark that needs the letter before it: no word starts there
function unlinkedOf(key, further) {
  const thai = key.split('::')[0];
  if (thai.length < 2) return [];
  const linked = new Set([key, ...partsOf(key), ...kidsOf(key), ...further].map((k) => k.split('::')[0]));
  const out = [];
  for (const [k, { card, deckIds }] of state.cardIndex) {
    const t = card.thai;
    if (!t || t.length < thai.length + 2 || linked.has(t) || t.includes(' ') || card.words) continue;
    const starts = t.startsWith(thai) && !LEANS.test(t.slice(thai.length));
    const ends = t.endsWith(thai) && !/[เ-ไ]$/.test(t.slice(0, -thai.length));
    if (!starts && !ends) continue;
    const topics = deckIds.map(deckOfId).filter((d) => d && !d.passage);
    if (!topics.some((d) => !VOCAB_ASIDE.has(d.category) && d.category !== 'Slang & Swearing') || isPhraseCard(card)) continue;
    linked.add(t); // a spelling once
    out.push(k);
  }
  return out.sort(byUse);
}

// ---------- the way in, from a word's dialog ----------
// "In 80 words" or "Made of 2 words", which opens the web. None for a word with no family, or with Dev features off.
export function familySection(card) {
  if (!getSettings().devFeatures || card.alpha || card.time || !kids) return null;
  const key = cardKey(card);
  const n = kidsOf(key).length;
  const parts = partsOf(key).length;
  if (!n && !parts) return null;
  const box = popEl('div', 'pop-topics pop-family');
  const b = popEl('button', 'ctx-from');
  b.type = 'button';
  b.append(n ? `Makes ${plural(n, 'word')}` : `See what its ${parts === 1 ? 'part makes' : 'parts make'}`, lineIcon('arrow-icon', '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4'));
  b.addEventListener('click', () => showFamilyPop(key));
  box.append(popEl('div', 'tones-head', 'Word family'), b);
  return box;
}

// ---------- the web ----------
const RING = [[17, 13], [50, 9], [83, 13], [16, 50], [84, 50], [17, 87], [50, 91], [83, 87]];
const LOW = [[17, 72], [83, 72], [50, 76], [17, 92], [83, 92], [50, 94]];

// Where each word goes, in hundredths of the web: { key, x, y, to: which of them its line goes to, or none for the middle }.
function webPlaces(key, page) {
  const parts = partsOf(key);
  const made = kidsOf(key);
  const out = [];
  const size = !parts.length ? 8 : made.length || parts.length > 2 ? 6 : 2;
  let most = made.length;
  const some = (list) => list.slice(page * size, (page + 1) * size);
  if (size === 8) {
    some(made).forEach((k, i) => out.push({ key: k, x: RING[i][0], y: RING[i][1] }));
  } else if (size === 6) { // made of these, above; goes into those, below
    parts.forEach((k, i) => out.push({ key: k, x: parts.length === 1 ? 50 : parts.length === 2 ? 27 + 46 * i : 15 + 70 * i / (parts.length - 1), y: parts.length > 3 && i % 2 ? 9 : 20 }));
    some(made).forEach((k, i) => out.push({ key: k, x: LOW[i][0], y: LOW[i][1] }));
  } else { // a word that goes no further: its parts, each with two others it makes, so there's always a way on
    parts.forEach((p, i) => {
      const to = out.push({ key: p, x: 50, y: i ? 74 : 26 }) - 1;
      const others = kidsOf(p).filter((k) => k !== key && !parts.includes(k));
      most = Math.max(most, others.length);
      some(others).filter((k) => !out.some((o) => o.key === k)).forEach((k, m) => out.push({ key: k, x: m ? 81 : 19, y: i ? 91 : 9, to }));
    });
  }
  return { out, pages: Math.max(1, Math.ceil(most / size)) };
}

// A meaning in short, for a word in the web; the list and its dialog have the whole.
const brief = (en) => en.replace(/\s*\([^)]*\)/g, '').split(/\s*[;/,]\s/)[0].trim() || en;

// None off the edge or over another: each pushed clear, up or down, whichever is nearer. The middle stays. False if they
// don't fit at this height.
function settle(all, wide, high) {
  const clash = (a, c) => a.h + c.h - Math.abs(a.y - c.y) > 0.5 && Math.abs(a.x - c.x) < a.w + c.w;
  for (let turn = 0; turn < 200; turn++) {
    for (const a of all) {
      a.x = Math.min(wide - a.w, Math.max(a.w, a.x));
      a.y = Math.min(high - a.h, Math.max(a.h, a.y));
    }
    let moved = false;
    for (let i = 1; i < all.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = all[i];
        const c = all[j];
        if (!clash(a, c)) continue;
        moved = true;
        const by = (a.h + c.h - Math.abs(a.y - c.y)) * (a.y < c.y ? -1 : 1);
        if (j) { a.y += by / 2; c.y -= by / 2; } else a.y += by;
      }
    }
    if (!moved) return true;
  }
  return false;
}

function drawWeb(web, key, at, again = false) {
  const { out } = webPlaces(key, at.page);
  const look = knownLook();
  const known = (k) => look.card(cardOf(k)) === 1;
  const node = (k, middle) => {
    const c = cardOf(k);
    const b = popEl('button', 'wf-word' + (middle ? ' middle' : '') + (known(k) ? ' known' : ''));
    b.type = 'button';
    const th = popEl('span', 'wf-th', c.thai);
    th.lang = 'th';
    b.append(th, popEl('span', 'wf-en', (known(k) ? '✓ ' : '') + brief(c.english)));
    b.title = middle ? `Open ${c.thai}` : `${c.thai}'s family`;
    b.setAttribute('aria-label', `${c.thai}, ${c.english}${known(k) ? ', known' : ', new'}. ${middle ? 'Open the word' : 'Go to its family'}`);
    b.addEventListener('click', () => (middle ? showWordPop(null, c) : showFamilyPop(k, { say: true })));
    return b;
  };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const nodes = [node(key, true), ...out.map((o) => node(o.key))];
  web.replaceChildren(svg, ...nodes);
  const wide = web.clientWidth;
  const sizes = nodes.map((b) => [b.offsetWidth / 2 + 3, b.offsetHeight / 2 + 3]);
  // As tall as the dialog has room for, with the buttons under it; taller when its words need it, and it scrolls.
  const fs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 1;
  let high = Math.round(Math.max(320 * fs, Math.min(500, web.dataset.room)));
  let all;
  for (let tries = 0; tries < 16; tries++, high += 50) {
    all = [[50, 50], ...out.map((o) => [o.x, o.y])].map(([x, y], i) => ({ x: x * wide / 100, y: y * high / 100, w: sizes[i][0], h: sizes[i][1] }));
    if (settle(all, wide, high)) break;
  }
  web.style.height = `${high}px`;
  if (web.clientWidth !== wide && !again) return drawWeb(web, key, at, true); // that height brought a scroll bar
  all.forEach((p, i) => Object.assign(nodes[i].style, { left: `${p.x}px`, top: `${p.y}px` }));
  out.forEach((o, i) => {
    const from = all[i + 1];
    const to = all[o.to === undefined ? 0 : o.to + 1];
    const line = document.createElementNS(NS, 'line');
    for (const [k, v] of Object.entries({ x1: from.x, y1: from.y, x2: to.x, y2: to.y })) line.setAttribute(k, v);
    if (!known(o.key)) line.classList.add('new');
    svg.append(line);
  });
}

// A part of the list, 12 at a time: rows as the dialog's Word by word, each opening its word.
const LIST_STEP = 12;
function familyList(title, keys, note) {
  if (!keys.length) return null;
  const box = phraseWordList(keys.slice(0, LIST_STEP).map(cardOf), `${title} (${keys.length})`);
  if (note) box.querySelector('.tones-head').after(popEl('p', 'wf-note', note));
  let shown = LIST_STEP;
  const more = popEl('button', 'ghost ctx-more');
  more.type = 'button';
  const label = () => {
    more.hidden = shown >= keys.length;
    more.textContent = `Show ${Math.min(LIST_STEP, keys.length - shown)} more`;
  };
  more.addEventListener('click', () => {
    box.querySelector('.pw-list').append(...phraseWordList(keys.slice(shown, shown + LIST_STEP).map(cardOf)).querySelectorAll('.pw-row'));
    shown += LIST_STEP;
    label();
  });
  label();
  box.append(more);
  return box;
}

// Each word gone to is a page of the dialog, so ‹ walks back the way you came. A word opened from the web closes back to
// it (`home`); a close from the web goes to what the dialog was opened over, not back through the words walked.
export function showFamilyPop(key, { say = false, at = { page: 0 } } = {}) {
  const card = cardOf(key);
  if (!card || !kids) return;
  if (say) popSay(cardSay(card));
  popFrom(null);
  const made = kidsOf(key);
  const parts = partsOf(key);
  const further = furtherOf(key);
  const look = knownLook();
  const n = made.filter((k) => look.card(cardOf(k)) === 1).length;
  popEnter(() => showFamilyPop(key, { at }), { home: 'family' });
  for (const b of wordPop.back) if (b.home === 'family') b.home = false;
  els.wordModalTr.textContent = 'Word family';
  els.wordModalEn.textContent = made.length ? `${plural(made.length, 'word')} · ${made.length - n} new` : `${parts.map((k) => cardOf(k).thai).join(' + ')}`;
  const web = popEl('div', 'wf-web');
  const { pages } = webPlaces(key, 0);
  const next = popEl('button', 'ghost wf-next');
  next.type = 'button';
  next.hidden = pages < 2;
  const label = () => { next.textContent = `Next few (${at.page + 1} of ${pages})`; };
  next.addEventListener('click', () => {
    at.page = (at.page + 1) % pages;
    label();
    drawWeb(web, key, at);
  });
  label();
  // The middle word's Add and Play, beside Next few: it's a place to find new words (2026-12-30, the user's call).
  const foot = popEl('div', 'wf-foot');
  const acts = popEl('span', 'pw-actions');
  acts.append(reviewButton(key, card.thai), ...playButton(cardSay(card), `Play ${card.thai}`).children);
  foot.append(next, acts);
  els.wordModalBody.replaceChildren(web, foot, ...[
    familyList('Made of', parts),
    familyList('Makes', made, made.length > 1 ? 'The most used first.' : ''),
    familyList('Further on', further, 'Made from the words above.'),
    familyList('Not linked yet', unlinkedOf(key, further), `Spelt with ${card.thai}, but not checked: some are family, some are chance.`),
  ].filter(Boolean));
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  const panel = els.wordModal.querySelector('.modal-panel');
  const cs = getComputedStyle(els.wordModal);
  web.dataset.room = els.wordModal.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - panel.querySelector('.modal-head').offsetHeight - 80;
  drawWeb(web, key, at);
  let wide = web.clientWidth; // the phone turned, or the window resized
  const seen = new ResizeObserver(() => {
    if (!web.isConnected) return seen.disconnect();
    if (web.clientWidth && web.clientWidth !== wide) { wide = web.clientWidth; drawWeb(web, key, at); }
  });
  seen.observe(web);
  els.wordModalClose.focus({ preventScroll: true });
}
