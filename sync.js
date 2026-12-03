// The sync key (2026-12-03, docs/backup.md "The sync key"): six words from EFF's large wordlist,
// made by the app (the user's call: no passphrase to think up, "this isn't crypto level security
// requirements"), shared by QR code or typed. It's stretched (PBKDF2-SHA-256, 600,000 rounds) into the
// secret that sync will encrypt and sign with; for now it gives the check code that shows two devices
// hold the same key. No DOM here: app.js draws the screens.

export const KEY_WORDS = 6;
const URI = 'learnthai-sync:1:';
const ROUNDS = 600_000;
const SALT = 'learnthai-sync-v1';

let wordlist = null; // the 7,772 words (EFF's, less four with a dash), once loaded
export async function loadWordlist(url = 'vendor/eff_large_wordlist.txt') {
  if (wordlist) return wordlist;
  const text = await (await fetch(url)).text();
  // "11111<tab>abacus": the dice roll, then the word.
  const words = text.split('\n').map((l) => l.split('\t')[1]?.trim()).filter(Boolean);
  if (words.length !== 7776) throw new Error(`the wordlist has ${words.length} words, not 7,776`);
  // Not the four with a dash (drop-down, felt-tip, t-shirt, yo-yo), so a key reads the same typed
  // with dashes, spaces or both: 7,772 words, still about 77 bits for six.
  const plain = words.filter((w) => /^[a-z]+$/.test(w));
  wordlist = { words: plain, set: new Set(plain) };
  return wordlist;
}

// Six words at random, each of the list's equally likely (values past the last whole multiple are
// drawn again, so none is favoured).
export function makeWords(list) {
  const out = [];
  const limit = Math.floor(65536 / list.words.length) * list.words.length;
  while (out.length < KEY_WORDS) {
    for (const n of crypto.getRandomValues(new Uint16Array(KEY_WORDS))) {
      if (n < limit && out.length < KEY_WORDS) out.push(list.words[n % list.words.length]);
    }
  }
  return out;
}

// Where each word is in what was typed or scanned: { start, end, word } (lower case), past a QR code's
// "learnthai-sync:1:". Anything but a-z between words (spaces, dashes) separates them. The words field
// underlines a bad one from these (2026-12-03), so they're the same words readWords reads.
export function wordSpans(text) {
  const s = String(text || '');
  const lead = s.length - s.trimStart().length;
  const from = s.slice(lead).toLowerCase().startsWith(URI) ? lead + URI.length : 0;
  return [...s.slice(from).matchAll(/[A-Za-z]+/g)].map((m) => ({ start: from + m.index, end: from + m.index + m[0].length, word: m[0].toLowerCase() }));
}

// The words prefixes can still become ("ab": abacus, abdomen…), in the list's order. No word in the
// list starts another (EFF's list is made so), so a whole word matches only itself.
export const wordsStarting = (prefix, list) => (prefix ? list.words.filter((w) => w.startsWith(prefix)) : []);

// What was typed or scanned, to words: a QR code's text, or the words with any spaces, dashes or
// capitals. { words, bad } with bad the positions not in the list; ok when there are six, all good.
export function readWords(text, list) {
  const words = wordSpans(text).map((w) => w.word);
  const bad = words.map((w, i) => (list.set.has(w) ? -1 : i)).filter((i) => i >= 0);
  return { words, bad, ok: words.length === KEY_WORDS && !bad.length };
}

export const keyText = (words) => URI + words.join('-'); // what the QR code holds

// The words stretched into 32 bytes: the root of what sync derives (HKDF) its keys from.
export async function rootSecret(words) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(words.join(' ')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(SALT), iterations: ROUNDS }, base, 256));
}

// A purpose's key from the root: 'check' for the check code; later 'encrypt' and 'nostr'.
export async function derive(root, purpose, bits = 256) {
  const base = await crypto.subtle.importKey('raw', root, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode(`learnthai-sync ${purpose}`) }, base, bits));
}

// Six characters to compare on two devices ("K7Q-4MD"): from the key, not the words, so it says
// nothing of them. No 0/O, 1/I/L.
export async function checkCode(words) {
  const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const b = await derive(await rootSecret(words), 'check', 48);
  const s = [...b].map((x) => ABC[x % ABC.length]).join('');
  return `${s.slice(0, 3)}-${s.slice(3)}`;
}
