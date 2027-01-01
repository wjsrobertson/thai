// The word family web (2026-12-30, the user's request, from docs/feature-ideas.md and mockups/word-web.html; in Dev
// features till 2026-12-31): a page of the word dialog, reached from a word's dialog, Vocabulary's Word families and Home. The word in the middle, what it makes (or is made of)
// round it, a tap moving one to the middle; under it the whole family as a list, so nothing is only in the web.
import { cardKey, cardSay } from './data.js';
import { knownLook, loadVocabFreq, vocabFreq, vocabWordCard } from './known.js';
import { inDictionary } from './dictionary.js';
import { DAY, els, state } from './state.js';
import { dayKey } from './review.js';
import { getPreferences, loadStore, saveStore, setPreferences } from './store.js';
import { playButton } from './alphabet.js';
import { reviewButton } from './lists.js';
import { wordSearch } from './search.js';
import { lineIcon, PHONE_LAYOUT, plural, popEl } from './ui.js';
import { renderVocab, vocabBar } from './vocab.js';
import { compoundParts, loadCompounds, partKnown } from './vocab-lists.js';
import { dotRoom, wordMap } from './word-map.js';
import { phraseWordList, popEnter, popFrom, popSay, showWordModal, showWordPop, wordPop } from './word-dialog.js';

// ---------- who's related ----------
// Words with another really in them that compounds.json has no whole split of: รถเมล์, under รถ (tools/family_links.py).
let links = null;
let linkLoad = null;
const loadLinks = () => (linkLoad ||= fetch('data/family-links.json', { cache: 'no-cache' })
  .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`family-links.json: ${res.status}`))))
  .then((data) => { links = data; })
  .catch(() => { linkLoad = null; })); // tried again with the next word
let kids = null;   // card key -> the keys of the compounds it's in, the most used first
let ranks = null;  // Thai -> its place in Most used

const cardOf = (key) => state.cardIndex.get(key)?.card;
const byUse = (a, b) => (ranks.get(a.split('::')[0]) ?? 1e6) - (ranks.get(b.split('::')[0]) ?? 1e6) || a.length - b.length;
const partsOf = (key) => [...new Set([...(compoundParts[key] || []), ...(links[key] || [])])].filter(cardOf);
const kidsOf = (key) => kids.get(key) || [];

// A word the Dictionary leaves out (หกสิบ "sixty", a note of the scale) is in no family, but is still shown as what another's made of.
function buildFamilies() {
  if (kids && ranks) return;
  ranks = new Map((vocabFreq?.words || []).map((w, i) => [w, i]));
  kids = new Map();
  for (const key of new Set([...Object.keys(compoundParts), ...Object.keys(links)])) {
    if (!cardOf(key) || !inDictionary(key)) continue;
    for (const p of partsOf(key)) (kids.get(p) || kids.set(p, []).get(p)).push(key);
  }
  for (const list of kids.values()) list.sort(byUse);
}
export const loadFamilies = () => Promise.all([loadCompounds(), loadLinks(), loadVocabFreq()]).then(() => { if (compoundParts && links) buildFamilies(); });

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

// How many of these you know, and have answered.
function tally(keys, look = knownLook()) {
  const said = keys.map((k) => look.card(cardOf(k)));
  return { yes: said.filter((x) => x === 1).length, answered: said.filter((x) => x !== undefined).length, total: keys.length };
}
const familySize = (keys, look) => `${plural(keys.length, 'word')} · ${keys.length - tally(keys, look).yes} new`;

// ---------- the way in, from a word's dialog ----------
// A small web of the family's most used words, under In stories; a tap opens the whole one (2026-12-31, the user: "the some
// one line link undersells it", then the pick of the ideas). A family of three or fewer, which would look bare, is chips,
// opening the family as the web does (each opened its own word till later that day; the user's call: "It should always open
// the word family dialog"). A word that makes none shows the family it's from, itself lit in it: ใจดี, in ใจ's.
const FAMILY_WEB = 4; // the fewest words for a web, and for a family on Vocabulary's page
const SMALL_DOTS = 45; // the most used: all of ใจ's 82 were a solid block at this size
const SMALL = [[18, 20], [82, 20], [18, 80], [82, 80], [50, 9], [50, 91]];
// Words more grammar than meaning: ความรัก shows รัก's family, not ความ's 87.
const LITTLE = new Set(['การ', 'ความ', 'ผู้', 'นัก', 'ที่', 'น่า', 'เป็น', 'ได้', 'นี้', 'นั้น', 'กัน', 'ของ', 'ว่า', 'ไม่', 'ใน', 'ให้']);

// Each spelling once, where only a few show: ตัวเอง has two cards.
const oneEach = (keys) => keys.filter((k, i) => keys.findIndex((x) => cardOf(x).thai === cardOf(k).thai) === i);

// Whose family a word's dialog shows, and which words of it.
function entryOf(key) {
  const made = kidsOf(key);
  if (made.length) return { of: key, words: made.length < FAMILY_WEB ? made : oneEach(made).slice(0, SMALL.length) };
  const little = (k) => LITTLE.has(cardOf(k).thai);
  const [of] = partsOf(key).sort((a, b) => (kidsOf(a).length < 2) - (kidsOf(b).length < 2) || little(a) - little(b) || kidsOf(b).length - kidsOf(a).length);
  if (!of) return null;
  const all = kidsOf(of);
  if (all.length >= FAMILY_WEB) {
    const words = oneEach(all).slice(0, SMALL.length);
    return { of, words: words.includes(key) || !all.includes(key) ? words : [...words.slice(0, -1), key] };
  }
  const others = all.filter((k) => k !== key);
  return !others.length && compoundParts[key] ? null : { of, words: [of, ...others] }; // Word by word has its parts already
}

function wordText(box, card, known, means = brief(card.english)) {
  const th = popEl('span', 'wf-th', card.thai);
  th.lang = 'th';
  box.append(th, popEl('span', 'wf-en', (known ? '✓ ' : '') + means));
  if (means !== brief(card.english)) box.classList.add('full');
  return box;
}

export function familySection(card) {
  if (card.alpha || card.time || !kids) return null;
  const key = cardKey(card);
  const entry = entryOf(key);
  if (!entry) return null;
  const { of, words } = entry;
  const look = knownLook();
  const known = (k) => look.card(cardOf(k)) === 1;
  const all = kidsOf(of);
  const box = popEl('div', 'pop-topics pop-family');
  const open = popEl('button', 'wf-open');
  open.type = 'button';
  const whose = `${of === key ? '' : `${cardOf(of).thai} makes `}${familySize(all, look)}`;
  open.setAttribute('aria-label', `${cardOf(of).thai}'s word family: ${familySize(all, look)}. Open it`);
  open.addEventListener('click', () => showFamilyPop(of));
  const line = popEl('span', 'ctx-from');
  line.append(whose, lineIcon('arrow-icon', '0 0 16 16', 'M2.5 8h10.5M9 4l4 4-4 4'));
  box.append(popEl('div', 'tones-head', 'Word family'));
  if (all.length < FAMILY_WEB) {
    const chips = popEl('span', 'wf-chips');
    const means = meaningsOf([key, ...words]);
    chips.append(...words.map((k) => wordText(popEl('span', 'wf-word' + (known(k) ? ' known' : '')), cardOf(k), known(k), means.get(k))));
    open.append(chips, line);
    box.append(open);
    return box;
  }
  const web = popEl('span', 'wf-web wf-small');
  open.append(web, line);
  box.append(open);
  const out = seat(words, of, SMALL);
  const means = meaningsOf([of, ...words]);
  const draw = () => {
    const node = (k, cls) => wordText(popEl('span', `wf-word${cls}${known(k) ? ' known' : ''}`), cardOf(k), known(k), means.get(k));
    const nodes = [node(of, of === key ? ' middle' : ' middle from'), ...words.map((k) => node(k, k === key ? ' lit' : ''))];
    const { all: at, high } = placeWeb(web, nodes, out, 190 * textScale(), 40, (o) => !known(o.key) || o.key === key);
    // The rest of the family as dots among them, as on the map it opens (2026-12-31, the user's request); only to look at here.
    const rest = restOf(of, out).slice(0, SMALL_DOTS);
    const spots = dotSpots(rest, at, dotRoom(at, rest.length, web.clientWidth, high), [of]);
    rest.forEach((r, i) => {
      const { x, y } = spots[i];
      const dot = popEl('span', `wf-word dot${known(r.key) ? ' known' : ''}`);
      Object.assign(dot.style, { left: `${x}px`, top: `${y}px` });
      const line = webLine({ x, y }, at[0], !known(r.key));
      line.classList.add('far');
      for (const e of [dot, line]) e.style.setProperty('--far', r.far.toFixed(2));
      web.querySelector('svg').append(line);
      web.append(dot);
    });
  };
  onWidth(web, box.firstChild, draw); // drawn once it's in the dialog, and again when the phone's turned
  return box;
}

// ---------- the web ----------
const RING = [[17, 13], [50, 9], [83, 13], [16, 50], [84, 50], [17, 87], [50, 91], [83, 87]];
const LOW = [[17, 72], [83, 72], [50, 76], [17, 92], [83, 92], [50, 94]];

// Which side of a word one it's in goes on (2026-12-31, the user's pick): where the rest of it is as it's written. ใจดี, "ใจ"
// then more, on the right, 1; ดีใจ on the left, -1; in the midst of it, or both, 0. The two kinds often mean different
// things: what someone's like, and feelings; kinds of car, and what's done with one.
function sideOf(key, root) {
  const [w, r] = [cardOf(key).thai, cardOf(root).thai];
  return w.startsWith(r) - w.endsWith(r);
}

// The named words' places, `spots` being [x, y]s: each on its own side while that has room, the most used first, and the rest
// wherever's left. They're the most used whatever their side (the user's call: "keep 8 most used, and they can appear
// anywhere, but an attempt is made at order"): all eight of ใจ's end in it.
function seat(words, root, spots) {
  const left = spots.slice(0, words.length);
  const at = new Map();
  const take = (k, fits) => {
    const i = left.findIndex(fits);
    if (i >= 0) at.set(k, left.splice(i, 1)[0]);
  };
  const sides = new Map(words.map((k) => [k, sideOf(k, root)]));
  for (const k of words) take(k, ([x]) => Math.sign(x - 50) === sides.get(k));
  for (const k of words) if (!at.has(k)) take(k, ([x]) => x === 50);
  for (const k of words) if (!at.has(k)) take(k, () => true);
  return words.map((key) => ({ key, x: at.get(key)[0], y: at.get(key)[1] }));
}

// Where each word goes, in hundredths of the web: { key, x, y, to: which of them its line goes to, or none for the middle }.
function webPlaces(key) {
  const parts = partsOf(key);
  const made = kidsOf(key);
  const out = [];
  const size = !parts.length ? 8 : made.length || parts.length > 2 ? 6 : 2;
  const some = (list) => list.slice(0, size);
  if (size === 8) {
    out.push(...seat(some(made), key, RING));
  } else if (size === 6) { // made of these, above; goes into those, below
    parts.forEach((k, i) => out.push({ key: k, x: parts.length === 1 ? 50 : parts.length === 2 ? 27 + 46 * i : 15 + 70 * i / (parts.length - 1), y: parts.length > 3 && i % 2 ? 9 : 20 }));
    out.push(...seat(some(made), key, LOW));
  } else { // a word that goes no further: its parts, each with two others it makes, so there's always a way on
    parts.forEach((p, i) => {
      const to = out.push({ key: p, x: 50, y: i ? 74 : 26 }) - 1;
      const others = kidsOf(p).filter((k) => k !== key && !parts.includes(k));
      out.push(...seat(some(others).filter((k) => !out.some((o) => o.key === k)), p, [[19, i ? 91 : 9], [81, i ? 91 : 9]]).map((o) => ({ ...o, to })));
    });
  }
  return { out };
}

// A meaning in short, for a word in the web; the list and its dialog have the whole.
const brief = (en) => en.replace(/\s*\([^)]*\)/g, '').split(/\s*[;/,](?:\s|$)/)[0].trim() || en;

// What each of these is called on one web: in short, unless another has the same, when those say more, as much as tells them
// apart: first what's in brackets, then the whole meaning (2027-01-01, the user: "Why are there two words for secret", of
// ความลับ, เคล็ดลับ and ลับ, whose cards did say).
function meaningsOf(keys) {
  const en = (k) => cardOf(k).english;
  const ways = [brief, (e) => e.match(/^(?:\([^)]*\)|[^(;/,]|[;/,](?!\s|$))+/)?.[0].trim() || e, (e) => e];
  const out = new Map();
  let left = [...new Set(keys)];
  for (const [i, way] of ways.entries()) {
    const thais = new Map(); // what it'd be called -> the spellings called that
    for (const k of left) {
      const said = way(en(k)).toLowerCase();
      if (!thais.has(said)) thais.set(said, new Set());
      thais.get(said).add(cardOf(k).thai);
    }
    for (const k of left) if (i === ways.length - 1 || thais.get(way(en(k)).toLowerCase()).size === 1) out.set(k, way(en(k)));
    left = left.filter((k) => !out.has(k));
  }
  return out;
}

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

// The words named from the start are `webPlaces`' (up to eight); every other is a dot among them, near the word its line
// goes to, the most used nearest, and the map names them as it's zoomed (word-map.js).
function drawWeb(web, map, key, again = false) {
  const { out } = webPlaces(key);
  const rest = restOf(key, out);
  const means = meaningsOf([key, ...out.map((o) => o.key), ...rest.map((r) => r.key)]);
  const look = knownLook();
  const known = (k) => look.card(cardOf(k)) === 1;
  const node = (k, middle) => {
    const c = cardOf(k);
    const b = popEl('button', 'wf-word' + (middle ? ' middle' : '') + (known(k) ? ' known' : ''));
    b.type = 'button';
    wordText(b, c, known(k), means.get(k));
    const on = middle ? 0 : kidsOf(k).filter((x) => x !== key).length; // where it leads (2026-12-31): สนใจ +2
    if (on) b.firstChild.append(popEl('span', 'wf-on', `+${on}`));
    b.title = middle ? `Open ${c.thai}` : `${c.thai}'s family`;
    b.setAttribute('aria-label', `${c.thai}, ${c.english}${known(k) ? ', known' : ', new'}. ${on ? `In ${plural(on, 'more word')}. ` : ''}${middle ? 'Open the word' : 'Go to its family'}`);
    b.addEventListener('click', () => {
      if (b.classList.contains('dot')) return; // the map's: it goes in to it
      if (middle) showWordPop(null, c); else showFamilyPop(k, { say: true });
    });
    return b;
  };
  const nodes = [node(key, true), ...out.map((o) => node(o.key))];
  const wide = web.clientWidth;
  // As tall as the dialog has room for, with the buttons under it; taller when its words need it, and it scrolls. On a phone
  // that's all of it, the lists a scroll away (2026-12-31, the user's request; it stopped at 500, as a computer's does).
  const { all, lines, high } = placeWeb(web, nodes, out, Math.round(Math.max(320 * textScale(), Math.min(PHONE_LAYOUT.matches ? Infinity : 500, web.dataset.room))), 50, (o) => !known(o.key));
  if (web.clientWidth !== wide && !again) return drawWeb(web, map, key, true); // that height brought a scroll bar
  if (!rest.length) return map.show([], { wide, high });
  const svg = web.querySelector('svg');
  const free = dotRoom(all, rest.length, wide, high);
  const points = all.map((p, i) => ({ el: nodes[i], ...p, named: true, to: i ? (out[i - 1].to ?? -1) + 1 : 0, line: lines[i - 1] }));
  const els2 = rest.map((r) => node(r.key));
  web.append(...els2);
  const half = (b) => [b.offsetWidth / 2 + 3, b.offsetHeight / 2 + 3];
  const full = els2.map(half);
  els2.forEach((b) => b.classList.add('thai'));
  const thai = els2.map(half);
  const spots = dotSpots(rest, points, free, [key, ...out.map((o) => o.key)]);
  rest.forEach((r, i) => {
    const { x, y } = spots[i];
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    if (!known(r.key)) line.classList.add('new');
    svg.append(line);
    for (const e of [els2[i], line]) e.style.setProperty('--far', r.far.toFixed(2)); // it fades with use, as it's further out
    points.push({ el: els2[i], x, y, w: full[i][0], h: full[i][1], tw: thai[i][0], th: thai[i][1], to: r.to, line });
  });
  map.show(points, { wide, high });
}

// Which of the free places each dot has: first those nearest the word its line goes to, turn about when there are two; then
// those shared between its sides (sideOf), each as wide a wedge as it has words; then, in a wedge, the most used nearest.
function dotSpots(rest, points, free, keys) {
  const spots = [];
  const groups = new Map(); // which word -> { its dots, their places }
  rest.forEach((r, i) => {
    const to = points[r.to];
    const far = (f) => Math.hypot(f.x - to.x, f.y - to.y);
    let best = 0;
    free.forEach((f, n) => { if (far(f) < far(free[best])) best = n; });
    if (!groups.has(r.to)) groups.set(r.to, { mine: [], places: [] });
    const g = groups.get(r.to);
    g.mine.push({ i, side: sideOf(r.key, keys[r.to]) });
    g.places.push(free.splice(best, 1)[0]); // so nearest first
  });
  for (const [n, { mine, places }] of groups) {
    const to = points[n];
    const round = places.map((p, near) => ({ p, near, turn: Math.abs(Math.atan2(p.y - to.y, to.x - p.x)) })).sort((a, b) => a.turn - b.turn); // from due left to due right
    for (const side of [-1, 0, 1]) {
      const dots = mine.filter((d) => d.side === side);
      round.splice(0, dots.length).sort((a, b) => a.near - b.near).forEach(({ p }, m) => { spots[dots[m].i] = p; });
    }
  }
  return spots;
}

// The words with no place of their own: { key, to: which of [the middle, ...out] its line goes to, far: how far down its
// family by use, 0 to 1 }. For a word that makes
// none, its parts' others, turn about, so each part has its most used near it.
function restOf(key, out) {
  const has = new Set([key, ...out.map((o) => o.key)]);
  const made = kidsOf(key);
  const from = made.length ? [[0, made]] : partsOf(key).length > 2 ? [] : partsOf(key).map((p) => [out.findIndex((o) => o.key === p) + 1, kidsOf(p)]);
  const rest = [];
  for (let i = 0; from.some(([, list]) => i < list.length); i++) {
    for (const [to, list] of from) {
      if (i >= list.length || has.has(list[i])) continue;
      has.add(list[i]);
      rest.push({ key: list[i], to, far: i / Math.max(1, list.length - 1) });
    }
  }
  return rest;
}

const textScale = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 1;

function webLine(from, to, isNew) {
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  for (const [k, v] of Object.entries({ x1: from.x, y1: from.y, x2: to.x, y2: to.y })) line.setAttribute(k, v);
  if (isNew) line.classList.add('new');
  return line;
}

// The words put where `out` says round the first, and their lines (`lit(o)`: in the accent). `high` is the height to
// try first, `step` more of it at a time until they fit.
function placeWeb(web, nodes, out, high, step, lit) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  web.replaceChildren(svg, ...nodes);
  const wide = web.clientWidth;
  const sizes = nodes.map((b) => [b.offsetWidth / 2 + 3, b.offsetHeight / 2 + 3]);
  let all;
  for (let tries = 0; tries < 16; tries++, high += step) {
    all = [[50, 50], ...out.map((o) => [o.x, o.y])].map(([x, y], i) => ({ x: x * wide / 100, y: y * high / 100, w: sizes[i][0], h: sizes[i][1] }));
    if (settle(all, wide, high)) break;
  }
  web.style.height = `${high}px`;
  all.forEach((p, i) => Object.assign(nodes[i].style, { left: `${p.x}px`, top: `${p.y}px` }));
  const lines = out.map((o, i) => {
    const from = all[i + 1];
    const to = all[o.to === undefined ? 0 : o.to + 1];
    const line = webLine(from, to, lit(o));
    svg.append(line);
    return line;
  });
  return { all, lines, high };
}

// `draw` whenever the web's width is new: the phone turned, the window resized, or it's first shown. Watched by a row
// beside it (`by`), as drawing sets the web's own height, and the browser warns of a watcher that sets itself off.
function onWidth(web, by, draw, wide = 0) {
  let was = false;
  const seen = new ResizeObserver(() => {
    if (!web.isConnected) return was && seen.disconnect();
    was = true;
    if (web.clientWidth && web.clientWidth !== wide) { wide = web.clientWidth; draw(); }
  });
  seen.observe(by);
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
export function showFamilyPop(key, { say = false, at = { z: 1, x: 0.5, y: 0.5 } } = {}) {
  const card = cardOf(key);
  if (!card || !kids) return;
  if (say) popSay(cardSay(card));
  popFrom(null);
  const made = kidsOf(key);
  const parts = partsOf(key);
  const further = furtherOf(key);
  popEnter(() => showFamilyPop(key, { at: Object.assign(at, { cameBack: true }) }), { home: 'family' });
  for (const b of wordPop.back) if (b.home === 'family') b.home = false;
  // Its title is the word, and what the count counts (2026-12-31, the user's points: it was "Word family 5 words · 5 new",
  // over a web of eight, the word itself and the two it's made of among them).
  els.wordModalTr.textContent = '';
  const name = popEl('span', 'wf-title', card.thai);
  name.lang = 'th';
  els.wordModalEn.replaceChildren(name, made.length ? ` makes ${familySize(made)}` : ` ${compoundParts[key] ? 'is' : 'is from'} ${parts.map((k) => cardOf(k).thai).join(compoundParts[key] ? ' + ' : ', ')}`);
  const web = popEl('div', 'wf-web pop-map');
  // − and + for the map, and what to do with it (in place of Next few, 2026-12-31), when it has dots to open.
  const zoom = popEl('div', 'wf-zoom');
  const button = (name, path, by) => {
    const b = popEl('button', '');
    b.type = 'button';
    b.title = name;
    b.setAttribute('aria-label', name);
    b.append(lineIcon('zoom-icon', '0 0 24 24', path));
    b.addEventListener('click', () => map.zoom(by));
    return b;
  };
  const less = button('Zoom out', 'M5 12h14', -1);
  const closer = button('Zoom in', 'M5 12h14M12 5v14', 1);
  const hint = popEl('span', 'wf-hint');
  zoom.append(less, closer, hint);
  const map = wordMap(web, at, ({ all, most }) => {
    less.disabled = all;
    closer.disabled = most;
    hint.textContent = all ? 'Tap a dot for its word' : 'Drag to look round';
  });
  zoom.hidden = !restOf(key, webPlaces(key).out).length;
  // The middle word's Add and Play, beside Next few: it's a place to find new words (2026-12-30, the user's call).
  const foot = popEl('div', 'wf-foot');
  const acts = popEl('span', 'pw-actions');
  acts.append(reviewButton(key, card.thai), ...playButton(cardSay(card), `Play ${card.thai}`).children);
  foot.append(zoom, acts);
  els.wordModalBody.replaceChildren(web, foot, ...[
    familyList(compoundParts[key] ? 'Made of' : 'From', parts),
    familyList('Makes', made, made.length > 1 ? 'The most used first.' : ''),
    familyList('Further on', further, 'Made from the words above.'),
  ].filter(Boolean));
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  const panel = els.wordModal.querySelector('.modal-panel');
  const draw = () => { // the room measured each time: a phone turned has another height
    const cs = getComputedStyle(els.wordModal);
    const under = PHONE_LAYOUT.matches ? foot.offsetHeight + 20 : 80; // its margins, and a little air over the tab bar
    web.dataset.room = els.wordModal.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - panel.querySelector('.modal-head').offsetHeight - under;
    drawWeb(web, map, key);
  };
  draw();
  onWidth(web, foot, draw, web.clientWidth);
  els.wordModalClose.focus({ preventScroll: true });
}

// ---------- Vocabulary's Word families ----------
// The families of the words you know (2026-12-31, the user's call: "only have root words that the user knows... the tree can
// have all words though"; it was every family), of four words or more, each with some of its words and how much of it you know; a tap
// opens its web (2026-12-31, the user: "it is too big a feature to hide way on thw word dialog"). In place of
// Vocabulary's page, as the lists from your words are.
export const FAMILY_PAGE = 30;
let families = null;
const allFamilies = () => (families ||= [...kids.keys()].filter((k) => cardOf(k) && kidsOf(k).length >= FAMILY_WEB).sort((a, b) => kidsOf(b).length - kidsOf(a).length || byUse(a, b)));

const yourFamilies = (look = knownLook()) => allFamilies().filter((k) => partKnown(cardOf(k), look));

// Its row on the page, under Compound words'. With none, it says what fills it and doesn't open, as theirs.
export function renderFamilyPanel() {
  const panel = els.vocabFamilyPanel;
  panel.hidden = false;
  if (!kids) loadFamilies().then(() => { if (kids && state.view === 'vocab') renderVocab(); });
  const n = kids ? yourFamilies().length : 0;
  const text = popEl('span', 'vocab-phrase-text');
  text.append(popEl('span', 'vocab-phrase-title', 'Word families'),
    popEl('span', 'vocab-phrase-sub', !kids ? '\u00a0' : n ? `${n} from words you know` : 'None yet: mark more words you know'));
  panel.disabled = !n;
  panel.replaceChildren(text, ...(n ? [popEl('span', 'vocab-phrase-chevron', '›')] : []));
  panel.onclick = () => {
    state.vocabFamilies = FAMILY_PAGE;
    state.vocabFamilyAll = false;
    els.vocabFamilySearch.value = '';
    renderVocab();
    window.scrollTo(0, 0);
  };
}

export function leaveVocabFamilies() {
  state.vocabFamilies = 0;
  renderVocab();
  window.scrollTo(0, 0);
}

// Good to explore now (2026-12-31, the user's pick of the ideas, for a list too long to browse): the families with the
// most to give, by how much their words you don't know are used, added up (the user's call: "it should weight them by most
// commonly used as well"). Each by the square root of its count, so one word said all the time (พวกเรา, ทั้งหมด) doesn't put a
// family of two new words over one of twenty. A family drops down as its words are learnt. Not a little word's (LITTLE).
const FAMILY_PICKS = 10;
let uses = null; // Thai -> how often it's said, in the subtitles
// A count is a spelling's, so it's only the everyday meaning's: not a rarer card spelt the same.
const useOf = (k) => { const { thai } = cardOf(k); return vocabWordCard(thai)?.card === cardOf(k) ? uses.get(thai) || 0 : 0; };
function familiesByWorth(list, look) {
  uses ||= new Map((vocabFreq?.words || []).map((w, i) => [w, vocabFreq.counts[i]]));
  return list.filter((k) => !LITTLE.has(cardOf(k).thai)).map((key) => {
    const fresh = oneEach(kidsOf(key).filter((k) => look.card(cardOf(k)) !== 1 && useOf(k)));
    return { key, fresh, worth: fresh.reduce((n, k) => n + Math.sqrt(useOf(k)), 0) };
  }).filter((x) => x.worth).sort((a, b) => b.worth - a.worth);
}
const familyPicks = (list, look) => familiesByWorth(list, look).slice(0, FAMILY_PICKS);

// ---------- Home's line ----------
// A family to explore, one a day (2026-12-31, the user: "maybe for a recently known word with useful amounts of
// siblings"): of your newest words' (`recent`, newestKnown's keys), the one with the most to give; with none, of all your
// words'. The same all day, though its words are marked known meanwhile, unless none is left new. Then another: one shown
// this week waits its turn, and one opened stays away two weeks. What was shown is this device's (prefs); what was opened
// goes with your progress, in Try next's record of what you've started.
const HOME_FRESH = 4; // the fewest new words in everyday use worth a line
const SHOWN_DAYS = 7;
const OPENED_DAYS = 14;
const openedAt = (key, store) => store.tryDone?.[`family:${key}`] || 0;
export function familyOfDay(recent) {
  if (!kids) return null; // not fetched
  const look = knownLook();
  const counts = (key) => { const n = tally(kidsOf(key), look); return { key, total: n.total, fresh: n.total - n.yes }; };
  const { day, key, shown = {} } = getPreferences().homeFamily || {};
  const mine = yourFamilies(look);
  if (day === dayKey() && mine.includes(key) && counts(key).fresh) return counts(key);
  const store = loadStore();
  const now = Date.now();
  const good = (list) => familiesByWorth(list, look).filter((x) => x.fresh.length >= HOME_FRESH && now - openedAt(x.key, store) > OPENED_DAYS * DAY).map((x) => x.key);
  const all = good(mine);
  const unseen = (k) => !(now - shown[k] < SHOWN_DAYS * DAY);
  const pick = all.find((k) => recent.includes(k) && unseen(k)) || all.find(unseen) || all.sort((a, b) => shown[a] - shown[b])[0];
  if (!pick) return null;
  const still = Object.entries(shown).filter(([k]) => !unseen(k));
  setPreferences({ homeFamily: { day: dayKey(), key: pick, shown: { ...Object.fromEntries(still), [pick]: now } } });
  return counts(pick);
}
export function openFamilyOfDay(key) {
  const store = loadStore();
  (store.tryDone ||= {})[`family:${key}`] = Date.now();
  saveStore(store);
  showFamilyPop(key);
}
export const familiesReady = () => !!kids;
export const familyName = (key) => ({ thai: cardOf(key).thai, english: brief(cardOf(key).english) });

// The Dictionary's search, over every family: by its root, or by any word in it, which its row then names (สนใจ, or
// "interested", finds ใจ). One whose root you don't know is there too, marked new: looked for, it would seem missing.
const FAMILY_HITS = 40;
function familySearch(q) {
  const thai = /[฀-๿]/.test(q);
  const { hits } = wordSearch(q, { limit: 400, keep: (w) => !!cardOf(w.key) && inDictionary(w.key) && (kidsOf(w.key).length > 0 || partsOf(w.key).length > 0) });
  // In what order (2026-12-31, the user: of four for "body", "the one I know, and the most useful one is last"): how near the
  // match, any one of a word's meanings being as good as its only one (ตัว "body / self", ร่างกาย "body"; "go", ไป "to go");
  // a root's own match before a word in its family's; then those you know; then the biggest.
  const found = new Map(); // family -> { key, via: the word that found it, or null for its root, at: how near }
  const add = (key, via, at) => { if (!found.has(key) || at < found.get(key).at) found.set(key, { key, via, at }); };
  const go = (loose) => {
    for (const h of hits) {
      const at = h.score;
      if (kidsOf(h.key).length) add(h.key, null, at);
      if (!loose && at >= (thai ? 2 : 2.2)) continue; // ใจ would list ดี for ใจดี, and all its others' families
      for (const p of partsOf(h.key)) add(p, h.key, at + 0.3);
    }
  };
  go(false);
  if (!found.size) go(true);
  const look = knownLook();
  const known = new Map([...found.keys()].map((k) => [k, partKnown(cardOf(k), look)]));
  return [...found.values()].sort((a, b) => a.at - b.at || known.get(b.key) - known.get(a.key) || kidsOf(b.key).length - kidsOf(a.key).length);
}

// A family's row: the word, how many of its words you know, and some of them: `fresh` new ones, or its most used.
function familyRow({ key, fresh = null, via = null }, look) {
  const card = cardOf(key);
  const made = kidsOf(key);
  const n = tally(made, look);
  const row = popEl('div', 'vocab-row');
  const b = popEl('button', 'vocab-row-main');
  b.type = 'button';
  const isNew = !partKnown(card, look);
  b.setAttribute('aria-label', `${card.thai}, ${card.english}${isNew ? ', new' : ''}: ${n.yes} of ${plural(n.total, 'word')} known. ${via ? `Has ${cardOf(via).thai}, ${brief(cardOf(via).english)}. ` : ''}Open its family`);
  const top = popEl('span', 'vocab-row-top');
  const th = popEl('span', 'wf-row-th', card.thai);
  th.lang = 'th';
  top.append(th, popEl('span', 'wf-row-en', brief(card.english)), ...(isNew ? [popEl('span', 'wf-row-new', 'new')] : []), popEl('span', 'wf-row-count', `${n.yes} / ${n.total}`));
  const some = popEl('span', `wf-row-some${fresh ? ' fresh' : ''}`);
  if (via) {
    const w = popEl('span', '', cardOf(via).thai);
    w.lang = 'th';
    some.append(w, popEl('span', 'wf-row-via', ` ${brief(cardOf(via).english)}`));
  } else {
    some.lang = 'th';
    some.textContent = (fresh || oneEach(made)).slice(0, 4).map((k) => cardOf(k).thai).join(' · ');
  }
  b.append(top, some, vocabBar(n));
  b.addEventListener('click', () => showFamilyPop(key));
  row.append(b, ...playButton(cardSay(card), `Play ${card.thai}`).children); // ▶ beside it (2026-12-31, the user's request)
  return row;
}

// The page: a search box; Good to explore now; then every family of a word you know, the biggest first, once asked for
// ("Show all 390"). A search shows its matches in their place.
export function renderVocabFamilies() {
  const look = knownLook();
  const q = els.vocabFamilySearch.value.trim();
  const more = els.vocabFamilyMore;
  const put = (heading, rows) => [...(heading ? [popEl('h3', 'wf-page-head', heading)] : []), ...rows.map((x) => familyRow(x, look))];
  if (q) {
    const found = familySearch(q);
    els.vocabFamilyHelp.hidden = true;
    els.vocabFamilyRows.replaceChildren(...put(!found.length ? 'No families found' : found.length > FAMILY_HITS ? `The first ${FAMILY_HITS} of ${found.length} families` : found.length === 1 ? '1 family' : `${found.length} families`, found.slice(0, FAMILY_HITS)));
    more.hidden = true;
    return;
  }
  const list = yourFamilies(look);
  const picks = familyPicks(list, look);
  const all = state.vocabFamilyAll || !picks.length;
  els.vocabFamilyHelp.hidden = false;
  els.vocabFamilyRows.replaceChildren(...put(picks.length ? 'Good to explore now' : '', picks),
    ...(all ? put(`All ${list.length}, the biggest first`, list.slice(0, state.vocabFamilies).map((key) => ({ key }))) : []));
  more.hidden = all && state.vocabFamilies >= list.length;
  more.textContent = all ? `Show ${Math.min(FAMILY_PAGE, list.length - state.vocabFamilies)} more` : `Show all ${list.length}`;
}

export function bindVocabFamilies() {
  els.vocabFamiliesDone.addEventListener('click', leaveVocabFamilies);
  els.vocabFamilyMore.addEventListener('click', () => {
    if (state.vocabFamilyAll) state.vocabFamilies += FAMILY_PAGE;
    state.vocabFamilyAll = true;
    renderVocabFamilies();
  });
  let typing = null;
  els.vocabFamilySearch.addEventListener('input', () => { // as the Dictionary's
    clearTimeout(typing);
    typing = setTimeout(renderVocabFamilies, 150);
  });
}
