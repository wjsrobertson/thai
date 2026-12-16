// The Numbers section's Thai (2026-12-16): any whole number said, as groups that each mean something
// (สองแสน ห้าหมื่น), each said from its words' clips. No page code, so tools/numbers_check.mjs can test it.
//
// The rules (the Numbers topics' cards say them too): a final one is เอ็ด after anything bigger (11, 21, 101);
// twenty is ยี่สิบ, ten สิบ, not หนึ่งสิบ; หมื่น and แสน have words of their own; from a million up, the
// number of millions is said, then ล้าน.

const D = [
  ['ศูนย์', 'sǔun'], ['หนึ่ง', 'nʉ̀ng'], ['สอง', 'sɔ̌ɔng'], ['สาม', 'sǎam'], ['สี่', 'sìi'],
  ['ห้า', 'hâa'], ['หก', 'hòk'], ['เจ็ด', 'jèt'], ['แปด', 'pɛ̀ɛt'], ['เก้า', 'gâao'],
].map(([th, tl]) => ({ th, tl }));
const ET = { th: 'เอ็ด', tl: 'èt' };
const BAHT = { th: 'บาท', tl: 'bàat' };
// Units to millions: the place each digit is in.
export const PLACES = [null, { th: 'สิบ', tl: 'sìp' }, { th: 'ร้อย', tl: 'rɔ́ɔi' }, { th: 'พัน', tl: 'phan' }, { th: 'หมื่น', tl: 'mʉ̀ʉn' }, { th: 'แสน', tl: 'sɛ̌ɛn' }, { th: 'ล้าน', tl: 'láan' }];
export const DIGITS = D;

const join = (parts) => ({ th: parts.map((p) => p.th).join(''), tl: parts.map((p) => p.tl).join('-') });
// A number's groups, biggest first: { place, digit, parts, th, tl }. Its parts are words with a clip each;
// the tens are one (ยี่สิบ, สามสิบ: recorded whole).
function groupsBelowMillion(n) {
  const out = [];
  for (let place = 5; place >= 0; place--) {
    const digit = Math.floor(n / 10 ** place) % 10;
    if (!digit) continue;
    let parts;
    if (place === 0) parts = [digit === 1 && n > 1 ? ET : D[digit]];
    else if (place === 1) parts = [digit === 1 ? PLACES[1] : digit === 2 ? { th: 'ยี่สิบ', tl: 'yîi-sìp' } : join([D[digit], PLACES[1]])];
    else parts = [D[digit], PLACES[place]];
    out.push({ place, digit, parts, ...join(parts) });
  }
  return out;
}
export function numberGroups(n) {
  if (n === 0) return [{ place: 0, digit: 0, parts: [D[0]], ...D[0] }];
  const millions = Math.floor(n / 1e6);
  const out = groupsBelowMillion(n % 1e6);
  if (!millions) return out;
  if (n % 1e6 === 1) out[0] = { place: 0, digit: 1, parts: [ET], ...ET };
  const parts = [...numberGroups(millions).flatMap((g) => g.parts), PLACES[6]];
  return [{ place: 6, digit: millions, parts, ...join(parts) }, ...out];
}
const phrase = (groups) => ({ th: groups.map((g) => g.th).join(''), tl: groups.map((g) => g.tl).join(' '), parts: groups.flatMap((g) => g.parts.map((p) => p.th)) });
export const numberPhrase = (n) => phrase(numberGroups(n));

// A price: the number and บาท. `short`, as a seller says a round one: the last place left off, and a
// leading one (พันห้า 1,500, สองหมื่นห้า 25,000). Not with a one last: พันหนึ่ง could be 1,001.
export function canShorten(n) {
  return n >= 1000 && n < 1e7 && /^[1-9][2-9]0+$/.test(String(n));
}
export function pricePhrase(n, short = false) {
  if (!short || !canShorten(n)) {
    const p = numberPhrase(n);
    return { th: p.th + BAHT.th, tl: `${p.tl} ${BAHT.tl}`, parts: [...p.parts, BAHT.th] };
  }
  const [a, b] = [...String(n)].map(Number);
  const parts = [...(a === 1 ? [] : [D[a]]), PLACES[String(n).length - 1], D[b]];
  return { ...join(parts), parts: parts.map((p) => p.th) };
}

// A phone number, a digit at a time, a breath between its groups (081 234 5678): ' ' in its parts.
export const phoneGroups = (s) => [s.slice(0, 3), s.slice(3, 6), s.slice(6)].filter(Boolean);
export function phonePhrase(s) {
  const groups = phoneGroups(s).map((g) => [...g].map((d) => D[+d]));
  return {
    th: groups.map((g) => g.map((d) => d.th).join('')).join(' '),
    tl: groups.map((g) => g.map((d) => d.tl).join(' ')).join(', '),
    parts: groups.flatMap((g, i) => [...(i ? [' '] : []), ...g.map((d) => d.th)]),
  };
}

export const thaiDigits = (s) => String(s).replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[d]);
export const westernDigits = (s) => String(s).replace(/[๐-๙]/g, (d) => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d));
export const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// In English words, to set beside the Thai: two hundred and fifty thousand.
const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function englishNumber(n) {
  if (n < 20) return SMALL[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${SMALL[n % 10]}` : '');
  for (const [size, name] of [[1e6, 'million'], [1000, 'thousand'], [100, 'hundred']]) {
    if (n < size) continue;
    const rest = n % size;
    return `${englishNumber(Math.floor(n / size))} ${name}${rest ? `${rest < 100 ? ' and' : size === 100 ? ' and' : ''} ${englishNumber(rest)}` : ''}`;
  }
  return '';
}

// ---- the Quiz's questions: { set, n } (a phone number's n is a string), and `short` for a price ----
export const SETS = ['99', '999', 'big', 'price', 'phone'];
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
const between = (a, b, rnd) => a + Math.floor(rnd() * (b - a + 1));
export function randomNumber(set, rnd = Math.random) {
  if (set === '99') return rnd() < 0.12 ? between(1, 10, rnd) : between(11, 99, rnd);
  if (set === '999') return rnd() < 0.3 ? between(10, 99, rnd) * 10 : between(100, 999, rnd);
  // Big: a place from thousands to millions, then two or three digits that count, as big numbers mostly are.
  const place = between(3, 6, rnd);
  const digits = [between(1, 9, rnd), ...Array(place).fill(0)];
  for (let k = between(1, 2, rnd); k > 0; k--) digits[between(1, Math.min(place, 4), rnd)] = between(1, 9, rnd);
  return Number(digits.join(''));
}
export function randomQuestion(set, rnd = Math.random) {
  if (set === 'phone') return { set, n: `0${pick(['6', '8', '9'], rnd)}${Array.from({ length: 8 }, () => between(0, 9, rnd)).join('')}` };
  if (set !== 'price') return { set, n: randomNumber(set, rnd) };
  const r = rnd();
  if (r < 0.25) return { set, n: between(4, 19, rnd) * 5 };                           // street food
  if (r < 0.5) return { set, n: between(10, 99, rnd) * 10 + pick([0, 0, 5, 9], rnd) }; // a shirt, a meal
  if (r < 0.75) return { set, n: between(10, 99, rnd) * 100 + pick([0, 50, 90], rnd) }; // a room, shoes
  const n = between(1, 9, rnd) * 10 ** between(3, 5, rnd);                             // said the short way
  return { set, n: n + (n / Number(String(n)[0]) / 10) * between(2, 9, rnd), short: true };
}
export const sayQuestion = (q) => (q.set === 'phone' ? phonePhrase(q.n) : q.set === 'price' ? pricePhrase(q.n, q.short) : numberPhrase(q.n));
// A question's number as it's written.
export const showDigits = (q, s = String(q.n)) => (q.set === 'phone' ? phoneGroups(s).join(' ') : commas(s));

// Three numbers it could be taken for: a place out (25,000 for 250,000), two digits swapped, one digit out.
export function decoys(q, rnd = Math.random) {
  const s = String(q.n);
  const phone = q.set === 'phone';
  const swaps = [];
  const outs = [];
  for (let i = phone ? 2 : 0; i < s.length; i++) {
    if (i + 1 < s.length && s[i] !== s[i + 1]) swaps.push(s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2));
    if (s[i] !== '0' || phone) for (const d of [-1, 1, 3]) outs.push(s.slice(0, i) + ((+s[i] + d + 10) % 10) + s.slice(i + 1));
  }
  const places = phone ? [] : [`${s}0`, ...(s.endsWith('0') ? [s.slice(0, -1)] : [])].filter((x) => +x < 1e7);
  const shuffle = (l) => l.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const ok = (x) => phone || (x[0] !== '0' && +x > 0);
  const [a, b, c] = [shuffle(places), shuffle(swaps), shuffle(outs)].map((l) => l.filter((x) => ok(x) && x !== s));
  const list = [...a.slice(0, 1), ...b.slice(0, 1), ...shuffle([...a.slice(1), ...b.slice(1)]).slice(0, 1), ...c];
  return [...new Set(list)].slice(0, 3).map((x) => ({ set: q.set, n: phone ? x : +x }));
}
