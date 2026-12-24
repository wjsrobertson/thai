// A word's tones: the strip, the rule, the table, and tapping letters.
import { letterStep, vowelSpelling } from '../spell.js';
import { CLASS_NAMES, MARK_NAMES, TABLE_COLUMNS, TONE_THAI, tableTone, toneBreakdown } from '../tones.js';
import { alphaCards, alphaSets } from './alphabet.js';
import { sampleUrl, speak } from './audio.js';
import { cardSay } from './data.js';
import { showLetterPop, showTonePop, showVowelPop } from './letter-dialogs.js';
import { els, state } from './state.js';
import { getSettings } from './store.js';
import { showWordPop } from './word-dialog.js';

// ---------- tones (tones.js) ----------

// The word dialog's Tones (2026-10-11, the user's request): a strip with each syllable's tone drawn,
// its transliteration and the tone's name; the rule for the syllable picked (the first, to start),
// row by row (toneRule); and its cell in the tone table (toneTable). Picking a syllable lights its
// letters in the big word and says it. Always open since 2026-10-14 (the user's call); it was a
// row of small curves that opened, open or closed remembered in prefs.popTones.
// { el, shown } (call shown() once the dialog is showing, to light the picked syllable), or null for
// a word whose Thai can't be matched to its transliteration.
// `stripOnly` (a phrase's, 2026-11-22, the user's call): just the strip, the syllables smaller and kept
// together by word, so a line breaks between words; a tap says the syllable and lights it, and
// nothing's picked to start. The rules are in each word's dialog.
export function toneSection(card, big, { stripOnly = false } = {}) {
  const syls = toneBreakdown(card.thai, card.translit);
  if (!syls?.length) return null;
  const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
  const newWord = (n) => n > 0 && syls[n].word !== syls[n - 1].word;
  const box = el('div', 'pop-tones');

  const panel = el('div', 'tones-panel');
  const strip = el('div', 'tones-strip' + (stripOnly ? ' phrase' : ''));
  const detail = el('div', 'tones-detail');
  const table = el('div', 'tones-table-box');
  let picked = 0;
  const pick = (n, { say = false } = {}) => {
    picked = n;
    const syl = syls[n];
    strip.querySelectorAll('.tone-syl').forEach((b, k) => b.setAttribute('aria-pressed', String(k === n)));
    if (!stripOnly) {
      detail.replaceChildren(...toneRule(syl));
      table.replaceChildren(...toneTable(syl));
    }
    if (say) speak(syl.said, sampleUrl(syl.said, 'sp') ? 'sp' : 'th');
    lightParts(big, syl.at);
  };
  let group = strip;
  syls.forEach((syl, n) => {
    if (stripOnly && (n === 0 || newWord(n))) strip.append(group = el('span', 'tone-word'));
    const b = el('button', `tone-syl tone-${syl.tone}` + (syl.exception ? ' exception' : '') + (newWord(n) && !stripOnly ? ' word-start' : ''));
    b.type = 'button';
    b.append(toneCurve(syl.tone), el('span', 'tone-tl', syl.tl), el('span', 'tone-name', syl.tone));
    b.title = `${syl.said} ${syl.tl}: ${syl.tone} tone`;
    b.addEventListener('click', () => pick(n, { say: true }));
    group.append(b);
  });
  if (stripOnly) panel.append(strip, el('p', 'tones-hint', 'Tap a syllable to hear it.'));
  else panel.append(strip, ...(syls.length > 1 ? [el('p', 'tones-hint', 'Tap a syllable to see its rule.')] : []), detail, table);

  box.append(el('div', 'tones-head', 'Tones'), panel);
  return { el: box, shown: () => { if (!stripOnly) pick(picked); } };
}

// Why a vowel isn't written (tones.js hiddenVowel), under the Vowel row (2026-10-12, the user's
// question about กก).
const HIDDEN_WHY = {
  o: 'Two consonants with no vowel between them are read with a short o (สระโอะลดรูป: โ-ะ drops its form before a final), as in คน, นก, รถ.',
  a: 'A consonant with no vowel of its own, before the next syllable, is read with a short a, as in สบาย (สะ-บาย).',
  aw: 'Read with ɔɔ, as in บริษัท (บอ-ริ-สัด): mostly in words from Pali and Sanskrit.',
  awR: 'A final ร, said -n, with ɔɔ before it, as in อักษร and ละคร.',
};

// One syllable's rule, as rows: the consonant's class, the tone mark, then what makes the syllable
// live or dead (its vowel's length and its final) and which it is, and the tone. With a tone mark,
// the mark decides on its own, which the Syllable row says (the middle three rows were dimmed for
// it at first, which read as a glitch). For an exception: the rules' tone and the one said. Then any
// note.
function toneRule(s) {
  const rows = document.createElement('dl');
  rows.className = 'tone-rows';
  const row = (label, ...content) => {
    const dt = Object.assign(document.createElement('dt'), { textContent: label });
    const dd = document.createElement('dd');
    dd.append(...content);
    rows.append(dt, dd);
    return [dt, dd];
  };
  const thai = (text) => Object.assign(document.createElement('span'), { className: 'tone-th', textContent: text, lang: 'th' });
  const why = (text) => Object.assign(document.createElement('span'), { className: 'tone-why', textContent: text });
  const toneName = (tone) => {
    const out = Object.assign(document.createElement('span'), { className: `tone-${tone}`, textContent: `${tone} · ` });
    out.append(thai(TONE_THAI[tone]));
    return out;
  };
  row('Class', thai(s.clsLetter), ` ${CLASS_NAMES[s.cls]}`, ...(s.clsWhy ? [why(s.clsWhy)] : []));
  row('Mark', s.mark ? thai(`◌${s.mark} ${MARK_NAMES[s.mark]}`) : 'none');
  const vowelNote = s.writtenLong !== s.long ? [why(`written ${s.writtenLong ? 'long' : 'short'}, said ${s.long ? 'long' : 'short'}`)] : [];
  const f = s.final;
  row('Vowel', `${s.long ? 'long' : 'short'} `, thai(s.vowelName), ...(s.vowelHidden ? [' unwritten', why(HIDDEN_WHY[s.vowelHidden])] : []), ...vowelNote);
  row('Final', ...(f ? [`-${f.sound} `, ...(f.letter ? [thai(f.letter)] : [' in ', thai(f.part)]), why(f.stop ? 'stops the sound' : 'can be held')] : ['none']));
  // Why, unless the final row has said it.
  row('Syllable', `${s.live ? 'live' : 'dead'} `, thai(s.live ? 'คำเป็น' : 'คำตาย'),
    ...(s.mark ? [why("With a tone mark this doesn't matter: the mark decides.")]
      : f ? [] : [why(s.long ? 'a long vowel can be held' : 'a short vowel stops short')]));
  if (s.exception) {
    row('Rules give', toneName(s.rule));
    row('Said', toneName(s.tone))[1].classList.add('tone-said');
  } else {
    row('Tone', toneName(s.tone))[1].classList.add('tone-said');
  }
  const out = [rows];
  if (s.note) out.push(Object.assign(document.createElement('p'), { className: 'tone-note', textContent: s.note }));
  return out;
}

// The whole tone table, every class against live, dead and the four marks, each cell a tone's curve,
// with the cell the syllable's rule uses picked out (for an exception, the tone the rules give).
// Then the five tones as a key.
export const TABLE_HEADS = { live: 'live', deadShort: 'dead, short', deadLong: 'dead, long' };
function toneTable(s) {
  const table = document.createElement('table');
  table.className = 'tone-table';
  const th = (text, attrs = {}) => Object.assign(document.createElement('th'), { textContent: text, ...attrs });
  const head1 = document.createElement('tr');
  head1.append(th(''), th('no mark', { colSpan: 3 }), th('tone mark', { colSpan: 4 }));
  const head2 = document.createElement('tr');
  head2.append(th(''), ...TABLE_COLUMNS.map((c) => {
    const cell = th(TABLE_HEADS[c] || `◌${c}`);
    if (!TABLE_HEADS[c]) cell.lang = 'th';
    return cell;
  }));
  const thead = document.createElement('thead');
  thead.append(head1, head2);
  const tbody = document.createElement('tbody');
  for (const cls of ['M', 'H', 'L']) {
    const tr = document.createElement('tr');
    tr.append(th(CLASS_NAMES[cls], { scope: 'row' }));
    for (const col of TABLE_COLUMNS) {
      const td = document.createElement('td');
      const tone = tableTone(cls, col);
      if (tone) {
        td.className = `tone-${tone}`;
        td.title = tone;
        td.append(toneCurve(tone, { staff: false }));
        if (cls === s.cls && col === s.column) td.classList.add('on');
      }
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(thead, tbody);
  const key = document.createElement('div');
  key.className = 'tone-key';
  for (const tone of ['mid', 'low', 'falling', 'high', 'rising']) {
    const k = Object.assign(document.createElement('span'), { className: `tone-${tone}` });
    k.append(toneCurve(tone, { staff: false }), tone);
    key.append(k);
  }
  return [Object.assign(document.createElement('h3'), { className: 'tones-table-title', textContent: 'The tone table' }), table, key];
}

// A tone's pitch, drawn: a curve on a faint three-line staff (the top, middle and bottom of the
// voice), in the tone's colour (--tone-*). Without the staff, small, for the closed Tones row.
const TONE_PATHS = {
  mid: 'M3 10.5H33',
  low: 'M3 14.5C13 15 23 16.5 33 17.5',
  falling: 'M3 6.5C12 3 20 5 33 17.5',
  high: 'M3 7C14 7 24 6 33 2.5',
  rising: 'M3 13C11 18 21 18 33 4',
};
export function toneCurve(tone, { staff = true } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', `tone-curve tone-${tone}`);
  svg.setAttribute('viewBox', '0 0 36 20');
  svg.setAttribute('aria-hidden', 'true');
  if (staff) {
    for (const y of [2.5, 10.5, 18]) {
      const line = document.createElementNS(NS, 'path');
      line.setAttribute('d', `M1 ${y}H35`);
      line.setAttribute('class', 'tone-staff');
      svg.append(line);
    }
  }
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', TONE_PATHS[tone]);
  path.setAttribute('class', 'tone-line');
  svg.append(path);
  return svg;
}

// The big word fits the pop-up: a long word or phrase gets smaller rather than overflowing.
export function fitPopWord(el) {
  el.style.fontSize = '';
  let size = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 1 && size > 22) {
    size -= 4;
    el.style.fontSize = `${size}px`;
  }
}

// The parts of the big word and where each is: [{ i (its index in the word), step (letterStep's
// { show, say }), box }]. Thai stacks vowels and tone marks above and below a letter, and a mark in an
// element of its own isn't drawn on its letter in every browser, so the word stays one piece of text
// and this works from its geometry. Each letter cluster (a letter with the marks above and below
// it) is measured with a Range; then heights split it: under the baseline, a vowel below (ุ ู); above
// the letter's own top, a mark above (with two, ที่, the tone mark on top of the vowel); the letter in
// between. ำ is half beside its letter, so it takes the cluster's right part.
const MARK_ABOVE = /[ัิีึื็่้๊๋์ํ]/;
const MARK_BELOW = /[ฺุู]/;
let glyphCanvas = null;

function partBoxes(el) {
  const node = el.firstChild;
  if (node?.nodeType !== Node.TEXT_NODE) return []; // e.g. Listen's sound button in place of the Thai
  const text = node.data;
  const clusters = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const joins = MARK_ABOVE.test(ch) || MARK_BELOW.test(ch) || ch === 'ำ';
    if (joins && clusters.length) clusters[clusters.length - 1].push(i);
    else clusters.push([i]);
  }
  const range = document.createRange();
  const rects = clusters.map((c) => {
    range.setStart(node, c[0]);
    range.setEnd(node, c[c.length - 1] + 1);
    return range.getBoundingClientRect();
  });
  if (!rects.length) return [];
  // The baseline: an empty inline-block put after the text sits on it (on the last line). Every line's
  // box is the same height, so each cluster's baseline is the same distance below its line's top: a
  // phrase that wraps on a card works too.
  const marker = Object.assign(document.createElement('span'), { style: 'display:inline-block;width:0;height:0' });
  el.append(marker);
  const below0 = marker.getBoundingClientRect().bottom - rects[rects.length - 1].top;
  marker.remove();
  const ascent = (t) => measureGlyphs(el, t).actualBoundingBoxAscent;
  const parts = [];
  clusters.forEach((c, n) => {
    const r = rects[n];
    const baseline = r.top + below0;
    const [base, ...marks] = c;
    const above = marks.filter((i) => MARK_ABOVE.test(text[i]));
    const below = marks.filter((i) => MARK_BELOW.test(text[i]));
    const am = marks.find((i) => text[i] === 'ำ');
    const top = baseline - ascent(text[base]); // the top of the letter itself
    const right = am === undefined ? r.right : r.left + r.width * 0.55;
    const add = (i, top, bottom, left = r.left, rgt = right) => {
      const step = letterStep(text[i]);
      if (step) parts.push({ i, step, box: { left, right: rgt, top, bottom } });
    };
    add(base, above.length ? top : r.top, below.length ? baseline : r.bottom);
    if (above.length === 1) add(above[0], r.top, top);
    if (above.length > 1) {
      const split = baseline - ascent(text[base] + text[above[0]]); // the top of the lower mark
      add(above[0], split, top);
      add(above[above.length - 1], r.top, split);
    }
    if (below.length) add(below[0], baseline, r.bottom);
    if (am !== undefined) add(am, r.top, r.bottom, right, r.right);
  });
  return parts;
}

// The part of the big word at (x, y), or the nearest within `reach` of it; null if none. (On a card,
// where a tap anywhere else turns it, the reach is short.)
// The part of `card`'s Thai, shown as the text of `el`, at (x, y): { say, boxes }, or null. A tap on
// any part of a vowel written in several parts (เ-ีย, เ-า) says the whole vowel and lights all its
// parts, as its spelling does (2026-10-10, the user's request), unless spelling is set to letter names
// as written; elsewhere, the part's own name.
export function tappedPart(el, card, x, y, reach) {
  const hit = partAt(el, x, y, reach);
  if (!hit) return null;
  const vowel = getSettings().spellingStyle !== 'letters' && card && el.firstChild?.data === card.thai
    && vowelSpelling(card.thai, card.translit)?.[0].find((step) => step.vowel && step.at.includes(hit.i));
  if (!vowel) return { say: hit.step.say, boxes: [hit.box] };
  return { say: vowel.say, boxes: partBoxes(el).filter((p) => vowel.at.includes(p.i)).map((p) => p.box) };
}

export function partAt(el, x, y, reach = 30) {
  let best = null;
  let bestDist = Infinity;
  for (const p of partBoxes(el)) {
    const b = p.box;
    const dx = x < b.left ? b.left - x : x > b.right ? x - b.right : 0;
    const dy = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0;
    if (dx * 3 + dy < bestDist) {
      bestDist = dx * 3 + dy;
      best = p;
    }
  }
  return bestDist <= reach ? best : null;
}

// A tap on the large Thai of a Thai → English front (2026-10-09, the user's request), instead of turning
// the card: a letter, vowel or tone mark says its name and lights up, as in the word dialog. `el` is the
// Thai showing (cardThaiShown, recallThaiShown) or null. True if the tap was on the Thai. (A back's Thai
// opens the dialog: tapCardBack.)
const CARD_TAP_REACH = 8;

// A tap on a card back's words (`els`: its Thai, transliteration and English) opens the dialog for `card`
// (2026-10-11, the user's request). Not only on the letters (2026-12-12, the user: "sometimes it does,
// sometimes it flips the card"): the tap had to land on the line itself, as small as 30 x 20 for a short
// word's transliteration, and a few px off it turned the card. Each line now reaches BACK_TAP_X and
// BACK_TAP_Y round its text, at least 44 tall (style guide) and with no gap between the lines. The rest
// of the card still turns it. True if it opened.
const BACK_TAP_X = 24;
const BACK_TAP_Y = 14;
export function tapCardBack(els, e, card) {
  if (!card) return false;
  const on = els.some((el) => {
    if (!el || el.hidden || !el.textContent) return false;
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].some((b) => e.clientX >= b.left - BACK_TAP_X && e.clientX <= b.right + BACK_TAP_X
      && e.clientY >= b.top - BACK_TAP_Y && e.clientY <= b.bottom + BACK_TAP_Y);
  });
  if (on) showCardDialog(card);
  return on;
}

// A card back's dialog: the word dialog, or for the Alphabet's cards their own (2026-10-16, the
// user's call: the word dialog's Add to Cards did nothing for them, as the Alphabet's Cards hold
// every letter, and Spell only said a letter's name again): a consonant's letter dialog, a vowel's
// vowel dialog; a Tones card's syllable keeps the word dialog, without Add to Cards (showWordPop).
function showCardDialog(card) {
  if (card.alpha && card.alphaSet === 'consonants') return showLetterPop(null, alphaCards.find((a) => a.thai === card.thai) || card);
  if (card.alphaSet === 'tf-class') return showLetterPop(null, alphaCards.find((a) => a.thai === card.thai) || card); // Tones' Cards: a letter, a tone
  if (card.alphaSet === 'tf-tone') return showTonePop(null, card.fact);
  if (card.ex && !card.of) return speak(cardSay(card)); // a Grammar pattern with no word of its own to open (กำลัง … อยู่)
  if (card.of) return showWordPop(null, card.of); // an example word (Live or dead's, ห and อ's): its own card's dialog
  if (card.alpha && card.alphaSet === 'vowels') return showVowelPop(null, alphaSets.vowels.cards.find((v) => v.thai === card.thai) || card);
  return showWordPop(null, card);
}

export function tapCardThai(el, e, card) {
  if (!el || !el.contains(e.target)) return false;
  const hit = tappedPart(el, card, e.clientX, e.clientY, CARD_TAP_REACH);
  if (!hit) return false;
  speak(hit.say, 'sp');
  flashPart(el.closest('.face'), hit.boxes);
  return true;
}


// While the word is spelt aloud, the part being read stays lit (a letter name: its letter; a whole
// vowel: each of its parts; the school method: its syllable, or its tone mark; at the end, the whole
// word). `at` lists the characters' indexes (the spelling steps' `at`); none clears it. `el` holds the
// word: the pop-up's big word, or the Thai on a Flashcards or Recall card (the light goes on the
// card's face). A run of characters (a syllable, the word) gets one box round it all. A vowel written
// round its consonant (เ-ีย in เรียน) gets a box on each of its parts, so the consonant between them
// isn't lit: ี sits above ร, and one box round ีย would cover ร too.
export function lightParts(el, at) {
  const pop = el.closest('.word-box, .face');
  pop?.querySelectorAll('.pop-reading').forEach((x) => x.remove());
  if (!pop || !at?.length || !el.isConnected) return;
  const parts = partBoxes(el);
  const sorted = [...at].sort((a, b) => a - b);
  const together = sorted.every((i, n) => !n || i === sorted[n - 1] + 1);
  for (const run of together ? [sorted] : sorted.map((i) => [i])) {
    const boxes = parts.filter((p) => run.includes(p.i)).map((p) => p.box);
    if (!boxes.length) continue;
    const b = {
      left: Math.min(...boxes.map((x) => x.left)), right: Math.max(...boxes.map((x) => x.right)),
      top: Math.min(...boxes.map((x) => x.top)), bottom: Math.max(...boxes.map((x) => x.bottom)),
    };
    pop.append(partHighlight(pop, b, 'pop-reading'));
  }
}

// The element showing the card's Thai as text right now, for lighting it up as it's spelt (null when
// that side has none: English → Thai's front, Listen's sound button). Flashcards and Recall alike:
// Thai → English shows it on the front and again on the back; the other two on the back only.
export function cardThaiShown() {
  if (!state.showingBack) return state.direction === 'th-en' ? els.thai : null;
  return state.direction === 'en-th' ? els.english : els.backThai;
}
export function recallThaiShown() {
  const r = state.review;
  if (!r?.current) return null;
  if (!r.flipped) return r.current.dir === 'th-en' ? els.reviewPrompt : null;
  return r.current.dir === 'en-th' ? els.reviewMain : els.reviewBackThai;
}
// speakSpelling's onStep for a card: light each part on the side showing when the spelling began.
export function lightOnCard(el) {
  return el ? (step) => lightParts(el, step?.at) : undefined;
}

// Text metrics in the big word's own font (canvas), for the height of a letter or a letter + mark.
function measureGlyphs(el, text) {
  glyphCanvas ||= document.createElement('canvas').getContext('2d');
  const cs = getComputedStyle(el);
  glyphCanvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return glyphCanvas.measureText(text);
}

// A brief highlight over the part that was tapped (boxes: each of a whole vowel's parts), so it's
// clear what the tap found.
export function flashPart(pop, boxes) {
  pop.querySelectorAll('.pop-hit').forEach((x) => x.remove());
  for (const b of boxes) {
    const hl = partHighlight(pop, b, 'pop-hit');
    pop.append(hl);
    setTimeout(() => hl.remove(), 900);
  }
}

// A highlight over box b (page coordinates), placed in the pop-up.
function partHighlight(pop, b, className) {
  const p = pop.getBoundingClientRect();
  const hl = Object.assign(document.createElement('span'), { className });
  Object.assign(hl.style, { left: `${b.left - p.left - pop.clientLeft}px`, top: `${b.top - p.top - pop.clientTop}px`, width: `${b.right - b.left}px`, height: `${b.bottom - b.top}px` });
  return hl;
}

// A phrase card's words (its `words`: card keys, from the story builder), or null for a single word.
export function phraseWords(card) {
  if (!(card.words?.length > 1)) return null;
  const words = card.words.map((k) => state.cardIndex.get(k)?.card);
  return words.every(Boolean) ? words : null;
}

// Where each word is in the phrase's Thai, [start, end), spaces not counting: a word list leaves out the
// space between a saying's halves (รักวัวให้ผูก รักลูกให้ตี), and ช้าๆ's card stands for ช้า ๆ (2026-11-22,
// when the idioms got theirs). Null if they don't spell it.
export function phraseSpans(thai, words) {
  const spans = [];
  let i = 0;
  for (const w of words) {
    const want = w.thai.replace(/ /g, '');
    while (thai[i] === ' ') i++;
    const start = i;
    for (let k = 0; k < want.length; i++) {
      if (i >= thai.length) return null;
      if (thai[i] === ' ' && k > 0) continue;
      if (thai[i] !== want[k]) return null;
      k++;
    }
    spans.push([start, i]);
  }
  return thai.slice(i).trim() ? null : spans;
}

// A phrase's Thai in a row, word by word: each word as the phrase writes it (`part` makes it), and
// between two a real space where the phrase has one, else the Word gaps space (shown only with
// Settings → List → Word gaps).
export function appendPhraseParts(td, thai, words, part) {
  const spans = phraseSpans(thai, words);
  if (!spans) {
    td.append(thai);
    return;
  }
  spans.forEach(([a, b], i) => {
    if (i) td.append(/ /.test(thai.slice(spans[i - 1][1], a)) ? ' ' : Object.assign(document.createElement('span'), { className: 'tw-gap', textContent: ' ' }));
    td.append(part(words[i], thai.slice(a, b)));
  });
}
