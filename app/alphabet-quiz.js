// Alphabet, Quiz: its eight drills.
import { syllableReading } from '../spell.js';
import { toneBreakdown } from '../tones.js';
import { alphaPageNow, VOWEL_CHANGES } from './alphabet-learn.js';
import { alphaCards, alphaSets, letterFacts } from './alphabet.js';
import { listenButton, sayingNow, speak, stopAudio } from './audio.js';
import { arrivingQuiet, toneOfTranslit } from './cards.js';
import { clfEl, clfThai } from './classifiers.js';
import { cardKey, cardSay } from './data.js';
import { progressDays } from './day-log.js';
import { toggleGrammarMenu, topicMenu } from './grammar-page.js';
import { vocabIndex } from './known.js';
import { RATE_DAYS } from './progress.js';
import { dayLog } from './review.js';
import { renderDeckButton } from './scopes.js';
import { els, state } from './state.js';
import { autoNextOn, getPreferences, getSettings, loadStore, saveStore, setPreferences } from './store.js';
import { fitAnswerWords, fitToneWord, toneHearable, weighted } from './tones-page.js';
import { cap, fmtCount, plural, shuffled } from './ui.js';
import { showWordPop } from './word-dialog.js';
import { usageOf } from './wordlist.js';

// ---------- the Alphabet's Quiz (2026-12-19) ----------
// The user: "In tones, I find the Read and Listen tasks/games very handy. Can we have something similar in Alphabet, to
// learn some of the things in Alphabet/Learn. For me, the rules around finals and vowels around finals need drilling.
// Beginners may have other requirements ... maybe one page with multiple learning options to start". So a fifth page,
// Quiz, in Read's frame (#alpha-quiz, the same classes), its drills on the topic button (five don't fit a second row):
//   vowel   a word of one syllable with no final: which vowel is it?
//   length  a word of one syllable: is its vowel short or long?
//   closed  one with a final: which vowel, the eight that change shape (VOWEL_CHANGES) asked twice as often.
//   final   a word's last letter: which sound it ends in, its own sound at the start among the answers (ส: -s).
//   hidden  two consonants in a row: nothing between them (a blend, a silent ห or ร), a short a, a short o, or ɔɔ.
//   say     a word of one to three syllables: which of four transliterations, the wrong ones a slip each (sayVariants).
//   breaks  a story's line of three or four words, written unbroken: which of four ways of splitting it.
//   rr      a word with รร: is the pair a short a (a final follows), an (none does), or two ร of two syllables (2026-12-20).
//   ear     a word is said and not shown: which of two that differ by one sound and have one tone (aqEarPairs).
// The words are the topics' own, the most used first, read by spell.js as the word dialog reads them, so nothing is
// written out by hand. What's missed is asked more (the day's log, aq, by drill: a vowel, a last letter, a kind of pair),
// and a miss comes back three questions on. Not said till answered: its sound would give the answer away.
export const ALPHA_QUIZZES = [
  ['vowel', 'Vowels', 'A word with no final: which vowel is it?'],
  ['length', 'Short or long', 'A word: is its vowel short or long?'],
  ['closed', 'Vowels before a final', 'The shapes that change: วัน, พวก, เดิน, คน'],
  ['final', 'Final sounds', 'A word’s last letter: how is it said? รถ, อาหาร'],
  ['hidden', 'Unwritten vowels', 'Two consonants in a row: a, o, or nothing?'],
  // (2026-12-20, the user, of กรรม: "why is the double ร silent here?", then, to a section on it in Learn: "yes, plus add a quiz")
  ['rr', 'Double ร', 'รร in a word: a, an, or two ร? กรรม, บรรทัด'],
  // Three more (2026-12-19, the user's "1-3 sound good", of the quizzes the app didn't have), with no steps:
  ['say', 'Whole words', 'A word: which of four is how it’s said?'],
  ['breaks', 'Word breaks', 'A line with no spaces: where do its words end?'],
  ['ear', 'Sounds by ear', 'A word is said: which of two that sound alike?'],
];
const AQ_NO_STEPS = new Set(['say', 'breaks', 'ear']); // their row of Step by step | Just the answer is kept, empty, so nothing moves
export const alphaQuizNow = () => (ALPHA_QUIZZES.some(([id]) => id === getPreferences().alphaQuiz) ? getPreferences().alphaQuiz : ALPHA_QUIZZES[0][0]);
export const onAlphaQuiz = () => state.view === 'alphabet' && alphaPageNow() === 'quiz';
const AQ_EACH = 40; // a vowel's, a letter's or a kind's most used words in play
const AQ_FINALS = ['k', 't', 'p', 'n', 'm', 'ng']; // the glides ย and ว are their own letters: not asked
const AQ_FINAL_WHY = { k: 'ก, ข, ค and ฆ all end as -k.', t: 'Every d, t, th, s, j and ch letter ends as -t.', p: 'บ, ป, พ, ฟ and ภ all end as -p.',
  n: 'น, ณ, ญ, ร, ล and ฬ all end as -n.', m: 'ม is the only letter for -m.', ng: 'ง is the only letter for -ng.' };
const AQ_BLENDS = new Set(['กร', 'กล', 'กว', 'ขร', 'ขล', 'ขว', 'คร', 'คล', 'คว', 'ตร', 'ปร', 'ปล', 'ผล', 'พร', 'พล']); // Learn's fifteen
const AQ_LIVE = new Set(['อำ', 'ใอ', 'ไอ', 'เอา']); // neither short nor long to ask about: they end in a sound of their own
const AQ_PARTNER = Object.fromEntries([['อะ', 'อา'], ['อิ', 'อี'], ['อึ', 'อือ'], ['อุ', 'อู'], ['เอะ', 'เอ'], ['แอะ', 'แอ'], ['โอะ', 'โอ'], ['เอาะ', 'ออ'], ['เออะ', 'เออ']].flatMap(([a, b]) => [[a, b], [b, a]]));
// A vowel's wrong answers: the ones it's taken for (its partner, a like shape, a like sound), before any others.
const AQ_NEAR = {
  อะ: ['อา', 'โอะ', 'อัว'], อา: ['อะ', 'ออ', 'อัว'], อัว: ['อะ', 'ออ', 'โอะ'], โอะ: ['อะ', 'ออ', 'โอ'], ออ: ['โอะ', 'เอาะ', 'อัว'], โอ: ['โอะ', 'ออ', 'เอา'],
  เออ: ['เอ', 'อิ', 'เอือ'], เอ: ['เอะ', 'แอ', 'เออ'], เอะ: ['เอ', 'แอะ', 'อิ'], แอ: ['แอะ', 'เอ', 'อา'], แอะ: ['แอ', 'เอะ', 'อะ'], เอาะ: ['ออ', 'โอะ', 'เอา'],
  อือ: ['อึ', 'อี', 'เอือ'], อึ: ['อือ', 'อิ', 'อุ'], อิ: ['อี', 'อึ', 'เอะ'], อี: ['อิ', 'อือ', 'เอีย'], อุ: ['อู', 'โอะ', 'อึ'], อู: ['อุ', 'อัว', 'โอ'],
  เอีย: ['อี', 'เอือ', 'เอ'], เอือ: ['อือ', 'เอีย', 'เออ'], เอา: ['อา', 'เอาะ', 'เอ'], ไอ: ['ใอ', 'เอ', 'แอ'], ใอ: ['ไอ', 'เอ', 'โอ'], อำ: ['อา', 'อะ', 'อัว'],
};
const AQ_HIDDEN = { none: ['Nothing', 'Nothing'], a: ['a', 'Short a'], o: ['o', 'Short o'], aw: ['ɔɔ', 'Long ɔɔ'] }; // (shorter 2026-12-19: "✗ Nothing between them, not a short a · 3 of 10 right" was cut) // an answer's button, and the line once answered
const AQ_RR = { a: ['a', 'Said a'], an: ['an', 'Said an'], apart: ['Two ร', 'Two separate ร'] }; // as AQ_HIDDEN
const AQ_RR_SHARE = { a: 3, an: 3, apart: 1.2 };
const AQ_HIDDEN_SHARE = { a: 3, o: 2, blend: 3, lead: 1.5, silent: 1, aw: 0.7 }; // how often each kind of pair, before what's missed
// A vowel's sound, from its card in the Alphabet's Vowels ("aa — long …").
const aqVowelSound = (name) => alphaSets.vowels?.cards.find((c) => c.thai === name)?.english.split(' — ')[0] || '';
const aqChange = (name) => VOWEL_CHANGES.find(([alone]) => alone === name) || null;

// Whole words' wrong answers: the word's transliteration with one slip, the ones the spelling invites first (a last
// letter said as it starts a syllable: ร as -r, ส as -s; an unwritten a left out, or said o; an o said a; a blend
// said apart), then a vowel's length or a first consonant's puff of air. The tone marks stay: the tone is Tones' job.
const AQ_ONSET_SWAP = { th: 't', t: 'th', kh: 'g', g: 'kh', ph: 'p', p: 'ph', ch: 'j', j: 'ch', d: 't', b: 'p' };
function sayVariants(card, syls) {
  const parts = card.translit.normalize('NFD').split('-');
  if (parts.length !== syls.length) return [];
  const split = (x) => /^([^aeiouɛɔəʉ]*)((?:[aeiouɛɔəʉ][\u0300-\u036f]*)+)(.*)$/.exec(x);
  const first = [], rest = [];
  const add = (list, i, x) => { if (x && x !== parts[i]) list.push(parts.map((y, j) => (j === i ? x : y)).join('-').replace(/-?\u0000-?/, '').normalize('NFC')); };
  parts.forEach((part, i) => {
    const m = split(part);
    const syl = syls[i];
    if (!m) return;
    const [, on, nuc, fin] = m;
    const bare = nuc.replace(/[\u0300-\u036f]/g, '');
    const mark = nuc.match(/[\u0300-\u036f]/)?.[0] || '';
    // The last letter, said as it starts a syllable.
    const letter = syl.final?.letter && !syl.final.inVowel ? alphaCards.find((c) => c.thai === syl.final.letter) : null;
    const own = letter ? letterFacts(letter).sound : '';
    if (fin && /^[a-z]{1,2}$/.test(own) && own !== fin && !'yw'.includes(own)) add(first, i, on + nuc + own);
    if (syl.hiddenA && parts[i + 1]) { // สบาย: sbaai, sò-baai
      first.push(parts.map((y, j) => (j === i ? on : y)).join('-').replace(`${on}-`, on).normalize('NFC'));
      add(first, i, on + nuc.replace('a', 'o') + fin);
    } else if (syl.hidden && bare === 'o') add(first, i, on + nuc.replace('o', 'a') + fin); // คน: khan
    if (syl.onset.letters.length === 2 && AQ_BLENDS.has(syl.onset.letters) && on.length > 1) add(first, i, `${on.slice(0, -1)}à-${on.slice(-1)}${nuc}${fin}`); // ปลา: pà-laa
    if (bare.length === 2 && bare[0] === bare[1]) add(rest, i, on + bare[0] + mark + fin);
    else if (bare.length === 1) add(rest, i, on + bare + mark + bare + fin);
    const swap = Object.keys(AQ_ONSET_SWAP).sort((x, y) => y.length - x.length).find((k) => on.startsWith(k));
    if (swap) add(rest, i, AQ_ONSET_SWAP[swap] + on.slice(swap.length) + nuc + fin);
  });
  const right = card.translit.normalize('NFC');
  return [...new Set([...first, ...rest])].filter((x) => x !== right).map((x, n) => ({ tl: x, first: n < first.length }));
}
// Word breaks' wrong answers: a break moved one letter left or right. Not one whose every piece is a word too
// (ตา|กลม against ตาก|ลม), which would be a second right answer.
// The harder ones (2026-12-19: a break moved by a letter leaves a piece no syllable could be, "ค · นเข้าออก", and can be
// ruled out without knowing a word) break at syllables' edges only: two words run together, a word of two syllables
// cut in two, or a break moved a syllable along. Those are `hard`, and are dealt first (alphaQuizOptions).
function breakVariants(words, cards = []) {
  const known0 = vocabIndex();
  const units = [], ends = new Set(); // the line's syllables, and after which of them a word ends
  words.forEach((w, i) => {
    const syls = cards[i] ? syllableReading(w, cards[i].translit) : null;
    const whole = syls?.length > 1 && syls.every((x, j) => x.len > 0 && x.start === (j ? syls[j - 1].start + syls[j - 1].len : 0)) && syls[syls.length - 1].start + syls[syls.length - 1].len === w.length;
    units.push(...(whole ? syls.map((x) => w.slice(x.start, x.start + x.len)) : [w]));
    ends.add(units.length);
  });
  ends.delete(units.length);
  const hard = new Set();
  const offer = (set) => {
    const v = [];
    let from = 0;
    for (let i = 1; i <= units.length; i += 1) if (i === units.length || set.has(i)) { v.push(units.slice(from, i).join('')); from = i; }
    if (v.length > 1 && v.length <= 5 && !v.every((x) => known0.has(x)) && v.join('|') !== words.join('|')) hard.add(v.join('|'));
  };
  const free = [...Array(units.length).keys()].slice(1).filter((i) => !ends.has(i));
  for (const b of ends) {
    offer(new Set([...ends].filter((x) => x !== b))); // two words run together
    for (const f of free) if (Math.abs(f - b) <= 2) offer(new Set([...ends].filter((x) => x !== b).concat(f))); // a break moved
  }
  for (const f of free) offer(new Set([...ends, f])); // a word cut in two
  return [...[...hard].map((s) => ({ s, hard: true })), ...breakLetterVariants(words).filter((x) => !hard.has(x)).map((s) => ({ s, hard: false }))];
}
function breakLetterVariants(words) {
  const cluster = /[\u0e01-\u0e2e\u0e30\u0e32\u0e33\u0e40-\u0e44][\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]*|./gu;
  const known = vocabIndex();
  const out = new Set();
  for (let i = 0; i < words.length - 1; i += 1) {
    const a = words[i].match(cluster), b = words[i + 1].match(cluster);
    const moved = [];
    if (a.length > 1) moved.push([a.slice(0, -1).join(''), a[a.length - 1] + words[i + 1]]);
    if (b.length > 1) moved.push([words[i] + b[0], b.slice(1).join('')]);
    for (const [x, y] of moved) {
      if (/^[\u0e30\u0e32\u0e33]/.test(y)) continue; // a word can't start with ะ, า or ำ: too easy to rule out
      const v = [...words.slice(0, i), x, y, ...words.slice(i + 2)];
      if (!v.every((w) => known.has(w))) out.add(v.join('|'));
    }
  }
  return [...out];
}
// Sounds by ear's pairs: two words of one syllable and one tone whose transliterations differ by one sound: a vowel's
// length, a first consonant, a vowel, a last consonant. [key (the two sounds: "t / th"), card, card], the most used first.
const AQ_EAR = { onset: [['g', 'kh'], ['t', 'th'], ['p', 'ph'], ['j', 'ch'], ['d', 't'], ['b', 'p'], ['n', 'ng']],
  vowel: [['ʉ', 'u'], ['ʉʉ', 'uu'], ['əə', 'ee'], ['əə', 'oo'], ['ɛɛ', 'ee'], ['ɛ', 'e'], ['ɔɔ', 'oo'], ['ɔ', 'o'], ['ʉa', 'ua'], ['ʉa', 'ia']],
  final: [['k', 't'], ['t', 'p'], ['k', 'p'], ['n', 'ng'], ['n', 'm'], ['m', 'ng']] };
// Both words of a pair are ones met often (in AQ_EAR_COMMON topics or more): a rare one beside a common one gave the
// answer away once seen (นม milk against งม "to grope for underwater"), and isn't worth learning here (2026-12-19).
// A contrast left with under three pairs that way keeps its three best.
const AQ_EAR_COMMON = 4;
function aqEarPairs(words) {
  const at = new Map(); // "tone|onset|vowel|final" -> its first (most used) word
  const uses = new Map(words.map((w) => [w.card, w.n]));
  const parsed = [];
  for (const { card: c } of words) {
    const m = /^([^aeiouɛɔəʉ]*)([aeiouɛɔəʉ]+)([^aeiouɛɔəʉ]*)$/.exec(c.translit.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
    if (!m) continue;
    const w = { c, tone: toneOfTranslit(c.translit), on: m[1], v: m[2], fin: m[3] };
    const k = [w.tone, w.on, w.v, w.fin].join('|');
    if (!at.has(k)) { at.set(k, c); parsed.push(w); }
  }
  const out = [];
  const pair = (key, w, on, v, fin) => { const o = at.get([w.tone, on, v, fin].join('|')); if (o && o.thai !== w.c.thai) out.push([key, w.c, o]); };
  for (const w of parsed) {
    if (/^(.)\1$/.test(w.v)) pair(`${w.v[0]} / ${w.v}`, w, w.on, w.v[0], w.fin); // long against short, once
    for (const [x, y] of AQ_EAR.onset) if (w.on === x) pair(`${x} / ${y}`, w, y, w.v, w.fin);
    for (const [x, y] of AQ_EAR.vowel) if (w.v === x) pair(`${x} / ${y}`, w, w.on, y, w.fin);
    for (const [x, y] of AQ_EAR.final) if (w.fin === x) pair(`-${x} / -${y}`, w, w.on, w.v, y);
  }
  const least = (p) => Math.min(uses.get(p[1]), uses.get(p[2]));
  const byKey = new Map();
  for (const p of out) byKey.set(p[0], [...(byKey.get(p[0]) || []), p]);
  return [...byKey.values()].flatMap((list) => {
    list.sort((a, b) => least(b) - least(a));
    return list.filter((p, i) => i < 3 || least(p) >= AQ_EAR_COMMON);
  });
}
const aqEarWhy = (key) => (/^(.) \/ \1\1$/.test(key) ? 'Only the vowel’s length differs.'
  : ['g / kh', 't / th', 'p / ph', 'j / ch'].includes(key) ? `${key.split(' / ')[1]} has a puff of air, and ${key.split(' / ')[0]} has none.`
  : ['d / t', 'b / p'].includes(key) ? `${key[0]} is voiced. ${key.slice(-1)} isn’t, and has no puff of air.`
  : key === 'n / ng' ? 'ng is the end of “sing”, said at the start.'
  : key.startsWith('-') ? (/[ktp]/.test(key) ? 'Hear where the mouth closes at the end.' : 'Only the last sound differs.')
  : key.includes('ʉ') ? 'ʉ is said with the lips spread, not rounded.' : key.includes('ə') ? 'əə is the vowel of “her”, with the lips relaxed.' : 'The mouth is wider open for the first of the two.');

// The drills' words, by what each asks (a vowel, a last letter, a kind of pair), worked out once: a reading each.
let alphaQuizPool = null;
function alphaQuizPools() {
  if (alphaQuizPool?.decks === state.decks) return alphaQuizPool.by;
  const by = { vowel: {}, length: {}, closed: {}, final: {}, hidden: {}, rr: {}, say: {}, breaks: {}, ear: {} };
  const put = (drill, key, q, most = AQ_EACH) => { const list = (by[drill][key] ||= []); if (list.length < most) list.push({ drill, key, ...q }); };
  const ones = []; // the words of one syllable, for Sounds by ear's pairs
  const scriptIds = new Set(state.decks.filter((d) => d.category === 'Thai Script').map((d) => d.id));
  const storyIds = new Set(state.decks.filter((d) => d.passage).map((d) => d.id));
  const best = new Map(); // thai -> its most used card (addToneDrill's way)
  for (const { card, deckIds } of state.cardIndex.values()) {
    // Single words (no phrases) in Thai letters, of three syllables at most; no ์ (a letter not said is another lesson), ๆ or ฯ.
    if (card.alpha || !card.translit || !/^[ก-ฮะ-ฺเ-ๅ็-๋]+$/.test(card.thai) || /\s/.test(card.translit) || card.translit.split('-').length > 3) continue;
    // Thai Script's own cards (a vowel's name, "the -m final class"): every topic they're in is Thai Script's, the
    // stories that use them aside. (Any topic of Thai Script's, for a few hours of 2026-12-19: that dropped the 396
    // ordinary words it uses as examples, ไป, ไม่, คน.)
    if (deckIds.filter((id) => !storyIds.has(id)).every((id) => scriptIds.has(id))) continue;
    if (usageOf(cardKey(card)).length) continue; // slang, rude or regional: not words to learn the rules from
    if ((best.get(card.thai)?.n || 0) >= deckIds.length) continue;
    best.set(card.thai, { card, n: deckIds.length });
  }
  // Double ร: its own words, as the rest leave รร out and take no ◌์ (สวรรค์ is one to ask). A word of four syllables
  // and twelve letters at most with one รร. Not a pair before ณ or น at the syllable's end (สุวรรณ: a, and still "an").
  const rrBest = new Map();
  for (const { card, deckIds } of state.cardIndex.values()) {
    if (card.alpha || !card.translit || !card.thai.includes('รร') || card.thai.indexOf('รร') !== card.thai.lastIndexOf('รร') || !/^[ก-ฮะ-ฺเ-ๅ็-์]+$/.test(card.thai) || card.thai.length > 12
      || /\s/.test(card.translit) || card.translit.split('-').length > 4) continue;
    if (deckIds.filter((id) => !storyIds.has(id)).every((id) => scriptIds.has(id)) || usageOf(cardKey(card)).length) continue;
    if ((rrBest.get(card.thai)?.n || 0) < deckIds.length) rrBest.set(card.thai, { card, n: deckIds.length });
  }
  for (const { card } of [...rrBest.values()].sort((x, y) => y.n - x.n)) {
    const syls = syllableReading(card.thai, card.translit);
    if (!syls?.length || syls.some((s) => s.special)) continue;
    const at = card.thai.indexOf('รร');
    const syl = syls.find((s) => s.rr);
    const q = { card, say: cardSay(card), mark: [at, at + 1] };
    if (!syl) { if (syls.some((s) => s.start + s.len === at + 1)) put('rr', 'apart', { ...q, answer: 'apart' }); } // การ|รักษา
    else if (syl.start <= at && at < syl.start + syl.len) {
      const fin = syl.final?.len ? syl.final.letter : '';
      if (!fin) put('rr', 'an', { ...q, answer: 'an', quiet: /์/.test(card.thai.slice(at + 2, syl.start + syl.len)) });
      else if (syl.final.sound !== 'n') put('rr', 'a', { ...q, answer: 'a', finalLetter: fin });
    }
  }
  const consonant = /[ก-ฮ]/;
  for (const { card, n } of [...best.values()].sort((x, y) => y.n - x.n)) {
    const syls = syllableReading(card.thai, card.translit);
    if (!syls?.length || syls.some((s) => s.special || s.ruu || s.ri || s.rr)) continue;
    const base = { card, say: cardSay(card) };
    const one = syls.length === 1 ? syls[0] : null;
    if (one) ones.push({ card, n });
    const wrong = sayVariants(card, syls);
    if (wrong.length >= 3 && card.translit.length <= 14) put('say', String(syls.length), { ...base, answer: card.translit, wrong, saidAs: syls.map((x) => x.said).join(' ') }, 150);
    const last = syls[syls.length - 1];
    // One syllable, its vowel written: which vowel, and short or long. Not one said another length than it's written
    // (เล่น, ได้), nor the vowel's own name.
    if (one && card.thai !== one.vowelName && !one.hiddenA && !one.hiddenAw && !(one.hidden && one.vowel !== 'o')) {
      const t = toneBreakdown(card.thai, card.translit)?.[0];
      const name = one.vowelName;
      const closed = !!one.final?.letter;
      if (t && (AQ_LIVE.has(name) || t.long === t.writtenLong)) {
        const q = { ...base, closed, finalLetter: one.final?.letter || '', long: t.long, onset: one.onset.letters };
        put(closed ? 'closed' : 'vowel', name, { ...q, answer: name });
        if (!AQ_LIVE.has(name)) put('length', name, { ...q, answer: t.long ? 'long' : 'short' });
      }
    }
    // A last letter that's said, one of the six sounds (not a loanword's -s or -f).
    if (syls.length <= 2 && last.final?.letter && !last.final.inVowel && !last.linked && AQ_FINALS.includes(last.final.sound) && card.thai.endsWith(last.final.letter)) {
      put('final', last.final.letter, { ...base, answer: last.final.sound, mark: [card.thai.length - 1] });
    }
    // The word's first two consonants, with no vowel written between them.
    const f = syls[0];
    const L = f.onset.letters;
    const next = syls[1];
    if (f.linked || !/^[ก-ฮ]+$/.test(L)) continue;
    let kind = null;
    let pair = null;
    if (f.hiddenA || f.hiddenAw) {
      if (L.length === 1 && next && !next.linked && consonant.test(next.onset.letters[0])) { kind = f.hiddenA ? 'a' : 'aw'; pair = [L, next.onset.letters[0]]; }
    } else if (f.hidden && L.length === 1) {
      if (one) { kind = f.vowel === 'o' ? 'o' : 'aw'; pair = [L, f.final.letter]; }
    } else if (L.length === 2 && syls.length <= 2 && !f.hidden) {
      pair = [L[0], L[1]];
      const tl = f.tl.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      kind = L[0] === 'ห' || L === 'อย' ? 'lead' : L[1] === 'ร' && 'จสศซ'.includes(L[0]) ? 'silent' : L === 'ทร' ? (tl.startsWith('s') ? 'silent' : null) : AQ_BLENDS.has(L) ? 'blend' : null;
    }
    if (!kind) continue;
    // Where the two are in the word, to mark them: its first two consonants, or it isn't asked.
    const at = [...card.thai].map((ch, i) => (consonant.test(ch) ? i : -1)).filter((i) => i >= 0).slice(0, 2);
    if (card.thai[at[0]] !== pair[0] || card.thai[at[1]] !== pair[1]) continue;
    put('hidden', kind, { ...base, answer: ['a', 'o', 'aw'].includes(kind) ? kind : 'none', pair, mark: at, lastR: kind === 'aw' && !!f.hidden });
  }
  for (const [key, a, b] of aqEarPairs(ones)) put('ear', key, { card: a, other: b });
  // Word breaks: the stories' lines of three or four words and at most ten letters (more is small in the card, beside the speaker's room), no speaker's name or spaces.
  const seen = new Set();
  const cluster = /[\u0e01-\u0e2e\u0e30\u0e32\u0e33\u0e40-\u0e44][\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]*/gu;
  for (const d of state.decks) for (const line of d.passage || []) {
    const words = line.th.split('|');
    const thai = words.join('');
    if (words.length < 3 || words.length > 4 || seen.has(thai) || !/^[\u0E01-\u0E2E\u0E30-\u0E3A\u0E40-\u0E45\u0E47-\u0E4E]+$/.test(thai) || (thai.match(cluster) || []).length > 10) continue;
    if (words.some((w) => usageOf(cardKey(d.cards.find((c) => c.thai === w) || { thai: w, english: '' })).length)) continue;
    seen.add(thai);
    const cards = words.map((w) => d.cards.find((c) => c.thai === w));
    const wrong = breakVariants(words, cards);
    if (wrong.length >= 3) put('breaks', String(words.length), { card: { thai, translit: cards.every(Boolean) ? cards.map((c) => c.translit).join(' ') : '', english: line.en }, say: thai, line: true, answer: words.join('|'), wrong }, 200);
  }
  alphaQuizPool = { decks: state.decks, by };
  return by;
}
// A drill's answers over the last 4 weeks, by what was asked: { n, ok } (dayLog's aq.final: "ส" and "สok").
// What a drill counts by, in words (Progress's "Weakest: …").
export const aqKeyName = (drill, key) => (drill === 'rr' ? { a: 'รร as a', an: 'รร as an', apart: 'two separate ร' }[key] || key : drill === 'hidden' ? (AQ_HIDDEN[key]?.[1] || key).toLowerCase() : drill === 'say' ? plural(Number(key), 'syllable')
  : drill === 'breaks' ? `${key} words` : drill === 'final' ? `${key} at the end` : key);
export function alphaQuizRates(drill) {
  const n = {}, ok = {};
  for (const { d } of progressDays(RATE_DAYS)) for (const [k, v] of Object.entries(d.aq?.[drill] || {})) {
    if (k.endsWith('ok')) ok[k.slice(0, -2)] = (ok[k.slice(0, -2)] || 0) + v;
    else n[k] = (n[k] || 0) + v;
  }
  return { n, ok };
}
// The answers offered. A vowel's: the ones it's taken for. A last letter's: its sound, the sound it starts a syllable
// with (the answer that tempts: ส as -s, ร as -r), and others of the six.
function alphaQuizOptions(q) {
  if (q.drill === 'length') return ['short', 'long'];
  if (q.drill === 'hidden') return Object.keys(AQ_HIDDEN);
  if (q.drill === 'rr') return Object.keys(AQ_RR);
  if (q.drill === 'ear') return shuffled([q.answer, q.answer === q.card ? q.other : q.card]);
  if (q.drill === 'say') { // two the spelling invites, if there are, then others
    const first = shuffled(q.wrong.filter((x) => x.first)).slice(0, 2), others = shuffled(q.wrong.filter((x) => !first.includes(x)));
    return shuffled([q.answer, ...[...first, ...others].slice(0, 3).map((x) => x.tl)]);
  }
  if (q.drill === 'breaks') return shuffled([q.answer, ...[...shuffled(q.wrong.filter((x) => x.hard)), ...shuffled(q.wrong.filter((x) => !x.hard))].slice(0, 3).map((x) => x.s)]); // at syllables' edges first
  const fill = (out, more) => { for (const o of more) if (out.length < 4 && !out.includes(o)) out.push(o); return shuffled(out); };
  if (q.drill === 'final') {
    const letter = alphaCards.find((c) => c.thai === q.key);
    const own = letter ? letterFacts(letter).sound : '';
    return fill([q.answer, ...(own && own !== q.answer ? [own] : [])], shuffled(AQ_FINALS));
  }
  const pool = alphaQuizPools();
  return fill([q.answer], [...(AQ_NEAR[q.answer] || []), ...shuffled(Object.keys({ ...pool.vowel, ...pool.closed }))]);
}
const aqLabel = (q, o, line = false) => (q.drill === 'ear' ? o.thai : q.drill === 'breaks' ? o.replace(/\|/g, ' · ') : q.drill === 'say' ? o : q.drill === 'final' ? `-${o}` : q.drill === 'length' ? cap(o) : q.drill === 'hidden' ? AQ_HIDDEN[o][line ? 1 : 0] : q.drill === 'rr' ? AQ_RR[o][line ? 1 : 0] : `${o} (${aqVowelSound(o)})`);
const aqAsk = (q) => (q.drill === 'ear' ? 'Which word did you hear?' : q.drill === 'say' ? 'How is it said?' : q.drill === 'breaks' ? 'Where do its words end?' : q.drill === 'final' ? 'How does it end?' : q.drill === 'length' ? 'Is its vowel short or long?' : q.drill === 'hidden' ? `What’s said between ${q.pair[0]} and ${q.pair[1]}?` : q.drill === 'rr' ? 'How is รร said here?' : 'Which vowel is it?');
// Why, once answered: the rule in a line, in Learn's words.
function aqWhy(q) {
  const name = q.drill === 'length' || q.drill === 'vowel' || q.drill === 'closed' ? q.key : '';
  const change = q.closed ? aqChange(name) : null;
  const len = q.long ? 'long' : 'short';
  if (q.drill === 'ear') return `${aqEarWhy(q.key)} Tap a word to hear it.`; // (the two's transliterations are on the answers)
  if (q.drill === 'say') return q.saidAs.includes(' ') ? `In syllables: ${q.saidAs}.` : '';
  if (q.drill === 'breaks') return `${q.answer.split('|').length} words.`;
  if (q.drill === 'final') return `${q.key} at the end is -${q.answer}. ${AQ_FINAL_WHY[q.answer]}`;
  if (q.drill === 'rr') return q.key === 'a' ? `${q.finalLetter} closes the syllable, so รร is a short a.`
    : q.key === 'an' ? (q.quiet ? 'The letter under ◌์ isn’t said, so nothing closes the syllable: รร is an.' : 'Nothing closes the syllable, so รร is an.')
    : 'Two syllables meet here: the first ร ends one, as -n, and the second starts the next.';
  if (q.drill === 'hidden') {
    const [a, b] = q.pair;
    return q.key === 'a' ? (AQ_BLENDS.has(a + b) ? `Here ${a} and ${b} are said apart, and ${a} takes a short a.` : `${a} and ${b} aren’t a blend, so ${a} takes a short a.`)
      : q.key === 'o' ? 'Two consonants and no vowel: a short o between them.'
      : q.key === 'blend' ? `${a} and ${b} are said together: one of the fifteen blends.`
      : q.key === 'lead' ? `${a} isn’t said here. It makes ${b} ${a === 'ห' ? 'high' : 'mid'} class.`
      : q.key === 'silent' ? (a === 'ท' ? 'ทร at the start is said s here.' : 'The ร is written and not said.')
      : q.lastR ? 'No vowel and a last ร: it ends in -ɔɔn.' : `A word from Pali or Sanskrit: ${a} is said with a long ɔɔ.`;
  }
  if (q.drill === 'length') {
    if (change && !change[1]) return 'No vowel is written, so it’s โอะ, which is short.';
    const partner = AQ_PARTNER[name];
    return `${name}${change ? `, written ${change[1]} before a final,` : ''} is ${len}.${partner ? ` Its ${q.long ? 'short' : 'long'} partner is ${partner}.` : ''}`;
  }
  if (q.drill === 'vowel') return `${name} is ${aqVowelSound(name)}${AQ_LIVE.has(name) ? '' : `, ${len}`}.`;
  if (name === 'เออ' && q.finalLetter === 'ย') return 'เออ before ย: the อ just goes.';
  if (name === 'เออ') return 'เออ before a final is written เอิ: the อ becomes ◌ิ.';
  if (!change) return `${name} is written the same before a final.`;
  return change[1] ? `${name} before a final is written ${change[1]}. ${change[4].replace('The same: ', '').replace('◌็ comes', '◌็ says it’s short')}` : change[4];
}
// Text with its Thai in the Thai font (a bare letter has no clip, so it isn't a button as a lesson's Thai is).
export function aqText(el, text) {
  el.replaceChildren(...text.split(/([ก-๛◌]+)/).filter(Boolean).map((part) => (/[ก-๛]/.test(part) ? clfThai('span', '', part) : part)));
  return el;
}

// Step by step (2026-12-19, the user, the day the page was made: "One of the great things about the tones section is
// the 'step by step' - it guides you to the answer if you have this selected. Can we have similar option buttons in the
// Alphabet/Quiz section"): the questions that lead to a drill's own, as Read's class and ending lead to the tone. Each
// says what it was and moves on by itself; what's been found builds up under the word; right only if every step was.
//   vowel   which letter is the consonant (what's left is the vowel)
//   length  which vowel it is
//   closed  which letter is the final (what's left is the vowel)
//   final   the sound the letter starts a syllable with
//   hidden  are the two a blend; if not, does anything follow the second (it starts a new syllable: a) or not (o)
// A step: { ask, options, answer, fact (the line's), under (the same, said in full under the word), kind ('vowel': a vowel's two lines), label, mark (letters to underline once found) }.
// A word a step has nothing to ask of (one letter to choose from; a silent ห, a ร not said, ɔɔ, which are known, not
// worked out) goes straight to its question.
const alphaQuizStepping = () => getPreferences().alphaQuizSteps !== false; // the way in, as Read opens on it
const AQ_YES_NO = { yes: 'Yes', no: 'No' };
function alphaQuizSteps(q) {
  if (AQ_NO_STEPS.has(q.drill)) return [];
  const thai = q.card.thai;
  // The word's letters to choose among: whole letters, not marks; four at most, the answer among them.
  const letters = (re, answer) => {
    const all = [...new Set([...thai].filter((ch) => re.test(ch)))];
    const out = all.includes(answer) ? [answer, ...shuffled(all.filter((x) => x !== answer)).slice(0, 3)] : [];
    return out.length > 1 ? shuffled(out) : null;
  };
  const self = (o) => o;
  if (q.drill === 'vowel') {
    const options = q.onset.length === 1 ? letters(/[ก-ฮะาเ-ไ]/, q.onset) : null;
    return options ? [{ ask: 'Which letter is its consonant?', options, answer: q.onset, label: self, thai: true, fact: `${q.onset} is the consonant`, under: `${q.onset} is the consonant, and the rest is the vowel`, mark: [thai.indexOf(q.onset)] }] : [];
  }
  if (q.drill === 'length') {
    return [{ ask: 'Which vowel is it?', kind: 'vowel', options: alphaQuizOptions({ ...q, drill: 'closed', answer: q.key }), answer: q.key, label: (o) => `${o} (${aqVowelSound(o)})`, fact: `${q.key} (${aqVowelSound(q.key)})` }];
  }
  if (q.drill === 'closed') {
    const options = letters(/[ก-ฮ]/, q.finalLetter);
    return options ? [{ ask: 'Which letter is its final?', options, answer: q.finalLetter, label: self, thai: true, fact: `${q.finalLetter} is the final`, under: `${q.finalLetter} is the final, and the rest is the vowel`, mark: [thai.lastIndexOf(q.finalLetter)] }] : [];
  }
  if (q.drill === 'final') {
    const sounds = [...new Set(alphaCards.map((c) => letterFacts(c).sound))].filter((x) => /^[a-z]{1,3}$/.test(x)); // not อ's "silent carrier"
    const letter = alphaCards.find((c) => c.thai === q.key);
    const own = letter ? letterFacts(letter).sound : '';
    if (!sounds.includes(own)) return [];
    return [{ ask: `What sound does ${q.key} start a syllable with?`, options: shuffled([own, ...shuffled(sounds.filter((x) => x !== own)).slice(0, 3)]), answer: own, label: self, fact: `${q.key} is ${own} at the start` }];
  }
  if (q.drill === 'rr') { // one step, the rule's own question; two ร that only meet have none
    return q.key === 'apart' ? [] : [{ ask: 'Is a final said after รร, in its syllable?', options: ['yes', 'no'], yesNo: true, label: (o) => AQ_YES_NO[o], answer: q.key === 'a' ? 'yes' : 'no',
      fact: q.key === 'a' ? `${q.finalLetter} closes the syllable` : 'no final is said after it' }];
  }
  const [a, b] = q.pair;
  const blend = AQ_BLENDS.has(a + b);
  if (!['a', 'o', 'blend'].includes(q.key) || (blend && q.key !== 'blend')) return [];
  const yesNo = { options: ['yes', 'no'], yesNo: true, label: (o) => AQ_YES_NO[o] };
  return [
    { ...yesNo, ask: `Are ${a} and ${b} one of the fifteen blends?`, answer: blend ? 'yes' : 'no', fact: blend ? `${a} and ${b} are a blend` : `${a} and ${b} aren’t a blend` },
    ...(blend ? [] : [{ ...yesNo, ask: `Does anything follow ${b}?`, answer: q.key === 'a' ? 'yes' : 'no', fact: q.key === 'a' ? `${b} starts a new syllable` : 'the two stand alone', under: q.key === 'a' ? `more follows ${b}, so it starts a new syllable` : 'the two stand alone, as one syllable' }]),
  ];
}
function setAlphaQuizStepping(on) {
  if (on === alphaQuizStepping()) return;
  setPreferences({ alphaQuizSteps: on });
  // The word stays (the user, 2026-12-19: "if we switch between step by step and just the answer, the word should stay
  // the same"; a new word and a new count for a few minutes before): not yet answered, it's asked again the other way,
  // from its first step; answered, it's left as it is.
  const quiz = state.alphaQuiz;
  if (quiz?.q && quiz.picked === null) {
    clearTimeout(alphaQuizTimer);
    Object.assign(quiz, { steps: alphaQuizAsked(quiz.q), step: 0, stepPicked: null, slipped: false });
  }
  showAlphaQuiz();
}
// A word's questions: its steps, if they're on, and the drill's own, the last of them.
const alphaQuizAsked = (q) => [...(alphaQuizStepping() ? alphaQuizSteps(q) : []), { last: true, ask: aqAsk(q), options: q.options, answer: q.answer, kind: q.drill, label: (o, line) => aqLabel(q, o, line) }];

export let alphaQuizTimer = 0; // on to the next step, or the next word after a right answer
export function nextAlphaQuestion() {
  const drill = alphaQuizNow();
  clearTimeout(alphaQuizTimer);
  const quiz = state.alphaQuiz?.drill === drill ? state.alphaQuiz : { drill, seq: 0, comebacks: [], right: 0, asked: 0, last: null, lastKey: null };
  state.alphaQuiz = quiz;
  quiz.seq += 1;
  quiz.comebacks.forEach((c) => { c.in -= 1; });
  const back = quiz.comebacks.findIndex((c) => c.in <= 0);
  let q = null;
  if (back >= 0) {
    q = quiz.comebacks.splice(back, 1)[0].q;
    q = { ...q, options: alphaQuizOptions(q) }; // its answers dealt again
  } else {
    const pool = alphaQuizPools()[drill];
    let keys = Object.keys(pool);
    if (keys.length > 2) keys = keys.filter((k) => k !== quiz.lastKey);
    if (keys.length) {
      const { n, ok } = alphaQuizRates(drill);
      const share = (k) => (drill === 'rr' ? AQ_RR_SHARE[k] || 1 : drill === 'hidden' ? AQ_HIDDEN_SHARE[k] || 1 : (drill === 'closed' && aqChange(k) ? 2 : 1) * Math.min(1, pool[k].length / 3)); // a letter with a word or two, less often
      const key = weighted(keys, (k) => share(k) * ((n[k] || 0) >= 4 ? 1 + 3 * (1 - (ok[k] || 0) / n[k]) : 1.5)); // Read's weights (pickReadWord)
      const list = pool[key].filter((x) => x.card.thai !== quiz.last && (drill !== 'ear' || (toneHearable(x.card) && toneHearable(x.other))));
      const from = list.length ? list : pool[key];
      q = from[Math.floor(Math.random() * from.length)];
      if (drill === 'ear') { const said = Math.random() < 0.5 ? q.card : q.other; q = { ...q, answer: said, say: cardSay(said) }; } // either of the two
      q = { ...q, options: alphaQuizOptions(q) };
    }
  }
  const steps = q ? alphaQuizAsked(q) : [];
  Object.assign(quiz, { q, steps, step: 0, stepPicked: null, slipped: false, picked: null, wasRight: false, last: q?.card.thai || null, lastKey: q?.key || null });
  renderAlphaQuiz();
  if (q?.drill === 'ear' && !arrivingQuiet()) speak(q.say); // by ear: said as it's asked (not on arriving from another tab)
}
// The page: the question there was, if it's this drill's; else a new one.
export function showAlphaQuiz() {
  renderDeckButton();
  const stepping = alphaQuizStepping();
  els.aqModes.style.visibility = AQ_NO_STEPS.has(alphaQuizNow()) ? 'hidden' : ''; // nothing to step through: its room kept
  els.aqModes.replaceChildren(...[[true, 'Step by step', 'The rule a step at a time, up to the answer'], [false, 'Just the answer', 'The question alone']].map(([on, label, title]) => {
    const b = Object.assign(clfEl('button', 'seg-btn', label), { type: 'button', title });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(on === stepping));
    b.addEventListener('click', () => setAlphaQuizStepping(on));
    return b;
  }));
  if (state.alphaQuiz?.drill === alphaQuizNow() && state.alphaQuiz.q && state.alphaQuiz.stepPicked == null) renderAlphaQuiz();
  else nextAlphaQuestion(); // (a step left half way, its timer gone with the page: a new word)
}
function setAlphaQuiz(id) {
  toggleGrammarMenu(false);
  if (id === alphaQuizNow()) return;
  setPreferences({ alphaQuiz: id });
  stopAudio();
  showAlphaQuiz();
}
// The drills, on the topic button (the menu Grammar's chapters have: topicMenu).
export function toggleAlphaQuizMenu(open = els.grammarMenu.hidden) {
  const now = alphaQuizNow();
  topicMenu(open, 'Alphabet drills', ALPHA_QUIZZES.map(([id, name, about]) => ({ name, about, on: id === now, pick: () => setAlphaQuiz(id) })));
}

function renderAlphaQuiz() {
  const quiz = state.alphaQuiz;
  const { q, picked } = quiz;
  const answered = picked !== null;
  const step = quiz.steps[quiz.step];
  const shown = answered ? picked : quiz.stepPicked; // the answer picked at this step, or null
  const tally = quiz.asked ? ` · ${fmtCount(quiz.right)} of ${fmtCount(quiz.asked)} right` : '';
  els.aqScore.className = `clf-count tl-score${answered ? (quiz.wasRight ? ' tl-good' : ' tl-bad') : shown == null ? ' tl-asking' : ''}`;
  els.aqNext.disabled = !answered;
  const ear = q?.drill === 'ear';
  els.aqPlay.style.visibility = q && (answered || ear) ? '' : 'hidden'; // its room kept; by ear it's there from the start
  if (!q) { // no words: the topics hidden, or not loaded
    els.aqScore.textContent = '';
    els.aqTh.replaceChildren();
    els.aqTr.textContent = '';
    els.aqEn.textContent = 'No words here.';
    els.aqWhy.textContent = 'None of the topics shown has a word for this drill (Settings → Topics).';
    els.aqAnswers.replaceChildren();
    return;
  }
  const lower = (t) => t.replace(/^[A-Z](?=[a-z ])/, (m) => m.toLowerCase());
  const pickedRight = shown != null && step.options[shown] === step.answer;
  aqText(els.aqScore, (answered ? `${quiz.wasRight ? '✓' : '✗'} ${aqLabel(q, q.answer, true)}${q.line ? '' : !pickedRight ? `, not ${lower(aqLabel(q, q.options[picked], true))}` : quiz.wasRight ? '' : ', after a slip'}` // the answer right, a step before it not
    : shown != null ? (pickedRight ? `✓ ${cap(step.fact)}` : `✗ ${cap(step.fact)}${step.yesNo ? '' : `, not ${lower(step.label(step.options[shown], true))}`}`)
    : step.ask) + tally);
  els.aqPlay.dataset.say = q.say;
  els.aqPlay.classList.toggle('playing', sayingNow(q.say));
  // The word: the letters asked about underlined (by whole letters with their marks, never a mark alone, as
  // toneWordMarked); once answered, a tap opens its dialog.
  const w = clfThai('span', answered ? 'tl-tap' : '', '');
  // What the steps have found, the one just answered too: its letters underlined, its fact under the word.
  const found = quiz.steps.slice(0, quiz.step + (shown != null ? 1 : 0)).filter((x) => !x.last);
  const marks = [...(q.mark || []), ...found.flatMap((x) => x.mark || [])];
  let i = 0;
  for (const c of q.card.thai.match(/[ก-ฮ][ัิ-ฺ็-๎]*|./gu) || [q.card.thai]) {
    w.append(clfEl('span', marks.includes(i) ? 'tl-end-mark' : '', c));
    i += c.length;
  }
  if (answered) {
    w.tabIndex = 0;
    w.setAttribute('role', 'button');
    w.title = `Open ${q.card.thai}`;
    w.addEventListener('click', () => showWordPop(w, ear ? q.answer : q.card));
    w.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.stopPropagation(); showWordPop(w, ear ? q.answer : q.card); } });
  }
  // By ear, the word that was said, once answered; till then its waveform, a tap saying it again, as Tones' Listen.
  const said = ear ? q.answer : q.card;
  if (ear) w.replaceChildren(said.thai);
  if (answered && q.line) { w.className = ''; w.removeAttribute('role'); w.removeAttribute('tabindex'); w.removeAttribute('title'); w.replaceChildren(aqLabel(q, q.answer)); } // a line: its words apart, no dialog
  els.aqTh.replaceChildren(...(ear && !answered ? [] : [w]));
  const wave = ear && !answered;
  if (wave ? els.aqWave.dataset.for !== `${quiz.seq}` : els.aqWave.childElementCount) els.aqWave.replaceChildren(...(wave ? [listenButton(q.say)] : []));
  els.aqWave.dataset.for = wave ? `${quiz.seq}` : '';
  els.aqWave.hidden = !wave;
  fitToneWord(els.aqTh);
  els.aqTr.textContent = answered ? said.translit : '';
  els.aqEn.textContent = answered ? said.english : '';
  const under = answered ? aqWhy(q) : found.length ? `${cap(found.map((x) => x.under || x.fact).join('; '))}.` : '';
  els.aqWhy.replaceChildren(...(under ? [aqText(clfEl('span', ''), under)] : [])); // one child: the line is a flex box, to centre it
  const locked = shown != null;
  const vowels = ['vowel', 'closed'].includes(step.kind);
  els.aqAnswers.className = `learn-pills tl-answers aq-${vowels ? 'vowel' : ear ? 'ear tl-word' : step.kind === 'say' ? 'say' : step.kind === 'breaks' ? 'breaks' : step.thai ? 'letter' : 'plain'}${locked ? ' locked' : ''}`;
  els.aqAnswers.replaceChildren(...step.options.map((o, n) => {
    const b = clfEl('button', 'learn-pill');
    b.type = 'button';
    if (vowels) b.append(clfThai('span', 'tl-opt-th', o), clfEl('span', 'tl-opt-en', aqVowelSound(o)));
    else if (ear) b.append(clfThai('span', 'tl-opt-th', o.thai), clfEl('span', 'tl-opt-en', locked ? `${o.translit} · ${o.english}` : o.english)); // Listen's Which word's
    else if (step.kind === 'breaks') b.append(clfThai('b', '', step.label(o)));
    else b.append(step.thai ? clfThai('b', '', step.label(o)) : clfEl('b', '', step.label(o)));
    b.title = ear && locked ? `Hear ${o.thai} (${n + 1})` : `${ear ? o.english : step.label(o, true)} (${n + 1})`;
    if (locked) b.classList.add(o === step.answer ? 'correct' : n === shown ? 'wrong' : 'dimmed');
    b.addEventListener('click', () => answerAlpha(n));
    return b;
  }));
  fitAnswerWords(els.aqAnswers);
  // A transliteration or a split line is one line: smaller, if that's what it takes to fit its button.
  if (['say', 'breaks'].includes(step.kind)) for (const b of els.aqAnswers.children) {
    const t = b.firstElementChild;
    for (let px = parseFloat(getComputedStyle(t).fontSize); px > 11 && b.scrollWidth > b.clientWidth; px -= 0.5) t.style.fontSize = `${px}px`;
  }
}

function answerAlpha(n) {
  const quiz = state.alphaQuiz;
  const q = quiz?.q;
  const step = quiz?.steps[quiz.step];
  if (q?.drill === 'ear' && quiz.picked !== null && q.options[n]) { clearTimeout(alphaQuizTimer); speak(cardSay(q.options[n])); return; } // answered: to compare the two, the next word waiting for ›
  if (!q || quiz.picked !== null || quiz.stepPicked != null || step.options[n] == null) return;
  if (step.options[n] !== step.answer) quiz.slipped = true;
  if (!step.last) { // a step: what it was, then the next (longer after a miss), as Read's
    quiz.stepPicked = n;
    renderAlphaQuiz();
    const seq = quiz.seq;
    alphaQuizTimer = setTimeout(() => {
      if (state.alphaQuiz !== quiz || quiz.seq !== seq || !onAlphaQuiz()) return;
      Object.assign(quiz, { step: quiz.step + 1, stepPicked: null });
      renderAlphaQuiz();
    }, step.options[n] === step.answer ? 700 : 1800);
    return;
  }
  const right = !quiz.slipped; // every step, and the answer
  Object.assign(quiz, { picked: n, wasRight: right, asked: quiz.asked + 1, right: quiz.right + (right ? 1 : 0) });
  if (!right && !quiz.comebacks.some((c) => c.q.card.thai === q.card.thai)) quiz.comebacks.push({ q, in: 3 });
  // The day's log, by drill and what was asked (aq.final.ส, aq.final.สok): what's asked more of. Not answers towards
  // the day's count, as Tones' quizzes aren't; its time counts as quiz (progressPart).
  const store = loadStore();
  const log = (((dayLog(store).aq ||= {})[q.drill]) ||= {});
  log[q.key] = (log[q.key] || 0) + 1;
  if (right) log[`${q.key}ok`] = (log[`${q.key}ok`] || 0) + 1;
  saveStore(store);
  renderAlphaQuiz();
  // Right, the next word after Cards' pause, as Tones' Read (its setting too: Settings → Sections → Quizzes, Move on). Wrong, it
  // waits for ›. A press in the card or on an answer meanwhile holds it there.
  if (right && autoNextOn()) {
    const seq = quiz.seq;
    alphaQuizTimer = setTimeout(() => {
      if (state.alphaQuiz !== quiz || quiz.seq !== seq || !onAlphaQuiz()) return;
      nextAlphaQuestion();
    }, getSettings().learnPauseMs);
  }
}

// Its keys, as Read's: 1–4 an answer, P the word once it's answered, → (or Enter or Space off a button) the next.
export function handleAlphaQuizKey(e) {
  const quiz = state.alphaQuiz;
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'INPUT' || !onAlphaQuiz() || !quiz?.q) return;
  const key = e.key.toLowerCase();
  const answered = quiz.picked !== null;
  if (/^[1-4]$/.test(key)) answerAlpha(+key - 1);
  else if (key === 'p' && (answered || quiz.q.drill === 'ear')) speak(quiz.q.say);
  else if (answered && (key === 'arrowright' || ((key === 'enter' || key === ' ') && e.target.tagName !== 'BUTTON' && e.target.getAttribute('role') !== 'button'))) {
    e.preventDefault();
    nextAlphaQuestion();
  }
}
