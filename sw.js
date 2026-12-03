// Service worker: lets the app install to the home screen and work offline.
// See docs/implementation-notes.md → Offline & install.
//
// - App files (SHELL: page, code, styles, decks, audio manifest, icons) are cache-first, so the
//   app opens instantly whatever the connection. Each launch also checks the server for a new
//   version in the background (refreshShell). Once a new version has stayed put for a minute,
//   the whole set is swapped in together, so a page never mixes files from two versions. Open
//   pages are told (they show a "New version ready" bar) only if the code or looks changed;
//   new cards and stories just arrive at the next launch. A page coming back to the foreground
//   asks for the same look ('refresh').
// - Audio clips (data/audio/*.mp3) are served from the saved-clip store (audio-store.js,
//   IndexedDB) when they're there, else fetched and saved. Their names are content hashes, so a
//   saved clip never goes stale. Settings → App → "Download all audio" fetches the rest. They used
//   to live in Cache Storage, which made iPhone launches crawl (see audio-store.js).
// - Anything else on the site is network-first, falling back to the cache.

importScripts('audio-store.js'); // self.ClipStore

const SHELL_CACHE = 'learnthai-shell-v29';  // bump if SHELL changes, so stale entries are dropped
const OLD_AUDIO_CACHE = 'learnthai-audio'; // where clips were kept until 2026-10-07: deleted on activate
// Not the app's files: the last install's failure, if it had one, for Settings → Updates to say
// (2026-11-29). activate leaves it, as it doesn't start learnthai-shell-.
const META_CACHE = 'learnthai-meta';
const NETWORK_TIMEOUT_MS = 4000;
// Paths relative to the service worker's scope ('' is the app's root URL).
const SHELL = [
  '', 'index.html', 'app.js', 'backup.js', 'sync.js', 'nostr.js', 'version.js', 'spell.js', 'tones.js', 'typing.js', 'time.js', 'styles.css', 'mobile.css', 'app.webmanifest',
  'data/decks.json', 'data/audio/manifest.json', 'data/audio/timings.json', 'audio-store.js',
  'data/frequency.json', // Vocabulary's Most used (tools/frequency.py)
  'data/classifiers.json', // the Classifiers section (tools/classifiers.py, 2026-11-29)
  'data/card-history.json', // where card keys that have gone went (app.js followCardHistory, 2026-12-03)
  'data/write-model.bin', // From memory's handwriting model (app.js writeModel)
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
// META_CACHE for Settings to say.
self.addEventListener('install', (event) => {
  replacing = !!self.registration.active;
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const requests = () => SHELL.map((path) => new Request(shellUrl(path), { cache: 'reload' }));
    let error = null;
    try {
      await cache.addAll(requests());
    } catch {
      for (const key of await caches.keys()) {
        if (key.startsWith('learnthai-shell-') && key !== SHELL_CACHE) await caches.delete(key);
      }
      try {
        await cache.addAll(requests());
      } catch (e) {
        error = e;
        await Promise.all(requests().map((r) => cache.add(r).catch(() => {})));
      }
    }
    await noteInstall(error);
    await self.skipWaiting();
  })());
});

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

// What identifies a file's version: GitHub Pages sends an ETag, simpler servers a Last-Modified. Its
// CDN's edges send the same file's ETag weak (W/"…", gzipped) or strong ("…", brotli or none), so the W/
// is dropped: the difference alone made a check report a new version (2026-11-29, headless, against the
// live site).
const versionOf = (res) => (res.headers.get('etag') || '').replace(/^W\//, '') || res.headers.get('last-modified') || res.headers.get('content-length');

// A new version is stored only once the site has looked the same for this long. GitHub Pages takes
// about 30 s to publish, and a check in the middle could see some files new and some old.
const SETTLE_MS = 60 * 1000;
const LOOKS = 5;  // then give up until the next launch (pushes can come every few minutes)
// Not a file on the site: what the first look at a new version saw, and when, kept in the shell
// cache so a worker stopped mid-wait (an iPhone does that) carries on from it at the next launch.
const PENDING = 'update-pending';

// Once per launch: revalidate the whole shell (mostly cheap 304s). A deploy restamps every file,
// so the stamps say only that something was published; once it has settled, store the new set and
// tell open pages if anything but data/ changed (the user's call, 2026-10-26: the bar came after
// every push of cards). Offline, or a missing file, keeps the current version.
let refreshing = null;
function refreshShell() {
  refreshing ||= (async () => {
    try {
      for (let look = 1; ; look++) {
        if (!(await caches.has(SHELL_CACHE))) return;  // a newer worker has replaced this one
        const cache = await caches.open(SHELL_CACHE);
        const fresh = await Promise.all(SHELL.map(async (path) => {
          const url = shellUrl(path);
          const res = await fetch(url, { cache: 'no-cache' });
          if (!res.ok) throw new Error(`${res.status} ${url}`);
          return { path, url, res, old: await cache.match(url) };
        }));
        if (fresh.every((f) => f.old && versionOf(f.old) === versionOf(f.res))) {
          await cache.delete(shellUrl(PENDING));
          return;
        }
        const versions = fresh.map((f) => versionOf(f.res)).join('\n');
        let pending = await cache.match(shellUrl(PENDING)).then((r) => r?.json()).catch(() => null);
        if (pending?.versions === versions && Date.now() - pending.since >= SETTLE_MS) {
          await store(cache, fresh);
          return;
        }
        for (const f of fresh) f.res.body?.cancel().catch(() => {});  // the next look downloads them
        if (pending?.versions !== versions) {
          pending = { versions, since: Date.now() };
          await cache.put(shellUrl(PENDING), new Response(JSON.stringify(pending)));
        }
        if (look === LOOKS) return;
        await new Promise((resolve) => setTimeout(resolve, pending.since + SETTLE_MS - Date.now()));
      }
    } catch {
      // keep the current version
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

// Stores a settled new version, and tells open pages if any file outside data/ has new bytes, with the
// new version's number and date. version.js doesn't count (2026-12-03): every commit bumps its number,
// cards-only ones too, so since it came (2026-12-01) the bar showed after every push of cards, against
// the 2026-10-26 call.
async function store(cache, fresh) {
  let code = false;
  for (const f of fresh) {
    if (code || f.path.startsWith('data/') || f.path === 'version.js' || (f.old && versionOf(f.old) === versionOf(f.res))) continue;
    code = !f.old || !sameBytes(await f.old.arrayBuffer(), await f.res.clone().arrayBuffer());
  }
  const res = (path) => fresh.find((f) => f.path === path)?.res;
  const to = await versionInfo(res('version.js'), res('app.js')); // before put() takes the bodies
  await Promise.all(fresh.map((f) => cache.put(f.url, f.res)));
  await cache.delete(shellUrl(PENDING));
  if (code) await tellPages(to);
}

// A version as the new-version bar says it (2026-12-03, the user's request): its number (version.js's
// APP_VERSION) and its date (app.js's Last-Modified, as Settings → Updates gives this one's).
async function versionInfo(versionRes, appRes) {
  const text = (await versionRes?.clone().text().catch(() => '')) || '';
  return { version: text.match(/APP_VERSION\s*=\s*'([^']+)'/)?.[1] || null, modified: appRes?.headers.get('last-modified') || null };
}

function sameBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

// Settings → App → Check for updates (2026-11-27, the user's request: after a push "it takes a long
// time for my phone to detect there is an upgrade available, even when I restart the app"; a
// home-screen app often resumes rather than relaunches, so refreshShell may not run, and when it does
// it waits SETTLE_MS for the publish to finish). Asked for, it looks now and stores a new version at
// once, without the wait: the user has just pushed and is waiting for it. Replies on the port with
// { status: 'current' | 'updated' | 'failed' | 'offline' }.
self.addEventListener('message', (event) => {
  // The page is back in the foreground (2026-12-03, the user's request): look as a launch does, waiting
  // for the publish to settle. A home-screen app on an iPhone mostly resumes rather than relaunches.
  if (event.data?.type === 'refresh') {
    event.waitUntil(refreshShell());
    return;
  }
  // Which version this is (Settings → Updates' line, 2026-11-29): this worker's cache, its app.js's date,
  // and the last install's failure if any. The page read the first learnthai-shell- cache the browser
  // listed, which could be an older one's.
  if (event.data?.type === 'version') {
    const port = event.ports[0];
    event.waitUntil((async () => {
      const res = await (await caches.open(SHELL_CACHE)).match(shellUrl('app.js'));
      const failed = await (await caches.open(META_CACHE)).match(shellUrl('install-error')).then((r) => r?.json()).catch(() => null);
      port?.postMessage({ cache: SHELL_CACHE, modified: res?.headers.get('last-modified') || null, failed });
    })());
    return;
  }
  if (event.data?.type !== 'check-update') return;
  const port = event.ports[0];
  event.waitUntil((async () => {
    let status = 'offline';
    try {
      const cache = await caches.open(SHELL_CACHE);
      const fresh = await Promise.all(SHELL.map(async (path) => {
        const url = shellUrl(path);
        const res = await fetch(url, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`${res.status} ${url}`);
        return { path, url, res, old: await cache.match(url) };
      }));
      if (fresh.every((f) => f.old && versionOf(f.old) === versionOf(f.res))) {
        for (const f of fresh) f.res.body?.cancel().catch(() => {});
        status = 'current';
      } else {
        try {
          await store(cache, fresh);
          status = 'updated';
        } catch (e) { // fetched, but not stored (no room): say so, not "offline"
          status = 'failed';
          await noteInstall(e);
        }
      }
    } catch {
      // offline, or a file missing: keep the current version
    }
    port?.postMessage({ status });
  })());
});

// `to`: the new version (versionInfo); a new sw.js's, from its own cache.
async function tellPages(to) {
  to ??= await caches.open(SHELL_CACHE)
    .then(async (cache) => versionInfo(await cache.match(shellUrl('version.js')), await cache.match(shellUrl('app.js'))))
    .catch(() => null);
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
