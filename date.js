// The Time section's dates (2026-12-16, the user: "plese gop ahead, but I think Time | Date should be top
// level choices and Expore | Quiz the sub level"): a date said the Thai way, the weekday, ที่, the day's
// number, the month (วันพุธที่สิบหกธันวาคม; the Saying the Date topic's order), as parts that each mean
// something. No page code, so tools/time_phrases.mjs can list what needs recording.
//
// A date is said from its parts' own clips, one after another (app.js, phraseParts), never recorded
// whole (2026-12-02, the user: "They should all use phrases constructed from multiple samples"): the
// weekdays, the months, ที่ and the relative days are cards; the day numbers are the Time section's,
// and the twelve no time says (สิบสาม, ยี่สิบสอง…) are recorded with them (allDateTexts).
import { thaiNumber } from './time.js';

// By JavaScript's getDay(), Sunday 0. `short` is how a Thai calendar heads its columns. พฤหัสบดี in
// full, as a date is written (วันพฤหัส in speech: the topic's card).
export const WEEKDAYS = [
  { th: 'วันอาทิตย์', tl: 'wan-aa-thít', en: 'Sunday', short: 'อา.' },
  { th: 'วันจันทร์', tl: 'wan-jan', en: 'Monday', short: 'จ.' },
  { th: 'วันอังคาร', tl: 'wan-ang-khaan', en: 'Tuesday', short: 'อ.' },
  { th: 'วันพุธ', tl: 'wan-phút', en: 'Wednesday', short: 'พ.' },
  { th: 'วันพฤหัสบดี', tl: 'wan-phá-rʉ́-hàt-sà-bɔɔ-dii', en: 'Thursday', short: 'พฤ.' },
  { th: 'วันศุกร์', tl: 'wan-sùk', en: 'Friday', short: 'ศ.' },
  { th: 'วันเสาร์', tl: 'wan-sǎo', en: 'Saturday', short: 'ส.' },
];

// January 0. `short` as the Months & Calendar cards give it.
export const MONTHS = [
  { th: 'มกราคม', tl: 'má-gà-raa-khom', en: 'January', short: 'ม.ค.' },
  { th: 'กุมภาพันธ์', tl: 'gum-phaa-phan', en: 'February', short: 'ก.พ.' },
  { th: 'มีนาคม', tl: 'mii-naa-khom', en: 'March', short: 'มี.ค.' },
  { th: 'เมษายน', tl: 'mee-sǎa-yon', en: 'April', short: 'เม.ย.' },
  { th: 'พฤษภาคม', tl: 'phrʉ́t-sà-phaa-khom', en: 'May', short: 'พ.ค.' },
  { th: 'มิถุนายน', tl: 'mí-thù-naa-yon', en: 'June', short: 'มิ.ย.' },
  { th: 'กรกฎาคม', tl: 'gà-rá-gà-daa-khom', en: 'July', short: 'ก.ค.' },
  { th: 'สิงหาคม', tl: 'sǐng-hǎa-khom', en: 'August', short: 'ส.ค.' },
  { th: 'กันยายน', tl: 'gan-yaa-yon', en: 'September', short: 'ก.ย.' },
  { th: 'ตุลาคม', tl: 'tù-laa-khom', en: 'October', short: 'ต.ค.' },
  { th: 'พฤศจิกายน', tl: 'phrʉ́t-sà-jì-gaa-yon', en: 'November', short: 'พ.ย.' },
  { th: 'ธันวาคม', tl: 'than-waa-khom', en: 'December', short: 'ธ.ค.' },
];

// Days from today, as the Days of the Week topic's cards say them.
export const RELATIVE = {
  '-2': { th: 'เมื่อวานซืน', tl: 'mʉ̂a-waan-sʉʉn', en: 'the day before yesterday' },
  '-1': { th: 'เมื่อวาน', tl: 'mʉ̂a-waan', en: 'yesterday' },
  0: { th: 'วันนี้', tl: 'wan-níi', en: 'today' },
  1: { th: 'พรุ่งนี้', tl: 'phrûng-níi', en: 'tomorrow' },
  2: { th: 'มะรืนนี้', tl: 'má-rʉʉn-níi', en: 'the day after tomorrow' },
};

const THII = { th: 'ที่', tl: 'thîi', en: 'the (date)' };
export const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
export const buddhistYear = (y) => y + 543;

// y, m 0–11, d 1–31 -> { th, tl, en, parts }: Wednesday 16 December, วันพุธที่สิบหกธันวาคม.
export function datePhrase(y, m, d) {
  const w = WEEKDAYS[new Date(y, m, d).getDay()];
  const parts = [w, THII, thaiNumber(d), MONTHS[m]];
  return { th: parts.map((p) => p.th).join(''), tl: parts.map((p) => p.tl).join(' '), en: `${w.en} ${d} ${MONTHS[m].en}`, parts };
}

// What needs recording beyond the cards: the day numbers (the Time section's list skips any a card has).
export function allDateTexts() {
  return Array.from({ length: 31 }, (_, i) => thaiNumber(i + 1).th);
}
