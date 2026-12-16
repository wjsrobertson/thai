// The Grammar section's content (2026-12-16, the user: "I think next we should add a grammar section. It
// should cover all aspects of Thai grammar"; then, of the mock-up, the calls noted below). No page code, so
// tools/grammar_check.mjs can check it: app.js's "Grammar" part draws it.
//
// A chapter's grammar is a list of points, each written once here and used by every page:
// - Learn shows them in sections (`sections`: the frames, what they do, examples, tips);
// - Cards has one a frame (`frames`);
// - Quiz asks `lines` (Which word, Put in order) and `means` (Meaning).
//
// Every Thai example is a card's or a story line's own (found by its Thai, spaces aside), so it has its
// recording and its English is kept in one place. No sentence is recorded for this section (the user's call:
// "Let's try not to record full sentences please"): one that has no recording is said from its words'
// clips (`SAY`; app.js phraseParts), as a date is.
//
// The old Grammar topics stay in Words and Phrases for now (the user: "keep the old topics for now, we can
// clean up later").

// How long between words when a sentence is joined from single words' clips, in seconds: the user, of the
// mock-up's 0.06 (a date's): they "didn't have enough space between words".
export const WORD_GAP = 0.16;
// Between a pattern's two words (กำลัง … อยู่), where something goes: long enough to hear that it does.
export const SLOT_GAP = 0.45;

// Where two cards have an example's Thai and the first isn't the one wanted (it asks about word breaks), the
// English of the one that is.
export const CARD = { 'พรุ่งนี้จะไปทะเล': 'tomorrow I\'ll go to the sea' };

// A section's `mark` is the grammar picked out in its examples, the longest first; `explore` the sentence
// Explore opens on from it ([way, mood]).
//
// A frame: what's asked on its card (`ask`), the pattern (`pat`; its Thai is the grammar, the rest a slot), how
// that Thai is said (`tl`; … between two words with a slot between them), and
// the example on the card's back (`ex`). `mix`: the frames it's mistaken for, Recognition's wrong answers.
// Its id is its card's key (abc:gr-<chapter>:<id>): don't change one without a migration.
//
// `say`: the chapter's Thai that has no recording of its own (in its text, pairs and meanings), as words that do.
export const CHAPTERS = [
  {
    id: 'order', name: 'Building a sentence', about: 'Who, verb, thing; is, has, there is',
    say: ['เขา|สวย', 'เขา|เป็น|สวย', 'มี|แมว', 'ไม่|อยู่', 'บน|เตียง|มี|แมว', 'แมว|อยู่|บน|เตียง'],
    frames: [
      { id: 'is', ask: 'is a … (a job, a kind)', pat: 'เป็น + noun', tl: 'pen', ex: 'พ่อเป็นหมอ', mix: ['same', 'have'] },
      { id: 'same', ask: 'is … (naming it, explaining it)', pat: 'คือ + noun', tl: 'khʉʉ', ex: 'นี่คือเสือ', mix: ['is', 'at'] },
      { id: 'have', ask: 'has …', pat: 'who + มี + noun', tl: 'mii', ex: 'ช้างมีงวงยาว', mix: ['is', 'at'] },
      { id: 'there', ask: 'there is … (somewhere)', pat: 'place + มี + noun', tl: 'mii', ex: 'ในสวนมีคนเยอะ', mix: ['at', 'same'] },
      { id: 'none', ask: 'there isn’t any …', pat: 'ไม่มี + noun', tl: 'mâi mii', ex: 'ไม่มีที่นั่ง', mix: ['there', 'at'] },
      { id: 'at', ask: 'is in …, is at …', pat: 'อยู่ + place', tl: 'yùu', ex: 'มันอยู่ใต้เตียง', mix: ['there', 'is'] },
      { id: 'like', ask: 'likes …-ing', pat: 'ชอบ + verb', tl: 'chɔ̂ɔp', ex: 'พ่อชอบปลูกต้นไม้', mix: ['have', 'is'] },
    ],
    sections: [
      { id: 'which', title: 'Which “is”?', text: ['English “is” does several jobs, and Thai gives each its own word. With a describing word, it uses none at all.'], map: true },
      { id: 'svo', explore: ['plain', 'yes'], title: 'Who, verb, thing',
        text: ['The plain order is the same as English: who, then the verb, then the thing. Nothing changes its ending. There’s no “the” or “a”, and one cat or ten is แมว.'],
        ex: ['แมวชอบกล่อง', 'หมอให้ยา', 'แมลงกินใบไม้'] },
      { id: 'drop', title: 'Leave out what’s clear',
        text: ['If everyone knows who or what you mean, don’t say it. It’s the normal way to talk, not a short cut.'],
        ex: ['ต้องรีบแล้ว', 'กินข้าวแล้ว', 'จำได้ไหม'],
        tips: [['An English habit to drop', 'Don’t start every sentence with “I” and “you”. Say them once, or when it would be unclear without.', 'habit']] },
      { id: 'topic', title: 'What it’s about can go first',
        text: ['You can name the thing you’re talking about, then say something about it. Here the homework, the word and the wifi come first, though someone else is doing the verb.'],
        ex: ['การบ้านเสร็จรึยัง', 'คำศัพท์ใหม่เขียนยังไง', 'ไวไฟใช้ไม่ได้ด้วย'] },
      { id: 'adj', title: 'Describing words need no “is”',
        text: ['Put the describing word straight after the thing. It works as a verb, so there’s nothing to add.'],
        ex: ['แดดร้อนมาก', 'ชุดนี้สวยมาก', 'ห้องมืดมาก'],
        tips: [['An English habit to drop', '“She’s beautiful” is เขาสวย. เขาเป็นสวย is wrong: เป็น never goes before a describing word.', 'habit']] },
      { id: 'is', title: 'เป็น: is a …', frames: ['is'],
        text: ['เป็น joins two nouns: what someone does, what kind of thing it is. It’s also how you have an illness.'],
        ex: ['พ่อเป็นหมอ', 'ครูเป็นคนไทย', 'มะนาวเป็นกรด', 'เป็นหวัด'], mark: ['เป็น'] },
      { id: 'same', title: 'คือ: is, namely', frames: ['same'],
        text: ['คือ says two things are one and the same. Use it to point something out, to name it or to explain what it means.'],
        ex: ['นี่คือครอบครัวของฉัน', 'สงกรานต์คือปีใหม่ไทย', 'เดดไลน์คือวันศุกร์'], mark: ['คือ'],
        tips: [['Remember', 'If you could say “namely” or “in other words”, it’s คือ. If you could say “one of those”, it’s เป็น.']] },
      { id: 'have', title: 'มี: has, there is', frames: ['have', 'there', 'none'],
        text: ['มี is to have. With a place in front, or nothing, it’s “there is”. ไม่มี is both “hasn’t got” and “there isn’t any”.'],
        ex: ['ช้างมีงวงยาว', 'มีเป็ดห้าตัว', 'บนฟ้ามีสายรุ้ง', 'ไม่มีที่นั่ง'], mark: ['ไม่มี', 'มี'] },
      { id: 'at', title: 'อยู่: is somewhere', frames: ['at'],
        text: ['อยู่ is to be in a place, and to live there. On its own, ไม่อยู่ is “not here” or “not in”.'],
        ex: ['มันอยู่ใต้เตียง', 'ร้านอยู่ทางซ้าย', 'บ้านอยู่ที่สุขุมวิท'], mark: ['อยู่'] },
      { id: 'like', title: 'ชอบ: likes', frames: ['like'],
        text: ['ชอบ takes a thing or a verb, with nothing in between. There’s no “to” or “-ing”.'],
        ex: ['ทุกคนชอบเธอ', 'ช้างชอบอาบน้ำ', 'พ่อชอบปลูกต้นไม้'], mark: ['ชอบ'] },
      { id: 'mixup', title: 'Mix-up: มี or อยู่?', text: ['Both can be “is” in English. It depends on whether the cat is news.'],
        pair: [['บนเตียงมีแมว', 'bon tiang mii mɛɛo', 'there’s a cat on the bed'], ['แมวอยู่บนเตียง', 'mɛɛo yùu bon tiang', 'the cat’s on the bed']], mark: ['มี', 'อยู่'],
        tips: [['Remember', 'มี brings in something new: there’s a cat. อยู่ says where something you both know about is: the cat.']] },
    ],
    lines: [
      ['แมว|ชอบ|กล่อง', 'svo', null, [], 'Who, verb, thing: the order English has.'],
      ['แมลง|กิน|ใบไม้', 'svo', null, [], 'Who, verb, thing, and no ending for more than one.'],
      ['หมอ|ให้|ยานอนหลับ', 'svo', null, [], 'Who, verb, thing. Who she gives them to is clear, so it’s left out.'],
      ['พ่อ|เป็น|หมอ', 'is', 'เป็น', ['มี', 'อยู่', 'ชอบ'], 'A job: เป็น joins the two nouns.'],
      ['มะนาว|เป็น|กรด', 'is', 'เป็น', ['มี', 'อยู่', 'ชอบ'], 'What kind of thing it is: เป็น.'],
      ['พี่|เป็น|นักเต้น', 'is', 'เป็น', ['มี', 'อยู่', 'ชอบ'], 'A job again: เป็น.'],
      ['สงกรานต์|คือ|ปีใหม่|ไทย', 'same', 'คือ', ['มี', 'อยู่', 'ชอบ'], 'Explaining what it is: คือ.'],
      ['นี่|คือ|ครอบครัว|ของ|ฉัน', 'same', 'คือ', ['มี', 'อยู่', 'ชอบ'], 'Pointing something out: นี่คือ, this is.'],
      ['ช้าง|มี|งวง|ยาว', 'have', 'มี', ['เป็น', 'อยู่', 'คือ'], 'Has is มี.'],
      ['ยาย|มี|ไก่|ตัว|หนึ่ง', 'have', 'มี', ['เป็น', 'อยู่', 'คือ'], 'Has is มี.'],
      ['ใน|สวน|มี|คน|เยอะ', 'there', 'มี', ['เป็น', 'อยู่', 'คือ'], 'The place, then มี: there are.', { alts: ['มี|คน|เยอะ|ใน|สวน'] }],
      ['บน|ฟ้า|มี|สายรุ้ง', 'there', 'มี', ['เป็น', 'อยู่', 'คือ'], 'The rainbow is news, so it’s มี. อยู่ would need the rainbow first.', { alts: ['มี|สายรุ้ง|บน|ฟ้า'] }],
      ['ไม่มี|ที่นั่ง', 'none', 'ไม่มี', ['ไม่ใช่', 'ไม่อยู่', 'ไม่เป็น'], 'There aren’t any: ไม่มี.', { order: false }],
      ['ไม่มี|ลูกค้า|เลย', 'none', 'ไม่มี', ['ไม่ใช่', 'ไม่อยู่', 'ไม่เป็น'], 'None: ไม่มี, with เลย for “at all”.'],
      ['มัน|อยู่|ใต้|เตียง', 'at', 'อยู่', ['มี', 'เป็น', 'คือ'], 'Where it is: อยู่.'],
      ['หมู|อยู่|ใน|คอก', 'at', 'อยู่', ['มี', 'เป็น', 'คือ'], 'อยู่ is to be somewhere, and to live there.'],
      ['ร้าน|อยู่|ทาง|ซ้าย', 'at', 'อยู่', ['มี', 'เป็น', 'คือ'], 'Where it is: อยู่.'],
      ['น้องสาว|ชอบ|วาดรูป', 'like', 'ชอบ', ['เป็น', 'มี', 'อยู่'], 'ชอบ, then the verb, with nothing between.'],
      ['ช้าง|ชอบ|กิน|กล้วย', 'like', 'ชอบ', ['เป็น', 'มี', 'คือ'], 'ชอบ, then the verb, then its thing.'],
      ['คำศัพท์|ใหม่|เขียน|ยังไง', 'topic', null, [], 'What you’re asking about goes first: the new word, how’s it written?', { alts: ['เขียน|คำศัพท์|ใหม่|ยังไง'] }],
    ],
    means: [
      ['แม่เป็นครู', 'mɛ̂ɛ pen khruu', 'Mum is a teacher', ['Mum has a teacher', 'Mum likes the teacher', 'Mum is at the teacher’s'], 'is', 'เป็น: a job.'],
      ['นี่คือเสือ', 'nîi khʉʉ sʉ̌a', 'This is a tiger', ['There’s a tiger', 'The tiger isn’t here', 'This one likes tigers'], 'same', 'นี่คือ points something out.'],
      ['มีแมว', 'mii mɛɛo', 'There’s a cat', ['It’s a cat', 'It isn’t a cat', 'She likes cats'], 'there', 'มี with nobody in front: there is. With someone, it’s has.'],
      ['ไม่อยู่', 'mâi yùu', 'He’s not here', ['There isn’t any', 'That’s not him', 'He hasn’t got one'], 'at', 'อยู่ is to be somewhere, so ไม่อยู่ is not here.'],
      ['ไม่มีที่นั่ง', 'mâi mii thîi-nâng', 'There aren’t any seats', ['It isn’t a seat', 'He’s not in his seat', 'He doesn’t like his seat'], 'none', 'ไม่มี: there isn’t any.'],
      ['บนเตียงมีแมว', 'bon tiang mii mɛɛo', 'There’s a cat on the bed', ['The cat’s on the bed', 'The cat’s under the bed', 'The cat has a bed'], 'there', 'มี brings in something new: a cat, not the cat.'],
      ['แมวอยู่บนเตียง', 'mɛɛo yùu bon tiang', 'The cat’s on the bed', ['There’s a cat on the bed', 'The cat likes the bed', 'The cat has a bed'], 'at', 'อยู่ says where something you already know about is.'],
      ['ช้างชอบอาบน้ำ', 'cháang chɔ̂ɔp àap-náam', 'The elephant likes having a bath', ['The elephant is in the bath', 'The elephant has a bath', 'There’s an elephant in the bath'], 'like', 'ชอบ, then a verb: likes doing it.'],
    ],
  },
  {
    id: 'no', name: 'Saying no', about: 'Not, never, can’t, not yet, don’t',
    say: ['ไม่ได้|ไป', 'ไม่ต้อง|ไป', 'ยังไม่ได้|ไป', 'ไม่|ไป', 'อย่า|ไป', 'ไม่เคย|ไป', 'เขา|ไม่ใช่|หมอ', 'ไม่|เป็น|หมอ'],
    frames: [
      { id: 'mai', ask: 'don’t …, isn’t …', pat: 'ไม่ + verb', tl: 'mâi', ex: 'ไม่เข้าใจ', mix: ['chai', 'dont'] },
      { id: 'chai', ask: 'it isn’t … (a thing)', pat: 'ไม่ใช่ + noun', tl: 'mâi châi', ex: 'ไม่ใช่ของฉัน แต่เป็นของเขา', mix: ['mai', 'didnt'] },
      { id: 'didnt', ask: 'didn’t …', pat: 'ไม่ได้ + verb', tl: 'mâi dâai', ex: 'เมื่อวานไม่ได้ไป', mix: ['cant', 'never'] },
      { id: 'cant', ask: 'can’t …', pat: 'verb + ไม่ได้', tl: 'mâi dâai', ex: 'พูดภาษาไทยไม่ได้', mix: ['didnt', 'noneed'] },
      { id: 'yet', ask: 'haven’t … yet', pat: 'ยังไม่ได้ + verb', tl: 'yang mâi dâai', ex: 'ยังไม่ได้กิน', mix: ['didnt', 'never'] },
      { id: 'never', ask: 'have never …', pat: 'ไม่เคย + verb', tl: 'mâi khəəi', ex: 'ไม่เคยกินทุเรียน', mix: ['yet', 'didnt'] },
      { id: 'noneed', ask: 'don’t need to …', pat: 'ไม่ต้อง + verb', tl: 'mâi tɔ̂ng', ex: 'ไม่ต้องห่วง', mix: ['dont', 'forbid'] },
      { id: 'dont', ask: 'don’t …! (asking someone)', pat: 'อย่า + verb', tl: 'yàa', ex: 'อย่าลืมนะ', mix: ['noneed', 'mai'] },
      { id: 'forbid', ask: 'no …-ing (on a sign)', pat: 'ห้าม + verb', tl: 'hâam', ex: 'ห้ามสูบบุหรี่', mix: ['noneed', 'mai'] },
      { id: 'notvery', ask: 'not very …, hardly …', pat: 'ไม่ค่อย + word', tl: 'mâi-khɔ̂i', ex: 'ไม่ค่อยเผ็ด', mix: ['atall', 'never'] },
      { id: 'atall', ask: 'not … at all', pat: 'ไม่ + word + เลย', tl: 'mâi … ləəi', ex: 'ไม่เผ็ดเลย', mix: ['notvery', 'never'] },
    ],
    sections: [
      { id: 'which', title: 'Which “no”?', text: ['Thai has no single “not”. Nearly all of them start with ไม่, and where they go matters as much as which one you pick.'], map: true },
      { id: 'mai', explore: ['plain', 'no'], title: 'ไม่: don’t, isn’t', frames: ['mai'],
        text: ['ไม่ goes straight in front of the word it denies. Describing words work the same way, with no “is”.'],
        ex: ['ไม่เข้าใจ', 'แมวไม่อยู่ใต้โต๊ะ', 'วันนี้ฉันไม่สบาย'], mark: ['ไม่'],
        tips: [['Remember', 'If English has “not”, find the verb and put ไม่ right before it.']] },
      { id: 'chai', title: 'ไม่ใช่: it isn’t a …', frames: ['chai'],
        text: ['ไม่ needs a verb or a describing word after it. To deny a thing, a person or a name, use ไม่ใช่.'],
        ex: ['ไม่ใช่ของฉัน แต่เป็นของเขา', 'เขียนชื่อจริง ไม่ใช่ชื่อเล่น'], mark: ['ไม่ใช่'],
        tips: [['An English habit to drop', '“He isn’t a doctor” is เขาไม่ใช่หมอ, not ไม่เป็นหมอ.', 'habit']] },
      { id: 'didnt', explore: ['past', 'no'], title: 'ไม่ได้ before the verb: didn’t', frames: ['didnt'],
        text: ['In front of the verb, ไม่ได้ says it didn’t happen. It also sets someone straight: it isn’t so, whatever you think.'],
        ex: ['เมื่อวานไม่ได้ไป', 'เราไม่ได้เจอกันตั้งสิบปี', 'ไม่ได้โกรธ'], mark: ['ไม่ได้'] },
      { id: 'cant', explore: ['can', 'no'], title: 'ไม่ได้ after the verb: can’t', frames: ['cant'],
        text: ['After the verb, the same two syllables mean can’t. If the verb has a thing, ไม่ได้ waits until after it.'],
        ex: ['ไปไม่ได้', 'พูดภาษาไทยไม่ได้', 'ไวไฟใช้ไม่ได้ด้วย'], mark: ['ไม่ได้'] },
      { id: 'yet', explore: ['done', 'no'], title: 'ยังไม่: not yet', frames: ['yet'],
        text: ['ยังไม่ is “not yet”. With something you do, it’s usually ยังไม่ได้. It’s also the softer answer to a question ending in หรือยัง: not yet, rather than a flat no.'],
        ex: ['ยังไม่ได้กิน', 'ยังไม่เหนื่อย'], mark: ['ยังไม่ได้', 'ยังไม่'] },
      { id: 'never', explore: ['ever', 'no'], title: 'ไม่เคย: never', frames: ['never'],
        text: ['เคย is to have done something at least once. ไม่เคย is never in your life, or never as a habit.'],
        ex: ['ไม่เคยกินทุเรียน', 'ยายไม่เคยใช้ผงชูรส'], mark: ['ไม่เคย'] },
      { id: 'orders', explore: ['must', 'no'], title: 'ไม่ต้อง, อย่า and ห้าม', frames: ['noneed', 'dont', 'forbid'],
        text: ['Three you say to other people. ไม่ต้อง lets them off, อย่า asks them not to, and ห้าม forbids it, mostly on signs.'],
        ex: ['ไม่ต้องห่วง', 'อย่าลืมนะ', 'ห้ามสูบบุหรี่'], mark: ['ไม่ต้อง', 'อย่า', 'ห้าม'],
        tips: [['An English habit to drop', '“You mustn’t go” isn’t ไม่ต้องไป. That means you don’t have to.', 'habit']] },
      { id: 'degree', title: 'ไม่ค่อย and ไม่ … เลย', frames: ['notvery', 'atall'],
        text: ['Turn the no down or up. ไม่ค่อย softens it, and is often a polite way to say something’s bad. เลย at the end makes it total.'],
        ex: ['ไม่ค่อยเผ็ด', 'คนไทยไม่ค่อยใช้เงินสด', 'ไม่เผ็ดเลย', 'แอร์ไม่เย็นเลย'], mark: ['ไม่ค่อย', 'ไม่', 'เลย'] },
      { id: 'mixup', title: 'Mix-up: ไม่ได้ before or after?', text: ['The same words, and only the place is different.'],
        pair: [['ไม่ได้ไป', 'mâi dâai pai', 'didn’t go'], ['ไปไม่ได้', 'pai mâi dâai', 'can’t go']], mark: ['ไม่ได้'],
        tips: [['Remember', 'Before the verb: it didn’t happen. After it: it can’t happen.']], explore: ['can', 'no'] },
    ],
    // [the line in tiles, the point it's about, the word left out, three that don't fit, why, { alts, order }]:
    // `alts` are other right orders; `order: false` keeps a line out of Put in order (too short, or too free).
    lines: [
      ['แมว|ไม่|อยู่|ใต้|โต๊ะ', 'mai', 'ไม่', ['ไม่ใช่', 'อย่า', 'ไม่ต้อง'], 'ไม่ goes right before the verb, here อยู่.'],
      ['วันนี้|ฉัน|ไม่|สบาย', 'mai', 'ไม่', ['ไม่ใช่', 'อย่า', 'ไม่เคย'], 'A describing word takes plain ไม่.', { alts: ['ฉัน|ไม่|สบาย|วันนี้', 'ฉัน|วันนี้|ไม่|สบาย'] }],
      ['ไวยากรณ์|ไทย|ไม่|ยาก|เลย', 'atall', 'ไม่', ['ไม่ใช่', 'อย่า', 'ไม่ต้อง'], 'ไม่ before the describing word, and เลย after it for “at all”.'],
      ['เขียน|ชื่อจริง|ไม่ใช่|ชื่อเล่น', 'chai', 'ไม่ใช่', ['ไม่', 'ไม่ได้', 'ไม่เคย'], 'A nickname is a thing, not an action, so it’s ไม่ใช่.'],
      ['บก|ไม่ใช่|ทะเล', 'chai', 'ไม่ใช่', ['ไม่', 'ไม่ได้', 'ไม่ค่อย'], 'The sea is a thing, so it’s ไม่ใช่.', { order: false }],
      ['เมื่อวาน|ไม่ได้|ไป|เรียน', 'didnt', 'ไม่ได้', ['ไม่เคย', 'ไม่ต้อง', 'อย่า'], 'It didn’t happen: ไม่ได้ before the verb.', { alts: ['ไม่ได้|ไป|เรียน|เมื่อวาน'] }],
      ['เรา|ไม่ได้|เจอ|กัน|ตั้ง|สิบ|ปี', 'didnt', 'ไม่ได้', ['ไม่เคย', 'ไม่ต้อง', 'ไม่ใช่'], 'It hasn’t happened in all that time: ไม่ได้ before the verb.', { order: false }],
      ['แต่|ไม่ได้|โกรธ', 'didnt', 'ไม่ได้', ['ไม่ใช่', 'ไม่ต้อง', 'อย่า'], 'ไม่ได้ also says it isn’t so, whatever you think.'],
      ['พูด|ภาษาไทย|ไม่ได้', 'cant', 'ไม่ได้', ['ไม่ใช่', 'ไม่เคย', 'ไม่ค่อย'], 'Can’t goes last, after the verb and its thing.', { alts: ['ภาษาไทย|พูด|ไม่ได้'] }],
      ['ไวไฟ|ใช้|ไม่ได้|ด้วย', 'cant', 'ไม่ได้', ['ไม่ใช่', 'ไม่ต้อง', 'ไม่เคย'], 'After the verb, ไม่ได้ is can’t: it can’t be used.'],
      ['ยังไม่|เหนื่อย', 'yet', 'ยังไม่', ['ไม่เคย', 'ไม่ต้อง', 'ไม่ใช่'], 'ยัง makes it not yet.', { order: false }],
      ['ยังไม่ได้|กิน', 'yet', 'ยังไม่ได้', ['ไม่เคย', 'ไม่ต้อง', 'ไม่ค่อย'], 'Not yet, for something you do: ยังไม่ได้.', { order: false }],
      ['ฉัน|ไม่เคย|กิน|ทุเรียน', 'never', 'ไม่เคย', ['ยังไม่ได้', 'ไม่ต้อง', 'ไม่ได้'], 'ไม่เคย is never. ยังไม่ได้ would say not yet, so you mean to.', { alts: ['ทุเรียน|ฉัน|ไม่เคย|กิน'] }],
      ['ยาย|ไม่เคย|ใช้|ผงชูรส', 'never', 'ไม่เคย', ['ยังไม่ได้', 'ไม่ต้อง', 'อย่า'], 'Never as a habit is ไม่เคย too.', { alts: ['ผงชูรส|ยาย|ไม่เคย|ใช้'] }],
      ['แต่|ไม่เคย|หยาบคาย|กับ|ใคร', 'never', 'ไม่เคย', ['ไม่ต้อง', 'อย่า', 'ไม่ใช่'], 'Never: ไม่เคย, before the describing word.'],
      ['ไม่ต้อง|ห่วง', 'noneed', 'ไม่ต้อง', ['ไม่ได้', 'ไม่ใช่', 'ไม่เคย'], 'ไม่ต้อง lets someone off: there’s no need to.', { order: false }],
      ['ไม่ต้อง|รดน้ำ|บ่อย', 'noneed', 'ไม่ต้อง', ['อย่า', 'ไม่ได้', 'ไม่เคย'], 'No need to: ไม่ต้อง. อย่า would be an order not to.'],
      ['แก|อย่า|บอก|ใคร|นะ', 'dont', 'อย่า', ['ไม่ได้', 'ไม่ใช่', 'ไม่เคย'], 'Asking someone not to do something is อย่า.', { alts: ['อย่า|บอก|ใคร|นะ|แก'] }],
      ['อย่า|พูด|เสียง|ดัง', 'dont', 'อย่า', ['ไม่ได้', 'ไม่ใช่', 'ไม่ค่อย'], 'Telling someone not to: อย่า, before the verb.'],
      ['ห้าม|จอด|รถ', 'forbid', 'ห้าม', ['ไม่ใช่', 'ไม่ค่อย', 'ไม่ต้อง'], 'A sign that forbids starts with ห้าม. ไม่ต้อง would say there’s no need to.'],
      ['คนไทย|ไม่ค่อย|ใช้|เงินสด', 'notvery', 'ไม่ค่อย', ['ไม่เคย', 'ไม่ได้', 'ห้าม'], 'Hardly, not often: ไม่ค่อย. ไม่เคย would be never.', { alts: ['เงินสด|คนไทย|ไม่ค่อย|ใช้'] }],
      ['แอร์|ไม่|เย็น|เลย', 'atall', 'เลย', ['แล้ว', 'ไหม', 'ด้วย'], 'ไม่ … เลย is not at all.'],
    ],
    // [the Thai, how it's said, what it means, three it doesn't, the point, why].
    means: [
      ['ไปไม่ได้', 'pai mâi dâai', 'I can’t go', ['I didn’t go', 'I haven’t gone yet', 'I don’t have to go'], 'cant', 'ไม่ได้ after the verb: can’t.'],
      ['ไม่ได้ไป', 'mâi dâai pai', 'I didn’t go', ['I can’t go', 'I’ve never been', 'Don’t go!'], 'didnt', 'ไม่ได้ before the verb: didn’t.'],
      ['ไม่ต้องไป', 'mâi tɔ̂ng pai', 'You don’t have to go', ['You mustn’t go', 'You can’t go', 'You didn’t go'], 'noneed', 'ไม่ต้อง is no need to, never mustn’t.'],
      ['ยังไม่ได้ไป', 'yang mâi dâai pai', 'I haven’t gone yet', ['I’ve never been', 'I can’t go', 'I’m still going'], 'yet', 'ยัง makes it not yet.'],
      ['ไม่เคยไป', 'mâi khəəi pai', 'I’ve never been', ['I haven’t gone yet', 'I hardly ever go', 'I can’t go'], 'never', 'ไม่เคย is never, not once.'],
      ['อย่าไป', 'yàa pai', 'Don’t go!', ['You don’t have to go', 'You didn’t go', 'I’m not going'], 'dont', 'อย่า asks someone not to.'],
      ['ไม่ไป', 'mâi pai', 'I’m not going', ['I can’t go', 'I didn’t go', 'I haven’t gone yet'], 'mai', 'Plain ไม่: don’t, won’t.'],
      ['ไม่ค่อยเผ็ด', 'mâi-khɔ̂i phèt', 'It’s not very spicy', ['It’s not spicy at all', 'It’s too spicy', 'It’s never spicy'], 'notvery', 'ไม่ค่อย softens the no: not very.'],
      ['ไม่เผ็ดเลย', 'mâi phèt ləəi', 'It’s not spicy at all', ['It’s not very spicy', 'It isn’t spicy yet', 'It’s really spicy'], 'atall', 'เลย after a ไม่ makes it total.'],
      ['ไม่ได้โกรธ', 'mâi dâai gròot', 'I’m not angry', ['I can’t be angry', 'I’m never angry', 'Don’t be angry'], 'didnt', 'ไม่ได้ before the word: it isn’t so, whatever you think.'],
    ],
  },
  {
    id: 'ask', name: 'Asking questions', about: 'Yes or no, who, what, where, anyone, no one',
    say: ['ไม่|ว่าง', 'ไกล|เหรอ', 'กิน|อะไร|ก็ได้', 'ไม่มี|ใคร|รู้', 'ใคร|รู้', 'รู้|ไหม', 'แพง|เหรอ', 'มา|กี่|คน', 'กี่|บาท', 'ไม่มี|ใคร', 'ว่าง|ไหม'],
    frames: [
      { id: 'yesno', ask: '…? (yes or no)', pat: 'sentence + ไหม', tl: 'mǎi', ex: 'ไกลไหม', mix: ['really', 'right'] },
      { id: 'right', ask: '…, right? (you think so)', pat: 'sentence + ใช่ไหม', tl: 'châi mǎi', ex: 'ไม่ได้ยกเลิกใช่ไหม', mix: ['yesno', 'whether'] },
      { id: 'whether', ask: 'is it so, or not?', pat: 'sentence + หรือเปล่า', tl: 'rʉ̌ʉ-plàao', ex: 'จมูกหมามีครีมติดอยู่หรือเปล่า', mix: ['right', 'yet'] },
      { id: 'yet', ask: '… yet?', pat: 'verb + หรือยัง', tl: 'rʉ̌ʉ-yang', ex: 'กินข้าวหรือยัง', mix: ['whether', 'when'] },
      { id: 'really', ask: 'oh, …? (you’re surprised)', pat: 'sentence + เหรอ', tl: 'rə̌ə', ex: 'ไม่ว่างเหรอ', mix: ['yesno', 'right'] },
      { id: 'what', ask: 'what …?', pat: 'verb + อะไร', tl: 'à-rai', ex: 'คุณจะกินอะไรครับ', mix: ['who', 'how'] },
      { id: 'who', ask: 'who …?', pat: 'ใคร + verb', tl: 'khrai', ex: 'ใครขโมยเค้ก', mix: ['what', 'why'] },
      { id: 'where', ask: 'where …?', pat: 'verb + ที่ไหน', tl: 'thîi-nǎi', ex: 'พักอยู่ที่ไหน', mix: ['when', 'what'] },
      { id: 'when', ask: 'when …?', pat: 'verb + เมื่อไหร่', tl: 'mʉ̂a-rài', ex: 'เสร็จเมื่อไหร่', mix: ['where', 'yet'] },
      { id: 'why', ask: 'why …?', pat: 'ทำไม + sentence', tl: 'tham-mai', ex: 'ทำไมแพงจัง', mix: ['how', 'who'] },
      { id: 'how', ask: 'how … ?', pat: 'verb + ยังไง', tl: 'yang-ngai', ex: 'ใช้ยังไง', mix: ['why', 'howmuch'] },
      { id: 'howmany', ask: 'how many …?', pat: 'กี่ + classifier', tl: 'gìi', ex: 'มีกี่สี', mix: ['howmuch', 'what'] },
      { id: 'howmuch', ask: 'how much …?', pat: 'verb + เท่าไหร่', tl: 'thâo-rài', ex: 'ลดเท่าไหร่', mix: ['howmany', 'how'] },
      { id: 'any', ask: 'any … will do', pat: 'question word + ก็ได้', tl: 'gɔ̂-dâai', ex: 'อะไรก็ได้', mix: ['nothing', 'yesno'] },
      { id: 'nothing', ask: 'doesn’t … anything', pat: 'ไม่ + verb + อะไร', tl: 'mâi … à-rai', ex: 'พลอยช้ำใจมาก แต่ไม่พูดอะไร', mix: ['any', 'what'] },
    ],
    sections: [
      { id: 'which', title: 'Which question?', text: ['To ask, keep the sentence as it is and add a word. Nothing swaps places, and your voice doesn’t need to rise.'], map: true },
      { id: 'yesno', explore: ['plain', 'ask'], title: 'ไหม: yes or no?', frames: ['yesno'],
        text: ['Put ไหม on the end of something plain. People say it with a high tone, and write that มั้ย.'],
        ex: ['ไกลไหม', 'เย็นนี้ว่างไหม', 'ไปกินส้มตำไหม'], mark: ['ไหม'],
        tips: [['Remember', 'ไหม doesn’t go after a ไม่. To ask “isn’t it …?”, use เหรอ or ใช่ไหม.']] },
      { id: 'answer', title: 'Answering: say the verb',
        text: ['There’s no single word for yes. Say the question’s own verb or describing word back, and put ไม่ in front for no. ใช่ answers only ใช่ไหม and questions about what something is.'],
        pair: [['ว่างไหม', 'wâang mǎi', 'are you free?'], ['ว่าง', 'wâang', 'yes'], ['ไม่ว่าง', 'mâi wâang', 'no']], mark: ['ไหม'],
        tips: [['An English habit to drop', 'Don’t answer ใช่ to everything. ครับ or ค่ะ on its own is a safe, polite yes.', 'habit']] },
      { id: 'right', title: 'ใช่ไหม and หรือเปล่า', frames: ['right', 'whether'],
        text: ['With ใช่ไหม you think you know, and want it confirmed. With หรือเปล่า you’re asking which it is: so, or not? Speech shortens it to รึเปล่า.'],
        ex: ['หมาใช่ไหม', 'ไม่ได้ยกเลิกใช่ไหม', 'จมูกหมามีครีมติดอยู่หรือเปล่า'], mark: ['ใช่ไหม', 'หรือเปล่า'] },
      { id: 'yet', explore: ['done', 'ask'], title: 'หรือยัง: yet?', frames: ['yet'],
        text: ['Has it happened yet? Answer with the verb and แล้ว, or ยัง for not yet. Speech shortens it to รึยัง.'],
        ex: ['กินข้าวหรือยัง', 'แต่งงานหรือยัง', 'การบ้านเสร็จรึยัง'], mark: ['หรือยัง', 'รึยัง'] },
      { id: 'really', title: 'เหรอ: oh, is it?', frames: ['really'],
        text: ['เหรอ reacts to something you’ve just heard or noticed. It can go after a ไม่, where ไหม can’t.'],
        ex: ['จริงเหรอ', 'ไม่ว่างเหรอ', 'ยินดีด้วย ได้ทุนเหรอ'], mark: ['เหรอ'] },
      { id: 'what', title: 'อะไร and ใคร stay put', frames: ['what', 'who'],
        text: ['The question word sits where the answer will go. Who did it comes before the verb. What they did it to comes after.'],
        ex: ['คุณจะกินอะไรครับ', 'มันคืออะไร', 'ใครขโมยเค้ก', 'คุณเป็นใคร'], mark: ['อะไร', 'ใคร'],
        tips: [['An English habit to drop', 'Don’t move “what” to the front. It’s “you’ll eat what?”', 'habit']] },
      { id: 'where', title: 'ที่ไหน and เมื่อไหร่', frames: ['where', 'when'],
        text: ['Where and when go at the end. After อยู่, ไป and มาจาก, where is often just ไหน.'],
        ex: ['ห้องน้ำอยู่ที่ไหนครับ', 'กุญแจอยู่ไหน', 'เสร็จเมื่อไหร่'], mark: ['ที่ไหน', 'ไหน', 'เมื่อไหร่'] },
      { id: 'why', title: 'ทำไม and ยังไง', frames: ['why', 'how'],
        text: ['ทำไม is the one that likes to go first, as why does. ยังไง goes after the verb. Its written form is อย่างไร.'],
        ex: ['ทำไมแพงจัง', 'ใช้ยังไง', 'เขียนยังไง'], mark: ['ทำไม', 'ยังไง'] },
      { id: 'howmany', title: 'กี่ and เท่าไหร่', frames: ['howmany', 'howmuch'],
        text: ['กี่ stands in for a number, so a classifier has to follow it. เท่าไหร่ stands alone at the end, for prices, ages and amounts.'],
        ex: ['มีกี่สี', 'ยิมเปิดกี่โมง', 'ลดเท่าไหร่', 'อายุเท่าไหร่'], mark: ['กี่', 'เท่าไหร่'],
        tips: [['Remember', 'กี่บาท and เท่าไหร่ ask the same thing. Only กี่ needs the บาท.']] },
      { id: 'any', title: 'Anything, anyone, nothing, no one', frames: ['any', 'nothing'],
        text: ['The same words mean “any” when you aren’t asking. With ก็ได้ it’s whichever you like. With ไม่ it’s nothing, or no one: ไม่มีใคร.'],
        ex: ['อะไรก็ได้', 'ใครก็ได้', 'ไม่มีอะไรเลย', 'อะไรก็แพงหมด'], mark: ['อะไร', 'ใคร', 'ก็ได้'] },
      { id: 'mixup', title: 'Mix-up: ไหม or เหรอ?', text: ['Both ask whether it’s far. One comes before you know anything, and the other after someone has told you.'],
        pair: [['ไกลไหม', 'glai mǎi', 'is it far?'], ['ไกลเหรอ', 'glai rə̌ə', 'oh, is it far?']], mark: ['ไหม', 'เหรอ'],
        tips: [['Remember', 'ไหม starts the subject. เหรอ answers something.']] },
    ],
    lines: [
      ['ไกล|ไหม|ครับ', 'yesno', 'ไหม', ['อะไร', 'ใคร', 'กี่'], 'A plain yes-or-no question: ไหม, before the polite word.'],
      ['เย็น|นี้|ว่าง|ไหม', 'yesno', 'ไหม', ['อะไร', 'ใคร', 'กี่'], 'Yes or no: ไหม, on the end.', { alts: ['ว่าง|ไหม|เย็น|นี้'] }],
      ['มี|ห้อง|ว่าง|ไหม|คะ', 'yesno', 'ไหม', ['อะไร', 'เท่าไหร่', 'ใคร'], 'Yes or no: ไหม, then the polite word last.'],
      ['ไม่ได้|ยกเลิก|ใช่ไหม', 'right', 'ใช่ไหม', ['ไหม', 'ที่ไหน', 'หรือยัง'], 'You think you know, so ใช่ไหม. Plain ไหม can’t follow a ไม่.'],
      ['การบ้าน|เสร็จ|รึยัง', 'yet', 'รึยัง', ['ใช่ไหม', 'เหรอ', 'อะไร'], 'Yet? is หรือยัง, or รึยัง in speech.'],
      ['ไม่|ว่าง|เหรอ', 'really', 'เหรอ', ['ไหม', 'หรือยัง', 'อะไร'], 'You’ve noticed, and you’re checking: เหรอ. ไหม can’t follow a ไม่.'],
      ['คุณ|จะ|กิน|อะไร|ครับ', 'what', 'อะไร', ['ใคร', 'ทำไม', 'ที่ไหน'], 'What goes where the food would: after กิน.'],
      ['ใคร|ขโมย|เค้ก', 'who', 'ใคร', ['อะไร', 'ทำไม', 'กี่'], 'Who goes where the thief’s name would: before the verb.'],
      ['เอา|ไป|ที่ไหน', 'where', 'ที่ไหน', ['เมื่อไหร่', 'ใคร', 'ทำไม'], 'Where, at the end.'],
      ['ห้องน้ำ|อยู่|ที่ไหน|ครับ', 'where', 'ที่ไหน', ['เมื่อไหร่', 'อะไร', 'กี่'], 'อยู่, then where.'],
      ['ต้อง|มา|อีก|เมื่อไหร่|คะ', 'when', 'เมื่อไหร่', ['ที่ไหน', 'เท่าไหร่', 'ใคร'], 'When goes at the end, before the polite word.', { alts: ['เมื่อไหร่|ต้อง|มา|อีก|คะ'] }],
      ['ทำไม|แพง|จัง', 'why', 'ทำไม', ['ยังไง', 'อะไร', 'เท่าไหร่'], 'Why goes first.'],
      ['ทำไม|ต้อง|ขโมย|เค้ก', 'why', 'ทำไม', ['ยังไง', 'เมื่อไหร่', 'ที่ไหน'], 'Why goes first.', { alts: ['ต้อง|ขโมย|เค้ก|ทำไม'] }],
      ['แล้ว|ใช้|ยังไง|คะ', 'how', 'ยังไง', ['ใคร', 'กี่', 'ทำไม'], 'How goes after the verb.'],
      ['มี|กี่|สี', 'howmany', 'กี่', ['เท่าไหร่', 'อะไร', 'ยังไง'], 'กี่ goes before what you’re counting. เท่าไหร่ can’t.'],
      ['พูด|ได้|กี่|ภาษา|ครับ', 'howmany', 'กี่', ['เท่าไหร่', 'อะไร', 'ใคร'], 'How many of something: กี่, then what you’re counting.'],
      ['ยิม|เปิด|กี่|โมง', 'howmany', 'กี่', ['เท่าไหร่', 'เมื่อไหร่', 'ที่ไหน'], 'The time is a number of โมง, so it’s กี่.'],
      ['อัน|นี้|เท่าไหร่|ครับ', 'howmuch', 'เท่าไหร่', ['กี่', 'เมื่อไหร่', 'ใคร'], 'How much, on its own: เท่าไหร่. กี่ would need บาท.'],
      ['ไม่มี|อะไร|เลย', 'nothing', 'อะไร', ['ใคร', 'ที่ไหน', 'กี่'], 'With a ไม่, อะไร is “anything”: so, nothing.'],
      ['ใคร|มา|สาย|ก็|อด|กิน', 'any', 'ใคร', ['อะไร', 'ที่ไหน', 'กี่'], 'Not a question here: ใคร … ก็ is anyone who.'],
      ['อะไร|ก็|แพง|หมด', 'any', 'อะไร', ['ใคร', 'ทำไม', 'กี่'], 'อะไร with ก็: anything, so everything.'],
    ],
    means: [
      ['กินอะไรก็ได้', 'gin à-rai gɔ̂-dâai', 'I’ll eat anything', ['What can I eat?', 'I can’t eat anything', 'There’s nothing to eat'], 'any', 'A question word with ก็ได้: whichever you like.'],
      ['กินข้าวหรือยัง', 'gin khâao rʉ̌ʉ-yang', 'Have you eaten yet?', ['Are you eating?', 'What did you eat?', 'You’re eating, right?'], 'yet', 'หรือยัง: yet?'],
      ['ไม่มีอะไร', 'mâi mii à-rai', 'It’s nothing', ['What isn’t there?', 'Anything will do', 'Is there anything?'], 'nothing', 'อะไร with a ไม่ is nothing.'],
      ['ไม่มีใครรู้', 'mâi mii khrai rúu', 'Nobody knows', ['Who doesn’t know?', 'Anyone would know', 'Does anyone know?'], 'nothing', 'ไม่มีใคร: there’s nobody who.'],
      ['ใครรู้', 'khrai rúu', 'Who knows?', ['Nobody knows', 'Everybody knows', 'Who do you know?'], 'who', 'ใคร before the verb is the one who does it.'],
      ['รู้ไหม', 'rúu mǎi', 'Do you know?', ['What do you know?', 'You already know', 'Who knows?'], 'yesno', 'ไหม: a plain yes or no.'],
      ['แพงเหรอ', 'phɛɛng rə̌ə', 'Oh, is it expensive?', ['How much is it?', 'It’s too expensive', 'It isn’t expensive'], 'really', 'เหรอ reacts to something you’ve heard.'],
      ['เสร็จเมื่อไหร่', 'sèt mʉ̂a-rài', 'When will it be ready?', ['Is it ready yet?', 'Why isn’t it ready?', 'It’s ready, isn’t it?'], 'when', 'เมื่อไหร่: when. หรือยัง would be yet.'],
      ['มากี่คน', 'maa gìi khon', 'How many people are coming?', ['Who’s coming?', 'Is anyone coming?', 'Where are they from?'], 'howmany', 'กี่, then the classifier for people.'],
    ],
  },
  {
    id: 'when', name: 'Past, present and future', about: 'Already, now, will, ever, just, still',
    say: ['ไป|แล้ว', 'ฝน|กำลัง|ตก', 'ฝน|ตก|แล้ว', 'เพิ่ง|ไป', 'เคย|ไป', 'กำลัง|กิน', 'กิน|แล้ว'],
    frames: [
      { id: 'already', ask: 'have already …', pat: 'verb + แล้ว', tl: 'lɛ́ɛo', ex: 'กินข้าวแล้ว', mix: ['ever', 'just'] },
      { id: 'now', ask: 'am …-ing (right now)', pat: 'กำลัง + verb + อยู่', tl: 'gam-lang … yùu', ex: 'เขากำลังทำงานอยู่', mix: ['aboutto', 'still'] },
      { id: 'will', ask: 'will …', pat: 'จะ + verb', tl: 'jà', ex: 'พรุ่งนี้จะไปทะเล', mix: ['now', 'ever'] },
      { id: 'aboutto', ask: 'am about to …', pat: 'กำลังจะ + verb', tl: 'gam-lang jà', ex: 'กำลังจะไป', mix: ['now', 'just'] },
      { id: 'moment', ask: 'is about to … (any moment now)', pat: 'จะ + verb + แล้ว', tl: 'jà … lɛ́ɛo', ex: 'ฝนจะตกแล้ว', mix: ['already', 'now'] },
      { id: 'ever', ask: 'have ever …, used to …', pat: 'เคย + verb', tl: 'khəəi', ex: 'เคยไปเชียงใหม่ไหม', mix: ['already', 'just'] },
      { id: 'just', ask: 'have just …', pat: 'เพิ่ง + verb', tl: 'phə̂ng', ex: 'เพิ่งมาถึง', mix: ['already', 'aboutto'] },
      { id: 'still', ask: 'still …', pat: 'ยัง + verb', tl: 'yang', ex: 'ยังอยู่ที่นี่', mix: ['now', 'just'] },
      { id: 'since', ask: 'have been …-ing for (two years)', pat: 'verb + มา + time + แล้ว', tl: 'maa … lɛ́ɛo', ex: 'เรียนภาษาไทยมาสองปีแล้ว', mix: ['already', 'ever'] },
    ],
    sections: [
      { id: 'which', title: 'When is it?', text: ['Thai verbs never change. ไป is go, goes, went and gone. When it happened comes from small words before or after the verb, or from nothing at all if it’s clear.'], map: true },
      { id: 'time', explore: ['past', 'yes'], title: 'A time word is enough', text: ['Say yesterday or tomorrow and the work is done. The verb stays as it is, and nothing else is needed.'],
        ex: ['เมื่อวานผมเล่นฟุตบอล', 'พรุ่งนี้ว่างไหม'], mark: ['เมื่อวาน', 'พรุ่งนี้'],
        tips: [['An English habit to drop', 'Don’t add แล้ว to everything in the past. เมื่อวาน already says when.', 'habit']] },
      { id: 'already', explore: ['done', 'yes'], title: 'แล้ว: already, now', frames: ['already'],
        text: ['แล้ว goes at the end and marks a change: it wasn’t so, and now it is. Often that’s “already” or “have done”. With a describing word, it’s “now”.'],
        ex: ['กินข้าวแล้ว', 'ฝนหยุดแล้ว', 'ร้านปิดแล้ว', 'ผมยาวแล้ว'], mark: ['แล้ว'],
        tips: [['Remember', 'แล้ว isn’t a past tense. It says something has changed, so it can be about now or even the future.']] },
      { id: 'now', explore: ['now', 'yes'], title: 'กำลัง … อยู่: right now', frames: ['now'],
        text: ['กำลัง before the verb and อยู่ after it say it’s going on now. Either can be left out.'],
        ex: ['เขากำลังทำงานอยู่', 'ตอนนี้กำลังวิ่งอยู่', 'ธารน้ำแข็งกำลังละลาย'], mark: ['กำลัง', 'อยู่'] },
      { id: 'will', explore: ['will', 'yes'], title: 'จะ: will', frames: ['will', 'aboutto', 'moment'],
        text: ['จะ before the verb is will or going to. กำลังจะ is about to. จะ with แล้ว at the end is any moment now.'],
        ex: ['พรุ่งนี้จะไปทะเล', 'กำลังจะไป', 'ฝนจะตกแล้ว'], mark: ['กำลังจะ', 'จะ', 'แล้ว'] },
      { id: 'ever', explore: ['ever', 'yes'], title: 'เคย: ever, used to', frames: ['ever'],
        text: ['เคย says it has happened at least once, or used to be so. Answer a เคย question with เคย for yes, or ไม่เคย for no.'],
        ex: ['เคยไปเชียงใหม่ไหม', 'ลุงเคยเป็นนักมวย', 'เมื่อก่อนเคยสูบบุหรี่'], mark: ['เคย'] },
      { id: 'just', title: 'เพิ่ง: just', frames: ['just'],
        text: ['เพิ่ง before the verb: it happened a moment ago, or more recently than you’d think.'],
        ex: ['เพิ่งมาถึง', 'ผมเพิ่งซื้อโทรศัพท์ใหม่', 'ลูกวัวเพิ่งเกิด'], mark: ['เพิ่ง'] },
      { id: 'still', title: 'ยัง: still', frames: ['still'],
        text: ['ยัง before the verb is still. อยู่ often closes it. With ไม่ it turns into not yet, ยังไม่.'],
        ex: ['ยังอยู่ที่นี่', 'เรายังเป็นเพื่อนกัน', 'มะม่วงยังเขียวอยู่'], mark: ['ยัง'] },
      { id: 'since', title: 'มา … แล้ว: for how long', frames: ['since'],
        text: ['Verb, มา, how long, แล้ว: it started then and it’s still going. Leave out แล้ว and it sounds finished.'],
        ex: ['เรียนภาษาไทยมาสองปีแล้ว', 'อยู่เมืองไทยมาสามปีแล้ว', 'เราคบกันมาห้าปีแล้ว'], mark: ['มา', 'แล้ว'] },
      { id: 'mixup', title: 'Mix-up: แล้ว or เคย?', text: ['English says “I’ve been” or “I’ve gone” with the same “have”. Thai keeps them apart.'],
        pair: [['ไปแล้ว', 'pai lɛ́ɛo', 'has gone, already went'], ['เคยไป', 'khəəi pai', 'has been there before']], mark: ['แล้ว', 'เคย'],
        tips: [['Remember', 'แล้ว is about now: it’s done. เคย is about your life: it’s something you’ve done.']], explore: ['ever', 'yes'] },
    ],
    lines: [
      ['เมื่อวาน|ผม|เล่น|ฟุตบอล', 'time', null, [], 'The time word does all the work. The verb doesn’t change.', { alts: ['ผม|เล่น|ฟุตบอล|เมื่อวาน', 'ผม|เมื่อวาน|เล่น|ฟุตบอล'] }],
      ['ฝน|หยุด|แล้ว', 'already', 'แล้ว', ['อยู่', 'ไหม', 'ก่อน'], 'A change: it was raining, and now it isn’t. แล้ว goes last.'],
      ['ร้าน|ปิด|แล้ว', 'already', 'แล้ว', ['ไหม', 'หรือยัง', 'ก่อน'], 'It was open, and now it isn’t: แล้ว.'],
      ['แต่|พ่อ|กิน|หมด|แล้ว', 'already', 'แล้ว', ['อยู่', 'ก่อน', 'ไหม'], 'Already done: แล้ว, at the very end.'],
      ['เขา|ตอบ|ไลน์|แล้ว', 'already', 'แล้ว', ['อยู่', 'หรือยัง', 'ก่อน'], 'It’s happened at last: แล้ว.'],
      ['ตอนนี้|กำลัง|วิ่ง|อยู่', 'now', 'กำลัง', ['จะ', 'เคย', 'เพิ่ง'], 'Going on now: กำลัง before the verb, อยู่ after it.', { alts: ['กำลัง|วิ่ง|อยู่|ตอนนี้'] }],
      ['เขา|กำลัง|ทำงาน|อยู่', 'now', 'อยู่', ['แล้ว', 'มา', 'ก่อน'], 'อยู่ closes what กำลัง opens.'],
      ['ธารน้ำแข็ง|กำลัง|ละลาย', 'now', 'กำลัง', ['เคย', 'จะ', 'เพิ่ง'], 'It’s happening now: กำลัง. อยู่ is left out here.'],
      ['พรุ่งนี้|ฉัน|จะ|ไป|ญี่ปุ่น', 'will', 'จะ', ['กำลัง', 'เคย', 'เพิ่ง'], 'Still to come: จะ, before the verb.', { alts: ['ฉัน|จะ|ไป|ญี่ปุ่น|พรุ่งนี้', 'ฉัน|พรุ่งนี้|จะ|ไป|ญี่ปุ่น'] }],
      ['อาทิตย์หน้า|เรา|จะ|ย้าย|บ้าน', 'will', 'จะ', ['เพิ่ง', 'เคย', 'ยัง'], 'Next week is still to come: จะ.', { alts: ['เรา|จะ|ย้าย|บ้าน|อาทิตย์หน้า', 'เรา|อาทิตย์หน้า|จะ|ย้าย|บ้าน'] }],
      ['กำลังจะ|ไป', 'aboutto', 'กำลังจะ', ['เพิ่ง', 'เคย', 'ยังไม่ได้'], 'About to: กำลังจะ.', { order: false }],
      ['ฝน|จะ|ตก|แล้ว', 'moment', 'จะ', ['กำลัง', 'เคย', 'เพิ่ง'], 'จะ … แล้ว: any moment now.'],
      ['เคย|ไป|เชียงใหม่|ไหม', 'ever', 'เคย', ['จะ', 'เพิ่ง', 'กำลัง'], 'Ever, in your life: เคย.', { alts: ['เชียงใหม่|เคย|ไป|ไหม'] }],
      ['ลุง|เคย|เป็น|นักมวย', 'ever', 'เคย', ['กำลัง', 'เพิ่ง', 'จะ'], 'It was so once, and isn’t now: เคย.'],
      ['เพิ่ง|มา|ถึง', 'just', 'เพิ่ง', ['เคย', 'จะ', 'กำลัง'], 'A moment ago: เพิ่ง.'],
      ['ผม|เพิ่ง|ซื้อ|โทรศัพท์|ใหม่', 'just', 'เพิ่ง', ['จะ', 'เคย', 'กำลัง'], 'Only recently: เพิ่ง, before the verb.'],
      ['ลูกวัว|เพิ่ง|เกิด', 'just', 'เพิ่ง', ['เคย', 'จะ', 'ยัง'], 'It’s just happened: เพิ่ง.'],
      ['เรา|ยัง|เป็น|เพื่อน|กัน', 'still', 'ยัง', ['เพิ่ง', 'เคย', 'จะ'], 'It was so and it still is: ยัง.'],
      ['มะม่วง|ยัง|เขียว|อยู่', 'still', 'ยัง', ['เคย', 'เพิ่ง', 'จะ'], 'Still: ยัง before, and often อยู่ after.'],
      ['เรียน|ภาษาไทย|มา|สอง|ปี|แล้ว', 'since', 'มา', ['ไป', 'ไว้', 'ให้'], 'มา, how long, แล้ว: up to now, and still going.'],
      ['อยู่|เมืองไทย|มา|สาม|ปี|แล้ว', 'since', 'แล้ว', ['ก่อน', 'ไหม', 'เลย'], 'มา … แล้ว round a length of time: up to now.'],
    ],
    means: [
      ['ไปแล้ว', 'pai lɛ́ɛo', 'He’s already gone', ['He’s been there before', 'He’s about to go', 'He’s still going'], 'already', 'แล้ว: it’s done.'],
      ['เคยไป', 'khəəi pai', 'I’ve been there before', ['I’m about to go', 'I’ve just gone', 'I’m going right now'], 'ever', 'เคย: at least once, at some time.'],
      ['กำลังจะไป', 'gam-lang jà pai', 'I’m about to go', ['I’ve just gone', 'I’ve been before', 'I’m still there'], 'aboutto', 'กำลังจะ is about to.'],
      ['เพิ่งไป', 'phə̂ng pai', 'He’s only just gone', ['He’s about to go', 'He used to go', 'He’ll go later'], 'just', 'เพิ่ง is just, a moment ago.'],
      ['กำลังกิน', 'gam-lang gin', 'I’m eating', ['I’ve eaten', 'I’m going to eat', 'I used to eat it'], 'now', 'กำลัง alone is enough for right now.'],
      ['กินแล้ว', 'gin lɛ́ɛo', 'I’ve eaten', ['I’m eating', 'I’ll eat', 'I haven’t eaten yet'], 'already', 'แล้ว: already done.'],
      ['ฝนจะตกแล้ว', 'fǒn jà tòk lɛ́ɛo', 'It’s about to rain', ['It’s already raining', 'It has stopped raining', 'It used to rain'], 'moment', 'จะ … แล้ว: any moment now.'],
      ['ฝนกำลังตก', 'fǒn gam-lang tòk', 'It’s raining', ['It’s about to rain', 'It rained', 'It might rain'], 'now', 'กำลัง: right now.'],
      ['ฝนตกแล้ว', 'fǒn tòk lɛ́ɛo', 'It’s started raining', ['It’s about to rain', 'It hasn’t rained yet', 'It’s still dry'], 'already', 'แล้ว marks the change: it wasn’t raining, and now it is.'],
    ],
  },
];

// All the chapters' `say`: the Thai -> its words, said one after another.
export const SAY = Object.fromEntries(CHAPTERS.flatMap((c) => c.say || []).map((s) => [s.replace(/\|/g, ''), s.split('|')]));

// ---------- Explore: one sentence, changed a tap at a time ----------
// Who, when or how, and whether it's said, denied or asked: the same verb throughout, so what moves is the
// grammar. Each Thai word is [how it's said, what it's doing (its gloss)], and each has its own clip.
export const WORDS = {
  'ฉัน': ['chǎn'], 'คุณ': ['khun'], 'เขา': ['kháo'], 'กิน': ['gin'], 'ทุเรียน': ['thú-rian'], 'ทำ': ['tham'], 'การบ้าน': ['gaan-bâan'], 'ดู': ['duu'], 'ทีวี': ['thii-wii'],
  'ไม่': ['mâi', 'not'], 'ไม่ได้': ['mâi dâai', 'not'], 'ยังไม่ได้': ['yang mâi dâai', 'not yet'], 'กำลัง': ['gam-lang', 'now'], 'อยู่': ['yùu', 'ongoing'], 'แล้ว': ['lɛ́ɛo', 'already'],
  'จะ': ['jà', 'will'], 'เคย': ['khəəi', 'ever'], 'ไม่เคย': ['mâi khəəi', 'never'], 'ได้': ['dâai', 'can'], 'ต้อง': ['tɔ̂ng', 'must'], 'ไม่ต้อง': ['mâi tɔ̂ng', 'no need'], 'อยาก': ['yàak', 'want to'],
  'ไหม': ['mǎi', '?'], 'ได้ไหม': ['dâai mǎi', 'can?'], 'หรือยัง': ['rʉ̌ʉ-yang', 'yet?'], 'หรือเปล่า': ['rʉ̌ʉ-plàao', 'or not?'], 'เมื่อวาน': ['mʉ̂a-waan', 'yesterday'],
};
// English's forms: [Thai, subject, be, have, do, its -s].
export const WHO = [['ฉัน', 'I', 'am', 'have', 'do', ''], ['คุณ', 'you', 'are', 'have', 'do', ''], ['เขา', 'he', 'is', 'has', 'does', 's']];
// [verb, thing, eat, eats, eating, eaten, ate, durian].
export const ACTS = [['กิน', 'ทุเรียน', 'eat', 'eats', 'eating', 'eaten', 'ate', 'durian'], ['ทำ', 'การบ้าน', 'do', 'does', 'doing', 'done', 'did', 'homework'], ['ดู', 'ทีวี', 'watch', 'watches', 'watching', 'watched', 'watched', 'TV']];
export const MOODS = [['yes', 'Say it'], ['no', 'Say no'], ['ask', 'Ask']];
// Each way: its name, then said, denied and asked: [Thai with W V O for who, verb, thing; its English; why].
export const WAYS = {
  plain: ['in general', ['W V O', (w, a) => `${w[1]} ${w[5] ? a[3] : a[2]} ${a[7]}`, 'Who, verb, thing: the order English has.'], ['W ไม่ V O', (w, a) => `${w[1]} ${w[4]}n’t ${a[2]} ${a[7]}`, 'ไม่ goes right before the verb.'], ['W V O ไหม', (w, a) => `${w[4]} ${w[1]} ${a[2]} ${a[7]}?`, 'Nothing moves to ask. ไหม goes on the end.']],
  now: ['right now', ['W กำลัง V O อยู่', (w, a) => `${w[1]} ${w[2]} ${a[4]} ${a[7]}`, 'กำลัง before and อยู่ after. Either can be left out.'], ['W ไม่ได้ V O อยู่', (w, a) => `${w[1]} ${w[2]} not ${a[4]} ${a[7]}`, 'กำลัง goes, and ไม่ได้ says that isn’t what’s happening.'], ['W กำลัง V O อยู่ หรือเปล่า', (w, a) => `${w[2]} ${w[1]} ${a[4]} ${a[7]}?`, 'หรือเปล่า asks whether it’s so or not.']],
  done: ['already', ['W V O แล้ว', (w, a) => `${w[1]} ${w[3]} already ${a[5]} ${a[7]}`, 'แล้ว comes after everything else.'], ['W ยังไม่ได้ V O', (w, a) => `${w[1]} ${w[3]}n’t ${a[5]} ${a[7]} yet`, 'The opposite of แล้ว is ยังไม่ได้, not yet.'], ['W V O หรือยัง', (w, a) => `${w[3]} ${w[1]} ${a[5]} ${a[7]} yet?`, 'Answer with the verb and แล้ว, or ยัง for not yet.']],
  past: ['yesterday', ['เมื่อวาน W V O', (w, a) => `yesterday ${w[1]} ${a[6]} ${a[7]}`, 'The time word does all the work. The verb stays as it is.'], ['เมื่อวาน W ไม่ได้ V O', (w, a) => `yesterday ${w[1]} didn’t ${a[2]} ${a[7]}`, 'Before the verb, ไม่ได้ is didn’t.'], ['เมื่อวาน W V O หรือเปล่า', (w, a) => `did ${w[1]} ${a[2]} ${a[7]} yesterday?`, 'หรือเปล่า suits a question about what happened.']],
  will: ['will', ['W จะ V O', (w, a) => `${w[1]} will ${a[2]} ${a[7]}`, 'จะ goes before the verb.'], ['W จะ ไม่ V O', (w, a) => `${w[1]} won’t ${a[2]} ${a[7]}`, 'จะ first, then ไม่.'], ['W จะ V O ไหม', (w, a) => `will ${w[1]} ${a[2]} ${a[7]}?`, 'ไหม goes on the end, as ever.']],
  ever: ['ever', ['W เคย V O', (w, a) => `${w[1]} ${w[3]} ${a[5]} ${a[7]} before`, 'เคย: at least once, at some time.'], ['W ไม่เคย V O', (w, a) => `${w[1]} ${w[3]} never ${a[5]} ${a[7]}`, 'ไม่ goes before เคย.'], ['W เคย V O ไหม', (w, a) => `${w[3]} ${w[1]} ever ${a[5]} ${a[7]}?`, 'Answer เคย for yes, ไม่เคย for no.']],
  can: ['can', ['W V O ได้', (w, a) => `${w[1]} can ${a[2]} ${a[7]}`, 'Unlike English, can goes after the verb and its thing.'], ['W V O ไม่ได้', (w, a) => `${w[1]} can’t ${a[2]} ${a[7]}`, 'After the verb, ไม่ได้ is can’t. Compare it with yesterday’s.'], ['W V O ได้ไหม', (w, a) => `can ${w[1]} ${a[2]} ${a[7]}?`, 'Also how you ask permission.']],
  must: ['must', ['W ต้อง V O', (w, a) => `${w[1]} ${w[3]} to ${a[2]} ${a[7]}`, 'ต้อง goes before the verb.'], ['W ไม่ต้อง V O', (w, a) => `${w[1]} ${w[4]}n’t have to ${a[2]} ${a[7]}`, 'No need to. It never means mustn’t.'], ['W ต้อง V O ไหม', (w, a) => `${w[4]} ${w[1]} have to ${a[2]} ${a[7]}?`, 'Answer ต้อง or ไม่ต้อง.']],
  want: ['want to', ['W อยาก V O', (w, a) => `${w[1]} want${w[5]} to ${a[2]} ${a[7]}`, 'อยาก is for things to do. For a thing, it’s อยากได้.'], ['W ไม่ อยาก V O', (w, a) => `${w[1]} ${w[4]}n’t want to ${a[2]} ${a[7]}`, 'ไม่ goes before อยาก.'], ['W อยาก V O ไหม', (w, a) => `${w[4]} ${w[1]} want to ${a[2]} ${a[7]}?`, 'Answer อยาก or ไม่อยาก.']],
};
// The sentence for a choice: { th, parts: [{ th, tl, gloss, role }], tl, en, why }. role: who, verb, thing, or
// word (the grammar). "Do I eat durian?" is nobody's question, so asking with ฉัน is app.js's to avoid.
export function sentence(way, mood, who, act) {
  const w = WHO[who], a = ACTS[act];
  const [pattern, english, why] = WAYS[way][1 + MOODS.findIndex(([id]) => id === mood)];
  const parts = pattern.split(' ').map((t) => {
    const [th, gloss, role] = t === 'W' ? [w[0], w[1], 'who'] : t === 'V' ? [a[0], a[2], 'verb'] : t === 'O' ? [a[1], a[7], 'thing'] : [t, WORDS[t][1], 'word'];
    return { th, tl: WORDS[th][0], gloss, role };
  });
  let en = english(w, a).replace(/\bI am\b/g, 'I’m').replace(/\bI have (already|never|eaten|done|watched)/g, 'I’ve $1');
  en = en[0].toUpperCase() + en.slice(1);
  return { th: parts.map((p) => p.th).join(''), parts, tl: parts.map((p) => p.tl).join(' '), en: en.endsWith('?') ? en : `${en}.`, why };
}
