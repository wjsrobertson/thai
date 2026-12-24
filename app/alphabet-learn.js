// Alphabet, Learn.
import { alphaQuizTimer } from './alphabet-quiz.js';
import { alphaSets, setAlphaSet } from './alphabet.js';
import { allDecks } from './data.js';
import { toggleGrammarMenu } from './grammar-page.js';
import {
  buildLesson, classGrid, leaveLesson, lessonChip, lessonChips, lessonEl, lessonLeft, lessonPractise, lessonRow, lessonsOpen, lessonSub,
  lessonText, lessonTop, setLessonBack,
} from './lessons.js';
import { showVowelPop } from './letter-dialogs.js';
import { goTo, setView } from './nav.js';
import { renderDeckButton } from './scopes.js';
import { els } from './state.js';
import { getPreferences, setPreferences } from './store.js';
import { noteText } from './ui.js';

// ---------- the Alphabet's Learn (2026-12-16) ----------
// The user of พวก, its ว a vowel: "Ah it's a before a final vowel. I haven't learnt those yet", and yes to a page for it:
// how the script fits together, as Tones' Learn is for the tones. The text is this page's own, the examples the topics'
// cards. A section ends on where it's practised.
const ALPHA_WORDS = { // a word -> what it's called here, short
  มา: 'come', ขอ: 'ask for', จะ: 'will', เท: 'pour', แม่: 'mother', โต: 'big', ไป: 'go', ใจ: 'heart', กิน: 'eat', ดี: 'good', ถึง: 'reach', มือ: 'hand', ดู: 'look', ทุก: 'every',
  เรา: 'we', เสีย: 'broken', เรือ: 'boat', เกาะ: 'island', โต๊ะ: 'table', เธอ: 'you', ที่: 'at', อีก: 'again', เข้า: 'enter', ข้าว: 'rice', กา: 'crow', ขา: 'leg', วัน: 'day', คืน: 'night', เตะ: 'kick',
  เป็น: 'to be', แกะ: 'sheep', แข็ง: 'hard', ล็อก: 'lock', เดิน: 'walk', เคย: 'used to', ตัว: 'body', พวก: 'group', สวย: 'beautiful', ขวด: 'bottle', คน: 'person', ผม: 'I (a man)', รถ: 'car',
  สบาย: 'well', สมุด: 'exercise book', ตลาด: 'market', ถนน: 'road', ขนม: 'snack', บริษัท: 'company', บริการ: 'service', พร: 'blessing', ละคร: 'TV drama',
  กระดาษ: 'paper', กลม: 'round', กว้าง: 'wide', ขรุขระ: 'bumpy', ขลุ่ย: 'flute', ขวา: 'right', ครับ: 'polite word (a man)', คลอง: 'canal', ควัน: 'smoke', ตรง: 'straight', ประตู: 'door', ปลา: 'fish', ผลัก: 'push', พระ: 'monk', เพลง: 'song',
  กรรม: 'karma', ธรรมดา: 'ordinary', พรรค: 'political party', กิจกรรม: 'activity', บรรทัด: 'line of text', บรรทุก: 'to load', กรรไกร: 'scissors', ภรรยา: 'wife', สวรรค์: 'heaven', สร้างสรรค์: 'creative', การรักษา: 'treatment',
  จริง: 'true', สร้าง: 'build', เศร้า: 'sad', เสร็จ: 'finished', ทราบ: 'know (formal)', ทราย: 'sand',
  บัณฑิต: 'graduate', ฤดู: 'season', อังกฤษ: 'England', ฤกษ์: 'lucky time', ญาติ: 'relative', เหตุ: 'cause', อุบัติเหตุ: 'accident',
  กราฟ: 'graph', แก๊ส: 'gas', โค้ช: 'coach', บิล: 'bill', อีเมล: 'email', เบอร์: 'number', เบียร์: 'beer', กีตาร์: 'guitar', โทร: 'to phone', โทรศัพท์: 'telephone', ควร: 'should', บัตร: 'card', มิตร: 'friend', สมัคร: 'apply', สามารถ: 'be able to', จันทร์: 'moon', ศักดิ์สิทธิ์: 'sacred', ไทย: 'Thai',
  น้ำ: 'water', ได้: 'can', ไม้: 'wood', เก้า: 'nine', เช้า: 'morning', เท้า: 'foot', กอล์ฟ: 'golf', ฟิล์ม: 'film',
  ไก่: 'chicken', ไข่: 'egg', จาน: 'plate', ชาน: 'porch', เป็ด: 'duck', เผ็ด: 'spicy', ป้า: 'aunt', ผ้า: 'cloth', ตา: 'eye', ทา: 'spread on', บ้า: 'crazy', ใบ: 'leaf', ตี: 'hit',
  ฟุตบอล: 'football', เสิร์ฟ: 'serve', บลูทูธ: 'Bluetooth', ไฟล์: 'file', ไลน์: 'LINE', กัน: 'each other', คัน: 'itchy', ปิด: 'close', ผิด: 'wrong', ดำ: 'black', ตำ: 'pound',
  แม่ไปตลาด: 'Mum’s gone to the market', รถไฟ: 'train', พี่น้อง: 'brothers and sisters', ขนมปัง: 'bread', สัปดาห์: 'week', 'เด็ก ๆ': 'the kids', ประวัติศาสตร์: 'history',
  พรุ่งนี้จะไปทะเล: 'going to the sea tomorrow', ไปไหนครับ: 'where are you going?',
  นก: 'bird', สุข: 'happy', มด: 'ant', อาจ: 'may', โอกาส: 'chance', ชอบ: 'like', ภาพ: 'picture', ชาม: 'bowl', อาหาร: 'food', บุญ: 'merit', ลิง: 'monkey', ยาย: 'grandmother', ขาว: 'white' };
// The vowels that change before a final (VOWEL_FORM_OF): alone, then before one, a word for each, and what happens.
export const VOWEL_CHANGES = [
  ['อะ', 'อั', 'จะ', 'วัน', 'ะ goes, and ◌ั sits over the consonant.'],
  ['อัว', 'อว', 'ตัว', 'พวก', '◌ั goes, and only ว is left.'],
  ['อือ', 'อื', 'มือ', 'คืน', 'The อ goes.'],
  ['เออ', 'เอิ', 'เธอ', 'เดิน', 'The อ becomes ◌ิ. Before ย it just goes: เคย.'],
  ['เอะ', 'เอ็', 'เตะ', 'เป็น', 'ะ goes, and ◌็ says it’s short.'],
  ['แอะ', 'แอ็', 'แกะ', 'แข็ง', 'The same: ะ goes, and ◌็ comes.'],
  ['เอาะ', 'อ็อ', 'เกาะ', 'ล็อก', 'Mostly in words from English.'],
  ['โอะ', '', 'โต๊ะ', 'คน', 'Nothing is written: two consonants with no vowel between them have a short o.'],
];
export function renderAlphaLearn() {
  const el = lessonEl, text = lessonText, sub = lessonSub;
  const find = (th) => { for (const d of allDecks) { const c = d.cards.find((x) => x.thai === th); if (c) return c; } return null; };
  const chip = (th) => { const c = find(th); const label = ALPHA_WORDS[th]; return c && lessonChip({ ...c, english: label || c.english }, label); };
  const words = (...list) => lessonChips(list.map(chip));
  const cards = (label, set) => lessonPractise(`Cards: ${label}`, () => { setAlphaSet(set); goAlphaPage('cards'); });
  const write = (label, set) => lessonPractise(`Write: ${label}`, () => { setAlphaSet(set); goAlphaPage('write'); });
  const quiz = (label, id) => lessonPractise(`Quiz: ${label}`, () => { setPreferences({ alphaQuiz: id }); goAlphaPage('quiz'); }); // 2026-12-19
  const changes = el('div', 'al-changes');
  changes.append(...VOWEL_CHANGES.map(([alone, before, a, b, why]) => {
    const row = el('div', 'al-change');
    const shape = (v) => { // a vowel: its dialog
      const x = Object.assign(el('button', 'al-shape', v), { type: 'button', lang: 'th', title: `More about ${v}` });
      x.addEventListener('click', () => showVowelPop(x, alphaSets.vowels.cards.find((c) => c.thai === v)));
      return x;
    };
    const arrow = () => Object.assign(el('span', 'tone-pair-to', '→'), { ariaHidden: 'true' });
    const head = el('div', 'al-change-head');
    head.append(shape(alone), arrow(), before ? shape(before) : el('span', 'al-none', 'not written'));
    const pair = el('div', 'tone-pair');
    pair.append(chip(a), arrow(), chip(b));
    row.append(head, noteText(el('p', 'al-change-why'), why), pair);
    return row;
  }));
  buildLesson(els.alphaLearn, [
    ['written', 'How Thai is written', [
      text('Thai runs left to right, with no capitals and no spaces between words. A space is more like a comma or a full stop.'),
      text('It’s written in syllables. Each has a consonant, and its vowel is written around that consonant.'),
      text('A vowel can’t stand alone. Where a syllable starts with a vowel sound, the silent letter อ holds the consonant’s place: อีก. That’s why the vowels here are shown on อ.'),
      text('A consonant’s name is its sound and a word that has it: ก is กอ ไก่, ไก่ being a chicken. People use the names to spell aloud, as two letters can share a sound.'),
      lessonRow(cards('consonants', 'consonants'), write('consonants', 'consonants'), quiz('word breaks', 'breaks')),
    ]],
    ['classes', 'The three classes', [
      text('Every consonant is mid, high or low class. The class isn’t how the letter sounds. It helps decide the syllable’s tone: กา has a mid-class letter and a mid tone, ขา a high-class one and a rising tone.'),
      words('กา', 'ขา'),
      text('It’s also why one sound can have two letters: ข and ค are both kh, ถ and ท both th, ผ and พ both ph. One of each is high and the other low.'),
      text('Learn the mid and the high ones; every other consonant is low. The dimmed letters are rare. Tap a letter for more on it.'),
      classGrid(),
      lessonRow(lessonPractise('Tones: how the class gives the tone', () => {
        leaveLesson();
        setLessonBack({ page: 'alphabet', to: 'tones', open: new Map(lessonsOpen), left: lessonLeft });
        setPreferences({ tonePage: 'learn' });
        goTo('tones');
      })),
    ]],
    ['vowels', 'Where the vowels go', [
      text('A vowel’s parts sit after, before, above or below the consonant, and some go round it. Wherever it’s written, it’s said after the consonant: เท is th, then ee.'),
      sub('After'), words('มา', 'ขอ', 'จะ'),
      sub('Before'), words('เท', 'แม่', 'โต', 'ไป', 'ใจ'),
      sub('Above'), words('กิน', 'ดี', 'ถึง'),
      sub('Below'), words('ดู', 'ทุก'),
      sub('In more than one place'), words('เรา', 'มือ', 'เรือ', 'เสีย', 'ตัว', 'เกาะ', 'เธอ'),
      text('A tone mark goes over the consonant, above any vowel that’s there: ที่. With two consonants at the start, it goes over the second, and so does a vowel above or below. A vowel in front goes before both.'),
      sub('Short and long'),
      text('Nine vowels come in pairs, a short and a long, and the length can be the only difference between two words:'),
      words('เข้า', 'ข้าว'),
      // Four things no Learn page said (2026-12-21, the user: "are there any other rules like the R rule that we are
      // missing", and yes to these): this, ◌์ over more than its letter, สามารถ's ร and ไทย's ย (The final sounds).
      sub('Written short, said long'),
      text('◌ำ, ไ and เ-า are short vowels, but a few very common words say them long: น้ำ is náam, not nám.'),
      words('น้ำ', 'ได้', 'ไม้', 'เก้า', 'เช้า', 'เท้า'),
      text('Nothing in the spelling tells you which. ไม่, not, stays short, and ไม้, wood, is long. They’re learnt word by word, and the tone is the same either way.'),
      lessonRow(cards('vowels', 'vowels'), write('vowels', 'vowels'), quiz('vowels', 'vowel'), quiz('short or long', 'length')),
    ]],
    ['final', 'When a final follows', [
      text('A final is a consonant that closes the syllable: the น of กิน. Most vowels stay as they were. These eight change, so the same sound has two spellings. Tap a vowel for more on it, or a word to hear it.'),
      changes,
      // The unwritten a (2026-12-18, the user's request: it was only in the topics' cards, Where Words Begin and End and
      // Clusters & Odd Spellings; Tones' Learn has it for the class it lends, not the vowel). Here, after โอะ's row.
      sub('No vowel written'),
      text('Two consonants alone are one syllable, with the short o of the last row: คน. When the second has a vowel of its own, it starts a new syllable, and the first, left alone, is said with a short a: สบาย is สะ, then บาย.'),
      words('สบาย', 'สมุด', 'ตลาด'),
      text('With no vowel anywhere in the word, work from the end. The last two letters pair up with an o, and the one left in front takes an a: ถนน is ถะ, then นน.'),
      words('ถนน', 'ขนม'),
      text('Two letters said together at the start have no a between them: ปลา. Nor does a silent ห: หมา.'),
      // Which pairs (2026-12-19: the user asked why กล้วย has no vowel between ก and ล, then for the list here). The
      // letters singly, a word a pair: a bare กว has no clip to play on a tap.
      text('Only fifteen pairs are said together. The first letter is ก, ข, ค, ต, ป, ผ or พ. The second is ร or ล, or ว after ก, ข and ค; ต takes only ร, and ผ only ล. Any other pair splits, and the first letter takes the a.'),
      words('กระดาษ', 'กลม', 'กว้าง', 'ขรุขระ', 'ขลุ่ย', 'ขวา', 'ครับ', 'คลอง', 'ควัน', 'ตรง', 'ประตู', 'ปลา', 'ผลัก', 'พระ', 'เพลง'),
      // บริษัท's ɔɔ (2026-12-18: the user asked what it was, and for a short line on it).
      text('In a few words from Pali and Sanskrit the unwritten vowel is a long ɔɔ instead: บ before ริ is said บอ, and a consonant with a last ร after it ends in -ɔɔn.'),
      words('บริษัท', 'บริการ', 'พร', 'ละคร'),
      // จริง's ร (2026-12-19: the user asked why จริงด้วย has no r, then for it here). With the other letters that
      // are written one way and said another, there being no section for clusters.
      sub('A ร that isn’t said'),
      text('Two consonants said together at the start are both heard: ประตู. In a few words a ร is written after the first and not said: จริง is jing, with no r.'),
      words('จริง', 'สร้าง', 'เศร้า', 'เสร็จ'),
      text('In a few more, ทร at the start is said as s:'),
      words('ทราบ', 'ทราย'),
      // ฑ, ฤ and the silent ติ: Clusters & Odd Spellings' intro, here when the topics' intros went (2026-12-20, the
      // user: "get rid of all the special intros and just have the topics as word/phrase lists").
      sub('Letters from Pali and Sanskrit'),
      text('ฑ is usually th, and d in a few words. ฤ is a vowel written as a letter: rʉ on its own, ri after some consonants, and rəə in one word.'),
      words('บัณฑิต', 'ฤดู', 'อังกฤษ', 'ฤกษ์'),
      text('A last -ti or -tu is often written and not read. The -ti comes back inside many longer words.'),
      words('ญาติ', 'เหตุ', 'อุบัติเหตุ'),
      sub('ว, a consonant or a vowel?'),
      text('It’s one letter with two jobs. First in a syllable, it’s w: วัน. Last, it’s a glide: ขาว. Between two consonants, with no other vowel written, it’s the vowel ua:'),
      words('พวก', 'สวย', 'ขวด'),
      text('The shape changes but the length doesn’t. ตัว is long, and so is พวก. That matters for its tone: พ is low class, the vowel is long and it ends in a stop, so it’s falling.'),
      lessonRow(cards('vowels', 'vowels'), write('vowels', 'vowels'), quiz('vowels before a final', 'closed'), quiz('unwritten vowels', 'hidden')),
    ]],
    // รร (2026-12-20: the user, at กรรม's card, asked why the double ร was silent, then for this and its quiz). A
    // section of its own: When a final follows has its row of buttons full.
    ['rr', 'Two ร together', [
      text('Two ร side by side in one syllable aren’t an r. They’re a vowel, a short a. With a final after them, that’s all they are: กรรม is said gam.'),
      words('กรรม', 'ธรรมดา', 'พรรค', 'กิจกรรม'),
      text('With no final after them, they’re an: บรรทัด is ban-thát.'),
      words('บรรทัด', 'บรรทุก', 'กรรไกร', 'ภรรยา'),
      text('A letter under ◌์ isn’t said, so it doesn’t count as a final:'),
      words('สวรรค์', 'สร้างสรรค์'),
      // (the user, the same day: "does it count as a vowel? is it a short vowel for tone purposes")
      text('It isn’t a vowel of its own, so it’s not among the vowels: it’s a second way of writing อะ, as ◌ั is. For the tone it’s short like them: พรรค is low class, short and ends in a stop, so it’s high.'),
      text('The words are from Sanskrit, which said the r: กรรม is karma. Thai kept it in the spelling and stopped saying it.'),
      sub('Two ร that only meet'),
      text('Where one syllable ends in ร and the next starts with ร, they’re two letters as usual: the first ends its syllable as -n, and the second is an r.'),
      words('การรักษา'),
      lessonRow(quiz('double ร', 'rr')),
    ]],
    ['sounds', 'The final sounds', [
      text('A syllable can end in only eight consonant sounds, so many letters sound different at the end. The three stops, -k, -t and -p, are cut off short, with no puff of air.'),
      sub('-k'), words('นก', 'สุข'),
      sub('-t, which s, j, ch and th sounds become too'), words('มด', 'รถ', 'อาจ', 'โอกาส'),
      sub('-p'), words('ชอบ', 'ภาพ'),
      sub('-n, which ร, ล and ญ become too'), words('กิน', 'อาหาร', 'ฟุตบอล', 'บุญ'),
      sub('-m and -ng'), words('ชาม', 'ลิง'),
      sub('-i and -o, the glides ย and ว'), words('ยาย', 'ขาว'),
      // The schools' names for the groups: Final Sound Families' cards, here when Thai Script left the topics
      // (2026-12-21, the user's yes to moving them).
      sub('What Thai schools call them'),
      text('Each group is a “mother”, แม่, named for a syllable that ends in its sound. A syllable with no final is in แม่ ก กา.'),
      words('แม่ ก กา', 'แม่กก', 'แม่กด', 'แม่กบ', 'แม่กง', 'แม่กน', 'แม่กม', 'แม่เกย', 'แม่เกอว'),
      // The four cases together (2026-12-21, the user: "how do I know if a final R is silent or becomes -n", and yes to
      // this). บัตร's kind wasn't here; โทร's note came up from Words from English, where it was added earlier in the day.
      sub('Is a last ร said?'),
      text('Alone after a vowel, it’s -n. The vowel may be one that isn’t written:'),
      words('อาหาร', 'ควร', 'ละคร'),
      text('After another consonant at the end, it isn’t said, with no mark. The consonant before it is the final:'),
      words('บัตร', 'มิตร', 'สมัคร'),
      text('Under ◌์ it isn’t said (เบอร์, below). And รร isn’t an r at all: the double ร, above.'),
      text('In a few words a ร just before the final isn’t said either:'),
      words('สามารถ'),
      text('โทร, to phone, is one to learn by itself. It’s said thoo, short for โทรศัพท์, where the ร is said.'),
      words('โทร', 'โทรศัพท์'),
      sub('Other letters that aren’t said'),
      text('◌์ can silence the letter before its own as well, or a vowel with its letter:'),
      words('จันทร์', 'ศักดิ์สิทธิ์'),
      text('ไทย has a last ย that’s written and not said: ไ already ends in that sound.'),
      words('ไทย'),
      // English Loan Endings' intro (2026-12-20).
      sub('Words from English'),
      // เสิร์ฟ, บลูทูธ, and ไฟล์ and ไลน์ below: English Loan Endings' cards, here when its button went (2026-12-21, the user:
      // "inline in Learn where useful and succinct").
      text('An English ending that Thai doesn’t have takes the nearest of the eight: f and v become -p, s, sh, ch and th become -t, and l becomes -n, or -w in speech.'),
      words('กราฟ', 'เสิร์ฟ', 'แก๊ส', 'โค้ช', 'บลูทูธ', 'บิล', 'อีเมล'),
      // Two sentences, the last r with words of its own (2026-12-21, the user's request).
      // "In an English word" (2026-12-21, the user: this "isn't quite true of" โทร, "silent but has no marker"; โทร is
      // in Is a last ร said?, above).
      text('In an English word, a last r isn’t said. It’s written, with ◌์ over it: the mark for a letter that’s written and not read.'),
      words('เบอร์', 'เบียร์', 'กีตาร์'),
      text('Of two consonants at the end, one is left silent, under ◌์ too.'),
      words('กอล์ฟ', 'ฟิล์ม'),
      text('ไ already ends in its own sound, so a consonant after it is written and not said:'),
      words('ไฟล์', 'ไลน์'),
      lessonRow(quiz('final sounds', 'final'), quiz('whole words', 'say')),
    ]],
    // The Sound Pairs topics' intros and tiles (2026-12-20): the pairs to tap, and Quiz's by-ear drill.
    ['pairs', 'Sounds to tell apart', [
      text('Thai keeps apart some sounds that English hears as one. Hold a hand in front of your mouth: kh, ch, ph and th send out a puff of air, and g, j, p and t send none.'),
      // กัน and คัน, ปิด and ผิด, ดำ and ตำ: from the Sound Pairs topics, when their buttons went (2026-12-21).
      sub('g and kh, j and ch'), words('ไก่', 'ไข่'), words('กัน', 'คัน'), words('จาน', 'ชาน'),
      sub('p and ph, t and th'), words('เป็ด', 'เผ็ด'), words('ปิด', 'ผิด'), words('ป้า', 'ผ้า'), words('ตา', 'ทา'),
      text('ป and ต have no puff, so to English ears they sound like b and d. But บ and ด are a true b and d, and each pair here is two words.'),
      sub('b and p, d and t'), words('บ้า', 'ป้า'), words('ใบ', 'ไป'), words('ดี', 'ตี'), words('ดำ', 'ตำ'),
      lessonRow(quiz('sounds by ear', 'ear')),
    ]],
    // Where Words Begin and End's intro (2026-12-20): where a syllable starts is in the sections above.
    ['words', 'Where a word ends', [
      // The examples, and the line on front vowels and tone marks: Where Words Begin and End's cards, here when its
      // button went (2026-12-21). The section had text and no word to hear.
      text('With no spaces, reading is finding where each word stops. Native Thai words are mostly one syllable, so take each syllable as a word first.'),
      words('แม่ไปตลาด'),
      text('A vowel written in front of its consonant starts a syllable, and a tone mark sits over the consonant its syllable starts with.'),
      words('รถไฟ', 'พี่น้อง'),
      text('A syllable with an unwritten a leans on the next one, so its word goes on. ◌์ and ๆ end a word.'),
      words('ขนมปัง', 'สัปดาห์', 'เด็ก ๆ'),
      text('The rare letters ศ, ษ, ธ, ภ, ฐ and ณ mark a longer word, from Pali or Sanskrit.'),
      words('ประวัติศาสตร์'),
      text('The small grammar words are signposts: จะ, ไม่ and กำลัง come just before a verb, and ครับ, ค่ะ, นะ and ไหม end a sentence.'),
      words('พรุ่งนี้จะไปทะเล', 'ไปไหนครับ'),
      text('A few strings read two ways, and only the sentence decides: ตากลม is ตา กลม, round eyes, or ตาก ลม, to sit out in the breeze.'),
      sub('In speech'),
      text('Blends soften when people talk fast: the r often drops, so ครับ is kháp. Many say r as l, and รถ is lót.'),
      lessonRow(quiz('word breaks', 'breaks')),
    ]],
  ], 'alphabet');
}
// The Alphabet's pages, Learn | Letters | Cards | Write | Quiz (prefs.alphaPage). Learn is come back to where it was left.
export const alphaPageNow = () => (['learn', 'cards', 'write', 'quiz'].includes(getPreferences().alphaPage) ? getPreferences().alphaPage : 'letters');
export function goAlphaPage(page) {
  if (page !== 'learn') leaveLesson();
  if (page !== 'quiz') clearTimeout(alphaQuizTimer); // (a step left half way: showAlphaQuiz asks a new word)
  toggleGrammarMenu(false); // Quiz's drills, left open
  setPreferences({ alphaPage: page });
  if (page === 'cards') setView('flashcards', { section: 'alphabet' });
  else setView('alphabet'); // Learn, Letters, Write or Quiz (renderAlphabet)
  renderDeckButton(); // Quiz's is its drill, the others' the set
  window.scrollTo(0, page === 'learn' ? lessonTop() : 0);
}
