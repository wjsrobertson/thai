// Tones, Learn.
import { CLASS_NAMES, MARK_NAMES, TABLE_COLUMNS, TONE_THAI, tableTone, toneBreakdown } from '../tones.js';
import { speak } from './audio.js';
import { toneOfTranslit } from './cards.js';
import { allDecks, cardSay } from './data.js';
import {
  buildLesson, CHART_CLASSES, chartCell, classGrid, fiveTones, lessonChip, lessonChips, lessonEl, lessonPractise, lessonRow, lessonSub,
  lessonText, TONE_CHART, TONE_LEAD_FOUR, TONE_LEAD_PAIRS, TONE_LEAD_TWO, TONE_ORDER, toneCard, toneDeck, toneDeckOf, toneMarkCards,
} from './lessons.js';
import { showMarkPop, showTonePop } from './letter-dialogs.js';
import { sectionEngines } from './nav.js';
import { els } from './state.js';
import { getPreferences, setPreferences } from './store.js';
import { TABLE_HEADS, toneCurve } from './tone-view.js';
import { goTonePage } from './tones-page.js';
import { cap } from './ui.js';

// The classes' memory stories and school rhymes: the four class topics' `about` till 2026-12-20, read from
// decks.json; the page's own text now, as every Learn page's is. A paragraph each. Its Thai was recorded as those
// topics' paragraphs: when their `about` goes from decks.json, what no card has belongs in data/learn-phrases.json.
const TONE_CLASS_STORIES = {
  'script-mid': [
    'Remember them: on the ground, a dancing child (ด เด็ก) wearing a headdress (ฎ ชฎา) pokes a fish (ป ปลา) in a basin (อ อ่าง) with an ox goad (ฏ ปฏัก), feeds a leaf (บ ใบไม้) to a turtle (ต เต่า), and puts a chicken (ก ไก่) on a plate (จ จาน).',
    'Thai schoolchildren learn them as ไก่จิกเด็กตายบนปากโอ่ง, “a chicken pecked a child to death on the rim of a jar”. Its เด็ก and ตาย also stand for ฎ and ฏ, which have the same sounds, and the full form names them: ไก่จิก เด็กตาย เฎ็กฏาย บนปากโอ่ง.',
  ],
  'script-high': [
    'Remember them: a tiger (ส เสือ) wants breakfast. It sniffs out a bag (ถ ถุง) of eggs (ข ไข่) and a bottle (ฃ ขวด) hidden in a chest (ห หีบ) under a pavilion (ศ ศาลา). It noses the lid (ฝ ฝา) open, and a bee (ผ ผึ้ง) stings it on the nose. Up on his stone seat (ฐ ฐาน), a hermit (ษ ฤๅษี) laughs and clashes his cymbals (ฉ ฉิ่ง).',
    'Thai schoolchildren learn them as ผีฝากถุงข้าวสารให้ฉัน, “a ghost left a bag of rice with me”. The other letters join the word with their sound: ฐ with ถุง, ศ ษ with สาร, and the obsolete ฃ with ข้าว.',
  ],
  'script-low-paired': [
    'Thai schoolchildren learn them as พ่อค้าฟันทองซื้อช้างฮ่อ, “a gold-toothed merchant buys a Haw elephant” (the Haw were Yunnanese caravan traders). Each word gives one sound, and the rarer letters with that sound join it: พ่อ for พ ภ, ค้า for ค ฅ ฆ, ฟัน for ฟ, ทอง for ท ธ ฑ ฒ, ซื้อ for ซ, ช้าง for ช ฌ, ฮ่อ for ฮ. Some schools use โชคภูโซ พุทโธ ไฮไฟ instead, which names ช ค ภ ซ พ ท ธ ฮ ฟ and leaves ฅ ฆ ฌ ฑ ฒ to learn by rote.',
    'Each of them is the low twin of a high-class letter with the same sound. The high rhyme ผีฝากถุงข้าวสารให้ฉัน gives ผ ฝ ถ ข ส ห ฉ, and their twins are พ ฟ ท ค ซ ฮ ช: the merchant’s rhyme again, in another order. And a shortcut for any letter: if it isn’t in the mid rhyme or the high rhyme, it’s low.',
  ],
  'script-low-sonorant': [
    'Remember them: out on the river, a giant (ย ยักษ์) rows a boat (ร เรือ) with a woman (ญ หญิง) and a novice monk (ณ เณร) aboard. A monkey (ล ลิง) snatches the woman’s ring (ว แหวน) and leaps onto a horse (ม ม้า) on the bank, while a snake (ง งู) chases a mouse (น หนู) up the string of a star-shaped kite (ฬ จุฬา).',
    'Thai schoolchildren learn them as งูใหญ่นอนอยู่ ณ ริมวัด โมฬีโลก, “a big snake lies beside Wat Molilok”.',
  ],
};
export function renderTonesPage() {
  const head = (text) => Object.assign(document.createElement('p'), { className: 'alpha-tones-head', textContent: text });
  const el = lessonEl;
  const thai = (tag, className, text) => Object.assign(el(tag, className, text), { lang: 'th' });
  const text = lessonText;
  const card = (id, th) => toneDeck(id).find((c) => c.thai === th);
  const chip = lessonChip, chips = lessonChips;
  // The five, a row each: its curve, its names, how it sounds (The Five Tones' cards) and a word to hear
  // it in. The row opens the tone's dialog. Tiles till 2026-12-14, when the topics' teaching came onto the
  // page (the user: Learn "is the only section that links out to the topics... we should inline this info").
  const tones = el('div', 'lesson-rows');
  for (const tone of TONE_ORDER) {
    const c = toneCard(tone);
    const b = el('button', 'lesson-row');
    b.type = 'button';
    const words = el('span', 'lesson-row-text');
    const name = el('span', 'lesson-row-name');
    name.append(el('b', `tone-${tone}`, cap(tone)), thai('span', '', TONE_THAI[tone]));
    words.append(name, el('span', 'lesson-row-how', c ? c.english.split(': ').slice(1).join(': ') : ''));
    b.append(toneCurve(tone), words, ...(c ? [thai('span', 'lesson-row-word', c.thai)] : []));
    b.addEventListener('click', () => showTonePop(b, tone));
    tones.append(b);
  }
  // All five on one syllable, twice (The Five Tones' two rows of five): a word each, in tone order.
  const fives = fiveTones().filter((c) => c.thai.split(' ').length === 5).map((c) => {
    const tl = c.translit.split(' ');
    return chips(c.thai.split(' ').map((th, i) => chip({ thai: th, translit: tl[i], english: `${toneOfTranslit(tl[i])} tone` })), 'tone-fives');
  });
  // The Five Tones' tongue-twister, here when Thai Script left the topics (2026-12-21, the user's yes to moving it).
  const twister = fiveTones().find((c) => c.thai === 'ไม้ใหม่ไม่ไหม้ไหม');
  const classes = classGrid();
  // A word of any topic, by its Thai (the examples below are the topics' words).
  const word = (th) => { for (const d of allDecks) { const c = d.cards.find((x) => x.thai === th); if (c) return c; } return null; };
  // The method on a word: its class, its mark or its ending, so its tone. From the rules' own reading of it
  // (toneBreakdown), so the page can't say other than Read's Step by step does.
  const worked = (th) => {
    const c = word(th);
    const syl = c && toneBreakdown(c.thai, c.translit);
    if (syl?.length !== 1 || syl[0].exception) return null;
    const x = syl[0];
    const box = el('div', 'lesson-worked');
    const say = thai('button', 'lesson-worked-word', c.thai);
    say.type = 'button';
    say.title = `Hear ${c.thai}`;
    say.addEventListener('click', () => speak(cardSay(c)));
    const steps = el('ol', 'lesson-steps');
    const li = (...parts) => { const i = el('li', ''); i.append(...parts); return i; };
    const end = { live: 'live: it ends in a sound you can hold', deadShort: 'dead, with a short vowel', deadLong: 'dead, with a long vowel' }[x.column];
    steps.append(
      li(thai('b', `cls-${CLASS_NAMES[x.cls]}`, x.clsLetter), ` is ${CLASS_NAMES[x.cls]} class${x.clsWhy ? ` (${x.clsWhy})` : ''}.`),
      x.mark ? li('It has ', thai('b', '', `◌${x.mark}`), ' ', thai('span', '', MARK_NAMES[x.mark]), ', so the ending doesn’t matter.') : li('No tone mark.'),
      ...(x.mark ? [] : [li(`The syllable is ${end}.`)]),
    );
    const curve = toneCurve(x.tone, { staff: false });
    curve.classList.add(`tone-${x.tone}`);
    const out = el('p', 'lesson-worked-tone');
    out.append(curve, el('b', `tone-${x.tone}`, `${cap(x.tone)} tone`), el('span', `tone-${x.tone}`, c.translit), el('span', 'lesson-worked-en', c.english.replace(/^(live|dead|\w+ tone): .*$/, '').trim()));
    box.append(say, steps, out);
    return box;
  };
  // A word the rules don't give: what they'd say, and what's said.
  const odd = (th) => {
    const c = word(th);
    const x = c && toneBreakdown(c.thai, c.translit)?.[0];
    if (!x?.exception) return null;
    const row = el('div', 'lesson-odd');
    const why = el('span', 'lesson-odd-why', `Spelt as ${x.rule}, said ${x.tone}.`);
    row.append(chip(c), why);
    return row;
  };
  const ld = toneDeckOf('script-live-dead');
  const ending = (kind) => chips((ld?.cards || []).filter((c) => c.english.startsWith(`${kind}: `) && !c.thai.includes(' ')).map((c) => Object.assign(chip(c), { title: `${c.thai} ${c.translit}: ${c.english}` })), 'tone-endings');
  const lead = toneDeckOf('script-leading');
  const pair = (a, b) => { const row = el('div', 'tone-pair'); row.append(chip(a), Object.assign(el('span', 'tone-pair-to', '→'), { ariaHidden: 'true' }), chip(b)); return row; };
  const pairs = el('div', 'tone-pairs');
  pairs.append(...TONE_LEAD_PAIRS.map(([a, b]) => [card('script-leading', a), card('script-leading', b)]).filter(([a, b]) => a && b).map(([a, b]) => pair(a, b)));
  const marks = Object.assign(document.createElement('div'), { className: 'mark-tiles' });
  for (const c of toneMarkCards()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mark-tile';
    b.append(Object.assign(document.createElement('span'), { className: 'mark-glyph', lang: 'th', textContent: c.thai }),
      Object.assign(document.createElement('b'), { lang: 'th', textContent: c.say || '' }));
    b.addEventListener('click', () => showMarkPop(b, c));
    marks.append(b);
  }
  // The tone chart as the word dialog's tone table has it (the user's call: the same way round): a row
  // a class; columns live, dead short, dead long, then the four marks.
  const sylAt = (cls, column) => TONE_CHART.find(([c]) => c === column)?.[2][CHART_CLASSES.indexOf(cls)] || null;
  const table = document.createElement('table');
  table.className = 'tone-chart';
  const th = (text, attrs = {}) => Object.assign(document.createElement('th'), { textContent: text, ...attrs });
  const head1 = document.createElement('tr');
  head1.append(th(''), th('no mark', { colSpan: 3 }), th('tone mark', { colSpan: 4 }));
  const head2 = document.createElement('tr');
  head2.append(th(''), ...TABLE_COLUMNS.map((c) => (TABLE_HEADS[c] ? th(TABLE_HEADS[c]) : th(`◌${c}`, { lang: 'th' }))));
  const thead = document.createElement('thead');
  thead.append(head1, head2);
  const tbody = document.createElement('tbody');
  for (const cls of CHART_CLASSES) {
    const tr = document.createElement('tr');
    tr.append(th(cap(CLASS_NAMES[cls]), { scope: 'row', className: `cls-${CLASS_NAMES[cls]}` }));
    tr.append(...TABLE_COLUMNS.map((column) => chartCell(sylAt(cls, column), cls, column)));
    tbody.append(tr);
  }
  table.append(thead, tbody);
  // The cells that differ from the mid row's are ringed: the chart is the mid row and three changes (below).
  [...tbody.rows].forEach((tr, i) => TABLE_COLUMNS.forEach((column, j) => {
    const t = tableTone(CHART_CLASSES[i], column);
    if (i && t && t !== tableTone('M', column)) tr.cells[j + 1].classList.add('tone-differs');
  }));
  const sub = lessonSub;
  // The classes' memory stories and school rhymes (TONE_CLASS_STORIES): shut, since they're long and the grid
  // above is what's looked at.
  const stories = () => {
    const more = el('details', 'lesson-more');
    more.append(el('summary', '', 'Stories and rhymes to remember them by'));
    for (const [id, cls, name] of [['script-mid', 'M', 'Mid class'], ['script-high', 'H', 'High class'], ['script-low-paired', 'L', 'Low class, with a high twin'], ['script-low-sonorant', 'L', 'Low class, the rest']]) {
      more.append(el('b', `lesson-more-head cls-${CLASS_NAMES[cls]}`, name), ...TONE_CLASS_STORIES[id].map(text));
    }
    return more;
  };
  // Tone Chants, a topic till 2026-12-16 (the user: "make it a bit in Tones → Learn"): each chant a row of its
  // syllables, then the lines schools teach by heart, from its cards.
  const chantBody = () => {
    const cards = toneDeck('script-tone-chants');
    const chant = (th) => {
      const c = cards.find((x) => x.thai === th), tl = c?.translit.split(' ');
      return c && chips(th.split(' ').map((t, i) => chip({ thai: t, translit: tl[i], english: `${toneOfTranslit(tl[i])} tone` })), 'tone-fives');
    };
    const line = (c) => {
      const b = el('button', 'lesson-line');
      b.type = 'button';
      b.append(thai('span', 'lesson-line-th', c.thai), el('span', 'lesson-line-tr', c.translit), el('span', 'lesson-line-en', c.english));
      b.addEventListener('click', () => speak(cardSay(c)));
      return b;
    };
    return [
      text('Thai children learn the chart by chanting it: one syllable run through every mark, class by class (ผันวรรณยุกต์). Say these until they come by themselves. Tap a syllable to hear it.'),
      sub('Mid class: all five tones'), chant('กา ก่า ก้า ก๊า ก๋า'), chant('ปา ป่า ป้า ป๊า ป๋า'),
      sub('High class: rising, low, falling'), chant('ขา ข่า ข้า'),
      sub('Low class: mid, falling, high'), chant('คา ค่า ค้า'),
      sub('Mid class, dead: low, then the marks'), chant('จะ จ้ะ จ๊ะ'),
      sub('Across the classes: one sound with a mid, a high and a low letter'), chant('กา ขา คา'), chant('กัด ขัด คัด'), chant('ตาก ถาก ทาก'),
      sub('The lines learned by heart. Tap one to hear it:'),
      ...cards.filter((c) => /^(อักษร|คำ)/.test(c.thai)).map(line),
    ];
  };
  const practise = lessonPractise; // on to the part of Tones that drills the section (a Cards deck, a Read kind, Listen)
  const deckOf = (set, label) => practise(`Practise: ${label} cards`, () => { setPreferences({ toneDeck: set }); delete sectionEngines.tones; goTonePage('cards'); });
  const readOf = (mode, label) => practise(`Practise: ${label}`, () => { setPreferences({ toneQuizModes: { ...getPreferences().toneQuizModes, read: mode } }); goTonePage('read'); });
  const row = lessonRow;
  const loans = toneDeck('script-loan-endings').filter((c) => { const x = toneBreakdown(c.thai, c.translit); return x?.length === 1 && x[0].exception; }).slice(0, 4);
  // The lesson, a section at a time (2026-12-14: one page of everything till then, five and a half screens
  // on a phone; asked what was wrong with Learn I listed that, no worked example, nothing leading to the
  // practice, a wall of 44 letters, borrowed text that repeated itself, and no word on exceptions; the user:
  // "it is worth it, please implement. We may do away with the topics later"). The text is this page's own
  // now, not the topics' `about`; the Thai in it and the examples are still theirs. One section open at a
  // time (buildLesson), so its headings are the contents and the chart is a tap away.
  const sections = [
    ['tones', 'The five tones', [
      text('Every Thai syllable is said on one of five tones, and the tone is part of the word: change it and it’s another word. Tap a tone for more on it.'),
      tones,
      // From Grammar Terms: Sounds & Tones' intro (2026-12-20, when the topics' intros went: LEARN_PLACES).
      text('English has all five shapes, as intonation: mid is ordinary speech, low a flat, bored “hmm”, falling a firm “No!”, high a surprised “Huh!” and rising a questioning “Really?”'),
      ...(fives.length ? [sub('All five on one syllable. Tap each to hear it:'), ...fives] : []),
      ...(twister ? [text('A tongue-twister on them, said high, low, falling, falling, rising:'), chips([chip(twister)])] : []),
      row(practise('Practise: Listen', () => goTonePage('listen')), deckOf('tone', 'The five tones')),
    ]],
    ['method', 'How to read a word’s tone', [
      text('The tone is in the spelling. Ask three things, in this order:'),
      (() => { const l = el('ol', 'lesson-steps lesson-method'); l.append(el('li', '', 'Which class is the first consonant: mid, high or low?'), el('li', '', 'Is there a tone mark? If so, the class and the mark give the tone.'), el('li', '', 'If not, is the syllable live or dead? The class and the ending give it.')); return l; })(),
      sub('Four words, worked through. Tap one to hear it:'),
      ...['มา', 'สวย', 'จับ', 'ข้าว'].map(worked).filter(Boolean),
      row(readOf('steps', 'Step by step')),
    ]],
    ['class', 'Step 1: the consonant’s class', [
      text('Every consonant belongs to one of three classes. The names are only names: a low-class letter isn’t said low. Learn the nine mid and the high ones; every other consonant is low. The dimmed letters are rare. Tap a letter for more on it.'),
      classes,
      stories(),
      row(deckOf('class', 'Consonant classes')),
    ]],
    ['marks', 'Step 2: the tone marks', [
      text('A mark sits over the first consonant and decides the tone with its class, whatever the ending. ◌่ and ◌้ are the common two; ไม้ตรี and ไม้จัตวา go on mid-class letters only.'),
      marks,
      text('The names count up: ไม้เอก is the first mark, ไม้โท the second, ไม้ตรี the third and ไม้จัตวา the fourth. เอก, โท, ตรี and จัตวา are old words for first to fourth.'), // Tone Marks & Symbols' intro (2026-12-20)
      text('On a low-class letter a mark gives the tone one step on from a mid- or high-class one: ◌่ is falling, not low; ◌้ is high, not falling. So ไม่ is falling and ไม้ high, while ป่า is low and ป้า falling.'),
      row(deckOf('mark', 'Tone marks')),
    ]],
    ...(ld ? [['ends', 'Step 3: live or dead', [
      text('With no mark, the ending decides. Hum the end of the syllable: if the sound can go on, it’s live (คำเป็น); if it stops short, it’s dead (คำตาย).'),
      text('Live: a long vowel, or a final -m, -n, -ng, -i or -o. ◌ำ, ไ, ใ and เ-า count, as they end in -m, -i and -o.'),
      ending('live'),
      text('Dead: a short vowel with nothing after it, or a final -k, -t or -p, however long the vowel.'),
      ending('dead'),
      row(deckOf('end', 'Live or dead')),
    ]]] : []),
    ['chart', 'The chart', [
      text('All of it on one grid: find the class’s row, then the column for the mark or the ending. Tap a syllable to hear it.'),
      table,
      // How to learn it, not only what it is (2026-12-14, the user: "Is the best way to learn the tone grid
      // documented in the app? what is the best way"; then "yes add it to the chart section"). "Two to know
      // first" (high class rising, mid and high dead low) till then: the first of these says both.
      sub('How to remember it'),
      text('Don’t learn seventeen cells. Learn the mid row, then what changes in the other two (the ringed cells).'),
      (() => {
        const ol = el('ol', 'lesson-steps lesson-remember');
        const li = (head, ...lines) => { const x = el('li', ''); x.append(el('b', '', head), ...lines.map((t) => el('span', '', t))); return x; };
        ol.append(
          li('Mid class is the base.', 'No mark, live: mid. The four marks give their tones in order: ◌่ low, ◌้ falling, ◌๊ high, ◌๋ rising. Dead: low.'),
          li('High class: one change.', 'No mark, live: rising, not mid (ขา, สี, หู). The rest as the mid row.'),
          li('Low class: two changes.', 'A mark lands one step later: ◌่ falling, ◌้ high. Dead goes by the vowel: short high, long falling. Those are the same two tones, so it’s one pattern twice.'),
        );
        return ol;
      })(),
      text('The class comes first: if you can’t tell it at a glance, the chart is no use. So the classes’ cards, then Step by step until the three questions are automatic, then Which tone for speed.'),
      row(deckOf('class', 'Consonant classes'), readOf('steps', 'Step by step'), deckOf('rule', 'The chart'), readOf('tone', 'Which tone')),
    ]],
    ['chant', 'The school chants', chantBody()],
    ...(lead ? [['lead', 'ห and อ in front', [
      text('The low-class letters ง ญ น ม ย ร ล ว have no high-class twin, so a silent ห is written in front to give them high-class tones.'),
      pairs,
      text('A silent อ does the same for ย in four words, making it mid class:'),
      chips(TONE_LEAD_FOUR.map((t) => card('script-leading', t)).filter(Boolean).map((c) => chip(c))),
      text('In a word of two syllables, a high- or mid-class letter with no vowel of its own lends its class to the low letter after it:'),
      chips(TONE_LEAD_TWO.map((t) => card('script-leading', t)).filter(Boolean).map((c) => chip(c))),
      row(deckOf('lead', 'ห and อ in front')),
    ]]] : []),
    ['odd', 'When the rules don’t hold', [
      text('The rules give nearly every Thai word its tone. A few common words are said otherwise, and these are worth knowing by heart:'),
      (() => { const box = el('div', 'lesson-odds'); box.append(...['เขา', 'ไหม', 'ก็'].map(odd).filter(Boolean)); return box; })(),
      text('ฉัน is spelt rising too, and said high in everyday speech. Read aloud carefully, all three keep the tone they’re written with.'), // Clusters & Odd Spellings' intro (2026-12-20)
      ...(loans.length ? [text('Words borrowed from English keep the tones Thai speakers gave them, often high on the last syllable, whatever the spelling says:'), chips(loans.map((c) => chip(c)))] : []),
    ]],
  ];
  buildLesson(els.alphaTones, sections, 'tones');
}
// The lesson's words, each set in columns as wide as its widest word and no wider (--w; measured, as a grid
// can't repeat a column sized by its content). Stretched to fill the row till then, a short word's button
// was half a phone's width (2026-12-14, the user: "short words take up a whole row though, be better if
// they only took up half"). A shut section measures nothing: again when one opens.
export function fitLessonWords(page = els.alphaTones) {
  for (const box of page.querySelectorAll('.lesson-words, .tone-pairs, .lesson-odds')) {
    if (!box.offsetParent) continue;
    box.style.removeProperty('--w');
    box.classList.add('measuring');
    const w = Math.max(0, ...[...box.querySelectorAll('.lesson-word')].map((b) => b.getBoundingClientRect().width));
    box.classList.remove('measuring');
    if (w) box.style.setProperty('--w', `${Math.ceil(w)}px`);
  }
}
