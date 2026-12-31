// Word search: Thai, English or a loose transliteration, with near misses.
import { sayingNow, speakerPress } from './audio.js';
import { cardKey, cardSay, listedTopic, openSectionLink, SECTION_LINKS } from './data.js';
import { kindNoun, reviewButton, targetWords } from './lists.js';
import { setView } from './nav.js';
import { loadVocabFreq, vocabFreq, vocabWordCard } from './known.js';
import { closeDeckPicker } from './picker.js';
import { deckOfId, resolveScope, selectDeck } from './scopes.js';
import { els, state } from './state.js';
import { openReading } from './stories.js';
import { speakerIcon } from './ui.js';
import { englishMarked, renderWordlist } from './wordlist.js';

// ---------- word search (the picker's search box, below the topics) ----------

// Added 2026-10-08: the user kept asking "do we have X?". A Thai query matches the Thai; any other
// matches the English or the transliteration. Ranked: the whole of a meaning, be it one of several
// ("time" in "once / time") or with a "to" ("eat", กิน), then starts-with (a word start, for English), then
// contains; as near a match, the most used first (2026-12-31, the user: "searching for body gives the uncommon
// one first"; it was the shortest Thai). One row per card key, however many topics share it.
const WORD_HITS_SHOWN = 40;
let searchIndex = null;

// How far down Most used each word is, once frequency.json's here. A count is a spelling's, so it's its everyday
// meaning's; another card spelt the same (ฉัน "to eat (of a monk)") is well behind it, and one with no count last.
let usesFrom = null;
function rankUses() {
  if (!vocabFreq) { loadVocabFreq(); return; }
  if (usesFrom === vocabFreq) return;
  usesFrom = vocabFreq;
  const ranks = new Map(vocabFreq.words.map((w, i) => [w, i]));
  for (const w of searchIndex) {
    const at = ranks.get(w.card.thai);
    const main = at === undefined ? null : vocabWordCard(w.card.thai)?.card;
    w.use = at === undefined ? 1e6 : at + (main && cardKey(main) === w.key ? 0 : 3000);
  }
}
// A meaning's own words: no brackets, quotes or "to", so "eat" is all of "to eat (polite)".
const meanings = (english) => english.toLowerCase().replace(/\([^)]*\)/g, '').split(/[/,;—]/)
  .map((s) => s.replace(/["“”!?.…]/g, '').trim()).flatMap((s) => [s, s.replace(/^(to be|to|an|a|the) /, '')]);

// Transliteration, loosely: no tone marks, hyphens or spaces, ʉ ɔ ɛ ə as u o e e (ue, ae and oe
// typed for them too), and doubled letters single, so "nuea", "nua" and "nʉ̂a" all meet.
export function looseTranslit(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/ʉ/g, 'u').replace(/ɔ/g, 'o').replace(/[ɛə]/g, 'e').replace(/ue/g, 'u').replace(/[ao]e/g, 'e')
    .replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
}

// Looser still, by sound (2026-10-27, after the user typed "pr" for a "phr" word): the consonants an
// ear or a romanisation mixes up meet too: p ph bp, t th dt, k kh g (not the g of ng), ch j; so
// "prom" finds พร้อม, "kai" ไก่, "bpai" ไป. Takes looseTranslit's result.
export function soundTranslit(loose) {
  return loose.replace(/bp/g, 'p').replace(/dt/g, 't').replace(/([ptk])h/g, '$1').replace(/ch/g, 'j')
    .replace(/ng/g, 'N').replace(/g/g, 'k').replace(/N/g, 'ng').replace(/(.)\1+/g, '$1');
}

// Popular romanisation (2026-11-01, the user's request: "peng yai bang" found nothing), as signs,
// menus and phrasebooks spell Thai, read the app's way: ee as i (dee, ดี), oo as u (pood, พูด), eu as
// ʉ (neung, หนึ่ง), a silent r after a vowel (aharn, อาหาร), and a syllable's end: y as i (aroy), w as
// o, or u after i (laew, hiw), b d s as p t t (kob, pood, sawasdee). A second reading of the query
// (translitKeys), not a replacement: the app's own ee and oo (เพลง phleeng, โมง moong) still match.
// `awAsO`: aw with no vowel after as ɔ, as phrasebooks write it (gaw gai, paw, khawp khun), not ao:
// a third reading (2026-11-07, the user's "taw tee" for โทษที found nothing). `ayAsE`: ay as long e,
// as menus write ทะเล (talay), not ai (sabay): a further reading (2026-11-09, the user's call, "talay"
// found only ฟ้าทะลายโจร). Only ending a word, after another syllable: on any ay, "play" went from 29
// hits to 110 (only 40 are shown) and "payment" gained a false near miss.
function popularTranslit(s, awAsO = false, ayAsE = false) {
  const end = '(?![aeiouy])'; // a syllable's end: no vowel after
  if (awAsO) s = s.toLowerCase().replace(new RegExp(`aw${end}`, 'g'), 'o');
  if (ayAsE) s = s.toLowerCase().replace(/([aeiou][^aeiou\s]+)ay\b/g, '$1e');
  return s.toLowerCase().replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/eu/g, 'u')
    .replace(new RegExp(`([aeiou])r${end}`, 'g'), '$1')
    .replace(new RegExp(`([aeiou])y${end}`, 'g'), '$1i')
    .replace(new RegExp(`iw${end}`, 'g'), 'iu').replace(new RegExp(`([aeou])w${end}`, 'g'), '$1o')
    .replace(new RegExp(`([aeiou])b${end}`, 'g'), '$1p').replace(new RegExp(`([aeiou])[ds]${end}`, 'g'), '$1t');
}

// A typed transliteration's sound keys: as typed, then as popular romanisation reads it (aw as ao,
// then aw as ɔ; ay as ai, then ay as long e, with either aw), each only if it differs; and how many
// letters a near miss may be out (startDistance): 1 from 5 letters, 2 from 9.
export function translitKeys(q) {
  const readings = [q, popularTranslit(q), popularTranslit(q, true), popularTranslit(q, false, true), popularTranslit(q, true, true)];
  const keys = [...new Set(readings.map((s) => soundTranslit(looseTranslit(s))))];
  return { keys, edits: keys[0].length >= 9 ? 2 : keys[0].length >= 5 ? 1 : 0 };
}

// Near misses (2026-11-01): the fewest letters to change, add or drop in the query to make it the
// start of a card's sound key, or most + 1 once it's past `most`. Levenshtein with the key's end left
// free, so "pengyaibang" is 1 from pengaibang (pen ngai bâang); the key is cut to the query's length
// plus `most`, all a start within `most` can use.
export function startDistance(q, t, most) {
  t = t.slice(0, q.length + most);
  let prev = Array.from({ length: t.length + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= t.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (q[i - 1] === t[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > most) return most + 1;
    prev = cur;
  }
  return Math.min(...prev);
}

// Thai, by sound (2026-10-27): no tone marks, ็ or ์, and letters that sound the same at the start
// of a syllable as one (ข ฃ ค ฅ ฆ, ส ศ ษ ซ, ท ธ ฑ ฒ ถ ฐ, พ ผ ภ…), ใ as ไ, so a word typed as it
// sounds finds its spelling: "คาว" finds ข้าว, "พาสา" ภาษา.
const THAI_SOUND_ALIKE = { ข: 'ค', ฃ: 'ค', ฅ: 'ค', ฆ: 'ค', ศ: 'ส', ษ: 'ส', ซ: 'ส', ธ: 'ท', ฑ: 'ท', ฒ: 'ท', ถ: 'ท', ฐ: 'ท',
  ผ: 'พ', ภ: 'พ', ฝ: 'ฟ', ฉ: 'ช', ฌ: 'ช', ณ: 'น', ฬ: 'ล', ญ: 'ย', ฏ: 'ต', ฎ: 'ด', ฮ: 'ห', ใ: 'ไ' };
export function looseThai(s) {
  return s.replace(/[\s็-์]/g, '').replace(/[ขฃฅฆศษซธฑฒถฐผภฝฉฌณฬญฏฎฮใ]/g, (ch) => THAI_SOUND_ALIKE[ch]);
}

export function wordSearch(query, { limit = WORD_HITS_SHOWN, keep = null } = {}) {
  if (!searchIndex) {
    // Not the Alphabet's and Tones' own cards: they're in no topic, and showed as a nameless "Reading:" (2026-12-16).
    searchIndex = [...state.cardIndex].filter(([, { card }]) => !card.alpha).map(([key, { card, deckIds }]) => ({
      key, card, deckIds,
      thai: card.thai.replace(/\s/g, ''),
      thaiLoose: looseThai(card.thai),
      english: card.english.toLowerCase(),
      plain: card.english.toLowerCase().replace(/\([^)]*\)/g, ' '),
      parts: meanings(card.english),
      use: 1e6,
      translit: looseTranslit(card.translit || ''),
    }));
    for (const w of searchIndex) w.sound = soundTranslit(w.translit);
  }
  rankUses();
  const thai = /[฀-๿]/.test(query);
  const q = thai ? query.replace(/\s/g, '') : query.toLowerCase();
  if (!thai && q.length < 2) return { hits: [], total: 0 };
  const qt = thai ? looseThai(q) : looseTranslit(q);
  const { keys, edits } = thai ? { keys: [], edits: 0 } : translitKeys(q);
  const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wholeWord = new RegExp(`(^|[^a-z])${esc}($|[^a-z])`);
  const wordStart = new RegExp(`(^|[^a-z])${esc}`);
  const hits = [];
  for (const w of searchIndex) {
    let score = 4;
    if (thai) {
      if (w.thai === q) score = 0;
      else if (w.thai.startsWith(q)) score = 2;
      else if (w.thai.includes(q)) score = 3;
      // By sound, each just behind its spelt kind: "ไก" finds ไก่ (1.75) before ไก่ชน (2).
      if (score > 0) {
        if (w.thaiLoose === qt) score = Math.min(score, 1.75);
        else if (w.thaiLoose.startsWith(qt)) score = Math.min(score, 2.5);
        else if (w.thaiLoose.includes(qt)) score = Math.min(score, 3.5);
      }
    } else {
      if (w.english === q || w.parts.includes(q)) score = 0;
      else if (wholeWord.test(w.plain)) score = 1.5;
      else if (wholeWord.test(w.english)) score = 1.7; // only in its brackets: "to mill (rice)"
      else if (wordStart.test(w.english)) score = 2;
      else if (w.english.includes(q)) score = 3;
      // Just behind an English match of the same kind, so "same" finds "about the same" before
      // เสมอ (sà-mə̌ə, loosely "same"), but "nam" finds น้ำ before "name"; the whole word by
      // sound just behind that, so "chai" finds ชาย and ใช่ before ใจ (jai). A start, by sound
      // and from 2 letters, is level with an English word start (2026-10-27): "pr" had put 182
      // of those (problem, price…) before พร้อม and พระ, at 2.5 from 3 letters.
      // The popular romanisation's readings (popularTranslit) a step behind each, 0.05 a reading
      // (2026-11-01; aw as ɔ the third, 2026-11-07; ay as long e after those, 2026-11-09).
      if (keys[0].length >= 2 && score > 0) {
        if (w.translit === qt) score = Math.min(score, 1.75);
        keys.forEach((k, i) => {
          const lag = i * 0.05;
          if (w.sound === k) score = Math.min(score, 1.8 + lag);
          else if (w.sound.startsWith(k)) score = Math.min(score, 2 + lag);
          else if (k.length >= 3 && w.sound.includes(k)) score = Math.min(score, 3.5 + lag);
        });
      }
    }
    if (score < 4 && (!keep || keep(w))) hits.push({ ...w, score });
  }
  // No meaning is just that: then it's likelier Thai, and the words that sound it come first ("mai": ไม่, not Chiang Mai).
  if (!thai && !hits.some((h) => h.score === 0)) for (const h of hits) if (h.translit === qt) h.score = 1;
  // Near misses, only when nothing else matched (2026-11-01): the start of a card's sound 1 or 2
  // letters out (startDistance), the fewer first. With matches as well they'd trail a long tail
  // ("neung" added 132 to its 31), and odd ones: "kob kun" ended with ข่มขืน.
  if (!hits.length && edits) {
    for (const w of searchIndex) {
      if (keep && !keep(w)) continue;
      const d = Math.min(...keys.map((k) => startDistance(k, w.sound, edits)));
      if (d <= edits) hits.push({ ...w, score: 3.7 + d / 10 });
    }
  }
  hits.sort((a, b) => a.score - b.score || a.use - b.use || a.thai.length - b.thai.length);
  return { hits: hits.slice(0, limit), total: hits.length };
}

export function wordHitsSection({ hits, total }, kind = 'words') {
  const section = document.createElement('div');
  section.className = 'word-hits';
  const head = document.createElement('div');
  head.className = 'word-hits-head';
  head.textContent = `${total} ${kindNoun(kind, total)}`;
  section.appendChild(head);
  const inList = targetWords(kind);
  for (const h of hits) section.appendChild(wordHitRow(h, inList));
  if (total > hits.length) {
    const more = document.createElement('p');
    more.className = 'word-hits-more';
    more.textContent = `Showing the best ${hits.length}. Type more to narrow it down.`;
    section.appendChild(more);
  }
  return section;
}

// A result: tap it to see the word in its topic (the current topic if it's there); 🔁 adds it to
// the target list and 🔊 plays it, as on the Topics page.
function wordHitRow(h, inList) {
  const row = document.createElement('div');
  row.className = 'word-hit';
  const main = document.createElement('button');
  main.type = 'button';
  main.className = 'word-hit-main';
  main.innerHTML = '<span class="word-hit-thai"></span><span class="word-hit-translit"></span><span class="word-hit-english"></span><span class="word-hit-topic"></span>';
  main.querySelector('.word-hit-thai').textContent = h.card.thai;
  main.querySelector('.word-hit-translit').textContent = h.card.translit || '';
  main.querySelector('.word-hit-english').replaceChildren(...englishMarked(h.card));
  // Its topic: the current one if it's there. A word found only in Reading's passages opens the
  // passage instead (they aren't topics on the Topics page).
  const topicIds = h.deckIds.filter((id) => listedTopic(deckOfId(id)));
  const section = deckOfId(h.deckIds.find((id) => deckOfId(id)?.section))?.section;
  const deckId = topicIds.includes(state.currentDeckId) ? state.currentDeckId : topicIds[0];
  if (deckId) {
    const others = topicIds.length - 1;
    main.querySelector('.word-hit-topic').textContent = (resolveScope(deckId)?.name || '') + (others ? ` +${others} more` : '');
    main.title = `Show ${h.card.thai} in its topic`;
    main.addEventListener('click', () => showWordInTopic(h.key, deckId));
  } else if (section) { // in no topic listed: the section that has it
    main.querySelector('.word-hit-topic').textContent = SECTION_LINKS[section][0];
    main.title = `Open ${SECTION_LINKS[section][0]}`;
    main.addEventListener('click', () => { closeDeckPicker(); openSectionLink(section); });
  } else {
    const passageId = h.deckIds[0];
    main.querySelector('.word-hit-topic').textContent = `Reading: ${resolveScope(passageId)?.name || ''}`;
    main.title = `Show ${h.card.thai} in its passage`;
    main.addEventListener('click', () => {
      closeDeckPicker();
      openReading(passageId, h.card.thai);
    });
  }
  const rv = reviewButton(h.key, h.card.thai, inList);
  const sp = document.createElement('button');
  sp.type = 'button';
  sp.className = 'row-speak' + (sayingNow(cardSay(h.card)) ? ' playing' : '');
  sp.dataset.say = cardSay(h.card);
  sp.setAttribute('aria-label', `Play ${h.card.thai}`);
  sp.append(speakerIcon());
  sp.addEventListener('click', () => speakerPress(sp, cardSay(h.card)));
  row.append(main, rv, sp);
  return row;
}

// Opens the word's topic on the List page, scrolled to the word and briefly highlighted: in Words, or
// Phrases for a topic of phrases (2026-11-22).
export function showWordInTopic(key, deckId) {
  if (state.pickerOpen) state.addingTo = state.pickerFor === 'add' ? state.addTo : null; // as pickScope
  closeDeckPicker();
  const kind = deckOfId(deckId)?.phrases ? 'phrases' : 'words';
  if (state.view !== 'wordlist' || state.kind !== kind) setView('wordlist', { section: kind });
  if (deckId !== state.currentDeckId) selectDeck(deckId);
  else renderWordlist();
  const row = els.wordtableBody.querySelector(`tr[data-key="${CSS.escape(key)}"]`);
  if (!row) return;
  row.scrollIntoView({ block: 'center' });
  row.classList.add('search-hit');
  setTimeout(() => row.classList.remove('search-hit'), 2500);
}
