// The dialogs of a letter, a vowel, a tone and a mark, with the words each is in.
import { consonantClass, syllableReading } from '../spell.js';
import { CLASS_NAMES, TONE_THAI, tableTone } from '../tones.js';
import {
  alphaCards, alphaSaveButton, alphaSets, chipRow, factList, letterFacts, markGlyph, openPop, picSrc, playButton, VOWEL_FORM_OF,
  VOWEL_GROUPS, VOWEL_LIVE_SHORT, vowelParts, vowelShort,
} from './alphabet.js';
import { sayingNow, speak, speakerPress } from './audio.js';
import { toneOfTranslit } from './cards.js';
import { cardSay } from './data.js';
import { buildDictionary, dictEntries } from './dictionary.js';
import { loadVocabFreq, vocabFreq } from './known.js';
import { CHART_CLASSES, TONE_CHART, toneCard } from './lessons.js';
import { els, state } from './state.js';
import { pauseReadStories } from './stories.js';
import { toneCurve } from './tone-view.js';
import { cap, noteText, popEl, speakerIcon } from './ui.js';
import { isPhraseCard, popEnter, popFrom, popSay, showWordModal, showWordPop } from './word-dialog.js';
import { LOOKALIKE_GROUPS } from './write.js';

// A vowel's dialog: the vowel large (tap: its sound), its sound and length, its partner, the marks
// it's written with (each says its name), live or dead, and its note.
// ---------- Words a letter, vowel, tone or symbol is in ----------
// The user (2026-12-07): "at the bottom of vowels, consonants, tones symbols dialog screens please add a
// Words section which has 5 words the letter/symbol is used in, along with a load more button… ordered in
// Thai-language use frequency order so the user is more likely to see words they can use". The
// Dictionary's words (not its phrases), the most used first (frequency.json: subtitles), then those it
// hasn't, by how many topics have them. A vowel, a tone and a consonant are found by reading the word
// (syllableReading): a vowel by its syllables' vowels, whichever shape it's written in (กัน has อะ, as
// อั); a consonant as a syllable's first or last letter, not a vowel's part (อ in เอือ); a tone by the
// syllables' transliteration. A word is read only when the list gets to it, and kept.
const GLYPH_WORDS_FIRST = 5;
const GLYPH_WORDS_MORE = 10;
const glyphWordsShown = new Map(); // a dialog's id -> how many it shows (kept for ‹ back to it)
const glyphWordsFound = new Map(); // a dialog's id -> { hits, at }: its scan so far
const glyphReadings = new Map();   // Thai -> syllableReading (or null)
let glyphWordOrder = null;

function glyphWordOrderNow() {
  if (glyphWordOrder || !vocabFreq) return glyphWordOrder;
  buildDictionary();
  const rank = new Map(vocabFreq.words.map((w, i) => [w, i]));
  const reach = (e) => state.cardIndex.get(e.key)?.deckIds.length || 0;
  const byThai = new Map(); // one card a word: the everyday sense's (frequency.json's lead), or the most widely used
  for (const e of dictEntries) {
    if (isPhraseCard(e)) continue;
    const had = byThai.get(e.thai);
    const lead = vocabFreq.lead?.[e.thai];
    if (!had || (lead && e.english === lead && had.english !== lead) || (!(lead && had.english === lead) && reach(e) > reach(had))) byThai.set(e.thai, e);
  }
  const at = (e) => rank.get(e.thai) ?? Infinity;
  glyphWordOrder = [...byThai.values()].sort((a, b) => at(a) - at(b) || reach(b) - reach(a) || a.thai.length - b.thai.length);
  return glyphWordOrder;
}
const glyphReading = (e) => {
  if (!glyphReadings.has(e.thai)) glyphReadings.set(e.thai, syllableReading(e.thai, e.translit));
  return glyphReadings.get(e.thai);
};
// Every index of `str` in `text`.
const indicesOf = (text, str) => {
  const out = [];
  for (let i = text.indexOf(str); i >= 0; i = text.indexOf(str, i + 1)) out.push(...[...str].map((_, k) => i + k));
  return out;
};
// The vowel cards a syllable shows (the Vowels set's: อะ, and อั when it's written so). None for a hidden
// อะ or ออ (สบาย, บริษัท), which aren't written; คน's hidden โอะ counts, as โอะ's dialog says.
function syllableVowels(syl) {
  if (syl.hiddenA || syl.hiddenAw || (syl.hidden && syl.vowel !== 'o') || syl.ruu || syl.ri) return [];
  const t = syl.text;
  const form = syl.vowel === 'a' && t.includes('ั') ? 'อั'
    : syl.vowel === 'vv' && !/ื[่้๊๋]?อ/.test(t) ? 'อื'
      : syl.vowel === 'e' && t.includes('็') ? 'เอ็'
        : syl.vowel === 'ae' && t.includes('็') ? 'แอ็'
          : syl.vowel === 'aw' && !syl.lead && t.includes('็') ? 'อ็อ'
            : syl.vowel === 'erer' && syl.lead === 'เ' && t.includes('ิ') ? 'เอิ'
              : syl.vowel === 'erer' && syl.final?.inVowel ? 'เอย'
                : syl.vowel === 'ua' && !t.includes('ั') ? 'อว' : null;
  return form ? [syl.vowelName, form] : [syl.vowelName];
}
// Where in a syllable its vowel is written: its cards' letters but their อ (เอือ: เ ◌ื อ; ฉัน, อะ as อั:
// ◌ั), not the syllable's first consonants or its final; the whole syllable when it isn't written (คน).
function vowelAt(thai, syl, vowels) {
  const letters = new Set(vowels.flatMap((v) => [...v.replace('อ', '')]));
  let onset = [...(syl.onset?.letters || '')].length;
  const finalAt = syl.final && !syl.final.inVowel ? syl.at.findLast((i) => thai[i] === syl.final.letter) : -1;
  const hits = syl.at.filter((i) => {
    if (/[ก-ฮ]/.test(thai[i]) && onset > 0) { onset -= 1; return false; } // the syllable's first consonants
    return i !== finalAt && letters.has(thai[i]) && thai[i + 1] !== '์';
  });
  return hits.length ? hits : syl.at;
}
// What a dialog looks for, as a function of a word: the indices in its Thai to light, or null if it
// isn't there ([] when it is but where can't be said).
export const glyphMatchers = {
  text: (str) => (e) => {
    let hits = indicesOf(e.thai, str);
    if (str === 'ฯ') hits = hits.filter((i) => !indicesOf(e.thai, 'ฯลฯ').includes(i)); // ฯลฯ is its own
    if (str === 'ฤ') hits = hits.filter((i) => e.thai[i + 1] !== 'ๅ');
    return hits.length ? hits : null;
  },
  consonant: (ch) => (e) => {
    if (!e.thai.includes(ch)) return null;
    const r = glyphReading(e);
    if (!r) return indicesOf(e.thai, ch);
    const hits = r.flatMap((syl) => {
      const used = syl.onset?.letters?.includes(ch) || (syl.final && !syl.final.inVowel && syl.final.letter === ch);
      return used ? syl.at.filter((i) => e.thai[i] === ch) : [];
    });
    return hits.length ? hits : null;
  },
  vowel: (v) => (e) => {
    const r = glyphReading(e);
    const hits = r ? r.flatMap((syl) => { const vs = syllableVowels(syl); return vs.includes(v) ? vowelAt(e.thai, syl, vs) : []; }) : [];
    return hits.length ? hits : null;
  },
  tone: (tone) => (e) => {
    const r = glyphReading(e);
    if (!r) return (e.translit || '').split(/[-\s]+/).some((tl) => tl && toneOfTranslit(tl) === tone) ? [] : null;
    const hits = r.flatMap((syl) => (toneOfTranslit(syl.tl) === tone ? syl.at : []));
    return hits.length ? hits : null;
  },
};
// The word, its matching part in the accent colour: whole clusters (a consonant and the marks on it),
// as a mark coloured apart from its consonant can be drawn loose (a dotted circle) in some browsers.
function glyphWordThai(thai, hits) {
  const on = new Set();
  const mark = (i) => /[ัิ-ฺ็-๎]/.test(thai[i] || '');
  for (let i of hits) {
    while (i > 0 && mark(i)) i -= 1;
    on.add(i);
    for (let k = i + 1; mark(k); k++) on.add(k);
  }
  const span = popEl('span', 'letter-word-th');
  span.lang = 'th';
  for (let i = 0; i < thai.length;) {
    let k = i;
    while (k < thai.length && on.has(k) === on.has(i)) k += 1;
    span.append(on.has(i) ? popEl('b', 'glyph-hit', thai.slice(i, k)) : thai.slice(i, k));
    i = k;
  }
  return span;
}
// The section: a heading, the words, Show more. Filled when frequency.json is in (it's cached offline).
export function glyphWordsSection(id, title, match) {
  const box = popEl('section', 'glyph-words');
  const list = popEl('div', 'glyph-words-list');
  const more = popEl('button', 'ghost letter-all glyph-words-more', 'Show more');
  more.type = 'button';
  more.hidden = true;
  box.append(popEl('p', 'letter-words-head', title), list, more);
  const fill = () => {
    const order = glyphWordOrderNow();
    if (!order) return;
    const want = glyphWordsShown.get(id) || GLYPH_WORDS_FIRST;
    const found = glyphWordsFound.get(id) || { hits: [], at: 0 };
    glyphWordsFound.set(id, found);
    while (found.hits.length <= want && found.at < order.length) {
      const e = order[found.at++];
      const hits = match(e);
      if (hits) found.hits.push({ e, hits });
    }
    list.replaceChildren(...found.hits.slice(0, want).map(({ e, hits }) => {
      const b = popEl('button', 'letter-word');
      b.type = 'button';
      const meta = popEl('span', 'letter-word-meta');
      meta.append(popEl('span', 'letter-word-tr', e.translit || ''), popEl('span', 'letter-word-en', e.english));
      b.append(glyphWordThai(e.thai, hits), meta);
      b.addEventListener('click', () => showWordPop(null, e));
      return b;
    }));
    if (!found.hits.length) list.append(popEl('p', 'letter-note', 'None of the app\'s words have it yet.'));
    more.hidden = found.hits.length <= want;
  };
  more.addEventListener('click', () => {
    glyphWordsShown.set(id, (glyphWordsShown.get(id) || GLYPH_WORDS_FIRST) + GLYPH_WORDS_MORE);
    fill();
  });
  if (glyphWordOrderNow()) fill();
  else loadVocabFreq().then(fill);
  return box;
}

export function showVowelPop(anchor, c) {
  popSay(cardSay(c));
  const short = vowelShort(c.thai);
  const big = document.createElement('button');
  big.type = 'button';
  big.className = 'letter-big' + ([...c.thai].length > 2 ? ' wide' : '');
  big.lang = 'th';
  big.textContent = c.thai;
  big.title = `Say ${c.thai}`;
  big.addEventListener('click', () => speak(cardSay(c)));
  const hero = Object.assign(document.createElement('div'), { className: 'letter-hero' });
  hero.append(big);
  const facts = factList();
  facts.add('Sound', `${c.english.split(' — ')[0]}, ${short ? 'short' : 'long'}`);
  const group = VOWEL_GROUPS.find((g) => g.includes(c.thai)) || [];
  const mates = alphaSets.vowels.cards.filter((o) => o !== c && group.includes(o.thai));
  const sameSound = mates.filter((o) => ['ใอ', 'ไอ'].includes(o.thai) && ['ใอ', 'ไอ'].includes(c.thai));
  const partner = group.length === 2 ? mates : [];
  if (partner.length) facts.add(short ? 'Long partner' : 'Short partner', chipRow(partner, (o) => `${o.thai}: ${o.english}`, (o) => showVowelPop(null, o)));
  if (sameSound.length) facts.add('Same sound', chipRow(sameSound, (o) => `${o.thai}: ${o.english}`, (o) => showVowelPop(null, o)));
  // A shape before a final and its vowel, linked both ways (VOWEL_FORM_OF).
  const vowelCard = (v) => alphaSets.vowels.cards.find((o) => o.thai === v);
  const base = vowelCard(VOWEL_FORM_OF[c.thai]);
  const forms = Object.keys(VOWEL_FORM_OF).filter((f) => VOWEL_FORM_OF[f] === c.thai).map(vowelCard).filter(Boolean);
  if (base) facts.add('Without a final', chipRow([base], (o) => `${o.thai}: ${o.english}`, (o) => showVowelPop(null, o)));
  if (forms.length) facts.add('Before a final', chipRow(forms, (o) => `${o.thai}: ${o.english}`, (o) => showVowelPop(null, o)));
  if (c.thai === 'โอะ') facts.add('Before a final', 'Not written: คน khon');
  const parts = vowelParts(c.thai);
  if (parts.length) {
    const box = Object.assign(document.createElement('div'), { className: 'letter-chips' });
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      const twice = parts[i + 1] === name;
      if (twice) i += 1;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mark-chip';
      b.append(Object.assign(document.createElement('span'), { className: 'mark-glyph', lang: 'th', textContent: markGlyph(name) }),
        Object.assign(document.createElement('span'), { lang: 'th', textContent: name + (twice ? ' ×2' : '') }));
      b.title = `Say ${name}`;
      b.addEventListener('click', () => speak(name));
      box.append(b);
    }
    facts.add('Written with', box);
  }
  facts.add('Syllable', base ? (c.thai.endsWith('ย') ? 'Live: ย is its final' : 'Live or dead by its final')
    : short && !VOWEL_LIVE_SHORT.has(c.thai) ? 'Dead when nothing follows (a short vowel)' : 'Live');
  const items = [hero, playButton(cardSay(c), `Play ${c.thai}`, alphaSaveButton({ ...c, alphaSet: 'vowels' })), facts];
  if (c.note) items.push(noteText(Object.assign(document.createElement('p'), { className: 'letter-note' }), c.note));
  items.push(glyphWordsSection(`vowel:${c.thai}`, `Words with ${c.thai}`,
    ['ฤ', 'ฤๅ'].includes(c.thai) ? glyphMatchers.text(c.thai) : glyphMatchers.vowel(c.thai)));
  openPop(anchor, c.translit, c.english, items, () => showVowelPop(anchor, c));
}

// A tone's dialog: its curve, its Thai name, how it sounds (The Five Tones), what gives it in the
// chart, and the Read the Tone syllables with it.
export function showTonePop(anchor, tone) {
  const card = toneCard(tone);
  if (card) popSay(cardSay(card));
  const curve = toneCurve(tone);
  curve.classList.add('tone-big');
  const items = [curve];
  if (card) items.push(playButton(cardSay(card), `Play ${card.thai}`));
  const facts = factList();
  if (card) facts.add('Example', Object.assign(document.createElement('span'), { lang: 'th', textContent: card.thai }), ` ${card.translit}`);
  const how = Object.assign(document.createElement('div'), { className: 'letter-chips' });
  for (const [column, label, syls] of TONE_CHART) {
    syls.forEach((syl, i) => {
      if (!syl || tableTone(CHART_CLASSES[i], column) !== tone) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mark-chip';
      b.title = `${cap(CLASS_NAMES[CHART_CLASSES[i]])} class, ${label}`;
      // "mid + ไม้โท", or "low, dead, long"
      const how1 = document.createElement('span');
      how1.append(`${CLASS_NAMES[CHART_CLASSES[i]]}${column.length === 1 ? ' + ' : `, ${label.toLowerCase()}`}`);
      if (column.length === 1) how1.append(Object.assign(document.createElement('span'), { lang: 'th', textContent: label }));
      b.append(Object.assign(document.createElement('span'), { className: 'mark-glyph', lang: 'th', textContent: syl }), how1);
      b.addEventListener('click', () => speak(syl));
      how.append(b);
    });
  }
  facts.add('Made by', how);
  items.push(facts);
  if (card?.note) items.push(noteText(Object.assign(document.createElement('p'), { className: 'letter-note' }), card.note));
  // Words with the tone, the most used first (replacing Read the Tone's eight chips, 2026-12-07).
  items.push(glyphWordsSection(`tone:${tone}`, `Words with a ${tone} tone`, glyphMatchers.tone(tone)));
  openPop(anchor, TONE_THAI[tone], card ? card.english : `${tone} tone`, items, () => showTonePop(anchor, tone));
}

// A tone mark's dialog: the mark large (tap: its name), and the tone it gives each class.
export function showMarkPop(anchor, c) {
  popSay(cardSay(c));
  const mark = c.thai.replace('◌', '');
  const big = document.createElement('button');
  big.type = 'button';
  big.className = 'letter-big';
  big.lang = 'th';
  big.textContent = c.thai;
  big.title = `Say ${c.say || ''}`;
  big.addEventListener('click', () => speak(cardSay(c)));
  const hero = Object.assign(document.createElement('div'), { className: 'letter-hero' });
  hero.append(big);
  const facts = factList();
  const row = TONE_CHART.find(([column]) => column === mark);
  CHART_CLASSES.forEach((cls, i) => {
    const tone = tableTone(cls, mark);
    const syl = row?.[2][i];
    const value = document.createElement('span');
    if (!tone) value.textContent = 'not used';
    else {
      value.append(Object.assign(document.createElement('span'), { className: `tone-${tone}`, textContent: `${tone} tone` }));
      if (syl) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mark-chip';
        b.style.marginLeft = '10px';
        b.append(Object.assign(document.createElement('span'), { className: 'mark-glyph', lang: 'th', textContent: syl }));
        b.title = `Say ${syl}`;
        b.addEventListener('click', () => speak(syl));
        value.append(b);
      }
    }
    facts.add(`${cap(CLASS_NAMES[cls])} class`, value);
  });
  const items = [hero, playButton(cardSay(c), `Play ${c.say || c.thai}`), facts];
  if (c.note) items.push(noteText(Object.assign(document.createElement('p'), { className: 'letter-note' }), c.note));
  items.push(glyphWordsSection(`mark:${mark}`, `Words with ${c.thai}`, glyphMatchers.text(mark)));
  openPop(anchor, c.translit, c.english, items, () => showMarkPop(anchor, c));
}

// The letter's dialog, in the word dialog's frame (so closing, Escape and the backdrop are its):
// the letter, large (tap: its name), its picture, its class, sound, letters with the same sound
// and letters it looks like (each opens that letter's), its note, and a few words that start with it.
export function showLetterPop(anchor, c) {
  if (state.storyReading.active) pauseReadStories();
  popSay(cardSay(c));
  popFrom(anchor);
  const f = letterFacts(c);
  els.wordModalTr.textContent = c.translit;
  els.wordModalEn.textContent = c.english;
  const hero = document.createElement('div');
  hero.className = 'letter-hero';
  const big = document.createElement('button');
  big.type = 'button';
  big.className = 'letter-big';
  big.lang = 'th';
  big.textContent = c.thai;
  big.title = `Say ${c.say || c.thai}`;
  big.addEventListener('click', () => speak(cardSay(c)));
  hero.append(big);
  if (c.pic) {
    const img = document.createElement('img');
    img.className = 'letter-pic';
    img.src = picSrc(c.pic);
    img.alt = f.word || '';
    hero.append(img);
  }
  const actions = document.createElement('div');
  actions.className = 'pop-actions';
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'row-speak' + (sayingNow(cardSay(c)) ? ' playing' : '');
  play.dataset.say = cardSay(c);
  play.title = `Play ${c.say || c.thai}`;
  play.setAttribute('aria-label', play.title);
  play.append(speakerIcon());
  play.addEventListener('click', () => speakerPress(play, cardSay(c)));
  actions.append(play, alphaSaveButton({ ...c, alphaSet: 'consonants' }));

  const facts = document.createElement('dl');
  facts.className = 'letter-facts';
  const fact = (label, ...value) => {
    const dd = document.createElement('dd');
    dd.append(...value);
    facts.append(Object.assign(document.createElement('dt'), { textContent: label }), dd);
  };
  const chips = (letters) => {
    const box = document.createElement('div');
    box.className = 'letter-chips';
    for (const other of letters) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `letter-chip cls-${CLASS_NAMES[consonantClass(other.thai)] || 'mid'}`;
      b.lang = 'th';
      b.textContent = other.thai;
      b.title = `${other.thai}: ${other.english}`;
      b.addEventListener('click', () => showLetterPop(null, other));
      box.append(b);
    }
    return box;
  };
  fact('Name', Object.assign(document.createElement('span'), { lang: 'th', textContent: c.say || c.thai }), ` ${c.translit}`);
  const clsName = CLASS_NAMES[f.cls];
  if (clsName) fact('Class', Object.assign(document.createElement('span'), { className: `cls-${clsName}`, textContent: `● ${clsName[0].toUpperCase()}${clsName.slice(1)}` }));
  fact('Sound', f.obsolete ? 'No longer used' : /silent/.test(f.sound) ? 'Silent: it carries a vowel'
    : `${f.sound} at the start; ${f.final ? `${f.final} at the end` : 'never at the end'}`);
  const same = alphaCards.filter((o) => o !== c && !/silent/.test(f.sound) && o.english.split(' — ')[0] === f.sound);
  if (same.length) fact('Same sound', chips(same));
  const looks = LOOKALIKE_GROUPS.find((g) => g.includes(c.thai)) || [];
  const alike = alphaCards.filter((o) => o !== c && looks.includes(o.thai));
  if (alike.length) fact('Looks like', chips(alike));

  const parts = [hero, actions, facts];
  if (c.note) parts.push(noteText(Object.assign(document.createElement('p'), { className: 'letter-note' }), c.note));
  // Words with it, the most used first, and Show more (glyphWordsSection, 2026-12-07; until then five
  // that start with it, by how many topics have them). The button to the Dictionary's page of those that
  // start with it went the same day (the user: "please remove the 'All 630 starting...' button").
  parts.push(glyphWordsSection(`letter:${c.thai}`, `Words with ${c.thai}`, glyphMatchers.consonant(c.thai)));
  popEnter(() => showLetterPop(anchor, c), { home: true });
  els.wordModalBody.replaceChildren(...parts);
  showWordModal();
  els.wordModalBody.scrollTop = 0;
  els.wordModalClose.focus({ preventScroll: true });
}
