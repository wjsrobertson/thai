// Sync over Nostr (2026-12-03, docs/backup.md "Sync"; the user: "continue and add the feature"). No
// DOM here: app.js decides when, and merges what comes back (backup.js).
//
// Every linked device holds the same six words (sync.js), so the same keys: an AES-256-GCM key that
// encrypts, and one Nostr key pair that signs. Each device publishes its whole state (a backup file,
// gzipped, encrypted) as NIP-78 application data (kind 30078, replaceable per `d` tag), split into
// chunks small enough for any relay, and reads the others'. Relays see only who (the shared key),
// when and how big. What comes back is trusted for being decryptable (AES-GCM fails on anything not
// made with the key), so signatures aren't checked on the way in.
import { schnorr } from './vendor/secp256k1.mjs';
import { rootSecret, derive } from './sync.js';

// Free public relays that took and gave back 30 KB kind-30078 events from a new key (checked
// 2026-12-03, learnthai-shots-out/relay_probe.py and nostr_probe.py; relay.nostr.band, snort.social and
// others didn't answer, offchain.pub turns big ones down from a key it doesn't know). A snapshot goes
// to all of them; any one is enough to sync, as relays come and go.
export const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://relay.nostr.net', 'wss://nostr.oxtr.dev'];
const KIND = 30078;
const CHUNK = 30_000; // characters of base64 an event: well under the smallest relay's limit seen (64 KB)
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n; // secp256k1's group order

const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
const b64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// The keys from the six words: { pk (hex), sk, aes (CryptoKey), tag(deviceId) → the device's `d` base }.
export async function keysFrom(words) {
  const root = await rootSecret(words);
  let sk;
  for (let i = 0; ; i++) { // a scalar in [1, N); one try in 2^128 needs a second
    sk = await derive(root, i ? `nostr ${i}` : 'nostr');
    const n = BigInt('0x' + hex(sk));
    if (n > 0n && n < N) break;
  }
  const aes = await crypto.subtle.importKey('raw', await derive(root, 'encrypt'), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const tagKey = await crypto.subtle.importKey('raw', await derive(root, 'tag'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  // A device's `d` base: an HMAC of its id, so relays can't link it to anything else.
  const tag = async (deviceId) => hex(new Uint8Array(await crypto.subtle.sign('HMAC', tagKey, new TextEncoder().encode(deviceId)))).slice(0, 16);
  return { pk: hex(schnorr.getPublicKey(sk)), sk, aes, tag };
}

async function gzip(text) {
  const s = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function gunzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(s).text();
}
export async function seal(text, aes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, await gzip(text)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return b64(out);
}
export async function open(sealed, aes) {
  const b = unb64(sealed);
  return gunzip(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, aes, b.subarray(12))));
}

async function signEvent({ kind, tags, content, created_at }, keys) {
  const pubkey = keys.pk;
  const serial = JSON.stringify([0, pubkey, created_at, kind, tags, content]);
  const id = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serial))));
  const sig = hex(await schnorr.signAsync(unhex(id), keys.sk));
  return { id, pubkey, created_at, kind, tags, content, sig };
}

// A device's state as events: chunks `d` = `<base>:<i>`, each naming its snapshot (`s`) and how many
// chunks it has (`n`).
export async function snapshotEvents(text, deviceId, keys, now = Date.now()) {
  const sealed = await seal(text, keys.aes);
  const base = await keys.tag(deviceId);
  const s = hex(crypto.getRandomValues(new Uint8Array(8)));
  const parts = [];
  for (let i = 0; i < sealed.length; i += CHUNK) parts.push(sealed.slice(i, i + CHUNK));
  const created_at = Math.floor(now / 1000);
  return Promise.all(parts.map((content, i) => signEvent({ kind: KIND, created_at, content, tags: [['d', `${base}:${i}`], ['s', s], ['n', String(parts.length)]] }, keys)));
}

// The other devices' newest whole snapshots, opened: [{ base, at, text }]. `mine` is this device's
// base, left out. A snapshot missing a chunk (one relay has it, another not yet) is passed over for
// the device's older whole one, if any.
export async function snapshotsFrom(events, keys, mine) {
  const byS = new Map();
  for (const e of events) {
    const tag = (k) => e.tags.find((t) => t[0] === k)?.[1];
    const d = tag('d');
    const s = tag('s');
    const n = Number(tag('n'));
    if (!d || !s || !n) continue;
    const [base, i] = d.split(':');
    if (base === mine) continue;
    const snap = byS.get(s) || byS.set(s, { base, at: e.created_at, n, parts: new Map() }).get(s);
    snap.parts.set(Number(i), e.content);
    snap.at = Math.max(snap.at, e.created_at);
  }
  const best = new Map(); // base -> newest whole snapshot
  for (const snap of byS.values()) {
    if (snap.parts.size !== snap.n) continue;
    if ((best.get(snap.base)?.at || 0) < snap.at) best.set(snap.base, snap);
  }
  const out = [];
  for (const snap of best.values()) {
    try {
      const sealed = Array.from({ length: snap.n }, (_, i) => snap.parts.get(i)).join('');
      out.push({ base: snap.base, at: snap.at * 1000, text: await open(sealed, keys.aes) });
    } catch { /* not ours, or damaged: skipped */ }
  }
  return out;
}

// A device showing its code says it's there (2026-12-03, the user's call: nothing of a device's
// progress goes out till both sides have shown they share the code). One small replaceable event,
// `d` = `<base>:here`, its content sealed: the device's name and when. A device scanning the code
// links only once it finds this, or another device's snapshot, under the code's keys.
export async function hereEvent(deviceId, name, keys, now = Date.now()) {
  const base = await keys.tag(deviceId);
  const content = await seal(JSON.stringify({ here: 1, name, at: now }), keys.aes);
  return signEvent({ kind: KIND, created_at: Math.floor(now / 1000), content, tags: [['d', `${base}:here`]] }, keys);
}

// The other devices under these keys, from their "here" events and whole snapshots: [{ base, name }].
export async function othersFrom(events, keys, mine) {
  const out = new Map();
  for (const e of events) {
    const d = e.tags.find((t) => t[0] === 'd')?.[1] || '';
    const [base, part] = d.split(':');
    if (part !== 'here' || base === mine || out.has(base)) continue;
    try {
      out.set(base, { base, name: JSON.parse(await open(e.content, keys.aes)).name || 'another device' });
    } catch { /* not sealed with this code: not one of ours */ }
  }
  for (const snap of await snapshotsFrom(events, keys, mine)) {
    if (out.has(snap.base)) continue;
    let name = 'another device';
    try { name = JSON.parse(snap.text).device?.name || name; } catch { /* still a device */ }
    out.set(snap.base, { base: snap.base, name });
  }
  return [...out.values()];
}

// A linked device that moves to another code leaves a note under the old one (2026-12-03, the user's
// call: a group shouldn't split when one of it scans a new device's code). `d` = `<base>:moved`, sealed
// with the old code: the new code's words, who moved and when. The others follow it on their next sync.
export async function movedEvent(deviceId, name, words, keys, now = Date.now()) {
  const base = await keys.tag(deviceId);
  const content = await seal(JSON.stringify({ moved: 1, words, name, at: now }), keys.aes);
  return signEvent({ kind: KIND, created_at: Math.floor(now / 1000), content, tags: [['d', `${base}:moved`]] }, keys);
}

// The other devices' moves under these keys: [{ words, name, at }].
export async function movesFrom(events, keys, mine) {
  const out = [];
  for (const e of events) {
    const d = e.tags.find((t) => t[0] === 'd')?.[1] || '';
    const [base, part] = d.split(':');
    if (part !== 'moved' || base === mine) continue;
    try {
      const m = JSON.parse(await open(e.content, keys.aes));
      if (Array.isArray(m.words) && m.at) out.push({ words: m.words, name: m.name || 'another device', at: m.at });
    } catch { /* not sealed with this code */ }
  }
  return out;
}

// ---------- relays (NIP-01 over WebSocket) ----------

// One relay's events for a filter, till it says it has sent them all (EOSE) or `ms` pass.
export function query(url, filter, ms = 8000) {
  return new Promise((resolve, reject) => {
    let ws;
    const events = [];
    const sub = 'q' + Math.random().toString(36).slice(2, 8);
    const done = (ok) => {
      clearTimeout(timer);
      try { ws.send(JSON.stringify(['CLOSE', sub])); ws.close(); } catch { /* gone */ }
      ok ? resolve(events) : reject(new Error(`${url}: no answer`));
    };
    const timer = setTimeout(() => done(events.length > 0), ms);
    try { ws = new WebSocket(url); } catch (e) { clearTimeout(timer); reject(e); return; }
    ws.onopen = () => ws.send(JSON.stringify(['REQ', sub, filter]));
    ws.onerror = () => done(false);
    ws.onmessage = (m) => {
      let msg;
      try { msg = JSON.parse(m.data); } catch { return; }
      if (msg[0] === 'EVENT' && msg[1] === sub) events.push(msg[2]);
      else if (msg[0] === 'EOSE' && msg[1] === sub) done(true);
      else if (msg[0] === 'CLOSED' && msg[1] === sub) done(true);
    };
  });
}

// Sends events to one relay: how many it took (its OK true).
export function publish(url, events, ms = 10000) {
  return new Promise((resolve) => {
    let ws;
    let took = 0;
    let answered = 0;
    const done = () => { clearTimeout(timer); try { ws.close(); } catch { /* gone */ } resolve(took); };
    const timer = setTimeout(done, ms);
    try { ws = new WebSocket(url); } catch { clearTimeout(timer); resolve(0); return; }
    ws.onopen = () => events.forEach((e) => ws.send(JSON.stringify(['EVENT', e])));
    ws.onerror = done;
    ws.onmessage = (m) => {
      let msg;
      try { msg = JSON.parse(m.data); } catch { return; }
      if (msg[0] !== 'OK') return;
      if (msg[2] === true) took++;
      if (++answered === events.length) done();
    };
  });
}

// Every relay at once: the events they have for this key (deduplicated), and how many answered.
export async function fetchAll(keys, relays = RELAYS) {
  const got = await Promise.allSettled(relays.map((u) => query(u, { authors: [keys.pk], kinds: [KIND] })));
  const seen = new Map();
  for (const r of got) if (r.status === 'fulfilled') for (const e of r.value) seen.set(e.id, e);
  return { events: [...seen.values()], reached: got.filter((r) => r.status === 'fulfilled').length };
}

// To every relay at once: how many took the whole snapshot.
export async function publishAll(events, relays = RELAYS) {
  const took = await Promise.all(relays.map((u) => publish(u, events)));
  return took.filter((n) => n === events.length).length;
}
