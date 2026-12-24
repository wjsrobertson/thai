// Installing, updates, and the audio saved for offline.
import { APP_VERSION } from '../version.js';
import { dropBulkAudio, queueBulkAudio, sampleFiles } from './audio.js';
import { els, state } from './state.js';
import { getPreferences, getSettings, setPreferences } from './store.js';
import { buttonLabel, toast } from './ui.js';

// ---------- install & offline ----------
// sw.js caches the app files, and saves each audio clip as it's fetched (audio-store.js,
// IndexedDB). Here: Settings → Install & Update (install), Settings → Audio → Offline audio
// ("Download all audio"), and keeping the saved clips in step with the manifest.

const PUBLIC_URL = 'https://wjsrobertson.github.io/thai/';
export const AVG_CLIP_KB = 9.8;               // for the size estimate; 156 MB / 16k clips on 2026-10-07
export const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPadOS reports as a Mac
let installPrompt = null; // Chrome/Android's deferred install prompt; Safari has none

// Resolves a second after the page's load event: work that can wait (the audio queue) stays out
// of the way while the app opens.
export const launched = new Promise((resolve) => {
  const go = () => setTimeout(resolve, 1000);
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
});

// Settings → About → Launch time (when the page arrived, was first drawn and was ready, with
// performance.mark('app-ready') and index.html's first frame) went on 2026-12-03, the user's call.

// Offline audio. `have` is the saved clips' file names (ClipStore.keys()). They're read only when
// needed (Settings → Audio open, a sync after the clip list changed, "Download all audio") and then
// kept up to date as clips are saved and deleted here; `reading` is that read while it's under way.
// (That mattered more when the clips were in Cache Storage, where reading the names took seconds on
// an iPhone.) done/total/failed count a "Download all audio" run.
export const offline = { running: false, done: 0, total: 0, failed: 0, have: null, reading: null, used: null, error: false };

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  renderInstall();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  renderInstall();
});
export async function promptInstall() {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  renderInstall();
}

export function registerServiceWorker() {
  renderUpdateRow(); // Settings → Install & Update → Updates: its line, with or without a worker
  if (!('serviceWorker' in navigator)) return; // also absent over plain http on a LAN address
  // The app opens from the saved copy; sw.js checks for a new version in the background and
  // says so when it has stored one with new code or looks, and a reload then shows it. New cards
  // and stories alone come without a word, at the next launch.
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'update-ready') showUpdateBar(e.data.to);
  });
  // Back in the foreground, look again (2026-12-03, the user's request): a home-screen app on an iPhone
  // mostly resumes rather than relaunches, so the bar waited for iOS to close it. At most every 2 minutes
  // (a look revalidates the ~80 app files, mostly 304s), and not once a new version is waiting. A new
  // sw.js is looked for too, as a launch does.
  let lastUpdateLook = Date.now(); // the launch's own look (sw.js, on the page's load)
  document.addEventListener('visibilitychange', () => {
    const worker = navigator.serviceWorker.controller;
    if (document.visibilityState !== 'visible' || !worker || updateReady || !els.updateBar.hidden) return;
    if (Date.now() - lastUpdateLook < UPDATE_LOOK_MS) return;
    lastUpdateLook = Date.now();
    navigator.serviceWorker.getRegistration().then((reg) => reg?.update()).catch(() => {});
    worker.postMessage({ type: 'refresh' });
  });
  els.updateReload.addEventListener('click', () => location.reload());
  els.updateCheck.addEventListener('click', checkForUpdate);
  els.updateReset.addEventListener('click', resetAppFiles);
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker failed:', e));
}

// Settings → Install & Update → Updates (in App till 2026-12-08; 2026-11-27, the user's request: a push could take a long time to reach the
// phone, even after restarting the app). The line says which version this is (the saved app.js's
// date: the server's Last-Modified, a deploy's time on GitHub Pages); Check for updates asks the
// server now. A new sw.js installs and takes over by itself (registration.update); otherwise the
// worker compares the files and stores a new set at once (sw.js 'check-update'). Either way the
// button then says Restart now, which reloads into it.
let updateReady = false;
const UPDATE_LOOK_MS = 2 * 60 * 1000;
// Which version is running (2026-11-29): asked of the worker in charge, its own cache's app.js. It read
// the first learnthai-shell- cache the browser listed, which could be an older one's, so the date could
// stay put while updates were reported. A failed install (sw.js notes it) is said too, with Reset.
const fmtStamp = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function askWorker(message, ms = 3000) {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return Promise.resolve(null);
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => resolve(e.data || null);
    worker.postMessage(message, [channel.port2]);
    setTimeout(() => resolve(null), ms);
  });
}
// The running version's date: the saved copy's app.js, as the worker first says it (at launch). Asked
// later it could be a newer copy's (2026-12-03): a version is stored while the old one runs, and every
// deploy restamps every file, cards-only ones too.
let runningStamp = null;
async function appVersionText() {
  const v = await askWorker({ type: 'version' });
  updateFailed = !!v?.failed;
  els.updateReset.hidden = !updateFailed;
  // The number is the running code's own (version.js, bumped by each commit: 2026-12-01, the user's
  // request), so it says what's on screen, whatever the worker holds; the date is the saved copy's.
  const parts = [];
  runningStamp ??= (v?.modified && Date.parse(v.modified)) || null;
  const stamp = runningStamp;
  parts.push(`This is version ${APP_VERSION}${stamp ? `, from ${fmtStamp(stamp)}` : ''}.`);
  if (v?.failed) parts.push(`The last update couldn't be saved on this device (${v.failed.error.split(':')[0]}). Reset app files fetches it afresh; your progress, lists and audio stay.`);
  return parts.join(' ');
}
let updateFailed = false;

// The new-version bar (2026-12-03, the user's request: "mention current version / date and new version /
// date"): New and Current, each its number and date; just "A new version is ready." if the worker didn't
// say which (an older sw.js).
function showUpdateBar(to) {
  const line = (version, stamp) => [version, stamp && fmtStamp(stamp)].filter(Boolean).join(' · ');
  const known = !!to?.version;
  if (known) {
    els.updateNew.textContent = line(to.version, to.modified && Date.parse(to.modified));
    els.updateCurrent.textContent = line(APP_VERSION, runningStamp);
  }
  els.updateVersions.hidden = !known; // the heading always, over them (2026-12-07)
  els.updateBar.hidden = false;
  // Its height, for the toast above it (styles.css): it grows with Text size.
  document.documentElement.style.setProperty('--update-h', `${els.updateBar.offsetHeight}px`);
}

// Reset app files (2026-11-29): the worker unregistered and its saved files deleted, then a reload from
// the network, which installs the latest afresh. Progress, lists and settings (localStorage) and the
// saved audio (IndexedDB) aren't touched.
async function resetAppFiles() {
  els.updateReset.disabled = els.updateCheck.disabled = true;
  els.updateHelp.textContent = 'Resetting…';
  try {
    for (const reg of await navigator.serviceWorker.getRegistrations()) await reg.unregister();
    for (const key of await caches.keys()) if (key.startsWith('learnthai-shell-') || key === 'learnthai-meta') await caches.delete(key);
  } catch { /* reload anyway */ }
  location.reload();
}

async function renderUpdateRow() {
  if (!('serviceWorker' in navigator)) {
    els.updateHelp.textContent = "Updates come when the page is loaded: there's no saved copy here.";
    els.updateCheck.hidden = true;
    return;
  }
  els.updateHelp.textContent = await appVersionText();
  buttonLabel(els.updateCheck, updateReady ? 'Restart now' : 'Check for updates', updateReady ? 'restart' : 'refresh');
}

async function checkForUpdate() {
  if (updateReady) {
    location.reload();
    return;
  }
  // Nothing in the row changes size (2026-12-03, the user's report: "the text disappears and the page
  // jumps"): Checking… is on the button (the row's width, so its size holds), the version line under it
  // stays, and how it went is a toast. It was the line's text: "Checking…", then the outcome before it.
  els.updateCheck.disabled = true;
  buttonLabel(els.updateCheck, 'Checking…');
  let status = 'offline';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const swBefore = reg?.active?.scriptURL && reg.active;
    await reg?.update(); // a new sw.js: it installs, stores the new files and takes over
    if (reg?.installing || reg?.waiting) {
      // "Updated" only once it has taken over (2026-11-29): it said so after 20 s whether or not, and an
      // install that failed every time left the iPhone on an old version, told it had a new one.
      const tookOver = await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), { once: true });
        setTimeout(() => resolve(false), 30000);
      });
      status = tookOver ? 'updated' : 'failed';
    } else if (navigator.serviceWorker.controller) {
      status = await new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = (e) => resolve(e.data?.status || 'offline');
        navigator.serviceWorker.controller.postMessage({ type: 'check-update' }, [channel.port2]);
        setTimeout(() => resolve('offline'), 30000);
      });
    }
    if (swBefore && reg.active && reg.active !== swBefore) status = 'updated';
  } catch {
    status = 'offline';
  }
  updateReady = status === 'updated';
  if (updateReady) els.updateBar.hidden = true; // the button says it
  els.updateCheck.disabled = false;
  await renderUpdateRow(); // the button: Restart now if one came
  toast({
    current: '✓ You have the latest version.',
    updated: '✓ A new version is downloaded: restart to use it.',
    // version.json is new but a file isn't yet (2026-12-03): GitHub Pages' CDN still switching over.
    publishing: 'A new version is on its way. Try again in a minute.',
    failed: "A new version is out, but it couldn't be installed on this device.",
    offline: "Couldn't reach the server. Check the connection and try again.",
  }[status], { ms: 3500, tone: status === 'current' || status === 'updated' ? 'good' : '' });
  if (status === 'failed') els.updateReset.hidden = false;
}

export function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

export function renderInstall() {
  els.installActions.hidden = !installPrompt || IS_IOS;
  els.installHelp.textContent =
    isInstalled() ? 'Installed: running as an app.' :
    !window.isSecureContext ? `Installing needs HTTPS. Open ${PUBLIC_URL} instead.` :
    IS_IOS ? 'Tap Share (□↑), then "Add to Home Screen". It then opens full-screen, like an app.' :
    installPrompt ? 'Adds Learn Thai to your home screen or app list.' :
    "Use your browser's menu to install it, if your browser supports that.";
}

function allAudioFiles() {
  return [...new Set([...Object.values(sampleFiles.th), ...Object.values(sampleFiles.en), ...Object.values(sampleFiles.sp)])];
}

// Read the saved clips' file names afresh (one read at a time; callers share it), then redraw
// Settings → Offline audio and remember the count for next time.
function readSavedAudio() {
  offline.reading ??= (async () => {
    try {
      offline.have = new Set(await ClipStore.keys());
      offline.error = false;
    } catch (e) {
      console.warn('Reading the saved audio failed:', e);
      offline.error = true;
      offline.have ??= new Set();
    } finally {
      offline.reading = null;
    }
    rememberSavedCount();
    renderOffline();
    return offline.have;
  })();
  return offline.reading;
}

// The saved file names: as last read and kept up to date, or the read under way.
const savedAudio = () => offline.reading || (offline.have ? Promise.resolve(offline.have) : readSavedAudio());

const savedCount = () => allAudioFiles().filter((f) => offline.have.has(f)).length;

// The count is kept in prefs too, so after a restart Settings shows it straight away (marked
// "checking") instead of waiting for the read.
export function rememberSavedCount() {
  if (!offline.have || offline.reading || !allAudioFiles().length) return;
  const n = savedCount();
  if (getPreferences().offlineSaved !== n) setPreferences({ offlineSaved: n });
}

const mb = (bytes) => Math.round(bytes / 1e6).toLocaleString();

// Settings → Audio → Offline audio. Draws at once from what's known, so it's never blank: "X of Y
// clips saved" leads in every state. Until this visit's read finishes, X is the last count,
// marked "checking".
export function renderOffline() {
  if (!('serviceWorker' in navigator)) {
    els.offlineHelp.textContent = `Offline audio needs HTTPS. Open ${PUBLIC_URL} instead.`;
    els.offlineProgress.hidden = true;
    els.offlineDownload.parentElement.hidden = true;
    return;
  }
  // The count needs a read of the saved clips: only while it's on screen.
  if (!offline.have && !offline.reading && state.settingsOpen && els.offlineHelp.closest('details')?.open) readSavedAudio();
  const n = (x) => x.toLocaleString();
  const total = offline.running ? offline.total : allAudioFiles().length;
  const known = offline.running ? offline.done != null : offline.have && !offline.reading;
  const done = offline.running ? offline.done : known ? savedCount() : getPreferences().offlineSaved ?? null;
  const complete = total > 0 && done === total; // the buttons trust the remembered count too
  // The browser's storage figure is only asked for between downloads, and lags behind a delete.
  const used = done && !offline.running ? offline.used : null;
  if (!offline.running) {
    // The storage figure fills in when the browser answers.
    navigator.storage?.estimate?.().then((e) => {
      if (e?.usage && e.usage !== offline.used) {
        offline.used = e.usage;
        renderOffline();
      }
    }).catch(() => {});
  }

  let text;
  if (!total) text = 'Loading…';
  else if (done == null) text = offline.running ? `Checking which of the ${n(total)} clips are already saved…` : `Checking which of the ${n(total)} clips are saved…`;
  else {
    text = `${n(done)} of ${n(total)} clips saved${used ? ` (${mb(used)} MB)` : ''}${known ? '.' : ', checking…'}`;
    if (offline.running) text += ' Downloading: keep the app open until it finishes.';
    else if (known && complete) text += ` Everything is saved for offline use.${getSettings().offlineAudio ? ' Clips for new cards download automatically.' : ''}`;
    else if (known) text += ` Everything is about ${mb(total * AVG_CLIP_KB * 1000)} MB, best on Wi-Fi. Each topic's audio is saved anyway when you open it.`;
    if (offline.failed && !offline.running) text += ` ${n(offline.failed)} failed: check your connection and try again.`;
  }
  if (offline.error && !offline.running) text += " Couldn't read the saved audio.";
  els.offlineHelp.textContent = text;
  els.offlineProgress.hidden = !offline.running;
  els.offlineProgress.value = total && done ? done / total : 0;
  els.offlineDownload.hidden = complete && !offline.running;
  buttonLabel(els.offlineDownload, offline.running ? 'Stop' : done ? 'Download the rest' : 'Download all audio', offline.running ? 'stop' : 'download');
  els.offlineDelete.hidden = offline.running || !done;
}

// Queue every clip that isn't saved yet, behind the page's (see the audio queue). Resumable: saved
// clips are skipped, so a stopped or interrupted run picks up where it left off.
export async function downloadAllAudio() {
  if (offline.running || !('serviceWorker' in navigator)) return;
  const files = allAudioFiles();
  // Show it's started straight away: finding what's already saved can take a few seconds.
  Object.assign(offline, { running: true, done: null, total: files.length, failed: 0 });
  renderOffline();
  const have = await savedAudio();
  if (!offline.running) return; // stopped while checking
  const todo = files.filter((f) => !have.has(f));
  offline.done = files.length - todo.length;
  renderOffline();
  if (todo.length) queueBulkAudio(todo);
  else finishDownloadAll();
}

export function stopDownloadAll() {
  dropBulkAudio();
  offline.running = false;
  rememberSavedCount();
  renderOffline();
}

export function finishDownloadAll() {
  offline.running = false;
  // Everything saved: later launches can skip checking, until the clip list changes.
  const files = allAudioFiles();
  if (offline.done === files.length) setPreferences({ audioComplete: audioListSignature(files) });
  rememberSavedCount();
  renderOffline();
}

// A fingerprint of the manifest's clip list (FNV-1a), so a launch can tell nothing has changed.
function audioListSignature(files) {
  let h = 0x811c9dc5;
  for (const f of files) for (let i = 0; i < f.length; i++) h = Math.imul(h ^ f.charCodeAt(i), 16777619);
  return `${files.length}:${(h >>> 0).toString(36)}`;
}

// A few seconds after launch: drop saved clips that no card uses any more (edited or removed
// cards), then, if the user chose to download everything, fetch clips for new cards. Both need a
// read of the saved clips, so they're skipped when the clip list hasn't changed since they last ran
// (prefs.audioPruned / audioComplete hold its signature).
export async function syncOfflineAudio() {
  if (!('serviceWorker' in navigator)) return;
  // Clips used to be kept in Cache Storage. sw.js deletes that cache when it updates, but the old
  // service worker's last fetches can recreate it (seen in Chromium), so it's deleted here once.
  if (!getPreferences().oldAudioCacheGone && 'caches' in window) {
    try {
      await caches.delete('learnthai-audio');
      setPreferences({ oldAudioCacheGone: true });
    } catch (e) {
      console.warn('Deleting the old audio cache failed:', e);
    }
  }
  const files = allAudioFiles();
  if (!files.length) return; // the manifest didn't load: don't prune everything
  const sig = audioListSignature(files);
  const prefs = getPreferences();
  const download = getSettings().offlineAudio && prefs.audioComplete !== sig;
  if (prefs.audioPruned === sig && !download) return;
  const wanted = new Set(files);
  const have = await savedAudio();
  const stale = [...have].filter((f) => !wanted.has(f));
  if (stale.length) {
    await ClipStore.delete(stale); // one transaction
    for (const f of stale) have.delete(f);
  }
  setPreferences({ audioPruned: sig });
  rememberSavedCount();
  renderOffline();
  if (download) downloadAllAudio();
}
