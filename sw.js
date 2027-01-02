// Service worker: lets the app install to the home screen and work offline.
// See docs/implementation-notes.md → Offline & install.
//
// - App files (SHELL: page, code, styles, decks, audio manifest, icons) are cache-first, so the
//   app opens instantly whatever the connection. Each launch, and each return to the foreground
//   ('refresh'), asks the server for version.json alone (the commit hook writes it: the version,
//   its date and each file's hash). A new version's changed files are fetched, each checked
//   against it, and stored only once all match, so a page never mixes files from two versions.
//   Open pages are told (the new-version bar) only if the code or looks changed; new cards and
//   stories just arrive at the next launch.
// - Audio clips (data/audio/*.mp3) are served from the saved-clip store (audio-store.js,
//   IndexedDB) when they're there, else fetched and saved. Their names are content hashes, so a
//   saved clip never goes stale. Settings → App → "Download all audio" fetches the rest. They used
//   to live in Cache Storage, which made iPhone launches crawl (see audio-store.js).
// - Anything else on the site is network-first, falling back to the cache.

importScripts('audio-store.js'); // self.ClipStore

// Bump if SHELL changes, so stale entries are dropped. v30 (2026-12-03): each file now kept with its hash.
const SHELL_CACHE = 'learnthai-shell-v44';
const OLD_AUDIO_CACHE = 'learnthai-audio'; // where clips were kept until 2026-10-07: deleted on activate
// Not the app's files: the last install's failure, if it had one, for Settings → Updates to say
// (2026-11-29). activate leaves it, as it doesn't start learnthai-shell-.
const META_CACHE = 'learnthai-meta';
const NETWORK_TIMEOUT_MS = 4000;
// Paths relative to the service worker's scope ('' is the app's root URL).
const SHELL = [
  '', 'index.html', 'app.js', 'backup.js', 'sync.js', 'nostr.js', 'version.js', 'decks.js', 'spell.js', 'tones.js', 'typing.js', 'time.js', 'numbers.js', 'date.js', 'grammar.js', 'speak.js', 'styles.css', 'mobile.css', 'app.webmanifest',
  // The app's modules (2026-12-24; tools/modules_check.mjs fails on one that's missing here).
  'app/alphabet-learn.js', 'app/alphabet-quiz.js', 'app/alphabet.js', 'app/audio.js', 'app/back-forward.js', 'app/backup-page.js',
  'app/cards.js', 'app/classifiers.js', 'app/data.js', 'app/date-page.js', 'app/day-log.js', 'app/dictionary.js',
  'app/events.js', 'app/grammar-page.js', 'app/known.js', 'app/lessons.js', 'app/letter-dialogs.js', 'app/lists.js',
  'app/nav.js', 'app/numbers-page.js', 'app/offline.js', 'app/one-by-one.js', 'app/picker.js', 'app/progress.js',
  'app/recall.js', 'app/review.js', 'app/row-swipe.js', 'app/scopes.js', 'app/search.js', 'app/settings.js', 'app/setup.js',
  'app/speaking.js', 'app/state.js', 'app/store.js', 'app/stories.js', 'app/story-lists.js', 'app/list-folders.js', 'app/story-practice.js',
  'app/study-learn.js', 'app/sync-page.js', 'app/tile-drag.js', 'app/time-page.js', 'app/tone-view.js', 'app/tones-learn.js',
  'app/tones-page.js', 'app/try-next.js', 'app/type-mode.js', 'app/typing-page.js', 'app/ui.js',
  'app/vocab-lists.js', 'app/vocab-stories.js', 'app/vocab.js', 'app/word-dialog.js', 'app/word-family.js', 'app/word-map.js', 'app/wordlist.js',
  'app/write.js',
  'data/decks.json', 'data/audio/manifest.json', 'data/audio/timings.json', 'audio-store.js',
  'data/frequency.json', // Vocabulary's Most used (tools/frequency.py)
  'data/compounds.json', // its Compound words from your words (tools/compounds.py, 2026-12-23)
  'data/family-links.json', // more of the word family web's links (tools/family_links.py, 2026-12-30)
  'data/etymology.json', // where words come from, in the word dialog (tools/etymology.py, 2026-12-29)
  'data/classifiers.json', // the Classifiers section (tools/classifiers.py, 2026-11-29)
  'data/card-history.json', // where card keys that have gone went (app.js followCardHistory, 2026-12-03)
  'data/write-model.bin', // From memory's handwriting model (app.js writeModel)
  'data/speak-model.json', // Speaking's tone guess (speak.js, tools/speak_check.mjs; 2026-12-15)
  'vendor/qrcode.mjs', 'vendor/jsQR.js', 'vendor/eff_large_wordlist.txt', 'vendor/secp256k1.mjs', // the sync key's QR codes and words, and sync's signatures (2026-12-03)
  'fonts/NotoLoopedThai-Regular.woff2', 'fonts/NotoLoopedThai-Bold.woff2',
  'fonts/NotoSansThai-Regular.woff2', 'fonts/NotoSansThai-Bold.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
  // The Alphabet's letter pictures (app.js LETTER_PICS): add each new one here too.
  ...[
    'chicken', 'egg', 'bottle', 'buffalo', 'person', 'bell', 'snake', 'plate', 'cymbals',
    'elephant', 'chain', 'tree', 'woman', 'headdress', 'ox-goad', 'pedestal', 'montho', 'old-man',
    'novice-monk', 'child', 'turtle', 'bag', 'soldier', 'flag', 'mouse', 'leaf', 'fish', 'bee',
    'lid', 'tray', 'tooth', 'junk', 'horse', 'giant', 'boat', 'monkey', 'ring', 'pavilion',
    'hermit', 'tiger', 'chest', 'kite', 'basin', 'owl'
  ].map((n) => `images/letters/${n}.svg`),
];
const shellUrl = (path) => new URL(path, self.registration.scope).href;

// Set on install when an older worker is being replaced: a new sw.js is a code change, so open
// pages are told once this one has taken over.
let replacing = false;

// An install that doesn't fail (2026-11-29, the user's report: Check for updates said "A new version is
// downloaded" every time on the iPhone, while "This version is from 20 Nov", for more than a week). If
// storing the files fails (on a phone short of room the new set can't sit beside the old one, ~17 MB
// each, with the saved audio besides), it drops the older versions' copies and tries again; failing
// that, it keeps what it can store one by one: a file it hasn't comes from the network (cacheFirst). An
// install that threw kept the old worker, and the old version, for good. What went wrong is noted in
// META_CACHE for Settings to say. Each file is kept with its hash (fill, 2026-12-03).
self.addEventListener('install', (event) => {
  replacing = !!self.registration.active;
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    let error = null;
    try {
      await fill(cache);
    } catch {
      for (const key of await caches.keys()) {
        if (key.startsWith('learnthai-shell-') && key !== SHELL_CACHE) await caches.delete(key);
      }
      try {
        await fill(cache);
      } catch (e) {
        error = e;
        await fill(cache, { each: true });
      }
    }
    await noteInstall(error);
    await self.skipWaiting();
  })());
});

// Fetches and stores the whole shell, each file with its hash, and version.json if every file matches
// it. While one doesn't, or isn't there yet, the CDN is mid-switch (ROUND, below): it looks again before
// storing any (2026-12-24, with the app in 50 modules and decks.json's stories in a form the version before can't
// read: a mix might not start), the old worker serving its own meanwhile. Still mixed after the last look, it's
// stored as it is, without version.json, so the next launch's look sees which. `each`: a file that can't
// be fetched or stored is skipped rather than failing the lot.
const INSTALL_GAPS_MS = [4, 10, 20, 30, 30].map((s) => s * 1000);
async function fill(cache, { each = false } = {}) {
  let got;
  let manifest;
  let whole;
  for (let i = 0; ; i++) {
    manifest = await fetchManifest().catch(() => null);
    got = await Promise.all(SHELL.map(async (path) => {
      try {
        const res = await fetch(shellUrl(path), { cache: 'reload' });
        if (!res.ok) throw new Error(`${res.status} ${shellUrl(path)}`);
        const body = await res.arrayBuffer();
        return { path, res, body, hash: await sha(body) };
      } catch (error) {
        return { path, error };
      }
    }));
    whole = !!manifest && got.every((g) => !g.error && manifest.m.files[g.path] === g.hash);
    if (whole || !manifest || LOCAL || each || i >= INSTALL_GAPS_MS.length) break;
    await new Promise((resolve) => setTimeout(resolve, INSTALL_GAPS_MS[i]));
  }
  const stored = await Promise.all(got.map(async (g) => {
    try {
      if (g.error) throw g.error;
      await cache.put(shellUrl(g.path), withSha(g.res, g.body, g.hash));
      return true;
    } catch (e) {
      if (!each) throw e;
      return false;
    }
  }));
  if (whole && stored.every(Boolean)) await cache.put(shellUrl(MANIFEST), manifest.res);
}

async function noteInstall(error) {
  try {
    const meta = await caches.open(META_CACHE);
    if (!error) await meta.delete(shellUrl('install-error'));
    else await meta.put(shellUrl('install-error'), new Response(JSON.stringify({ error: `${error.name || 'Error'}: ${error.message || ''}`, at: Date.now(), cache: SHELL_CACHE })));
  } catch { /* no room even for that */ }
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if ((key.startsWith('learnthai-shell-') && key !== SHELL_CACHE) || key === OLD_AUDIO_CACHE) await caches.delete(key);
    }
    await self.clients.claim();
    if (replacing) await tellPages();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\/data\/audio\/[^/]+\.mp3$/.test(url.pathname)) {
    event.respondWith(audio(req));
  } else if (SHELL.some((path) => shellUrl(path) === url.origin + url.pathname)) {
    event.respondWith(cacheFirst(req));
    if (req.mode === 'navigate') event.waitUntil(refreshShell());
  } else {
    event.respondWith(networkFirst(req));
  }
});

async function cacheFirst(req) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(req, { ignoreSearch: true });
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok) await cache.put(req, res.clone());
  return res;
}

// version.json (tools/version_manifest.mjs, from the commit hook; 2026-12-03, the user's call: "set a
// file which github pages writes last and just check that one"): { version, date, files: { path: hash } },
// a hash the first 16 hex digits of the file's SHA-256. It's kept in the cache beside the files once they
// all match it, and each stored file carries its own hash (SHA), so a look reads one small file and
// fetches only what changed. Until then every look revalidated all the files, and as a deploy restamps
// every file, each push downloaded all ~17 MB again.
const MANIFEST = 'version.json';
const SHA = 'x-learnthai-sha';
// Pages switches the site in one go, but its CDN drops each file's copy separately, so for a while
// version.json can be new and a file still old: a round looks again until they match. A launch's or the
// foreground's round runs about two minutes; asked for (Settings → Check for updates), a few seconds.
const ROUND = { tries: 6, gapMs: 20 * 1000 };
const ASKED = { tries: 3, gapMs: 4 * 1000 };
// A local server (python3 -m http.server) serves the working copy, which can differ from the last
// commit's version.json for good: there a file that's stayed the same all round is taken as it is.
const LOCAL = /^(localhost|127\.|\[::1\]$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.local$/.test(self.location.hostname);

async function sha(buf) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buf), 0, 8);
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

// A fetched file to keep, with its hash. The body is already decoded, so the server's encoding and
// length don't come along.
function withSha(res, body, hash) {
  const headers = new Headers(res.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');
  headers.set(SHA, hash);
  return new Response(body, { status: res.status, statusText: res.statusText, headers });
}

async function fetchManifest() {
  const res = await fetch(shellUrl(MANIFEST), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${res.status} ${shellUrl(MANIFEST)}`);
  const m = await res.clone().json();
  if (typeof m?.version !== 'string' || !m.files) throw new Error(`${MANIFEST}: not a version file`);
  return { m, res };
}

// One look. 'current': the cache holds version.json's version. 'updated': the files that differ were
// fetched, match it, and are stored (`code`: one outside data/ and version.js changed, so the bar;
// `to`: the new version). 'publishing': some don't match yet (`off`), nothing stored. 'failed': fetched
// but not stored (no room). Throws when offline or a file is missing. `first`: the round's first look's
// mismatches; `last`: the round's last look.
async function lookOnce({ first = null, last = false } = {}) {
  const cache = await caches.open(SHELL_CACHE);
  const { m, res } = await fetchManifest();
  const have = await cache.match(shellUrl(MANIFEST)).then((r) => r?.json()).catch(() => null);
  if (have?.version === m.version) return { status: 'current' };
  const stored = new Map(await Promise.all(SHELL.map(async (p) => [p, (await cache.match(shellUrl(p)))?.headers.get(SHA) || null])));
  const got = await Promise.all(SHELL.filter((p) => m.files[p] && stored.get(p) !== m.files[p]).map(async (p) => {
    const r = await fetch(shellUrl(p), { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${r.status} ${shellUrl(p)}`);
    const body = await r.arrayBuffer();
    return { p, r, body, hash: await sha(body) };
  }));
  const off = got.filter((g) => g.hash !== m.files[g.p]);
  const taken = LOCAL && last && first && off.every((g) => g.hash !== stored.get(g.p) && first.get(g.p) === g.hash);
  if (off.length && !taken) return { status: 'publishing', off };
  const fresh = got.filter((g) => g.hash !== stored.get(g.p));
  try {
    await Promise.all(fresh.map((g) => cache.put(shellUrl(g.p), withSha(g.r, g.body, g.hash))));
    // What's stored, said: version.json as it is, or (taken locally) with the working copy's hashes.
    const files = { ...m.files, ...Object.fromEntries(off.map((g) => [g.p, g.hash])) };
    await cache.put(shellUrl(MANIFEST), off.length ? new Response(JSON.stringify({ ...m, files }), { headers: { 'Content-Type': 'application/json' } }) : res);
    await noteInstall(null);
  } catch (e) {
    await noteInstall(e);
    return { status: 'failed' };
  }
  const code = fresh.some((g) => !g.p.startsWith('data/') && g.p !== 'version.js');
  return { status: 'updated', code, to: { version: m.version, modified: m.date || null } };
}

async function lookRound({ tries, gapMs }) {
  let first = null;
  for (let i = 1; ; i++) {
    if (!(await caches.has(SHELL_CACHE))) return { status: 'current' }; // a newer worker has replaced this one
    const look = await lookOnce({ first, last: i === tries });
    if (look.status !== 'publishing' || i >= tries) return look;
    first ??= new Map(look.off.map((g) => [g.p, g.hash]));
    await new Promise((resolve) => setTimeout(resolve, gapMs));
  }
}

// A launch's look (on the page's load) and the foreground's ('refresh'): a round, one at a time.
let refreshing = null;
function refreshShell() {
  refreshing ||= lookRound(ROUND)
    .then(async (look) => { if (look.status === 'updated' && look.code) await tellPages(look.to); })
    .catch(() => {}) // offline, or a file missing: keep the current version
    .finally(() => { refreshing = null; });
  return refreshing;
}

// Settings → App → Check for updates (2026-11-27, the user's request: after a push "it takes a long
// time for my phone to detect there is an upgrade available, even when I restart the app"). Asked for,
// a short round. Replies on the port with { status: 'current' | 'updated' | 'publishing' | 'failed' |
// 'offline' }.
self.addEventListener('message', (event) => {
  // The page is back in the foreground (2026-12-03, the user's request): look as a launch does.
  if (event.data?.type === 'refresh') {
    event.waitUntil(refreshShell());
    return;
  }
  // Which version this is (Settings → Updates' line, 2026-11-29): this worker's cache, its version.json's
  // version and date (app.js's Last-Modified without one), and the last install's failure if any.
  if (event.data?.type === 'version') {
    const port = event.ports[0];
    event.waitUntil((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const have = await cache.match(shellUrl(MANIFEST)).then((r) => r?.json()).catch(() => null);
      const app = await cache.match(shellUrl('app.js'));
      const failed = await (await caches.open(META_CACHE)).match(shellUrl('install-error')).then((r) => r?.json()).catch(() => null);
      port?.postMessage({ cache: SHELL_CACHE, version: have?.version || null, modified: have?.date || app?.headers.get('last-modified') || null, failed });
    })());
    return;
  }
  if (event.data?.type !== 'check-update') return;
  const port = event.ports[0];
  event.waitUntil((async () => {
    let status = 'offline';
    try {
      const look = await lookRound(ASKED);
      status = look.status;
      if (look.status === 'updated' && look.code) await tellPages(look.to);
    } catch {
      // offline, or a file missing: keep the current version
    }
    port?.postMessage({ status });
  })());
});

// `to`: the new version; a new sw.js's from its own cache (version.json, else version.js and app.js).
async function tellPages(to) {
  to ??= await caches.open(SHELL_CACHE).then(async (cache) => {
    const have = await cache.match(shellUrl(MANIFEST)).then((r) => r?.json()).catch(() => null);
    if (have) return { version: have.version, modified: have.date || null };
    const text = (await (await cache.match(shellUrl('version.js')))?.text()) || '';
    const app = await cache.match(shellUrl('app.js'));
    return { version: text.match(/APP_VERSION\s*=\s*'([^']+)'/)?.[1] || null, modified: app?.headers.get('last-modified') || null };
  }).catch(() => null);
  for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage({ type: 'update-ready', to });
}

async function networkFirst(req) {
  const cache = await caches.open(SHELL_CACHE);
  // 'no-cache' revalidates with the server (usually a cheap 304) instead of trusting the HTTP
  // cache, where GitHub Pages lets copies live for 10 minutes. By URL, because a navigation
  // request can't be re-issued with options.
  const network = fetch(req.url, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok) await cache.put(req, res.clone());
    return res;
  });
  network.catch(() => {});  // a late failure after the timeout fallback isn't an error
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  try {
    const res = await Promise.race([network, timeout]);
    if (res) return res;
  } catch {
    // offline: fall through to the cache
  }
  return (await cache.match(req, { ignoreSearch: true })) || network;
}

async function audio(req) {
  const file = new URL(req.url).pathname.split('/').pop();
  let buf = await ClipStore.get(file).catch(() => null);
  if (!buf) {
    const res = await fetch(req.url);  // the whole file, even if the player asked for a byte range
    if (!res.ok) return res;
    buf = await res.arrayBuffer();
    await ClipStore.put(file, buf).catch(() => {}); // saved for next time, and offline
  }
  const range = req.headers.get('range');
  if (range) return rangeResponse(buf, range);
  return new Response(buf, {
    headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(buf.byteLength), 'Accept-Ranges': 'bytes' },
  });
}

// Safari's <audio> requests byte ranges and won't play a plain 200 in reply.
function rangeResponse(buf, header) {
  const size = buf.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  let start = 0;
  let end = size - 1;
  if (m && m[1]) {
    start = Number(m[1]);
    if (m[2]) end = Math.min(Number(m[2]), size - 1);
  } else if (m && m[2]) {
    start = Math.max(0, size - Number(m[2]));  // "bytes=-N": the last N bytes
  }
  if (start >= size) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes',
    },
  });
}
