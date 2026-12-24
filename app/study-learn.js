// Words, Learn and Phrases, Learn.
import { buildLesson, lessonChip, lessonChips, lessonSub, lessonText, lessonTop } from './lessons.js';
import { setView } from './nav.js';
import { deckOfId } from './scopes.js';
import { els, state } from './state.js';

// ---------- Words' and Phrases' Learn (2026-12-20) ----------
// The user, of the topics' intros that no Learn page had a place for: "some of this could go in new subsections
// in the Words section", then "I meant Learn" and "Phrases -> Learn sounds cool, let's try it". A view of its own,
// 'learn', first in the List | Cards switch (STUDY_VIEWS, so the tab, the saved page and the kind are Words' or
// Phrases'), with no topic to choose. A lesson each (buildLesson, keys 'words' and 'phrases'): the text is this
// page's own, from thirteen topics' `about`; the examples are those topics' cards. A section ended on
// buttons to the topics themselves till 2026-12-21 (the user, of Learn's links to topics: "remove those buttons"). Thai in the text that no card or note has is in data/learn-phrases.json, so it's recorded
// (tools/gen_audio.py). The word origins in "Where Thai words come from" are from Wiktionary's etymologies
// (2026-10-15, as the topic's intro said).
export function goStudyLearn(kind = state.kind) {
  setView('learn', { section: kind });
  window.scrollTo(0, lessonTop());
}
export function renderStudyLearn() {
  const text = lessonText, sub = lessonSub;
  const card = (deck, th) => deckOfId(deck)?.cards.find((c) => c.thai === th) || null;
  // A topic's words as chips: a word, or [word, what it's called here] where the card's English is a rule.
  const words = (deck, ...list) => lessonChips(list.map((w) => { const [th, label] = [].concat(w); const c = card(deck, th); return c && lessonChip(label ? { ...c, english: label } : c, label || c.english); }));
  const WORDS = () => {
    const LW = 'script-loanwords', MORE = 'script-loanwords-more', CP = 'script-compounds', HP = 'script-homophones', RH = 'script-rhyme', PF = 'lang-poetry-forms',
      PN = 'lang-poetic-nature', PP = 'lang-poetic-people', RL = 'cul-register-ladders', MK = 'religion-monks', MS = 'script-misspellings';
    return [
      ['origins', 'Where Thai words come from', [
        text('Thai has borrowed from Pali and Sanskrit for religion, learning and the state, from Khmer for royal and formal words, from Chinese for food and trade, and from English. The spelling often says which.'),
        sub('Native Thai'),
        text('Mostly one syllable, often with a tone mark, each final spelt with the plain letter for its sound, and no silent letters.'),
        words(LW, ['พ่อ', 'father'], ['กิน', 'eat'], ['ใจ', 'heart']),
        sub('Pali and Sanskrit'),
        text('Longer, with the rare letters such as ฆ, ศ, ษ and ฬ, odd finals and silent letters, and almost never a tone mark.'),
        words(LW, ['ศึกษา', 'study'], ['เมฆ', 'cloud'], ['ทุกข์', 'suffering'], ['กีฬา', 'sport']),
        // Native or Borrowed's pair, here when its button went (2026-12-21).
        text('Some words came in twice, once from each: วิชา is the Pali form and วิทยา the Sanskrit.'),
        words(LW, ['วิชา', 'school subject'], ['วิทยา', 'knowledge, -ology']),
        sub('Khmer'),
        text('Many start with bang-, ban- or bam-, or add ◌ำ to a shorter word. They end in letters such as จ, ร and ล, and often have a leading letter.'),
        words(LW, ['บังคับ', 'force'], ['บันได', 'stairs'], ['ตำรวจ', 'police'], ['ถนน', 'road'], ['เสด็จ', 'go (royal)']),
        sub('Chinese and English'),
        text('Chinese words bring the marks ◌๊ and ◌๋. English ones bring finals such as ฟ, silent letters, and tones the rules don’t give.'),
        words(LW, ['ก๋วยเตี๋ยว', 'noodle soup'], ['เกี๊ยว', 'wonton'], ['กอล์ฟ', 'golf'], ['คอมพิวเตอร์', 'computer']),
        sub('From further afield'),
        text('Ayutthaya was a trading port. Persian and Indian merchants lived there, Malays traded from the south, the Portuguese came in 1511 and the French in the 1660s. Each left words, mostly for what they brought: fruit, food, soap, coins, religion. Japanese is the newest source, through food and pop culture.'),
        words(MORE, 'สบู่', 'ขนมปัง', 'กาแฟ', 'องุ่น', 'กุหลาบ', 'ทุเรียน', 'สุกี้', 'คาราโอเกะ'),
      ]],
      ['compounds', 'Long words: how they join', [
        text('Pali and Sanskrit words join with no space, and schools teach two ways the join is read.'),
        text('สมาส: the words sit side by side, and the last letter of the first is said again with a short vowel. รัฐ and บาล make รัฐบาล, rát-thà-baan.'),
        words(CP, 'รัฐบาล', 'สุขภาพ', 'คุณภาพ', 'ราชการ'),
        text('A written ◌ิ or ◌ุ that is silent at the end of a word comes back. A native Thai word added on isn’t linked, though a few are anyway.'),
        words(CP, 'ภูมิศาสตร์', 'ภูมิใจ', 'ผลไม้'),
        text('สนธิ: the two vowels that meet merge into one.'),
        words(CP, 'ธนาคาร', 'วิทยาลัย', 'สุโขทัย'),
      ]],
      ['same', 'Same sound, same spelling', [
        text('คำพ้องเสียง are words with one sound and several spellings, often a native word beside a Pali or Sanskrit one with its silent letters. Tap through each set.'),
        words(HP, 'ค่า', 'ฆ่า', 'ข้า'), words(HP, 'บาท', 'บาตร'), words(HP, 'ศาล', 'สาร', 'สาน'), words(HP, 'พัน', 'พันธุ์', 'ภัณฑ์'), words(HP, 'จันทร์', 'จันทน์'), words(HP, 'โจทย์', 'โจทก์'),
        text('คำพ้องรูป are one spelling with two readings, and only the sentence tells you which.'),
        words(HP, 'สระ', 'พยาธิ', 'ตากลม'),
        text('Many words are both: one spelling and one sound, with several meanings.'),
        words(HP, 'ขัน', 'ตา'),
      ]],
      ['rhyme', 'Rhyme and verse', [
        text('Thai verse is built on rhyme. Two syllables rhyme when they share the vowel, its length and the final. The tone and the first consonant don’t matter.'),
        words(RH, 'กิน', 'ดิน', 'หิน'), words(RH, 'ดาว', 'ข้าว', 'ขาว'), words(RH, 'รัก', 'พัก', 'ผัก'), words(RH, 'ใจ', 'ไป', 'ไฟ'),
        text('A short vowel doesn’t rhyme with a long one, and different vowels don’t rhyme even with the same final.'),
        words(RH, 'กัน', 'การ'), words(RH, 'เรียน', 'เรือน'),
        text('Alliteration is syllables that start with the same sound. Poets put it inside a line, for its music.'),
        words(RH, 'ร่าเริง', 'ยิ้มแย้ม', 'จริงจัง'),
        sub('How a verse is built'),
        text('กลอนแปด is the commonest form. A stanza has four lines of about eight syllables, and the rhymes chain. The end of the first line rhymes with the third or fifth syllable of the second, the end of the second with the end of the third, and the end of the third with the third or fifth syllable of the fourth. The end of a stanza rhymes with the end of the next one’s second line.'),
        words(PF, 'บท', 'วรรค', 'สัมผัสนอก', 'สัมผัสใน'),
        text('Other forms count differently. กาพย์ยานี has lines of five and six syllables, โคลงสี่สุภาพ fixes where two of the tone marks fall, and ฉันท์ is built from heavy and light syllables. Poem: The Morning Market, in Stories, is a กลอนแปด.'),
      ]],
      ['poetic', 'Words for verse', [
        text('Verse needs words of different sounds for one thing, to fit the rhymes, so it keeps several for each, mostly from Pali and Sanskrit. Schools teach them as คำไวพจน์, synonyms. You’ll meet them in poems, song lyrics and names.'),
        sub('The moon, the sun, water'),
        words(PN, 'จันทรา', 'ศศิธร', 'แข', 'สุริยา', 'ทินกร', 'ตะวัน', 'วารี', 'ชล'),
        sub('People and things'),
        words(PP, 'นารี', 'กัลยา', 'นงคราญ', 'ทรามวัย', 'สุวรรณ', 'กาญจนา'),
        text('Some live on in names and places: ศศิธร and กาญจนา are girls’ names, and สุวรรณภูมิ airport is “the golden land”.'),
      ]],
      ['register', 'One idea, many words', [
        text('Thai changes the verb itself, depending on who is doing it and where you are. The word follows the person, not the listener: an abbot’s meal takes the monks’ word even when you’re telling a friend.'),
        sub('Eat'), words(RL, 'แดก', 'กิน', 'ทาน', 'รับประทาน', 'ฉัน', 'เสวย'),
        sub('Sleep'), words(RL, 'นอน', 'จำวัด', 'บรรทม'),
        sub('Be ill'), words(RL, 'ไม่สบาย', 'ป่วย', 'อาพาธ', 'ประชวร'),
        sub('Die'), words(RL, 'ซี้แหงแก๋', 'ตาย', 'เสีย', 'เสียชีวิต', 'ถึงแก่กรรม', 'มรณภาพ', 'สวรรคต'),
        sub('Talking to and about monks'),
        text('Monks are called by rank and age. A monk calls himself อาตมา and a layperson โยม, and says เจริญพร where you would say ครับ.'),
        words(MK, 'หลวงพ่อ', 'หลวงพี่', 'หลวงตา', 'เณร'),
        text('You invite a monk, offer or hand things to him, and bow to the floor three times, each with a word of its own.'),
        words(MK, 'นิมนต์', 'ถวาย', 'ประเคน', 'กราบ'),
        text('Monks eat nothing after noon. A woman never touches a monk: she lays an offering on a cloth he puts down.'),
      ]],
      ['spelling', 'Spellings people get wrong', [
        text('Schools drill these because Thais get them wrong too, so you’ll see the wrong forms on signs and in chat. Each card’s note gives the usual mistake.'),
        words(MS, 'สังเกต', 'อนุญาต', 'โอกาส', 'เกม', 'อีเมล', 'นะคะ'),
        sub('ใ or ไ?'),
        text('Two letters write the vowel ai. Only twenty words use ใ, and every other one uses ไ. Schoolchildren learn the twenty in a rhyme. Tap a line to hear it.'),
        ...['ผู้ใหญ่หาผ้าใหม่ ให้สะใภ้ใช้คล้องคอ', 'ใฝ่ใจเอาใส่ห่อ มิหลงใหลใครขอดู', 'จะใคร่ลงเรือใบ ดูน้ำใสและปลาปู', 'สิ่งใดอยู่ในตู้ มิใช่อยู่ใต้ตั่งเตียง', 'บ้าใบ้ถือใยบัว หูตามัวมาใกล้เคียง', 'เล่าเท่าอยู่ในเพียง ยี่สิบม้วนจำจงดี'].map(text),
        text('It ends: that’s all twenty, remember them well.'),
      ]],
    ];
  };
  const PHRASES = () => {
    const NO = 'conv-saying-no', VG = 'conv-staying-vague';
    return [
      ['later', 'Saying no: putting it off', [
        text('Between adults who aren’t close a flat ไม่ is rare, and to someone older or senior it’s hardly ever said: it costs them face and makes you look rude. Thais say no by putting things off, giving a reason or staying vague, and the listener hears the no.'),
        words(NO, 'ไว้คราวหน้า', 'ไว้ก่อน', 'เดี๋ยวดูก่อน', 'ขอคิดดูก่อน', 'เดี๋ยวค่อยว่ากัน'),
        text('“Next time” is a no unless a day comes with it.'),
      ]],
      ['reason', 'A reason nobody checks', [
        text('“Not very free” answers the invitation. It isn’t a report on your diary, and asking what the errand is, is pushing.'),
        words(NO, 'ไม่ค่อยว่าง', 'ยังไม่แน่'), words(VG, 'ไปธุระ'),
      ]],
      ['twice', 'Offers go round twice', [
        text('Offered food, a lift or help, many people decline once so as not to impose. A good host insists, and the second offer is taken. A real no comes again, with a reason or a full stomach.'),
        words(NO, 'เกรงใจจัง', 'ไม่เป็นไร', 'ไม่ต้องหรอก', 'อิ่มแล้ว'),
      ]],
      ['yes', 'Hearing a yes, hearing a no', [
        text('แล้วแต่ is a yes with a shrug, ได้มั้ง hardly a yes at all, and คงไม่ได้ is a no.'),
        words(NO, 'แล้วแต่', 'ได้มั้ง', 'คงไม่ได้'),
        text('ไม่เอา is fine with family and close friends, and blunt anywhere else. ไม่ได้จริง ๆ is the no that comes after the soft ones.'),
        words(NO, 'ไม่เอา', 'ไม่ได้จริง ๆ'),
      ]],
      ['vague', 'Nosy questions, vague answers', [
        text('Thais ask what you earn, what you paid and why you aren’t married without meaning to pry. A vague answer is just as normal, and nobody presses for the number.'),
        sub('Money'), words(VG, 'เงินเดือนเท่าไหร่', 'พอกินพอใช้', 'พอมีพอกิน', 'ไม่มากหรอก', 'ไม่แพงหรอก'),
        text('หรอก softens a no. ไม่บอกหรอก and ทายดูสิ are for friends, with a smile.'),
        words(VG, 'ไม่บอกหรอก', 'ทายดูสิ'),
        sub('Love and where you’re going'), words(VG, 'มีแฟนหรือยัง', 'ยังไม่เจอคนที่ใช่', 'ยังไม่รีบ', 'ไปไหน', 'แถวนี้แหละ'),
        sub('Any question'),
        text('These close it politely, and the asker hears that you’d rather not say.'),
        words(VG, 'ประมาณนั้น', 'เรื่องมันยาว', 'ไว้ค่อยเล่าให้ฟัง'),
      ]],
    ];
  };
  const kind = state.kind === 'phrases' ? 'phrases' : 'words';
  buildLesson(els.studyLearn, kind === 'phrases' ? PHRASES() : WORDS(), kind);
}
