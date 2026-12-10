// Typed answers (2026-10-19, the user's idea): Cards' Type mode, where the answer is typed in Thai.
// The keyboard's layout, and the checker that compares what was typed with the card's Thai. No page
// code here. (A section of its own for learning the keys was tried the same day and set aside:
// branch 2026-10-19-typing.)

// Kedmanee (TIS 820-2538): every computer's Thai layout and, key for key, the iPhone's Thai
// keyboard (the user's screenshots, 2026-10-19). Each physical key, by KeyboardEvent.code:
// [without shift, with shift].
export const KEDMANEE = {
  Backquote: ['_', '%'], Digit1: ['ๅ', '+'], Digit2: ['/', '๑'], Digit3: ['-', '๒'], Digit4: ['ภ', '๓'],
  Digit5: ['ถ', '๔'], Digit6: ['ุ', 'ู'], Digit7: ['ึ', '฿'], Digit8: ['ค', '๕'], Digit9: ['ต', '๖'],
  Digit0: ['จ', '๗'], Minus: ['ข', '๘'], Equal: ['ช', '๙'],
  KeyQ: ['ๆ', '๐'], KeyW: ['ไ', '"'], KeyE: ['ำ', 'ฎ'], KeyR: ['พ', 'ฑ'], KeyT: ['ะ', 'ธ'], KeyY: ['ั', 'ํ'],
  KeyU: ['ี', '๊'], KeyI: ['ร', 'ณ'], KeyO: ['น', 'ฯ'], KeyP: ['ย', 'ญ'], BracketLeft: ['บ', 'ฐ'],
  BracketRight: ['ล', ','], Backslash: ['ฃ', 'ฅ'],
  KeyA: ['ฟ', 'ฤ'], KeyS: ['ห', 'ฆ'], KeyD: ['ก', 'ฏ'], KeyF: ['ด', 'โ'], KeyG: ['เ', 'ฌ'], KeyH: ['้', '็'],
  KeyJ: ['่', '๋'], KeyK: ['า', 'ษ'], KeyL: ['ส', 'ศ'], Semicolon: ['ว', 'ซ'], Quote: ['ง', '.'],
  KeyZ: ['ผ', '('], KeyX: ['ป', ')'], KeyC: ['แ', 'ฉ'], KeyV: ['อ', 'ฮ'], KeyB: ['ิ', 'ฺ'], KeyN: ['ื', '์'],
  KeyM: ['ท', '?'], Comma: ['ม', 'ฒ'], Period: ['ใ', 'ฬ'], Slash: ['ฝ', 'ฦ'],
};

// A computer's rows of character keys, left to right. The iPhone has the same four rows without
// the first key (Backquote), and puts ฃ (Backslash) at the end of row 3.
const ROWS = [
  ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'],
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'],
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
];

// The marks that sit on a letter (vowels above and below, tone marks and the rest), and the tone
// marks alone (with the silent mark ◌์, which is typed in the same place).
const MARK = /[ัิ-ฺ็-๎]/;
const ABOVE_BELOW = '[ัิ-ฺ]';
const TONE = '[่-์]';
export const onCircle = (ch) => (MARK.test(ch) ? '◌' + ch : ch); // a mark on ◌, so it shows alone

// Where a character's key is: its code, whether it needs shift, and its row (1–4, the iPhone's).
const PLACE = new Map();
for (const [r, codes] of ROWS.entries()) {
  for (const code of codes) {
    KEDMANEE[code].forEach((ch, shift) => {
      if (!PLACE.has(ch)) PLACE.set(ch, { code, shift: shift === 1, row: code === 'Backslash' ? 3 : r + 1 });
    });
  }
}

// How to find a key, in words, by its neighbours on the iPhone (whose keys are too many to count):
// "row 3, between ห and ด", "⇧, then row 2, between ธ and ◌๊". The iPhone shows _ on Digit3 (a
// computer has -). Its row 1 has no Backquote, and ฃ ends its row 3 rather than row 2; neither is
// ever named as a neighbour here, so "right of ว" holds on both.
export function keyHint(ch) {
  const p = PLACE.get(ch);
  if (!p) return '';
  const label = (code) => onCircle(code === 'Digit3' && !p.shift ? '_' : KEDMANEE[code][p.shift ? 1 : 0]);
  const row = ROWS[p.row - 1].filter((c) => c !== 'Backquote' && c !== 'Backslash');
  const i = p.code === 'Backslash' ? row.length : row.indexOf(p.code); // ฃ: after the row's last
  const left = i > 0 ? label(row[i - 1]) : null;
  const right = i >= 0 && i < row.length - 1 ? label(row[i + 1]) : null;
  const where = left && right ? `, between ${left} and ${right}` : left ? `, right of ${left}` : right ? `, left of ${right}` : '';
  return `${p.shift ? '⇧, then ' : ''}row ${p.row}${where}`;
}

// What can look right but be stored differently, put the usual way, so it counts:
// - only the Thai and the digits count, Thai digits as 0–9: not spaces (ช้า ๆ or ช้าๆ), zero-width
//   spaces, the … of a pattern (ขอ … หน่อย), full stops (พ.ศ.), or the Latin in ฝุ่น PM2.5;
// - ํ + า for ำ (the user's first น้ำ, 2026-10-19);
// - เ + เ for แ: a common slip that looks the same in most fonts, so marked wrong it showed "✗ เเม่"
//   beside แม่ with nothing to see (2026-12-09, the user's call, from a review of typing);
// - a tone mark typed before a vowel above or below it (◌้ั for ◌ั้), or after ำ (นำ้ for น้ำ).
const TIDY = [
  [/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0E50)],
  [/[^ก-๏0-9]/g, ''],
  [new RegExp(`ํ(${TONE}?)า`, 'g'), '$1ำ'],
  [/เเ/g, 'แ'],
  [new RegExp(`(${TONE})(${ABOVE_BELOW})`, 'g'), '$2$1'],
  [new RegExp(`ำ(${TONE})`, 'g'), '$1ำ'],
];
export const tidy = (s) => TIDY.reduce((t, [re, to]) => t.replace(re, to), s);

// Whether what was typed is the Thai, once tidied.
export const sameThai = (typed, thai) => tidy(typed) !== '' && tidy(typed) === tidy(thai);

// Why a right answer only matched once tidied, when it's worth saying ('' when it isn't).
export function tidiedNote(typed) {
  if (/ํ/.test(typed)) return `ำ is one key: ${keyHint('ำ')}`;
  if (/เเ/.test(typed)) return `แ is one key: ${keyHint('แ')}`;
  if (new RegExp(`${TONE}${ABOVE_BELOW}`).test(typed)) return 'The vowel first, then the tone mark';
  if (new RegExp(`ำ${TONE}`).test(typed)) return 'The tone mark first, then ำ';
  return '';
}

// Where a wrong answer first goes wrong, both tidied: `at`, the code point in tidy(typed) (its
// length if all of it was right, as far as it went), and a note: the usual slips, or where the
// wanted key is. A mark typed twice stacks on itself and can't be seen, so it's named (2026-12-09).
export function firstWrong(typed, thai) {
  const a = [...tidy(typed)], b = [...tidy(thai)];
  let at = 0;
  while (at < a.length && a[at] === b[at]) at++;
  const got = a[at] ?? '', want = b[at] ?? '';
  let note = '';
  if (/[A-Za-z]/.test(typed) && !/[A-Za-z]/.test(thai)) note = 'That’s not Thai: switch keyboards with 🌐';
  else if (MARK.test(got) && got === a[at - 1]) note = `${onCircle(got)} typed twice: once is enough`;
  else if (got === 'า' && want === 'ำ') note = `ำ is one key: ${keyHint('ำ')}`;
  else if (want && PLACE.has(want)) note = `${onCircle(want)}: ${keyHint(want)}`;
  return { at, note };
}

// A word in clusters, each a letter with the marks on it, for marking where an answer went wrong
// without splitting a mark from its letter.
export function clusters(s) {
  const out = [];
  for (const ch of s) {
    if (out.length && (MARK.test(ch) || ch === 'ำ')) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}

// ---------- The Typing section's path (2026-12-09, the user's order) ----------
// "perhaps we need to learn the top 5 words used in thai before any of this", then the number row with
// each other row ("number + home, number+2, number+4, number+any"), then "start to pull in the most
// important rows from the shift page": the shifted layer's rows by the words they add to the base
// layer (row 3 +12 of the top 200, row 1 +9, row 2 +3, row 4 +2). Rows are keyHint's (the iPhone's: row
// 1 the number row, ฃ on row 3). "Base layer" and "shifted layer" are the user's terms.
export const FIRST_WORDS = ['ไม่', 'ฉัน', 'จะ', 'ที่', 'คุณ', 'ได้', 'ว่า', 'ไป', 'เป็น', 'ผม'];
const ALL_ROWS = [1, 2, 3, 4];
export const TYPING_STAGES = [
  { id: 'top5', name: 'Top 5 words', words: FIRST_WORDS.slice(0, 5) },
  { id: 'top10', name: 'Top 10 words', words: FIRST_WORDS },
  { id: 'rows13', name: 'Number + home row', rows: [1, 3], uses: [1, 3] },
  { id: 'rows12', name: 'Number + row 2', rows: [1, 2], uses: [1, 2] },
  { id: 'rows14', name: 'Number + row 4', rows: [1, 4], uses: [1, 4] },
  { id: 'base', name: 'Base layer', rows: ALL_ROWS },
  { id: 'shift3', name: 'Shifted row 3', rows: ALL_ROWS, shifted: [3] },
  { id: 'shift1', name: 'Shifted row 1', rows: ALL_ROWS, shifted: [3, 1] },
  { id: 'shift2', name: 'Shifted row 2', rows: ALL_ROWS, shifted: [3, 1, 2] },
  { id: 'shift4', name: 'Shifted row 4', rows: ALL_ROWS, shifted: [3, 1, 2, 4] },
];
// Names shortened 2026-12-10 (the user's call, with Typing redone as a section like the others: they show
// on the bar's button). Every key, base and shifted layers, for practising one key from Keys (its
// words needn't use a newest row).
export const TYPING_ALL = { id: 'all', name: 'Every key', rows: ALL_ROWS, shiftedAll: true };

// Messaging (2026-12-10, the user's idea: "words or phrases that are often used in instant
// messaging"): three sets of ten, typed as the first words are (each once a round, shuffled). Each has a
// card; อยู่ไหน, ถึงบ้านยัง, รอแป๊บ, เจอกัน and ไม่รู้ were added to Phone Calls & Messages for them. 555
// isn't here: a computer's Thai layout has no Arabic digits.
export const MESSAGING_SETS = [
  { id: 'msg-replies', short: 'Replies', name: 'Messaging: replies', words: ['ครับ', 'ค่ะ', 'โอเค', 'ได้เลย', 'ไม่เป็นไร', 'ขอบคุณ', 'จ้า', 'จริงเหรอ', 'ไม่รู้', 'รับทราบ'] },
  { id: 'msg-asking', short: 'Asking', name: 'Messaging: asking', words: ['อยู่ไหน', 'ทำอะไรอยู่', 'กินข้าวยัง', 'ถึงบ้านยัง', 'ว่างไหม', 'ไปไหน', 'เป็นไงบ้าง', 'ถึงไหนแล้ว', 'กี่โมง', 'เมื่อไหร่'] },
  { id: 'msg-signoffs', short: 'Feelings and sign-offs', name: 'Messaging: feelings and sign-offs', words: ['คิดถึง', 'ฝันดี', 'รักนะ', 'เจอกัน', 'บ๊ายบาย', 'รอแป๊บ', 'ขอโทษ', 'ดีใจด้วย', 'ง่วง', 'เดี๋ยวโทรกลับ'] },
];


const isThai = (ch) => /[ก-๛]/.test(ch);
// Whether a word or phrase can be typed here: each letter on a key, or a space.
export const typeable = (thai) => !!thai && [...thai].every((ch) => ch === ' ' || PLACE.has(ch));
// A key's place: { row, shift } (null for what no key types).
export const keyPlace = (ch) => PLACE.get(ch) || null;
// The Thai on a row of one layer.
export const rowKeys = (row, shift = false) => [...PLACE].filter(([ch, p]) => p.row === row && p.shift === shift && isThai(ch)).map(([ch]) => ch);
// The rows as the iPhone has them, each [code, …] left to right: a computer's without Backquote, ฃ
// (Backslash) at the end of row 3. For drawing the keys.
export const PHONE_ROWS = [ROWS[0].slice(1), ROWS[1].slice(0, -1), [...ROWS[2], 'Backslash'], ROWS[3]];
export const COMPUTER_ROWS = ROWS;

// What a stage types with: its words' letters, or its rows (and shifted rows).
export function stageKeys(stage) {
  if (stage.words) return new Set(stage.words.flatMap((w) => [...w]));
  return new Set([...stage.rows.flatMap((r) => rowKeys(r)), ...(stage.shiftedAll ? ALL_ROWS : stage.shifted || []).flatMap((r) => rowKeys(r, true))]);
}
// Whether a word belongs in a stage: typed with its keys alone, using each of its paired rows (the
// number row and the other), or, on the shifted layer, its newest row.
export function stageFits(stage, word, keys = stageKeys(stage)) {
  const chars = [...word];
  if (!chars.length || !chars.every((ch) => keys.has(ch))) return false;
  const on = (row, shift) => chars.some((ch) => { const p = PLACE.get(ch); return p && p.row === row && p.shift === shift; });
  if (stage.uses && !stage.uses.every((r) => on(r, false))) return false;
  if (stage.shifted && !on(stage.shifted.at(-1), true)) return false;
  return true;
}

// A key's strength from its answers ({ n, r }: how many, and the recent share right): 0 not yet, 1
// learning, 2 young, 3 solid, as Home's letter tiles.
export const keyStrength = (k) => (!k?.n ? 0 : k.r >= 0.95 && k.n >= 15 ? 3 : k.r >= 0.85 && k.n >= 6 ? 2 : 1);
